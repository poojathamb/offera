# OfferA — Hyperlocal Offers & Deals Marketplace

**"Discover amazing offers around you."** Launching with **Kolhapur, Maharashtra** (plus seeded Sangli & Pune), architected for every Indian Tier 2/3 city.

OfferA has three complete interfaces:

| Interface | Path | What it does |
|---|---|---|
| Customer app | `/` | Public discovery, interactive city map, authenticated redemption and claim history |
| Merchant portal | `/merchant` | Approved merchant offer, claims, analytics and subscription workspace |
| Admin console | `/admin` | Verification, offer approval, taxonomy, fraud, reports, audit |

## Accounts

Customers register at `/register`, merchants at `/merchant/register`, and admins sign in at `/admin/login`.
Sign-in requires a password and a code delivered to the registered email. Seeded demo addresses cannot receive codes.
Use the initials in the header to update your personal name and mobile number. Merchant business details are edited separately.

## Setup

```bash
npm ci
cp .env.example .env
# Set DATABASE_URL, JWT_SECRET, MAIL_USER, MAIL_APP_PASSWORD and ADMIN_BOOTSTRAP_* in .env.
# Use a fresh local MongoDB database and a random JWT secret of at least 32 bytes.
node scripts/migrate-sessions.mjs
npm run db:migrate:visits
npm run admin:bootstrap         # set ADMIN_BOOTSTRAP_* first; one-time secure bootstrap
npm run dev                     # or: npm run build && npm run start
```

`NEXT_PUBLIC_MAP_API_KEY` is optional. When provided, it enables CARTO Voyager map
tiles; when empty, the app uses OpenStreetMap tiles without an API key. Restart
the Next.js dev server after changing `.env` because public environment variables
are embedded into the client bundle.

To explicitly populate the local database with the full demo marketplace after
the app is running, use `npm run seed:dev`. For a clean demo reset, add
`-- --reset`; this removes only OfferA collections and then triggers the same
application seed used on the first API request:

```bash
npm run seed:dev -- --reset
```

The database **auto-seeds marketplace data only** on first API request with realistic Kolhapur businesses (hotels,
misal house, café, saree store, salon, gym, electronics, dining hall, resort, classes, event organiser),
50 demo merchants, 60+ offers across all moderation states, hundreds of realistic claims spread over
the previous month for analytics charts, notifications, subscriptions and audit entries.

## Capacitor / Android readiness

- Mobile-first layouts, bottom navigation with safe-area insets, touch-friendly targets, no hover-only interactions.
- `NEXT_PUBLIC_API_BASE_URL` makes the API host configurable for WebView builds.
- Geolocation & push are isolated modules with graceful fallbacks; browser-safe APIs only.
- `deploy/nginx.conf` provides a reverse-proxy/load-balancer example for multiple
  stateless Next.js instances. Use managed MongoDB/replica sets and a shared
  MongoDB-backed rate-limit collection in production.

## Android APK

The Android app is a Capacitor wrapper for the deployed HTTPS OfferA website.
Offers and accounts come from the live server and its database. No database
credentials or seed records are embedded in the APK.

In GitHub repository Settings → Secrets and variables → Actions → Variables,
set `OFFERA_BACKEND_URL` to the public HTTPS origin of the deployed site.
Then run Actions → Build OfferA Android APK → Run workflow. You can also
supply the origin as a workflow input. Download the `offera-debug-apk`
artifact from the completed run.

For local builds, set `OFFERA_BACKEND_URL` before `npx cap sync android`,
then run `android/gradlew assembleDebug` with Java 21 and the Android SDK.
The debug APK is for testing. Play Store distribution requires a separately
signed release. Configure and verify production database seeding on the
server before using the app. Do not run the development reset command on
production.
