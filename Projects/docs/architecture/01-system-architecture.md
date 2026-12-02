# BorrowBox — 01. System Architecture Overview

> **Document Status:** Stage 4 Finalized Architecture Specification (Design Only — No Backend Implemented)  
> **Scope:** BorrowBox MVP — Campus Borrowing & Lending Marketplace (Buy/Sell removed; Wanted Board deferred post-MVP)  
> **Target Stack:** Next.js App Router (Vercel) + Supabase (Auth, PostgreSQL + RLS, Realtime, Private Storage) + Zod + TypeScript

---

## 1. Executive Summary

BorrowBox enables college students to **borrow study gear and campus essentials** from peers and **lend items they own** within their verified campus community.

As of Stage 3.7, the Next.js frontend prototype (`Projects/src/`) enforces client-side login before accessing marketplace routes, supports registration/login demo flows, browsing, creating/managing lending listings, a multi-step borrowing lifecycle, saved items, notifications, student profiles, and a prototype Wanted Board backed by browser `localStorage` (`borrowbox_marketplace_demo_v3`).

Stage 4 defines the **Stage 5 MVP production target architecture** that replaces demo `localStorage` persistence (`src/lib/marketplaceAdapter.ts` and `src/context/BorrowBoxContext.tsx`) with **Supabase PostgreSQL, Auth, Private Storage, Realtime, and Next.js server-side mutation boundaries**.

> **MVP Scope Boundary:** Per locked product decision, **Wanted Board** (`/wanted`, `wanted_posts`, `wanted_responses`) is **deferred from MVP** and excluded from Stage 5 database migrations and backend implementation. Existing prototype UI files in `Projects/src/` remain untouched until separately scheduled.

---

## 2. Authoritative Rule Ownership (Cross-Document Map)

To avoid conflicting duplicate definitions across architecture specs, each rule has **one authoritative document**:

| Domain | Authoritative Document |
| :--- | :--- |
| System boundaries, adapter strategy & current codebase gap audit | `01-system-architecture.md` *(this document)* |
| Final 19 MVP tables, columns, composite FKs, constraints, indexes & ER diagram | `02-database-schema.md` |
| RLS policies, `profile_contacts` 48h phone visibility, column-level update locks & RPC security | `03-rls-security-matrix.md` |
| State machine, duration (`30m`–`168h`), zero turnaround buffer, GiST concurrency & overdue logic | `04-borrowing-lifecycle.md` |
| Request-scoped chat (`conversations`, `messages`, `conversation_reads`), Realtime & notifications | `05-messaging-notifications.md` |
| Private Storage buckets, signed URL authorization, Auth flow, Zod & abuse controls | `06-storage-security.md` |
| Stage 5 & Stage 6 build sequence, migration gates & acceptance criteria | `07-implementation-roadmap.md` |
| Locked decisions ledger, assumptions & remaining open questions | `08-decisions-and-open-questions.md` |
| Stage 4 consistency audit, security review & Stage 5 readiness verdict | `09-stage-4-final-review.md` |

---

## 3. Current Frontend Inspection & Contract Gaps

Inspecting `Projects/src/` identifies the following prototype gaps that Stage 5 must bridge cleanly:

| Area | Current Prototype Behaviour (`Projects/src/`) | Identified Gap / Risk | Stage 4 MVP Production Target |
| :--- | :--- | :--- | :--- |
| **Auth & Session** | `AuthExperience.tsx` + `BorrowBoxContext.tsx` store demo credentials in `localStorage` (`borrowbox_marketplace_demo_v3`). Route guard (`AuthRouteGuard`) runs client-side. | No cryptographic session; passwords stored in plaintext in `localStorage`; SSR middleware does not gate routes. | Supabase Auth (`@supabase/ssr`) HTTP-only cookie sessions enforced in Next.js Middleware (`middleware.ts`), RSCs, and PostgreSQL RLS. |
| **Borrow Duration** | `ListingDetailClient.tsx` & `borrowRequestSchema` use date-only strings (`startDate`, `endDate`, `<input type="date">`). `Listing.maxDurationDays` allows `1..120` days. | Cannot represent hourly borrowings (e.g., `10:00–13:00`) or enforce the locked `[30m, 168h]` window. | Store UTC `timestamptz` (`requested_start_at`, `requested_end_at`) + generated half-open `tstzrange` (`[start, end)`), displayed in `colleges.timezone` (see `04-borrowing-lifecycle.md`). |
| **Phone Privacy** | `User`, `registerSchema`, `profileEditSchema`, and `borrowRequestSchema` omit phone numbers and sharing consent. | Locked requirement mandates phone capture + sharing consent before borrow request, revealed only upon approval through 48h post-completion. | Segregated `profile_contacts` table enforced strictly by PostgreSQL RLS (`03-rls-security-matrix.md` §3.1). |
| **Messaging** | Only a static initial `BorrowRequest.message` string; no thread or read receipts. | Peers cannot coordinate pickup or return in-app. | 1:1 `conversations` per `borrow_requests` row, `messages`, `conversation_reads` (`05-messaging-notifications.md`). |
| **Lifecycle Transitions** | Client adapter functions (`marketplaceAdapter.ts`) mutate request statuses directly in browser memory. | Client updates cannot be trusted and cannot prevent concurrent approval races. | `SECURITY DEFINER` RPCs wrapped in Next.js Server Actions + PostgreSQL `EXCLUDE USING gist` constraint (`04-borrowing-lifecycle.md`). |
| **Overdue Handling** | No representation when `now() > requested_end_at` on `active` loans. | Lenders/borrowers lack overdue visibility and alerts. | Derived `is_overdue` flag (`status IN ('active', 'return_requested') AND now() > requested_end_at`) + scheduled reminder notifications (`04-borrowing-lifecycle.md` §5). |
| **Image Uploads** | `ImagePickerField.tsx` creates temporary `blob:` URLs that revert on reload (`sanitizeImagesForStorage`). | Uploaded photos do not persist across reloads or devices. | Private Supabase Storage buckets (`listing-images`, `profile-avatars`, `condition-evidence`) accessed exclusively via short-lived authorized signed URLs (`06-storage-security.md`). |
| **Money & Deposits** | `Listing.depositAmount` is an unscaled INR number (`0`, `200`, `300`, `500`). | Floating-point risk; must stay unverified/user-reported. | `user_reported_deposit_paise integer` (`>= 0`, paise). Zero payment processing, wallets, or escrow holds. |
| **Trust & Verification** | Static `demoTrustScore`, `isVerifiedDemo`, and mock ratings in `seedData.ts`. | Domain match alone does not prove enrollment. | Separate `profiles.verification_status` workflow decoupled from email domain lookup (`06-storage-security.md` §2). |
| **Wanted Board** | `WantedBoardClient.tsx` at `/wanted` remains in `Projects/src/`. | Excluded from MVP per locked product decision. | Deferred to Phase 2; prototype left untouched in Stage 4 (`08-decisions-and-open-questions.md`). |

