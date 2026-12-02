# BorrowBox — 02. Normalized PostgreSQL Database Schema (MVP)

> **Authoritative Location For:** Final MVP table inventory (**19 tables**), column types, primary/foreign keys, composite tenancy locks, check/exclusion constraints, indexes, cascade behavior, and ER Diagram.  
> **Engine:** PostgreSQL 15+ (Supabase Managed) with `pgcrypto` and `btree_gist`.  
> **Scope Note:** `wanted_posts` and `wanted_responses` are **excluded from Stage 5 MVP migrations** per locked product decision (deferred to Phase 2).

---

## 1. Final MVP Table List (19 Tables)

| # | Table | Scope | Purpose |
| :--- | :--- | :--- | :--- |
| 1 | `colleges` | Root Tenant | Campus identity, IANA timezone, approved pickup zones/hubs, configurable bounds (within `[30m, 168h]` platform limits). |
| 2 | `college_email_domains` | College-Scoped | Maps college institutional domains for sign-up hints (never standalone identity verification). |
| 3 | `profiles` | College-Scoped | Campus-visible student profile synced 1:1 with `auth.users` (**no phone numbers**). |
| 4 | `profile_contacts` | College-Scoped (Private) | Segregated `E.164` phone number, verification state, and sharing consent; strictly RLS-gated (`03-rls-security-matrix.md`). |
| 5 | `terms_acceptance` | College-Scoped | Immutable legal acceptance log (campus guidelines, privacy policy, phone-sharing consent). |
| 6 | `categories` | Platform Lookup | Global fixed study-gear taxonomy (`calculators`, `textbooks`, `lab-gear`, `study-tech`, `engineering`, `sports-rec`). Intentionally platform-wide without `college_id`. |
| 7 | `listings` | College-Scoped | Borrow-only student-owned listings, pickup hubs, availability, and optional user-reported deposit (`integer` paise). |
| 8 | `listing_images` | College-Scoped | Ordered private Storage object references for a listing (`listing-images` bucket). |
| 9 | `borrow_requests` | College-Scoped | **Single authoritative source of truth** for borrow reservations (`tstzrange` `[start, end)`) and lifecycle status. |
| 10 | `borrow_request_events` | College-Scoped | Append-only lifecycle event audit log (`created`, `approved`, `rejected`, `cancelled`, pickup/return milestones, `overdue_flagged`). |
| 11 | `pickup_confirmations` | College-Scoped | Explicit dual-party confirmation rows (`borrower` and `lender`) preventing single-actor dual confirmation. |
| 12 | `condition_reports` | College-Scoped | Handover and return condition observations + private `condition-evidence` Storage key. |
| 13 | `conversations` | College-Scoped | Strict 1:1 request-scoped chat thread (`UNIQUE (borrow_request_id)`), participants FK-locked to `borrow_requests`. |
| 14 | `messages` | College-Scoped | Immutable plain-text messages within a conversation. |
| 15 | `conversation_reads` | College-Scoped | Per-participant read cursor (`last_read_message_id`, `last_read_at`). |
| 16 | `notifications` | College-Scoped | Per-user in-app notifications (`borrow_request_*`, `chat_message_new`, `pickup_confirmed`, `return_requested`, `item_returned`, `overdue_reminder`). |
| 17 | `notification_preferences` | College-Scoped | Per-user alert preferences (`request_updates`, `handover_reminders`, `overdue_alerts`, `chat_messages`). |
| 18 | `saved_items` | College-Scoped | User bookmarks referencing same-college listings. |
| 19 | `audit_log` | Privileged / Internal | Security & admin audit log (`service_role` only; zero direct client access). |

### 1.1 Deliberately Excluded Tables (MVP & Design Decisions)
- **`wanted_posts` & `wanted_responses` (Deferred to Phase 2):** Excluded from Stage 5 MVP migrations per locked product decision (`08-decisions-and-open-questions.md`). Prototype UI remains untouched in `Projects/src/`.
- **`transactions` (Excluded):** A separate `transactions` table would duplicate `borrow_requests.status` and weaken the single GiST exclusion constraint. Lifecycle history is cleanly tracked via `borrow_request_events`.
- **`deposit_records` (Excluded):** BorrowBox v1 processes no payments, escrow, or deposits. Retaining `user_reported_deposit_paise integer DEFAULT 0` on `listings` and snapshotting `reported_deposit_paise integer DEFAULT 0` on `borrow_requests` avoids financial ledger confusion.

