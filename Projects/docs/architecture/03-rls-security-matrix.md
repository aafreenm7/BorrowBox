# BorrowBox — 03. Row Level Security (RLS), Privacy & RPC Security Matrix

> **Authoritative Location For:** Row-level and column-level authorization rules, private phone visibility (including 48-hour post-completion grace window), `SECURITY DEFINER` safety patterns, and RPC execution grants.  
> **Default Posture:** `ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;` on all 19 MVP tables. No `anon` access to student profiles, phones, listings, requests, or chats.

---

## 1. Security Helper Functions & Privilege Hardening

All `SECURITY DEFINER` helpers and RPCs MUST:
1. Pin `SET search_path = public, pg_temp` to block search-path hijacking.
2. Execute `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon;` and explicitly grant `EXECUTE` only to `authenticated` (or `service_role` for cron/admin-only functions).
3. Enforce `auth.uid() IS NOT NULL`, active same-college membership, and `verification_status <> 'suspended'`.

```sql
CREATE OR REPLACE FUNCTION public.current_user_college_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT college_id
  FROM public.profiles
  WHERE id = auth.uid()
    AND verification_status <> 'suspended';
$$;

REVOKE ALL ON FUNCTION public.current_user_college_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_college_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_active_student()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND verification_status <> 'suspended'
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_student() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_student() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_college_admin(target_college_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND verification_status <> 'suspended'
      AND (
        role = 'platform_admin'
        OR (role = 'college_admin' AND college_id = target_college_id)
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_college_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_college_admin(uuid) TO authenticated;
```

---

## 2. Complete MVP Table-by-Table RLS Matrix

> **Legend:** `NO` = Denied | `OWN` = Own row (`auth.uid()`) | `COLLEGE` = Active non-suspended student in same `college_id` | `PARTICIPANT` = Borrower or Lender of linked request | `PHONE_PEER` = Approved/Active/ReturnRequested OR within 48h after `completed_at` | `RPC_ONLY` = Direct client DML denied; mutated exclusively via audited `SECURITY DEFINER` RPC | `SVC` = `service_role` only.

