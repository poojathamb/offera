import { cities, areas, categories, customers, users, merchants, offers, claims, notifications, subscriptions, settings, auditLogs } from "../db/schema.ts";
import { CATEGORY_SEED, PLAN_DEFAULTS } from "./constants.js";
import { eq, or } from "../db/query.ts";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

export const cityDefaults = [
    { name: "Kolhapur", slug: "kolhapur", lat: 16.705, lng: 74.2433, active: true, sortOrder: 1 },
    { name: "Sangli", slug: "sangli", lat: 16.8524, lng: 74.5815, active: true, sortOrder: 2 },
    { name: "Pune", slug: "pune", lat: 18.5204, lng: 73.8567, active: true, sortOrder: 3 },
    { name: "Solapur", slug: "solapur", lat: 17.6599, lng: 75.9064, active: true, sortOrder: 4 },
    { name: "Satara", slug: "satara", lat: 17.6805, lng: 74.0183, active: true, sortOrder: 5 },
    { name: "Nashik", slug: "nashik", lat: 19.9975, lng: 73.7898, active: true, sortOrder: 6 },
    { name: "Belgaum", slug: "belgaum", lat: 15.8497, lng: 74.4977, active: true, sortOrder: 7 },
    { name: "Mumbai", slug: "mumbai", lat: 19.076, lng: 72.8777, active: false, sortOrder: 8 },
  ];
export const areaNames = {
    kolhapur: ["Shahupuri", "Rajarampuri", "Tarabai Park", "Mahadwar Road", "Rankala", "Nagala Park", "Kawala Naka", "Ujlaiwadi", "Laxmipuri", "Kasba Bawada", "Shiroli", "Gandhinagar", "Bapat Camp", "Mangalwar Peth", "Phulewadi", "Vadgaon", "Pachgaon"],
    sangli: ["Vishrambag", "Ganpati Peth", "Miraj Road", "Sangli-Miraj Road", "Madhavnagar", "Kupwad", "Dhamni"],
    pune: ["FC Road", "Shivajinagar", "Kothrud", "Koregaon Park", "Viman Nagar", "Aundh", "Baner", "Hinjewadi", "Deccan", "Camp", "JM Road", "Karve Nagar", "Sadashiv Peth", "Magarpatta", "Wakad", "Kharadi", "Pimpri", "Hadapsar"],
    solapur: ["Sidheshwar Peth", "Bhada", "Akkalkot Road", "Vijapur Road", "Hotgi Road", "Barshi"],
    satara: ["Powai Naka", "Satara-Mahabaleshwar Road", "Rajapeth", "Krishnanagar"],
    nashik: ["College Road", "Panchavati", "Gangapur Road", "Indira Nagar", "Nashik Road"],
    belgaum: ["Tilakwadi", "Camp", "Nehru Nagar", "Angol", "Shahapur"],
    mumbai: ["Andheri", "Bandra", "Powai", "Lower Parel"],
  };

const IMG = {
  // Hotels / hospitality
  hotel1: "https://images.pexels.com/photos/6394574/pexels-photo-6394574.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  hotel2: "https://images.pexels.com/photos/29000312/pexels-photo-29000312.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  hotel3: "https://images.pexels.com/photos/14025910/pexels-photo-14025910.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  hotel4: "https://images.pexels.com/photos/261327/pexels-photo-261327.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  hotel5: "https://images.pexels.com/photos/1134176/pexels-photo-1134176.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  hotel6: "https://images.pexels.com/photos/259588/pexels-photo-259588.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Food / restaurants
  thali1: "https://images.pexels.com/photos/29148133/pexels-photo-29148133.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  thali2: "https://images.pexels.com/photos/35008222/pexels-photo-35008222.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  thali3: "https://images.pexels.com/photos/39323513/pexels-photo-39323513.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  thali4: "https://images.pexels.com/photos/958545/pexels-photo-958545.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  misal: "https://images.pexels.com/photos/17223838/pexels-photo-17223838.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  misal2: "https://images.pexels.com/photos/4331490/pexels-photo-4331490.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  sweets1: "https://images.pexels.com/photos/29148066/pexels-photo-29148066.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  sweets2: "https://images.pexels.com/photos/26730894/pexels-photo-26730894.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  bakery1: "https://images.pexels.com/photos/2113556/pexels-photo-2113556.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  bakery2: "https://images.pexels.com/photos/1855214/pexels-photo-1855214.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  pizza1: "https://images.pexels.com/photos/315755/pexels-photo-315755.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  pizza2: "https://images.pexels.com/photos/708587/pexels-photo-708587.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  biryani1: "https://images.pexels.com/photos/9609835/pexels-photo-9609835.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  biryani2: "https://images.pexels.com/photos/12737644/pexels-photo-12737644.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Cafe / coffee
  cafe1: "https://images.pexels.com/photos/19579088/pexels-photo-19579088.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  cafe2: "https://images.pexels.com/photos/2836945/pexels-photo-2836945.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  cafe3: "https://images.pexels.com/photos/19981006/pexels-photo-19981006.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  cafe4: "https://images.pexels.com/photos/302899/pexels-photo-302899.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Fashion
  saree1: "https://images.pexels.com/photos/8886948/pexels-photo-8886948.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  saree2: "https://images.pexels.com/photos/8886934/pexels-photo-8886934.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  saree3: "https://images.pexels.com/photos/7679720/pexels-photo-7679720.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  jewellery1: "https://images.pexels.com/photos/691046/pexels-photo-691046.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  jewellery2: "https://images.pexels.com/photos/1232931/pexels-photo-1232931.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  menswear1: "https://images.pexels.com/photos/2977513/pexels-photo-2977513.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Beauty / spa / salon
  salon1: "https://images.pexels.com/photos/7755473/pexels-photo-7755473.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  salon2: "https://images.pexels.com/photos/8834042/pexels-photo-8834042.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  spa1: "https://images.pexels.com/photos/3997989/pexels-photo-3997989.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  spa2: "https://images.pexels.com/photos/3869192/pexels-photo-3869192.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Fitness / gym / yoga
  gym1: "https://images.pexels.com/photos/40371849/pexels-photo-40371849.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  gym2: "https://images.pexels.com/photos/3888405/pexels-photo-3888405.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  yoga1: "https://images.pexels.com/photos/868097/pexels-photo-868097.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  yoga2: "https://images.pexels.com/photos/6740816/pexels-photo-6740816.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Electronics / mobile
  elec1: "https://images.pexels.com/photos/5099869/pexels-photo-5099869.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  elec2: "https://images.pexels.com/photos/26832584/pexels-photo-26832584.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  elec3: "https://images.pexels.com/photos/356056/pexels-photo-356056.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  elec4: "https://images.pexels.com/photos/3394651/pexels-photo-3394651.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Shopping / grocery / furniture / decor
  shopping1: "https://images.pexels.com/photos/1005638/pexels-photo-1005638.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  furniture1: "https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  decor1: "https://images.pexels.com/photos/1571463/pexels-photo-1571463.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  grocery1: "https://images.pexels.com/photos/264636/pexels-photo-264636.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Healthcare / pharmacy / clinic
  health1: "https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  health2: "https://images.pexels.com/photos/356043/pexels-photo-356043.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  health3: "https://images.pexels.com/photos/5215024/pexels-photo-5215024.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Education
  edu1: "https://images.pexels.com/photos/256541/pexels-photo-256541.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  edu2: "https://images.pexels.com/photos/207692/pexels-photo-207692.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Automobile
  auto1: "https://images.pexels.com/photos/164634/pexels-photo-164634.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  auto2: "https://images.pexels.com/photos/210143/pexels-photo-210143.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  auto3: "https://images.pexels.com/photos/356378/pexels-photo-356378.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Entertainment
  ent1: "https://images.pexels.com/photos/7991379/pexels-photo-7991379.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  ent2: "https://images.pexels.com/photos/1763075/pexels-photo-1763075.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  ent3: "https://images.pexels.com/photos/2747449/pexels-photo-2747449.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  // Travel
  travel1: "https://images.pexels.com/photos/1271619/pexels-photo-1271619.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  travel2: "https://images.pexels.com/photos/2325446/pexels-photo-2325446.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  travel3: "https://images.pexels.com/photos/1029604/pexels-photo-1029604.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
};