---

## 2. MVP Entity-Relationship Diagram

```mermaid
erDiagram
    colleges ||--o{ college_email_domains : owns
    colleges ||--o{ profiles : scopes
    colleges ||--o{ listings : scopes
    colleges ||--o{ borrow_requests : scopes

    profiles ||--|| profile_contacts : "1:1 private phone"
    profiles ||--o{ terms_acceptance : accepts
    profiles ||--|| notification_preferences : configures
    profiles ||--o{ listings : lends
    profiles ||--o{ saved_items : bookmarks
    profiles ||--o{ notifications : receives

    categories ||--o{ listings : classifies

    listings ||--o{ listing_images : has
    listings ||--o{ borrow_requests : reserves
    listings ||--o{ saved_items : bookmarked_in

    borrow_requests ||--o{ borrow_request_events : logs
    borrow_requests ||--o{ pickup_confirmations : confirmed_by
    borrow_requests ||--o{ condition_reports : inspects
    borrow_requests ||--|| conversations : "1:1 chat"

    conversations ||--o{ messages : contains
    conversations ||--o{ conversation_reads : tracked_by
    profiles ||--o{ messages : sends
    profiles ||--o{ conversation_reads : reads
```

---

## 3. Detailed Table Definitions & Constraints

### 3.1 `colleges`
- **Columns:**
  - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
  - `slug text NOT NULL UNIQUE`
  - `name text NOT NULL`
  - `short_name text NOT NULL`
  - `timezone text NOT NULL DEFAULT 'Asia/Kolkata'`
  - `min_borrow_minutes integer NOT NULL DEFAULT 30 CHECK (min_borrow_minutes >= 30 AND min_borrow_minutes <= 10080)`
  - `max_borrow_hours integer NOT NULL DEFAULT 168 CHECK (max_borrow_hours >= 1 AND max_borrow_hours <= 168)`
  - `campus_zones jsonb NOT NULL DEFAULT '[]'::jsonb`
  - `is_active boolean NOT NULL DEFAULT true`
  - `created_at timestamptz NOT NULL DEFAULT now()`

### 3.2 `college_email_domains`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `college_id uuid NOT NULL REFERENCES colleges(id) ON DELETE CASCADE`
- `domain text NOT NULL UNIQUE CHECK (domain = lower(trim(domain)))`
- `is_primary boolean NOT NULL DEFAULT false`
- `created_at timestamptz NOT NULL DEFAULT now()`

### 3.3 `profiles`
- **Columns:**
  - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()` *(equals initial `auth.users.id` while active; remains immutable on anonymization so historical FKs stay intact)*
  - `auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL` *(detached to `NULL` during anonymization before deleting the Supabase Auth row)*
  - `college_id uuid NOT NULL REFERENCES colleges(id) ON DELETE RESTRICT`
  - `full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 80)`
  - `short_name text NOT NULL`
  - `initials text NOT NULL`
  - `college_email text NOT NULL`
  - `department text NOT NULL DEFAULT ''`
  - `year_of_study text NOT NULL DEFAULT ''`
  - `campus_zone text NOT NULL DEFAULT ''`
  - `bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 300)`
  - `avatar_path text` *(private `profile-avatars` Storage key)*
  - `verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'domain_matched', 'pending_review', 'verified', 'suspended'))`
  - `role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'college_admin', 'platform_admin'))`
  - `completed_handovers integer NOT NULL DEFAULT 0 CHECK (completed_handovers >= 0)`
  - `anonymized_at timestamptz`
  - `created_at timestamptz NOT NULL DEFAULT now()`
  - `updated_at timestamptz NOT NULL DEFAULT now()`
- **Keys & Indexes:** `UNIQUE (id, college_id)`; `CREATE INDEX idx_profiles_college ON profiles (college_id, verification_status) WHERE anonymized_at IS NULL;`; `CREATE INDEX idx_profiles_auth_user ON profiles (auth_user_id) WHERE auth_user_id IS NOT NULL;`

### 3.4 `profile_contacts`
- `user_id uuid PRIMARY KEY`
- `college_id uuid NOT NULL`
- `phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$')`
- `phone_verified boolean NOT NULL DEFAULT false` *(always `false` until OTP verification is added)*
- `share_on_approval_consented boolean NOT NULL DEFAULT false`
- `consented_at timestamptz`
- `updated_at timestamptz NOT NULL DEFAULT now()`
- **FK & Check:** `FOREIGN KEY (user_id, college_id) REFERENCES profiles(id, college_id) ON DELETE CASCADE`; `CHECK (NOT share_on_approval_consented OR consented_at IS NOT NULL)`

