import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { registerHooks } from "node:module";
import { NextRequest } from "next/server.js";
import { totpAt } from "../src/lib/totp.mjs";
import bcrypt from "bcryptjs";
import { MongoClient } from "mongodb";

test("marketplace routes on a disposable local replica set", async t => {
  const uri = new URL(process.env.TEST_REPLICA_URI);
  assert.equal(uri.protocol, "mongodb:");
  assert.equal(uri.hostname, "127.0.0.1");
  uri.pathname = "/offera_test_" + crypto.randomUUID().replaceAll("-", "");
  Object.assign(process.env, {
    DATABASE_URL:uri.href, MONGODB_URI:uri.href, NODE_ENV:"test", JWT_SECRET:crypto.randomUUID(),
    MAIL_USER:"mock", MAIL_APP_PASSWORD:"mock", FCM_SERVER_KEY:"", MERCHANT_GEO_INDEX:"true",
  });
  const hooks = registerHooks({
    resolve(id, context, next) {
      if (id === "@/lib/mail") return { shortCircuit:true, url:"data:text/javascript," +
        encodeURIComponent("export function sendOtpEmail(email, code) { globalThis.testMail = { email, code }; }") };
      if (id === "next/server") return next("next/server.js",context);
      if (id === "@/db" || id === "@/db/query") return next(new URL("../src/db/query.ts",import.meta.url).href,context);
      if (id === "@/db/schema") return next(new URL("../src/db/schema.ts",import.meta.url).href,context);
      if (id.startsWith("@/lib/")) return next(new URL("../src/"+id.slice(2)+(id.endsWith(".mjs")?"":".js"),import.meta.url).href,context);
      if (id === "./push") return next("./push.js",context);
      return next(id,context);
    },
  });
  const { getMongoDb, closeMongoConnection } = await import("../src/db/query.ts");
  const raw = await getMongoDb();
  assert.equal(raw.databaseName,uri.pathname.slice(1));
  t.after(async () => {
    hooks.deregister();
    delete globalThis.testMail;
    try { await raw.dropDatabase(); } finally { await closeMongoConnection(); }
  });
  const run = (mode, opts = {}) => spawnSync(process.execPath, ["--experimental-transform-types","scripts/seed-dev.mjs",mode],
    { env:{...process.env,...opts}, encoding:"utf8", timeout:30000 });
  const setup = mode => {
    const result = run(mode);
    assert.equal(result.status,0,result.stderr);
  };
  async function api(path, cookies = {}, data, expected = 200, method = data ? "POST" : "GET") {
    const [base,param,child] = path.split("?")[0].split("/");
    const key = {auth:"action",admin:"resource",analytics:"scope"}[base] || "id";
    const routePath = base === "admin" && ["disputes", "health"].includes(param)
      ? "admin/" + param : base+(param?"/["+key+"]":"")+(child?"/[id]":"");
    const route = await import("../src/app/api/v1/"+routePath+"/route.js");
    const req = new NextRequest("https://example.invalid/api/v1/"+path,{
      method,body:JSON.stringify(data),headers:{
        "content-type":"application/json","x-csrf-token":cookies.dl_csrf || "",
        cookie:Object.entries(cookies).map(([k,v])=>k+"="+v).join("; "),
      },
    });
    const res = await route[method](req,{params:Promise.resolve({[key]:param,...(child ? {id:child} : {})})});
    for (const c of res.cookies?.getAll() || []) cookies[c.name] = c.value;
    const result = await res.json();
    if (expected) assert.equal(res.status,expected,path+" "+res.status+" "+(result.error || ""));
    return {...result,httpStatus:res.status};
  }
  await api("cities");
  await api("offers");
  assert.equal(await raw.collection("cities").countDocuments(),0);
  assert.match(run("dev",{NODE_ENV:"production"}).stderr,/Demo seed blocked/);
  await t.test("production initialization creates only reference records", async () => {
    const target = new URL(uri);
    target.pathname += "_init";
    const client = await MongoClient.connect(target.href);
    const clean = client.db(target.pathname.slice(1));
    try {
      const result = run("init",{NODE_ENV:"production",DATABASE_URL:target.href,MONGODB_URI:target.href});
      assert.equal(result.status,0,result.stderr);
      assert.equal(await clean.collection("cities").countDocuments(),8);
      for (const table of ["users","customers","merchants","claims","offers"]) {
        assert.equal(await clean.collection(table).countDocuments(),0);
      }
    } finally {
      try { await clean.dropDatabase(); } finally { await client.close(); }
    }
  });
  // External CLI writes are observed on cache expiry or a process restart.
  globalThis.offeraReferences.clear();
  setup("dev");
  assert.match(run("dev").stderr,/empty database/);
  setup("indexes");
  setup("indexes");
  await raw.collection("merchants").updateOne({id:1},{$unset:{geoPoint:1}});
  setup("geo");
  await t.test("idle delivery worker starts and exits with ephemeral test credentials", async () => {
    const { generateVAPIDKeys } = await import("web-push");
    const keys = generateVAPIDKeys();
    const result = spawnSync(process.execPath, ["scripts/store-worker.mjs", "--once"], {
      env: { ...process.env, WEB_PUSH_CONTACT: "mailto:test@example.invalid",
        WEB_PUSH_PUBLIC_KEY: keys.publicKey, WEB_PUSH_PRIVATE_KEY: keys.privateKey },
      timeout: 15000,
    });
    assert.equal(result.status, 0);
  });
  assert.equal((await raw.collection("merchants").findOne({id:1})).geoPoint.type,"Point");
  await t.test("reference initialization preserves edits and counts", async () => {
    await raw.collection("cities").updateOne({slug:"pune"},{$set:{name:"Custom"}});
    setup("init");
    setup("init");
    assert.equal(await raw.collection("cities").countDocuments(),8);
    assert.equal(await raw.collection("cities").countDocuments({name:"Custom"}),1);
  });
  await t.test("literal search, paging, geospatial ranking and categories", async () => {
    for (const path of ["categories","areas?cityId=1","notifications","auth/me"]) await api(path);
    for (const sort of ["popular","discount","nearest","expiring","featured","new"]) {
      const path = "offers?city=kolhapur&lat=16.7&lng=74.2&limit=5&sort=" + sort;
      const a = await api(path), b = await api(path+"&page=2");
      assert.equal(a.total,b.total);
      assert.equal(new Set([...a.offers,...b.offers].map(o=>o.id)).size,10);
      assert.ok(a.offers.every(o=>o.city.slug==="kolhapur" && Number.isFinite(o.distanceKm)));
    }
    const {merchants} = await api("merchants?city=kolhapur&lat=16.7&lng=74.2&limit=5");
    assert.equal(merchants.length,5);
    assert.ok(merchants.every((m,i)=>!i || merchants[i-1].distanceKm<=m.distanceKm));
    process.env.MERCHANT_GEO_INDEX = "false";
    const fallback = await api("merchants?city=kolhapur&lat=16.7&lng=74.2&limit=5");
    assert.deepEqual(fallback.merchants.map(m=>m.id),merchants.map(m=>m.id));
    process.env.MERCHANT_GEO_INDEX = "true";
    const cat = (await api("offers?limit=1")).offers[0].category.slug;
    const filtered = await api("offers?category="+cat);
    assert.ok(filtered.total && filtered.offers.every(o=>o.category.slug===cat));
    assert.equal((await api("offers?q=.*")).total,0);
    await api("offers?q=%5B");
    for (const path of ["offers?q="+"a".repeat(101),"offers?page=-1","merchants?lat=91&lng=0"]) await api(path,{},undefined,400);
  });
  const shop = await raw.collection("merchants").findOne({status:"APPROVED"});
  const password = crypto.randomUUID();
  const passwordHash = bcrypt.hashSync(password, 5);
  async function login(role,id) {
    const email = role.toLowerCase()+id+"@example.invalid";
    const cookies = {};
    const account = {id,role,email,username:email,name:"Test Customer",phone:String(9000000000+id),passwordHash,active:true,status:"ACTIVE",sessionVersion:0};
    await raw.collection(role==="CUSTOMER"?"customers":"users").updateOne({id},{$set:account},{upsert:true});
    await api("auth/me",cookies);
    await api("auth/"+role.toLowerCase()+"-login",cookies,{email,username:email,password});
    assert.equal(globalThis.testMail.email,email);
    await api("auth/login-otp",cookies,{role,email,code:globalThis.testMail.code});
    return cookies;
  }
  const merchant = await login("MERCHANT",shop.userId);
  await t.test("admin MFA gate, merchant isolation, stats and session revocation", async context => {
    const admin = await login("ADMIN",80001);
    await api("admin/stats",admin,undefined,401);
    await api("admin/stats",merchant,undefined,403);
    const {secret} = await api("auth/admin-mfa-setup",admin,{});
    const code = totpAt(secret,Math.floor(Date.now()/30000));
    const {recoveryCodes} = await api("auth/admin-mfa-verify",admin,{code});
    assert.equal(recoveryCodes.length,10);
    const count = (await api("categories")).categories.length;
    await api("categories",admin,{name:"Test department"},201);
    assert.equal((await api("categories")).categories.length,count+1);
    const {stats} = await api("admin/stats",admin);
    assert.equal(stats.claims,await raw.collection("claims").countDocuments());
    for (const path of ["analytics/admin","admin/merchants","admin/users","admin/offers","admin/claims","categories?admin=1"]) await api(path,admin);
    const {totals} = await api("analytics/merchant",merchant);
    assert.equal(totals.claims,await raw.collection("claims").countDocuments({merchantId:shop.id}));
    const claims = await api("claims?limit=3",merchant);
    assert.equal(claims.total,totals.claims);
    assert.ok(claims.claims.every(c=>c.merchantId===shop.id));
    await context.test("store followers and scheduled visibility", async () => {
      const { storeFeed } = await import("../src/lib/store-alerts.mjs");
      const uid = 81000;
      const shopper = await login("CUSTOMER",uid);
      const follow = { merchantId:shop.id, following:true };
      await api("follows",{},undefined,401);
      await api("follows",merchant,follow,401,"PUT");
      await api("follows",shopper,follow,200,"PUT");
      await api("follows",shopper,follow,200,"PUT");
      assert.equal((await api("follows",shopper)).stores.length,1);
      assert.ok((await api("merchants/"+shop.id,shopper)).following);
      const id = 88001;
      const start = new Date(Date.now()+30000);
      await raw.collection("offers").insertOne({
        id, merchantId:shop.id, title:"Follow test", startsAt:start, expiresAt:new Date(Date.now()+120000),
        status:"PENDING_REVIEW", updatedAt:new Date(),
      });
      const { deliverBatch } = await import("../src/lib/store-worker.mjs");
      const subscription = {
        endpoint:"https://fcm.googleapis.com/mock",
        keys:{auth:"a".repeat(22),p256dh:"b".repeat(87)},
      };
      process.env.WEB_PUSH_PUBLIC_KEY = "local";
      process.env.WEB_PUSH_PRIVATE_KEY = "local";
      process.env.WEB_PUSH_CONTACT = "mailto:test@example.invalid";
      await api("store-device",shopper,{enabled:true,subscription},200,"PUT");
      const baseline = await raw.collection("notifications").countDocuments();
      await raw.collection("store_follows").insertMany(Array.from({length:5000},(_,index)=>({
        _id:100000+index,stores:[{id:shop.id,since:new Date(0)}],
      })));
      const path = "admin/offers/"+id;
      await api(path,admin,{action:"approve"},200,"PATCH");
      assert.equal(await raw.collection("notifications").countDocuments(),baseline+1);
      assert.equal(await raw.collection("offers").countDocuments({id,pushDue:start}),1);
      assert.equal((await storeFeed(raw,uid)).length,0);
      assert.equal((await storeFeed(raw,uid,start))[0].offerId,id);
      assert.equal((await storeFeed(raw,uid+1,start)).length,0);
      const sent = [];
      const mockDelivery = async (_,p) => sent.push(JSON.parse(p));
      assert.equal((await deliverBatch(raw,mockDelivery)).idle,true);
      const jobs = await Promise.all([deliverBatch(raw,mockDelivery,start),deliverBatch(raw,mockDelivery,start)]);
      assert.equal(jobs.filter(j=>j.idle).length,1);
      assert.equal(sent.length,1);
      assert.equal(sent[0].offerId,id);
      await raw.collection("offers").updateOne({id},{$set:{pushDue:start}});
      await deliverBatch(raw,mockDelivery,start);
      assert.equal(sent.length,1);
      await api("store-device",shopper,{enabled:false,subscription},200,"PUT");
      assert.equal(await raw.collection("store_devices").countDocuments(),0);
      await raw.collection("offers").updateOne({id},{$set:{startsAt:new Date(0),alertAt:new Date()}});
      await api(path,admin,{action:"approve"},200,"PATCH");
      assert.equal((await deliverBatch(raw,mockDelivery)).idle,true);
      const notices = async cookies => (await api("notifications",cookies)).notifications.filter(n=>n.offerId===id);
      assert.equal((await notices(shopper)).length,1);
      assert.equal((await notices({})).length,0);
      await api("follows",shopper,{...follow,following:false},200,"PUT");
      assert.equal((await notices(shopper)).length,0);
    });
    await api("auth/logout",{}, {},403);
    const old = {...admin};
    await api("auth/logout",admin,{});
    await api("admin/stats",old,undefined,401);
  });
  const offer = await raw.collection("offers").findOne({merchantId:shop.id});
  delete offer._id;
  Object.assign(offer,{status:"APPROVED",startsAt:new Date(Date.now()-10000),expiresAt:new Date(Date.now()+86400000),claimCount:0,maxClaims:1,maxPerPhone:1});
  await t.test("simultaneous last-slot claims and redemption have one winner each", async () => {
    await raw.collection("offers").insertOne({...offer,id:90001});
    const customers = [];
    for (let i=1;i<=4;i++) customers.push(await login("CUSTOMER",90000+i));
    const attempts = await Promise.all(customers.map(c=>api("claims",c,{offerId:90001,acceptTerms:true},0)));
    assert.deepEqual(attempts.map(r=>r.httpStatus).sort(),[201,409,409,409]);
    const claim = attempts.find(r=>r.httpStatus===201).claim;
    const other = await raw.collection("merchants").findOne({id:{$ne:shop.id},status:"APPROVED"});
    await api("claims/"+claim.id,await login("MERCHANT",other.userId),{action:"redeem"},404,"PATCH");
    const results = await Promise.all([1,2,3].map(()=>api("claims/"+claim.id,merchant,{action:"redeem"},0,"PATCH")));
    assert.deepEqual(results.map(r=>r.httpStatus).sort(),[200,409,409]);
    assert.equal(await raw.collection("claims").countDocuments({offerId:90001}),1);
  });
  await t.test("device batches, transient retries, revoked sessions and expired endpoints", async () => {
    const { deliverBatch } = await import("../src/lib/store-worker.mjs");
    const start = new Date();
    const future = new Date(+start + 3600000);
    const ids = Array.from({length:45},(_,i)=>200000+i);
    await raw.collection("customers").insertMany(ids.map(id=>({id,active:true,sessionVersion:0})));
    await raw.collection("sessions").insertMany(ids.map(id=>({
      userId:id,sessionVersion:0,role:"CUSTOMER",sessionIdHash:"mock-"+id,
      lastActivity:start,expiresAt:future,revokedAt:id===ids[1]?start:null,
    })));
    await raw.collection("store_follows").insertMany(ids.map(id=>({
      _id:id,pushUntil:future,stores:[{id:shop.id,since:start}],
    })));
    await raw.collection("store_devices").insertMany(ids.map(id=>({
      customerId:id,sessionIdHash:"mock-"+id,registeredAt:start,expiresAt:future,
      subscription:{endpoint:"https://fcm.googleapis.com/mock/"+id,keys:{auth:"a".repeat(22),p256dh:"b".repeat(87)}},
    })));
    await raw.collection("offers").insertOne({...offer,id:88002,alertAt:start,pushDue:start,expiresAt:future});
    let active = 0, peak = 0, tries = 0;
    const successes = new Set();
    const send = async ({endpoint}) => {
      active++;
      peak = Math.max(peak,active);
      await new Promise(resolve=>setTimeout(resolve,2));
      active--;
      const id = Number(endpoint.split("/").at(-1));
      if (id===ids[0] && !tries++) throw Object.assign(Error("retry"),{statusCode:503});
      if (id===ids[2]) throw Object.assign(Error("gone"),{statusCode:410});
      assert.ok(!successes.has(id));
      successes.add(id);
    };
    for (let i=0;i<6;i++) {
      const result = await deliverBatch(raw,send,new Date(+start+i*31000));
      if (result.idle) break;
      assert.ok(result.sent<=20);
    }
    assert.equal(peak,4);
    assert.equal(successes.size,43);
    assert.equal(tries,2);
    assert.equal(successes.has(ids[1]),false);
    assert.equal(await raw.collection("store_devices").countDocuments({customerId:ids[2]}),0);
  });
  await t.test("phase 5 weekly visibility and claim enforcement", async () => {
    const now = new Date();
    const { indiaClock } = await import("../src/lib/offer-schedule.mjs");
    const { day } = indiaClock(now);
    await raw.collection("offers").insertOne({ ...offer, id: 91001, title: "ScheduledPhaseTest",
      weekdays: [(day + 1) % 7], dailyStartMinute: null, dailyEndMinute: null });
    assert.equal((await api("offers?q=ScheduledPhaseTest")).total, 0);
    const shopper = await login("CUSTOMER", 91000);
    await api("claims", shopper, { offerId: 91001, acceptTerms: true }, 409);
    await raw.collection("offers").updateOne({ id: 91001 }, { $set: { weekdays: [day] } });
    assert.equal((await api("offers?q=ScheduledPhaseTest")).total, 1);
    await api("claims", shopper, { offerId: 91001, acceptTerms: true }, 201);
  });
  await t.test("disputes enforce ownership, deduplicate and restrict admin roles", async () => {
    await raw.collection("security_rate_limits").deleteMany({});
    const shopper = await login("CUSTOMER", 91000);
    const claim = await raw.collection("claims").findOne({ customerId: 91000, offerId: 91001 });
    const body = { claimId: claim.claimId, reason: "CLAIM_REJECTED", details: "The store declined my claim." };
    await api("disputes", await login("CUSTOMER", 91002), body, 404);
    const { dispute } = await api("disputes", shopper, body, 201);
    await api("disputes", shopper, body, 409);
    await raw.collection("security_rate_limits").deleteMany({});
    const admin = await login("ADMIN", 91003);
    const { secret } = await api("auth/admin-mfa-setup", admin, {});
    await api("auth/admin-mfa-verify", admin, { code: totpAt(secret, Math.floor(Date.now()/30000)) });
    await raw.collection("users").updateOne({ id: 91003 }, { $set: { adminRole: "SUPPORT" } });
    await api("admin/users", admin, undefined, 403);
    await api("admin/settings", admin, undefined, 403);
    await api("admin/fraud", admin, undefined, 403);
    await raw.collection("users").updateOne({ id: 91003 }, { $set: { adminRole: "MODERATOR" } });
    await api("admin/fraud", admin, { phone: claim.customerPhone, note: "Reviewed claim history" }, 200, "PATCH");
    assert.equal(await raw.collection("fraud_reviews").countDocuments({ _id: claim.customerPhone }), 1);
    await raw.collection("users").updateOne({ id: 91003 }, { $set: { adminRole: "SUPPORT" } });
    await api("admin/disputes", admin);
    await api("admin/disputes", admin, { id: dispute.id, status: "RESOLVED", note: "Skip review" }, 409, "PATCH");
    await api("admin/disputes", admin, { id: dispute.id, status: "IN_REVIEW", note: "Investigating" }, 200, "PATCH");
    await api("admin/disputes", admin, { id: dispute.id, status: "RESOLVED", note: "Issue resolved" }, 200, "PATCH");
    assert.equal((await api("disputes", shopper)).disputes[0].status, "RESOLVED");
  });
  await t.test("captured payment settlement is amount checked and idempotent", async () => {
    const { settlePayment } = await import("../src/lib/payments.js");
    await raw.collection("payment_orders").insertOne({ _id: "order_test123", merchantId: shop.id,
      plan: "GROWTH", amount: 10000, status: "CREATED" });
    const original = globalThis.fetch;
    let amount = 9999;
    globalThis.fetch = async () => Response.json({ order_id: "order_test123", status: "captured", amount, currency: "INR" });
    try {
      await assert.rejects(settlePayment("order_test123", "pay_test123", shop.id));
      amount = 10000;
      await assert.rejects(settlePayment("order_test123", "pay_test123", shop.id + 1));
      const result = await Promise.all([1,2,3].map(() => settlePayment("order_test123", "pay_test123", shop.id)));
      assert.equal(result.filter(r => !r.alreadyPaid).length, 1);
      assert.equal(await raw.collection("subscriptions").countDocuments({ paymentRef: "pay_test123" }), 1);
    } finally { globalThis.fetch = original; }
  });
  await t.test("synthetic catalog paging under concurrent reads", async () => {
    await raw.collection("offers").insertMany(Array.from({length:1000},(_,i)=>({...offer,id:100000+i,title:"Synthetic "+i})));
    const times = [];
    for (let i=0;i<4;i++) await Promise.all(Array.from({length:5},async (_,j)=>{
      const start = performance.now();
      const result = await api("offers?q=Synthetic&page="+(1+i*5+j)+"&limit=12");
      times.push(performance.now()-start);
      assert.equal(result.total,1000);
      assert.equal(result.offers.length,12);
    }));
    times.sort((a,b)=>a-b);
    t.diagnostic("Local 20 reads, concurrency 5, p95 "+Math.round(times[18])+" ms");
  });
});