const d = (days, hours = 0) => new Date(Date.now() + days * 86400000 + hours * 3600000);

<<<<<<< HEAD
export async function migrateCustomers(db) {
  const legacyCustomers = await db.select().from(users).where(eq(users.role, "CUSTOMER"));
  for (const legacy of legacyCustomers) {
    if (!legacy.phone || !legacy.email || legacy.email.endsWith("@dealora.demo")) continue;
    const [current] = await db.select({ id: customers.id }).from(customers)
      .where(or(eq(customers.phone, legacy.phone), eq(customers.email, legacy.email)));
    if (!current) {
      await db.insert(customers).values({
        name: legacy.name, email: legacy.email, phone: legacy.phone, passwordHash: legacy.passwordHash,
        active: legacy.active, status: legacy.status, phoneVerified: legacy.phoneVerified,
        mustChangePassword: legacy.mustChangePassword, failedLoginAttempts: legacy.failedLoginAttempts,
        lockedUntil: legacy.lockedUntil, sessionVersion: legacy.sessionVersion,
        lastLoginAt: legacy.lastLoginAt, createdAt: legacy.createdAt, updatedAt: legacy.updatedAt,
      });
=======
const g = globalThis;

export async function ensureSeeded() {
  // Share in-flight setup and reuse successful initialization until process restart.
  if (g.__dlSeeded) return g.__dlSeeded;
  g.__dlSeeded = (async () => {
    const existing = await db.select().from(cities).limit(1);
    if (existing.length > 0) {
      const legacyCustomers = await db.select().from(users).where(eq(users.role, "CUSTOMER"));
      for (const legacy of legacyCustomers) {
        const [current] = await db.select({ id: customers.id }).from(customers).where(eq(customers.phone, legacy.phone));
        if (!current) {
          await db.insert(customers).values({
            name: legacy.name, email: legacy.email, phone: legacy.phone, passwordHash: legacy.passwordHash,
            active: legacy.active, status: legacy.status, phoneVerified: legacy.phoneVerified,
            mustChangePassword: legacy.mustChangePassword, failedLoginAttempts: legacy.failedLoginAttempts,
            lockedUntil: legacy.lockedUntil, sessionVersion: legacy.sessionVersion,
            lastLoginAt: legacy.lastLoginAt, createdAt: legacy.createdAt, updatedAt: legacy.updatedAt,
          });
        }
      }
      return;
>>>>>>> origin/main
    }
  }
}

export async function seed(db) {
  const t0 = Date.now();
  const cityRows = await db.insert(cities).values(cityDefaults).returning();
  const C = Object.fromEntries(cityRows.map((c) => [c.slug, c.id]));

  const areaRows = await db.insert(areas).values(
    Object.entries(areaNames).flatMap(([slug, names]) => names.map((name) => ({ cityId: C[slug], name })))
  ).returning();
  const A = Object.fromEntries(areaRows.map((a) => [a.name, a.id]));

  const catRows = await db.insert(categories).values(
    CATEGORY_SEED.map((c, i) => ({ ...c, sortOrder: i + 1 }))
  ).returning();
  const K = Object.fromEntries(catRows.map((c) => [c.slug, c.id]));

  // 50+ realistic merchants across Maharashtra
  const merchantKeys = [
    "rajwada","dehaati","panchganga","shahu","glowgo","irontemple","vijay","annapurna","rankalaresort","brightpath",
    "stylestudio","foodfest","sanglisweets","krishnagym","fcroad","sahyadri","tuljapur","masala","jagdamba","classic",
    "balaji","padmavati","krishna","sai","vasant","lokmanya","shivaji","shriram","ganesh","ambika",
    "deccan","parimal","sagar","deepak","meera","shubham","surbhi","vaibhav","kalika","chaitanya",
    "prasad","anand","navkar","shreenath","jain","riddhi","meenakshi","indian","local","sweet",
  ];
  const demoPasswordHash = bcrypt.hashSync(randomUUID(), 12);
  const userRows = await db.insert(users).values([
    {
      name: "Asha Kulkarni", username: "admin", email: "admin@dealora.demo", passwordHash: demoPasswordHash,
      role: "ADMIN", active: true, status: "ACTIVE", phoneVerified: true,
    },
    ...merchantKeys.map((k) => ({
      name: k, email: `${k}@dealora.demo`, passwordHash: demoPasswordHash, role: "MERCHANT",
      active: true, status: "ACTIVE",
    })),
    // Synthetic accounts for local demo data.
    ...Array.from({ length: 50 }, (_, i) => "Demo Customer " + (i + 1)).map((name) => ({
      name, username: name.toLowerCase().replace(/\s+/g, ""), email: `${name.toLowerCase().replace(/\s+/g, "")}@dealora.demo`,
      passwordHash: demoPasswordHash, role: "CUSTOMER", active: true, status: "ACTIVE", phoneVerified: false,
    })),
  ]).returning();
  const U = Object.fromEntries(userRows.map((u) => [u.username || u.name, u.id]));
  await db.insert(customers).values({
    name: "Demo Customer", email: "customer@dealora.demo", phone: "0000000000", passwordHash: demoPasswordHash,
    active: true, status: "ACTIVE", phoneVerified: true,
  });

  // 50+ real-looking shops and businesses spread across Maharashtra
  const M_DEF = [
    // === Kolhapur (the launch city) ===
    ["rajwada","Rajwada Palace Hotel","Sandeep Patil","hotels","kolhapur","Mahadwar Road","1428/C, Mahadwar Road, near Mahalaxmi Temple, Kolhapur 416012",16.6947,74.2249,"APPROVED","PREMIUM",IMG.hotel1,"A heritage-style boutique hotel in the heart of old Kolhapur, minutes from the Mahalaxmi temple."],
    ["dehaati","Dehaati Misal House","Sunita Jadhav","restaurants","kolhapur","Shahupuri","512/E, Shahupuri 2nd Lane, Kolhapur 416001",16.7028,74.2405,"APPROVED","STARTER",IMG.misal,"Serving fiery, authentic Kolhapuri misal and thalis since 1987. Pure desi taste, family recipes."],
    ["panchganga","Café Panchganga","Aditya Mane","restaurants","kolhapur","Rankala","Shop 4, Rankala Lakefront, Kolhapur 416012",16.6886,74.2158,"APPROVED","GROWTH",IMG.cafe1,"Lakeview coffee bar with slow brews, wood-fired snacks and Kolhapur's best sunset seating."],
    ["shahu","Shahu Sarees & Couture","Meenakshi Shinde","fashion","kolhapur","Mahadwar Road","870, Mahadwar Road, Kolhapur 416012",16.6971,74.2302,"APPROVED","STARTER",IMG.saree1,"Three generations of Paithani, Kolhapuri saaj and bridal couture. Handloom certified."],
    ["glowgo","Glow & Go Salon","Priti Kadam","beauty","kolhapur","Rajarampuri","1st Floor, Rajarampuri 4th Lane, Kolhapur 416008",16.6959,74.2412,"APPROVED","STARTER",IMG.salon1,"Unisex salon for cuts, colour, spa and bridal make-up with L'Oréal certified stylists."],
    ["irontemple","Iron Temple Fitness","Rohit Deshmukh","fitness","kolhapur","Nagala Park","Plot 21, Nagala Park, Kolhapur 416003",16.7118,74.2362,"APPROVED","GROWTH",IMG.gym1,"Strength-first gym with imported equipment, certified trainers, steam and CrossFit zone."],
    ["vijay","Vijay Electronics","Vijay Chougule","electronics","kolhapur","Shahupuri","1052, Station Road, Shahupuri, Kolhapur 416001",16.7042,74.2434,"APPROVED","FREE",IMG.elec1,"Kolhapur's trusted gadget store since 1995. Authorised dealer for major smartphone brands."],
    ["annapurna","Annapurna Dining Hall","Mahesh Kulkarni","restaurants","kolhapur","Tarabai Park","233/A, Tarabai Park, Kolhapur 416003",16.7095,74.2477,"APPROVED","FREE",IMG.thali1,"Unlimited Maharashtrian thalis loved by locals for 30 years. Home-style, satvik preparation."],
    ["rankalaresort","Rankala Lake Resort","Nilesh Rane","hotels","kolhapur","Rankala","Rankala Chowpati Road, Kolhapur 416012",16.6861,74.2133,"APPROVED","FREE",IMG.hotel2,"Boutique lake resort with 24 lake-facing rooms, rooftop dining and banquet lawn."],
    ["brightpath","BrightPath Classes","Dr. Anil Sathe","education","kolhapur","Rajarampuri","2nd Floor, Rajarampuri 7th Lane, Kolhapur 416008",16.6992,74.2385,"APPROVED","FREE",IMG.cafe3,"NEET, JEE and MHT-CET coaching with small batches and 94% selection rate."],
    ["stylestudio","Style Studio Menswear","Faiz Mulla","shopping","kolhapur","Shahupuri","3rd Lane, Shahupuri, Kolhapur 416001",16.7015,74.2389,"PENDING","FREE",IMG.menswear1,"Premium menswear — suits, ethnic and casuals from top Indian brands."],
    ["foodfest","Kolhapur Food Festival","Events & Co.","entertainment","kolhapur","Tarabai Park","Tarabai Park Grounds, Kolhapur 416003",16.7101,74.2452,"APPROVED","GROWTH",IMG.thali2,"Organisers of Kolhapur's biggest food & music carnival. 60+ stalls, 3 days, 1 city."],
    ["sahyadri","Sahyadri Pure Veg","Vijaymala Patil","restaurants","kolhapur","Tarabai Park","E Ward, Tarabai Park, Kolhapur 416003",16.7114,74.2482,"APPROVED","FREE",IMG.thali4,"Pure-veg family restaurant serving Kolhapuri veg thalis, masala dosa and filter-coffee since 1992."],
    ["tuljapur","Tuljapur Sweets & Snacks","Ramesh Kulkarni","restaurants","kolhapur","Mahadwar Road","204/B, Mahadwar Road, Kolhapur 416012",16.6985,74.2298,"APPROVED","FREE",IMG.sweets1,"Famous for tulsi laddu, pedha and hot fresh jalebis every evening. Wedding-special mithai boxes."],
    ["masala","Hotel Masala Kraft","Aslam Sayyed","restaurants","kolhapur","Kawala Naka","Plot 4, Kawala Naka, Kolhapur 416007",16.7156,74.2519,"APPROVED","STARTER",IMG.thali2,"Kolhapuri mutton thali specialists, tambda-pandhra rassa and roomali roti straight from the tandoor."],
    ["jagdamba","Jagdamba Jewellers","Mahesh Oswal","fashion","kolhapur","Mahadwar Road","650/B, Mahadwar Road, Kolhapur 416012",16.6965,74.2278,"APPROVED","GROWTH",IMG.jewellery1,"Trusted name in gold, diamond and Kolhapuri saaj for 65 years. BIS hallmarked."],
    ["classic","Classic Car Accessories","Sanjay Patil","automobile","kolhapur","Tarabai Park","Plot 9, Tarabai Park Industrial Estate, Kolhapur 416003",16.7081,74.2491,"APPROVED","FREE",IMG.auto1,"Car accessories, audio systems, seat covers and alloy wheels. Bosch authorised fitments."],
    ["padmavati","Padmavati Bakery","Vaijayanti Joshi","restaurants","kolhapur","Rajarampuri","Shop 7, Rajarampuri Main Road, Kolhapur 416008",16.6975,74.2401,"APPROVED","FREE",IMG.bakery1,"Wood-oven bakery serving fresh bread, khari, pastries and customised birthday cakes since 1978."],
    ["krishna","Krishna Mobile World","Krishna Patil","electronics","kolhapur","Shahupuri","Station Road, Shahupuri, Kolhapur 416001",16.7035,74.2448,"APPROVED","STARTER",IMG.elec3,"Smartphone showroom with EMI options, screen replacement and software support under one roof."],
    ["sai","Sai Yoga & Wellness","Sunita Kelkar","fitness","kolhapur","Rankala","Plot 18, Rankala Lake Road, Kolhapur 416012",16.6879,74.2169,"APPROVED","FREE",IMG.yoga1,"Daily yoga, meditation and pranayama batches. Certified instructors, women-only morning slots."],
    ["vasant","Vasant Photo Studio","Vasant Kulkarni","shopping","kolhapur","Laxmipuri","85, Laxmipuri, Kolhapur 416002",16.6925,74.2218,"APPROVED","FREE",IMG.cafe4,"Wedding photography, passport photos, portfolio shoots and instant printing in 15 minutes."],
    ["lokmanya","Lokmanya Multispeciality Clinic","Dr. Sameer Kadam","healthcare","kolhapur","Rajarampuri","1st Floor, Rajarampuri 6th Lane, Kolhapur 416008",16.6986,74.2392,"APPROVED","STARTER",IMG.health1,"Multi-speciality clinic with family physicians, gynaecology, paediatrics and in-house diagnostics."],
    ["shivaji","Shivaji Travels & Tours","Dadaso Patil","travel","kolhapur","Tarabai Park","Shop 14, Tarabai Park, Kolhapur 416003",16.7108,74.2471,"APPROVED","FREE",IMG.travel1,"Mahabaleshwar, Goa, Konkan and Pandharpur tour packages. Volvo bus tickets and car rentals."],
    ["shriram","Shriram Sweets","Gopal Bhise","restaurants","kolhapur","Kasba Bawada","215, Kasba Bawada, Kolhapur 416006",16.6921,74.2196,"APPROVED","FREE",IMG.sweets2,"Hand-churned pedha, kaju katli and sugar-free mithai for diabetic customers. Free home delivery."],
    ["ganesh","Ganesh Car Bazar","Mahesh Pawar","automobile","kolhapur","Shiroli","MIDC Shiroli, Kolhapur 416122",16.7285,74.2685,"APPROVED","FREE",IMG.auto2,"Pre-owned cars, two-wheeler showroom and authorised service. Free RC transfer assistance."],
    ["ambika","Ambika Ladies Tailor","Lata Powar","fashion","kolhapur","Bapat Camp","Shop 2, Bapat Camp, Kolhapur 416005",16.6905,74.2356,"APPROVED","FREE",IMG.saree2,"Custom blouses, petticoats and fall-behring. Stitching within 24 hours, doorstep service in Kolhapur."],
    ["deccan","Deccan Mobile Repair","Imran Shaikh","electronics","kolhapur","Gandhinagar","Plot 11, Gandhinagar, Kolhapur 416005",16.6912,74.2378,"APPROVED","FREE",IMG.elec4,"Same-day smartphone repair — screen, battery, charging and water-damage recovery. Free pickup-drop."],

    // === Sangli ===
    ["sanglisweets","Sangli Sweet House","Gopal Bhise","restaurants","sangli","Ganpati Peth","12, Ganpati Peth, Sangli 416416",16.8531,74.5799,"APPROVED","FREE",IMG.sweets1,"Famous for kandi pedha and dry-fruit mithai, freshly made every morning."],
    ["krishnagym","Krishna Gym","Krishna More","fitness","sangli","Vishrambag","Vishrambag Main Road, Sangli 416415",16.8462,74.5931,"APPROVED","FREE",IMG.gym2,"Old-school iron gym with modern cardio zone and personal training."],
    ["balaji","Balaji Misal","Balasaheb Patil","restaurants","sangli","Miraj Road","Miraj Road, Sangli 416416",16.8578,74.5752,"APPROVED","FREE",IMG.misal2,"Sangli's most-loved misal joint. Spicy tarri, farsan and house butter milk. Open 6 AM – 2 PM."],
    ["parimal","Parimal Dresses","Suresh Oswal","shopping","sangli","Vishrambag","Vishrambag, Sangli 416415",16.8478,74.5921,"APPROVED","FREE",IMG.menswear1,"Family clothing store — sarees, suits, kids wear and seasonal festive collections at MRP discounts."],
    ["sagar","Sagar Cycles & Fitness","Sagar Patil","fitness","sangli","Sangli-Miraj Road","Sangli-Miraj Road, Sangli 416416",16.8589,74.5862,"APPROVED","FREE",IMG.gym1,"Cycles, treadmills and home gym equipment. Free assembly and one-year on-site service."],
    ["deepak","Deepak Optical House","Deepak Shah","shopping","sangli","Ganpati Peth","Ganpati Peth, Sangli 416416",16.8521,74.5809,"APPROVED","FREE",IMG.health2,"Eye testing, branded frames, contact lenses and computer glasses. Free eye-checkup camp monthly."],

    // === Pune ===
    ["fcroad","FC Road Coffee Co.","Ira Deshpande","restaurants","pune","FC Road","FC Road, Shivajinagar, Pune 411004",18.5236,73.8412,"APPROVED","FREE",IMG.cafe2,"Student-favourite espresso bar with all-day breakfast and free wifi."],
    ["meera","Meera Collections","Meera Iyer","fashion","pune","Koregaon Park","North Main Road, Koregaon Park, Pune 411001",18.5402,73.8936,"APPROVED","STARTER",IMG.saree3,"Handpicked Banarasi, Kanjivaram and designer drapes. Personal styling appointments available."],
    ["shubham","Shubham Sandwich Co.","Shubham Joshi","restaurants","pune","JM Road","JM Road, Pune 411004",18.5234,73.8465,"APPROVED","FREE",IMG.cafe3,"Grilled sandwiches, cold-press juices and combo breakfasts from a pocket-friendly cloud kitchen."],
    ["surbhi","Surbhi Spa & Wellness","Surbhi Kulkarni","beauty","pune","Aundh","Aundh, Pune 411007",18.5578,73.8078,"APPROVED","STARTER",IMG.spa1,"Ayurvedic spa, deep-tissue massage and aroma therapy. Certified female therapists."],
    ["vaibhav","Vaibhav Auto Service","Vaibhav Kadam","automobile","pune","Baner","Baner Road, Pune 411045",18.5591,73.7868,"APPROVED","FREE",IMG.auto3,"Multi-brand car service, denting-painting and AC repair. Pickup and drop within 5 km."],
    ["kalika","Kalika Book Store","Anil Kulkarni","shopping","pune","Deccan","Deccan, Pune 411004",18.5195,73.8415,"APPROVED","FREE",IMG.shopping1,"Competitive exam books, stationery, art supplies and school kits. New and pre-loved books."],
    ["chaitanya","Chaitanya Fitness Studio","Chaitanya Joshi","fitness","pune","Viman Nagar","Viman Nagar, Pune 411014",18.5679,73.9143,"APPROVED","STARTER",IMG.yoga2,"Zumba, power yoga, aerial yoga and CrossFit classes. Trial class free for first-timers."],
    ["prasad","Prasad Mithai Wala","Prasad Kulkarni","restaurants","pune","Camp","Camp, Pune 411001",18.5193,73.8578,"APPROVED","FREE",IMG.sweets2,"Pure ghee mithai and Pune's signature mastani. Since 1965, three generations of sweetness."],
    ["anand","Anand Electronics","Anand Shah","electronics","pune","Kothrud","Kothrud, Pune 411038",18.5018,73.8076,"APPROVED","STARTER",IMG.elec1,"LED TV, smartphones and laptops with authorised warranty. EMI from ₹999/month."],
    ["navkar","Navkar Bakers","Navin Jain","restaurants","pune","Sadashiv Peth","Sadashiv Peth, Pune 411030",18.5132,73.8521,"APPROVED","FREE",IMG.bakery2,"Cookies, puffs and whole-wheat khari baked every morning. Sugar-free and millet options."],
    ["shreenath","Shreenath Coaching Academy","Rajesh Oswal","education","pune","Karve Nagar","Karve Nagar, Pune 411052",18.4918,73.8178,"APPROVED","FREE",IMG.edu1,"Classes 5–12 science, commerce and CA foundation. Small-batch attention and weekly tests."],

    // === Solapur ===
    ["riddhi","Riddhi Restaurant","Riddhi Patil","restaurants","solapur","Sidheshwar Peth","Sidheshwar Peth, Solapur 413001",17.6712,75.9098,"APPROVED","FREE",IMG.thali3,"Pure-veg Solapuri pithla-bhakri, bharli vangi and home-style unlimited thalis."],
    ["meenakshi","Meenakshi Saree Centre","Meenakshi Birajdar","fashion","solapur","Bhada","Bhada, Solapur 413002",17.6656,75.9021,"APPROVED","FREE",IMG.saree3,"Solapuri paithani, chanderi and dress material at wholesale prices."],
    ["indian","Indian Mobile Shop","Imtiyaz Khan","electronics","solapur","Akkalkot Road","Akkalkot Road, Solapur 413006",17.6425,75.8891,"APPROVED","FREE",IMG.elec3,"Smartphone showroom with EMI, exchange and free screen guard on every purchase."],

    // === Satara ===
    ["local","Local Chai & Snacks","Suresh Sawant","restaurants","satara","Powai Naka","Powai Naka, Satara 415002",17.6902,74.0213,"APPROVED","FREE",IMG.cafe4,"Adda spot for cutting chai, bun-maska, Maggi and quick breakfasts. Open 6 AM – 11 PM."],
    ["sweet","Sweet Corner","Vikas Kulkarni","restaurants","satara","Rajapeth","Rajapeth, Satara 415002",17.6821,74.0187,"APPROVED","FREE",IMG.sweets2,"Mysore pak, basundi and gulab jamun for Satara's sweet-tooth families since 1986."],
    ["jain","Jain Furniture","Naveen Jain","shopping","satara","Satara-Mahabaleshwar Road","Satara-Mahabaleshwar Road, Satara 415002",17.6758,74.0098,"APPROVED","FREE",IMG.furniture1,"Ready-made and custom furniture — sofas, dining tables and wardrobes. Free local delivery."],
  ];
  const mRows = await db.insert(merchants).values(
    M_DEF.map(([key, businessName, ownerName, cat, city, area, address, lat, lng, status, plan, cover, desc], index) => ({
      userId: U[key], businessName, ownerName, phone: String(index + 101).padStart(10, "0"),
      email: null, categoryId: K[cat], cityId: C[city], areaId: A[area] ?? null,
      address, description: desc, coverUrl: cover, lat, lng, status, verified: status === "APPROVED", plan,
    }))
  ).returning();
  const M = Object.fromEntries(mRows.map((m, i) => [M_DEF[i][0], m.id]));

  const TERMS = "Present your Claim ID at the billing counter before ordering.\nOne claim per customer unless stated otherwise.\nCannot be combined with other ongoing offers.\nOffer valid on all days unless mentioned.\nManagement reserves the right of admission.";
  // 80+ realistic offers across all categories
  const O_DEF = [
    // Kolhapur — Hotels (5)
    ["stay40","rajwada","hotels","Monsoon Staycation — 40% off deluxe rooms","Escape into heritage luxury. Book any deluxe room for 2 nights and enjoy 40% off, complimentary breakfast and a guided old-city walk.","PERCENT",40,IMG.hotel1,-6,18,40,1,"APPROVED",1],
    ["famweek","rajwada","hotels","Weekend Family Package with breakfast","Two connecting rooms, breakfast for four, kids' activity hamper and late checkout at one bundled price.","COMBO",0,IMG.hotel3,-10,30,60,1,"APPROVED",0],
    ["lakeday","rankalaresort","hotels","Rankala Day-Out package","Boating, breakfast, lunch, swimming pool and spa access for one person — 30% off package.","PERCENT",30,IMG.hotel4,-2,15,50,1,"APPROVED",0],
    ["royalban","rankalaresort","hotels","Royal Banquet — flat ₹50,000 off","Lake-view banquet lawn for up to 200 guests with curated veg menu and complimentary decor.","FLAT",50000,IMG.hotel5,-1,40,5,1,"APPROVED",0],
    ["twinroom","rajwada","hotels","Twin City Tour — 2 nights for ₹7,499","One night Kolhapur + one night Rankala Lake Resort with sightseeing, breakfast and transfers.","FLAT",3500,IMG.hotel6,-3,22,30,1,"APPROVED",0],

    // Kolhapur — Restaurants / Food (10)
    ["misal30","dehaati","restaurants","Kolhapuri Misal Thali at 30% off","The legendary Dehaati misal — tarri on the side, extra pandhra rassa on the house. Claim and dig in.","PERCENT",30,IMG.misal,-12,9,300,2,"APPROVED",2],
    ["misalplate","masala","restaurants","Mutton Thali + Bhakri combo at ₹399","Kolhapuri mutton rassa, bhakri, onion and lemon. Regular price ₹550.","FLAT",150,IMG.thali2,-2,8,80,1,"APPROVED",0],
    ["vegthali99","sahyadri","restaurants","Pure-Veg Unlimited Thali at ₹99","Vegetable, dal, rice, roti, salad and sweet — unlimited refills between 11 AM and 4 PM.","FLAT",60,IMG.thali4,-4,10,200,2,"APPROVED",0],
    ["sweetbox","tuljapur","restaurants","1 kg mithai box — 15% off","Mix of pedha, laddu and barfi in a decorated 1 kg box. Festival ready.","PERCENT",15,IMG.sweets1,-3,7,150,1,"APPROVED",0],
    ["jalebi","shriram","restaurants","Hot Jalebi + Rabdi at ₹99","Crispy fresh jalebis served warm with thick rabdi. Available evenings only.","FLAT",50,IMG.sweets2,-1,4,120,1,"APPROVED",0],
    ["tiffin","padmavati","restaurants","Breakfast tiffin combo at ₹149","Poha, upma, sabudana vada and chai — fresh every morning.","FLAT",40,IMG.thali1,-5,11,100,1,"APPROVED",0],
    ["thali149","annapurna","restaurants","Unlimited Veg Thali — 20% off lunch","12-item unlimited satvik thali, 11 AM – 3 PM. Rotis served hot at the table, shrikhand on Sundays.","PERCENT",20,IMG.thali1,-14,30,0,2,"APPROVED",0],
    ["biryani","classic","restaurants","Chicken Biryani Friday Bonanza","Every Friday — full plate chicken biryani with raita and salan. Walk-in or takeaway.","PERCENT",25,IMG.biryani1,-2,9,90,1,"APPROVED",0],
    ["bakery3","padmavati","restaurants","3 pastries for the price of 2","Fresh cream, chocolate and fruit pastries baked every afternoon.","BOGO",0,IMG.bakery1,-3,6,60,1,"APPROVED",0],
    ["sweetsfresh","shriram","restaurants","Sugar-free mithai — 10% off","Diabetic-friendly kaju katli, pedha and dry-fruit sweets made with stevia.","PERCENT",10,IMG.sweets2,-7,15,40,1,"APPROVED",0],

    // Kolhapur — Cafes (3)
    ["brewbogo","panchganga","restaurants","Buy 1 Get 1 — cold brews & shakes","Every cold brew, frappe and thick shake at the lake is buy-one-get-one. Sunsets are free anyway.","BOGO",0,IMG.cafe1,-5,12,200,1,"APPROVED",3],
    ["happyhrs","panchganga","restaurants","Happy Hours — 1+1 on snacks","Wood-fired fries, nachos and garlic bread on 1+1 between 4–6 PM.","BOGO",0,IMG.cafe3,-30,-2,150,1,"APPROVED",0],
    ["sundaybrunch","panchganga","restaurants","Sunday Brunch — 35% off for couples","Two brunch platters, two beverages and a dessert platter by the lake.","PERCENT",35,IMG.cafe2,-1,9,40,2,"APPROVED",0],

    // Kolhapur — Fashion (5)
    ["paithani25","shahu","fashion","Festive Edit — flat 25% off Paithani","Handwoven Paithani and Nauvari collection in festive colours. Flat 25% off on the entire festive rack.","PERCENT",25,IMG.saree1,-3,21,80,1,"APPROVED",4],
    ["saree2","shahu","fashion","Buy 2 sarees get 1 free","Pick any three sarees from the new arrivals, pay for two.","BOGO",0,IMG.saree2,-2,15,30,1,"APPROVED",0],
    ["goldmake","jagdamba","fashion","Gold coin free on jewellery purchase above ₹50,000","Diamond, kundan and antique gold jewellery. Free 1 gram gold coin on purchases over ₹50,000.","FLAT",5000,IMG.jewellery1,-6,24,20,1,"APPROVED",0],
    ["diamonds","jagdamba","fashion","Diamond jewellery — 10% off","Light-weight diamond sets, mangalsutra and rings. Hallmarked, certified.","PERCENT",10,IMG.jewellery2,-4,18,15,1,"APPROVED",0],
    ["tailor20","ambika","fashion","20% off on tailor orders above ₹1,000","Custom blouse, petticoat and chudidar stitching. 24-hour delivery in Kolhapur.","PERCENT",20,IMG.saree3,-2,12,50,1,"APPROVED",0],

    // Kolhapur — Beauty / Salon / Spa (3)
    ["spa399","glowgo","beauty","Haircut + Hair Spa combo at ₹399","Signature haircut with a 30-minute nourishing hair spa. Walk in with a claim, walk out glowing.","FLAT",300,IMG.salon1,-8,15,100,1,"APPROVED",0],
    ["goldfacial","glowgo","beauty","Gold facial at flat ₹499","45-minute 24k gold facial with clean-up and head massage. Regular price ₹899.","FLAT",400,IMG.salon2,-1,10,60,1,"APPROVED",0],
    ["bridal","glowgo","beauty","Bridal makeup trial — 50% off","Trial bridal makeup with HD foundation and hairstyle consultation. Book on weekdays.","PERCENT",50,IMG.spa1,-2,20,15,1,"APPROVED",0],

    // Kolhapur — Fitness / Gym / Yoga (3)
    ["iron50","irontemple","fitness","50% off annual membership","Full-access annual plan at half price — strength floor, cardio, steam, and 4 group classes a week.","PERCENT",50,IMG.gym1,-4,25,50,1,"APPROVED",5],
    ["yoga30","sai","fitness","Yoga batch — 30% off first month","Daily morning yoga with certified instructor. Personal attention, women-only batches available.","PERCENT",30,IMG.yoga1,-3,12,40,1,"APPROVED",0],
    ["steam","irontemple","fitness","Steam + sauna walk-in at ₹99","Unlimited steam and sauna access — no membership required, walk-in any day.","FLAT",50,IMG.gym2,-1,7,80,1,"APPROVED",0],

    // Kolhapur — Electronics (4)
    ["exchange8k","vijay","electronics","Exchange Bonanza — up to ₹8,000 off","Trade in any working smartphone and get up to ₹8,000 off on the latest 5G models. Free data transfer.","FLAT",8000,IMG.elec1,-9,20,120,1,"APPROVED",0],
    ["audio10","vijay","electronics","Flat 10% off audio accessories","Earbuds, neckbands and speakers from top brands at a flat 10% off with warranty.","PERCENT",10,IMG.elec2,-20,6,80,1,"PAUSED",0],
    ["casebuy","krishna","electronics","Buy 1 Get 1 free on covers & tempered glass","Branded cases and tempered glass for all popular phone models.","BOGO",0,IMG.elec3,-2,10,150,1,"APPROVED",0],
    ["repair","deccan","electronics","Screen replacement from ₹999","Same-day screen and battery replacement for all major smartphone brands. 6-month warranty.","FLAT",300,IMG.elec4,-1,5,100,1,"APPROVED",0],

    // Kolhapur — Shopping / Services (2)
    ["photo1","vasant","shopping","Wedding album — 30% off","Premium wedding albums, photobooks and same-day candid coverage. Two photographers included.","PERCENT",30,IMG.cafe4,-3,30,10,1,"APPROVED",0],
    ["carclean","classic","automobile","Premium car wash — flat ₹299","Foam wash, interior vacuum, tyre dressing and dashboard polish. Pickup and drop in Kolhapur.","FLAT",200,IMG.auto1,-1,12,80,1,"APPROVED",0],

    // Kolhapur — Healthcare (1)
    ["health","lokmanya","healthcare","First consultation free + 20% off diagnostics","Family physicians and specialists. Walk in with a claim and get your first visit free.","PERCENT",20,IMG.health1,-4,18,60,1,"APPROVED",0],

    // Kolhapur — Education (1)
    ["crash5k","brightpath","education","NEET/JEE crash course — ₹5,000 off","45-day crash course with daily tests, doubt desk and full syllabus revision. ₹5,000 off admission.","FLAT",5000,IMG.edu1,0,45,40,1,"PENDING_REVIEW",0],

    // Kolhapur — Travel (1)
    ["mahabaleshwar","shivaji","travel","Mahabaleshwar weekend — flat ₹700 off","2 days, 1 night, AC coach, breakfast and sightseeing. Every weekend departure.","FLAT",700,IMG.travel1,-2,12,30,1,"APPROVED",0],

    // Kolhapur — Entertainment (1)
    ["fest20","foodfest","entertainment","Food Festival — early-bird 20% off","3 days, 60+ stalls, live music at Tarabai Park grounds. Early-bird passes at 20% off.","PERCENT",20,IMG.ent1,2,26,500,4,"PENDING_REVIEW",0],

    // Sangli offers (4)
    ["mithai15","sanglisweets","restaurants","Festival mithai boxes — 15% off","Kandi pedha, kaju katli and dry-fruit boxes freshly packed. 15% off on 1kg boxes.","PERCENT",15,IMG.sweets1,-4,14,100,2,"APPROVED",0],
    ["krishna40","krishnagym","fitness","Fitness kickstart — 40% off quarterly","Quarterly membership with diet plan and one free PT session. New joiners only.","PERCENT",40,IMG.gym2,-6,24,60,1,"APPROVED",0],
    ["misalbalaji","balaji","restaurants","Misal Pav at ₹70 — flat ₹20 off","Authentic Sangli-style misal with house butter milk.","FLAT",20,IMG.misal2,-1,5,200,1,"APPROVED",0],
    ["glassfree","deepak","shopping","Computer glasses starting at ₹999","Blue-cut, anti-glare computer glasses with free eye-checkup and one-year warranty.","FLAT",500,IMG.health2,-2,12,40,1,"APPROVED",0],

    // Pune offers (10)
    ["fcbogo","fcroad","restaurants","1+1 cappuccino before 11 AM","Beat the morning rush — every cappuccino before 11 AM is on 1+1.","BOGO",0,IMG.cafe2,-3,19,200,1,"APPROVED",0],
    ["pizzaparty","fcroad","restaurants","Friday pizza party — 30% off","Wood-fired veg and chicken pizzas. Every Friday from 5 PM onwards.","PERCENT",30,IMG.pizza1,-1,10,80,1,"APPROVED",0],
    ["meeradrape","meera","fashion","Designer drapes — flat 30% off","Handpicked Banarasi, Kanjivaram and designer drapes.","PERCENT",30,IMG.saree3,-4,18,30,1,"APPROVED",0],
    ["surbhi90","surbhi","beauty","90-minute deep-tissue massage at ₹999","Aromatherapy, deep-tissue and Swedish massage — 90 minutes of pure relaxation.","FLAT",700,IMG.spa1,-2,14,40,1,"APPROVED",0],
    ["autosvc","vaibhav","automobile","Car service at flat ₹1,999","Oil change, brake check, AC top-up and full wash. Free pickup-drop in Pune.","FLAT",1500,IMG.auto3,-1,10,50,1,"APPROVED",0],
    ["zumba","chaitanya","fitness","Zumba trial week — flat ₹499","Unlimited Zumba, power yoga and CrossFit for one week. New joiners only.","FLAT",500,IMG.yoga2,-2,8,60,1,"APPROVED",0],
    ["mastani","prasad","restaurants","Mastani — Buy 1 Get 1","Pune's iconic thick milkshake. Any flavour, any size.","BOGO",0,IMG.sweets2,-2,5,150,1,"APPROVED",0],
    ["anandemi","anand","electronics","No-cost EMI on TVs and laptops","Smart LED TVs and laptops from top brands. No-cost EMI starting ₹999/month.","PERCENT",15,IMG.elec1,-3,15,30,1,"APPROVED",0],
    ["bakerykhari","navkar","restaurants","Sugar-free khari — flat 20% off","Whole-wheat, sugar-free and millet cookies and khari. Baked every morning.","PERCENT",20,IMG.bakery2,-1,7,40,1,"APPROVED",0],
    ["shreenathtest","shreenath","education","Free diagnostic test for Classes 8–12","One-on-one test to assess current level and a personalised improvement plan.","PERCENT",100,IMG.edu2,-2,5,80,1,"APPROVED",0],

    // Solapur offers (3)
    ["pithla","riddhi","restaurants","Pithla-Bhakri unlimited — ₹129","Three pithla variants, bhakri, thecha, pickle and onion. Unlimited refills.","FLAT",70,IMG.thali3,-1,12,60,1,"APPROVED",0],
    ["paithanisol","meenakshi","fashion","Solapuri paithani — 15% off","Authentic Solapuri paithani with handloom certification. Bridal trousseau special.","PERCENT",15,IMG.saree3,-3,15,20,1,"APPROVED",0],
    ["mobguard","indian","electronics","Free tempered glass on every phone","Tempered glass and back-cover free with every smartphone purchase. On-site fitting.","FLAT",500,IMG.elec3,-2,10,80,1,"APPROVED",0],

    // Satara offers (3)
    ["chaiad","local","restaurants","Chai + Maggi breakfast at ₹49","Adda combo — cutting chai, butter Maggi and bun-maska. 6 AM – 11 AM only.","FLAT",30,IMG.cafe4,-1,5,200,1,"APPROVED",0],
    ["sweet5kg","sweet","restaurants","5 kg sweet box — flat ₹500 off","Assorted mithai box for weddings and family functions. Fresh and hygienic.","FLAT",500,IMG.sweets2,-2,15,30,1,"APPROVED",0],
    ["sofa30","jain","shopping","Sofa + dining combo — 30% off","Custom sofas and 4-seater dining sets at factory prices. Free local delivery.","PERCENT",30,IMG.furniture1,-3,20,15,1,"APPROVED",0],

    // Rejected offers (realistic moderation states)
    ["everything90","annapurna","restaurants","90% OFF on everything","Ninety percent off the entire menu, all day.","PERCENT",90,IMG.thali1,-1,5,500,5,"REJECTED",0],
    ["unreal","vijay","electronics","99% off smartphones","Buy one get one free on all smartphones. Unrealistic offer.","PERCENT",99,IMG.elec1,-1,5,100,5,"REJECTED",0],
  ];
  const oRows = await db.insert(offers).values(
    O_DEF.map(([key, m, cat, title, description, discountType, discountValue, imageUrl, start, end, maxClaims, maxPerPhone, status, fOrder]) => ({
      merchantId: M[m], cityId: mRows.find((x) => x.id === M[m]).cityId, categoryId: K[cat], title, description,
      discountType, discountValue, imageUrl, terms: TERMS, startsAt: d(start), expiresAt: d(end),
      maxClaims, maxPerPhone, status, featured: fOrder > 0, featuredOrder: fOrder,
      rejectionReason: status === "REJECTED" ? "Discount claim could not be verified. Please submit realistic offer terms." : null,
      viewCount: 80 + Math.floor(Math.random() * 1200),
    }))
  ).returning();
  const O = Object.fromEntries(oRows.map((o, i) => [O_DEF[i][0], o.id]));

  // Keep sample contact details outside real mobile-number ranges.
  const customerPool = Array.from({ length: 72 }, (_, i) => [
    "Demo Customer " + (i + 1), String(i + 1).padStart(10, "0"),
  ]);
  // Pick a healthy mix of offers and statuses, then assign customers to them
  const liveOfferKeys = O_DEF.filter(([k,,...rest]) => rest[rest.length - 2] === "APPROVED").map(([k]) => k);
  const CLAIMS_DEF = [];
  let ci = 0;
  const STATUS_PATTERN = ["REDEEMED","REDEEMED","REDEEMED","REDEEMED","REDEEMED","PENDING","PENDING","PENDING","REJECTED","EXPIRED"];
  const rand = (n) => Math.floor(Math.random() * n);
  for (const ok of liveOfferKeys) {
    const offerEntry = O_DEF.find(([k]) => k === ok);
    const claimCount = rand(7) + 2; // 2..8 claims per live offer
    for (let i = 0; i < claimCount; i++) {
      const [name, phone] = customerPool[(ci++) % customerPool.length];
      const status = STATUS_PATTERN[rand(STATUS_PATTERN.length)];
      const dayOffset = -(rand(28) + 1); // -1 to -29 days
      CLAIMS_DEF.push([ok, name, phone, status, dayOffset]);
    }
  }
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const usedIds = new Set();
  const claimIdFor = (i) => {
    let id;
    do {
      id = "DL-" + alphabet[Math.floor(i / alphabet.length) % alphabet.length] + alphabet[i % alphabet.length] +
        Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
    } while (usedIds.has(id));
    usedIds.add(id);
    return id;
  };
  await db.insert(claims).values(
    CLAIMS_DEF.map(([oKey, name, phone, status, days, reason], i) => ({
      claimId: claimIdFor(i), offerId: O[oKey], merchantId: oRows.find((o) => o.id === O[oKey]).merchantId,
      customerName: name, customerPhone: phone, status,
      claimedAt: d(days, -(i % 9)), redeemedAt: status === "REDEEMED" ? d(days, 3) : null,
      rejectionReason: status === "REJECTED" ? (reason || "Requested dates were fully booked") : null,
    }))
  );
  // Update claimCount on each offer to reflect the actual number of claims
  const offerCounts = new Map();
  for (const c of CLAIMS_DEF) {
    offerCounts.set(c[0], (offerCounts.get(c[0]) || 0) + 1);
  }
  for (const [key, count] of offerCounts.entries()) {
    await db.update(offers).set({ claimCount: count }).where(eq(offers.id, O[key]));
  }

  await db.insert(notifications).values([
    // Customer broadcasts
    { audience: "CUSTOMERS", cityId: C.kolhapur, title: "Kolhapur Savings Week is live 🎉", body: "Handpicked offers from Rajwada Palace, Dehaati Misal and 50 more local favourites. Claim before they're gone.", type: "OFFER" },
    { audience: "CUSTOMERS", cityId: C.kolhapur, title: "New: Buy 1 Get 1 at Café Panchganga", body: "Cold brews and shakes by the Rankala lake — this week only.", type: "OFFER", createdAt: d(-1) },
    { audience: "CUSTOMERS", cityId: C.kolhapur, title: "50% off annual gym membership at Iron Temple", body: "Full-access annual plan at half price — strength, cardio and steam.", type: "OFFER", createdAt: d(-2) },
    { audience: "CUSTOMERS", cityId: C.kolhapur, title: "New festive Paithani collection at Shahu Sarees", body: "Handwoven Paithani & Nauvari — 25% off the festive rack.", type: "OFFER", createdAt: d(-3) },
    { audience: "CUSTOMERS", cityId: C.kolhapur, title: "Hotel Masala Kraft: ₹399 mutton thali", body: "Tambda-pandhra rassa, roomali roti and bhakri. Lunch and dinner.", type: "OFFER", createdAt: d(-2) },
    { audience: "CUSTOMERS", cityId: C.sangli, title: "Sangli's favourite Kandi Pedha is on discount", body: "Fresh kandi pedha and dry-fruit boxes — 15% off at Sangli Sweet House.", type: "OFFER" },
    { audience: "CUSTOMERS", cityId: C.sangli, title: "Krishna Gym kickstart — 40% off quarterly", body: "Quarterly membership with diet plan + 1 free PT session.", type: "OFFER", createdAt: d(-1) },
    { audience: "CUSTOMERS", cityId: C.pune, title: "FC Road Coffee — 1+1 cappuccino before 11 AM", body: "Beat the morning rush, walk in any weekday before 11 AM.", type: "OFFER" },
    { audience: "CUSTOMERS", cityId: C.pune, title: "Meera Collections: flat 30% off designer drapes", body: "Banarasi, Kanjivaram and designer sarees — by appointment.", type: "OFFER", createdAt: d(-2) },
    { audience: "CUSTOMERS", cityId: C.solapur, title: "Riddhi Restaurant — Pithla Bhakri ₹129 unlimited", body: "Pure-veg, homestyle Solapuri thali. Open 11 AM – 4 PM.", type: "OFFER" },
    { audience: "CUSTOMERS", cityId: C.satara, title: "Chai + Maggi breakfast combo at Local Chai & Snacks", body: "Powai Naka — 6 AM to 11 AM, ₹49 only.", type: "OFFER" },
    { audience: "CUSTOMERS", title: "Welcome to OfferA 👋", body: "Discover amazing offers around you — starting with Kolhapur.", type: "INFO", createdAt: d(-7) },
    { audience: "CUSTOMERS", title: "Tip: Bookmark offers to plan your next outing", body: "Tap the bookmark icon on any offer to save it for later.", type: "INFO", createdAt: d(-3) },
    // Merchant notifications
    { audience: "MERCHANT", merchantId: M.rajwada, title: "Offer approved ✅", body: "\"Monsoon Staycation — 40% off deluxe rooms\" is now live for customers in Kolhapur.", type: "OFFER", createdAt: d(-6) },
    { audience: "MERCHANT", merchantId: M.rajwada, title: "New customer claim", body: "Rohan Patil claimed \"Monsoon Staycation\". Review it in Customer Claims.", type: "CLAIM" },
    { audience: "MERCHANT", merchantId: M.rajwada, title: "New customer claim", body: "Sneha Kulkarni claimed \"Monsoon Staycation\". Review it in Customer Claims.", type: "CLAIM", createdAt: d(-1) },
    { audience: "MERCHANT", merchantId: M.dehaati, title: "Offer approved ✅", body: "Your Kolhapuri Misal Thali is now live in Kolhapur.", type: "OFFER", createdAt: d(-12) },
    { audience: "MERCHANT", merchantId: M.dehaati, title: "12 new customer claims today", body: "Review and redeem them from your Customer Claims dashboard.", type: "CLAIM", createdAt: d(-2) },
    { audience: "MERCHANT", merchantId: M.panchganga, title: "New customer claim", body: "Harshvardhan Patil claimed \"BOGO cold brews\".", type: "CLAIM" },
    { audience: "MERCHANT", merchantId: M.glowgo, title: "3 new salon appointments via OfferA", body: "Sayali Jadhav, Komal Shinde and Neha Kharade.", type: "CLAIM", createdAt: d(-1) },
    { audience: "MERCHANT", merchantId: M.irontemple, title: "Offer approved ✅", body: "Annual membership at half price is now live.", type: "OFFER", createdAt: d(-4) },
    { audience: "MERCHANT", merchantId: M.shahu, title: "Offer approved ✅", body: "Festive Edit — 25% off Paithani is now live.", type: "OFFER", createdAt: d(-3) },
    { audience: "MERCHANT", merchantId: M.foodfest, title: "Offer awaiting review", body: "Your \"Food Festival — early-bird 20% off\" is in admin review.", type: "OFFER", createdAt: d(0) },
    { audience: "MERCHANT", merchantId: M.brightpath, title: "Offer awaiting review", body: "Your NEET/JEE crash course is in admin review.", type: "OFFER", createdAt: d(0) },
    { audience: "MERCHANT", merchantId: M.stylestudio, title: "Account verification pending", body: "An admin will review your business within 1–2 working days.", type: "INFO" },
    // Admin notifications
    { audience: "ADMINS", title: "New merchant registration", body: "Style Studio Menswear (Kolhapur) is awaiting verification.", type: "SYSTEM" },
    { audience: "ADMINS", title: "Offer awaiting review", body: "BrightPath Classes submitted \"NEET/JEE crash course — ₹5,000 off\".", type: "OFFER", createdAt: d(-1) },
    { audience: "ADMINS", title: "Offer awaiting review", body: "Kolhapur Food Festival submitted early-bird passes.", type: "OFFER", createdAt: d(0) },
    { audience: "ADMINS", title: "Daily moderation summary", body: "5 offers awaiting review, 1 merchant pending verification.", type: "INFO", createdAt: d(-1) },
    { audience: "ADMINS", title: "Fraud heuristic: high-volume claim phone", body: "A demo customer has 4 pending claims across 3 offers.", type: "SYSTEM", createdAt: d(-2) },
    { audience: "ADMINS", title: "Weekly report ready", body: "Customer sign-ups +18% week-on-week; claims +24% in Kolhapur.", type: "INFO", createdAt: d(-3) },
  ]);

  await db.insert(subscriptions).values([
    { merchantId: M.rajwada, plan: "PREMIUM", price: 999, status: "ACTIVE", startedAt: d(-10), expiresAt: d(20) },
    { merchantId: M.irontemple, plan: "GROWTH", price: 599, status: "ACTIVE", startedAt: d(-16), expiresAt: d(14) },
    { merchantId: M.dehaati, plan: "STARTER", price: 299, status: "ACTIVE", startedAt: d(-22), expiresAt: d(8) },
    { merchantId: M.panchganga, plan: "GROWTH", price: 599, status: "ACTIVE", startedAt: d(-5), expiresAt: d(25) },
    { merchantId: M.shahu, plan: "STARTER", price: 299, status: "ACTIVE", startedAt: d(-12), expiresAt: d(18) },
    { merchantId: M.glowgo, plan: "STARTER", price: 299, status: "ACTIVE", startedAt: d(-7), expiresAt: d(23) },
    { merchantId: M.foodfest, plan: "GROWTH", price: 599, status: "ACTIVE", startedAt: d(-2), expiresAt: d(28) },
    { merchantId: M.jagdamba, plan: "GROWTH", price: 599, status: "ACTIVE", startedAt: d(-30), expiresAt: d(60) },
    { merchantId: M.surbhi, plan: "STARTER", price: 299, status: "ACTIVE", startedAt: d(-9), expiresAt: d(21) },
    { merchantId: M.chaitanya, plan: "STARTER", price: 299, status: "ACTIVE", startedAt: d(-14), expiresAt: d(16) },
    { merchantId: M.meera, plan: "STARTER", price: 299, status: "ACTIVE", startedAt: d(-18), expiresAt: d(12) },
    { merchantId: M.masala, plan: "STARTER", price: 299, status: "ACTIVE", startedAt: d(-6), expiresAt: d(24) },
    // A few expired subscriptions for analytics history
    { merchantId: M.krishna, plan: "STARTER", price: 299, status: "EXPIRED", startedAt: d(-90), expiresAt: d(-30) },
    { merchantId: M.sanglisweets, plan: "STARTER", price: 299, status: "EXPIRED", startedAt: d(-70), expiresAt: d(-10) },
  ]);

  await db.insert(settings).values([
    { key: "plans", value: JSON.stringify(PLAN_DEFAULTS) },
    { key: "paymentsEnabled", value: "false" },
  ]);

  await db.insert(auditLogs).values([
    { adminName: "System", action: "SEED_DATABASE", entityType: "system", entityId: "kolhapur", meta: { note: "Demo dataset for Kolhapur, Sangli, Pune, Solapur, Satara" } },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "APPROVE_OFFER", entityType: "offer", entityId: String(O.stay40), meta: { title: "Monsoon Staycation" }, createdAt: d(-6) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "REJECT_OFFER", entityType: "offer", entityId: String(O.everything90), meta: { reason: "Unverifiable discount" }, createdAt: d(-1) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "REJECT_OFFER", entityType: "offer", entityId: String(O.unreal), meta: { reason: "Discount not supportable" }, createdAt: d(-2) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "VERIFY_MERCHANT", entityType: "merchant", entityId: String(M.dehaati), createdAt: d(-20) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "VERIFY_MERCHANT", entityType: "merchant", entityId: String(M.rajwada), createdAt: d(-12) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "VERIFY_MERCHANT", entityType: "merchant", entityId: String(M.jagdamba), createdAt: d(-30) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "FEATURE_OFFER", entityType: "offer", entityId: String(O.stay40), meta: { position: 1 }, createdAt: d(-6) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "FEATURE_OFFER", entityType: "offer", entityId: String(O.misal30), meta: { position: 2 }, createdAt: d(-12) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "FEATURE_OFFER", entityType: "offer", entityId: String(O.brewbogo), meta: { position: 3 }, createdAt: d(-5) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "FEATURE_OFFER", entityType: "offer", entityId: String(O.paithani25), meta: { position: 4 }, createdAt: d(-3) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "FEATURE_OFFER", entityType: "offer", entityId: String(O.iron50), meta: { position: 5 }, createdAt: d(-4) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "SUSPEND_OFFER", entityType: "offer", entityId: String(O.audio10), meta: { reason: "Out of stock — merchant request" }, createdAt: d(-1) },
    { adminId: U.admin, adminName: "Asha Kulkarni", action: "BROADCAST_NOTIFICATION", entityType: "notification", entityId: "kolhapur-savings-week", meta: { audience: "CUSTOMERS" }, createdAt: d(-2) },
  ]);

  console.log(`[seed] OfferA demo data ready in ${Date.now() - t0}ms — ${mRows.length} merchants, ${oRows.length} offers, ${CLAIMS_DEF.length} claims across ${Object.keys(C).length} cities`);
}