| Table | `anon` | Same-College Student | Listing Owner | Borrower | Lender | Conversation Participant | Admin | Direct Client Mutation? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`colleges`** | Read `is_active` metadata | Read | Read | Read | Read | Read | Read (`SVC` for writes) | Read-only (`SVC` writes) |
| **`college_email_domains`** | Read (onboarding domain lookup) | Read | Read | Read | Read | Read | Read | Read-only (`SVC` writes) |
| **`categories`** | Read active | Read | Read | Read | Read | Read | Read | Read-only (`SVC` writes) |
| **`profiles`** | **NO** | `SELECT` non-suspended same-college profiles | `SELECT` / column-restricted `UPDATE` own safe fields only | `SELECT` peer | `SELECT` peer | `SELECT` peer | `SELECT` same college (`SVC` for verification/role) | Column-restricted `UPDATE` (`REVOKE` on `role`, `verification_status`, `college_id`, `completed_handovers`) |
| **`profile_contacts`** | **NO** | **NO** | `OWN` (`SELECT`, `INSERT`, `UPDATE`) | `SELECT` Lender phone ONLY if `PHONE_PEER` | `SELECT` Borrower phone ONLY if `PHONE_PEER` | Same `PHONE_PEER` rule | Scoped `SVC` only (audited) | Owner updates own contact via RPC / own RLS |
| **`terms_acceptance`** | **NO** | **NO** | `OWN` `SELECT` | `OWN` `SELECT` | `OWN` `SELECT` | **NO** | `SELECT` same college | **`RPC_ONLY`** (recorded at signup / consent) |
| **`listings`** | **NO** | `SELECT` if `availability_status = 'available'` (same college) | `SELECT` / `INSERT` / `UPDATE` own (`availability_status <> 'archived'`) | `SELECT` available OR linked to own `borrow_requests` | Manage own | `SELECT` linked listing | Moderation (`SVC` / Admin) | `INSERT`/`UPDATE` owned listing (`owner_id = auth.uid()` & `college_id = current_user_college_id()`), `DELETE` via RPC |
| **`listing_images`** | **NO** | `SELECT` metadata on visible same-college listing | `SELECT` / Manage own | `SELECT` metadata (bytes via signed URL only) | Manage own | `SELECT` metadata | `SELECT` | Validated via Server Action + signed upload (`06-storage-security.md`) |
| **`borrow_requests`** | **NO** | **NO** | `SELECT` (`lender_id = auth.uid()`) | `SELECT` (`borrower_id = auth.uid()`) | `SELECT` (`lender_id = auth.uid()`) | `SELECT` (`PARTICIPANT`) | `SELECT` same college | **`RPC_ONLY`** (never direct client `INSERT`/`UPDATE`/`DELETE`) |
| **`borrow_request_events`** | **NO** | **NO** | **NO** (unless participant) | `SELECT` on own request | `SELECT` on own request | `SELECT` (`PARTICIPANT`) | `SELECT` same college | **`RPC_ONLY`** (append-only) |
| **`pickup_confirmations`** | **NO** | **NO** | **NO** (unless participant) | `SELECT` on own request | `SELECT` on own request | `SELECT` (`PARTICIPANT`) | `SELECT` same college | **`RPC_ONLY`** (`confirm_borrow_pickup`) |
| **`condition_reports`** | **NO** | **NO** | **NO** (unless participant) | `SELECT` on own request | `SELECT` on own request | `SELECT` (`PARTICIPANT`) | `SELECT` same college | **`RPC_ONLY`** (`confirm_borrow_pickup` / `request_borrow_return`) |
| **`conversations`** | **NO** | **NO** | **NO** (unless participant) | `SELECT` (`borrower_id = auth.uid()`) | `SELECT` (`lender_id = auth.uid()`) | `SELECT` (`PARTICIPANT`) | Audited `SVC` only | **`RPC_ONLY`** (auto-created 1:1 on borrow request) |
| **`messages`** | **NO** | **NO** | **NO** (unless participant) | `SELECT` in own conversation | `SELECT` in own conversation | `SELECT` (immutable) | Audited `SVC` only | **`RPC_ONLY`** (`send_borrow_message`) |
| **`conversation_reads`** | **NO** | **NO** | **NO** | `OWN` (`user_id = auth.uid()`) | `OWN` (`user_id = auth.uid()`) | `OWN` `SELECT` | **NO** | **`RPC_ONLY`** (`mark_conversation_read`) |
| **`notifications`** | **NO** | **NO** | `OWN` (`recipient_id = auth.uid()`) | `OWN` | `OWN` | `OWN` | **NO** | `OWN` `SELECT` & `UPDATE (is_read, read_at)`; `INSERT` is **`RPC_ONLY`** |
| **`notification_preferences`** | **NO** | **NO** | `OWN` | `OWN` | `OWN` | `OWN` | `SELECT` same college | `OWN` `SELECT`/`INSERT`/`UPDATE` |
| **`saved_items`** | **NO** | **NO** | `OWN` (same college) | `OWN` | `OWN` | `OWN` | **NO** | `OWN` `SELECT`/`INSERT`/`DELETE` (`listing` in same college) |
| **`audit_log`** | **NO** | **NO** | **NO** | **NO** | **NO** | **NO** | Scoped `SVC` only | **`SVC` ONLY** |

---

## 3. Critical SQL Policy & Privilege Details

### 3.1 Private Phone Policy with Locked 48-Hour Post-Completion Grace Window (`profile_contacts`)
Per locked decision:
- **Hidden** while `status = 'pending'`, `'rejected'`, or `'cancelled'`.
- **Visible** to both borrower and owner while `status IN ('approved', 'active', 'return_requested')`.
- **Remains visible** for exactly **48 hours** after `completed_at`, then **automatically hidden** by PostgreSQL RLS (`now() > completed_at + interval '48 hours'`).

