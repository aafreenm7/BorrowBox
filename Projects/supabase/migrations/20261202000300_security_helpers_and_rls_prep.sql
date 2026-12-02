-- BorrowBox Stage 5A Migration 000300
-- Security helper functions and Stage 5B RLS preparation (default-deny posture until Stage 5B policies)

-- Resolve current authenticated user's active (non-anonymized) domain profile UUID.
-- While active, profiles.id equals auth.users.id; once anonymized, auth_user_id is NULL.
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT id
  FROM public.profiles
  WHERE auth_user_id = auth.uid()
    AND anonymized_at IS NULL;
$$;

REVOKE ALL ON FUNCTION public.current_profile_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_profile_id() TO authenticated;

-- Resolve caller's college_id only if account is non-suspended and non-anonymized.
CREATE OR REPLACE FUNCTION public.current_user_college_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT college_id
  FROM public.profiles
  WHERE auth_user_id = auth.uid()
    AND verification_status <> 'suspended'
    AND anonymized_at IS NULL;
$$;

REVOKE ALL ON FUNCTION public.current_user_college_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_college_id() TO authenticated;

-- True when caller holds an active, non-suspended, non-anonymized profile.
CREATE OR REPLACE FUNCTION public.is_active_student()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE auth_user_id = auth.uid()
      AND verification_status <> 'suspended'
      AND anonymized_at IS NULL
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_student() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_student() TO authenticated;

-- True only when caller is verified via college email-domain matching OR approved manual review.
CREATE OR REPLACE FUNCTION public.is_eligible_student()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE auth_user_id = auth.uid()
      AND anonymized_at IS NULL
      AND verification_status IN ('domain_matched', 'verified')
  );
$$;

REVOKE ALL ON FUNCTION public.is_eligible_student() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_eligible_student() TO authenticated;

-- Scoped college_admin or platform_admin authorization check.
CREATE OR REPLACE FUNCTION public.is_college_admin(target_college_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE auth_user_id = auth.uid()
      AND anonymized_at IS NULL
      AND verification_status <> 'suspended'
      AND (
        role = 'platform_admin'
        OR (role = 'college_admin' AND college_id = target_college_id)
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_college_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_college_admin(uuid) TO authenticated;

-- Stage 5B RLS Preparation:
-- Enable Row Level Security on all 19 MVP tables now so direct table queries default-deny
-- until Stage 5B applies the documented SELECT/INSERT/UPDATE/DELETE policies and column grants.
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_email_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.terms_acceptance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_request_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.condition_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- Ensure privileged audit_log never leaks to anon or authenticated roles.
REVOKE ALL ON TABLE public.audit_log FROM PUBLIC, anon, authenticated;
