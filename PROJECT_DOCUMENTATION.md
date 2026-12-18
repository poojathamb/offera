# OfferA Project Documentation

## 1. Project summary

OfferA is a hyperlocal offers and deals marketplace for local businesses and
customers. The product launches with Kolhapur, Maharashtra, and includes seeded
Sangli and Pune data so that the application can demonstrate city-based
discovery and administration.

Customers can browse nearby offers without creating an account. Registration and
login are required only when claiming an offer, and claims are tied to the
authenticated customer account.
Merchants can publish and manage offers after verification. Administrators
moderate merchants and offers, manage the marketplace taxonomy, monitor claims,
configure subscriptions, and review audit activity.

The application is located in the `offera` project folder, while the package
and product branding use the name `OfferA`.

## 2. Product goals

- Make local offers discoverable in Tier 2 and Tier 3 Indian cities.
- Keep customer redemption friction low: no customer login is required.
- Give merchants a complete offer, claim, and analytics workspace.
- Keep publishing and merchant verification under administrative control.
- Support location-aware discovery without storing a customer's precise
  location.
- Provide a path from pilot mode to paid merchant subscriptions, Razorpay
  payments, push notifications, and a Capacitor/Android wrapper.

## 3. User roles

### Customers

- Browse approved, live offers by city, category, search, and location.
- View offer and business details.
- Save offers locally in the browser.
- Claim an offer after password and email OTP verification.
- Receive a unique claim ID in the `DL-XXXXXX` format.
- View authenticated claim history.
- View in-app notifications and manage local notification preferences.

Browsing remains public. Customer registration is available at `/register`,
customer login at `/login`, and authenticated claims/profile access at
`/my-claims` and `/profile`. Bookmarks, city selection, and notification
preferences are stored locally through the browser storage helpers in
[`src/lib/client.js`](./src/lib/client.js).

### Merchants

- Register a business and wait for administrator verification.
- Maintain business profile, location, category, and contact information.
- Create offers with images, dates, terms, discount rules, and claim limits.
- Submit offers for moderation.
- View offer status and rejection reasons.
- Search and filter customer claims.
- Mark claims as redeemed or reject them with a reason.
- Export claim data as CSV.
- View analytics and manage a subscription plan.

Merchant records and claims are isolated server-side using the authenticated
merchant session. A merchant cannot choose another merchant's ID from the
client to access that merchant's data.

### Administrators and moderators

- Verify, reject, suspend, and manage merchants.
- Approve, reject, pause, edit, disable, expire, and feature offers.
- Manage cities, areas, and categories.
- Review claims, customers, reports, and fraud indicators.
- Send notification broadcasts.
- Manage merchant plans and payment activation.
- Manage team roles.
- Review the audit log.

The admin navigation is defined in
[`src/app/admin/layout.jsx`](./src/app/admin/layout.jsx).

## 4. Main customer experience

The customer application is served from the root route:

- `/` — discovery homepage with search, filters, featured carousel, offer
  sections, and map/list presentation.
- `/offer/[id]` — offer details and claim flow.
- `/business/[id]` — merchant/business profile and its offers.
- `/near` — location-oriented discovery.
- `/exclusive` — featured or exclusive offers.
- `/profile` — locally stored customer profile, saved offers, and preferences.
- `/login` — customer login.
- `/register` — customer registration and OTP verification.
- `/my-claims` — authenticated customer claim history.
- `/merchant/login` and `/merchant/register` — independent merchant auth flows.
- `/admin/login` — dedicated administrator login.
- `/privacy` — privacy policy.
- `/terms` — terms and conditions.

The global customer shell, navigation, map, offer cards, redemption UI, and
shared controls are implemented in [`src/components`](./src/components).

### Discovery

The home experience combines:

