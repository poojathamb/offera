# Security deployment

## Admin MFA

Admins sign in with their password and email code, then enroll an authenticator or enter a TOTP or single-use recovery code. Existing admin sessions without MFA are rejected. On first enrollment, save the displayed recovery codes securely. Enrollment relies on the existing password and email verification, so verify admin identities before rollout.

Set a stable, high-entropy MFA_ENCRYPTION_KEY of at least 32 bytes in the secret manager. Without it the application derives the encryption key from JWT_SECRET. Back up the key securely. Changing it without migrating encrypted TOTP secrets prevents authenticator verification. If both authenticator and recovery codes are lost, use an independently verified operator recovery procedure. There is no public reset endpoint.

## Deployment prerequisites

- Set a stable JWT_SECRET of at least 32 bytes across instances. Use HTTPS in production and configure mail delivery.
- Set TRUSTED_ORIGINS to exact public origins including scheme and port. Ensure the application sees the correct public request URL.
- TRUSTED_PROXY_HOPS defaults to 0, which uses a shared unidentified IP bucket. Set it to the number of trusted ingress hops only when direct access to the app is blocked and ingress sanitizes or appends X-Forwarded-For reliably. Test this against the actual proxy chain.
- MongoDB transactions require a replica set or sharded cluster. The claim creation path now uses real transactions. Standalone MongoDB must be configured as a single-node replica set for local development or replaced with a transaction-capable deployment.
- Back up the database, inspect duplicate claim IDs, then run npm run db:security-indexes against the intended database. The unique index creation fails if duplicates exist. This script does not delete records.
- Restrict database access and use separate credentials for migrations and application runtime.
- CSP still permits inline scripts for Next.js hydration. Consider a tested nonce-based policy for a further hardening pass.

## Verification

Run npm test, npm run lint, npm run typecheck and npm run build. Set TEST_MONGODB_URI to an isolated test MongoDB instance to enable the concurrent redemption integration test. It creates and drops a randomly named test database. Test admin enrollment, recovery, logout, session revocation and concurrent claims on a staging replica set before production rollout.
