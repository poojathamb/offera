import { MongoClient, type Document, type Collection, type Db, type ClientSession } from "mongodb";
import type { TableDefinition } from "./schema";

const databaseUrl = process.env.DATABASE_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/offera";
// Next.js route bundles and development reloads share one pool per process.
type Pool = { client: MongoClient; pending?: Promise<Db> };
const state = globalThis as typeof globalThis & { offeraPools?: Map<string, Pool> };
const pools = state.offeraPools ??= new Map<string, Pool>();
function poolFor(uri: string): Pool {
  const existing = pools.get(uri);
  if (existing) return existing;
  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    minPoolSize: 0,
    maxConnecting: 2,
    maxIdleTimeMS: 60000,
    waitQueueTimeoutMS: 5000,
    serverSelectionTimeoutMS: 10000,
  });
  const pool = { client };
  pools.set(uri, pool);
  return pool;
}

async function getDatabase() {
  const pool = poolFor(databaseUrl);
  pool.pending ??= pool.client.connect().then((connected) => {
    // Let the MongoDB driver parse replica-set and SRV connection strings.
    return connected.db(/^mongodb(?:\+srv)?:\/\/[^/?]+\/[^/?]+/.test(databaseUrl) ? undefined : "offera");
  }).catch((error) => {
    // Let the next request reconnect after a failed initial connection.
    pool.pending = undefined;
    throw error;
  });
  return pool.pending;
}

export async function getMongoDb() {
  return getDatabase();
}

type Field = { table: TableDefinition; key: string };
type SqlExpression = { kind: "count" | "raw"; value?: string };
type Condition = { op: "$and" | "$or"; children: Condition[] } |
  { field: Field; op: string; value: unknown };

function scalar(value: unknown) {
  if (value === null || value instanceof Date || ["string", "number", "boolean"].includes(typeof value)) return value;
  throw new TypeError("Expected a scalar filter value");
}
const compare = (op: string) => (field: Field, value: unknown): Condition => ({ field, op, value });
export const eq = compare("$eq");
export const ne = compare("$ne");
export const gte = compare("$gte");
export const gt = compare("$gt");
export const lt = compare("$lt");
export const lte = compare("$lte");
export const isNull = (field: Field) => eq(field, null);
export const inArray = (field: Field, values: unknown[]) => compare("$in")(field, values.map(scalar));
export const ilike = (field: Field, pattern: string) => {
  const term = pattern.replace(/^%|%$/g, "");
  if (term.length > 100 || term.includes("\0")) throw new RangeError("Invalid search");
  return compare("$regex")(field, new RegExp(term.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), "i"));
};
export const and = (...children: Condition[]): Condition => ({ op: "$and", children });
export const or = (...children: Condition[]): Condition => ({ op: "$or", children });

function path(base: TableDefinition, field: Field) {
  if (!field?.table || field.table.fields[field.key] !== field) throw new TypeError("Invalid field");
  return field.table === base ? field.key : "__" + field.table.collectionName + "." + field.key;
}
function filter(base: TableDefinition, condition: Condition): Document {
  if ("children" in condition) {
    if (!condition.children.length) return condition.op === "$and" ? {} : { $expr: false };
    return { [condition.op]: condition.children.map(c => filter(base, c)) };
  }
  const { field, op, value } = condition;
  // Objects supplied as values must never become MongoDB query operators.
  if (op !== "$regex" && op !== "$in" && value !== null && typeof value === "object" && !(value instanceof Date)) {
    return { $expr: false };
  }
  return { [path(base, field)]: { [op]: op === "$regex" || op === "$in" ? value : scalar(value) } };
}
function local(base: TableDefinition, condition: Condition): boolean {
  return "children" in condition ? condition.children.every(c => local(base, c)) : condition.field.table === base;
}

export const asc = (field: Field) => ({ field, direction: 1 as const });
export const desc = (field: Field) => ({ field, direction: -1 as const });
export const sql = (strings: TemplateStringsArray, ...values: unknown[]): SqlExpression => ({
  kind: strings.join("").includes("count") ? "count" : "raw",
  value: values.map(String).join(""),
});

function withLocation(table: TableDefinition, row: Record<string, unknown>) {
  if (table.collectionName !== "merchants" || !("lat" in row || "lng" in row)) return row;
  const { lat, lng } = row;
  const valid = typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return { ...row, geoPoint: valid ? { type: "Point", coordinates: [lng, lat] } : null };
}

function applyDefaults(table: TableDefinition, input: Record<string, unknown>) {
  const row = { ...input };
  for (const [key, defaultValue] of Object.entries(table.defaults || {})) {
    if (row[key] === undefined) row[key] = typeof defaultValue === "function" ? (defaultValue as () => unknown)() : defaultValue;
  }
  return withLocation(table, row);
}

async function collection(table: TableDefinition): Promise<Collection<Record<string, unknown>>> {
  return (await getDatabase()).collection(table.collectionName);
}