- City selection, defaulting to Kolhapur.
- Full-text offer search and category filters.
- Featured offers with ordering and expiry controlled by admin users.
- Offer sections for different discovery intents.
- Leaflet/OpenStreetMap or CARTO map tiles.
- Business markers and preview cards.
- Optional browser geolocation and distance calculation.
- Graceful fallback when location permission is denied.

Location is used on the client to calculate distances and is not persisted as
precise customer location data.

### Claim and redemption

1. A customer opens a live approved offer.
2. The customer signs in or registers and verifies their email address.
3. The server validates the offer state, expiry, claim limits, and account limits.
4. The server protects against duplicate claims and stores `customerId`.
5. A claim is created with `PENDING` status and a unique claim ID.
6. The merchant confirms redemption or rejects the claim with a reason.

Claiming an offer is a reservation, not a payment or purchase. The relevant
business terms are shown on the offer and terms pages.

## 5. Merchant portal

The merchant portal is under `/merchant` and is wrapped by
[`src/app/merchant/layout.jsx`](./src/app/merchant/layout.jsx).

| Route | Purpose |
|---|---|
| `/merchant` | Merchant overview and KPIs |
| `/merchant/offers` | List and filter the merchant's offers |
| `/merchant/offers/new` | Create an offer |
| `/merchant/offers/[id]` | Edit or inspect an offer |
| `/merchant/claims` | Search, filter, redeem, reject, and export claims |
| `/merchant/profile` | Manage business profile |
| `/merchant/subscription` | View and activate a plan |

New offers enter `PENDING_REVIEW`. They become customer-visible only after
administrator approval and when their start and expiry dates make them live.

## 6. Admin console

The admin console is under `/admin`. Its sections are:

| Route section | Purpose |
|---|---|
| `/admin` | Dashboard overview |
| `/admin/merchants` | Merchant verification and management |
| `/admin/offers` | Offer moderation and featured scheduling |
| `/admin/claims` | Claim oversight |
| `/admin/customers` | Customer directory |
| `/admin/taxonomy` | Categories, cities, and areas |
| `/admin/notifications` | Notification broadcasts |
| `/admin/subscriptions` | Plans, pricing, and payment activation |
| `/admin/reports` | Analytics and CSV reports |
| `/admin/fraud` | Fraud monitoring |
| `/admin/team` | Team roles |
| `/admin/audit` | Administrative audit history |

Some sections are served by the dynamic page route
[`src/app/admin/[section]/page.jsx`](./src/app/admin/%5Bsection%5D/page.jsx).

## 7. Technical architecture

### Frontend

- Next.js 16 App Router.
- React 19.
- JavaScript and JSX for application code.
- TypeScript for database and framework configuration.
- Tailwind CSS 4 through PostCSS.
- Framer Motion for transitions and feedback states.
- Lucide React for icons.
- Leaflet for maps.
- Recharts for analytics visualizations.
- Manrope with Inter fallback for typography.

The root layout configures metadata, viewport behavior, fonts, theme color,
global CSS, the application context provider, and toast notifications in
[`src/app/layout.jsx`](./src/app/layout.jsx).

### Backend

The backend is implemented as Next.js route handlers. Versioned API routes are
under [`src/app/api/v1`](./src/app/api/v1).
Shared API behavior is in [`src/lib/http.js`](./src/lib/http.js).

The API helper provides:

- JSON success and error responses.
- Consistent `ApiError` handling.
- Authentication and role checks.
- Request body parsing.
- Basic request rate limiting.
- Input length and numeric validation.
- Basic stored-text XSS hardening.
- Notification creation.
- Administrator audit logging.

### Database

The application uses MongoDB through the native `mongodb` package. The
database adapter in [`src/db/query.ts`](./src/db/query.ts)
provides a small typed query interface used by the rest of the application.
Database table/collection definitions are in
[`src/db/schema.ts`](./src/db/schema.ts).

The adapter supports:

