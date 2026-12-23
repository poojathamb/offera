import { MongoClient, type Collection, type Db, type ClientSession } from "mongodb";
import type { TableDefinition } from "./schema";

const databaseUrl = process.env.DATABASE_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/offera";
const client = new MongoClient(databaseUrl);
let databasePromise: Promise<Db> | undefined;

async function getDatabase() {
  databasePromise ??= client.connect().then((connected) => {
    const databaseName = new URL(databaseUrl).pathname.slice(1) || "offera";
    return connected.db(databaseName);
  }).catch((error) => {
    // Let the next request reconnect after a failed initial connection.
    databasePromise = undefined;
    throw error;
  });
  return databasePromise;
}

export async function getMongoDb() {
  return getDatabase();
}

type Condition = (row: Record<string, unknown>, joined: Record<string, Record<string, unknown>>) => boolean;
type Field = { table: TableDefinition; key: string };
type SqlExpression = { kind: "count" | "raw"; value?: string };

function valueFor(field: Field, row: Record<string, unknown>, joined: Record<string, Record<string, unknown>>) {
  return (joined[field.table.collectionName] || row)[field.key];
}

function conditionFor(field: Field, operator: (value: unknown) => boolean): Condition {
  return (row, joined) => operator(valueFor(field, row, joined));
}

function compare(left: unknown, right: unknown) {
  const normalize = (value: unknown) => value instanceof Date ? value.getTime() : value as string | number;
  if (left == null || right == null) return undefined;
  return normalize(left) < normalize(right) ? -1 : normalize(left) > normalize(right) ? 1 : 0;
}

function resolveConditionValue(value: unknown, row: Record<string, unknown>, joined: Record<string, Record<string, unknown>>) {
  return value && typeof value === "object" && "table" in value && "key" in value
    ? valueFor(value as Field, row, joined)
    : value;
}

export const eq = (field: Field, value: unknown): Condition => (row, joined) =>
  valueFor(field, row, joined) === resolveConditionValue(value, row, joined);
export const ne = (field: Field, value: unknown): Condition => (row, joined) =>
  valueFor(field, row, joined) !== resolveConditionValue(value, row, joined);
export const gte = (field: Field, value: unknown): Condition => conditionFor(field, (actual) => (compare(actual, value) ?? -1) >= 0);
export const lte = (field: Field, value: unknown): Condition => conditionFor(field, (actual) => (compare(actual, value) ?? 1) <= 0);
export const ilike = (field: Field, value: string): Condition => conditionFor(field, (actual) => new RegExp(value.replace(/%/g, ".*"), "i").test(String(actual ?? "")));
export const isNull = (field: Field): Condition => conditionFor(field, (value) => value == null);
export const and = (...conditions: Condition[]): Condition => (row, joined) => conditions.every((condition) => condition(row, joined));
export const or = (...conditions: Condition[]): Condition => (row, joined) => conditions.some((condition) => condition(row, joined));
export const inArray = (field: Field, values: unknown[]): Condition => conditionFor(field, (value) => values.includes(value));
export const asc = (field: Field) => ({ field, direction: 1 as const });
export const desc = (field: Field) => ({ field, direction: -1 as const });
export const sql = (strings: TemplateStringsArray, ...values: unknown[]): SqlExpression => ({
  kind: strings.join("").includes("count") ? "count" : "raw",
  value: values.map(String).join(""),
});

function applyDefaults(table: TableDefinition, input: Record<string, unknown>) {
  const row = { ...input };
  for (const [key, defaultValue] of Object.entries(table.defaults || {})) {
    if (row[key] === undefined) row[key] = typeof defaultValue === "function" ? (defaultValue as () => unknown)() : defaultValue;
  }
  return row;
}

async function collection(table: TableDefinition): Promise<Collection<Record<string, unknown>>> {
  return (await getDatabase()).collection(table.collectionName);
}

