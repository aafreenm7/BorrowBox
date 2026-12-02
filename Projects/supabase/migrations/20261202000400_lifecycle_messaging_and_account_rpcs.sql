-- BorrowBox Stage 5A Migration 000400
-- Authoritative SECURITY DEFINER functions for onboarding, verification exception review,
-- phone contact management, availability checks, borrowing lifecycle, 1:1 messaging,
-- overdue/no-show cron foundation, and FK-safe account anonymization.
--
-- Global Lock-Order DAG (prevents READ COMMITTED TOCTOU races and 40P01 deadlocks):
--   Tier 1: public.profiles (ordered deterministically by id)
--   Tier 2: public.profile_contacts (by user_id)
--   Tier 3: public.listings (ordered by id)
--   Tier 4: public.borrow_requests (ordered deterministically by id)
--   Tier 5: child tables (borrow_request_events, pickup_confirmations, condition_reports, conversations, notifications, audit_log)

-- ---------------------------------------------------------------------------
-- 1. Onboarding, Verification Exception Path & Private Phone Contact
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.complete_student_onboarding(
  p_college_id uuid,
  p_full_name text,
  p_phone_e164 text,
  p_accept_terms boolean,
  p_accept_phone_sharing boolean,
  p_policy_version text DEFAULT 'v1',
  p_department text DEFAULT '',
  p_year_of_study text DEFAULT '',
  p_campus_zone text DEFAULT ''
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_email text;
  v_email_confirmed_at timestamptz;
  v_domain text;
  v_domain_matched boolean := false;
  v_trimmed_name text := regexp_replace(btrim(COALESCE(p_full_name, '')), '\s+', ' ', 'g');
  v_policy_version text := COALESCE(NULLIF(btrim(p_policy_version), ''), 'v1');
  v_parts text[];
  v_short_name text;
  v_initials text;
  v_verification_status text;
  v_profile public.profiles;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_accept_terms IS DISTINCT FROM true OR p_accept_phone_sharing IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Terms and phone-sharing consent are required' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_trimmed_name) < 2 OR char_length(v_trimmed_name) > 80 THEN
    RAISE EXCEPTION 'Full name must be between 2 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_policy_version) > 32 THEN
    RAISE EXCEPTION 'Policy version must not exceed 32 characters' USING ERRCODE = '22023';
  END IF;

  IF p_phone_e164 IS NULL OR p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' THEN
    RAISE EXCEPTION 'Valid E.164 phone number is required' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.colleges WHERE id = p_college_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected college is not active or not found' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE auth_user_id = v_auth_uid OR id = v_auth_uid) THEN
    RAISE EXCEPTION 'Profile already initialized for this account' USING ERRCODE = '23505';
  END IF;

  SELECT lower(email), email_confirmed_at
  INTO v_email, v_email_confirmed_at
  FROM auth.users
  WHERE id = v_auth_uid;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Auth user record not found' USING ERRCODE = 'P0002';
  END IF;

  v_domain := lower(split_part(v_email, '@', 2));

  SELECT EXISTS (
    SELECT 1
    FROM public.college_email_domains ced
    WHERE ced.college_id = p_college_id
      AND ced.domain = v_domain
  ) INTO v_domain_matched;

  IF v_domain_matched AND v_email_confirmed_at IS NOT NULL THEN
    v_verification_status := 'domain_matched';
  ELSE
    v_verification_status := 'unverified';
  END IF;

  v_parts := regexp_split_to_array(v_trimmed_name, '\s+');
  IF array_length(v_parts, 1) >= 2 THEN
    v_short_name := left(v_parts[1] || ' ' || left(v_parts[array_length(v_parts, 1)], 1) || '.', 40);
    v_initials := upper(left(v_parts[1], 1) || left(v_parts[array_length(v_parts, 1)], 1));
  ELSE
    v_short_name := left(v_parts[1], 40);
    v_initials := upper(left(v_parts[1], 2));
  END IF;

  INSERT INTO public.profiles (
    id,
    auth_user_id,
    college_id,
    full_name,
    short_name,
    initials,
    college_email,
    department,
    year_of_study,
    campus_zone,
    verification_status
  ) VALUES (
    v_auth_uid,
    v_auth_uid,
    p_college_id,
    v_trimmed_name,
    v_short_name,
    v_initials,
    v_email,
    btrim(COALESCE(p_department, '')),
    btrim(COALESCE(p_year_of_study, '')),
    btrim(COALESCE(p_campus_zone, '')),
    v_verification_status
  )
  RETURNING * INTO v_profile;

  -- Phone OTP deferred for MVP: phone_verified always initializes false.
  INSERT INTO public.profile_contacts (
    user_id, college_id, phone_e164, phone_verified, share_on_approval_consented, consented_at
  ) VALUES (
    v_profile.id, p_college_id, p_phone_e164, false, true, now()
  );

  INSERT INTO public.notification_preferences (user_id, college_id)
  VALUES (v_profile.id, p_college_id);

  INSERT INTO public.terms_acceptance (user_id, college_id, policy_key, policy_version)
  VALUES
    (v_profile.id, p_college_id, 'campus_guidelines', v_policy_version),
    (v_profile.id, p_college_id, 'privacy_policy', v_policy_version),
    (v_profile.id, p_college_id, 'phone_sharing_notice', v_policy_version);

  INSERT INTO public.audit_log (college_id, actor_id, action, target_table, target_id, details)
  VALUES (
    p_college_id,
    v_profile.id,
    'student_onboarding_completed',
    'profiles',
    v_profile.id,
    jsonb_build_object(
      'verification_status', v_verification_status,
      'domain_matched', v_domain_matched,
      'policy_version', v_policy_version
    )
  );

  RETURN v_profile;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_student_onboarding(uuid, text, text, boolean, boolean, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_student_onboarding(uuid, text, text, boolean, boolean, text, text, text, text) TO authenticated;

-- Manual exception / review submission when college email cannot be matched automatically.
CREATE OR REPLACE FUNCTION public.request_manual_verification(
  p_reason text
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_profile_id uuid := public.current_profile_id();
  v_reason text := btrim(COALESCE(p_reason, ''));
  v_profile public.profiles;
BEGIN
  IF v_profile_id IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_reason) < 5 OR char_length(v_reason) > 500 THEN
    RAISE EXCEPTION 'Verification exception reason must be 5 to 500 characters' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_profile_id
    AND anonymized_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR v_profile.verification_status = 'suspended' THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  IF v_profile.verification_status = 'pending_review' THEN
    RAISE EXCEPTION 'Manual verification request is already pending review' USING ERRCODE = '22023';
  END IF;

  IF v_profile.verification_status IN ('domain_matched', 'verified') THEN
    RAISE EXCEPTION 'Account is already verified for campus access' USING ERRCODE = '22023';
  END IF;

  IF v_profile.verification_status <> 'unverified' THEN
    RAISE EXCEPTION 'Manual verification is only available for unverified accounts' USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles
  SET verification_status = 'pending_review',
      updated_at = now()
  WHERE id = v_profile_id
  RETURNING * INTO v_profile;

  INSERT INTO public.audit_log (college_id, actor_id, action, target_table, target_id, details)
  VALUES (
    v_profile.college_id,
    v_profile_id,
    'manual_verification_requested',
    'profiles',
    v_profile_id,
    jsonb_build_object('reason', v_reason)
  );

  RETURN v_profile;
END;
$$;

REVOKE ALL ON FUNCTION public.request_manual_verification(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_manual_verification(text) TO authenticated;

-- Admin / service_role manual verification decision for exception cases.
CREATE OR REPLACE FUNCTION public.review_student_verification(
  p_profile_id uuid,
  p_decision text,
  p_notes text DEFAULT ''
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_jwt_role text := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_actor_profile_id uuid := public.current_profile_id();
  v_target public.profiles;
BEGIN
  IF p_decision NOT IN ('verified', 'unverified', 'suspended') THEN
    RAISE EXCEPTION 'Invalid verification decision %', COALESCE(p_decision, 'null') USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_target
  FROM public.profiles
  WHERE id = p_profile_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target profile not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_jwt_role <> 'service_role' AND NOT public.is_college_admin(v_target.college_id) THEN
    RAISE EXCEPTION 'Admin privileges required' USING ERRCODE = '42501';
  END IF;

  IF v_target.anonymized_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot change verification status of an anonymized profile' USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles
  SET verification_status = p_decision,
      updated_at = now()
  WHERE id = v_target.id
  RETURNING * INTO v_target;

  INSERT INTO public.audit_log (college_id, actor_id, action, target_table, target_id, details)
  VALUES (
    v_target.college_id,
    v_actor_profile_id,
    'manual_verification_decided',
    'profiles',
    v_target.id,
    jsonb_build_object(
      'decision', p_decision,
      'notes', left(btrim(COALESCE(p_notes, '')), 500)
    )
  );

  RETURN v_target;
END;
$$;

REVOKE ALL ON FUNCTION public.review_student_verification(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_student_verification(uuid, text, text) TO authenticated, service_role;

-- Update authenticated student's own phone number & consent (SMS OTP deferred: phone_verified stays false).
-- Lock order: Tier 1 (profiles FOR SHARE) -> Tier 2 (profile_contacts FOR UPDATE).
CREATE OR REPLACE FUNCTION public.upsert_profile_contact(
  p_phone_e164 text,
  p_share_consented boolean
)
RETURNS public.profile_contacts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_profile_id uuid := public.current_profile_id();
  v_college_id uuid := public.current_user_college_id();
  v_profile public.profiles;
  v_existing public.profile_contacts;
  v_result public.profile_contacts;
BEGIN
  IF v_profile_id IS NULL OR v_college_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  IF p_phone_e164 IS NULL OR p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' THEN
    RAISE EXCEPTION 'Valid E.164 phone number is required' USING ERRCODE = '22023';
  END IF;

  -- Tier 1 lock on caller profile (blocks concurrent anonymization)
  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_profile_id
    AND college_id = v_college_id
    AND anonymized_at IS NULL
    AND verification_status <> 'suspended'
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  -- Tier 2 lock on contact row
  SELECT * INTO v_existing
  FROM public.profile_contacts
  WHERE user_id = v_profile_id
  FOR UPDATE;

  INSERT INTO public.profile_contacts (
    user_id,
    college_id,
    phone_e164,
    phone_verified,
    share_on_approval_consented,
    consented_at
  ) VALUES (
    v_profile_id,
    v_college_id,
    p_phone_e164,
    false,
    COALESCE(p_share_consented, false),
    CASE WHEN COALESCE(p_share_consented, false) THEN now() ELSE NULL END
  )
  ON CONFLICT (user_id) DO UPDATE
    SET phone_e164 = EXCLUDED.phone_e164,
        phone_verified = false,
        share_on_approval_consented = EXCLUDED.share_on_approval_consented,
        consented_at = CASE
          WHEN EXCLUDED.share_on_approval_consented
            THEN COALESCE(profile_contacts.consented_at, now())
          ELSE NULL
        END,
        updated_at = now()
  RETURNING * INTO v_result;

  INSERT INTO public.audit_log (college_id, actor_id, action, target_table, target_id, details)
  VALUES (
    v_college_id,
    v_profile_id,
    'profile_contact_updated',
    'profile_contacts',
    v_profile_id,
    jsonb_build_object(
      'share_on_approval_consented', v_result.share_on_approval_consented,
      'phone_changed', COALESCE(v_existing.phone_e164 IS DISTINCT FROM v_result.phone_e164, true)
    )
  );

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_profile_contact(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_profile_contact(text, boolean) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. Availability Check & Authoritative Borrowing Lifecycle RPCs
-- ---------------------------------------------------------------------------

-- Availability check enforces:
--   * No past start times beyond 5-minute clock-skew tolerance (p_start_at >= now() - interval '5 minutes')
--   * Active, non-anonymized, eligible owner in same active college
--   * College + listing duration overrides within [30m, 168h]
--   * Half-open [start, end) non-overlap against approved/active/return_requested
CREATE OR REPLACE FUNCTION public.check_listing_availability(
  p_listing_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p_start_at IS NOT NULL
    AND p_end_at IS NOT NULL
    AND p_end_at > p_start_at
    AND p_start_at >= (now() - interval '5 minutes')
    AND EXISTS (
      SELECT 1
      FROM public.listings l
      JOIN public.colleges c ON c.id = l.college_id
      JOIN public.profiles owner_p ON owner_p.id = l.owner_id AND owner_p.college_id = l.college_id
      WHERE l.id = p_listing_id
        AND l.college_id = public.current_user_college_id()
        AND public.is_active_student()
        AND l.availability_status = 'available'
        AND c.is_active = true
        AND owner_p.anonymized_at IS NULL
        AND owner_p.verification_status IN ('domain_matched', 'verified')
        AND EXTRACT(EPOCH FROM (p_end_at - p_start_at)) >=
            (GREATEST(30, COALESCE(l.min_borrow_minutes, c.min_borrow_minutes, 30)) * 60)
        AND EXTRACT(EPOCH FROM (p_end_at - p_start_at)) <=
            (LEAST(168, COALESCE(l.max_borrow_hours, c.max_borrow_hours, 168)) * 3600)
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.borrow_requests br
      WHERE br.listing_id = p_listing_id
        AND br.status IN ('approved', 'active', 'return_requested')
        AND br.booking_period && tstzrange(p_start_at, p_end_at, '[)')
    );
$$;

REVOKE ALL ON FUNCTION public.check_listing_availability(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_listing_availability(uuid, timestamptz, timestamptz) TO authenticated;

-- Lock order: Tier 1 (profiles ORDER BY id FOR SHARE) -> Tier 2 (profile_contacts FOR SHARE) -> Tier 3 (listings FOR SHARE) -> Tier 4/5 INSERT.
CREATE OR REPLACE FUNCTION public.create_borrow_request(
  p_listing_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_pickup_spot text,
  p_purpose_message text DEFAULT '',
  p_phone_sharing_consented boolean DEFAULT false
)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_borrower_id uuid := public.current_profile_id();
  v_college_id uuid := public.current_user_college_id();
  v_owner_id uuid;
  v_listing_college_id uuid;
  v_borrower_profile public.profiles;
  v_owner_profile public.profiles;
  v_listing public.listings;
  v_college public.colleges;
  v_contact public.profile_contacts;
  v_min_minutes integer;
  v_max_hours integer;
  v_duration_seconds double precision;
  v_pickup_spot text;
  v_req public.borrow_requests;
BEGIN
  IF v_borrower_id IS NULL OR v_college_id IS NULL THEN
    RAISE EXCEPTION 'Verified or domain-matched campus account required' USING ERRCODE = '42501';
  END IF;

  IF p_phone_sharing_consented IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Phone sharing consent is required to submit a borrow request' USING ERRCODE = '22023';
  END IF;

  IF p_start_at IS NULL OR p_end_at IS NULL OR p_end_at <= p_start_at THEN
    RAISE EXCEPTION 'Return timestamp must be strictly after pickup timestamp' USING ERRCODE = '22023';
  END IF;

  IF p_start_at < (now() - interval '5 minutes') THEN
    RAISE EXCEPTION 'Pickup time cannot be in the past' USING ERRCODE = '22023';
  END IF;

  -- Unlocked lookup of immutable owner_id and college_id to establish deterministic Tier 1 lock targets
  SELECT l.owner_id, l.college_id
  INTO v_owner_id, v_listing_college_id
  FROM public.listings l
  WHERE l.id = p_listing_id;

  IF NOT FOUND OR v_listing_college_id <> v_college_id THEN
    RAISE EXCEPTION 'Listing not found or unavailable' USING ERRCODE = 'P0002';
  END IF;

  IF v_owner_id = v_borrower_id THEN
    RAISE EXCEPTION 'You cannot borrow your own listing' USING ERRCODE = '22023';
  END IF;

  -- Tier 1: Lock both participant profiles deterministically by ID before any dependent check/lock
  PERFORM 1
  FROM public.profiles p
  WHERE p.id IN (v_borrower_id, v_owner_id)
  ORDER BY p.id
  FOR SHARE;

  SELECT * INTO v_borrower_profile
  FROM public.profiles
  WHERE id = v_borrower_id;

  IF NOT FOUND
     OR v_borrower_profile.anonymized_at IS NOT NULL
     OR v_borrower_profile.college_id <> v_college_id
     OR v_borrower_profile.verification_status NOT IN ('domain_matched', 'verified') THEN
    RAISE EXCEPTION 'Verified or domain-matched borrower campus account required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_owner_profile
  FROM public.profiles
  WHERE id = v_owner_id;

  IF NOT FOUND
     OR v_owner_profile.anonymized_at IS NOT NULL
     OR v_owner_profile.college_id <> v_college_id
     OR v_owner_profile.verification_status NOT IN ('domain_matched', 'verified') THEN
    RAISE EXCEPTION 'Listing owner account is not eligible or no longer active' USING ERRCODE = '22023';
  END IF;

  -- Tier 2: Lock borrower contact row and verify active sharing consent
  SELECT * INTO v_contact
  FROM public.profile_contacts
  WHERE user_id = v_borrower_id
    AND college_id = v_college_id
    AND share_on_approval_consented = true
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Saved phone contact and approval sharing consent are required' USING ERRCODE = '22023';
  END IF;

  -- Tier 3: Lock listing FOR SHARE and revalidate availability after acquiring locks
  SELECT * INTO v_listing
  FROM public.listings
  WHERE id = p_listing_id
    AND college_id = v_college_id
    AND availability_status = 'available'
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found or unavailable' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_college FROM public.colleges WHERE id = v_college_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'College is inactive or not found' USING ERRCODE = 'P0002';
  END IF;

  v_min_minutes := GREATEST(30, COALESCE(v_listing.min_borrow_minutes, v_college.min_borrow_minutes, 30));
  v_max_hours := LEAST(168, COALESCE(v_listing.max_borrow_hours, v_college.max_borrow_hours, 168));
  v_duration_seconds := EXTRACT(EPOCH FROM (p_end_at - p_start_at));

  IF v_duration_seconds < (v_min_minutes * 60) THEN
    RAISE EXCEPTION 'Borrow duration below minimum (% minutes)', v_min_minutes USING ERRCODE = '22023';
  END IF;

  IF v_duration_seconds > (v_max_hours * 3600) THEN
    RAISE EXCEPTION 'Borrow duration exceeds maximum (% hours)', v_max_hours USING ERRCODE = '22023';
  END IF;

  v_pickup_spot := btrim(COALESCE(p_pickup_spot, v_listing.pickup_spot));
  IF char_length(v_pickup_spot) < 2 OR char_length(v_pickup_spot) > 120 THEN
    RAISE EXCEPTION 'Pickup spot must be between 2 and 120 characters' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.borrow_requests br
    WHERE br.listing_id = v_listing.id
      AND br.status IN ('approved', 'active', 'return_requested')
      AND br.booking_period && tstzrange(p_start_at, p_end_at, '[)')
  ) THEN
    RAISE EXCEPTION 'Requested window overlaps an existing approved booking' USING ERRCODE = '23P01';
  END IF;

  INSERT INTO public.borrow_requests (
    college_id,
    listing_id,
    borrower_id,
    lender_id,
    requested_start_at,
    requested_end_at,
    pickup_spot,
    purpose_message,
    reported_deposit_paise,
    phone_sharing_consented,
    status
  ) VALUES (
    v_college_id,
    v_listing.id,
    v_borrower_id,
    v_owner_id,
    p_start_at,
    p_end_at,
    v_pickup_spot,
    left(btrim(COALESCE(p_purpose_message, '')), 500),
    v_listing.user_reported_deposit_paise,
    true,
    'pending'
  )
  RETURNING * INTO v_req;

  INSERT INTO public.conversations (
    borrow_request_id, college_id, borrower_id, lender_id
  ) VALUES (
    v_req.id, v_college_id, v_borrower_id, v_owner_id
  );

  INSERT INTO public.borrow_request_events (
    borrow_request_id, college_id, actor_id, event_type, from_status, to_status
  ) VALUES (
    v_req.id, v_college_id, v_borrower_id, 'created', NULL, 'pending'
  );

  INSERT INTO public.notifications (
    college_id, recipient_id, type, title, body, href, borrow_request_id
  ) VALUES (
    v_college_id,
    v_owner_id,
    'borrow_request_new',
    'New borrow request',
    COALESCE(v_borrower_profile.short_name, 'A student') || ' requested "' || left(v_listing.title, 60) || '".',
    '/account?tab=incoming',
    v_req.id
  );

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.create_borrow_request(uuid, timestamptz, timestamptz, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_borrow_request(uuid, timestamptz, timestamptz, text, text, boolean) TO authenticated;

-- Lock order: Tier 1 (profiles ORDER BY id FOR SHARE) -> Tier 2 (profile_contacts FOR SHARE) -> Tier 3 (listings FOR UPDATE) -> Tier 4 (borrow_requests FOR UPDATE).
CREATE OR REPLACE FUNCTION public.approve_borrow_request(
  p_request_id uuid
)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := public.current_profile_id();
  v_college uuid := public.current_user_college_id();
  v_listing_id uuid;
  v_borrower_id uuid;
  v_lender_id uuid;
  v_req_college_id uuid;
  v_borrower_profile public.profiles;
  v_lender_profile public.profiles;
  v_req public.borrow_requests;
BEGIN
  IF v_actor IS NULL OR v_college IS NULL THEN
    RAISE EXCEPTION 'Verified or domain-matched campus account required' USING ERRCODE = '42501';
  END IF;

  -- Unlocked lookup of immutable participants & listing_id for deterministic lock acquisition
  SELECT br.listing_id, br.borrower_id, br.lender_id, br.college_id
  INTO v_listing_id, v_borrower_id, v_lender_id, v_req_college_id
  FROM public.borrow_requests br
  WHERE br.id = p_request_id;

  IF NOT FOUND OR v_req_college_id <> v_college THEN
    RAISE EXCEPTION 'Borrow request not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_lender_id <> v_actor OR v_borrower_id = v_actor THEN
    RAISE EXCEPTION 'Only the listing owner can approve a borrower request' USING ERRCODE = '42501';
  END IF;

  -- Tier 1: Lock both participant profiles deterministically by ID
  PERFORM 1
  FROM public.profiles p
  WHERE p.id IN (v_borrower_id, v_lender_id)
  ORDER BY p.id
  FOR SHARE;

  SELECT * INTO v_lender_profile FROM public.profiles WHERE id = v_lender_id;
  IF NOT FOUND
     OR v_lender_profile.anonymized_at IS NOT NULL
     OR v_lender_profile.college_id <> v_college
     OR v_lender_profile.verification_status NOT IN ('domain_matched', 'verified') THEN
    RAISE EXCEPTION 'Verified or domain-matched owner campus account required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_borrower_profile FROM public.profiles WHERE id = v_borrower_id;
  IF NOT FOUND
     OR v_borrower_profile.anonymized_at IS NOT NULL
     OR v_borrower_profile.college_id <> v_college
     OR v_borrower_profile.verification_status NOT IN ('domain_matched', 'verified') THEN
    RAISE EXCEPTION 'Borrower account is no longer eligible or active' USING ERRCODE = '22023';
  END IF;

  -- Tier 2: Revalidate borrower phone-sharing consent under lock
  PERFORM 1
  FROM public.profile_contacts pc
  WHERE pc.user_id = v_borrower_id
    AND pc.college_id = v_college
    AND pc.share_on_approval_consented = true
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrower phone contact or approval sharing consent is no longer active' USING ERRCODE = '22023';
  END IF;

  -- Tier 3: Lock parent listing BEFORE borrow_requests (matches archive_or_delete_listing DAG order)
  PERFORM 1
  FROM public.listings l
  WHERE l.id = v_listing_id
    AND l.college_id = v_college
    AND l.availability_status = 'available'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing is not available for approval' USING ERRCODE = '22023';
  END IF;

  -- Tier 4: Lock request row and revalidate status after acquiring all locks
  SELECT * INTO v_req
  FROM public.borrow_requests
  WHERE id = p_request_id
    AND college_id = v_college
  FOR UPDATE;

  IF NOT FOUND OR v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending requests can be approved' USING ERRCODE = '22023';
  END IF;

  -- Atomic update guarded by GiST excl_borrow_no_overlap (SQLSTATE 23P01 on conflict)
  UPDATE public.borrow_requests
  SET status = 'approved',
      approved_at = now(),
      updated_at = now()
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  INSERT INTO public.borrow_request_events (
    borrow_request_id, college_id, actor_id, event_type, from_status, to_status
  ) VALUES (
    v_req.id, v_college, v_actor, 'approved', 'pending', 'approved'
  );

  INSERT INTO public.notifications (
    college_id, recipient_id, type, title, body, href, borrow_request_id
  ) VALUES (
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

CREATE OR REPLACE FUNCTION public.reject_borrow_request(
  p_request_id uuid,
  p_reason text DEFAULT ''
)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := public.current_profile_id();
  v_college uuid := public.current_user_college_id();
  v_req public.borrow_requests;
BEGIN
  IF v_actor IS NULL OR v_college IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req
  FROM public.borrow_requests
  WHERE id = p_request_id AND college_id = v_college
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.lender_id <> v_actor THEN
    RAISE EXCEPTION 'Only the listing owner can reject a request' USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending requests can be rejected' USING ERRCODE = '22023';
  END IF;

  UPDATE public.borrow_requests
  SET status = 'rejected',
      updated_at = now()
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  INSERT INTO public.borrow_request_events (
    borrow_request_id, college_id, actor_id, event_type, from_status, to_status, metadata
  ) VALUES (
    v_req.id,
    v_college,
    v_actor,
    'rejected',
    'pending',
    'rejected',
    CASE
      WHEN btrim(COALESCE(p_reason, '')) <> ''
        THEN jsonb_build_object('reason', left(btrim(p_reason), 300))
      ELSE '{}'::jsonb
    END
  );

  INSERT INTO public.notifications (
    college_id, recipient_id, type, title, body, href, borrow_request_id
  ) VALUES (
    v_college,
    v_req.borrower_id,
    'borrow_request_rejected',
    'Borrow request declined',
    'Your borrow request was declined by the owner. Chat history remains read-only.',
    '/account?tab=borrow-requests',
    v_req.id
  );

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.reject_borrow_request(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_borrow_request(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_borrow_request(
  p_request_id uuid,
  p_reason text DEFAULT ''
)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := public.current_profile_id();
  v_college uuid := public.current_user_college_id();
  v_req public.borrow_requests;
  v_prev_status text;
  v_peer uuid;
BEGIN
  IF v_actor IS NULL OR v_college IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req
  FROM public.borrow_requests
  WHERE id = p_request_id AND college_id = v_college
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found' USING ERRCODE = 'P0002';
  END IF;

  v_prev_status := v_req.status;

  IF v_prev_status = 'pending' THEN
    IF v_req.borrower_id <> v_actor THEN
      RAISE EXCEPTION 'Only the borrower can cancel a pending request' USING ERRCODE = '42501';
    END IF;
    v_peer := v_req.lender_id;
  ELSIF v_prev_status = 'approved' THEN
    IF v_actor = v_req.borrower_id THEN
      v_peer := v_req.lender_id;
    ELSIF v_actor = v_req.lender_id THEN
      v_peer := v_req.borrower_id;
    ELSE
      RAISE EXCEPTION 'Not a participant on this borrow request' USING ERRCODE = '42501';
    END IF;
  ELSE
    RAISE EXCEPTION 'Requests in status % cannot be cancelled', v_prev_status USING ERRCODE = '22023';
  END IF;

  UPDATE public.borrow_requests
  SET status = 'cancelled',
      updated_at = now()
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  INSERT INTO public.borrow_request_events (
    borrow_request_id, college_id, actor_id, event_type, from_status, to_status, metadata
  ) VALUES (
    v_req.id,
    v_college,
    v_actor,
    'cancelled',
    v_prev_status,
    'cancelled',
    CASE
      WHEN btrim(COALESCE(p_reason, '')) <> ''
        THEN jsonb_build_object('reason', left(btrim(p_reason), 300))
      ELSE '{}'::jsonb
    END
  );

  INSERT INTO public.notifications (
    college_id, recipient_id, type, title, body, href, borrow_request_id
  ) VALUES (
    v_college,
    v_peer,
    'borrow_request_cancelled',
    'Borrow request cancelled',
    'An open borrow request was cancelled prior to handover.',
    '/account?tab=activity',
    v_req.id
  );

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_borrow_request(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_borrow_request(uuid, text) TO authenticated;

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
  v_actor uuid := public.current_profile_id();
  v_college uuid := public.current_user_college_id();
  v_req public.borrow_requests;
  v_role text;
  v_peer uuid;
  v_confirmation_id uuid;
  v_confirm_count int;
  v_trimmed_evidence text := NULLIF(btrim(COALESCE(p_evidence_path, '')), '');
  v_safe_path_regex text;
BEGIN
  IF v_actor IS NULL OR v_college IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  IF p_condition NOT IN ('Brand New', 'Like New', 'Good Condition', 'Fair') THEN
    RAISE EXCEPTION 'Invalid item condition' USING ERRCODE = '22023';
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

  -- Strictly reject path traversal (`..`), nested subdirectories, and non-image extensions
  IF v_trimmed_evidence IS NOT NULL THEN
    v_safe_path_regex := '^' || v_college::text || '/' || v_req.id::text || '/' || v_actor::text
      || '/[A-Za-z0-9][A-Za-z0-9_-]{0,127}\.(jpg|jpeg|png|webp)$';
    IF v_trimmed_evidence ~ '\.\.' OR v_trimmed_evidence !~ v_safe_path_regex THEN
      RAISE EXCEPTION 'Invalid evidence image path' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.pickup_confirmations (
    borrow_request_id, college_id, confirmer_role, confirmed_by_id
  ) VALUES (
    v_req.id, v_college, v_role, v_actor
  )
  ON CONFLICT (borrow_request_id, confirmer_role) DO NOTHING
  RETURNING id INTO v_confirmation_id;

  -- Idempotent return if this participant already confirmed pickup
  IF v_confirmation_id IS NULL THEN
    RETURN v_req;
  END IF;

  INSERT INTO public.condition_reports (
    borrow_request_id, college_id, reported_by_id, stage, observed_condition, notes, evidence_image_path
  ) VALUES (
    v_req.id,
    v_college,
    v_actor,
    'handover',
    p_condition,
    left(btrim(COALESCE(p_notes, '')), 500),
    v_trimmed_evidence
  )
  ON CONFLICT (borrow_request_id, stage, reported_by_id) DO NOTHING;

  INSERT INTO public.borrow_request_events (
    borrow_request_id, college_id, actor_id, event_type, from_status, to_status
  ) VALUES (
    v_req.id,
    v_college,
    v_actor,
    CASE WHEN v_role = 'borrower' THEN 'pickup_confirmed_borrower' ELSE 'pickup_confirmed_lender' END,
    'approved',
    'approved'
  );

  SELECT count(*) INTO v_confirm_count
  FROM public.pickup_confirmations
  WHERE borrow_request_id = v_req.id;

  IF v_confirm_count = 2 THEN
    UPDATE public.borrow_requests
    SET status = 'active',
        pickup_completed_at = now(),
        updated_at = now()
    WHERE id = v_req.id
    RETURNING * INTO v_req;

    INSERT INTO public.borrow_request_events (
      borrow_request_id, college_id, actor_id, event_type, from_status, to_status
    ) VALUES (
      v_req.id, v_college, v_actor, 'activated', 'approved', 'active'
    );
  END IF;

  INSERT INTO public.notifications (
    college_id, recipient_id, type, title, body, href, borrow_request_id
  ) VALUES (
    v_college,
    v_peer,
    'pickup_confirmed',
    CASE WHEN v_confirm_count = 2 THEN 'Pickup handover completed' ELSE 'Pickup confirmation recorded' END,
    CASE WHEN v_confirm_count = 2 THEN 'Both parties confirmed handover. The loan is now active.' ELSE 'Your peer confirmed handover. Confirm your side at meetup.' END,
    '/account?tab=active',
    v_req.id
  );

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_borrow_pickup(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_borrow_pickup(uuid, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_borrow_return(
  p_request_id uuid,
  p_condition text DEFAULT NULL,
  p_notes text DEFAULT '',
  p_evidence_path text DEFAULT NULL
)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := public.current_profile_id();
  v_college uuid := public.current_user_college_id();
  v_req public.borrow_requests;
  v_trimmed_evidence text := NULLIF(btrim(COALESCE(p_evidence_path, '')), '');
  v_safe_path_regex text;
BEGIN
  IF v_actor IS NULL OR v_college IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req
  FROM public.borrow_requests
  WHERE id = p_request_id AND college_id = v_college
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.borrower_id <> v_actor THEN
    RAISE EXCEPTION 'Only the borrower can initiate item return' USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'active' THEN
    RAISE EXCEPTION 'Return can only be requested when loan is active' USING ERRCODE = '22023';
  END IF;

  IF v_trimmed_evidence IS NOT NULL THEN
    v_safe_path_regex := '^' || v_college::text || '/' || v_req.id::text || '/' || v_actor::text
      || '/[A-Za-z0-9][A-Za-z0-9_-]{0,127}\.(jpg|jpeg|png|webp)$';
    IF v_trimmed_evidence ~ '\.\.' OR v_trimmed_evidence !~ v_safe_path_regex THEN
      RAISE EXCEPTION 'Invalid evidence image path' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_condition IS NOT NULL THEN
    IF p_condition NOT IN ('Brand New', 'Like New', 'Good Condition', 'Fair') THEN
      RAISE EXCEPTION 'Invalid item condition' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.condition_reports (
      borrow_request_id, college_id, reported_by_id, stage, observed_condition, notes, evidence_image_path
    ) VALUES (
      v_req.id,
      v_college,
      v_actor,
      'return',
      p_condition,
      left(btrim(COALESCE(p_notes, '')), 500),
      v_trimmed_evidence
    )
    ON CONFLICT (borrow_request_id, stage, reported_by_id) DO UPDATE
      SET observed_condition = EXCLUDED.observed_condition,
          notes = EXCLUDED.notes,
          evidence_image_path = EXCLUDED.evidence_image_path;
  END IF;

  UPDATE public.borrow_requests
  SET status = 'return_requested',
      return_requested_at = now(),
      updated_at = now()
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  INSERT INTO public.borrow_request_events (
    borrow_request_id, college_id, actor_id, event_type, from_status, to_status
  ) VALUES (
    v_req.id, v_college, v_actor, 'return_requested', 'active', 'return_requested'
  );

  INSERT INTO public.notifications (
    college_id, recipient_id, type, title, body, href, borrow_request_id
  ) VALUES (
    v_college,
    v_req.lender_id,
    'return_requested',
    'Return requested',
    'Borrower marked the item ready for return. Please confirm receipt once handed back.',
    '/account?tab=incoming',
    v_req.id
  );

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.request_borrow_return(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_borrow_return(uuid, text, text, text) TO authenticated;

-- Lock order: Tier 1 (profiles ORDER BY id FOR UPDATE) -> Tier 4 (borrow_requests FOR UPDATE).
CREATE OR REPLACE FUNCTION public.confirm_borrow_return(
  p_request_id uuid
)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := public.current_profile_id();
  v_college uuid := public.current_user_college_id();
  v_borrower_id uuid;
  v_lender_id uuid;
  v_req_college_id uuid;
  v_req public.borrow_requests;
  v_first_profile_id uuid;
  v_second_profile_id uuid;
BEGIN
  IF v_actor IS NULL OR v_college IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  SELECT br.borrower_id, br.lender_id, br.college_id
  INTO v_borrower_id, v_lender_id, v_req_college_id
  FROM public.borrow_requests br
  WHERE br.id = p_request_id;

  IF NOT FOUND OR v_req_college_id <> v_college THEN
    RAISE EXCEPTION 'Borrow request not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_lender_id <> v_actor THEN
    RAISE EXCEPTION 'Only the listing owner can confirm item return' USING ERRCODE = '42501';
  END IF;

  -- Tier 1: Lock both participant profiles deterministically by ID before Tier 4
  PERFORM 1
  FROM public.profiles p
  WHERE p.id IN (v_borrower_id, v_lender_id)
  ORDER BY p.id
  FOR UPDATE;

  -- Tier 4: Lock borrow request row
  SELECT * INTO v_req
  FROM public.borrow_requests
  WHERE id = p_request_id AND college_id = v_college
  FOR UPDATE;

  IF NOT FOUND OR v_req.status <> 'return_requested' THEN
    RAISE EXCEPTION 'Return confirmation requires return_requested status' USING ERRCODE = '22023';
  END IF;

  UPDATE public.borrow_requests
  SET status = 'completed',
      completed_at = now(),
      updated_at = now()
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  -- Deterministic sequential updates by UUID
  v_first_profile_id := LEAST(v_req.borrower_id, v_req.lender_id);
  v_second_profile_id := GREATEST(v_req.borrower_id, v_req.lender_id);

  UPDATE public.profiles
  SET completed_handovers = completed_handovers + 1,
      updated_at = now()
  WHERE id = v_first_profile_id AND college_id = v_college;

  IF v_second_profile_id <> v_first_profile_id THEN
    UPDATE public.profiles
    SET completed_handovers = completed_handovers + 1,
        updated_at = now()
    WHERE id = v_second_profile_id AND college_id = v_college;
  END IF;

  INSERT INTO public.borrow_request_events (
    borrow_request_id, college_id, actor_id, event_type, from_status, to_status
  ) VALUES (
    v_req.id, v_college, v_actor, 'return_confirmed_lender', 'return_requested', 'completed'
  );

  INSERT INTO public.notifications (
    college_id, recipient_id, type, title, body, href, borrow_request_id
  ) VALUES (
    v_college,
    v_req.borrower_id,
    'item_returned',
    'Borrow completed',
    'The owner confirmed item return. Contact numbers remain available for 48 hours and then lock automatically.',
    '/account?tab=completed',
    v_req.id
  );

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_borrow_return(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_borrow_return(uuid) TO authenticated;

-- Lock order: Tier 1 (owner profile FOR SHARE) -> Tier 3 (listings FOR UPDATE) -> Tier 4 (borrow_requests ORDER BY id FOR UPDATE).
CREATE OR REPLACE FUNCTION public.archive_or_delete_listing(
  p_listing_id uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := public.current_profile_id();
  v_college uuid := public.current_user_college_id();
  v_owner_id uuid;
  v_listing_college_id uuid;
  v_listing public.listings;
  v_pending_req record;
  v_has_history boolean;
BEGIN
  IF v_actor IS NULL OR v_college IS NULL THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  SELECT l.owner_id, l.college_id
  INTO v_owner_id, v_listing_college_id
  FROM public.listings l
  WHERE l.id = p_listing_id;

  IF NOT FOUND OR v_listing_college_id <> v_college THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_owner_id <> v_actor THEN
    RAISE EXCEPTION 'Only the listing owner can archive or delete this listing' USING ERRCODE = '42501';
  END IF;

  -- Tier 1: Lock owner profile FOR SHARE (serializes cleanly against anonymize_user_account)
  PERFORM 1
  FROM public.profiles p
  WHERE p.id = v_actor
    AND p.college_id = v_college
    AND p.anonymized_at IS NULL
    AND p.verification_status <> 'suspended'
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  -- Tier 3: Lock listing BEFORE borrow_requests (matches approve_borrow_request DAG order)
  SELECT * INTO v_listing
  FROM public.listings
  WHERE id = p_listing_id AND college_id = v_college
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;

  -- Tier 4: Lock all borrow_requests rows on this listing deterministically by ID
  PERFORM id
  FROM public.borrow_requests br
  WHERE br.listing_id = v_listing.id
  ORDER BY br.id
  FOR UPDATE;

  IF EXISTS (
    SELECT 1
    FROM public.borrow_requests br
    WHERE br.listing_id = v_listing.id
      AND br.status IN ('approved', 'active', 'return_requested')
  ) THEN
    RAISE EXCEPTION 'Cannot remove or archive listing with active or approved borrowings' USING ERRCODE = '22023';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.borrow_requests br WHERE br.listing_id = v_listing.id
  ) INTO v_has_history;

  IF NOT v_has_history THEN
    DELETE FROM public.listings WHERE id = v_listing.id;
    RETURN 'deleted';
  END IF;

  -- Cancel open pending requests deterministically before archiving
  FOR v_pending_req IN
    SELECT *
    FROM public.borrow_requests
    WHERE listing_id = v_listing.id
      AND status = 'pending'
    ORDER BY id
  LOOP
    UPDATE public.borrow_requests
    SET status = 'cancelled',
        updated_at = now()
    WHERE id = v_pending_req.id;

    INSERT INTO public.borrow_request_events (
      borrow_request_id, college_id, actor_id, event_type, from_status, to_status, metadata
    ) VALUES (
      v_pending_req.id, v_college, v_actor, 'cancelled', 'pending', 'cancelled',
      jsonb_build_object('reason', 'listing_archived')
    );

    INSERT INTO public.notifications (
      college_id, recipient_id, type, title, body, href, borrow_request_id
    ) VALUES (
      v_college,
      v_pending_req.borrower_id,
      'borrow_request_cancelled',
      'Listing archived',
      'A pending borrow request was cancelled because the owner archived the listing.',
      '/account?tab=activity',
      v_pending_req.id
    );
  END LOOP;

  UPDATE public.listings
  SET availability_status = 'archived',
      updated_at = now()
  WHERE id = v_listing.id;

  RETURN 'archived';
END;
$$;

REVOKE ALL ON FUNCTION public.archive_or_delete_listing(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_or_delete_listing(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. In-App 1:1 Request-Scoped Messaging RPCs
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.send_borrow_message(
  p_conversation_id uuid,
  p_body text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := public.current_profile_id();
  v_college_id uuid := public.current_user_college_id();
  v_trimmed text := btrim(COALESCE(p_body, ''));
  v_conv public.conversations%ROWTYPE;
  v_req public.borrow_requests%ROWTYPE;
  v_recipient_id uuid;
  v_sender_short_name text;
  v_item_title text;
  v_message_id uuid;
  v_recent_unread boolean;
BEGIN
  IF v_uid IS NULL OR v_college_id IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_trimmed) < 1 OR char_length(v_trimmed) > 1000 THEN
    RAISE EXCEPTION 'Message body must be 1 to 1000 characters' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_conv
  FROM public.conversations c
  WHERE c.id = p_conversation_id
    AND c.college_id = v_college_id
    AND (c.borrower_id = v_uid OR c.lender_id = v_uid);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversation not found or access denied' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req
  FROM public.borrow_requests br
  WHERE br.id = v_conv.borrow_request_id
    AND br.college_id = v_college_id
  FOR SHARE;

  IF NOT FOUND OR v_req.status NOT IN ('pending', 'approved', 'active', 'return_requested') THEN
    RAISE EXCEPTION 'Conversation is read-only for status %', COALESCE(v_req.status, 'unknown') USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.messages (conversation_id, college_id, sender_id, body)
  VALUES (v_conv.id, v_college_id, v_uid, v_trimmed)
  RETURNING id INTO v_message_id;

  UPDATE public.conversations
  SET last_message_at = now(),
      last_message_preview = left(v_trimmed, 120)
  WHERE id = v_conv.id;

  INSERT INTO public.conversation_reads (conversation_id, college_id, user_id, last_read_message_id, last_read_at)
  VALUES (v_conv.id, v_college_id, v_uid, v_message_id, now())
  ON CONFLICT (conversation_id, user_id) DO UPDATE
    SET last_read_message_id = EXCLUDED.last_read_message_id,
        last_read_at = EXCLUDED.last_read_at;

  v_recipient_id := CASE WHEN v_uid = v_conv.borrower_id THEN v_conv.lender_id ELSE v_conv.borrower_id END;

  SELECT EXISTS (
    SELECT 1
    FROM public.notifications n
    WHERE n.recipient_id = v_recipient_id
      AND n.college_id = v_college_id
      AND n.borrow_request_id = v_req.id
      AND n.type = 'chat_message_new'
      AND n.is_read = false
      AND n.created_at > now() - interval '5 minutes'
  ) INTO v_recent_unread;

  IF NOT v_recent_unread THEN
    SELECT short_name INTO v_sender_short_name FROM public.profiles WHERE id = v_uid;
    SELECT title INTO v_item_title FROM public.listings WHERE id = v_req.listing_id;

    INSERT INTO public.notifications (
      college_id, recipient_id, borrow_request_id, type, title, body, href
    ) VALUES (
      v_college_id,
      v_recipient_id,
      v_req.id,
      'chat_message_new',
      'New message from ' || COALESCE(v_sender_short_name, 'Campus member'),
      'Regarding "' || left(COALESCE(v_item_title, 'borrowed item'), 60) || '"',
      '/account?tab=activity&request=' || v_req.id::text
    );
  END IF;

  RETURN v_message_id;
END;
$$;

REVOKE ALL ON FUNCTION public.send_borrow_message(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_borrow_message(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_conversation_read(
  p_conversation_id uuid,
  p_last_read_message_id uuid DEFAULT NULL
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := public.current_profile_id();
  v_college_id uuid := public.current_user_college_id();
  v_conv public.conversations;
  v_target_msg_id uuid := p_last_read_message_id;
  v_read_at timestamptz := now();
BEGIN
  IF v_uid IS NULL OR v_college_id IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_conv
  FROM public.conversations c
  WHERE c.id = p_conversation_id
    AND c.college_id = v_college_id
    AND (c.borrower_id = v_uid OR c.lender_id = v_uid);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversation not found or access denied' USING ERRCODE = '42501';
  END IF;

  IF v_target_msg_id IS NOT NULL THEN
    PERFORM 1
    FROM public.messages m
    WHERE m.id = v_target_msg_id
      AND m.conversation_id = v_conv.id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Message does not belong to conversation' USING ERRCODE = '22023';
    END IF;
  ELSE
    SELECT m.id INTO v_target_msg_id
    FROM public.messages m
    WHERE m.conversation_id = v_conv.id
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT 1;
  END IF;

  INSERT INTO public.conversation_reads (conversation_id, user_id, college_id, last_read_message_id, last_read_at)
  VALUES (v_conv.id, v_uid, v_college_id, v_target_msg_id, v_read_at)
  ON CONFLICT (conversation_id, user_id) DO UPDATE
    SET last_read_message_id = COALESCE(EXCLUDED.last_read_message_id, conversation_reads.last_read_message_id),
        last_read_at = GREATEST(conversation_reads.last_read_at, EXCLUDED.last_read_at);

  RETURN v_read_at;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_conversation_read(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_conversation_thread(
  p_conversation_id uuid,
  p_limit int DEFAULT 100
)
RETURNS TABLE (
  id uuid,
  sender_id uuid,
  body text,
  created_at timestamptz,
  is_read_by_peer boolean
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  WITH caller AS (
    SELECT
      public.current_profile_id() AS me,
      public.current_user_college_id() AS my_college,
      public.is_active_student() AS active
  ),
  allowed_conv AS (
    SELECT c.id, c.college_id, caller.me,
           CASE WHEN c.borrower_id = caller.me THEN c.lender_id ELSE c.borrower_id END AS peer_id
    FROM public.conversations c
    CROSS JOIN caller
    WHERE c.id = p_conversation_id
      AND caller.active = true
      AND c.college_id = caller.my_college
      AND (c.borrower_id = caller.me OR c.lender_id = caller.me)
  ),
  peer_cursor AS (
    SELECT cr.last_read_at
    FROM public.conversation_reads cr
    JOIN allowed_conv ac ON ac.id = cr.conversation_id AND ac.peer_id = cr.user_id
  )
  SELECT m.id,
         m.sender_id,
         m.body,
         m.created_at,
         CASE
           WHEN m.sender_id = ac.me
             THEN COALESCE(m.created_at <= (SELECT last_read_at FROM peer_cursor), false)
           ELSE false
         END AS is_read_by_peer
  FROM public.messages m
  JOIN allowed_conv ac ON ac.id = m.conversation_id AND ac.college_id = m.college_id
  ORDER BY m.created_at ASC, m.id ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);
$$;

REVOKE ALL ON FUNCTION public.get_conversation_thread(uuid, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_conversation_thread(uuid, int) TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. Scheduled Cron & Admin Reconciliation Foundations (service_role only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.run_overdue_check()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_jwt_role text := NULLIF(btrim(COALESCE(current_setting('request.jwt.claim.role', true), '')), '');
  v_req record;
  v_overdue_flagged_count int := 0;
  v_no_show_cancelled_count int := 0;
  v_escalated_count int := 0;
BEGIN
  -- Enforce caller role (session_user/JWT claim, NOT current_user which is always owner inside SECURITY DEFINER)
  IF NOT (
    v_jwt_role = 'service_role'
    OR (v_jwt_role IS NULL AND session_user IN ('postgres', 'supabase_admin'))
  ) THEN
    RAISE EXCEPTION 'run_overdue_check is restricted to service_role' USING ERRCODE = '42501';
  END IF;

  -- 1. Flag and notify overdue active/return_requested borrowings (deduplicated per 24h)
  FOR v_req IN
    SELECT *
    FROM public.borrow_requests br
    WHERE br.status IN ('active', 'return_requested')
      AND now() > br.requested_end_at
      AND (br.overdue_notified_at IS NULL OR br.overdue_notified_at < now() - interval '24 hours')
    FOR UPDATE SKIP LOCKED
  LOOP
    IF v_req.overdue_notified_at IS NULL THEN
      INSERT INTO public.borrow_request_events (
        borrow_request_id, college_id, actor_id, event_type, from_status, to_status
      ) VALUES (
        v_req.id, v_req.college_id, NULL, 'overdue_flagged', v_req.status, v_req.status
      );
    END IF;

    UPDATE public.borrow_requests
    SET overdue_notified_at = now(),
        updated_at = now()
    WHERE id = v_req.id;

    INSERT INTO public.notifications (
      college_id, recipient_id, type, title, body, href, borrow_request_id
    ) VALUES
      (
        v_req.college_id,
        v_req.borrower_id,
        'overdue_reminder',
        'Borrow return overdue',
        'Your scheduled return time has passed. Please return the item and request return confirmation.',
        '/account?tab=active',
        v_req.id
      ),
      (
        v_req.college_id,
        v_req.lender_id,
        'overdue_reminder',
        'Borrowed item overdue',
        'A borrowed item has passed its expected return time.',
        '/account?tab=incoming',
        v_req.id
      );

    IF v_req.status = 'return_requested'
       AND v_req.return_requested_at IS NOT NULL
       AND now() > (v_req.return_requested_at + interval '48 hours')
       AND NOT EXISTS (
         SELECT 1
         FROM public.audit_log al
         WHERE al.target_table = 'borrow_requests'
           AND al.target_id = v_req.id
           AND al.action = 'unresponsive_owner_return_escalated'
       ) THEN
      INSERT INTO public.audit_log (
        college_id, actor_id, action, target_table, target_id, details
      ) VALUES (
        v_req.college_id,
        NULL,
        'unresponsive_owner_return_escalated',
        'borrow_requests',
        v_req.id,
        jsonb_build_object('return_requested_at', v_req.return_requested_at)
      );
      v_escalated_count := v_escalated_count + 1;
    END IF;

    v_overdue_flagged_count := v_overdue_flagged_count + 1;
  END LOOP;

  -- 2. Expire approved requests where booking window ended without dual pickup completion
  FOR v_req IN
    SELECT br.*
    FROM public.borrow_requests br
    WHERE br.status = 'approved'
      AND now() > br.requested_end_at
      AND (
        SELECT count(*)
        FROM public.pickup_confirmations pc
        WHERE pc.borrow_request_id = br.id
      ) < 2
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.borrow_requests
    SET status = 'cancelled',
        updated_at = now()
    WHERE id = v_req.id;

    INSERT INTO public.borrow_request_events (
      borrow_request_id, college_id, actor_id, event_type, from_status, to_status
    ) VALUES (
      v_req.id, v_req.college_id, NULL, 'no_show_expired', 'approved', 'cancelled'
    );

    INSERT INTO public.notifications (
      college_id, recipient_id, type, title, body, href, borrow_request_id
    ) VALUES
      (
        v_req.college_id,
        v_req.borrower_id,
        'borrow_request_cancelled',
        'Approved pickup expired',
        'This booking was cancelled automatically because pickup confirmation was not completed within the booking window.',
        '/account?tab=activity',
        v_req.id
      ),
      (
        v_req.college_id,
        v_req.lender_id,
        'borrow_request_cancelled',
        'Approved pickup expired',
        'This booking was cancelled automatically because pickup confirmation was not completed within the booking window.',
        '/account?tab=activity',
        v_req.id
      );

    v_no_show_cancelled_count := v_no_show_cancelled_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'overdue_notified', v_overdue_flagged_count,
    'no_show_expired', v_no_show_cancelled_count,
    'return_escalated', v_escalated_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.run_overdue_check() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_overdue_check() TO service_role;

-- Reconciliation check: identifies profiles whose auth_user_id was set NULL out-of-order without anonymization.
CREATE OR REPLACE FUNCTION public.list_orphaned_unscrubbed_profiles()
RETURNS TABLE (
  id uuid,
  college_id uuid,
  verification_status text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_jwt_role text := NULLIF(btrim(COALESCE(current_setting('request.jwt.claim.role', true), '')), '');
BEGIN
  IF NOT (
    v_jwt_role = 'service_role'
    OR (v_jwt_role IS NULL AND session_user IN ('postgres', 'supabase_admin'))
  ) THEN
    RAISE EXCEPTION 'list_orphaned_unscrubbed_profiles is restricted to service_role' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT p.id, p.college_id, p.verification_status, p.created_at, p.updated_at
  FROM public.profiles p
  WHERE p.auth_user_id IS NULL
    AND p.anonymized_at IS NULL
  ORDER BY p.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_orphaned_unscrubbed_profiles() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_orphaned_unscrubbed_profiles() TO service_role;

-- ---------------------------------------------------------------------------
-- 5. FK-Safe Account Anonymization RPC (Resolves auth.users FK Conflict)
-- ---------------------------------------------------------------------------
-- Trusted server-side workflow required:
--   1) Next.js Server Action / Route Handler verifies caller session (self or scoped college_admin)
--   2) Server calls anonymize_user_account(...) exclusively using service_role
--   3) Confirm success and inspect detached_auth_user_id
--   4) Only then call supabase.auth.admin.deleteUser(detached_auth_user_id) via Admin API (never delete auth.users in SQL)
-- Lock order: Tier 1 (profiles FOR UPDATE) -> Tier 2 (profile_contacts FOR UPDATE)
--          -> Tier 3 (listings ORDER BY id FOR UPDATE) -> Tier 4 (borrow_requests ORDER BY id FOR UPDATE).
CREATE OR REPLACE FUNCTION public.anonymize_user_account(
  p_target_profile_id uuid,
  p_reason text DEFAULT 'user_requested'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_jwt_role text := NULLIF(btrim(COALESCE(current_setting('request.jwt.claim.role', true), '')), '');
  v_is_trusted_service boolean := (
    v_jwt_role = 'service_role'
    OR (v_jwt_role IS NULL AND session_user IN ('postgres', 'supabase_admin'))
  );
  v_target_id uuid;
  v_target public.profiles;
  v_detached_auth_user_id uuid;
  v_old_avatar_path text;
  v_pending_req record;
  v_peer uuid;
BEGIN
  IF NOT v_is_trusted_service THEN
    RAISE EXCEPTION 'anonymize_user_account is restricted to service_role' USING ERRCODE = '42501';
  END IF;

  IF p_target_profile_id IS NULL THEN
    RAISE EXCEPTION 'Target profile ID is required' USING ERRCODE = '22023';
  END IF;

  v_target_id := p_target_profile_id;

  -- Tier 1: Lock target profile first to block concurrent onboarding/requests/approvals
  SELECT * INTO v_target
  FROM public.profiles
  WHERE id = v_target_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target profile not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_target.anonymized_at IS NOT NULL THEN
    RAISE EXCEPTION 'Account has already been anonymized' USING ERRCODE = '22023';
  END IF;

  -- Tier 2: Lock contact row
  PERFORM 1
  FROM public.profile_contacts pc
  WHERE pc.user_id = v_target_id
  FOR UPDATE;

  -- Tier 3: Lock all owned listings deterministically
  PERFORM id
  FROM public.listings l
  WHERE l.owner_id = v_target_id
  ORDER BY l.id
  FOR UPDATE;

  -- Tier 4: Lock ALL related borrow_requests deterministically BEFORE checking blocking statuses
  PERFORM id
  FROM public.borrow_requests br
  WHERE br.borrower_id = v_target_id OR br.lender_id = v_target_id
  ORDER BY br.id
  FOR UPDATE;

  -- Re-check blocking statuses AFTER holding all Tier 1-4 locks
  IF EXISTS (
    SELECT 1
    FROM public.borrow_requests br
    WHERE (br.borrower_id = v_target_id OR br.lender_id = v_target_id)
      AND br.status IN ('approved', 'active', 'return_requested')
  ) THEN
    RAISE EXCEPTION 'Resolve or cancel all approved, active, or pending-return borrowings before deleting your account'
      USING ERRCODE = '22023';
  END IF;

  -- Cancel open pending requests deterministically so peers are notified without exposing name
  FOR v_pending_req IN
    SELECT *
    FROM public.borrow_requests br
    WHERE (br.borrower_id = v_target_id OR br.lender_id = v_target_id)
      AND br.status = 'pending'
    ORDER BY br.id
  LOOP
    v_peer := CASE
      WHEN v_pending_req.borrower_id = v_target_id THEN v_pending_req.lender_id
      ELSE v_pending_req.borrower_id
    END;

    UPDATE public.borrow_requests
    SET status = 'cancelled',
        updated_at = now()
    WHERE id = v_pending_req.id;

    INSERT INTO public.borrow_request_events (
      borrow_request_id, college_id, actor_id, event_type, from_status, to_status, metadata
    ) VALUES (
      v_pending_req.id, v_pending_req.college_id, v_target_id, 'cancelled', 'pending', 'cancelled',
      jsonb_build_object('reason', 'account_anonymized')
    );

    INSERT INTO public.notifications (
      college_id, recipient_id, type, title, body, href, borrow_request_id
    ) VALUES (
      v_pending_req.college_id,
      v_peer,
      'borrow_request_cancelled',
      'Borrow request cancelled',
      'A pending borrow request was cancelled because the other account was closed.',
      '/account?tab=activity',
      v_pending_req.id
    );
  END LOOP;

  -- Archive listings instead of deleting historical references
  UPDATE public.listings
  SET availability_status = 'archived',
      updated_at = now()
  WHERE owner_id = v_target_id
    AND availability_status <> 'archived';

  -- Remove PII contact and target user's personal workspace data
  DELETE FROM public.profile_contacts WHERE user_id = v_target_id;
  DELETE FROM public.saved_items WHERE user_id = v_target_id;
  DELETE FROM public.notifications WHERE recipient_id = v_target_id;
  DELETE FROM public.notification_preferences WHERE user_id = v_target_id;

  -- Scrub cached short_name from peer notifications tied to this user's 1:1 requests
  UPDATE public.notifications n
  SET title = CASE
        WHEN n.type = 'chat_message_new' THEN 'New message from Former Student'
        ELSE n.title
      END,
      body = CASE
        WHEN n.type = 'borrow_request_new' THEN 'Former Student requested your item.'
        ELSE n.body
      END
  FROM public.borrow_requests br
  WHERE n.borrow_request_id = br.id
    AND n.recipient_id <> v_target_id
    AND (
      (n.type = 'chat_message_new' AND (br.borrower_id = v_target_id OR br.lender_id = v_target_id))
      OR (n.type = 'borrow_request_new' AND br.borrower_id = v_target_id)
    );

  -- Redact user-submitted manual verification free-text reason in audit_log
  UPDATE public.audit_log
  SET details = jsonb_build_object('redacted', true, 'redacted_at', now())
  WHERE actor_id = v_target_id
    AND action = 'manual_verification_requested';

  v_detached_auth_user_id := v_target.auth_user_id;
  v_old_avatar_path := v_target.avatar_path;

  -- Scrub personal identity fields and detach auth_user_id before auth.users deletion
  UPDATE public.profiles
  SET full_name = 'Former Student',
      short_name = 'Former Student',
      initials = 'FS',
      college_email = 'anonymized+' || v_target_id::text || '@redacted.invalid',
      department = '',
      year_of_study = '',
      campus_zone = '',
      bio = '',
      avatar_path = NULL,
      verification_status = 'suspended',
      anonymized_at = now(),
      auth_user_id = NULL,
      updated_at = now()
  WHERE id = v_target_id;

  INSERT INTO public.audit_log (
    college_id, actor_id, action, target_table, target_id, details
  ) VALUES (
    v_target.college_id,
    NULL,
    'account_anonymized',
    'profiles',
    v_target_id,
    jsonb_build_object(
      'reason', left(btrim(COALESCE(p_reason, 'user_requested')), 200),
      'had_auth_user', v_detached_auth_user_id IS NOT NULL,
      'avatar_path_to_purge', v_old_avatar_path
    )
  );

  RETURN jsonb_build_object(
    'anonymized_profile_id', v_target_id,
    'detached_auth_user_id', v_detached_auth_user_id,
    'avatar_path_to_purge', v_old_avatar_path
  );
END;
$$;

REVOKE ALL ON FUNCTION public.anonymize_user_account(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.anonymize_user_account(uuid, text) TO service_role;
