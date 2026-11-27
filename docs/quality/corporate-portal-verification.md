# Corporate Client Portal Verification Record

Date: 2026-11-24
Status: Verified (Pass)
Target: Corporate Client Portal (بوابة الشركات) & Admin Impersonation

## Verification Scope

1. **Database Schema & Migrations**:
   - Migration `027_corporate_client_portal.sql` successfully applied to MariaDB.
   - Tables created: `customer_portal_users` and `customer_portal_sessions`.
   - Foreign key constraints, cascading deletions, and uniqueness on `customer_id` and `email` verified.

2. **Backend Authentication & Security Isolation**:
   - Tenant isolation: every portal data route (`/overview`, `/quotations`, `/invoices`, `/bookings`, `/documents`, `/company`) strictly locks queries to the authenticated session's `customer_id`.
   - Separate session cookie: `portal_session` with HttpOnly, SameSite=Strict, Secure in production.
   - Password hashing: `scrypt-v1` format using the system standard.
   - Instant revocation: disabling access or resetting password instantly revokes all active portal sessions in `customer_portal_sessions`.
   - Admin Preview Mode: verified with header `X-Portal-Preview-Customer` requiring valid active CRM admin session without mutating or replacing CRM admin cookie.

3. **Frontend Architecture & UX**:
   - Semantic routing:
     - `/portal` (Overview & KPIs)
     - `/portal/quotations` (Quotations list & modal details)
     - `/portal/invoices` (Invoices list & printable modal details)
     - `/portal/bookings` (Confirmed travel bookings)
     - `/portal/documents` (Contracts & travel files)
     - `/portal/account` (Company profile & change password)
     - `/portal/login` (Dedicated login)
   - Dual Login support: Corporate clients logging in from main `/login` are automatically redirected to `/portal`.
   - Customer File Integration: `CorporatePortalCard` allows admins to enable access, copy generated credentials, reset passwords, disable access, and launch "Login as Corporate" preview in a new tab.

4. **Portal Permission Matrix & Extensible Architecture (Migration 028)**:
   - Dynamic zero-config registration: modules in `PORTAL_MODULES` (`shared/portal/portal.contracts.ts`) default to enabled (`defaultEnabled: true`). Any future feature added to code is immediately available to all corporate accounts without requiring database backfills.
   - Table `customer_portal_permissions` stores explicit per-customer overrides.
   - Dedicated matrix page under `/users/roles?tab=portal` with KPI cards, search, status filter, core locks, interactive toggles, batch save, and single-customer reset.
   - Module permissions modal integrated directly into `CorporatePortalCard` in `/customers/:id`.
   - Multi-layer enforcement:
     - Backend middleware `requirePortalModule` returns 403 `PORTAL_MODULE_DISABLED`.
     - Frontend `PortalLayout` filters navigation and redirects direct route access to disabled modules.
     - `PortalOverviewPage` excludes disabled module counts and recent activity cards.

5. **Automated Pipeline**:
   - `npm run check` completed with code 0:
     - Prettier code style check: Pass
     - ESLint: Pass (0 errors, 0 warnings)
     - TypeScript compile (`tsc -b --noEmit` and `tsc -p server/tsconfig.json --noEmit`): Pass (0 errors)
     - Foundation tests (26/26): Pass
     - Core integration tests (28 migrations applied cleanly, all tests passed): Pass
     - Web production build (`vite build`): Pass
     - Backend production build (`tsc -p server/tsconfig.build.json`): Pass
