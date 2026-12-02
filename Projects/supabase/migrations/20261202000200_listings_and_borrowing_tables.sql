-- BorrowBox Stage 5A Migration 000200
-- Marketplace listings, borrowing lifecycle, GiST concurrency exclusion, chat, notifications & audit tables (Tables 7-19)

-- Ensure `public` and the schema containing `btree_gist` (typically `extensions` on hosted Supabase,
-- or `public` if pre-installed there) are both in search_path so `excl_borrow_no_overlap` resolves `gist_uuid_ops` and `=`.
DO $$
DECLARE
  v_gist_schema text;
  v_search_path text := COALESCE(NULLIF(btrim(current_setting('search_path')), ''), '');
  v_new_path text;
BEGIN
  SELECT n.nspname INTO v_gist_schema
  FROM pg_extension e
  JOIN pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'btree_gist';

  IF v_gist_schema IS NULL THEN
    RAISE EXCEPTION 'Required extension btree_gist is not installed' USING ERRCODE = '42704';
  END IF;

  IF NOT (v_gist_schema = ANY (current_schemas(false))) THEN
    v_new_path := CASE
      WHEN v_search_path = '' THEN 'public'
      WHEN NOT ('public' = ANY (current_schemas(false))) THEN v_search_path || ', public'
      ELSE v_search_path
    END;

    IF v_gist_schema <> 'public' THEN
      v_new_path := v_new_path || ', ' || quote_ident(v_gist_schema);
    END IF;

    PERFORM set_config('search_path', v_new_path, false);
  END IF;
END
$$;

-- 7. listings (Borrow-only student listings)
CREATE TABLE public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 80),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 10 AND 800),
  condition text NOT NULL CHECK (condition IN ('Brand New', 'Like New', 'Good Condition', 'Fair')),
  condition_note text,
  availability_status text NOT NULL DEFAULT 'available'
    CHECK (availability_status IN ('available', 'unavailable', 'archived')),
  visibility text NOT NULL DEFAULT 'campus'
    CHECK (visibility IN ('campus', 'zone_only')),
  min_borrow_minutes integer
    CHECK (min_borrow_minutes IS NULL OR (min_borrow_minutes >= 30 AND min_borrow_minutes <= 10080)),
  max_borrow_hours integer
    CHECK (max_borrow_hours IS NULL OR (max_borrow_hours >= 1 AND max_borrow_hours <= 168)),
  user_reported_deposit_paise integer NOT NULL DEFAULT 0
    CHECK (user_reported_deposit_paise BETWEEN 0 AND 2500000),
  pickup_spot text NOT NULL CHECK (char_length(btrim(pickup_spot)) BETWEEN 2 AND 120),
  alt_pickup_spot text,
  rules text[] NOT NULL DEFAULT '{}'::text[],
  tags text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_listings_duration_order CHECK (
    min_borrow_minutes IS NULL OR max_borrow_hours IS NULL OR max_borrow_hours * 60 >= min_borrow_minutes
  ),
  CONSTRAINT fk_listings_owner_college
    FOREIGN KEY (owner_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT uq_listings_id_college UNIQUE (id, college_id),
  CONSTRAINT uq_listings_id_owner_college UNIQUE (id, owner_id, college_id)
);

CREATE INDEX idx_listings_browse
  ON public.listings (college_id, availability_status, category_id, created_at DESC);

CREATE INDEX idx_listings_owner
  ON public.listings (owner_id, created_at DESC);

CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 8. listing_images (References inside private `listing-images` bucket)
CREATE TABLE public.listing_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL,
  college_id uuid NOT NULL,
  storage_path text NOT NULL CHECK (char_length(btrim(storage_path)) > 0),
  display_order integer NOT NULL DEFAULT 0 CHECK (display_order BETWEEN 0 AND 4),
  is_cover boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_listing_images_listing
    FOREIGN KEY (listing_id, college_id)
    REFERENCES public.listings(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT uq_listing_images_order UNIQUE (listing_id, display_order)
);

CREATE UNIQUE INDEX uq_listing_cover_image
  ON public.listing_images (listing_id)
  WHERE is_cover = true;