- Select, insert, update, and delete operations.
- Equality, inequality, range, null, inclusion, AND, and OR conditions.
- Inner and left joins.
- Ordering, limits, grouping, and count expressions.
- Default field values.
- Per-collection numeric IDs backed by a `__counters` collection.

The database connection uses `DATABASE_URL`, then `MONGODB_URI`, and finally
the local default `mongodb://127.0.0.1:27017/offera`.

## 8. Data model

The following MongoDB collections are declared in
[`src/db/schema.ts`](./src/db/schema.ts).

| Collection | Responsibility |
|---|---|
| `cities` | Supported cities, coordinates, active state, and ordering |
| `areas` | Areas belonging to cities |
| `categories` | Offer categories and icons |
| `users` | Staff and merchant login accounts |
| `merchants` | Business profile, verification, location, and plan |
| `offers` | Discount definition, schedule, moderation, and metrics |
| `claims` | Customer reservations and redemption status |
| `notifications` | In-app notifications for customers and staff |
| `subscriptions` | Merchant plan activation and payment reference |
| `settings` | Editable application settings |
| `audit_logs` | Administrative actions and metadata |
| `push_tokens` | Optional push notification registration |
| `__counters` | Numeric ID counters used by the adapter |

Important offer statuses are `PENDING_REVIEW`, `APPROVED`, `REJECTED`,
`PAUSED`, and `EXPIRED`. Important claim statuses are `PENDING`, `REDEEMED`,
`REJECTED`, and `EXPIRED`. Merchant statuses include `PENDING`, `APPROVED`,
`REJECTED`, and `SUSPENDED`.

## 9. Authentication and security

- Passwords are hashed with `bcryptjs`.
- Sessions use signed JWTs.
- Separate JWT sessions are stored in HTTP-only customer, merchant, and admin cookies.
- Customer/merchant sessions expire after seven days; admin sessions expire after eight hours.
- Cookies use `SameSite=Lax` and become secure on HTTPS requests.
- Route handlers enforce role-based access.
- Merchant records are derived from the session rather than client-provided IDs.
- Offer and claim input is validated on the server.
- Stored text receives basic angle-bracket XSS hardening.
- Customer claims require a verified customer session and use rate limiting and duplicate/limit checks.
- State-changing requests use same-origin and double-submit CSRF validation.
- Login failures trigger temporary account lockout.
- Customer, merchant, and administrator sign-ins require a password and a one-time email code.
- Upload handling validates image content before storage.
- Administrative changes are audit logged.
- Notification and push failures are logged without blocking the primary flow.

For production, set `JWT_SECRET`, configure SMTP email delivery, use HTTPS, run the
security migration, and bootstrap the first administrator from environment
variables. Rate limits are stored in MongoDB so multiple application instances
share the same abuse controls.

## 10. API reference

All versioned endpoints use the `/api/v1` prefix.

| Endpoint | Methods | Responsibility |
|---|---|---|
| `/api/health` | `GET` | Check database connectivity |
| `/api/v1/auth/[action]` | `GET`, `POST` | Login, logout, current session, and auth actions |
| `/api/v1/users` | `POST` | Create/register a user or merchant account |
| `/api/v1/merchants` | `GET` | List or discover merchants |
| `/api/v1/merchants/[id]` | `GET`, `PATCH` | Read or update a merchant |
| `/api/v1/offers` | `GET`, `POST` | Discover offers or create a merchant offer |
| `/api/v1/offers/[id]` | `GET`, `PATCH` | Read or update one offer |
| `/api/v1/claims` | `GET`, `POST` | List claims for authorized staff or create a claim |
| `/api/v1/claims/[id]` | `PATCH` | Redeem or reject a claim |
| `/api/v1/claims/lookup` | `POST` | Privately look up a customer claim |
| `/api/v1/categories` | `GET`, `POST` | List or create categories |
| `/api/v1/categories/[id]` | `PATCH`, `DELETE` | Update or remove a category |
| `/api/v1/cities` | `GET`, `POST` | List or create cities |
| `/api/v1/cities/[id]` | `PATCH` | Update a city |
| `/api/v1/areas` | `GET`, `POST` | List or create areas |
| `/api/v1/admin/[resource]` | `GET`, `PATCH`, `POST` | Admin resource operations |
| `/api/v1/admin/[resource]/[id]` | `PATCH` | Update one admin resource |
| `/api/v1/analytics/[scope]` | `GET` | Merchant/admin analytics |
| `/api/v1/notifications` | `GET`, `PATCH`, `POST` | Read, update, broadcast, or register notifications |
| `/api/v1/subscriptions/[action]` | `GET`, `POST` | Read plans and activate subscription actions |
| `/api/v1/uploads` | `GET`, `POST` | Upload and serve validated images |

