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

### Local Redis and rate limits

OfferA uses Redis for public offer caching when `REDIS_URL` is configured.
Rate limits are stored atomically in MongoDB and work without Redis.
For a local Redis or Memurai development server, set
`REDIS_URL=redis://127.0.0.1:6379` in `.env.local`. Start an installed server
on loopback with `npm run redis:local`, or use your existing Redis service.
The startup script also accepts `-ServerPath` through PowerShell directly.
Run `npm run db:rate-limit-index` against the intended database to enable
automatic cleanup of expired rate-limit records.

The local startup script runs an in-memory cache on port 6379 with persistence
disabled. It does not install a Windows service. For deployment, use a secured
Redis endpoint and configure `REDIS_URL` in the deployment environment.

Use Node.js 24 and a MongoDB replica set. Export DATABASE_URL in the shell to keep all scripts on the same database. The setup commands below are for a new installation.

```bash
npm ci
cp .env.example .env
# Set DATABASE_URL, JWT_SECRET, MAIL_USER, MAIL_APP_PASSWORD and ADMIN_BOOTSTRAP_* in .env.
# Use a fresh local MongoDB database and a random JWT secret of at least 32 bytes.
npm run db:init
npm run db:indexes
node scripts/migrate-sessions.mjs
npm run db:migrate:visits
npm run admin:bootstrap         # set ADMIN_BOOTSTRAP_* first; one-time secure bootstrap
npm run dev                     # or: npm run build && npm run start
```

`NEXT_PUBLIC_MAP_API_KEY` is optional. When provided, it enables CARTO Voyager map
tiles; when empty, the app uses OpenStreetMap tiles without an API key. Restart
the Next.js dev server after changing `.env` because public environment variables
are embedded into the client bundle.

## Deployment and test data

The API never seeds on request. Take a backup and rehearse changes in staging before running setup jobs against an existing deployment. Use the source checkout for setup jobs.

- Run npm run db:init only when you want missing default cities, areas, categories and settings. Existing values are retained. Review any intentionally removed defaults first.
- Run npm run db:indexes during a quiet period to add query indexes. This is separate from security and TTL migrations. Review existing index definitions and duplicates before applying unique constraints.
- For legacy customer accounts, review the source records before npm run db:migrate:customers. It copies eligible accounts with email and phone, skips existing matches and keeps the originals.
- Optionally run npm run db:geo to fill missing GeoJSON points for valid coordinates and build the geospatial index. Verify coverage before setting MERCHANT_GEO_INDEX=true. Disable that flag to return to coordinate ranking.
- For a fresh demo, use an empty local replica database named offera_demo or offera_dev and run npm run seed:dev before other setup. Staging requires an empty offera_staging database and CONFIRM_STAGING_DB matching its name. Production demo seeding and reset are disabled.
- npm start validates the named database URI, stable JWT secret, mail, HTTPS origins, proxy hops and Cloudinary configuration. Keep OTP skipping disabled and preserve existing MFA key material. Hosts starting Next directly should run node scripts/check-production.mjs first. Supply secrets at runtime. Mount persistent storage at /app/uploads for legacy files.
- Public reference lists are cached for up to ten seconds per process. Changes clear the local cache. Other instances expire entries independently. Offers, sessions and claims stay uncached.
- Run npm test, npm run test:replica and npm run test:marketplace with TEST_REPLICA_URI, TEST_MONGODB_URI and VISIT_TEST_URI pointing to an isolated local replica set on 127.0.0.1. The marketplace test creates and removes a randomly named test database and mocks outbound mail.
- Roll back by restoring the previous application build and disabling indexed location sorting. The new indexes and optional point fields can remain. Review any newly initialized reference data separately.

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
signed release. Verify the deployed API and its intended database before distributing the app.

## Store follows and operations

