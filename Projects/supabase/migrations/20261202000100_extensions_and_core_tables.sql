-- BorrowBox Stage 5A Migration 000100
-- Extensions, trigger helpers, and core tenancy/identity/taxonomy tables (Tables 1-6)

-- Extensions setup (hosted Supabase safe):
-- Hosted Supabase pre-installs `pgcrypto` in `extensions`; `btree_gist` is typically not enabled yet.
-- Check `pg_extension` before installing so we never relocate existing extensions or create duplicates.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'extensions') THEN
    CREATE SCHEMA extensions;
  END IF;

  GRANT USAGE ON SCHEMA extensions TO postgres, anon, authenticated, service_role;

  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') THEN
    CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'btree_gist') THEN
    CREATE EXTENSION btree_gist WITH SCHEMA extensions;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 1. colleges (Root tenant)
CREATE TABLE public.colleges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug = lower(btrim(slug)) AND char_length(slug) BETWEEN 2 AND 64),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  short_name text NOT NULL CHECK (char_length(btrim(short_name)) BETWEEN 2 AND 40),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  min_borrow_minutes integer NOT NULL DEFAULT 30 CHECK (min_borrow_minutes >= 30 AND min_borrow_minutes <= 10080),
  max_borrow_hours integer NOT NULL DEFAULT 168 CHECK (max_borrow_hours >= 1 AND max_borrow_hours <= 168),
  campus_zones jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_colleges_duration_order CHECK (max_borrow_hours * 60 >= min_borrow_minutes)
);

-- 2. college_email_domains (Institutional domain verification lookup)
CREATE TABLE public.college_email_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  domain text NOT NULL UNIQUE CHECK (domain = lower(btrim(domain)) AND position('@' IN domain) = 0),
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_college_email_domains_college
  ON public.college_email_domains (college_id);

-- 3. profiles (Campus student identity; auth_user_id decoupled for FK-safe anonymization)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE RESTRICT,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 80),
  short_name text NOT NULL CHECK (char_length(btrim(short_name)) BETWEEN 1 AND 40),
  initials text NOT NULL CHECK (char_length(btrim(initials)) BETWEEN 1 AND 4),
  college_email text NOT NULL,
  department text NOT NULL DEFAULT '',
  year_of_study text NOT NULL DEFAULT '',
  campus_zone text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 300),
  avatar_path text,
  verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'domain_matched', 'pending_review', 'verified', 'suspended')),
  role text NOT NULL DEFAULT 'student'
    CHECK (role IN ('student', 'college_admin', 'platform_admin')),
  completed_handovers integer NOT NULL DEFAULT 0 CHECK (completed_handovers >= 0),
  anonymized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_profiles_id_college UNIQUE (id, college_id),
  CONSTRAINT chk_profiles_anonymized_state CHECK (
    anonymized_at IS NULL
    OR (auth_user_id IS NULL AND verification_status = 'suspended' AND avatar_path IS NULL)
  )
);

CREATE INDEX idx_profiles_college
  ON public.profiles (college_id, verification_status)
  WHERE anonymized_at IS NULL;

CREATE INDEX idx_profiles_auth_user
  ON public.profiles (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. profile_contacts (Strictly isolated private phone number & sharing consent; SMS OTP deferred)
CREATE TABLE public.profile_contacts (
  user_id uuid PRIMARY KEY,
  college_id uuid NOT NULL,
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified boolean NOT NULL DEFAULT false,
  share_on_approval_consented boolean NOT NULL DEFAULT false,
  consented_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_profile_contacts_profile
    FOREIGN KEY (user_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT chk_profile_contacts_consent_ts CHECK (
    NOT share_on_approval_consented OR consented_at IS NOT NULL
  )
);

CREATE TRIGGER trg_profile_contacts_updated_at
  BEFORE UPDATE ON public.profile_contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. terms_acceptance (Immutable legal acceptance records)
CREATE TABLE public.terms_acceptance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  college_id uuid NOT NULL,
  policy_key text NOT NULL CHECK (policy_key IN ('campus_guidelines', 'privacy_policy', 'phone_sharing_notice')),
  policy_version text NOT NULL CHECK (char_length(btrim(policy_version)) BETWEEN 1 AND 32),
  accepted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_terms_acceptance_profile
    FOREIGN KEY (user_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT uq_terms_user_policy_version UNIQUE (user_id, policy_key, policy_version)
);

-- 6. categories (Global platform-wide study-gear taxonomy)
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug = lower(btrim(slug))),
  label text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);
