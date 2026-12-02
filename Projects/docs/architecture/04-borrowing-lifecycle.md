# BorrowBox — 04. Borrowing Lifecycle, Duration Bounds & Concurrency Control

> **Authoritative Location For:** Borrowing state machine, transition rules, cancellation policy, owner non-confirmation & overdue handling, `[30m, 168h]` duration rules, zero turnaround buffer, and GiST exclusion double-booking prevention.  
> **Authoritative Status Enum:** `pending`, `approved`, `active`, `return_requested`, `completed`, `rejected`, `cancelled`

---

## 1. Borrowing State Machine

```mermaid
stateDiagram-v2
    [*] --> pending : Borrower requests\n([30m, 168h], phone + consent)

    pending --> approved : Owner approves\n(FOR UPDATE + GiST check)
    pending --> rejected : Owner rejects
    pending --> cancelled : Borrower cancels

    approved --> active : Both Borrower AND Owner\nconfirm pickup (pickup_confirmations)
    approved --> cancelled : Borrower OR Owner cancels\nbefore pickup completes

    active --> return_requested : Borrower initiates return
    active --> active : Derived is_overdue = true\nwhen now() > requested_end_at

    return_requested --> completed : Owner confirms return\n(completed_at = now(), handovers +1)
    return_requested --> return_requested : Derived is_overdue = true\nwhen now() > requested_end_at

    rejected --> [*]
    cancelled --> [*]
    completed --> [*]
```

---

## 2. Valid State Transitions & Side Effects

| Transition | Allowed Actor | Authoritative RPC | Validation Rules | Audit, Chat, Availability & Phone Effect |
| :--- | :--- | :--- | :--- | :--- |
| **`[*] → pending`** | Borrower (`<> owner_id`, not suspended) | `create_borrow_request` | Same `college_id`; listing `'available'`; `profile_contacts` exists with `share_on_approval_consented = true`; `requested_end_at > requested_start_at`; duration within listing/college bounds (**min `30 minutes`**, **max `168 hours` / `7 days`**); no overlap against `('approved','active','return_requested')`. | Creates `borrow_requests` (`pending`), 1:1 `conversations` (writable), `created` event, and notifies Owner. Phone stays **hidden**. `pending` does **not** reserve availability. |
| **`pending → approved`** | Listing Owner (`lender_id`) | `approve_borrow_request` | `status = 'pending'`; Owner (`lender_id = auth.uid()`) locks listing row `FOR UPDATE`; GiST `excl_borrow_no_overlap` confirms no overlap on `booking_period`. | Stamps `approved_at`; logs `approved`; notifies Borrower. Reserves `[start, end)`. Unlocks **phone visibility** for both participants. |
| **`pending → rejected`** | Listing Owner (`lender_id`) | `reject_borrow_request` | `status = 'pending'`; `lender_id = auth.uid()`. | Terminal state; logs `rejected`; notifies Borrower. Chat turns **read-only**. Phone remains hidden. |
| **`pending → cancelled`** | Borrower (`borrower_id`) | `cancel_borrow_request` | `status = 'pending'`; `borrower_id = auth.uid()`. | Terminal state; logs `cancelled`; notifies Owner. Chat turns **read-only**. |
| **`approved → cancelled`** | Borrower OR Owner | `cancel_borrow_request` | `status = 'approved'` (pickup not completed); actor is participant. | Terminal state; logs `cancelled`; notifies peer. Immediately releases `[start, end)` slot; closes **phone visibility**; chat turns **read-only**. |
| **`approved → active`** | Both Borrower AND Owner | `confirm_borrow_pickup` | `status = 'approved'`; inserts participant's unique row `(borrow_request_id, role)` in `pickup_confirmations` + optional `condition_reports` (`handover`). Transitions to `'active'` only when count = 2. | Logs `pickup_confirmed_*` & `activated`; sets `pickup_completed_at`. Booking remains blocked; phone remains visible; chat writable. |
| **`active → return_requested`** | Borrower (`borrower_id`) | `request_borrow_return` | `status = 'active'`; `borrower_id = auth.uid()`; optional `condition_reports` (`return`). | Sets `return_requested_at`; logs `return_requested`; notifies Owner. Slot stays blocked until Owner confirms receipt. |
| **`return_requested → completed`** | Listing Owner (`lender_id`) | `confirm_borrow_return` | `status = 'return_requested'`; `lender_id = auth.uid()`. | Sets `completed_at = now()`; increments `profiles.completed_handovers` for both peers; logs `return_confirmed_lender`; notifies Borrower. Slot released; chat turns **read-only**; **48-hour post-completion phone grace period begins** (`03-rls-security-matrix.md` §3.1). |
| **`active` / `return_requested` cancellation?** | **Forbidden** | — | Disallowed once physical item handover (`active`) completes. | Return confirmation (`confirm_borrow_return`) or admin resolution is mandatory. |

---

## 3. Hourly & Daily Duration Bounds (Locked Policy)

