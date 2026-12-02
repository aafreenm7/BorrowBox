# BorrowBox — 09. Stage 4 Finalization & Stage 5 Readiness Review

> **Review Type:** Adversarial Architecture, Security & Cross-Document Consistency Audit  
> **Scope Audited:** `Projects/docs/architecture/01-system-architecture.md` through `08-decisions-and-open-questions.md` cross-checked against `Projects/src/` prototype contracts  
> **Execution Status:** **Documentation & Design Review Only.** No Supabase project, live PostgreSQL instance, SQL migrations, or backend tests have been executed yet. All SQL/RLS blueprints remain unexecuted specifications requiring live Stage 5 proof.

---

## 1. Verification of the 6 Locked Product Decisions

| # | Locked Decision | Authoritative Spec Verification | Consistency Across `01`–`08` |
| :---: | :--- | :--- | :--- |
| **1** | **Phone visibility for 48 hours after completion** | `03-rls-security-matrix.md` §3.1 enforces `br.status IN ('approved', 'active', 'return_requested') OR (br.status = 'completed' AND br.completed_at IS NOT NULL AND now() <= (br.completed_at + interval '48 hours'))` in PostgreSQL RLS. `02-database-schema.md` §3.9 enforces `CHECK (status <> 'completed' OR completed_at IS NOT NULL)` and adds partial index `idx_borrow_completed_grace`. | **Consistent.** `01`, `02`, `03`, `04`, `07`, `08` all align; zero references remain to closing phone immediately upon `completed`. |
| **2** | **Minimum borrowing duration = 30 minutes** | `02-database-schema.md` §3.1, §3.7, §3.9 set `colleges.min_borrow_minutes` default `30` (`>= 30`), `listings.min_borrow_minutes >= 30`, and `borrow_requests` `CHECK (requested_end_at >= (requested_start_at + interval '30 minutes') ...)`. `04-borrowing-lifecycle.md` §3 validates `30m` valid / `29m` rejected. | **Consistent.** `01`, `02`, `04`, `06`, `07`, `08` all specify `30 minutes`. |
| **3** | **Maximum borrowing duration = 7 days / 168 hours** | `02-database-schema.md` §3.1, §3.7, §3.9 cap `max_borrow_hours <= 168` (`DEFAULT 168`) and `borrow_requests` `CHECK (... requested_end_at <= (requested_start_at + interval '168 hours'))`. `04-borrowing-lifecycle.md` §3 specifies `168 hours` valid / `168h 1m` rejected. | **Consistent.** Earlier `720h` / `30 days` references completely removed from `02`, `04`, and `08`. |
| **4** | **Turnaround buffer = None (0 minutes)** | `04-borrowing-lifecycle.md` §3 & §4 specify half-open `tstzrange(requested_start_at, requested_end_at, '[)')` with `0` buffer, permitting immediate back-to-back bookings (`10:00–13:00` and `13:00–16:00`). | **Consistent.** Reflected in `01`, `02`, `04`, `07`, `08`. |
| **5** | **Wanted Board deferred from MVP** | `01-system-architecture.md` §1 & §3, `02-database-schema.md` §1.1, `03-rls-security-matrix.md` §2, `05-messaging-notifications.md` §3.1, `07-implementation-roadmap.md`, and `08-decisions-and-open-questions.md` §1 all exclude `wanted_posts`, `wanted_responses`, `wanted_response_*`, and `wanted_alerts` from MVP migrations while leaving `Projects/src/` `/wanted` files untouched. | **Consistent.** Table count narrowed cleanly from 21 to **19 MVP tables**. |
| **6** | **Listing images strictly private (signed URLs only)** | `06-storage-security.md` §1 locks all 3 buckets (`listing-images`, `profile-avatars`, `condition-evidence`) to `public = false` using short-lived (`60–300s` TTL) server-authorized `createSignedUrl` responses + `storage.objects` RLS. | **Consistent.** Removed earlier optional public CDN language from `06`, `01`, `07`, `08`. |

---

## 2. Final MVP Scope Summary

