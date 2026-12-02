# BorrowBox — 07. Stage 5 & Stage 6 Implementation Roadmap

> **Objective:** Transition BorrowBox cleanly from the Stage 3.7 browser `localStorage` prototype to a production-grade Supabase + Next.js App Router deployment on Vercel while enforcing every locked Stage 4 product rule and security boundary.  
> **Scope Boundary:** Stage 5 targets the **19 MVP Borrow/Lend tables** ([02-database-schema.md](./02-database-schema.md)). The Wanted Board (`wanted_posts`, `wanted_responses`, `wanted_response_*`) is deferred beyond MVP; existing `/wanted` prototype files in `Projects/src/` remain untouched unless separately scheduled.

---

## 1. Stage 5 — Supabase Backend Foundation & Contract Alignment

**Goal:** Stand up the PostgreSQL schema, hardened RLS policies, RPC state machines, private Storage buckets + signed URL endpoints, Auth flow, and Next.js server repository abstraction — verified with live SQL/pgTAP/Storage tests before production wiring.

### Pre-Flight Gate (Before Writing Stage 5 Migrations)
Resolve the `Required before Stage 5` product decisions tracked in [08-decisions-and-open-questions.md](./08-decisions-and-open-questions.md):
- Student account verification gate for initial campus access (`domain_matched` vs manual `'verified'`)
- Explicit Product Owner confirmation on deferring SMS OTP (`phone_verified = false` at launch)
- Account deletion / anonymization rules when `borrow_requests` / `messages` audit history exists

### Sequence of Work
1. **Supabase Project & Extensions Setup:**
   - Provision Supabase project; enable `pgcrypto` and `btree_gist`.
   - Configure Auth URL/redirect allowlist (`http://localhost:3000`, LAN dev origins if needed, Vercel preview/prod domains).
2. **Database Schema & Constraints Migration ([02-database-schema.md](./02-database-schema.md)):**
   - Apply SQL migrations for the **19 MVP tables**:
     `colleges`, `college_email_domains`, `profiles`, `profile_contacts`, `terms_acceptance`, `categories`, `listings`, `listing_images`, `borrow_requests`, `borrow_request_events`, `pickup_confirmations`, `condition_reports`, `conversations`, `messages`, `conversation_reads`, `notifications`, `notification_preferences`, `saved_items`, `audit_log`.
   - Enforce locked duration defaults & bounds (`min_borrow_minutes = 30`, `max_borrow_hours = 168`, `CHECK (requested_end_at >= requested_start_at + interval '30 minutes' AND requested_end_at <= requested_start_at + interval '168 hours')`).
   - Add `excl_borrow_no_overlap` GiST constraint (`tstzrange(requested_start_at, requested_end_at, '[)')`) with `0` turnaround buffer (`None`), `completed_at IS NOT NULL` check on `'completed'`, `idx_borrow_completed_grace`, and composite `(id, college_id)` FKs across all child tables.
   - Seed initial `categories`, `colleges` (converting `src/data/campusConfig.ts` hubs & timezone), and `college_email_domains`.
3. **RLS Policies, Column Grants & `SECURITY DEFINER` RPCs ([03-rls-security-matrix.md](./03-rls-security-matrix.md), [04-borrowing-lifecycle.md](./04-borrowing-lifecycle.md), [05-messaging-notifications.md](./05-messaging-notifications.md)):**
   - Enable RLS on all **19 MVP tables** + deploy `current_user_college_id()`, `is_active_student()`, and `is_college_admin()`.
   - Apply column-level `REVOKE UPDATE ON public.profiles FROM authenticated; GRANT UPDATE (...) ON public.profiles TO authenticated;` to prevent `role` / `verification_status` / `college_id` escalation.
   - Deploy `profile_contacts` RLS enforcing phone reveal on `approved` / `active` / `return_requested` plus the **48-hour post-completion grace window** (`completed_at IS NOT NULL AND now() <= completed_at + interval '48 hours'`).
   - Author, harden (`SET search_path = public, pg_temp`, `REVOKE ALL FROM PUBLIC, anon`), and unit-test every lifecycle & chat RPC:
     - `create_borrow_request`, `approve_borrow_request`, `reject_borrow_request`, `cancel_borrow_request`, `confirm_borrow_pickup`, `request_borrow_return`, `confirm_borrow_return`
     - `send_borrow_message`, `mark_conversation_read`, `get_conversation_thread`
     - `upsert_profile_contact`, `run_overdue_check` (restricted strictly to `service_role`)
4. **Private Storage Buckets, RLS & Signed URL Endpoints ([06-storage-security.md](./06-storage-security.md)):**
   - Provision **`listing-images`**, **`profile-avatars`**, and **`condition-evidence`** strictly as **private (`public = false`)** buckets with MIME/size caps and `storage.objects` RLS policies.
   - Build server-authorized upload (`createSignedUploadUrl` + EXIF/magic-byte check) and short-lived read (`createSignedUrl` with `60–300s` TTL) Route Handlers / Server Actions verifying college tenancy + listing availability/participation.