### 3.5 `terms_acceptance`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id uuid NOT NULL`, `college_id uuid NOT NULL`
- `policy_key text NOT NULL CHECK (policy_key IN ('campus_guidelines', 'privacy_policy', 'phone_sharing_notice'))`
- `policy_version text NOT NULL`
- `accepted_at timestamptz NOT NULL DEFAULT now()`
- **FK & Index:** `FOREIGN KEY (user_id, college_id) REFERENCES profiles(id, college_id) ON DELETE CASCADE`; `UNIQUE (user_id, policy_key, policy_version)`

### 3.6 `categories`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `slug text NOT NULL UNIQUE`
- `label text NOT NULL`
- `display_order integer NOT NULL DEFAULT 0`
- `is_active boolean NOT NULL DEFAULT true`

### 3.7 `listings`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `college_id uuid NOT NULL`, `owner_id uuid NOT NULL`
- `category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT`
- `title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 80)`
- `description text NOT NULL CHECK (char_length(trim(description)) BETWEEN 10 AND 800)`
- `condition text NOT NULL CHECK (condition IN ('Brand New', 'Like New', 'Good Condition', 'Fair'))`
- `condition_note text`
- `availability_status text NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'unavailable', 'archived'))`
- `visibility text NOT NULL DEFAULT 'campus' CHECK (visibility IN ('campus', 'zone_only'))`
- `min_borrow_minutes integer CHECK (min_borrow_minutes IS NULL OR (min_borrow_minutes >= 30 AND min_borrow_minutes <= 10080))`
- `max_borrow_hours integer CHECK (max_borrow_hours IS NULL OR (max_borrow_hours >= 1 AND max_borrow_hours <= 168))`
- `user_reported_deposit_paise integer NOT NULL DEFAULT 0 CHECK (user_reported_deposit_paise BETWEEN 0 AND 2500000)` *(display-only; never held by BorrowBox)*
- `pickup_spot text NOT NULL`, `alt_pickup_spot text`
- `rules text[] NOT NULL DEFAULT '{}'`, `tags text[] NOT NULL DEFAULT '{}'`
- `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
- **Composite FKs & Keys:**
  - `FOREIGN KEY (owner_id, college_id) REFERENCES profiles(id, college_id) ON DELETE CASCADE`
  - `UNIQUE (id, college_id)` and `UNIQUE (id, owner_id, college_id)`
- **Indexes:** `idx_listings_browse (college_id, availability_status, category_id, created_at DESC)`, `idx_listings_owner (owner_id, created_at DESC)`

### 3.8 `listing_images`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `listing_id uuid NOT NULL`, `college_id uuid NOT NULL`
- `storage_path text NOT NULL` *(object key inside private `listing-images` bucket)*
- `display_order integer NOT NULL DEFAULT 0 CHECK (display_order BETWEEN 0 AND 4)`
- `is_cover boolean NOT NULL DEFAULT false`
- `created_at timestamptz NOT NULL DEFAULT now()`
- **FK & Constraints:** `FOREIGN KEY (listing_id, college_id) REFERENCES listings(id, college_id) ON DELETE CASCADE`; `UNIQUE (listing_id, display_order)`; `CREATE UNIQUE INDEX uq_listing_cover_image ON listing_images (listing_id) WHERE is_cover = true;`

### 3.9 `borrow_requests`
- **Columns:**
  - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
  - `college_id uuid NOT NULL`, `listing_id uuid NOT NULL`, `borrower_id uuid NOT NULL`, `lender_id uuid NOT NULL`
  - `requested_start_at timestamptz NOT NULL`
  - `requested_end_at timestamptz NOT NULL`
  - `booking_period tstzrange GENERATED ALWAYS AS (tstzrange(requested_start_at, requested_end_at, '[)')) STORED`
  - `pickup_spot text NOT NULL`
  - `purpose_message text NOT NULL DEFAULT '' CHECK (char_length(purpose_message) <= 500)`
  - `reported_deposit_paise integer NOT NULL DEFAULT 0 CHECK (reported_deposit_paise >= 0)`
  - `phone_sharing_consented boolean NOT NULL DEFAULT false`
  - `status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'active', 'return_requested', 'completed', 'rejected', 'cancelled'))`
  - `approved_at timestamptz`
  - `pickup_completed_at timestamptz`
  - `return_requested_at timestamptz`
  - `completed_at timestamptz`
  - `overdue_notified_at timestamptz`
  - `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