- **In Scope for Stage 5 MVP:** Campus-scoped Borrow & Lend marketplace using Supabase Auth, PostgreSQL (19 tables), strict PostgreSQL RLS, `SECURITY DEFINER` RPCs for all borrow lifecycle transitions and 1:1 request-scoped chat, private Storage with server-authorized signed URLs, in-app notifications + optional Supabase Realtime push hints, and Next.js Server Actions / `middleware.ts`.
- **Explicitly Excluded / Deferred:** Buy/Sell commerce, payment gateways, wallets/escrow, multi-quantity item inventory, public image buckets, SMS OTP verification (tracked as open gate below), transactional email/push delivery, and the Wanted Board (`wanted_posts`, `wanted_responses`, `wanted_alerts`). Existing prototype routes/files in `Projects/src/` (including `/wanted`) remain untouched during Stage 4.

---

## 3. Final MVP Table Inventory (19 Tables)

Verified in [02-database-schema.md](./02-database-schema.md) Section 1 and matched 1:1 in [03-rls-security-matrix.md](./03-rls-security-matrix.md) Section 2 and [07-implementation-roadmap.md](./07-implementation-roadmap.md) Section 1:

1. `colleges`
2. `college_email_domains`
3. `profiles`
4. `profile_contacts`
5. `terms_acceptance`
6. `categories` *(global study-gear lookup without `college_id`, intentionally non-tenant)*
7. `listings`
8. `listing_images`
9. `borrow_requests`
10. `borrow_request_events`
11. `pickup_confirmations`
12. `condition_reports`
13. `conversations`
14. `messages`
15. `conversation_reads`
16. `notifications`
17. `notification_preferences`
18. `saved_items`
19. `audit_log`

*Confirmed Excluded:* `wanted_posts` & `wanted_responses` (deferred post-MVP), `transactions` (merged into `borrow_requests` + `borrow_request_events`), `deposit_records` (no payments; user-reported deposit integer paise stored on `listings` / `borrow_requests`).

---

## 4. Cross-Document Consistency Review (Conflicts Found & Resolved)

| Discrepancy Identified in Initial Stage 4 Drafts | Affected Documents | Resolution Applied |
| :--- | :--- | :--- |
| **Phone visibility closed immediately upon `completed`** instead of staying open 48 hours after completion | `03` §2 & §3.1, `04` §2, `08` §3 | Updated `03` (`profile_contacts` RLS + legend), `04` (`confirm_borrow_return`), added `completed_at IS NOT NULL` invariant + `idx_borrow_completed_grace` in `02`, and promoted to locked rule in `08` §1. |
| **Duration defaults set to `60m` min and `720h` (30 days) max** instead of locked `30m` min and `168h` (7 days) max | `02` §3.1/§3.7/§3.9, `04` §3, `08` §3 | Updated `colleges`, `listings`, and `borrow_requests` `CHECK` constraints in `02`, rewrote `04` §3 examples/boundaries, and updated `08` §1 & `07` tests. |
| **Wanted Board tables & alerts included inside active 21-table MVP plan** | `01`, `02`, `03`, `05`, `07`, `08` | Removed `wanted_posts` and `wanted_responses` to `02` §1.1 Excluded section, stripped from `03` RLS Matrix, stripped `wanted_response_*`/`wanted_alerts` from `05` & `02` `notifications` check constraint, updated `07` migration list to 19 tables, and documented deferral in `01` & `08`. |
| **`listing-images` permitted optional public CDN URLs** | `06` §1, `01`, `07`, `08` | Locked `listing-images`, `profile-avatars`, and `condition-evidence` strictly to `public = false` with `60–300s` signed URLs and explicit server/RLS checks across `01`, `06`, `07`, and `08`. |
| **Turnaround buffer listed as an unresolved open question** | `08` §3 | Resolved and moved to `08` §1 (`None` / `0 minutes`) aligned with `04` §3–4 `[start, end)` adjacent example (`10:00–13:00` + `13:00–16:00`). |
| **Duplicate/stale section reference (`04-borrowing-lifecycle.md §3.3` for Overdue)** | `01` §3 | Fixed cross-reference to `04-borrowing-lifecycle.md` §5 and added Authoritative Rule Ownership table (`01` §2) so each rule has one primary specification. |

