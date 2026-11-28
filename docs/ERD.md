# Database model

Database is `travneeds_crm`. Local XAMPP reports MariaDB 10.4.32. The schema uses MySQL-compatible InnoDB tables, utf8mb4 text, foreign keys and explicit constraints. Initial migration is `docs/database/migrations/001_foundation.sql`.

## Implemented foundation

```mermaid
erDiagram
  users ||--o{ user_roles : has
  roles ||--o{ user_roles : assigns
  users ||--o{ auth_sessions : authenticates
  users o|--o{ audit_events : performs
  users ||--o{ currency_rates : records
  users ||--o| user_profiles : owns
  users ||--o{ notifications : receives

  users {
    char36 id PK
    varchar254 email UK
    varchar160 full_name
    varchar255 password_hash
    enum status
    datetime created_at
    datetime updated_at
    int version
    datetime last_login_at
  }
  roles {
    varchar20 code PK
  }
  user_roles {
    char36 user_id PK,FK
    varchar20 role_code PK,FK
  }
  auth_sessions {
    char64 token_hash PK
    char64 csrf_token
    char36 user_id FK
    datetime created_at
    datetime expires_at
  }
  audit_events {
    bigint id PK
    char36 actor_id FK
    varchar80 action
    varchar60 entity_type
    varchar64 entity_id
    datetime created_at
  }
  project_settings {
    tinyint id PK
    varchar100 project_name
    char7 primary_color
    varchar255 logo_url
    varchar255 favicon_url
    char3 base_currency
    varchar3 default_display_currency
    varchar5 default_language
    varchar10 default_theme
    int version
    datetime updated_at
  }
  currency_rates {
    char3 base_currency PK
    char3 quote_currency PK
    decimal20_8 rate
    datetime effective_at
    varchar160 source
    char36 updated_by FK
  }
  installation_license {
    tinyint id PK
    enum status
    enum plan
    char64 serial_digest
    datetime activated_at
    datetime expires_at
    datetime updated_at
  }
  user_profiles {
    char36 user_id PK,FK
    varchar30 phone
    varchar120 department
    varchar120 job_title
    enum avatar_gender
    int version
    datetime updated_at
  }
  notifications {
    bigint id PK
    char36 user_id FK
    enum type
    varchar160 sender_name
    text message
    varchar255 href
    datetime created_at
    datetime read_at
    datetime deleted_at
  }
  schema_migrations {
    varchar100 version PK
    char64 checksum
    datetime applied_at
  }
```

## Constraints and state

| Table | Ownership and invariant |
| --- | --- |
| users | Authentication/user management. Unique email, UUID identifier, versioned password hash, active/disabled status |
| roles | Technical codes `admin` and `employee` |
| user_roles | Composite primary key prevents duplicate assignments |
| auth_sessions | SHA-256 token digest, CSRF token, absolute 8-hour expiry, FK to user, expiry/user indexes |
| audit_events | Actual login, logout, bootstrap and settings events. Nullable actor preserves events if an account is removed |
| project_settings | Singleton id 1, optimistic version increments with each saved change |
| currency_rates | Positive DECIMAL(20,8), distinct base/quote currencies, real source and effective date, author FK |
| installation_license | Singleton id 1, starts inactive with nullable plan/digest/dates. An active record requires plan, digest and valid dates |
| schema_migrations | Immutable migration version and content checksum |

The migration inserts the two role codes, the actual default project identity, and an inactive license record. It inserts no users, sessions, exchange rates or business records. USD is the initial base-currency configuration and can be changed by an administrator.

This describes the original foundation. Migration 022 adds a display suffix to support administrator-issued local monthly activation. The raw serial stays out of MySQL and application logs. External license verification, renewal and runtime enforcement are future work.

## CRM and account management

Leads, Customers and Suppliers now have real directory tables in migration 005. Bookings and Payments do not yet have tables. Booking ownership under a Customer, supplier participation in booked services, and payments linked to their booking/customer will be derived from the selected source workflows. Finance reports will read those persisted records when that integration is implemented.

