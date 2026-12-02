# BorrowBox — 06. Storage Architecture & Application Security

> **Goal:** Replace transient browser `blob:` URLs (`ImagePickerField.tsx`) with strictly private, authenticated, college-isolated Supabase Storage using short-lived signed URLs (`60–300s` TTL) and defense-in-depth application security controls.  
> **Locked Decision Alignment:** Listing images must **never** be exposed via permanently public buckets or public CDN URLs. All 3 MVP Storage buckets are strictly private (`public = false`) and delivered exclusively via server-authorized, short-lived signed URLs ([01-system-architecture.md](./01-system-architecture.md), [08-decisions-and-open-questions.md](./08-decisions-and-open-questions.md)).

---

## 1. Supabase Storage Buckets & Access Rules (Strictly Private)

| Bucket Name | Bucket Visibility (`public`) | Object Key Path Convention | Allowed MIME Types | Max File Size | Upload Authorization | Read Authorization (`createSignedUrl`, `60–300s` TTL) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`listing-images`** | **`false` (Strictly Private)** | `{college_id}/{owner_id}/{listing_id}/{uuid}.{ext}` | `image/jpeg`, `image/png`, `image/webp` | 5 MB / file (max 5 / listing) | Active authenticated listing owner matching `listing.college_id` and `listing.owner_id = auth.uid()` via Server-issued upload URL (`createSignedUploadUrl`) | Server Action / Route Handler verifies `auth.uid()` is active (`verification_status <> 'suspended'`), matches `listing.college_id`, AND (`listing.availability_status = 'available'` OR caller is `listing.owner_id` OR caller is a `borrow_requests` participant for `listing.id` OR scoped `college_admin`) |
| **`profile-avatars`** | **`false` (Strictly Private)** | `{college_id}/{user_id}/avatar-{uuid}.{ext}` | `image/jpeg`, `image/png`, `image/webp` | 2 MB / file | Active authenticated profile owner (`foldername[2] = auth.uid()`) via Server-issued upload URL | Active authenticated same-college user (`profile.college_id = current_user_college_id()`) via Server-issued signed URL |
| **`condition-evidence`** | **`false` (Strictly Private)** | `{college_id}/{borrow_request_id}/{user_id}/{uuid}.{ext}` | `image/jpeg`, `image/png`, `image/webp` | 5 MB / file | Active Borrower or Lender of `borrow_request_id` during handover/return (`foldername[2] = borrow_request_id`) via Server-issued upload URL | Strictly `borrower_id`, `lender_id` of `borrow_request_id` (same `college_id`), or scoped `college_admin` via Server-issued signed URL |

> **Critical Privacy Rule:** Zero permanently public buckets or unauthenticated CDN image URLs exist in BorrowBox. Student IDs or campus verification proofs are not collected in MVP; if added post-MVP, they require a dedicated private `verification-docs` bucket (`service_role` read only, short retention auto-purge).

### 1.1 Storage RLS & Signed URL Flow

Because all buckets are `public = false`, unauthenticated callers receive `401/403` on raw Storage URLs, and even authenticated browser clients cannot mint signed URLs for unauthorized colleges or archived/private listings.

1. **Upload Flow (Direct-to-Storage via Server-Issued Signed Upload URL):**
   - Client selects image -> client-side canvas re-encode strips EXIF metadata (GPS/device serials) and checks size/format.
   - Client invokes authenticated Next.js Server Action / Route Handler (Zod validates MIME `image/jpeg | image/png | image/webp`, size cap, and ownership of `listing_id` / `borrow_request_id` / own avatar).
   - Server mints one-time `createSignedUploadUrl` targeting deterministic prefix `{college_id}/{owner_or_request}/{id}/{uuid}.{ext}`.
   - Client uploads bytes directly to Storage -> confirms upload with Server Action -> Server validates object metadata/magic bytes (rejecting spoofed `image/svg+xml` or non-image payloads) before inserting `listing_images` / `condition_reports.evidence_image_path` / `profiles.avatar_path`.
2. **Download / Display Flow (Server-Authorized Signed Read URLs):**
   - Server component or Route Handler reads authorized DB records (`listing_images`, `profiles`, `condition_reports`) under caller's authenticated session (`RLS`), re-verifies authorization rules from the table above (e.g., listing is `'available'`, owner, or borrow participant), and calls `createSignedUrl(path, ttlSeconds)` with `ttlSeconds` between `60` and `300`.
   - Signed URLs are never cached across tenants in shared edge caches (`Cache-Control: private, no-store` on signed-URL endpoints; short browser cache only within TTL).
