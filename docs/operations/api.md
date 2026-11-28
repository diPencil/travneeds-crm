# API contracts

All routes use the `/api` prefix. JSON errors have the shape `{ "error": { "code": "ERROR_CODE" } }`. Responses use `Cache-Control: no-store`. The browser sends same-origin credentials through the Vite proxy during local development.

| Method | Route | Authorization | Behavior |
| --- | --- | --- | --- |
| GET | /api/health | Public | Checks database connectivity and the required migration, returns 200/503 |
| POST | /api/auth/login | Configured Origin, login rate limit | Validates credentials, creates a server-side session, sets HttpOnly cookie, returns user and CSRF token |
| GET | /api/auth/session | Session | Returns current database-backed identity and CSRF token |
| POST | /api/auth/logout | Session, configured Origin, CSRF | Revokes current session and records a logout event |
| GET | /api/settings/branding | Public | Returns project name, primary color and logo/favicon paths |
| GET | /api/settings | Session, admin | Returns project settings, stored exchange rates and license status |
| PATCH | /api/settings | Session, admin, configured Origin, CSRF | Validates and persists project settings, increments version and records an audit event |
| GET | /api/audit/mine | Session | Returns the latest 50 activity events owned by the current user |

## Settings write body

`projectName`, `primaryColor`, `logoUrl`, `faviconUrl`, `baseCurrency` and `version` are required. Unknown keys are rejected. Asset paths must refer to existing files within `public/`. Currency must be a supported three-letter code. A stale version returns 409 `SETTINGS_CONFLICT`. Re-read the current settings before retrying.

## Security boundaries

Login accepts `email` and `password` only. Invalid identities and passwords share a 401 `INVALID_CREDENTIALS` response. Login is limited to 10 requests per 15 minutes per IP for the current API process. The session expires after 8 hours. Server-side user status and roles are read for each session request.

Mutating requests require the configured `Origin`. Authenticated mutations also require `X-CSRF-Token` matching the session. The standard body limit is 16KB. SQL errors, hashes and cookie values stay out of response bodies. The activation endpoint returns the newly generated serial once to the authenticated administrator. User/role changes are restricted to administrator routes below.

## Restored account and notification APIs

| Method | Route | Authorization | Behavior |
| --- | --- | --- | --- |
| GET | /api/dashboard | Session | Returns visible quotation and non-cancelled booking counts, confirmed and completed booking counts, UTC trends, company CRM counts, assigned follow-ups and the latest six incoming messages visible in Inbox. Confirmed and completed booking value is grouped by currency and available to administrators. |
| GET | /api/settings/activation | Admin | Current installation status, plan, suffix, UTC server time and expiry. |
| POST | /api/settings/activate | Admin + CSRF | Issues one local monthly license. An empty request is required. Returns the serial once and rejects repeat issuance with 409. |
| GET | /api/inbox | Session | Lists visible conversations. Optional `leadId` limits the list to threads linked to that lead. |
| PATCH | /api/inbox/:id/lead | Admin + CSRF | Creates or links a lead for a social conversation using the current link as a concurrency check. See the travel and communications API notes. |
| PATCH | /api/account/profile | Session, Origin, CSRF | Updates account name/email/phone/avatar with version checking and an audit event |
| GET | /api/notifications | Session | Lists the latest 100 owned notifications and total unread count |
| POST | /api/notifications/read-all | Session, Origin, CSRF | Persists read status for the current user's notifications |
| POST | /api/notifications/:id/read | Session, Origin, CSRF | Marks an owned notification read |
| DELETE | /api/notifications/:id | Session, Origin, CSRF | Soft-deletes an owned notification |

Profile writes require fullName, email, phone, avatarGender (male/female) and version, with optional avatarUrl for custom profile photo uploads. Unknown fields, including role and userId, are rejected. PROFILE_CONFLICT reports a stale profile version. EMAIL_IN_USE reports a duplicate email. Role and department are displayed independently from editable profile fields.

Personal audit responses now include entityType and entityId. The activity filter searches only the current user's returned events. The public landing route has been removed.

Detailed restored module contracts: [User Management and CRM](core-modules-api.md).

## Finance API

See [Finance API](finance-api.md) for the administrator-only booking, invoice and report read contracts. Financial posting remains unavailable pending Trips integration.

## Travel and communications

See [travel and communications](travel-communications.md) for API routes, provider setup, delivery semantics and data boundaries.