The exact resource-specific behavior is implemented in the route files rather
than in a separate controller directory.

## 11. Plans and monetization

Default merchant plans are defined in
[`src/lib/constants.js`](./src/lib/constants.js).

| Plan | Price | Active offer limit | Featured eligibility |
|---|---:|---:|---|
| Free | ₹0 | 1 | No |
| Starter | ₹299 | 3 | No |
| Growth | ₹599 | 10 | Yes |
| Premium | ₹999 | 25 | Yes |

Plan prices can be edited in the admin console. Razorpay order creation is
prepared behind payment activation and Razorpay credentials. Pilot activation
can be used while payments are disabled.

## 12. Notifications and uploads

Notifications are stored in the `notifications` collection and are triggered
for events such as merchant registration, offer approval/rejection, and new
claims.

When `FCM_SERVER_KEY` is configured, the push module in
[`src/lib/push.js`](./src/lib/push.js)
also sends FCM notifications. Without that key, the in-app notification centre
remains available.

Images can be stored locally through `/api/v1/uploads`. The environment file
also provides a `CLOUDINARY_URL` hook for replacing local storage with a
Cloudinary-backed implementation.

## 13. Seed data and administrator bootstrap

The database seeds automatically on the first API request through
[`src/lib/seed.js`](./src/lib/seed.js).
The seed data includes:

- Kolhapur businesses across hotels, restaurants, shopping, fashion, salons,
  gyms, electronics, events, resorts, and classes.
- Sangli and Pune city data.
- Offers across moderation states.
- Claims spread across multiple days for analytics.
- Notifications, subscriptions, and audit records.

Marketplace seed data does not create usable admin, merchant, or customer login
credentials. Run `npm run admin:bootstrap` once with
`ADMIN_BOOTSTRAP_USERNAME` and `ADMIN_BOOTSTRAP_PASSWORD` set in the environment.
The password is bcrypt-hashed, the account is marked for forced password change,
and credentials are never returned by the application.

## 14. Environment configuration

Copy [`.env.example`](./.env.example) to
`.env` and configure the values below.

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes in production | Secret used to sign sessions |
| `NEXT_PUBLIC_API_BASE_URL` | Optional | Remote API host for Capacitor/WebView builds |
| `NEXT_PUBLIC_MAP_API_KEY` | Optional | Public map provider key |
| `RAZORPAY_KEY_ID` | Optional | Razorpay public key |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay server secret |
| `FCM_SERVER_KEY` | Optional | Enables FCM dispatch |
| `CLOUDINARY_URL` | Optional | Enables a future Cloudinary upload integration |
| `ADMIN_BOOTSTRAP_USERNAME` | Bootstrap only | Initial administrator username |
| `ADMIN_BOOTSTRAP_EMAIL` | Bootstrap only | Email address that receives administrator OTPs |
| `ADMIN_BOOTSTRAP_PASSWORD` | Bootstrap only | Initial administrator password; never commit it |
| `MAIL_USER` | Production | SMTP account used to send verification email |
| `MAIL_APP_PASSWORD` | Production | SMTP app password; keep it secret and out of source control |
| `MAIL_HOST` | Optional | SMTP host; defaults to `smtp.gmail.com` |
| `MAIL_PORT` | Optional | Implicit TLS SMTP port; defaults to `465` |
| `MAIL_FROM` | Optional | Sender address; defaults to `MAIL_USER` |
| `OTP_SKIP_VERIFICATION` | Local development only | Set to `true` to skip customer email verification; ignored in production |