Each module integration must add a migration and update this diagram with the actual model. Preserve optional and historical relationships explicitly. Monetary values require DECIMAL, currency codes, transaction boundaries and ownership checks. No placeholder booking or payment schema is presented as an implemented workflow.

## Operations

Migrations use a database advisory lock, statement-by-statement execution and a checksum ledger. DDL implicitly commits on MariaDB, so an interrupted migration is rerun using idempotent statements. Never edit a migration after it has been applied. The runtime account uses DML permissions on this database. Schema and account setup use the separate operational credentials.

## Account and notification restoration migration

Migration 002_account_notifications adds user_profiles and notifications with no data inserts. Profiles are created only when an actual account saves its details. A user-row lock and a profile version prevent concurrent overwrite. Full name/email are stored on users, phone is stored on user_profiles, and role/department are read-only in the account interface. Email remains unique.

Notifications belong to one user, with persistent read_at and deleted_at values. APIs enforce that ownership on every list/read/delete operation. The center shows the latest 100 non-deleted records and derives its unread count from all owned non-deleted records. No demonstration notifications are inserted.

The current schema has fifteen tables. Database health requires migrations 001–006. Booking/payment metrics remain unconfigured until their actual modules are integrated, so the dashboard displays unavailable values instead of fabricated financial totals.

## Restored modules: migrations 003–005

Migration 006 additionally restores the account detail and system-audit contracts described below.

Migration 003 stores avatar_gender (male/female) on user_profiles. Missing profiles display the original male default asset; no gender is inferred from names. Saving a profile stores the choice. Migration 004 adds users.version, users.last_login_at, user_profiles.job_title and user_invitations. Profile updates also advance users.version so concurrent administrator edits cannot silently overwrite them.

```mermaid
erDiagram
  users ||--o{ user_invitations : invites
  roles ||--o{ user_invitations : assigns
  users ||--o{ leads : creates_and_assigns
  users ||--o{ customers : creates_and_assigns
  users ||--o{ suppliers : creates
  customers o|--o{ leads : converted_to

  user_invitations {
    char36 id PK
    varchar254 email
    varchar160 full_name
    varchar20 role_code FK
    enum avatar_gender
    char64 token_hash UK
    char36 invited_by FK
    datetime expires_at
    datetime accepted_at
    datetime revoked_at
  }
  leads {
    bigint id PK
    varchar160 full_name
    varchar254 email
    varchar30 phone
    varchar160 company
    enum source
    enum type
    enum priority
    enum status
    decimal15_2 value_amount
    char3 currency
    char36 assigned_user_id FK
    datetime next_follow_up_at
    text notes
    bigint converted_customer_id FK
    char36 created_by FK
    int version
    datetime archived_at
  }
  customers {
    bigint id PK
    varchar160 full_name
    varchar254 email UK
    varchar30 phone
    varchar160 company
    enum type
    enum status
    varchar100 nationality
    char36 assigned_user_id FK
    text notes
    char36 created_by FK
    int version
    datetime archived_at
  }
  suppliers {
    bigint id PK
    varchar160 full_name
    varchar254 email
    varchar30 phone
    varchar160 company
    varchar100 category
    varchar160 contact_name
    varchar100 country
    varchar100 city
    enum status
    text notes
    char36 created_by FK
    int version
    datetime archived_at
  }
```

All three directory tables also store created_at and updated_at. Directory IDs are server-generated integers serialized as strings; visible LD/CUST references derive from those persisted IDs. Customers have unique non-empty email addresses. Optional empty email/contact fields are stored as NULL. Lead money is nonnegative DECIMAL(15,2), paired with an ISO currency code and transported as decimal text. No booking totals or balances are editable directory fields.

Row locks plus version checks reject stale updates with 409. Archive/restore preserves the record and increments its version. Conversion locks the lead, either links a selected existing active-directory customer or creates one, records both operations atomically, and returns the same linked customer on a retry. Assignment notifications are committed in the same transaction as the record change.