---

## 5. Database Integrity Review (`02-database-schema.md`)

- **Composite Tenant Foreign Keys:** `profiles(id, college_id)`, `listings(id, owner_id, college_id)`, and `borrow_requests(id, college_id, borrower_id, lender_id)` lock child tables (`profile_contacts`, `terms_acceptance`, `listing_images`, `borrow_request_events`, `pickup_confirmations`, `condition_reports`, `conversations`, `messages`, `conversation_reads`, `notifications`, `saved_items`) to the exact same `college_id`, preventing cross-college orphan or injection links even under `SECURITY DEFINER` bugs.
- **Temporal & State Invariants:** `borrow_requests` enforces `booking_period` generated `tstzrange(requested_start_at, requested_end_at, '[)')`, bounds `[30 minutes, 168 hours]`, `borrower_id <> lender_id`, `phone_sharing_consented = true`, `status <> 'completed' OR completed_at IS NOT NULL`, and GiST exclusion `excl_borrow_no_overlap` filtered to `WHERE (status IN ('approved', 'active', 'return_requested'))`.
- **Single-Actor Handover Guard:** `pickup_confirmations` enforces `UNIQUE (borrow_request_id, confirmer_role)`, structurally blocking either borrower or lender from writing both confirmation sides.
- **Deletion Safeguard Gap (Track Before Stage 5):** `borrow_requests` uses `ON DELETE RESTRICT` on `listing_id`, `lender_id`, and `borrower_id` (`02` §3.9 & §4), whereas `profiles.id` uses `ON DELETE CASCADE` referencing `auth.users(id)` (`02` §3.3). Consequently, deleting a user directly from `auth.users` while they have any `borrow_requests`, `messages`, `pickup_confirmations`, or `condition_reports` (`ON DELETE RESTRICT`) will fail with a foreign-key constraint violation unless Stage 5 implements an explicit account-deletion / anonymization workflow (classified `Required before Stage 5` in `08` §3 item 3).

---

## 6. RLS & Privacy Review (`03-rls-security-matrix.md`, `05-messaging-notifications.md`)

- **Phone Isolation (`profile_contacts`):** Phones are absent from `profiles` and gated exclusively by RLS on `profile_contacts` (`03` §3.1). `anon` receives zero access; `pending`, `rejected`, and `cancelled` grant zero peer phone visibility; `approved`, `active`, `return_requested`, and `completed` within `completed_at + interval '48 hours'` grant `SELECT` only to the matching `borrower_id` / `lender_id` in the same `college_id` when `is_active_student()` is true.
- **Privilege Escalation Prevention (`profiles`):** Column-level `REVOKE UPDATE ON public.profiles FROM authenticated; GRANT UPDATE (full_name, short_name, initials, department, year_of_study, campus_zone, bio, avatar_path) ON public.profiles TO authenticated;` (`03` §3.2) blocks direct PostgREST `PATCH` attempts to alter `role`, `verification_status`, `college_id`, or `completed_handovers`.
- **Active-Student Enforcement & Visibility Narrowing:** `current_user_college_id()` and `is_active_student()` exclude `verification_status = 'suspended'`, and `listings` `SELECT` (`03` §3.3) limits peers to `availability_status = 'available'` or their own/participated requests.
- **Conversation & Read-Cursor Privacy:** `conversations` and `messages` allow `SELECT` strictly to `borrower_id` / `lender_id`; `conversation_reads` direct `SELECT` is strictly `user_id = auth.uid()`, while `get_conversation_thread` (`05` §2.3) derives `is_read_by_peer` solely for `sender_id = auth.uid()` messages without leaking raw cursor rows.

---

## 7. RPC & Lifecycle Security Review (`03`, `04`, `05`)

