# BorrowBox — 08. Confirmed Decisions, Assumptions & Unresolved Questions

> **Purpose:** Authoritative ledger of locked Stage 4 product decisions (including Stage 4 final sign-off closures), explicit architectural assumptions, and remaining non-blocking/post-MVP questions.

---

## 1. Locked Product Decisions (Signed Off for Stage 5 MVP)

| Area | Locked Decision | Authoritative Spec |
| :--- | :--- | :--- |
| **Marketplace Model** | **Borrow & Lend only.** No Buy/Sell, prices, purchase requests, wallets, escrow, or payment gateways. | [01-system-architecture.md](./01-system-architecture.md) |
| **Wanted Board Scope** | **Deferred from MVP.** Exclude `wanted_posts`, `wanted_responses`, and Wanted notifications from Stage 5 DB migrations and RLS. Leave existing `/wanted` prototype files in `Projects/src/` untouched unless separately scheduled. | [01-system-architecture.md](./01-system-architecture.md), [02-database-schema.md](./02-database-schema.md) |
| **Pilot College** | **PCCOE, Pune** is the initial pilot college (`colleges`). Official PCCOE email domains must **not** be invented or seeded until verified; `college_email_domains` seed remains pending verified official domains. | [02-database-schema.md](./02-database-schema.md), `Projects/supabase/seed.sql` |
| **Account Verification & Exception Path** | **College email-domain matching is required** (`verification_status = 'domain_matched'`), paired with a **manual exception/review path** (`'pending_review' -> 'verified'`) for students whose legitimate college email cannot be matched automatically. | [02-database-schema.md](./02-database-schema.md), [06-storage-security.md](./06-storage-security.md) |
| **Phone Verification (SMS OTP)** | **Deferred for MVP.** `profile_contacts.phone_verified` stays `false` at launch unless a future approved verification process changes it. Zero SMS/OTP providers or tables in current scope. | [02-database-schema.md](./02-database-schema.md) |
| **Account Deletion -> Anonymization** | **FK-safe account anonymization** (not destructive deletion): PII (`auth.users`, `profile_contacts`, personal columns on `profiles`) is scrubbed/removed while borrowing history, condition reports, chats, and audit records stay intact under the detached anonymized `profiles.id` (`auth_user_id` set to `NULL` prior to `auth.users` removal). Blocked while `approved`/`active`/`return_requested` loans exist. | [02-database-schema.md](./02-database-schema.md) §3.3 & §4.1 |
| **Duration Support & Bounds** | Both **hourly** and **daily** borrowing via UTC `timestamptz` (`requested_start_at`, `requested_end_at`) displayed in campus timezone. **Minimum:** `30 minutes`. **Maximum:** `7 days` (`168 hours`). Enforced in DB `CHECK` constraints, RPCs, and Zod schemas. | [02-database-schema.md](./02-database-schema.md), [04-borrowing-lifecycle.md](./04-borrowing-lifecycle.md) |
| **Turnaround Buffer** | **None (`0 minutes`).** Back-to-back non-overlapping bookings (`10:00–13:00` and `13:00–16:00`) are explicitly permitted via half-open `tstzrange(start, end, '[)')`. | [04-borrowing-lifecycle.md](./04-borrowing-lifecycle.md) |
| **Double-Booking Prevention** | PostgreSQL `btree_gist` exclusion constraint (`excl_borrow_no_overlap`) on `status IN ('approved', 'active', 'return_requested')` paired with listing row serialization inside `approve_borrow_request`. | [02-database-schema.md](./02-database-schema.md), [04-borrowing-lifecycle.md](./04-borrowing-lifecycle.md) |
| **Phone Number Privacy & Grace Window** | Required + consented before borrow request creation, stored separately in `profile_contacts`. Hidden before approval (`pending`, `rejected`, `cancelled`); visible to authorized participants on `approved`, `active`, and `return_requested`; **remains visible for 48 hours after authoritative `completed_at`**, then becomes hidden via **PostgreSQL RLS** (`now() <= completed_at + interval '48 hours'`). Never frontend-only. | [03-rls-security-matrix.md](./03-rls-security-matrix.md), [04-borrowing-lifecycle.md](./04-borrowing-lifecycle.md) |
| **Listing & User Image Access** | **Strictly private Storage buckets (`public = false`)** (`listing-images`, `profile-avatars`, `condition-evidence`). Zero permanently public listing images or unauthenticated CDN URLs. Delivered exclusively via **authenticated short-lived signed URLs (`60–300s` TTL)** minted only after verifying caller `auth.uid()`, matching `college_id`, and listing status/participation. | [06-storage-security.md](./06-storage-security.md) |
| **In-App Messaging** | Strict 1:1 request-scoped conversations (`conversations`, `messages`, `conversation_reads`). Plain text only. Writable during `pending`, `approved`, `active`, `return_requested`; retained **read-only** on `completed`, `rejected`, `cancelled`. | [05-messaging-notifications.md](./05-messaging-notifications.md) |
| **Borrowing Lifecycle** | `pending` -> `approved` -> `active` -> `return_requested` -> `completed` (+ `rejected`, `cancelled`). Dual pickup confirmation (`pickup_confirmations`), owner return confirmation, RPC-only state transitions, immutable `borrow_request_events`. | [04-borrowing-lifecycle.md](./04-borrowing-lifecycle.md) |
| **Money & Deposits** | No automated deposits, refunds, or payments. Optional user-reported deposit amount stored in **integer paise** (`user_reported_deposit_paise`) for transparency only. | [02-database-schema.md](./02-database-schema.md) |
| **Multi-College Readiness** | Every tenant table carries `college_id` with composite foreign keys and RLS isolation (`current_user_college_id()`). | [02-database-schema.md](./02-database-schema.md), [03-rls-security-matrix.md](./03-rls-security-matrix.md) |