- **Foreign Keys & Composite Locks:**
  - `FOREIGN KEY (listing_id, lender_id, college_id) REFERENCES listings(id, owner_id, college_id) ON DELETE RESTRICT`
  - `FOREIGN KEY (borrower_id, college_id) REFERENCES profiles(id, college_id) ON DELETE RESTRICT`
  - `UNIQUE (id, college_id)` *(for child event/confirmation/report FKs)*
  - `UNIQUE (id, college_id, borrower_id, lender_id)` *(for 1:1 `conversations` FK)*
- **Invariants & GiST Exclusion:**
  - `CHECK (borrower_id <> lender_id)`
  - `CHECK (requested_end_at > requested_start_at)`
  - `CHECK (requested_end_at >= (requested_start_at + interval '30 minutes') AND requested_end_at <= (requested_start_at + interval '168 hours'))`
  - `CHECK (phone_sharing_consented = true)`
  - `CHECK (status <> 'completed' OR completed_at IS NOT NULL)` *(guarantees 48-hour post-completion phone grace calculation never sees a NULL timestamp)*
  - ```sql
    CREATE EXTENSION IF NOT EXISTS btree_gist;

    ALTER TABLE public.borrow_requests
      ADD CONSTRAINT excl_borrow_no_overlap
      EXCLUDE USING gist (
        listing_id WITH =,
        booking_period WITH &&
      )
      WHERE (status IN ('approved', 'active', 'return_requested'));
    ```
- **Indexes:**
  - `idx_borrow_borrower (borrower_id, status, created_at DESC)`
  - `idx_borrow_lender (lender_id, status, created_at DESC)`
  - `idx_borrow_overdue (status, requested_end_at) WHERE status IN ('active', 'return_requested')`
  - `idx_borrow_completed_grace (completed_at) WHERE status = 'completed'`

### 3.10 `borrow_request_events`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `borrow_request_id uuid NOT NULL`, `college_id uuid NOT NULL`
- `actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL` *(NULL for system cron events)*
- `event_type text NOT NULL CHECK (event_type IN ('created', 'approved', 'rejected', 'cancelled', 'pickup_confirmed_borrower', 'pickup_confirmed_lender', 'activated', 'return_requested', 'return_confirmed_lender', 'overdue_flagged', 'no_show_expired'))`
- `from_status text`, `to_status text NOT NULL`
- `metadata jsonb NOT NULL DEFAULT '{}'::jsonb`
- `created_at timestamptz NOT NULL DEFAULT now()`
- **FK & Index:** `FOREIGN KEY (borrow_request_id, college_id) REFERENCES borrow_requests(id, college_id) ON DELETE CASCADE`; `idx_breq_events_req (borrow_request_id, created_at ASC)`