- **Hardened Pattern Applied to Audited Blueprints:** `current_user_college_id()`, `is_active_student()`, `is_college_admin()`, `approve_borrow_request`, `confirm_borrow_pickup` (`03` §1 & §3.4), `send_borrow_message`, and `get_conversation_thread` (`05` §2.3) pin `SET search_path = public, pg_temp`, derive `auth.uid()` + `college_id` server-side, apply `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon`, and restrict `run_overdue_check()` exclusively to `service_role`.
- **Remaining Stage 5 SQL Authoring Scope:** Concrete PL/pgSQL function bodies are drafted in `03` and `05` for 2 lifecycle RPCs (`approve_borrow_request`, `confirm_borrow_pickup`), 2 chat RPCs (`send_borrow_message`, `get_conversation_thread`), and 3 RLS helpers. Full SQL definitions for `create_borrow_request`, `reject_borrow_request`, `cancel_borrow_request`, `request_borrow_return`, `confirm_borrow_return`, `mark_conversation_read`, `upsert_profile_contact`, `archive_or_delete_listing`, and `run_overdue_check` still need to be authored cleanly in Stage 5 migrations following the exact same `SECURITY DEFINER` + `FOR UPDATE` + `REVOKE ALL FROM PUBLIC, anon` standard.
- **Unvalidated Argument Check in Drafted `confirm_borrow_pickup` (`03` §3.4 line 346):** `p_evidence_path` is passed straight into `condition_reports.evidence_image_path` without an in-RPC prefix assertion confirming `p_evidence_path` starts with `v_college::text || '/' || v_req.id::text || '/' || v_actor::text || '/'`. Adding that path-prefix check during Stage 5 SQL authoring prevents a malicious caller from storing another request's Storage key reference inside `condition_reports`.
- **Concurrency Safety:** `approve_borrow_request` locks the `listings` row `FOR UPDATE` before setting `status = 'approved'`, relying on `excl_borrow_no_overlap` (`SQLSTATE 23P01`) to reject concurrent overlapping approvals cleanly while permitting adjacent `[start, end)` bookings (`04` §4.2).

---

## 8. Storage & Signed URL Security Review (`06-storage-security.md`)

- **Strict Private Buckets:** All 3 MVP buckets (`listing-images`, `profile-avatars`, `condition-evidence`) are configured with `public = false`.
- **Signed URL Authorization & Anti-Scraping:** Next.js Server Actions / Route Handlers verify active same-college session + resource authorization (`availability_status = 'available'`, owner, or `borrow_requests` participant) before issuing `60–300s` TTL `createSignedUrl` links with `Cache-Control: private, no-store` and per-user mint rate limits.
- **Upload Safety:** `createSignedUploadUrl` enforces MIME allowlist (`image/jpeg`, `image/png`, `image/webp` — strictly blocking `image/svg+xml`), file sizes (`5 MB` listings/evidence, `2 MB` avatars), client EXIF stripping, magic-byte validation on confirm, and folder-prefix `storage.objects` RLS policies (`06` §1.1).

---

## 9. Remaining Unresolved Decisions (From `08-decisions-and-open-questions.md` §3)

| Topic | Classification | Blocking Impact |
| :--- | :--- | :--- |
| **Account verification requirements (`domain_matched` vs manual `'verified'`)** | **`Required before Stage 5`** / **`Needs a product decision`** | Defines `INSERT`/request eligibility in Stage 5 RLS and signup flow. |
| **Phone verification requirements (defer SMS OTP / `phone_verified = false`)** | **`Required before Stage 5`** / **`Needs a product decision`** | Confirms whether paid SMS OTP is excluded from Stage 5 launch scope. |
| **Account deletion & history retention (`ON DELETE RESTRICT` handling)** | **`Required before Stage 5`** / **`Needs a product decision`** | Defines Stage 5 FK / anonymization RPC behavior when deleting an account with borrow history. |
| **Pilot college seed defaults (`colleges`, `college_email_domains`)** | **`Required before Stage 5`** | Supplies exact Stage 5 `seed.sql` campuses & domains. |
| **Late cancellation rules (`approved -> cancelled` cutoff / strikes)** | **`Needs a product decision`** | Can start unrestricted (`borrow_request_events` audit) or add cutoff in `cancel_borrow_request`. |
| **Overdue handling policy beyond reminders** | **`Needs a product decision`** / **`Safe to defer`** | Automated borrowing blocks can layer onto `create_borrow_request` post-MVP. |
| **Unresponsive owner return escalation window (e.g., 48h `return_requested`)** | **`Needs a product decision`** / **`Safe to defer`** | Parameter inside `run_overdue_check` + admin escalation flow. |
| **Notification delivery channels (Email / Web Push)** | **`Safe to defer`** | Phase 1.1 enhancement; in-app DB + Realtime meets MVP. |
| **Image retention & orphan Storage cleanup schedule** | **`Safe to defer`** | Async lifecycle job post-launch; does not block Stage 5 schema/buckets. |