```sql
ALTER TABLE public.profile_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages own phone contact"
  ON public.profile_contacts
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid() AND college_id = public.current_user_college_id())
  WITH CHECK (user_id = auth.uid() AND college_id = public.current_user_college_id());

CREATE POLICY "Participants view peer phone when approved until 48h after completion"
  ON public.profile_contacts
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_student()
    AND EXISTS (
      SELECT 1
      FROM public.borrow_requests br
      WHERE br.college_id = profile_contacts.college_id
        AND (
          br.status IN ('approved', 'active', 'return_requested')
          OR (
            br.status = 'completed'
            AND br.completed_at IS NOT NULL
            AND now() <= (br.completed_at + interval '48 hours')
          )
        )
        AND (
          (br.borrower_id = auth.uid() AND br.lender_id = profile_contacts.user_id)
          OR
          (br.lender_id = auth.uid() AND br.borrower_id = profile_contacts.user_id)
        )
    )
  );
```

### 3.2 Column-Level Protection on `profiles` (Preventing Role / Tenant Escalation)
Because PostgreSQL RLS checks rows rather than individual columns, `authenticated` MUST have table-level `UPDATE` revoked and only safe columns granted:

```sql
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (
  full_name,
  short_name,
  initials,
  department,
  year_of_study,
  campus_zone,
  bio,
  avatar_path
) ON public.profiles TO authenticated;

CREATE POLICY "Students read active same-college profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    college_id = public.current_user_college_id()
    AND (verification_status <> 'suspended' OR id = auth.uid())
  );

CREATE POLICY "Students update own safe profile fields"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid() AND verification_status <> 'suspended')
  WITH CHECK (id = auth.uid() AND college_id = public.current_user_college_id());
```

### 3.3 `listings` Same-College Visibility & Paused Protection
```sql
CREATE POLICY "Same-college students read available or participated listings"
  ON public.listings
  FOR SELECT
  TO authenticated
  USING (
    college_id = public.current_user_college_id()
    AND (
      owner_id = auth.uid()
      OR availability_status = 'available'
      OR EXISTS (
        SELECT 1 FROM public.borrow_requests br
        WHERE br.listing_id = listings.id
          AND (br.borrower_id = auth.uid() OR br.lender_id = auth.uid())
      )
    )
  );
```

### 3.4 Authoritative `SECURITY DEFINER` RPC Blueprint (`approve_borrow_request` & `confirm_borrow_pickup`)
All lifecycle transitions (`create_borrow_request`, `approve_borrow_request`, `reject_borrow_request`, `cancel_borrow_request`, `confirm_borrow_pickup`, `request_borrow_return`, `confirm_borrow_return`) and chat writes (`send_borrow_message`, `mark_conversation_read`, `get_conversation_thread`) use explicit `auth.uid()` guards and `REVOKE ALL ... FROM PUBLIC, anon`:

```sql
CREATE OR REPLACE FUNCTION public.approve_borrow_request(p_request_id uuid)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_college uuid;
  v_req public.borrow_requests;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT college_id INTO v_college
  FROM public.profiles
  WHERE id = v_actor AND verification_status <> 'suspended';

  IF v_college IS NULL THEN
    RAISE EXCEPTION 'Active profile required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req
  FROM public.borrow_requests
  WHERE id = p_request_id AND college_id = v_college
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.lender_id <> v_actor OR v_req.borrower_id = v_actor THEN
    RAISE EXCEPTION 'Only the listing owner can approve a borrower request' USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending requests can be approved' USING ERRCODE = '22023';
  END IF;

  -- Lock parent listing row to serialize concurrent approvals for the same item
  PERFORM 1 FROM public.listings
  WHERE id = v_req.listing_id AND college_id = v_college AND availability_status = 'available'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing is not available for approval' USING ERRCODE = '22023';
  END IF;

  -- Atomic update guarded by GiST excl_borrow_no_overlap (SQLSTATE 23P01 on conflict)
  UPDATE public.borrow_requests
  SET status = 'approved',
      approved_at = now(),
      updated_at = now()
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  INSERT INTO public.borrow_request_events (borrow_request_id, college_id, actor_id, event_type, from_status, to_status)
  VALUES (v_req.id, v_college, v_actor, 'approved', 'pending', 'approved');

  INSERT INTO public.notifications (college_id, recipient_id, type, title, body, href, borrow_request_id)
  VALUES (
    v_college,
    v_req.borrower_id,
    'borrow_request_approved',
    'Borrow request approved',
    'Your borrow request was approved. Pickup details and phone contact are now unlocked.',
    '/account?tab=borrow-requests',
    v_req.id
  );

  RETURN v_req;
EXCEPTION
  WHEN exclusion_violation THEN
    RAISE EXCEPTION 'Selected time window overlaps an already approved booking' USING ERRCODE = '23P01';
END;
$$;

REVOKE ALL ON FUNCTION public.approve_borrow_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_borrow_request(uuid) TO authenticated;
```

