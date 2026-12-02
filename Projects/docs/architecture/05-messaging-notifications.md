# BorrowBox — 05. In-App Messaging & Notifications Design

> **Messaging Scope:** Strict 1:1 request-scoped text messaging (`conversations`, `messages`, `conversation_reads`) inside MVP Borrow/Lend flows. No unrestricted peer-to-peer DMs, file attachments, voice/video calls, or external WhatsApp integration in v1.  
> **Delivery Scope:** PostgreSQL is the single source of truth; Supabase Realtime (`postgres_changes`) provides optional live push hints. Email and native/web push delivery remain deferred beyond Stage 4 (classified in [08-decisions-and-open-questions.md](./08-decisions-and-open-questions.md)).  
> **MVP Scope Alignment:** Wanted Board notifications (`wanted_response_*` / `wanted_alerts`) are **deferred from MVP** alongside `wanted_posts` and `wanted_responses` (see [01-system-architecture.md](./01-system-architecture.md) and [02-database-schema.md](./02-database-schema.md) Section 1.1).

---

## 1. Request-Scoped Conversation Architecture

### 1.1 Binding Rules
1. **1:1 Binding:** Every `borrow_requests` row has **at most one and exactly one** associated row in `conversations` (`UNIQUE (borrow_request_id)`), created atomically inside `create_borrow_request`.
2. **Derived Participants & Tenancy:** `conversations.(borrow_request_id, college_id, borrower_id, lender_id)` uses a composite foreign key pointing directly to `borrow_requests.(id, college_id, borrower_id, lender_id)`. Neither clients nor API callers can alter participants, cross colleges, or open standalone threads outside a borrow request.
3. **Lifecycle & Read-Only Rules:**
   - **Writable (`pending`, `approved`, `active`, `return_requested`):** Borrower and lender can exchange plain-text messages to clarify item details, coordinate campus pickup, or arrange return.
   - **Preserved & Read-Only (`completed`, `rejected`, `cancelled`):** Both participants retain read-only access to the full conversation history for dispute reference and record continuity; `send_borrow_message` rejects any write once `borrow_requests.status IN ('completed', 'rejected', 'cancelled')`.

---

## 2. Message & Read-Tracking Model

### 2.1 Plain-Text Messages (`messages`)
- Columns: `id`, `conversation_id`, `college_id`, `sender_id`, `body` (`1..1000` trimmed characters), `created_at` (`timestamptz`).
- Immutability: No `UPDATE` or `DELETE` policies exist for end users. Moderation redaction (if required for abuse) uses `service_role` + `audit_log` while preserving timestamps.
- Sender validation: `send_borrow_message` derives `sender_id` strictly from `auth.uid()` after verifying `public.is_active_student()`, never trusting a client-supplied sender or `college_id`.

### 2.2 Read Cursors (`conversation_reads`) & Privacy
- Each participant maintains **one cursor row** (`PRIMARY KEY (conversation_id, user_id)` with `last_read_message_id` and `last_read_at`).
- **Unread Message Count Query (for current caller `auth.uid()`):**
  ```sql
  SELECT count(*)::int
  FROM public.messages m
  LEFT JOIN public.conversation_reads cr
    ON cr.conversation_id = m.conversation_id AND cr.user_id = auth.uid()
  WHERE m.conversation_id = $1
    AND m.sender_id <> auth.uid()
    AND (cr.last_read_at IS NULL OR m.created_at > cr.last_read_at);
  ```
- **Sent vs Read Receipt Privacy:**
  - Direct `SELECT` on `conversation_reads` is restricted strictly by RLS to `user_id = auth.uid()` ([03-rls-security-matrix.md](./03-rls-security-matrix.md)).
  - To display `"Seen"` / `"Read"` status for messages **sent by** `auth.uid()` inside an open thread without exposing raw peer cursor rows, `get_conversation_thread(p_conversation_id)` verifies caller participation + same college + active student status and returns `is_read_by_peer` only when `m.sender_id = auth.uid()`.

### 2.3 Hardened RPC Blueprints (`SECURITY DEFINER`)

> **Verification Note:** The SQL functions below are Stage 4 architectural blueprints. Stage 5 migrations must author the complete function set (`send_borrow_message`, `mark_conversation_read`, `get_conversation_thread`) and prove negative/positive access behavior under pgTAP / `set local role authenticated`.

```sql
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
  v_uid uuid := auth.uid();
  v_college_id uuid := public.current_user_college_id();
  v_trimmed text := btrim(p_body);
  v_conv public.conversations%ROWTYPE;
  v_req public.borrow_requests%ROWTYPE;
  v_recipient_id uuid;
  v_sender_short_name text;
  v_item_title text;
  v_message_id uuid;
  v_recent_unread boolean;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_student() THEN
    RAISE EXCEPTION 'Unauthorized or suspended account';
  END IF;

  IF v_trimmed IS NULL OR char_length(v_trimmed) < 1 OR char_length(v_trimmed) > 1000 THEN
    RAISE EXCEPTION 'Message body must be 1 to 1000 characters';
  END IF;

  SELECT * INTO v_conv
  FROM public.conversations c
  WHERE c.id = p_conversation_id
    AND c.college_id = v_college_id
    AND (c.borrower_id = v_uid OR c.lender_id = v_uid);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversation not found or access denied';
  END IF;

  SELECT * INTO v_req
  FROM public.borrow_requests br
  WHERE br.id = v_conv.borrow_request_id
    AND br.college_id = v_college_id
  FOR SHARE;

  IF NOT FOUND OR v_req.status NOT IN ('pending', 'approved', 'active', 'return_requested') THEN
    RAISE EXCEPTION 'Conversation is read-only for status %', COALESCE(v_req.status::text, 'unknown');
  END IF;

  INSERT INTO public.messages (conversation_id, college_id, sender_id, body)
  VALUES (v_conv.id, v_college_id, v_uid, v_trimmed)
  RETURNING id INTO v_message_id;

  -- Advance sender's own read cursor atomically
  INSERT INTO public.conversation_reads (conversation_id, college_id, user_id, last_read_message_id, last_read_at)
  VALUES (v_conv.id, v_college_id, v_uid, v_message_id, now())
  ON CONFLICT (conversation_id, user_id) DO UPDATE
    SET last_read_message_id = EXCLUDED.last_read_message_id,
        last_read_at = EXCLUDED.last_read_at;

  v_recipient_id := CASE WHEN v_uid = v_conv.borrower_id THEN v_conv.lender_id ELSE v_conv.borrower_id END;

  -- Coalesce rapid chat notifications within 5 minutes for the same recipient + request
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
```