-- 9. borrow_requests (Single authoritative source of truth for bookings & lifecycle state)
CREATE TABLE public.borrow_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  listing_id uuid NOT NULL,
  borrower_id uuid NOT NULL,
  lender_id uuid NOT NULL,
  requested_start_at timestamptz NOT NULL,
  requested_end_at timestamptz NOT NULL,
  booking_period tstzrange GENERATED ALWAYS AS (tstzrange(requested_start_at, requested_end_at, '[)')) STORED,
  pickup_spot text NOT NULL CHECK (char_length(btrim(pickup_spot)) BETWEEN 2 AND 120),
  purpose_message text NOT NULL DEFAULT '' CHECK (char_length(purpose_message) <= 500),
  reported_deposit_paise integer NOT NULL DEFAULT 0 CHECK (reported_deposit_paise >= 0),
  phone_sharing_consented boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'active', 'return_requested', 'completed', 'rejected', 'cancelled')),
  approved_at timestamptz,
  pickup_completed_at timestamptz,
  return_requested_at timestamptz,
  completed_at timestamptz,
  overdue_notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_borrow_requests_listing
    FOREIGN KEY (listing_id, lender_id, college_id)
    REFERENCES public.listings(id, owner_id, college_id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_borrow_requests_borrower
    FOREIGN KEY (borrower_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE RESTRICT,
  CONSTRAINT uq_borrow_requests_id_college UNIQUE (id, college_id),
  CONSTRAINT uq_borrow_requests_conv_binding UNIQUE (id, college_id, borrower_id, lender_id),
  CONSTRAINT chk_borrow_not_self CHECK (borrower_id <> lender_id),
  CONSTRAINT chk_borrow_end_after_start CHECK (requested_end_at > requested_start_at),
  CONSTRAINT chk_borrow_duration_bounds CHECK (
    requested_end_at >= (requested_start_at + interval '30 minutes')
    AND requested_end_at <= (requested_start_at + interval '168 hours')
  ),
  CONSTRAINT chk_borrow_phone_consent CHECK (phone_sharing_consented = true),
  CONSTRAINT chk_borrow_completed_ts CHECK (status <> 'completed' OR completed_at IS NOT NULL),
  CONSTRAINT excl_borrow_no_overlap EXCLUDE USING gist (
    listing_id WITH =,
    booking_period WITH &&
  ) WHERE (status IN ('approved', 'active', 'return_requested'))
);

CREATE INDEX idx_borrow_borrower
  ON public.borrow_requests (borrower_id, status, created_at DESC);

CREATE INDEX idx_borrow_lender
  ON public.borrow_requests (lender_id, status, created_at DESC);

CREATE INDEX idx_borrow_overdue
  ON public.borrow_requests (status, requested_end_at)
  WHERE status IN ('active', 'return_requested');

CREATE INDEX idx_borrow_completed_grace
  ON public.borrow_requests (completed_at)
  WHERE status = 'completed';

CREATE TRIGGER trg_borrow_requests_updated_at
  BEFORE UPDATE ON public.borrow_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 10. borrow_request_events (Append-only lifecycle audit trail)
CREATE TABLE public.borrow_request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  borrow_request_id uuid NOT NULL,
  college_id uuid NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (
    event_type IN (
      'created',
      'approved',
      'rejected',
      'cancelled',
      'pickup_confirmed_borrower',
      'pickup_confirmed_lender',
      'activated',
      'return_requested',
      'return_confirmed_lender',
      'overdue_flagged',
      'no_show_expired'
    )
  ),
  from_status text,
  to_status text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_breq_events_request
    FOREIGN KEY (borrow_request_id, college_id)
    REFERENCES public.borrow_requests(id, college_id)
    ON DELETE CASCADE
);

CREATE INDEX idx_breq_events_req
  ON public.borrow_request_events (borrow_request_id, created_at ASC);

