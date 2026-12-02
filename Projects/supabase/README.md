# BorrowBox — Supabase Database Foundation (Stage 5A)

This directory contains the PostgreSQL schema migrations, database functions, lifecycle RPCs, and initial seed data for BorrowBox MVP (`Borrow & Lend` only; Buy/Sell excluded; Wanted Board deferred post-MVP).

## Scope Implemented in Stage 5A
- **`supabase/config.toml`**: Local Supabase CLI configuration (`PostgreSQL 15`, Auth, Storage `5MiB` limit).
- **`supabase/migrations/`**:
  1. `20261202000100_extensions_and_core_tables.sql` — Hosted-safe extension setup (`pgcrypto`, `btree_gist` placed in `extensions` if not already installed without relocating existing extensions), trigger helpers, and core tenancy/user/taxonomy tables (`colleges`, `college_email_domains`, `profiles` with FK-safe `auth_user_id`, `profile_contacts`, `terms_acceptance`, `categories`).
  2. `20261202000200_listings_and_borrowing_tables.sql` — Marketplace, borrowing lifecycle, messaging, notifications, and audit tables (`listings`, `listing_images`, `borrow_requests` with `[30m, 168h]` checks & `excl_borrow_no_overlap` GiST constraint resolving `btree_gist` schema safely, `borrow_request_events`, `pickup_confirmations`, `condition_reports`, `conversations`, `messages`, `conversation_reads`, `notifications`, `notification_preferences`, `saved_items`, `audit_log`).
  3. `20261202000300_security_helpers_and_rls_prep.sql` — Security helper functions (`current_profile_id`, `current_user_college_id`, `is_active_student`, `is_eligible_student`, `is_college_admin`), `ENABLE ROW LEVEL SECURITY` on all 19 MVP tables (default-deny until Stage 5B policies), and `REVOKE ALL` on `audit_log`.
  4. `20261202000400_lifecycle_messaging_and_account_rpcs.sql` — Authoritative `SECURITY DEFINER` RPCs for onboarding (`complete_student_onboarding`, `request_manual_verification`, `review_student_verification`, `upsert_profile_contact`), availability & lifecycle (`check_listing_availability`, `create_borrow_request`, `approve_borrow_request`, `reject_borrow_request`, `cancel_borrow_request`, `confirm_borrow_pickup`, `request_borrow_return`, `confirm_borrow_return`, `archive_or_delete_listing`), messaging (`send_borrow_message`, `mark_conversation_read`, `get_conversation_thread`), and `service_role`-only operational RPCs (`run_overdue_check`, `list_orphaned_unscrubbed_profiles`, `anonymize_user_account`).
- **`supabase/seed.sql`**: Seeds the 6 study-gear categories and initial pilot college **`PCCOE, Pune`**. Official PCCOE domains are intentionally left unseeded (`college_email_domains` empty) pending verified official domains.

## Pending Subsequent Stages (Not Implemented in Stage 5A)
- **Stage 5B**: Table-level RLS `CREATE POLICY` statements, column-level `profiles` `UPDATE` restrictions, private Storage bucket provisioning (`listing-images`, `profile-avatars`, `condition-evidence`), and Storage RLS policies.
- **Stage 5C**: Live `supabase db reset`, pgTAP / SQL isolation & concurrency verification (`23P01`), 48-hour `completed_at` phone grace verification, and frontend integration.

## Manual Supabase Setup Still Required
1. Install Supabase CLI (`supabase`) and Docker Desktop (for local stack) or provision a remote Supabase project.
2. Link project (`supabase link --project-ref <ref>`) and populate real `.env.local` values from `Projects/.env.example`.
3. Verify and insert official **PCCOE, Pune** domain(s) into `public.college_email_domains` and approved pickup hubs in `public.colleges.campus_zones`.
4. Run Stage 5B & Stage 5C before wiring `Projects/src/` away from demo `localStorage`.