---

## 10. Stage 5 Readiness Checklist

- [ ] **Product Sign-Off (`Required before Stage 5`):** Lock decisions on (1) `domain_matched` account verification gate, (2) SMS OTP deferral (`phone_verified = false`), (3) account deletion anonymization vs restriction rules, and (4) pilot `colleges` + domains seed list.
- [ ] **Schema & Migrations (`02`):** Author SQL migrations for all 19 MVP tables + `excl_borrow_no_overlap` + `[30m, 168h]` checks + `idx_borrow_completed_grace`, and pass `supabase db reset`.
- [ ] **Complete RPC Suite (`03`, `04`, `05`):** Author and harden all remaining lifecycle/chat/contact/cron RPCs (`create_borrow_request`, `reject_borrow_request`, `cancel_borrow_request`, `request_borrow_return`, `confirm_borrow_return`, `mark_conversation_read`, `upsert_profile_contact`, `run_overdue_check`), plus add `p_evidence_path` prefix validation in `confirm_borrow_pickup`.
- [ ] **Live pgTAP / SQL Security Suite:** Prove `anon` gets 0 rows, `profiles` column-level `REVOKE UPDATE` blocks `role`/`verification_status`/`college_id` mutation, `suspended` accounts are blocked, `profile_contacts` returns peer phone at `approved` and `completed_at + 47h59m` and returns 0 rows at `completed_at + 48h01m`, concurrent `approve_borrow_request` raises `23P01` on overlap while allowing adjacent `[start, end)`, and terminal chat writes fail.
- [ ] **Private Storage Verification (`06`):** Provision 3 `public = false` buckets, verify `401/403` on unauthenticated direct URLs, verify cross-college & non-participant rejection on `createSignedUrl`.
- [ ] **Frontend Contract Upgrade (`01` §3, `07` §1):** Swap `localStorage` adapter cleanly to `MarketplaceRepository`, migrate to `@supabase/ssr` `middleware.ts`, add UTC date-time slot UI (`[30m, 168h]`), phone + consent onboarding, signed URL upload/display in `ImagePickerField`, and 1:1 chat UI.

---

## 11. Severity-Ranked Findings

### Critical Findings

1. **[Critical — Open Stage 5 Execution Gate] Complete Stage 5 SQL RPC Suite & Live Database/RLS Execution Remain Unverified**
   - **Where:** `03-rls-security-matrix.md` §3.4; `05-messaging-notifications.md` §2.3; `07-implementation-roadmap.md` §1
   - **Evidence:** Only 2 lifecycle RPCs (`approve_borrow_request`, `confirm_borrow_pickup`), 2 chat RPCs (`send_borrow_message`, `get_conversation_thread`), and 3 helpers have complete concrete SQL definitions; `create_borrow_request`, `reject_borrow_request`, `cancel_borrow_request`, `request_borrow_return`, `confirm_borrow_return`, `mark_conversation_read`, `upsert_profile_contact`, and `run_overdue_check` still exist as behavioral contracts (`04` §2) rather than tested SQL. Because Stage 4 is documentation-only, `supabase db reset`, `excl_borrow_no_overlap` (`23P01`), 48h RLS expiry, and `anon` isolation have **not yet executed against PostgreSQL**.
   - **Impact:** Cannot verify SQL syntax, RLS planner interaction, or RPC privilege boundaries until authored and executed in Stage 5.

