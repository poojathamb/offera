import "dotenv/config";
import { MongoClient } from "mongodb";
import bcrypt from "bcryptjs";

const username = process.env.ADMIN_BOOTSTRAP_USERNAME;
const email = String(process.env.ADMIN_BOOTSTRAP_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
if (!username || !/^\S+@\S+\.\S+$/.test(email) || !password || password.length < 8) throw new Error("Set ADMIN_BOOTSTRAP_USERNAME, a valid ADMIN_BOOTSTRAP_EMAIL, and an ADMIN_BOOTSTRAP_PASSWORD of at least 8 characters.");
const uri = process.env.DATABASE_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/offera";
const client = new MongoClient(uri);
await client.connect();
const db = client.db(new URL(uri).pathname.slice(1) || "offera");
const existing = await db.collection("users").findOne({ role: "ADMIN" });
if (existing) throw new Error("An administrator already exists. Use the password rotation flow instead.");
await db.collection("users").insertOne({
  name: username, username, email, phone: null, passwordHash: await bcrypt.hash(password, 12),
  role: "ADMIN", active: true, status: "ACTIVE", phoneVerified: false, mustChangePassword: true,
  failedLoginAttempts: 0, sessionVersion: 0, createdAt: new Date(), updatedAt: new Date(),
});
console.log(`Administrator '${username}' created. Change the password on first login.`);
await client.close();
