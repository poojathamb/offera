import { installAlertIndexes } from "../src/lib/store-alerts.mjs";
import { config } from "dotenv";
import { CATEGORY_SEED, PLAN_DEFAULTS } from "../src/lib/constants.js";
import * as schema from "../src/db/schema.ts";
import { MongoClient } from "mongodb";

const mode = process.argv[2];
config({ path: [".env.local", ".env"], quiet: true });
const uri = process.env.DATABASE_URL || process.env.MONGODB_URI;
if (!uri || process.argv.length !== 3) throw Error("Specify a named database. Reset is disabled.");
const target = new MongoClient(uri);
const name = target.db().databaseName;
if (!/^[a-z0-9_-]+$/i.test(name) || ["admin","local","config","test"].includes(name)) throw Error("Use a named application database.");
if (["dev", "staging"].includes(mode)) {
  const dev = mode === "dev";
  const allowed = dev ? /^offera_(dev|demo|test)(_[a-z0-9]+)*$/i : /^offera_staging(_[a-z0-9]+)*$/i;
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production" || !allowed.test(name) ||
      (dev && !/^mongodb:\/\/(?:[^@/]+@)?(?:127\.0\.0\.1|localhost)(?::\d+)?\//i.test(uri)) ||
      (!dev && process.env.CONFIRM_STAGING_DB !== name)) throw Error("Demo seed blocked for this environment or database.");
}

// Load the database module only after resolving the target environment.
const { cityDefaults, areaNames, seed, migrateCustomers } = await import("../src/lib/seed.js");
const { db, getMongoDb, closeMongoConnection, eq, and } = await import("../src/db/query.ts");
try {
  const raw = await getMongoDb();
  if (raw.databaseName !== name) throw Error("Database mismatch");
  if (mode === "indexes") {
    await installAlertIndexes(raw);
    const indexes = {
      offers: [{createdAt:-1,id:1},{status:1,cityId:1,createdAt:-1,id:1}, {status:1,cityId:1,categoryId:1,expiresAt:1},
        {merchantId:1,status:1,expiresAt:1,startsAt:1}, {merchantId:1,createdAt:-1,id:1}],
      merchants: [{userId:1}, {status:1,cityId:1,categoryId:1}, {status:1,geoPoint:1}],
      cities: [{slug:1}], categories: [{slug:1}], areas: [{cityId:1,name:1}],
      users: [{email:1},{phone:1},{username:1}], customers: [{phone:1},{email:1}],
      claims: [{claimedAt:-1,id:1},{status:1},{offerId:1,customerId:1,status:1},{merchantId:1,claimedAt:-1,id:1},{customerId:1,claimedAt:-1,id:1}],
      subscriptions: [{status:1}], audit_logs: [{createdAt:-1,id:1}],
      notifications: [{audience:1,createdAt:-1,id:1}], settings: [{key:1}],
    };
    for (const [key, specs] of Object.entries(indexes)) {
      const coll = raw.collection(key);
      const existing = await coll.indexes().catch(e => { if (e.code !== 26) throw e; return []; });
      if (key !== "settings") specs.push({id:1});
      for (const spec of specs) {
        if (!existing.some(i => JSON.stringify(i.key) === JSON.stringify(spec))) await coll.createIndex(spec,
          key === "claims" && spec.offerId ? { name: "claims_offer_customer_status" } : {});
      }
    }
  } else if (mode === "geo") {
    const shops = raw.collection("merchants");
    const result = await shops.updateMany({
      geoPoint: null, lat: { $type: "number", $gte: -90, $lte: 90 }, lng: { $type: "number", $gte: -180, $lte: 180 },
      $expr: { $and: [{ $isNumber: "$lat" }, { $isNumber: "$lng" }] },
    }, [{ $set: { geoPoint: { type: "Point", coordinates: ["$lng", "$lat"] } } }]);
    await shops.createIndex({geoPoint:"2dsphere"});
    console.log("Locations added", result.modifiedCount);
  } else if (mode === "init" || mode === "customers") {
    const { cities, categories, areas, settings, customers } = schema;
    for (const table of mode === "init" ? [cities, categories, areas, settings] : [customers]) {
      const key = table.collectionName;
      const top = await raw.collection(key).find({id:{$type:"number"}}).sort({id:-1}).limit(1).next();
      await raw.collection("__counters").updateOne({_id:key}, {$max:{value:top?.id ?? 0}}, {upsert:true});
    }
    await db.transaction(async tx => {
      if (mode === "customers") return migrateCustomers(tx);
      async function ensure(table, row, ...keys) {
        const [current] = await tx.select().from(table).where(and(...keys.map(k => eq(table[k],row[k])))).limit(1);
        if (current) return current;
        return (await tx.insert(table).values(row).returning())[0];
      }
      for (const city of cityDefaults) {
        const { id } = await ensure(cities, city, "slug");
        for (const area of areaNames[city.slug]) await ensure(areas, {cityId:id,name:area}, "cityId","name");
      }
      for (const [i,c] of CATEGORY_SEED.entries()) await ensure(categories, {...c,sortOrder:i+1}, "slug");
      await ensure(settings, {key:"plans",value:JSON.stringify(PLAN_DEFAULTS)}, "key");
      await ensure(settings, {key:"paymentsEnabled",value:"false"}, "key");
    });
  } else if (mode === "dev" || mode === "staging") {
    for (const { name } of await raw.listCollections({}, {nameOnly:true}).toArray()) {
      if (await raw.collection(name).findOne({}, {projection:{_id:1}})) throw Error("Demo requires an empty database.");
    }
    await db.transaction(async tx => {
      if ((await tx.select().from(schema.cities).limit(1)).length) throw Error("Already initialized");
      await seed(tx);
    });
  } else throw Error("Unknown mode");
  console.log(mode, "completed");
} finally {
  await closeMongoConnection();
}
