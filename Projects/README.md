# BorrowBox — Campus Borrowing & Lending Marketplace Prototype

BorrowBox helps students **borrow items they need** for class and **lend items they own** to classmates. Built with Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Lucide React, React Hook Form, and Zod.

---

## How to Run the App

Run commands from `D:\Projects\BorrowBox\Projects`:

```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Run TypeScript check
npx tsc --noEmit

# 4. Run ESLint
npm run lint

# 5. Build for production & serve
npm run build
npm run start
```

Open `http://localhost:3000` in your browser.

---

## First-Time Onboarding & Demo Authentication

BorrowBox starts unauthenticated (`currentUserId: null`) so first-time visitors see the **Create your campus account** onboarding screen on `/` (also accessible at `/register`), alongside a dedicated **Log in** screen at `/login`.

- **Demo Registration (`/register` & `/`):** Create a student demo account with Full name, College email, College selection, Password, Confirm password, and Terms acceptance. Newly created accounts persist in `localStorage` (`borrowbox_marketplace_demo_v3`).
- **Demo Login (`/login`):** Log in with any newly created demo account or one of the four pre-seeded demo student accounts below (default password: `borrowbox123`).
- **Quick Demo Access:** Both `/register` and `/login` include an expandable **"Explore with an existing demo student account"** drawer for fast prototype testing.

### Seeded Demo Student Accounts

1. **Maya Lin (`user-maya`)** — `maya.lin@student.demo.edu` (password: `borrowbox123`)
2. **Marcus Chen (`user-marcus`)** — `marcus.chen@student.demo.edu` (password: `borrowbox123`)
3. **Priya Nair (`user-priya`)** — `priya.nair@student.demo.edu` (password: `borrowbox123`)
4. **Sarah Kapoor (`user-sarah`)** — `sarah.kapoor@student.demo.edu` (password: `borrowbox123`)

---

## Implemented Features

- **5 Primary Destinations:** `Home` (`/`), `Browse` (`/browse`), `Lend an Item` (`/lend`), `My Activity` (`/account?tab=activity`), and `Profile` (`/account`), mirrored cleanly on mobile bottom navigation and desktop top navigation.
- **Marketplace Home (`/` when signed in):** Simple welcome (`Hi, <FirstName>`), clear `Lend an Item` CTA, search bar for items to borrow, category shortcuts, and recently listed items.
- **Browse Items to Borrow (`/browse`):** Live keyword search, category pills, mobile slide-up `Filter & Sort` dialog, desktop inline filters (condition, sort, availability, pickup zone), and clear-filters reset.
- **Listing Details (`/listings/[id]`):** Photo gallery, borrowing terms (max window & optional unverified user-reported deposit disclosure), reserved dates overlap display, campus pickup spot, lender profile card, save/share actions, sticky mobile bottom `Request to Borrow` CTA, and owner self-request guards.
- **Lend an Item (`/lend`):** React Hook Form + Zod validation with preview and publish flow (`URL.createObjectURL` image previews + local sample assets).
- **Borrow & Lend Lifecycle:** Borrow request submission → lender Approve/Reject → borrower Cancel Request → dual pickup handover confirmation + condition report → borrower Request Return → lender Confirm Returned (`completed`).
- **Profile & Activity (`/account`):** Mobile-first hub + desktop sidebar covering `My Profile`, `My Activity`, `My Borrow Requests`, `Requests Received`, `My Lending Listings` (edit, pause/reactivate, delete), `Active Borrowings`, `Completed Borrowings`, `Saved Items`, `Notifications`, and `Settings` (preferences, demo user switcher, reset, sign out).

---

## How to Reset Demo Data

- Open **Profile → Settings** (`/account?tab=settings`) and click **Reset Demo Data**, or clear `localStorage` key `borrowbox_marketplace_demo_v3`.

---

## Current Limitations

- **Client-Side Demo Persistence Only:** State is stored in browser `localStorage` (`borrowbox_marketplace_demo_v3`) via `src/lib/marketplaceAdapter.ts`. Any legacy purchase fields from earlier demo snapshots are safely ignored on load.
- **Demo Authentication & Business Rules:** Ownership checks, duplicate request prevention, and borrow date-overlap checks run purely in client-side application logic for prototype demonstration.
- **Demo Metrics:** Campus verification badges, emails, and trust scores are mock prototype indicators.

---

## Deferred Production Integrations

Intentionally excluded from this prototype phase:
- Supabase Auth, PostgreSQL schema, Storage buckets, and Row-Level Security (RLS)
- Real `.edu` / SSO college verification and OTP flows
- Payment gateways, wallets, or escrow holds
- Camera access, live QR scanning, and backend handover PIN verification
- Real-time chat and push/email notifications