2. **[Critical — Resolved in Spec, Pending Live Proof] `profiles` Table Row-Level Update Allowed Privilege & College Escalation**
   - **Where:** `03-rls-security-matrix.md` §3.2 (previously missing column-level restrictions)
   - **Resolution in Docs:** Added `REVOKE UPDATE ON public.profiles FROM authenticated;` paired with explicit column-level `GRANT UPDATE (full_name, short_name, initials, department, year_of_study, campus_zone, bio, avatar_path)` and `verification_status <> 'suspended'` guard.
   - **Remaining Gate:** Must be proven via negative PostgREST `PATCH` test in Stage 5 before enabling client sessions.

### High Findings

3. **[High — Open Stage 5 Pre-Requisite] Account Deletion (`auth.users`) Conflicts with `borrow_requests` `ON DELETE RESTRICT` Without Defined Anonymization Flow**
   - **Where:** `02-database-schema.md` §3.3 (`profiles.id REFERENCES auth.users(id) ON DELETE CASCADE`) vs §3.9 & §4 (`borrow_requests` `ON DELETE RESTRICT` on `borrower_id`/`lender_id`/`listing_id`); `08-decisions-and-open-questions.md` §3 item 3
   - **Evidence:** Deleting a user row in `auth.users` cascades to `profiles`, which is blocked by PostgreSQL FK integrity whenever the student has historical `borrow_requests`, `messages`, `pickup_confirmations`, or `condition_reports`.
   - **Impact:** Account erasure / deletion flows will throw `23503` FK errors unless Product approves the deletion/anonymization policy (`Required before Stage 5`) and Stage 5 implements an explicit scrub-and-anonymize RPC.

4. **[High — Open Stage 5 SQL Hardening] `confirm_borrow_pickup` Does Not Yet Validate `p_evidence_path` Bucket Prefix Inside PostgreSQL**
   - **Where:** `03-rls-security-matrix.md` §3.4 (`confirm_borrow_pickup`, line 346) vs `06-storage-security.md` §1 (`{college_id}/{borrow_request_id}/{user_id}/{uuid}.{ext}`)
   - **Evidence:** `confirm_borrow_pickup` writes `p_evidence_path` straight into `condition_reports.evidence_image_path` without asserting NULL or matching `v_college || '/' || v_req.id || '/' || v_actor || '/%'`.
   - **Impact:** A crafted RPC call could record an arbitrary path string or reference another request's object path inside `condition_reports`. Easy 3-line fix when authoring Stage 5 SQL migrations.

5. **[High — Resolved in Spec, Pending Live Proof] Child Tables Needed Composite Tenancy FKs, Suspension Checks & 48h Phone Null-Safety**
   - **Where:** `02-database-schema.md` §3.9–§3.16; `03-rls-security-matrix.md` §1, §3.1, §3.3
   - **Resolution in Docs:** Added composite `(borrow_request_id, college_id)` FKs on `borrow_request_events`, `pickup_confirmations`, `condition_reports`, and `notifications`; added `CHECK (status <> 'completed' OR completed_at IS NOT NULL)` and `idx_borrow_completed_grace` in `02` §3.9; gated `current_user_college_id()` and `is_active_student()` on `verification_status <> 'suspended'`; restricted `listings` `SELECT` to `availability_status = 'available'` or participated requests; tightened `profile_contacts` RLS to enforce the exact `completed_at + interval '48 hours'` boundary.

### Medium Findings

6. **[Medium — Expected Prototype Gap] `Projects/src/` Frontend Contracts Differ From Stage 4 Backend Specifications**
   - **Where:** `Projects/src/lib/marketplaceAdapter.ts` (`startDate`/`endDate` string dates), `Projects/src/components/listings/ImagePickerField.tsx` (`blob:` URLs), `Projects/src/app/wanted/page.tsx` (prototype `/wanted` still present), `01-system-architecture.md` §3
   - **Evidence:** Current prototype stores plaintext demo state in `localStorage`, uses date-only inputs (incompatible with `[30m, 168h]` hourly bookings), lacks phone + sharing-consent capture and request chat UI, and renders local presets / `blob:` URLs.
   - **Impact:** Stage 5 must bridge these frontend contracts systematically (`07-implementation-roadmap.md` §1 Step 5) alongside backend provisioning.