- `GET /api/bookings/catalogue/options` requires a staff session and returns active services of all ten kinds, hotel option links, active suppliers, enabled currencies and the booking default currency.
- `POST /api/bookings/catalogue` requires a staff session, Origin and CSRF validation. Structured `pricing` takes the entry version, basis (`service`, `traveller` or `room-night`), room count, relationships and versioned add-ons with quantities and optional unit overrides. Omitted rates use eligible Catalogue amounts and totals are computed server-side. Legacy total-only requests remain accepted under the same currency and role checks. Confirmed bookings enter Finance reports. Pending bookings remain outside operational revenue. Changed payloads or a different actor using the same request key receive 409.

## Corporate Client Portal API

Corporate clients access a dedicated, security-isolated workspace under `/portal`.

| Method | Route | Authorization | Behavior |
| --- | --- | --- | --- |
| POST | /api/portal/login | Configured Origin, rate limit | Authenticates corporate customer using email and portal password, creates a secure `portal_session` cookie |
| GET | /api/portal/session | Portal Session or Admin Preview | Returns current portal session and CSRF token |
| POST | /api/portal/logout | Portal Session, Origin, CSRF | Terminates the active portal session |
| GET | /api/portal/overview | Portal Session or Admin Preview | Returns KPI counts (quotations, invoices, bookings, documents) and company summary |
| GET | /api/portal/company | Portal Session or Admin Preview | Returns full company details for the logged-in corporate customer |
| GET | /api/portal/quotations | Portal Session or Admin Preview | Lists corporate quotations owned strictly by the customer |
| GET | /api/portal/quotations/:id | Portal Session or Admin Preview | Returns single quotation details |
| GET | /api/portal/invoices | Portal Session or Admin Preview | Lists itemized invoices issued to the customer |
| GET | /api/portal/invoices/:id | Portal Session or Admin Preview | Returns full itemized invoice details |
| GET | /api/portal/bookings | Portal Session or Admin Preview | Lists confirmed travel bookings and packages |
| GET | /api/portal/documents | Portal Session or Admin Preview | Lists travel documents and contracts |
| POST | /api/portal/password | Portal Session, Origin, CSRF | Changes customer portal password |
| GET | /api/portal/permissions/matrix | Admin | Returns module definitions and matrix of corporate customers with per-module permissions |
| GET | /api/portal/permissions/customer/:id | Admin | Returns effective module permissions map for a single customer |
| PATCH | /api/portal/permissions/customer/:id | Admin, Origin, CSRF | Updates customer portal module overrides in database with audit event |
| POST | /api/portal/permissions/customer/:id/reset | Admin, Origin, CSRF | Clears custom overrides for a customer, resetting to global defaults |
| GET | /api/crm/customers/:id/portal | Admin | Reads portal enablement status and login email for customer file card |
| POST | /api/crm/customers/:id/portal/enable | Admin, Origin, CSRF | Provisions portal access, generates random temporary password, creates portal user row |
| POST | /api/crm/customers/:id/portal/disable | Admin, Origin, CSRF | Disables portal access and revokes all active customer portal sessions immediately |
| POST | /api/crm/customers/:id/portal/reset-password | Admin, Origin, CSRF | Resets portal password to newly generated secure string and revokes prior sessions |


## Catalogue record details

- `GET /api/catalogue/:kind/:id/details` requires a staff session. It returns the existing entry, named related catalogue records with active status, and an optional supplier name. Invalid identifiers or kinds are rejected, and a missing or wrong-kind record returns 404. Media continues to use the authenticated quotation-media endpoint.
- Catalogue CRUD accepts `one-day-tours`, `shore-excursions` and `nile-cruises` in addition to the original kinds. The Multi-Day Tours screen uses the existing `multi-day-categories` API kind. Tour records can store an optional destination, cover image, currency, price and cost. Writes retain the existing session, Origin, CSRF and active-state rules.

## Quotation to booking

- `GET /api/bookings/quotation/:id/file` reads the conversion state using owner/admin scope. `POST` on the same route accepts `quotationVersion`, requires Origin and CSRF, and returns the pinned revision. Repeated conversions reuse the original record.
- `GET /api/bookings/candidates` lists unconsumed accessible conversion records. `POST /api/bookings` requires a matching converted revision and accepts optional booking-only `completion` with customer ID, dates, notes and explicit missing prices and costs. No electronic acceptance is required. Only administrators can create confirmed bookings directly. Creation updates the quote status and Finance projection in the same transaction.