async function reserveIds(table: TableDefinition, count: number, session?: ClientSession) {
  const counters = (await getDatabase()).collection<{ _id: string; value: number }>("__counters");
  const result = await counters.findOneAndUpdate(
    { _id: table.collectionName },
    { $inc: { value: count } },
    { upsert: true, returnDocument: "after", session }
  );
  return result?.value ?? 1;
}

class SelectBuilder {
  private table?: TableDefinition;
  private projection?: Record<string, Field | SqlExpression>;
  private condition?: Condition;
  private joins: { table: TableDefinition; condition: Condition; optional: boolean }[] = [];
  private sort: { field: Field; direction: 1 | -1 }[] = [];
  private max?: number;
  private grouped?: Field;

  constructor(projection?: Record<string, Field | SqlExpression>, private session?: ClientSession) { this.projection = projection; }
  // MongoDB detects conflicting writes when the transaction commits.
  for(_mode: string) { return this; }
  from(table: TableDefinition) { this.table = table; return this; }
  where(condition: Condition) { this.condition = condition; return this; }
  innerJoin(table: TableDefinition, condition: Condition) { this.joins.push({ table, condition, optional: false }); return this; }
  leftJoin(table: TableDefinition, condition: Condition) { this.joins.push({ table, condition, optional: true }); return this; }
  orderBy(...sort: { field: Field; direction: 1 | -1 }[]) { this.sort = sort; return this; }
  limit(max: number) { this.max = max; return this; }
  groupBy(field: Field) { this.grouped = field; return this; }
  async then<TResult1 = unknown[], TResult2 = never>(resolve?: ((value: unknown[]) => TResult1 | PromiseLike<TResult1>) | null, reject?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null) {
    return this.run().then(resolve, reject);
  }

  private pipeline() {
    const base = this.table;
    if (!base) throw new Error("A table is required for select");
    const steps: Document[] = [];
    const clauses = !this.condition ? [] : "children" in this.condition && this.condition.op === "$and"
      ? this.condition.children : [this.condition];
    const before = clauses.filter(c => local(base, c));
    const after = clauses.filter(c => !local(base, c));
    if (before.length) steps.push({ $match: filter(base, and(...before)) });
    const ordering: Document = {};
    for (const item of this.sort) ordering[path(base, item.field)] = item.direction;
    if (this.sort.length) ordering.id ??= 1;
    const earlySort = this.sort.length && this.sort.every(s => s.field.table === base);
    if (earlySort) steps.push({ $sort: ordering });
    for (const { table, condition, optional } of this.joins) {
      if (!("field" in condition) || condition.op !== "$eq") throw new Error("Expected an equality join");
      const a = condition.field, b = condition.value as Field;
      const [foreign, source] = a.table === table ? [a, b] : [b, a];
      if (foreign.table !== table) throw new Error("Invalid join");
      const as = "__" + table.collectionName;
      steps.push({ $lookup: { from: table.collectionName, localField: path(base, source), foreignField: path(table, foreign), as } },
        { $unwind: { path: "$" + as, preserveNullAndEmptyArrays: optional } });
    }
    if (after.length) steps.push({ $match: filter(base, and(...after)) });
    if (this.sort.length && !earlySort) steps.push({ $sort: ordering });
    if (this.max !== undefined) steps.push({ $limit: this.max });
    if (this.projection) {
      const project: Document = { _id: 0 };
      const count = Object.values(this.projection).some(e => "kind" in e && e.kind === "count");
      if (this.grouped || count) {
        steps.push({ $group: { _id: this.grouped ? "$" + path(base, this.grouped) : null, n: { $sum: 1 } } });
      }
      for (const [key, field] of Object.entries(this.projection)) {
        project[key] = "kind" in field ? "$n" : this.grouped ? "$_id" : "$" + path(base, field);
      }
      steps.push({ $project: project });
    } else if (this.joins.length) steps.push({ $unset: this.joins.map(j => "__" + j.table.collectionName) });
    return steps;
  }

  private async run() {
    const steps = this.pipeline();
    const rows = await (await collection(this.table!)).aggregate(steps, { session: this.session }).toArray();
    if (!rows.length && !this.grouped && this.projection && Object.values(this.projection).some(e => "kind" in e && e.kind === "count")) {
      return [Object.fromEntries(Object.keys(this.projection).map(k => [k, 0]))];
    }
    if (this.projection) {
      const keys = Object.keys(this.projection);
      return rows.map(row => Object.fromEntries(keys.map(key => [key, row[key]])));
    }
    return rows;
  }

  // Extra stages are built only by server code. Never accept a pipeline from a request.
  async page(page: number, size: number, prepare: Document[] = [], order: Document = {}, geoNear?: Document, hydrate: Document[] = []) {
    const steps = this.pipeline();
    if (geoNear) {
      const query = steps[0]?.$match ? steps.shift()!.$match : {};
      steps.unshift({ $geoNear: { ...geoNear, query, distanceField: "__meters" } });
      steps.at(-1)!.$project.distanceKm = { $divide: ["$__meters", 1000] };
    }
    const rows: Document[] = [];
    if (Object.keys(order).length) rows.push({ $sort: order });
    rows.push({ $skip: (page - 1) * size }, { $limit: size }, ...hydrate);
    const [result] = await (await collection(this.table!)).aggregate([
      ...steps, ...prepare, { $facet: { rows, total: [{ $count: "n" }] } },
    ], { session: this.session }).toArray();
    return { rows: result.rows, total: result.total[0]?.n ?? 0 };
  }
}