### 3.11 `pickup_confirmations`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `borrow_request_id uuid NOT NULL`, `college_id uuid NOT NULL`
- `confirmer_role text NOT NULL CHECK (confirmer_role IN ('borrower', 'lender'))`
- `confirmed_by_id uuid NOT NULL`
- `confirmed_at timestamptz NOT NULL DEFAULT now()`
- **Constraints & FKs:**
  - `UNIQUE (borrow_request_id, confirmer_role)` *(structurally prevents single actor confirming both sides)*
  - `FOREIGN KEY (borrow_request_id, college_id) REFERENCES borrow_requests(id, college_id) ON DELETE CASCADE`
  - `FOREIGN KEY (confirmed_by_id, college_id) REFERENCES profiles(id, college_id) ON DELETE RESTRICT`

### 3.12 `condition_reports`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `borrow_request_id uuid NOT NULL`, `college_id uuid NOT NULL`, `reported_by_id uuid NOT NULL`
- `stage text NOT NULL CHECK (stage IN ('handover', 'return'))`
- `observed_condition text NOT NULL CHECK (observed_condition IN ('Brand New', 'Like New', 'Good Condition', 'Fair'))`
- `notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500)`
- `evidence_image_path text` *(private `condition-evidence` bucket)*
- `created_at timestamptz NOT NULL DEFAULT now()`
- **FK & Unique:** `FOREIGN KEY (borrow_request_id, college_id) REFERENCES borrow_requests(id, college_id) ON DELETE CASCADE`; `FOREIGN KEY (reported_by_id, college_id) REFERENCES profiles(id, college_id) ON DELETE RESTRICT`; `UNIQUE (borrow_request_id, stage, reported_by_id)`

### 3.13 `conversations`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `borrow_request_id uuid NOT NULL UNIQUE`, `college_id uuid NOT NULL`, `borrower_id uuid NOT NULL`, `lender_id uuid NOT NULL`
- `last_message_at timestamptz`, `last_message_preview text`
- `created_at timestamptz NOT NULL DEFAULT now()`
- **FK & Composite Keys:**
  - `FOREIGN KEY (borrow_request_id, college_id, borrower_id, lender_id) REFERENCES borrow_requests(id, college_id, borrower_id, lender_id) ON DELETE CASCADE`
  - `UNIQUE (id, college_id)`
- **Indexes:** `idx_conv_borrower (borrower_id, last_message_at DESC)`, `idx_conv_lender (lender_id, last_message_at DESC)`

### 3.14 `messages`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `conversation_id uuid NOT NULL`, `college_id uuid NOT NULL`, `sender_id uuid NOT NULL`
- `body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 1000)`
- `created_at timestamptz NOT NULL DEFAULT now()`
- **FK & Index:** `FOREIGN KEY (conversation_id, college_id) REFERENCES conversations(id, college_id) ON DELETE CASCADE`; `FOREIGN KEY (sender_id, college_id) REFERENCES profiles(id, college_id) ON DELETE RESTRICT`; `idx_messages_conv_time (conversation_id, created_at ASC, id ASC)`

### 3.15 `conversation_reads`
- `conversation_id uuid NOT NULL`, `user_id uuid NOT NULL`, `college_id uuid NOT NULL`
- `last_read_message_id uuid REFERENCES messages(id) ON DELETE SET NULL`
- `last_read_at timestamptz NOT NULL DEFAULT now()`
- **PK & FKs:** `PRIMARY KEY (conversation_id, user_id)`; `FOREIGN KEY (conversation_id, college_id) REFERENCES conversations(id, college_id) ON DELETE CASCADE`; `FOREIGN KEY (user_id, college_id) REFERENCES profiles(id, college_id) ON DELETE CASCADE`