3. **Storage Bucket RLS Defense-in-Depth (`storage.objects`):**
   Even though signed URLs are server-minted, defense-in-depth Storage RLS prevents direct Supabase Storage SDK abuse from client JWTs:
   ```sql
   -- Prevent anonymous access to all buckets; permit reads/writes strictly scoped by folder prefix + active membership
   CREATE POLICY storage_listing_images_owner_write ON storage.objects
   FOR INSERT TO authenticated
   WITH CHECK (
     bucket_id = 'listing-images'
     AND public.is_active_student()
     AND (storage.foldername(name))[1] = public.current_user_college_id()::text
     AND (storage.foldername(name))[2] = auth.uid()::text
   );

   CREATE POLICY storage_listing_images_same_college_read ON storage.objects
   FOR SELECT TO authenticated
   USING (
     bucket_id = 'listing-images'
     AND public.is_active_student()
     AND (storage.foldername(name))[1] = public.current_user_college_id()::text
     AND EXISTS (
       SELECT 1 FROM public.listings l
       JOIN public.listing_images li ON li.listing_id = l.id AND li.college_id = l.college_id
       WHERE li.storage_path = name
         AND l.college_id = public.current_user_college_id()
         AND (
           l.availability_status = 'available'
           OR l.owner_id = auth.uid()
           OR public.is_college_admin(l.college_id)
           OR EXISTS (
             SELECT 1 FROM public.borrow_requests br
             WHERE br.listing_id = l.id
               AND (br.borrower_id = auth.uid() OR br.lender_id = auth.uid())
           )
         )
     )
   );

   CREATE POLICY storage_condition_evidence_participant_read ON storage.objects
   FOR SELECT TO authenticated
   USING (
     bucket_id = 'condition-evidence'
     AND public.is_active_student()
     AND (storage.foldername(name))[1] = public.current_user_college_id()::text
     AND EXISTS (
       SELECT 1 FROM public.borrow_requests br
       WHERE br.id::text = (storage.foldername(name))[2]
         AND br.college_id = public.current_user_college_id()
         AND (
           br.borrower_id = auth.uid()
           OR br.lender_id = auth.uid()
           OR public.is_college_admin(br.college_id)
         )
     )
   );
   ```
   *(Direct `listing-images` / `condition-evidence` / `profile-avatars` `DELETE` should be routed through Server Actions using `service_role` only after verifying owner/no active borrow dependency, preventing orphans or evidence tampering during disputes.)*

---

## 2. Auth, Verification & Profile Architecture

### 2.1 Supabase Auth Migration Flow
1. **Registration (`/register` & `/`):**
   - Frontend collects Full name, College email, Password, Confirm password, College selection, Phone number (`E.164`), and Terms/Phone-Sharing consent.
   - Server Action validates with Zod -> checks rate limits -> creates Supabase Auth user (`supabase.auth.signUp`) -> initializes `profiles`, `profile_contacts`, `notification_preferences`, and `terms_acceptance`.
   - `verification_status` starts at `'unverified'` (or `'domain_matched'` ONLY as an unverified domain hint if `college_email_domains` matches **and** Auth email confirmation succeeds; email domain match alone never sets `'verified'`). See [08-decisions-and-open-questions.md](./08-decisions-and-open-questions.md) for the unresolved `Required before Stage 5` product gate on `domain_matched` borrowing permissions.
2. **Login & Logout (`/login`, Settings):**
   - Handled via `@supabase/ssr` HTTP-only cookies (`supabase.auth.signInWithPassword` / `signOut`).
   - Next.js `middleware.ts` refreshes tokens and redirects unauthenticated requests to `/login?next=<encoded_path>` (using `sanitizeRedirectTarget` to block open redirects).
3. **Future Verification Track (Post-MVP):**
   - Keep `profiles.verification_status` and `profile_contacts.phone_verified` separate so future institutional SSO, manual ID review, or SMS OTP plugs in cleanly without breaking core tables.

---

## 3. Backend Security Controls

### 3.1 Server-Side Zod Validation
Keep shared Zod schemas (`src/lib/schemas.ts`) as the single contract validated **both** on client UX and inside every Next.js Server Action / Route Handler before calling PostgreSQL RPCs. Stage 5 extensions:
- UTC timestamps (`requestedStartAt`, `requestedEndAt` with minimum 30 minutes and maximum 7 days / 168 hours)
- Phone number (`E.164`) + `acceptPhoneSharing` consent
- Chat message body (`1..1000` trimmed chars)
- Storage upload request schema (`mimeType`, `sizeBytes`, target entity ID)

### 3.2 Environment Variables & `service_role` Key Restrictions
- **Client-safe (`NEXT_PUBLIC_*`):**
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (subject to all RLS policies in [03-rls-security-matrix.md](./03-rls-security-matrix.md))
- **Server-only (NEVER prefixed with `NEXT_PUBLIC_`, NEVER imported in client modules):**
  - `SUPABASE_SERVICE_ROLE_KEY` — strictly limited to scheduled overdue cron (`/api/internal/overdue-check`), server-controlled Storage cleanup/signed URL edge cases where documented, `audit_log` writes, and verified `college_admin` moderation handlers
  - `CRON_SECRET` — authenticates scheduled Vercel Cron invocations
  - `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (if distributed rate limiting is enabled)

### 3.3 Rate Limiting, Spam & Abuse Prevention
Enforce per-IP and per-`user_id` sliding-window limits at the Next.js Server Layer:
- **Auth endpoints (`/register`, `/login`):** max 10 attempts / 15 min per IP + email pair.
- **Listing creation (`/lend`):** max 10 listings / 24 hours per student.
- **Borrow requests:** max 15 open `pending` requests per borrower concurrently; max 5 requests / 10 minutes.
- **Chat messages:** max 30 messages / minute per user per conversation.
- **Signed URL minting:** bounded per-user burst limit to prevent mass image scraping across a campus catalog.
- **Server Identity Derivation:** All RPCs ignore client-supplied `lender_id`, `sender_id`, `college_id`, or `status`, deriving caller identity strictly from `auth.uid()` and `public.current_user_college_id()` in PostgreSQL ([03-rls-security-matrix.md](./03-rls-security-matrix.md)).

### 3.4 Audit Logging
Record structured events in `audit_log` via privileged server/cron/admin handlers for:
- Terms & phone-sharing consent captures/updates
- Account verification status / role changes (`unverified` -> `verified` -> `suspended`)
- Admin listing removals / suspensions
- Overdue and unresponsive-owner return escalations
- Repeated rate-limit triggers or unauthorized RPC/Storage attempts