---

## 4. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser / Mobile Safari & Desktop"]
        UI["Next.js App Router Client Components\n(React 19, Tailwind CSS v4, Zod)"]
        Adapter["MarketplaceRepository Interface\n(Replaces localStorage adapter)"]
        RT["Supabase Realtime Client\n(WSS Push Hints for Chat & Notifications)"]
    end

    subgraph Edge["Next.js Server Layer (Vercel)"]
        MW["Session Middleware\n(Cookie refresh + /login?next= Guard)"]
        RSC["Server Components\n(Authenticated data + Signed Image URLs)"]
        SA["Server Actions / Route Handlers\n(Zod validation, Rate limiting, Signed URL minting)"]
    end

    subgraph Supabase["Supabase Platform"]
        Auth["Supabase Auth\n(JWT + Refresh Cookies)"]
        PG["PostgreSQL Database\n(19 MVP Tables, RLS Policies,\nGiST Constraints, SECURITY DEFINER RPCs)"]
        Store["Private Supabase Storage\n(listing-images, profile-avatars,\ncondition-evidence)"]
        Realtime["Realtime Engine\n(Postgres WAL CDC -> WSS)"]
        Cron["Vercel / Edge Cron Job\n(Overdue checks & No-show expiration)"]
    end

    UI --> Adapter
    Adapter --> SA
    UI --> RSC
    MW --> Auth
    RSC --> PG
    RSC --> Store
    SA --> PG
    SA --> Store
    PG --> Realtime
    Realtime --> RT
    Cron --> PG
```

---

## 5. Component Boundaries & Data Flows

### 5.1 Server Authorization Before Image Signed URLs
Because all buckets are **private**, the browser never loads `/object/public/*` URLs. Instead:
1. Next.js Server Components (`RSC`) or Route Handlers verify the caller's Supabase session, `college_id`, and resource authorization (`listings.availability_status` or `borrow_requests` participation).
2. The server generates short-lived signed URLs (`60–300s` TTL) via the Supabase Storage API and passes them to `<ResilientImage>` for rendering (`06-storage-security.md`).

### 5.2 Borrow Request & Post-Approval Phone Unlock Flow

```mermaid
sequenceDiagram
    autonumber
    actor Borrower
    participant SA as Next.js Server Action (Zod)
    participant PG as PostgreSQL (RLS + RPC)
    actor Owner as Listing Owner

    Borrower->>SA: Submit borrow request (item, start_at, end_at, hub, message, consent)
    SA->>PG: RPC create_borrow_request(...)
    Note over PG: Verify active non-suspended profile,<br/>same college, phone + consent,<br/>30m <= duration <= 168h, no overlap
    PG->>PG: INSERT borrow_requests (pending) + 1:1 conversations
    PG->>PG: INSERT borrow_request_events + notification to Owner

    Owner->>PG: SELECT borrow_requests + borrower public profile
    Note over PG: RLS denies profile_contacts SELECT while pending
    Owner->>SA: Click "Approve"
    SA->>PG: RPC approve_borrow_request(request_id)
    Note over PG: Lock listing FOR UPDATE<br/>Update pending -> approved<br/>GiST EXCLUDE constraint prevents overlap
    PG-->>Owner: Approved

    Owner->>PG: SELECT phone_e164 FROM profile_contacts
    Borrower->>PG: SELECT phone_e164 FROM profile_contacts
    Note over PG: RLS grants phone SELECT during approved/active/<br/>return_requested and for 48h after completed_at
```

### 5.3 Frontend Adapter Migration Strategy
UI components currently read `useBorrowBox()` (`src/context/BorrowBoxContext.tsx`), which invokes synchronous functions in `src/lib/marketplaceAdapter.ts`. In Stage 5, `BorrowBoxContext` will delegate to an async `MarketplaceRepository` backed by Next.js Server Actions + RSC hydration while keeping `ActionResult<T>` and Zod schemas intact (`07-implementation-roadmap.md`).