Invitations store a SHA-256 digest of a random 32-byte token, expire after 72 hours and can be revoked. A new invite for an email revokes previous outstanding invites. Acceptance locks the invitation, creates its user/role/profile atomically, and consumes it. No plaintext invitation tokens are stored in the database. Runtime user operations use the existing DML account; migrations and isolated tests use the existing operational account. No additional MySQL accounts are created for testing.## Default Display Currency & Financial Settlements: Migrations 033 and 034

Migration 033 adds `default_display_currency VARCHAR(3) NOT NULL DEFAULT 'USD'` to `project_settings`, separating the preferred default display currency from the base accounting anchor (`base_currency`).

Migration 034 adds `attachment_url VARCHAR(500) NULL` to `finance_invoices` for supplier invoices, and creates `finance_booking_cancellations` to store audit-tracked financial cancellation settlements (cancellation penalties, customer refunds, supplier penalties, and links to `finance_payments`).
## User details and audit metadata: migration 006

No new table or seed records are introduced. user_profiles adds nullable date_of_birth DATE, nationality VARCHAR(100), address VARCHAR(500), emergency_contact_name VARCHAR(160), emergency_contact_phone VARCHAR(30) and emergency_relationship VARCHAR(60), plus gender ENUM(male, female, unspecified). Gender is optional personal information and is independent of avatar selection. The default unspecified value does not infer a person's gender. Administrator edits preserve omitted optional personal fields and participate in the existing account/profile version transaction.

auth_sessions adds nullable user_agent VARCHAR(512), captured from actual future login requests. Older rows remain NULL. Session detail responses expose creation/expiry/client text and a computed current-session boolean, never session token hashes or CSRF tokens.

audit_events adds nullable module_code VARCHAR(32), details VARCHAR(500), severity ENUM(info, warning, critical), outcome ENUM(success, failure) and request_ip VARCHAR(45). Server-owned writers classify new authentication and account-access changes. Historical events were written only for committed successes; their reader derives the module from the actual action code and uses the info/success baseline when metadata was not originally recorded. It never invents historical IPs or details. Failed sign-in entries have no authenticated actor; an existing targeted account may be referenced by entity_id. There is no client endpoint for modifying audit records or metadata.

The schema remains fifteen tables with six immutable migrations. User details derive capabilities from the enforced admin/employee policy, activity from audit_events, and performance counts from actual assigned CRM records. No user-performance ratings, completed tasks or fabricated session device descriptions are stored.

## Finance projection: migration 007

Migration 007 adds five tables, bringing the current schema to twenty tables and seven migrations. No financial business records are seeded; only the pending trips source configuration is inserted.

| Table | Relationships and invariants |
| --- | --- |
| finance_sources | Source code PK; pending/connected status and corresponding connection timestamp |
| finance_booking_accounts | Unique opaque source/key, customer snapshot, optional local customer/agent FKs, currency, totals/deposit/known costs, due/booked/synchronized dates |
| finance_booking_suppliers | Booking/supplier composite PK and FKs; multiple suppliers per booking |
| finance_invoices | Booking/currency FK, unique optional source-document key/number, party/supplier, bill-to snapshot, kind/state, amount/dates/terms/notes |
| finance_payments | Booking/currency and optional invoice/booking/currency FK; source key, receipt/refund/supplier purpose, status, amount, method/reference/settlement/operator |

Amounts use DECIMAL(18,2). Checks enforce nonnegative invoice/booking amounts, positive payments, known cost consistency, required supplier references and issuance/settlement dates. Nullable costs mean unknown. Source booking/document/payment identifiers remain separate from local bigint IDs. Only connected sources appear in read projections. No current runtime route inserts or modifies these records.

## Itemized invoices: migrations 008 and 009