---

## 2. Explicit Architectural Assumptions

1. **Email & Auth Mechanism:** Supabase Auth email/password sign-up with confirmation email paired with `college_email_domains` lookup (or manual admin verification exception) serves V1 campus eligibility.
2. **Single-Quantity Listings:** Each `listings` row represents one physical item unit. Multi-unit inventory under a single listing is excluded from MVP.
3. **Derived Overdue Representation:** Overdue status is computed dynamically (`now() > requested_end_at` when `status IN ('active', 'return_requested')`) rather than adding an `'overdue'` lifecycle enum state, preserving clean `return_requested -> completed` closure.
4. **No Separate `transactions` or `deposit_records` Tables:** Lifecycle state lives strictly in `borrow_requests` + `borrow_request_events`, avoiding split truth or implied payment processing.

---

## 3. Remaining Open Configuration & Post-MVP Decisions

> **Note:** All four `Required before Stage 5` product policy gates are now closed and signed off (moved to Section 1). Remaining items below are either verified-data configuration inputs before pilot launch or safe-to-defer operational tuning.

| Topic | Question / Action Needed | Classification | Recommended Default (Proposal Only) | Impact |
| :--- | :--- | :--- | :--- | :--- |
| **1. Verified Official PCCOE Email Domains & Campus Zones** | Supply the verified official email domain(s) and approved campus meetup hubs for **PCCOE, Pune** (do not invent domains). | **Required before live pilot onboarding** (Data input) | Keep `college_email_domains` empty in Stage 5A `seed.sql` until verified; manual exception review (`pending_review -> verified`) works immediately in the meantime. | Until verified official domains are inserted, automated domain matching cannot promote PCCOE accounts without admin review. |
| **2. Late Cancellation Rules (`approved -> cancelled`)** | Should cancelling an `approved` request within `X` hours of `requested_start_at` record a visible late-cancellation flag, enforce a cooldown, or remain unrestricted in MVP? | **`Needs a product decision`** / **`Safe to defer`** | Allow both parties to cancel `approved` requests freely before pickup confirmation in MVP, logging timestamp + optional reason in `borrow_request_events` without automated penalties. | Can be added inside `cancel_borrow_request` later without schema changes. |
| **3. Unresponsive Owner Return Escalation** | If a borrower submits `request_borrow_return`, how many hours before an unresponsive lender triggers admin escalation? | **`Needs a product decision`** / **`Safe to defer`** | Escalate to `college_admin` via `audit_log` after **48 hours** in `return_requested`. | Configurable constant inside `run_overdue_check`. |
| **4. Overdue Enforcement Policy** | Beyond derived `is_overdue` flags and in-app reminders, should overdue loans automatically block new requests or trigger strikes? | **`Needs a product decision`** / **`Safe to defer`** | Start MVP with mandatory in-app `overdue_reminder` to both parties + admin audit visibility at >48h overdue. | Soft rules can layer onto `create_borrow_request` cleanly later. |
| **5. Notification Delivery Channels** | When should transactional email (Resend/Postmark) or Web Push launch alongside in-app DB + Realtime? | **`Safe to defer`** | In-app PostgreSQL + Supabase Realtime for MVP Stage 5/6; add email digests/alerts in Phase 1.1. | `notification_preferences` already exists cleanly. |
| **6. Image Retention & Orphan Cleanup** | How long should `condition-evidence` photos and orphaned `listing-images` / scrubbed `profile-avatars` objects remain in private Storage before purge? | **`Safe to defer`** | Retain `condition-evidence` for **90 days** after `completed_at` (or 12 months if flagged in `audit_log`); purge orphaned objects and scrubbed avatars asynchronously. | Implemented via Storage cleanup job in Stage 5B/6+. |