```sql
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
  WITH allowed_conv AS (
    SELECT c.id, c.college_id,
           CASE WHEN c.borrower_id = auth.uid() THEN c.lender_id ELSE c.borrower_id END AS peer_id
    FROM public.conversations c
    WHERE c.id = p_conversation_id
      AND c.college_id = public.current_user_college_id()
      AND public.is_active_student()
      AND (c.borrower_id = auth.uid() OR c.lender_id = auth.uid())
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
           WHEN m.sender_id = auth.uid()
             THEN COALESCE(m.created_at <= (SELECT last_read_at FROM peer_cursor), false)
           ELSE false
         END AS is_read_by_peer
  FROM public.messages m
  JOIN allowed_conv ac ON ac.id = m.conversation_id AND ac.college_id = m.college_id
  ORDER BY m.created_at ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);
$$;

REVOKE ALL ON FUNCTION public.get_conversation_thread(uuid, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_conversation_thread(uuid, int) TO authenticated;
```

### 2.4 Database Source of Truth + Supabase Realtime Delivery
- Clients subscribe to Supabase Realtime (`postgres_changes` filtered by `conversation_id` for open chat and `recipient_id=eq.${userId}` for notifications).
- **Resilience Rule:** WebSocket disconnects, iOS Safari backgrounding, or dropped packets must never lose messages. On mount, `visibilitychange` foregrounding, or reconnect, clients re-query `get_conversation_thread` / `notifications` directly from PostgreSQL (`created_at > last_synced_at`).

---

## 3. Notifications Design (MVP Borrow/Lend Scope)

### 3.1 Notification Events Covered (MVP)

| Notification Type | Trigger | Recipient | Deep-Link (`href`) | Preference Column (`notification_preferences`) |
| :--- | :--- | :--- | :--- | :--- |
| `borrow_request_new` | `create_borrow_request` | Lender | `/account?tab=incoming` | Critical transactional (`request_updates`) |
| `borrow_request_approved` | `approve_borrow_request` | Borrower | `/account?tab=borrow-requests` | Critical transactional |
| `borrow_request_rejected` | `reject_borrow_request` | Borrower | `/account?tab=borrow-requests` | `request_updates` |
| `borrow_request_cancelled` | `cancel_borrow_request` | Counterpart (`borrower` or `lender`) | `/account?tab=activity` | `request_updates` |
| `chat_message_new` | `send_borrow_message` | Counterpart | `/account?tab=activity&request=<id>` | `chat_messages` (5-minute unread coalesce) |
| `pickup_confirmed` | `confirm_borrow_pickup` | Counterpart | `/account?tab=active` | `handover_reminders` / transactional |
| `return_requested` | `request_borrow_return` | Lender | `/account?tab=incoming` | Transactional |
| `item_returned` | `confirm_borrow_return` | Borrower | `/account?tab=completed` | Transactional |
| `overdue_reminder` | Scheduled `run_overdue_check` ([04-borrowing-lifecycle.md](./04-borrowing-lifecycle.md)) | Both Borrower & Lender | `/account?tab=active` | `overdue_alerts` (in-app overdue notice remains mandatory) |

> **Deferred Beyond MVP:** `wanted_response_new`, `wanted_response_decided`, and `wanted_alerts` are excluded from MVP migrations and notifications (see [02-database-schema.md](./02-database-schema.md) Section 1.1 and [08-decisions-and-open-questions.md](./08-decisions-and-open-questions.md)).

### 3.2 Notification Privacy & Spam Controls
- **No Private Data Leakage:** `notifications.title` and `notifications.body` must **never** contain phone numbers (`phone_e164`), full email addresses, or private message bodies beyond safe context (short display name like `Maya L.`, truncated item title, and pickup hub).
- **Ownership & Access:** RLS restricts `SELECT` and `UPDATE (is_read, read_at)` on `notifications` strictly to `recipient_id = auth.uid()` in the caller's `college_id`. Clients can never insert notifications (`RPC_ONLY`).
- **Overdue Reminder Deduplication:** `run_overdue_check` must deduplicate `overdue_reminder` rows per `(recipient_id, borrow_request_id)` within its scheduled cadence (e.g., once per 12–24 hours) so cron runs every 15 minutes do not spam inboxes.

---

## 4. Retention & Audit Requirements

- **Borrow History & Chat:** Retained for at least **12 months** after `completed_at` / terminal timestamp (or college academic-year policy) so post-handover issues can still be reviewed cleanly (while phone numbers automatically lock after the 48-hour post-completion grace window enforced in [03-rls-security-matrix.md](./03-rls-security-matrix.md)).
- **Notifications:** Read or stale notifications older than **90 days** may be purged by scheduled maintenance without touching `borrow_request_events` or `audit_log`.
- **Audit Separation:** Immutable lifecycle events (`borrow_request_events`) and security/moderation actions (`audit_log`) remain strictly separated from user-dismissible `notifications`.