### 3.16 `notifications`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `college_id uuid NOT NULL`, `recipient_id uuid NOT NULL`
- `type text NOT NULL CHECK (type IN ('borrow_request_new', 'borrow_request_approved', 'borrow_request_rejected', 'borrow_request_cancelled', 'chat_message_new', 'pickup_confirmed', 'return_requested', 'item_returned', 'overdue_reminder'))`
- `title text NOT NULL`, `body text NOT NULL`, `href text NOT NULL`
- `borrow_request_id uuid`
- `is_read boolean NOT NULL DEFAULT false`, `read_at timestamptz`, `created_at timestamptz NOT NULL DEFAULT now()`
- **FKs & Index:** `FOREIGN KEY (recipient_id, college_id) REFERENCES profiles(id, college_id) ON DELETE CASCADE`; `FOREIGN KEY (borrow_request_id, college_id) REFERENCES borrow_requests(id, college_id) ON DELETE CASCADE`; `idx_notif_user_unread (recipient_id, is_read, created_at DESC)`

### 3.17 `notification_preferences`
- `user_id uuid PRIMARY KEY`, `college_id uuid NOT NULL`
- `request_updates boolean NOT NULL DEFAULT true`, `handover_reminders boolean NOT NULL DEFAULT true`, `overdue_alerts boolean NOT NULL DEFAULT true`, `chat_messages boolean NOT NULL DEFAULT true`
- `updated_at timestamptz NOT NULL DEFAULT now()`
- **FK:** `FOREIGN KEY (user_id, college_id) REFERENCES profiles(id, college_id) ON DELETE CASCADE`

### 3.18 `saved_items`
- `user_id uuid NOT NULL`, `listing_id uuid NOT NULL`, `college_id uuid NOT NULL`, `created_at timestamptz NOT NULL DEFAULT now()`
- **PK & FKs:** `PRIMARY KEY (user_id, listing_id)`; `FOREIGN KEY (user_id, college_id) REFERENCES profiles(id, college_id) ON DELETE CASCADE`; `FOREIGN KEY (listing_id, college_id) REFERENCES listings(id, college_id) ON DELETE CASCADE`

### 3.19 `audit_log`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `college_id uuid REFERENCES colleges(id) ON DELETE SET NULL`, `actor_id uuid`
- `action text NOT NULL`, `target_table text NOT NULL`, `target_id uuid`, `details jsonb NOT NULL DEFAULT '{}'::jsonb`, `created_at timestamptz NOT NULL DEFAULT now()`
- **Indexes:** `idx_audit_time (created_at DESC)`, `idx_audit_target (target_table, target_id)`

---

## 4. Cascade, Deletion & FK-Safe Anonymization Policy

- `borrow_requests` enforces `ON DELETE RESTRICT` on `listing_id`, `lender_id`, and `borrower_id` (`pickup_confirmations.confirmed_by_id`, `condition_reports.reported_by_id`, and `messages.sender_id` also enforce `ON DELETE RESTRICT`) so custody/dispute records cannot be wiped by deleting a listing or user.
- Deleting a listing with zero `borrow_requests` is permitted cleanly (`listing_images`, `saved_items` cascade); listings with request history transition to `availability_status = 'archived'` via `archive_or_delete_listing` instead of hard deletion.
- Child transactional tables (`borrow_request_events`, `pickup_confirmations`, `condition_reports`, `conversations`, `messages`, `conversation_reads`, `notifications`) carry composite `(borrow_request_id, college_id)` FKs so tenant integrity holds even across cascades.

### 4.1 FK-Safe Account Anonymization Workflow (Resolves `auth.users` FK Conflict)

**Why Direct Auth Deletion Fails Otherwise:** If `profiles.id` directly referenced `auth.users(id)` with `ON DELETE CASCADE`, calling `auth.admin.deleteUser(uid)` would attempt to delete the `profiles` row and fail with `SQLSTATE 23503` whenever historical `borrow_requests`, `messages`, `pickup_confirmations`, or `condition_reports` (`ON DELETE RESTRICT`) exist.