```sql
CREATE OR REPLACE FUNCTION public.confirm_borrow_pickup(
  p_request_id uuid,
  p_condition text,
  p_notes text DEFAULT '',
  p_evidence_path text DEFAULT NULL
)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_college uuid;
  v_req public.borrow_requests;
  v_role text;
  v_peer uuid;
  v_confirm_count int;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT college_id INTO v_college
  FROM public.profiles
  WHERE id = v_actor AND verification_status <> 'suspended';

  IF v_college IS NULL THEN
    RAISE EXCEPTION 'Active profile required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req
  FROM public.borrow_requests
  WHERE id = p_request_id AND college_id = v_college
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status <> 'approved' THEN
    RAISE EXCEPTION 'Pickup can only be confirmed when status is approved' USING ERRCODE = '22023';
  END IF;

  IF v_actor = v_req.borrower_id THEN
    v_role := 'borrower';
    v_peer := v_req.lender_id;
  ELSIF v_actor = v_req.lender_id THEN
    v_role := 'lender';
    v_peer := v_req.borrower_id;
  ELSE
    RAISE EXCEPTION 'Not a participant on this borrow request' USING ERRCODE = '42501';
  END IF;

  -- Unique (borrow_request_id, confirmer_role) ensures neither party can confirm both sides
  INSERT INTO public.pickup_confirmations (borrow_request_id, college_id, confirmer_role, confirmed_by_id)
  VALUES (v_req.id, v_college, v_role, v_actor)
  ON CONFLICT (borrow_request_id, confirmer_role) DO NOTHING;

  INSERT INTO public.condition_reports (borrow_request_id, college_id, reported_by_id, stage, observed_condition, notes, evidence_image_path)
  VALUES (v_req.id, v_college, v_actor, 'handover', p_condition, COALESCE(p_notes, ''), p_evidence_path)
  ON CONFLICT (borrow_request_id, stage, reported_by_id) DO NOTHING;

  INSERT INTO public.borrow_request_events (borrow_request_id, college_id, actor_id, event_type, from_status, to_status)
  VALUES (
    v_req.id, v_college, v_actor,
    CASE WHEN v_role = 'borrower' THEN 'pickup_confirmed_borrower' ELSE 'pickup_confirmed_lender' END,
    'approved', 'approved'
  );

  SELECT count(*) INTO v_confirm_count
  FROM public.pickup_confirmations
  WHERE borrow_request_id = v_req.id;

  IF v_confirm_count = 2 THEN
    UPDATE public.borrow_requests
    SET status = 'active', pickup_completed_at = now(), updated_at = now()
    WHERE id = v_req.id
    RETURNING * INTO v_req;

    INSERT INTO public.borrow_request_events (borrow_request_id, college_id, actor_id, event_type, from_status, to_status)
    VALUES (v_req.id, v_college, v_actor, 'activated', 'approved', 'active');
  END IF;

  INSERT INTO public.notifications (college_id, recipient_id, type, title, body, href, borrow_request_id)
  VALUES (
    v_college, v_peer, 'pickup_confirmed',
    CASE WHEN v_confirm_count = 2 THEN 'Pickup handover completed' ELSE 'Pickup confirmation recorded' END,
    CASE WHEN v_confirm_count = 2 THEN 'Both parties confirmed handover. The loan is now active.' ELSE 'Your peer confirmed handover. Confirm your side at meetup.' END,
    '/account?tab=active', v_req.id
  );

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_borrow_pickup(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_borrow_pickup(uuid, text, text, text) TO authenticated;
```

```sql
-- Cron-only function: never executable by anon or authenticated clients
REVOKE ALL ON FUNCTION public.run_overdue_check() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_overdue_check() TO service_role;
```
