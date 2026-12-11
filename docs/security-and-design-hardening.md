# Security and design hardening

## Changes in this revision

- Replaced the dense horizontal application header with a responsive, neutral sidebar and mobile navigation.
- Simplified the global color tokens, cards, buttons, and form controls to a restrained light design.
- Added baseline response headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS, and COOP.
- Password reset and signup callback URLs now use the canonical `NEXT_PUBLIC_APP_URL`, not request-controlled `Origin` / `Host` headers.
- Public signup is disabled unless `ALLOW_PUBLIC_SIGNUP=true`. Keep it disabled until organization provisioning and first-admin assignment are implemented.
- The request proxy validates the signed-in profile and signs out accounts whose profile is inactive, missing, or cannot be validated.
- Added migration `0009_security_hardening.sql`: new profiles default to the least-privileged `manager` role; users cannot delete their own profile row; payment rows are append-only; a database trigger serializes payment inserts per charge and rejects amounts exceeding the remaining balance; foreign keys prevent deleting a contract/charge that has a payment history.

## Required deployment steps

1. Back up the Supabase project and verify that the backup can be restored.
2. Review and apply `supabase/migrations/0009_security_hardening.sql` in a staging project first.
3. Confirm that the current payment workflow still inserts payments and that overpayments fail at the database layer.
4. Confirm the account-disable flow by setting a test profile's `is_active` to `false` and attempting to navigate to an authenticated route.
5. Set `NEXT_PUBLIC_APP_URL` to the exact production HTTPS origin.
6. Keep `ALLOW_PUBLIC_SIGNUP=false` until organization onboarding, organization membership, role assignment, and tenant-aware RLS policies are implemented.
7. Verify Supabase Auth settings: email confirmation, password policy, rate limits, redirect allowlist, MFA policy for administrators, and leaked-password protection where available.
8. Verify that no `service_role` or secret key is exposed through `NEXT_PUBLIC_*` variables or client bundles.

## Remaining security work before SaaS launch

- Implement organization / tenant isolation using `organization_id` and membership-based RLS across every business table. The current schema is user-owned (`user_id`) and is not yet a multi-tenant SaaS model.
- Add an organization onboarding flow with a safe first-owner bootstrap. Do not allow a public signup to self-assign `admin`.
- Add a controlled payment reversal workflow with audit trail. Payments are append-only in this revision; no reversal UI is included yet.
- Audit every exposed table, view, RPC, storage bucket, and function in the live Supabase project, including grants and RLS policies.
- Add automated integration tests for cross-user access, inactive accounts, payment concurrency, overpayments, and destructive operations.
- Add a Content Security Policy after confirming all scripts, styles, image hosts, and Supabase endpoints. A strict CSP should use nonces/hashes rather than weakening script policy with broad unsafe directives.
- Review retention, export, deletion, and access controls for personal data and audit logs.

## Verification status

This source ZIP was modified locally. The live Supabase project was not connected, and the migration has not been applied to a database. Dependency installation did not complete within the available execution window, so a production build and ESLint run remain pending. Do not deploy this revision until the required migration and staging checks have passed.