5. **Frontend/Backend Contract Updates in `Projects/` (Stage 5 Code Changes):**
   - Install `@supabase/supabase-js` and `@supabase/ssr`.
   - Implement `middleware.ts` server-side cookie refresh + `/login?next=` protection (`sanitizeRedirectTarget`).
   - Replace `AuthExperience` demo login/registration with Supabase Auth + phone (`E.164`) + phone-sharing consent + `terms_acceptance`.
   - Upgrade `ListingDetailClient` & `borrowRequestSchema` from date-only `<input type="date">` to date-time selection enforcing `[30 minutes, 7 days / 168 hours]` bounds in college timezone (converted to UTC).
   - Upgrade `ImagePickerField` to direct signed Storage upload + server-minted signed read URLs instead of `blob:` fallback.
   - Introduce `MarketplaceRepository` interface under `src/lib/` so `BorrowBoxContext` swaps from `localStorage` to Next.js Server Actions / Supabase queries cleanly.
   - Build request-scoped Conversation UI inside `/account?tab=activity` / request detail dialog (`messages`, read cursors, Realtime updates, read-only state on `completed`/`rejected`/`cancelled`) and display peer phone number strictly from RLS-filtered queries during active/grace windows.

### Stage 5 Dependencies & Exit Criteria (Live Execution Proof Required)
- `supabase db reset` runs cleanly from scratch across all 19 MVP tables with zero migration errors.
- **pgTAP / SQL Isolation & Security Suite Passes:**
  - `anon` reads `0` rows across all 19 tables.
  - Direct PostgREST `PATCH` to `profiles` attempting to mutate `role`, `verification_status`, `college_id`, or `completed_handovers` fails cleanly.
  - Suspended user (`verification_status = 'suspended'`) is blocked from reads/writes/RPCs.
  - `profile_contacts` phone reveal check: returns `0` rows at `pending`/`rejected`/`cancelled`, returns peer row at `approved`/`active`/`return_requested`, returns peer row at `completed_at + 47h59m`, and returns `0` rows at `completed_at + 48h01m`.
  - Concurrent overlap check: two simultaneous `approve_borrow_request` calls for overlapping `[start, end)` succeed at most once (`23P01` caught cleanly on the second), while adjacent `10:00–13:00` and `13:00–16:00` (`0` turnaround buffer) both succeed.
  - Duration boundary check: `29 minutes` and `168h 1m` rejected; `30 minutes` and `168h 0m` accepted.
  - Chat read-only check: `send_borrow_message` fails on `completed`, `rejected`, and `cancelled`, and non-participants/cross-college callers receive `0` rows from `conversations`, `messages`, and `get_conversation_thread`.
- **Storage Signed URL Negative Tests Pass:**
  - Unauthenticated direct HTTP `GET` to any object in `listing-images`, `profile-avatars`, or `condition-evidence` returns `401/403`.
  - Cross-college user or non-participant on a `paused`/`archived` listing is denied a signed URL (`403`).

---

## 2. Stage 6 — Integration, QA, Security Verification & Deployment

**Goal:** Verify end-to-end UX across real browsers/devices, audit security boundaries, and deploy cleanly to Vercel + Supabase.

### Sequence of Work
1. **End-to-End Integration Testing (Playwright / Headless Chrome):**
   - Registration + terms + phone consent + login + logout + middleware `?next=` redirects.
   - Hourly booking (`10:00–13:00` + adjacent `13:00–16:00` allowed!) and 7-day multi-day booking (`Mon 10:00–next Mon 10:00`, `168h` max).
   - Full lifecycle (`pending` -> `approved` -> dual `confirm_borrow_pickup` -> `active` -> `request_borrow_return` -> `confirm_borrow_return` -> `completed`).
   - Phone visibility check (`hidden` at `pending`, `visible` at `approved`/`active`, visible within `48h` of `completed_at`, hidden after `48h` — verify network JSON payload, not just DOM!).
   - 1:1 Chat lifecycle (`pending` active chat -> `approved` coordination -> terminal `completed`/`rejected`/`cancelled` read-only history + unread badge count).
   - Private Storage rendering: signed URLs load correctly for same-college viewers without leaking public URLs.
   - Multi-college isolation test (College A student cannot view College B listings, signed image URLs, or conversations).
   - Overdue job verification (`active` past `requested_end_at` flags `is_overdue` and delivers deduplicated in-app reminder).
2. **Mobile & Cross-Device QA:**
   - Verify `360x800`, `390x844`, `430x932`, and desktop `1280x800` / `1440x900` plus real iOS Safari over LAN/HTTPS Vercel Preview.
3. **Production Deployment (Vercel + Supabase):**
   - Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` in Vercel environment variables.
   - Enable Vercel Cron (`*/15 * * * *`) calling `/api/internal/overdue-check` to emit overdue reminders and expire unconfirmed no-shows.
   - Run production smoke test + confirm zero `service_role` leakage in client bundles.

---

## 3. Key Technical Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Timezone / DST edge cases** during hourly/7-day scheduling | Incorrect slot overlap or confusing pickup time | Store strictly UTC `timestamptz`; convert in UI using `colleges.timezone` (`Intl` / `date-fns-tz`); show explicit timezone badge next to pickup/return times. |
| **Unresponsive owner on `return_requested`** | Item stuck `return_requested` indefinitely | Keep overdue reminder active, escalate after configurable grace window to `college_admin` via `audit_log` support action without letting borrowers bypass owner receipt confirmation. |
| **Safari Private Mode / slow iOS network** | Duplicate submits or lost state | Retain Stage 3.7 hydration-safe controlled submit locks + server idempotency keys on `create_borrow_request` and `send_borrow_message`. |
| **Phone scraping via direct Supabase API** | Privacy breach | Never store phones in `profiles`; isolate in `profile_contacts` with strict RLS (`approved`/`active`/`return_requested` + `48h` `completed` grace) + rate limiting. |
| **Signed URL churn or accidental caching** | Stale or leaked listing photos across pages | Use short `60–300s` TTLs with `Cache-Control: private, no-store` on signed-URL endpoints; re-verify `college_id` + listing state on every mint request. |