The current schema contains 22 tables including schema_migrations and nine migrations. 008 makes finance_invoices.booking_id nullable, preserving composite booking/currency foreign keys for linked invoices. Manual invoices have no booking. It adds immutable issuer/customer snapshots, document date, customer reference, discount/tax/subtotal, optimistic version, creator, unique request key and digest. 009 extends legacy payment_terms to VARCHAR(2000); prior migrations remain immutable.

finance_invoice_items uses (invoice_id, position) as its primary key with an invoice FK. Description is VARCHAR(1000), positive quantity DECIMAL(9,3), nonnegative unit_price DECIMAL(12,2) and rounded amount DECIMAL(18,2). finance_invoice_counters uses year as its primary key and stores the last allocated integer under transaction row locks. No business fixtures or counter rows are seeded.

Application transactions recompute each item and total using exact integers, persist items/header/audit together and require non-empty descriptions, valid dates/currency, discount no greater than subtotal and optional tax 0–100%. Tax rounds after discount. Source-owned invoice snapshots cannot be edited through the local editor. Issued local invoices cannot be edited; number allocation and the issued audit event happen exactly once even on retry. Existing source snapshots without line details display their actual summary amount, not fabricated itemization.

## Travel, communications and provider configuration

Migrations 010–016 add provider settings, quotations, private media storage, travel bookings, Inbox, email delivery history and Google sign-in.

```mermaid
erDiagram
  users ||--o{ integration_settings : updates
  customers o|--o{ quotations : receives
  users ||--o{ quotations : owns
  quotations ||--|{ quotation_revisions : versions
  quotation_revisions ||--o{ quotation_shares : shares
  users ||--o{ quotation_media : uploads
  quotation_revisions ||--o| travel_bookings : freezes
  customers ||--o{ travel_bookings : books
  finance_booking_accounts ||--o| travel_bookings : projects
  quotation_shares o|--o| inbox_threads : authorizes
  inbox_threads ||--o{ inbox_messages : contains
  quotation_shares ||--o{ email_deliveries : delivers
  users ||--o| google_staff_identities : links
  users o|--o{ google_oauth_flows : initiates
```

- `integration_settings` keeps named configuration fields and authenticated encrypted secrets. `currency_rates.version` protects edits.
- `quotation_revisions` freezes bilingual content, price and customer/brand context. It has a composite quotation/version key. Shares store a digest and expiry. Media bytes live in private filesystem storage linked by UUID metadata, with database BLOB reads for older records.
- `travel_bookings.quotation_id` is unique and nullable (Migration 031). Quotation-sourced bookings reference an exact `quotation_revisions` key (`booking_source = 'quotation'`); catalogue-sourced bookings store `booking_source = 'catalogue'`, `catalogue_entry_id`, localized entry names, and a JSON `catalogue_snapshot` (`quotation_id` is `NULL`). Finance projections and supplier links are created in the same transaction. Pending/cancelled bookings are excluded from reporting via `finance_booking_accounts.is_reporting`.
- Inbox de-duplicates client requests and provider message identifiers. Web threads are linked to a share and quotation owner. Meta threads are keyed by channel/account/contact.
- Email logs store the quote/recipient/subject and acceptance status, with no SMTP credentials or share token. OAuth state and browser binding use SHA-256 digests and a ten-minute expiry. The Google identity is unique per OAuth client/subject.

Migration 020 adds `finance_invoice_customers`, a one-to-one invoice link to a CRM customer with an index by customer. Booking-linked finance records use the booking account's customer. The Customer File resolves quotation revisions, messages and mail by the customer ID in the associated revision snapshot, preserving the original customer when a quote is reassigned.

Migration 021 adds `inbox_customer_links`, mapping a social conversation to one CRM customer after administrator confirmation. It has foreign keys to `inbox_threads` and `customers`. The link does not change Inbox ownership or affect the customer snapshot on quotation-link conversations.