async function nextId(table: TableDefinition, session?: ClientSession) {
  const counters = (await getDatabase()).collection<{ _id: string; value: number }>("__counters");
  const result = await counters.findOneAndUpdate(
    { _id: table.collectionName },
    { $inc: { value: 1 } },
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
    try { return await Promise.resolve(this.run()).then(resolve, reject); } catch (error) { return Promise.reject(error).then(resolve, reject); }
  }
  private async run() {
    if (!this.table) throw new Error("A table is required for select");
    const baseRows = await (await collection(this.table)).find({}, { session: this.session }).toArray();
    const joinedRows = baseRows.map((row) => ({ row, joined: { [this.table!.collectionName]: row } }));
    for (const join of this.joins) {
      const joinTable = join.table;
      const joinRows = await (await collection(joinTable)).find({}, { session: this.session }).toArray();
      const next: typeof joinedRows = [];
      for (const item of joinedRows) {
        let matched = false;
        for (const joinRow of joinRows) {
          const merged = { ...item.joined, [joinTable.collectionName]: joinRow };
          if (join.condition(item.row, merged)) {
            matched = true;
            next.push({ row: item.row, joined: merged });
          }
        }
        if (join.optional && !matched) next.push(item);
      }
      joinedRows.splice(0, joinedRows.length, ...next);
    }
    let rows = this.condition ? joinedRows.filter((item) => this.condition!(item.row, item.joined)) : joinedRows;
    if (this.grouped) {
      const groups = new Map<unknown, number>();
      for (const item of rows) groups.set(valueFor(this.grouped, item.row, item.joined), (groups.get(valueFor(this.grouped, item.row, item.joined)) || 0) + 1);
      return [...groups].map(([key, count]) => ({ [this.grouped!.key]: key, n: count }));
    }
    if (this.projection && Object.values(this.projection).some((expression) => "kind" in expression && expression.kind === "count")) {
      return [Object.fromEntries(Object.entries(this.projection).map(([key, expression]) => [key, "kind" in expression ? rows.length : valueFor(expression, rows[0]?.row || {}, rows[0]?.joined || {})]))];
    }
    rows.sort((a, b) => {
      for (const sort of this.sort) {
        const difference = compare(valueFor(sort.field, b.row, b.joined), valueFor(sort.field, a.row, a.joined)) ?? 0;
        if (difference) return difference * sort.direction;
      }
      return 0;
    });
    if (this.max !== undefined) rows = rows.slice(0, this.max);
    return rows.map(({ row, joined }) => this.projection
      ? Object.fromEntries(Object.entries(this.projection).map(([key, expression]) => [key, "kind" in expression ? null : valueFor(expression, row, joined)]))
      : row);
  }
}

class MutationBuilder {
  private condition?: Condition;
  private changes?: Record<string, unknown>;
  constructor(private readonly operation: "update" | "delete", private readonly table: TableDefinition, private session?: ClientSession) {}
  set(changes: Record<string, unknown>) { this.changes = changes; return this; }
  where(condition: Condition) { this.condition = condition; return this; }
  async returning(projection?: Record<string, Field>) {
    const coll = await collection(this.table);
    const rows = await coll.find({}, { session: this.session }).toArray();
    const matches = rows.filter((row) => !this.condition || this.condition(row, { [this.table.collectionName]: row }));
    if (this.operation === "delete") await coll.deleteMany({ _id: { $in: matches.map((row) => row._id) } }, { session: this.session });
    else for (const row of matches) await coll.updateOne({ _id: row._id }, { $set: this.changes }, { session: this.session });
    const updated = this.operation === "delete" ? matches : matches.map((row) => ({ ...row, ...this.changes }));
    return projection ? updated.map((row) => Object.fromEntries(Object.entries(projection).map(([key, field]) => [key, row[field.key]]))) : updated;
  }
  then<TResult1 = unknown[], TResult2 = never>(resolve?: ((value: unknown[]) => TResult1 | PromiseLike<TResult1>) | null, reject?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null) {
    return this.returning().then(resolve, reject);
  }
}

class InsertBuilder {
  private prepared?: Promise<Record<string, unknown>[]>;
  constructor(private readonly table: TableDefinition, private session?: ClientSession) {}
  values(input: Record<string, unknown> | Record<string, unknown>[]) {
    const rows = Array.isArray(input) ? input : [input];
    this.prepared = Promise.all(rows.map(async (row) => ({ ...applyDefaults(this.table, row), id: row.id ?? await nextId(this.table, this.session) })));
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
      const transaction = client.startSession();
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
      await getDatabase();
    },
  };
}
export const db = makeDatabase();

export async function closeMongoConnection() {
  await client.close();
  databasePromise = undefined;
}