-- 11. pickup_confirmations (Explicit dual-party handover guard)
CREATE TABLE public.pickup_confirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  borrow_request_id uuid NOT NULL,
  college_id uuid NOT NULL,
  confirmer_role text NOT NULL CHECK (confirmer_role IN ('borrower', 'lender')),
  confirmed_by_id uuid NOT NULL,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_pickup_confirmations_role UNIQUE (borrow_request_id, confirmer_role),
  CONSTRAINT fk_pickup_confirmations_request
    FOREIGN KEY (borrow_request_id, college_id)
    REFERENCES public.borrow_requests(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_pickup_confirmations_actor
    FOREIGN KEY (confirmed_by_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE RESTRICT
);

-- 12. condition_reports (Handover and return inspection records)
CREATE TABLE public.condition_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  borrow_request_id uuid NOT NULL,
  college_id uuid NOT NULL,
  reported_by_id uuid NOT NULL,
  stage text NOT NULL CHECK (stage IN ('handover', 'return')),
  observed_condition text NOT NULL CHECK (observed_condition IN ('Brand New', 'Like New', 'Good Condition', 'Fair')),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  evidence_image_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_condition_reports_request
    FOREIGN KEY (borrow_request_id, college_id)
    REFERENCES public.borrow_requests(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_condition_reports_actor
    FOREIGN KEY (reported_by_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE RESTRICT,
  CONSTRAINT uq_condition_reports_actor_stage UNIQUE (borrow_request_id, stage, reported_by_id)
);

-- 13. conversations (Strict 1:1 request-scoped chat thread)
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  borrow_request_id uuid NOT NULL UNIQUE,
  college_id uuid NOT NULL,
  borrower_id uuid NOT NULL,
  lender_id uuid NOT NULL,
  last_message_at timestamptz,
  last_message_preview text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_conversations_request
    FOREIGN KEY (borrow_request_id, college_id, borrower_id, lender_id)
    REFERENCES public.borrow_requests(id, college_id, borrower_id, lender_id)
    ON DELETE CASCADE,
  CONSTRAINT uq_conversations_id_college UNIQUE (id, college_id)
);

CREATE INDEX idx_conv_borrower
  ON public.conversations (borrower_id, last_message_at DESC);

CREATE INDEX idx_conv_lender
  ON public.conversations (lender_id, last_message_at DESC);

-- 14. messages (Immutable plain-text conversation messages)
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  college_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_messages_conversation
    FOREIGN KEY (conversation_id, college_id)
    REFERENCES public.conversations(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_messages_sender
    FOREIGN KEY (sender_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE RESTRICT
);

CREATE INDEX idx_messages_conv_time
  ON public.messages (conversation_id, created_at ASC, id ASC);

-- 15. conversation_reads (Per-participant read cursor)
CREATE TABLE public.conversation_reads (
  conversation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  college_id uuid NOT NULL,
  last_read_message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id),
  CONSTRAINT fk_conv_reads_conversation
    FOREIGN KEY (conversation_id, college_id)
    REFERENCES public.conversations(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_conv_reads_user
    FOREIGN KEY (user_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE CASCADE
);

-- 16. notifications (MVP Borrow/Lend in-app alerts only; Wanted types excluded)
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  type text NOT NULL CHECK (
    type IN (
      'borrow_request_new',
      'borrow_request_approved',
      'borrow_request_rejected',
      'borrow_request_cancelled',
      'chat_message_new',
      'pickup_confirmed',
      'return_requested',
      'item_returned',
      'overdue_reminder'
    )
  ),
  title text NOT NULL,
  body text NOT NULL,
  href text NOT NULL,
  borrow_request_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_notifications_recipient
    FOREIGN KEY (recipient_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_notifications_request
    FOREIGN KEY (borrow_request_id, college_id)
    REFERENCES public.borrow_requests(id, college_id)
    ON DELETE CASCADE
);

CREATE INDEX idx_notif_user_unread
  ON public.notifications (recipient_id, is_read, created_at DESC);

-- 17. notification_preferences (MVP Borrow/Lend preferences only)
CREATE TABLE public.notification_preferences (
  user_id uuid PRIMARY KEY,
  college_id uuid NOT NULL,
  request_updates boolean NOT NULL DEFAULT true,
  handover_reminders boolean NOT NULL DEFAULT true,
  overdue_alerts boolean NOT NULL DEFAULT true,
  chat_messages boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_notif_prefs_profile
    FOREIGN KEY (user_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE CASCADE
);

CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 18. saved_items (Same-college bookmarks)
CREATE TABLE public.saved_items (
  user_id uuid NOT NULL,
  listing_id uuid NOT NULL,
  college_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, listing_id),
  CONSTRAINT fk_saved_items_user
    FOREIGN KEY (user_id, college_id)
    REFERENCES public.profiles(id, college_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_saved_items_listing
    FOREIGN KEY (listing_id, college_id)
    REFERENCES public.listings(id, college_id)
    ON DELETE CASCADE
);

-- 19. audit_log (Privileged security & moderation trail)
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid REFERENCES public.colleges(id) ON DELETE SET NULL,
  actor_id uuid,
  action text NOT NULL,
  target_table text NOT NULL,
  target_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_time
  ON public.audit_log (created_at DESC);

CREATE INDEX idx_audit_target
  ON public.audit_log (target_table, target_id);