When no map API key is configured, the application uses OpenStreetMap tiles.
Restart the Next.js server after changing public environment variables.

## 15. Local development

### Prerequisites

- Node.js compatible with the installed Next.js version.
- A running local MongoDB instance, unless using a remote MongoDB URL.
- npm.

### Install and run

```bash
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:3000`.

### Available scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript without emitting files |

## 16. Mobile and deployment readiness

The UI is mobile-first and includes touch-sized controls, bottom navigation,
safe-area support, and no required hover-only interactions.

`NEXT_PUBLIC_API_BASE_URL` allows a Capacitor build to call a deployed API
host. Browser-safe geolocation and push modules provide graceful fallbacks when
native capabilities are unavailable.

Before production deployment:

1. Set a strong `JWT_SECRET`.
2. Use a managed MongoDB deployment and configure backups.
3. Add database indexes for frequent offer, claim, merchant, and date queries.
4. Replace or harden the local upload storage strategy.
5. Configure a production push provider if push notifications are required.
6. Enable and verify Razorpay webhooks and payment reconciliation.
7. Review rate limiting for a multi-instance deployment.
8. Restrict CORS and API origins for WebView deployments.
9. Run the build, lint, typecheck, and API smoke tests in CI.
10. Run `npm run db:migrate` before the first upgraded deployment.
11. Run `npm run admin:bootstrap` as a one-time secure deployment job.
12. Put [`deploy/nginx.conf`](./deploy/nginx.conf)
    or an equivalent cloud load balancer in front of at least two stateless
    application instances.
13. Use MongoDB Atlas/replica sets, backups, and a tested recovery runbook.

## 17. Verification status

The existing project verification notes report successful:

- Next.js type generation.
- TypeScript type checking.
- Production build.
- Discovery filter checks.
- Claim validation, duplicate, phone-limit, and expiry checks.
- Merchant login and claim isolation checks.
- Merchant redemption and rejection checks.
- Admin approval and featured-offer flows.
- Subscription activation and plan-limit checks.

Run the current commands locally before release because environment-dependent
checks require MongoDB and the configured credentials.

## 18. Important implementation notes

- App routes are primarily JavaScript/JSX; database and configuration files use
  TypeScript where useful.
- Shared customer state is managed by `AppProvider` and persisted selectively
  in local storage.
- API requests use the client wrapper in
  [`src/lib/client.js`](./src/lib/client.js).
- Offer joins and response shaping are centralized in
  [`src/lib/queries.js`](./src/lib/queries.js).
- Shared status labels, plan defaults, discount formatting, phone validation,
  distance helpers, and date formatting are in
  [`src/lib/constants.js`](./src/lib/constants.js).
- Offer-specific validation is centralized in
  [`src/lib/offer-validate.js`](./src/lib/offer-validate.js).
- The health endpoint is available at `/api/health` and returns a failing HTTP
  status when the database check cannot run.

## 19. Suggested next steps

- Add automated integration tests that run against a disposable MongoDB.
- Add database indexes and pagination for larger datasets.
- Move rate-limit state to a shared store for multiple server instances.
- Replace legacy FCM server-key dispatch with the current Firebase Admin SDK.
- Complete production Razorpay order, webhook, and refund handling.
- Add observability for API latency, failed claims, and notification delivery.
- Add image resizing, size limits, and a production object-storage policy.
- Add explicit API schema documentation or generated OpenAPI output.
- Add end-to-end browser tests for customer, merchant, and admin journeys.