A signed-in customer can follow a shop from its business page and manage up to 100 shops in Profile → Settings. An approved, live offer is visible in the in-app bell when the customer followed before it went live. The bell refreshes on mount, on opening and after a follow change. It shows the most recent 30 entries including general announcements. Paused, expired and unapproved listings are excluded. Removing a follow also removes its entries. Historical offers are not backfilled.

### Rollout

1. Back up first. Run npm run db:indexes in staging and then on the intended deployment before enabling traffic. Review the TTL index on the new store_devices collection. Keep the existing session index on sessionIdHash.
2. In-app notifications work without device credentials. For optional Web Push, provision a stable VAPID key pair in a secret manager. Set WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY and WEB_PUSH_CONTACT in both web and worker environments. Use a mailto contact or HTTPS URL. Only the public key reaches browsers.
3. Run one separate npm run worker:stores process under a restart supervisor. For a smoke check use npm run worker:stores -- --once only on an isolated database. The worker installs the alert indexes on startup. Provide index privileges or preinstall indexes and configure permissions accordingly. It needs the same named database and session timeout as the web app.
4. Use HTTPS and a supported browser with the production service worker. Sign in as a customer, follow a store, then enable device push under Profile → Settings. Device consent is session-specific. Re-enable it after signing in again. The worker checks account, expiry, inactivity and revocation. Native Android notification delivery in a Capacitor WebView needs separate integration.
5. Verify a newly approved offer on a second test account. Check the in-app bell, device alert and deep link. Turn off push, unfollow, and verify no subsequent alert arrives. Already accepted pushes can remain in transit for up to five minutes.

Approval stores one timestamp and optional queue marker directly on the offer. Device delivery is asynchronous with one indexed page of 20 customers, up to 20 sends per batch and four concurrent sends per worker. Empty queues wait 15 seconds. Temporary failures retry after 30, 60 and 120 seconds. The lease lasts three minutes. Delivery is best effort. Processed IDs and browser tags limit duplicates after retries. A crash between provider acceptance and persistence can repeat a send. Monitor the backlog before changing capacity. To disable push, stop the worker and unset the three Web Push variables in the web deployment.

### Operational checks

Schedule npm run ops:check every five minutes from the deployment environment. It returns a failing exit status for database problems, recent OTP delivery failures and overdue push jobs. OPS_ALERT_URL optionally receives an HTTPS JSON incident report. Do not include secrets in logs. Configure the log collector to alert on api_health, otp_delivery_failed and store_push_failure events. Probe /api/health externally to detect a stopped web process.

Marketplace checks run on pull requests and main branch pushes. Make the verify check required in branch protection before release. The workflow uses disposable MongoDB containers and mock mail and push delivery. It includes an encrypted restore rehearsal and Docker build. No production credentials belong in this job.

### Backup and recovery

For a dedicated replica set with full backup permissions, install MongoDB Database Tools, Bash and age on an isolated backup host. Prefer provider-managed point-in-time backups for managed or shared clusters. The supplied script archives the entire replica set with its oplog. Never use it on a shared server without authorization for all databases.

Schedule bash scripts/backup.sh nightly outside the web process. Set BACKUP_DIR to a restricted off-host volume, BACKUP_RECIPIENT to an age public recipient and MONGO_BACKUP_CONFIG to a protected mongodump YAML file with an authenticated replica-set URI and no database path. Store the private identity separately. Alert on a failed job or missing archive. Configure retention and immutable copies on the backup volume. Back up legacy upload files, cloud assets, deployment secrets and MFA key material separately.

For a recovery drill, provision an empty network-isolated replica set. Verify the restore target independently, disable outbound workers, then pipe age -d -i "$IDENTITY" "$ARCHIVE" into mongorestore --config="$RESTORE_CONFIG" --archive --gzip --oplogReplay --stopOnError with shell pipefail enabled. Compare document counts, indexes, sample offers, follow lists and claim totals against the backup manifest or a known fixture. Record recovery time before planning a production cutover. Do not restore into a running application database.