7. **[Medium — Open Product Sign-Off] Undefined `domain_matched` Eligibility Gate & Day-1 Phone OTP Scope**
   - **Where:** `08-decisions-and-open-questions.md` §3 items 1 & 2; `06-storage-security.md` §2.1
   - **Impact:** `is_active_student()` and signup onboarding cannot finalize whether `verification_status = 'domain_matched'` may immediately request/lend items without Product confirmation.

### Low Findings

8. **[Low] `categories` Is Intentionally Global Without `college_id`, Requiring Documentation Clarity Only**
   - **Where:** `02-database-schema.md` §1 item 6 & §3.6
   - **Note:** Non-tenant global lookup (`is_active` read-only for clients, `service_role` writes) is deliberate and safe; does not leak campus user data.

9. **[Low] Static Checklists & Cron Thresholds (`late cancellation`, `overdue`, `return_requested` 48h Admin Escalation) Remain Configurable**
   - **Where:** `04-borrowing-lifecycle.md` §5; `05-messaging-notifications.md` §3.2; `08-decisions-and-open-questions.md` §3 items 4–7
   - **Note:** Cleanly parameterized and safe to settle before or during Stage 5 cron authoring without holding up core DDL.

---

## 12. Explicit Stage 5 Recommendation

### **Verdict: `CONDITIONALLY APPROVED`**

BorrowBox's Stage 4 documentation (`01`–`08`) is **architecturally consistent, complete across all 19 MVP tables, and aligned with all 6 locked product decisions**. Stage 5 backend provisioning **may begin conditionally**, gated on the two mandatory gates below:

1. **Before Writing Stage 5 SQL Migrations (Product Gate):**
   - Product Owner must confirm the **4 `Required before Stage 5` items** in [08-decisions-and-open-questions.md](./08-decisions-and-open-questions.md) §3:
     1. Whether `domain_matched` email users can immediately borrow/lend (`account verification gate`)
     2. Confirmation to launch MVP with consented `E.164` capture and `phone_verified = false` (`defer SMS OTP`)
     3. Account deletion / anonymization rule for users with `borrow_requests` history (`ON DELETE RESTRICT` handling)
     4. Initial pilot `colleges` + `college_email_domains` seed values
2. **Before Connecting Any Production Frontend Routes to Supabase (Engineering Verification Gate):**
   - Author the remaining concrete SQL RPC bodies (`create_borrow_request`, `reject_borrow_request`, `cancel_borrow_request`, `request_borrow_return`, `confirm_borrow_return`, `mark_conversation_read`, `upsert_profile_contact`, `run_overdue_check`), plus add `p_evidence_path` prefix enforcement in `confirm_borrow_pickup`.
   - Execute and capture passing results for `supabase db reset`, pgTAP / SQL security tests (`anon` denial, `profiles` column update lock, `suspended` block, 48h `completed_at` phone cutoff, read-only terminal chat, concurrent `23P01` GiST overlap + adjacent `[start, end)` booking), and private bucket negative auth checks (`401/403` direct GET, cross-college signed URL denial).

---

## 13. Stage 4 Product Sign-Off Addendum (Stage 5A Authorized)

The four Product Gate items in Section 12.1 were explicitly signed off:
1. **Account Verification:** College email-domain matching required (`domain_matched`), plus manual exception/review path (`pending_review` -> `verified`).
2. **Phone Verification:** SMS OTP deferred for MVP (`phone_verified = false`); no SMS provider added.
3. **Account Deletion:** Replaced destructive deletion with FK-safe account anonymization (`profiles.auth_user_id REFERENCES auth.users(id) ON DELETE SET NULL`, PII scrub + active custody guard before `auth.users` deletion), documented in [02-database-schema.md](./02-database-schema.md) §3.3 & §4.1.
4. **Pilot College:** **PCCOE, Pune** confirmed with zero fabricated email domains (`college_email_domains` seed left pending verified official domains).

**Current Authorization:** **Stage 5A ONLY** (Supabase CLI foundation, 19-table PostgreSQL schema, functions/RPC foundations, and PCCOE/categories seed). **Stage 5B** (RLS policies & Storage buckets/policies), **Stage 5C** (live runtime tests), and frontend integration remain gated pending Stage 5A review.