Migration 023 adds `inbox_lead_links`. The thread is its primary key and points to one lead. A lead can link to several threads. The channel, business account and sender still identify a thread. Leads add three named social sources and permit a null creator for verified webhook intake. The insert and association commit with the inbound message. Customer File resolves a social thread through the converted lead unless an explicit customer link takes priority.

## Project branding, active currencies and travel catalogue

Migrations 017–019 add immutable public branding asset bytes, the installation's enabled ISO currency codes, and the reusable travel catalogue. A catalogue entry has a kind, bilingual names, an optional catalogue slug, an edit version and active status. Room entries have a foreign key to their parent hotel. `travel_hotel_options` links hotels with meal plans, amenities and travel add-ons. `travel_catalogue_media` grants authenticated staff use of the selected private media files. Catalogue prices and costs use DECIMAL and carry their own currency. Quotes retain their saved descriptions, names and amounts alongside selected catalogue IDs in the revision. Creating missing catalogue records and saving the quote occur in one transaction.

## System role permissions: migration 025

Migration 025 introduces dynamic role permission customization across system modules.

| Table | Relationships and invariants |
| --- | --- |
| `system_role_permissions` | Composite PK `(module_id, action_id)`. Tracks status (`granted`, `admin_only`, `not_granted`), timestamp, and `updated_by` user ID. Provides administrative overrides for default module capabilities. |

## Supplier balances and financial ledger: migration 026

Migration 026 introduces multi-currency supplier balance accounts and double-entry financial ledger entries adapted from the supplier financial ledger system.

| Table | Relationships and invariants |
| --- | --- |
| `supplier_balance_accounts` | `supplier_id` FK to `suppliers(id)` ON DELETE CASCADE, unique composite key `(supplier_id, currency)`. Holds current balance `DECIMAL(18,2)` with timestamps. Supports negative balances (overdraft / pre-usage) with audit alerts. |
| `supplier_ledger_entries` | Unique `reference` (e.g. `SUP-LED-YYYY-#####`), `supplier_id` FK, `supplier_balance_account_id` FK, `created_by` FK to `users(id)`. Tracks `type` (`funding`, `adjustment`, `invoice_usage`, `reversal`, `direct_settlement`), `direction` (`credit`, `debit`), `amount`, `balance_before`, `balance_after`, `transaction_date`, `payment_method`, `external_reference`, and `notes`. Ensures exact running balance integrity without balance discrepancies. |

## Corporate client portal: migration 027

Migration 027 introduces dedicated tables for corporate client portal authentication and session management.

| Table | Relationships and invariants |
| --- | --- |
| `customer_portal_users` | `id` CHAR(36) PK, `customer_id` FK to `customers(id)` ON DELETE CASCADE, unique `email`, `full_name`, `password_hash`, `status` (`active`, `disabled`), `must_change_password`, `portal_invited_at`, `portal_disabled_at`, `last_login_at`. Isolated from internal CRM staff accounts in `users`. |
| `customer_portal_sessions` | `token_hash` CHAR(64) PK, `csrf_token`, `portal_user_id` FK, `customer_id` FK, `expires_at`, `user_agent`. Enforces HttpOnly session separation and real-time revocation upon portal deactivation. |

## Corporate portal permissions matrix: migration 028

Migration 028 introduces dynamic per-customer feature module overrides for the corporate portal.

| Table | Relationships and invariants |
| --- | --- |
| `customer_portal_permissions` | `id` BIGINT UNSIGNED PK, `customer_id` FK to `customers(id)` ON DELETE CASCADE, unique composite key `(customer_id, module_id)`, `is_enabled` BOOLEAN. Stores explicit administrative overrides for portal modules. Absence of a record defaults to the module's system default (enabled), ensuring newly introduced modules are immediately available to all corporate accounts unless customized. |

## User profile avatar image: migration 029

Migration 029 adds `avatar_url` to `user_profiles` to support custom uploaded user photos and profile pictures alongside default gender avatars.