class MutationBuilder {
  private condition?: Condition;
  private changes?: Record<string, unknown>;
  constructor(private readonly operation: "update" | "delete", private readonly table: TableDefinition, private session?: ClientSession) {}
  set(changes: Record<string, unknown>) { this.changes = withLocation(this.table, changes); return this; }
  where(condition: Condition) { this.condition = condition; return this; }
  async returning(projection?: Record<string, Field>) {
    const coll = await collection(this.table);
    const query = filter(this.table, this.condition ?? and());
    const options = { session: this.session };
    const row = this.operation === "delete"
      ? await coll.findOneAndDelete(query, options)
      : await coll.findOneAndUpdate(query, { $set: this.changes }, { ...options, returnDocument: "after" });
    if (!row) return [];
    return [projection ? Object.fromEntries(Object.entries(projection).map(([key, field]) => [key, row[field.key]])) : row];
  }
  private async apply() {
    const coll = await collection(this.table);
    const query = filter(this.table, this.condition ?? and());
    if (this.operation === "delete") await coll.deleteMany(query, { session: this.session });
    else await coll.updateMany(query, { $set: this.changes }, { session: this.session });
    return [];
  }
  then<TResult1 = unknown[], TResult2 = never>(resolve?: ((value: unknown[]) => TResult1 | PromiseLike<TResult1>) | null, reject?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null) {
    return this.apply().then(resolve, reject);
  }
}

class InsertBuilder {
  private prepared?: Promise<Record<string, unknown>[]>;
  constructor(private readonly table: TableDefinition, private session?: ClientSession) {}
  values(input: Record<string, unknown> | Record<string, unknown>[]) {
    const rows = Array.isArray(input) ? input : [input];
    this.prepared = (async () => {
      const count = rows.filter(r => r.id == null).length;
      let id = count ? await reserveIds(this.table, count, this.session) - count : 0;
      return rows.map(row => ({ ...applyDefaults(this.table, row), id: row.id ?? ++id }));
    })();
    return this;
  }
  async returning(projection?: Record<string, Field>) {
    if (!this.prepared) throw new Error("Insert values are required");
    const rows = await this.prepared;
    await (await collection(this.table)).insertMany(rows, { session: this.session });
    return projection ? rows.map((row) => Object.fromEntries(Object.entries(projection).map(([key, field]) => [key, row[field.key]]))) : rows;
  }
  then<TResult1 = Record<string, unknown>[], TResult2 = never>(resolve?: ((value: Record<string, unknown>[]) => TResult1 | PromiseLike<TResult1>) | null, reject?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null) {
    return this.returning().then(resolve, reject);
  }
}

type Database = {
  select(projection?: Record<string, Field | SqlExpression>): SelectBuilder;
  insert(table: TableDefinition): InsertBuilder;
  update(table: TableDefinition): MutationBuilder;
  delete(table: TableDefinition): MutationBuilder;
  execute(expression: SqlExpression): Promise<void>;
  transaction<T>(callback: (transaction: Database) => Promise<T>): Promise<T>;
};

function makeDatabase(session?: ClientSession): Database {
  return {
    select(projection?: Record<string, Field | SqlExpression>) { return new SelectBuilder(projection, session); },
    insert(table: TableDefinition) { return new InsertBuilder(table, session); },
    update(table: TableDefinition) { return new MutationBuilder("update", table, session); },
    delete(table: TableDefinition) { return new MutationBuilder("delete", table, session); },
    async transaction<T>(callback: (transaction: Database) => Promise<T>) {
      if (session) return callback(makeDatabase(session));
      await getDatabase();
      const transaction = poolFor(databaseUrl).client.startSession();
      try {
        return await transaction.withTransaction(() => callback(makeDatabase(transaction)), {
          readConcern: { level: "snapshot" }, writeConcern: { w: "majority" },
        });
      } finally {
        await transaction.endSession();
      }
    },
    async execute(expression: SqlExpression) {
      if (expression.kind !== "raw") return;
      await (await getDatabase()).command({ ping: 1 });
    },
  };
}
export async function withMongoTransaction<T>(callback: (database: Db, session: ClientSession) => Promise<T>): Promise<T> {
  const database = await getDatabase();
  const session = poolFor(databaseUrl).client.startSession();
  try {
    return await session.withTransaction(() => callback(database, session), {
      readConcern: { level: "snapshot" }, writeConcern: { w: "majority" },
    });
  } finally { await session.endSession(); }
}
export const db = makeDatabase();

export async function closeMongoConnection() {
  const pool = pools.get(databaseUrl);
  pools.delete(databaseUrl);
  await pool?.client.close();
}