- **Minimum Borrowing Duration:** **30 minutes** (`requested_end_at >= requested_start_at + interval '30 minutes'`), subject to stricter college or listing `min_borrow_minutes` overrides.
- **Maximum Borrowing Duration:** **7 days / 168 hours** (`requested_end_at <= requested_start_at + interval '168 hours'`), subject to stricter college or listing `max_borrow_hours` overrides.
- **Turnaround Buffer:** **None (`0 minutes`)**. Half-open intervals `[start, end)` allow back-to-back reservations seamlessly.
- **No Past Start Times (5-Minute Clock-Skew Grace):** Both `check_listing_availability` and `create_borrow_request` reject `requested_start_at < now() - interval '5 minutes'` so backdated or stale historical bookings cannot be created.
- **Timezone Storage:** Stored strictly as UTC `timestamptz` in PostgreSQL; rendered in the student's `colleges.timezone` (e.g., `Asia/Kolkata`) via `Intl.DateTimeFormat`.

### 3.1 Concrete Examples & Edge Cases
- **Hourly Booking:** `10:00 AM – 1:00 PM IST` → `[2026-12-03T04:30:00Z, 2026-12-03T07:30:00Z)` (3 hours; valid).
- **Adjacent Next Booking (Zero Buffer):** `1:00 PM – 4:00 PM IST` → `[2026-12-03T07:30:00Z, 2026-12-03T10:30:00Z)`. Because intervals are half-open `[start, end)`, `[..., 07:30Z) && [07:30Z, ...)` is **`FALSE`** — both succeed concurrently or sequentially!
- **Multi-Day Booking:** `Mon 10:00 AM – Wed 10:00 AM` (`48 hours`; valid). Blocks any overlapping hourly request on Tuesday.
- **Minimum Boundary:** `10:00 AM – 10:30 AM` (`30 minutes`; valid). `10:00 AM – 10:29 AM` (`29 minutes`; rejected by DB `CHECK` constraint + Zod).
- **Maximum Boundary:** `168 hours` (`7 days`; valid). `168 hours 1 minute`; rejected by DB `CHECK` constraint + Zod.

---

## 4. Availability & Concurrency-Safe Double-Booking Prevention

### 4.1 Blocking Rules
- **Reserved / Blocking Statuses:** `approved`, `active`, `return_requested` are indexed by the partial GiST exclusion constraint `excl_borrow_no_overlap` (`02-database-schema.md` §3.9).
- **Non-Blocking Statuses:** `pending` requests **do not** reserve availability (multiple peers may submit overlapping pending requests). `rejected`, `cancelled`, and `completed` rows are excluded from `excl_borrow_no_overlap` so completed/cancelled history never blocks future bookings.

### 4.2 Concurrent Approval Proof & Global Lock-Order DAG
To prevent both `READ COMMITTED` TOCTOU races (with anonymization or consent withdrawal) and `40P01` AB-BA deadlocks across lifecycle RPCs, every multi-table RPC acquires row locks strictly in **Tier 1 (`profiles` ordered by `id`) -> Tier 2 (`profile_contacts`) -> Tier 3 (`listings`) -> Tier 4 (`borrow_requests` ordered by `id`)**:

If Borrower A requests `[10:00, 14:00)` and Borrower B requests `[12:00, 16:00)` on the same listing while `pending`, and two approval calls arrive simultaneously:
1. Both execute `approve_borrow_request(id)`.
2. Both lock borrower and lender `profiles` (`ORDER BY id FOR SHARE`), verify eligibility/non-anonymization, lock borrower `profile_contacts` (`FOR SHARE`) to verify `share_on_approval_consented = true`, and lock `listings` `FOR UPDATE`, serializing concurrent approvals for the same item before locking `borrow_requests` `FOR UPDATE`.
3. Transaction 1 updates Request A to `'approved'` and commits; `excl_borrow_no_overlap` validates cleanly.
4. Transaction 2 acquires the listing lock, attempts `UPDATE borrow_requests SET status = 'approved'`, and hits `excl_borrow_no_overlap` (`SQLSTATE 23P01`), rolling back and returning an overlap error to the second caller.

---

## 5. Overdue Items & Owner Non-Confirmation

- **Overdue Representation:** Computed dynamically as `is_overdue = (status IN ('active', 'return_requested') AND now() > requested_end_at)`. Overdue status never blocks `request_borrow_return` or `confirm_borrow_return`.
- **Scheduled Overdue Flagging:** Cron invokes `run_overdue_check()` (`service_role` only), inserting `overdue_flagged` into `borrow_request_events` and `overdue_reminder` into `notifications` for both participants when `overdue_notified_at IS NULL`.
- **Owner Does Not Confirm Pickup (`approved`):** If `now() > requested_end_at` and both pickup rows still do not exist, scheduled cleanup marks `status = 'cancelled'` with `no_show_expired` event, freeing future slots and closing phone visibility.
- **Owner Does Not Confirm Return (`return_requested`):** Borrower cannot unilaterally force `completed`. Reminders notify Lender; after a configurable grace window (`08-decisions-and-open-questions.md` §3), Borrower can trigger an in-app admin support escalation (`audit_log`), keeping `condition_reports` and read/write chat evidence intact.