| Table | Relationships and invariants |
| --- | --- |
| `user_profiles` | Added column `avatar_url MEDIUMTEXT NULL`. Stores custom user photo (data URI or image URL). When NULL, UI falls back to `/avatar-${avatar_gender}.png`. Preserves original gender choices and user profile versioning. |

## Unified Reference Codes: migration 030

Migration 030 introduces standardized, independent reference codes (`TN-TYPE-XXXXXX`) across all business entities in TravNeeds while safely preserving legacy IDs and foreign keys:

| Table | Relationships and invariants |
| --- | --- |
| `leads` | `reference_code VARCHAR(32) NULL UNIQUE` (`TN-LD-XXXXXX`). Auto-generated on lead creation; backfilled for existing rows. Supported in search alongside names, phones and legacy `LD-` prefixes. |
| `customers` | `reference_code VARCHAR(32) NULL UNIQUE` (`TN-CU-XXXXXX`). Auto-generated on customer creation/conversion; backfilled for existing rows. Supported in search alongside names, phones, emails and legacy `CUST-` prefixes. |
| `suppliers` | `reference_code VARCHAR(32) NULL UNIQUE` (`TN-SUP-XXXXXX`). Auto-generated on supplier creation; backfilled for existing rows. Supported in search alongside names and legacy `SUP-` prefixes. |
| `quotations` | Added `legacy_reference VARCHAR(64) NULL`. Primary `reference` migrated to `TN-QT-XXXXXX`. Both new and legacy references remain indexed and searchable. |
| `finance_booking_accounts` | Added `legacy_reference VARCHAR(80) NULL`. Primary `booking_reference` migrated to `TN-BK-XXXXXX`. Both new and legacy references remain searchable. |
| `finance_invoices` | Added `reference_code VARCHAR(32) NULL UNIQUE` (`TN-INV-XXXXXX`) and `legacy_reference VARCHAR(64) NULL`. Preserves official tax sequence `invoice_number` (`INV-YYYY-######`) on issued invoices. |
| `finance_payments` | Added `payment_code VARCHAR(32) NULL UNIQUE` (`TN-PAY-XXXXXX`) while preserving existing `reference VARCHAR(128) NULL` for transaction audit consistency. |## Default Display Currency & Financial Settlements: Migrations 033 and 034

Migration 033 adds `default_display_currency VARCHAR(3) NOT NULL DEFAULT 'USD'` to `project_settings`, separating the preferred default display currency from the base accounting anchor (`base_currency`).

Migration 034 adds `attachment_url VARCHAR(500) NULL` to `finance_invoices` for supplier invoices, and creates `finance_booking_cancellations` to store audit-tracked financial cancellation settlements (cancellation penalties, customer refunds, supplier penalties, and links to `finance_payments`).
## Default Display Currency & Financial Settlements: Migrations 033 and 034

Migration 033 adds `default_display_currency VARCHAR(3) NOT NULL DEFAULT 'USD'` to `project_settings`, separating the preferred default display currency from the base accounting anchor (`base_currency`).

Migration 034 adds `attachment_url VARCHAR(500) NULL` to `finance_invoices` for supplier invoices, and creates `finance_booking_cancellations` to store audit-tracked financial cancellation settlements (cancellation penalties, customer refunds, supplier penalties, and links to `finance_payments`).

## Catalogue trip types: migration 037

Migration 037 appends one-day tours, shore excursions and Nile cruises to the existing catalogue kind enum. The Multi-Day Tours directory uses existing multi-day category rows and retains the original route and API kind. All four travel directories reuse the existing catalogue row, media links, version, and DECIMAL commercial columns. Optional destination identifiers are validated against a real destination before saving. The migration adds no rows and preserves the original enum ordering.

## Quotation booking files: migration 038

`quotation_booking_files` uses the quotation ID as its primary key and references one exact quotation revision plus the converting user. A file can exist without a booking and survives as a conversion record once consumed. `travel_bookings.quotation_booking_details` stores completed travel dates, operational notes, explicit selling price completion, on-request rates and the request digest. Older bookings retain a null completion snapshot.