**Adopted Three-Step FK-Safe Workflow:**
1. **Schema Decoupling (`profiles.auth_user_id`):** `profiles.id` is an immutable internal UUID (initialized to `auth.users.id` at signup) with no `ON DELETE CASCADE` to `auth.users`. Instead, `profiles.auth_user_id` holds `REFERENCES auth.users(id) ON DELETE SET NULL`, and `chk_profiles_anonymized_state` guarantees an anonymized row (`anonymized_at IS NOT NULL`) can never be re-attached (`auth_user_id IS NULL AND verification_status = 'suspended' AND avatar_path IS NULL`).
2. **Pre-Checks & Scrubbing Inside `anonymize_user_account` RPC:**
   - **Deterministic locking & blocking:** Locks `profiles` (`FOR UPDATE`), `profile_contacts`, owned `listings`, and all related `borrow_requests` (`ORDER BY id FOR UPDATE`) **before** re-checking blocking statuses. Rejects anonymization if any `borrow_requests` exist in `('approved', 'active', 'return_requested')`.
   - **Settle open queue & listings:** Cancels remaining `'pending'` requests (`cancelled` event + peer notification without name) and archives all user-owned listings (`availability_status = 'archived'`).
   - **Scrub personal data & peer notifications:** Hard-deletes `profile_contacts` (immediately scrubbing `phone_e164`), deletes user-owned `saved_items`, `notifications`, and `notification_preferences`, scrubs peer `notifications` (`borrow_request_new` / `chat_message_new`) that cached the user's `short_name`, redacts `audit_log.details` on `manual_verification_requested`, captures any `avatar_path` into `audit_log` for Stage 5B/6 Storage purge, and updates `profiles` (`full_name = 'Former Student'`, `short_name = 'Former Student'`, `initials = 'FS'`, `college_email = 'anonymized+' || id::text || '@redacted.invalid'`, blank profile text, `avatar_path = NULL`, `verification_status = 'suspended'`, `anonymized_at = now()`, `auth_user_id = NULL`).
3. **Mandatory Server-Side Sequencing & Reconciliation:**
   - **Required server order (`service_role` only):** `anonymize_user_account` is revoked from `PUBLIC`, `anon`, and `authenticated` and granted exclusively to `service_role` so clients can never scrub a profile without deleting Auth credentials. The trusted Next.js Server Action / Route Handler must: (a) verify caller self/admin session, (b) record an admin/requester `audit_log` entry via `service_role` if initiated by a `college_admin` (because `anonymize_user_account` itself runs under `service_role` where `auth.uid()` is `NULL`, storing `actor_id = NULL` on the `account_anonymized` row to avoid retaining the scrubbed user's identity or failing when called without a user JWT), (c) call `anonymize_user_account` via `service_role`, (d) verify success and read `detached_auth_user_id`, and (e) only then call `supabase.auth.admin.deleteUser(detached_auth_user_id)` via Admin API (never delete `auth.users` from SQL). Direct `auth.admin.deleteUser` calls bypassing `anonymize_user_account` are forbidden because `ON DELETE SET NULL` would leave un-scrubbed profile PII behind.
   - **Reconciliation check:** Periodic admin / `service_role` reconciliation (`public.list_orphaned_unscrubbed_profiles()`, equivalent to `SELECT id, college_id, verification_status, created_at FROM public.profiles WHERE auth_user_id IS NULL AND anonymized_at IS NULL;`) detects any orphaned profile detached out-of-order.

**Retained Records & Free-Text Handling Implications:**
- **Preserved structural history:** `borrow_requests`, `borrow_request_events`, `pickup_confirmations`, `condition_reports`, `conversations`, `messages`, `terms_acceptance`, and `audit_log` stay intact under `"Former Student"` (`profiles.id`).
- **Retained free-text columns:** `messages.body`, `conversations.last_message_preview`, `borrow_requests.purpose_message`, `condition_reports.notes`, and archived `listings.title`/`description` remain preserved for handover/damage dispute resolution rather than being indiscriminately wiped. Any PII voluntarily typed by a student inside those free-text fields (e.g., an inline phone number in chat) is handled post-hoc via targeted `service_role` administrative redaction logged to `audit_log`.
- If the same student later re-registers with their campus email, Supabase creates a brand-new `auth.users.id` and `profiles.id` with zero access to the anonymized profile's history or chats.
- Active Storage `avatar_path` deletion executes via the Stage 5B/6 Storage server handler using the logged `avatar_path_to_purge`.
