import { DEMO_CAMPUS, DEMO_COLLEGES } from "@/data/campusConfig";
import { createInitialDemoState, INITIAL_DEMO_CREDENTIALS } from "@/data/seedData";
import {
  ActionResult,
  BorrowRequest,
  Category,
  ConditionReport,
  DemoStoreState,
  ItemCondition,
  Listing,
  ListingSearchFilters,
  ListingVisibility,
  Notification,
  NotificationPreferences,
  NotificationType,
  User,
  WantedPost,
  WantedResponse,
} from "@/types/borrowbox";

export const DEMO_STORAGE_KEY = "borrowbox_marketplace_demo_v3";
export const DEMO_STORE_VERSION = 3;

const CATEGORY_FALLBACK_IMAGE: Record<Category, string> = {
  Calculators: "/images/items/ti84_calculator.png",
  Textbooks: "/images/items/organic_chemistry.png",
  "Lab Gear": "/images/items/organic_chemistry.png",
  "Study Tech": "/images/items/sony_headphones.png",
  Engineering: "/images/items/vernier_calipers.png",
  "Sports & Rec": "/images/items/sony_headphones.png",
};

const CATEGORY_LABELS: Record<Category, string> = {
  Calculators: "Calculators & STEM",
  Textbooks: "Textbooks & Notes",
  "Lab Gear": "Lab & Science",
  "Study Tech": "Study Tech",
  Engineering: "Engineering Tools",
  "Sports & Rec": "Sports & Rec",
};

/**
 * Ensures we never write base64 Data URLs or broken blob URLs into localStorage.
 * Keeps valid static paths (/images/...) and replaces transient uploads with a safe local category image on storage serialize.
 */
export function sanitizeImagesForStorage(
  images: string[],
  category: Category
): string[] {
  const safe = images.filter(
    (src) => src.startsWith("/images/") && !src.startsWith("data:") && !src.startsWith("blob:")
  );
  return safe.length > 0 ? safe : [CATEGORY_FALLBACK_IMAGE[category]];
}

export function sanitizeStateForPersistence(state: DemoStoreState): DemoStoreState {
  return {
    ...state,
    listings: state.listings.map((item) => ({
      ...item,
      images: sanitizeImagesForStorage(item.images, item.category),
    })),
  };
}

export function parseDemoStore(raw: string | null): DemoStoreState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Omit<Partial<DemoStoreState>, "listings"> & {
      listings?: Array<Omit<Partial<Listing>, "listingType"> & { listingType?: string }>;
      purchaseRequests?: unknown;
    };
    if (
      !parsed ||
      parsed.version !== DEMO_STORE_VERSION ||
      !parsed.users ||
      typeof parsed.users !== "object" ||
      !Array.isArray(parsed.listings) ||
      !Array.isArray(parsed.wantedPosts) ||
      !Array.isArray(parsed.wantedResponses) ||
      !Array.isArray(parsed.borrowRequests) ||
      !Array.isArray(parsed.savedItems) ||
      !Array.isArray(parsed.notifications)
    ) {
      return null;
    }

    // Safely migrate any legacy v3 store containing deprecated "sell" listings or purchase notifications
    const borrowListings: Listing[] = parsed.listings
      .filter((item) => item && item.listingType !== "sell")
      .map((item) => ({
        ...(item as Listing),
        listingType: "borrow",
        maxDurationDays:
          typeof item.maxDurationDays === "number" && item.maxDurationDays > 0
            ? item.maxDurationDays
            : 7,
      }));
    const validListingIds = new Set(borrowListings.map((l) => l.id));

    const safeSavedItems = parsed.savedItems.filter((s) =>
      validListingIds.has(s.listingId)
    );
    const safeNotifications = parsed.notifications.filter(
      (n) =>
        typeof n.type === "string" &&
        !n.type.startsWith("purchase_") &&
        n.href !== "/account?tab=purchases" &&
        n.href !== "/account?tab=sales"
    );

    return {
      version: DEMO_STORE_VERSION,
      currentUserId:
        parsed.currentUserId === null || typeof parsed.currentUserId === "string"
          ? parsed.currentUserId
          : null,
      selectedZoneId:
        typeof parsed.selectedZoneId === "string"
          ? parsed.selectedZoneId
          : DEMO_CAMPUS.zones[0].id,
      users: parsed.users,
      demoCredentials:
        parsed.demoCredentials && typeof parsed.demoCredentials === "object"
          ? parsed.demoCredentials
          : INITIAL_DEMO_CREDENTIALS,
      listings: borrowListings,
      wantedPosts: parsed.wantedPosts,
      wantedResponses: parsed.wantedResponses,
      borrowRequests: parsed.borrowRequests,
      savedItems: safeSavedItems,
      notifications: safeNotifications,
    };
  } catch {
    return null;
  }
}

export function loadInitialSeedStore(): DemoStoreState {
  return createInitialDemoState();
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function addNotification(
  notifications: Notification[],
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  href: string
): Notification[] {
  const next: Notification = {
    id: makeId("notif"),
    userId,
    type,
    title,
    body,
    href,
    unread: true,
    createdAt: nowIso(),
  };
  return [next, ...notifications];
}

// ---------- Search & Filtering ----------

export function searchAndFilterListings(
  listings: Listing[],
  filters: ListingSearchFilters
): Listing[] {
  const q = (filters.query ?? "").trim().toLowerCase();
  const terms = q.split(/[\s,]+/).filter(Boolean);

  const filtered = listings.filter((item) => {
    if (filters.category && filters.category !== "All") {
      if (item.category !== filters.category) return false;
    }
    if (filters.condition && filters.condition !== "Any") {
      if (item.condition !== filters.condition) return false;
    }
    if (filters.availabilityOnly) {
      if (item.availabilityStatus !== "available") return false;
    }
    if (filters.zoneHubs && filters.zoneHubs.length > 0) {
      const matchesZone = filters.zoneHubs.some(
        (hub) =>
          item.pickupSpot.toLowerCase().includes(hub.toLowerCase()) ||
          (item.altPickupSpot ?? "").toLowerCase().includes(hub.toLowerCase())
      );
      if (!matchesZone) return false;
    }
    if (terms.length > 0) {
      const haystack = `${item.title} ${item.description} ${item.category} ${item.categoryLabel} ${item.pickupSpot} ${item.tags.join(" ")}`.toLowerCase();
      const matches = terms.every((t) => haystack.includes(t));
      if (!matches) return false;
    }
    return true;
  });

  const sortBy = filters.sortBy ?? "newest";
  return [...filtered].sort((a, b) => {
    if (sortBy === "relevance") {
      if (q) {
        const aTitleMatch = a.title.toLowerCase().includes(q) ? 1 : 0;
        const bTitleMatch = b.title.toLowerCase().includes(q) ? 1 : 0;
        if (aTitleMatch !== bTitleMatch) return bTitleMatch - aTitleMatch;
      }
      return b.popularityScore - a.popularityScore;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

// ---------- Listing CRUD ----------

export interface CreateListingInput {
  listingType?: "borrow";
  title: string;
  description: string;
  category: Category;
  condition: ItemCondition;
  images: string[];
  availabilityStatus?: "available" | "unavailable";
  visibility: ListingVisibility;
  maxDurationDays?: number;
  depositAmount?: number;
  pickupSpot: string;
}

export function createListingInStore(
  state: DemoStoreState,
  actorId: string,
  input: CreateListingInput
): ActionResult<{ state: DemoStoreState; listing: Listing }> {
  if (!state.users[actorId]) {
    return { ok: false, error: "Sign in to a demo account before publishing." };
  }

  const safeImages =
    input.images.length > 0 ? input.images : [CATEGORY_FALLBACK_IMAGE[input.category]];

  const maxDurationDays = input.maxDurationDays ?? 7;
  const depositAmount = input.depositAmount ?? 0;

  const listing: Listing = {
    id: makeId("listing"),
    ownerId: actorId,
    listingType: "borrow",
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    categoryLabel: CATEGORY_LABELS[input.category],
    condition: input.condition,
    conditionNote: input.images.length > 0 ? "Photos Attached" : "Standard Listing",
    images: safeImages,
    availabilityStatus: input.availabilityStatus ?? "available",
    visibility: input.visibility,
    maxDurationDays,
    depositAmount,
    depositNote:
      depositAmount > 0
        ? `User-reported ₹${depositAmount} deposit arranged directly between students`
        : "No user-reported deposit required",
    pickupSpot: input.pickupSpot,
    altPickupSpot: "Main Library 3rd Fl Desk",
    distanceMiles: 0.2,
    tags: [input.category.replace(/\s+/g, ""), "CampusLend"],
    specs: [
      { iconName: "CheckCircle2", label: input.condition },
      { iconName: "Calendar", label: `Up to ${maxDurationDays}d` },
    ],
    rules: [
      "Inspect item condition together at the agreed campus pickup spot.",
      "Return in the same condition within the approved window.",
    ],
    popularityScore: 75,
    createdAt: nowIso(),
  };

  const notifications = addNotification(
    state.notifications,
    actorId,
    "listing_published",
    "Listing published to BorrowBox",
    `"${listing.title}" is now visible for borrowing in ${DEMO_CAMPUS.shortName}.`,
    `/listings/${listing.id}`
  );

  return {
    ok: true,
    data: {
      listing,
      state: {
        ...state,
        listings: [listing, ...state.listings],
        notifications,
      },
    },
  };
}

export function updateListingInStore(
  state: DemoStoreState,
  actorId: string,
  listingId: string,
  patch: Partial<CreateListingInput>
): ActionResult<DemoStoreState> {
  const existing = state.listings.find((l) => l.id === listingId);
  if (!existing) {
    return { ok: false, error: "Listing not found." };
  }
  if (existing.ownerId !== actorId) {
    return { ok: false, error: "Only the listing owner can edit this listing." };
  }

  const nextCategory = patch.category ?? existing.category;
  const updated: Listing = {
    ...existing,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    description:
      patch.description !== undefined ? patch.description.trim() : existing.description,
    category: nextCategory,
    categoryLabel: CATEGORY_LABELS[nextCategory],
    condition: patch.condition ?? existing.condition,
    availabilityStatus: patch.availabilityStatus ?? existing.availabilityStatus,
    visibility: patch.visibility ?? existing.visibility,
    maxDurationDays: patch.maxDurationDays ?? existing.maxDurationDays,
    depositAmount: patch.depositAmount ?? existing.depositAmount,
    pickupSpot: patch.pickupSpot ?? existing.pickupSpot,
  };

  return {
    ok: true,
    data: {
      ...state,
      listings: state.listings.map((l) => (l.id === listingId ? updated : l)),
    },
  };
}

export function toggleListingAvailabilityInStore(
  state: DemoStoreState,
  actorId: string,
  listingId: string
): ActionResult<DemoStoreState> {
  const existing = state.listings.find((l) => l.id === listingId);
  if (!existing) return { ok: false, error: "Listing not found." };
  if (existing.ownerId !== actorId) {
    return { ok: false, error: "Only the listing owner can change availability." };
  }

  const nextStatus =
    existing.availabilityStatus === "available" ? "unavailable" : "available";

  return {
    ok: true,
    data: {
      ...state,
      listings: state.listings.map((l) =>
        l.id === listingId ? { ...l, availabilityStatus: nextStatus } : l
      ),
    },
  };
}

export function deleteListingInStore(
  state: DemoStoreState,
  actorId: string,
  listingId: string
): ActionResult<DemoStoreState> {
  const existing = state.listings.find((l) => l.id === listingId);
  if (!existing) return { ok: false, error: "Listing not found." };
  if (existing.ownerId !== actorId) {
    return { ok: false, error: "Only the listing owner can delete this listing." };
  }

  const hasOpenTx = state.borrowRequests.some(
    (b) =>
      b.listingId === listingId &&
      ["approved", "active", "return_requested"].includes(b.status)
  );

  if (hasOpenTx) {
    return {
      ok: false,
      error: "Complete active or approved handovers before deleting this listing.",
    };
  }

  return {
    ok: true,
    data: {
      ...state,
      listings: state.listings.filter((l) => l.id !== listingId),
      savedItems: state.savedItems.filter((s) => s.listingId !== listingId),
    },
  };
}

// ---------- Borrowing Workflow ----------

function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function createBorrowRequestInStore(
  state: DemoStoreState,
  actorId: string,
  input: {
    listingId: string;
    startDate: string;
    endDate: string;
    pickupSpot: string;
    message: string;
  }
): ActionResult<{ state: DemoStoreState; request: BorrowRequest }> {
  const listing = state.listings.find((l) => l.id === input.listingId);
  const borrower = state.users[actorId];
  if (!listing || !borrower) {
    return { ok: false, error: "Listing or user not found." };
  }
  if (listing.listingType !== "borrow") {
    return { ok: false, error: "Borrow requests are only allowed on borrow listings." };
  }
  if (listing.availabilityStatus !== "available") {
    return { ok: false, error: "This item is currently marked unavailable." };
  }
  if (listing.ownerId === actorId) {
    return { ok: false, error: "You cannot request to borrow your own listing." };
  }
  if (input.endDate < input.startDate) {
    return { ok: false, error: "Return date must be on or after pickup date." };
  }

  const duplicate = state.borrowRequests.some(
    (r) =>
      r.listingId === listing.id &&
      r.borrowerId === actorId &&
      ["pending", "approved", "active", "return_requested"].includes(r.status)
  );
  if (duplicate) {
    return {
      ok: false,
      error: "You already have an open borrow request for this item.",
    };
  }

  // Demo overlap check (production requires server-side DB constraint / RLS)
  const overlap = state.borrowRequests.find(
    (r) =>
      r.listingId === listing.id &&
      ["approved", "active", "return_requested"].includes(r.status) &&
      datesOverlap(input.startDate, input.endDate, r.startDate, r.endDate)
  );
  if (overlap) {
    return {
      ok: false,
      error: `Selected dates overlap an existing ${overlap.status} reservation (${overlap.startDate} to ${overlap.endDate}).`,
    };
  }

  const now = nowIso();
  const request: BorrowRequest = {
    id: makeId("breq"),
    listingId: listing.id,
    borrowerId: actorId,
    lenderId: listing.ownerId,
    startDate: input.startDate,
    endDate: input.endDate,
    message: input.message.trim(),
    pickupSpot: input.pickupSpot,
    status: "pending",
    borrowerHandoverConfirmed: false,
    lenderHandoverConfirmed: false,
    borrowerReturnRequested: false,
    lenderReturnConfirmed: false,
    conditionReports: [],
    createdAt: now,
    updatedAt: now,
  };

  const notifications = addNotification(
    state.notifications,
    listing.ownerId,
    "borrow_request_new",
    `New borrow request from ${borrower.shortName}`,
    `${borrower.name} requested "${listing.title}" (${input.startDate} to ${input.endDate}).`,
    "/account?tab=incoming"
  );

  return {
    ok: true,
    data: {
      request,
      state: {
        ...state,
        borrowRequests: [request, ...state.borrowRequests],
        notifications,
      },
    },
  };
}

export function respondToBorrowRequestInStore(
  state: DemoStoreState,
  actorId: string,
  requestId: string,
  decision: "approved" | "rejected"
): ActionResult<DemoStoreState> {
  const req = state.borrowRequests.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: "Borrow request not found." };
  if (req.lenderId !== actorId) {
    return { ok: false, error: "Only the lender can approve or reject this request." };
  }
  if (req.borrowerId === actorId) {
    return { ok: false, error: "You cannot approve your own borrow request." };
  }
  if (req.status !== "pending") {
    return { ok: false, error: "Only pending borrow requests can be decided." };
  }

  if (decision === "approved") {
    const overlap = state.borrowRequests.find(
      (r) =>
        r.id !== req.id &&
        r.listingId === req.listingId &&
        ["approved", "active", "return_requested"].includes(r.status) &&
        datesOverlap(req.startDate, req.endDate, r.startDate, r.endDate)
    );
    if (overlap) {
      return {
        ok: false,
        error: `Cannot approve: dates overlap another active/approved booking (${overlap.startDate} to ${overlap.endDate}).`,
      };
    }
  }

  const listing = state.listings.find((l) => l.id === req.listingId);
  const lender = state.users[actorId];
  const updatedReq: BorrowRequest = {
    ...req,
    status: decision,
    updatedAt: nowIso(),
  };

  const notifications = addNotification(
    state.notifications,
    req.borrowerId,
    decision === "approved" ? "borrow_request_approved" : "borrow_request_rejected",
    decision === "approved"
      ? `Borrow request approved by ${lender?.shortName ?? "Lender"}`
      : `Borrow request declined by ${lender?.shortName ?? "Lender"}`,
    decision === "approved"
      ? `Pickup ready at ${req.pickupSpot} for "${listing?.title ?? "item"}".`
      : `Your request for "${listing?.title ?? "item"}" was declined.`,
    "/account?tab=borrow-requests"
  );

  return {
    ok: true,
    data: {
      ...state,
      borrowRequests: state.borrowRequests.map((r) =>
        r.id === requestId ? updatedReq : r
      ),
      notifications,
    },
  };
}

export function cancelBorrowRequestInStore(
  state: DemoStoreState,
  actorId: string,
  requestId: string
): ActionResult<DemoStoreState> {
  const req = state.borrowRequests.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: "Borrow request not found." };
  if (req.borrowerId !== actorId) {
    return { ok: false, error: "Only the borrower can cancel this request." };
  }
  if (req.status !== "pending" && req.status !== "approved") {
    return { ok: false, error: "Active or completed borrows cannot be cancelled." };
  }

  return {
    ok: true,
    data: {
      ...state,
      borrowRequests: state.borrowRequests.map((r) =>
        r.id === requestId ? { ...r, status: "cancelled", updatedAt: nowIso() } : r
      ),
    },
  };
}

export function confirmBorrowHandoverInStore(
  state: DemoStoreState,
  actorId: string,
  requestId: string,
  conditionNote?: { condition: ItemCondition; notes: string }
): ActionResult<DemoStoreState> {
  const req = state.borrowRequests.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: "Borrow request not found." };
  const isBorrower = req.borrowerId === actorId;
  const isLender = req.lenderId === actorId;
  if (!isBorrower && !isLender) {
    return { ok: false, error: "Only transaction participants can confirm handover." };
  }
  if (req.status !== "approved") {
    return {
      ok: false,
      error: "Only approved borrow requests can confirm pickup handover.",
    };
  }

  const borrowerConfirmed = req.borrowerHandoverConfirmed || isBorrower;
  const lenderConfirmed = req.lenderHandoverConfirmed || isLender;
  const bothConfirmed = borrowerConfirmed && lenderConfirmed;

  const nextReports: ConditionReport[] = conditionNote
    ? [
        ...req.conditionReports,
        {
          id: makeId("cr"),
          stage: "handover",
          condition: conditionNote.condition,
          notes: conditionNote.notes.trim() || "Handover condition verified in person.",
          reportedByUserId: actorId,
          reportedAt: nowIso(),
        },
      ]
    : req.conditionReports;

  const updated: BorrowRequest = {
    ...req,
    borrowerHandoverConfirmed: borrowerConfirmed,
    lenderHandoverConfirmed: lenderConfirmed,
    status: bothConfirmed ? "active" : "approved",
    conditionReports: nextReports,
    updatedAt: nowIso(),
  };

  const otherUserId = isBorrower ? req.lenderId : req.borrowerId;
  const actor = state.users[actorId];
  const listing = state.listings.find((l) => l.id === req.listingId);
  const notifications = addNotification(
    state.notifications,
    otherUserId,
    "handover_confirmed",
    bothConfirmed
      ? `Handover complete: "${listing?.title ?? "Item"}" is Active`
      : `${actor?.shortName ?? "Peer"} confirmed pickup handover`,
    bothConfirmed
      ? "Both borrower and lender confirmed handover. Borrow window is now active."
      : "Confirm handover on your side once you meet at the campus pickup spot.",
    isBorrower ? "/account?tab=incoming" : "/account?tab=borrow-requests"
  );

  return {
    ok: true,
    data: {
      ...state,
      borrowRequests: state.borrowRequests.map((r) => (r.id === requestId ? updated : r)),
      notifications,
    },
  };
}

export function requestBorrowReturnInStore(
  state: DemoStoreState,
  actorId: string,
  requestId: string,
  conditionNote?: { condition: ItemCondition; notes: string }
): ActionResult<DemoStoreState> {
  const req = state.borrowRequests.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: "Borrow transaction not found." };
  if (req.borrowerId !== actorId) {
    return { ok: false, error: "Only the borrower can initiate return." };
  }
  if (req.status !== "active") {
    return { ok: false, error: "Only active borrows can request return." };
  }

  const nextReports: ConditionReport[] = conditionNote
    ? [
        ...req.conditionReports,
        {
          id: makeId("cr"),
          stage: "return",
          condition: conditionNote.condition,
          notes: conditionNote.notes.trim() || "Borrower initiated return handover.",
          reportedByUserId: actorId,
          reportedAt: nowIso(),
        },
      ]
    : req.conditionReports;

  const updated: BorrowRequest = {
    ...req,
    borrowerReturnRequested: true,
    status: "return_requested",
    conditionReports: nextReports,
    updatedAt: nowIso(),
  };

  const borrower = state.users[actorId];
  const listing = state.listings.find((l) => l.id === req.listingId);
  const notifications = addNotification(
    state.notifications,
    req.lenderId,
    "return_requested",
    `Return requested by ${borrower?.shortName ?? "Borrower"}`,
    `${borrower?.name ?? "Borrower"} marked "${listing?.title ?? "item"}" ready for return at ${req.pickupSpot}.`,
    "/account?tab=incoming"
  );

  return {
    ok: true,
    data: {
      ...state,
      borrowRequests: state.borrowRequests.map((r) => (r.id === requestId ? updated : r)),
      notifications,
    },
  };
}

export function confirmBorrowReturnInStore(
  state: DemoStoreState,
  actorId: string,
  requestId: string
): ActionResult<DemoStoreState> {
  const req = state.borrowRequests.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: "Borrow transaction not found." };
  if (req.lenderId !== actorId) {
    return { ok: false, error: "Only the lender can confirm the returned item." };
  }
  if (req.status !== "return_requested") {
    return {
      ok: false,
      error: "Borrower must mark return requested before lender confirms return.",
    };
  }

  const updated: BorrowRequest = {
    ...req,
    lenderReturnConfirmed: true,
    status: "completed",
    updatedAt: nowIso(),
  };

  const lender = state.users[actorId];
  const listing = state.listings.find((l) => l.id === req.listingId);
  const notifications = addNotification(
    state.notifications,
    req.borrowerId,
    "item_returned",
    `Return completed for "${listing?.title ?? "item"}"`,
    `${lender?.shortName ?? "Lender"} confirmed receipt of the returned item.`,
    "/account?tab=borrow-requests"
  );

  return {
    ok: true,
    data: {
      ...state,
      borrowRequests: state.borrowRequests.map((r) => (r.id === requestId ? updated : r)),
      notifications,
    },
  };
}

// ---------- Wanted Board ----------

export function createWantedPostInStore(
  state: DemoStoreState,
  actorId: string,
  input: Omit<WantedPost, "id" | "requesterId" | "status" | "createdAt">
): ActionResult<{ state: DemoStoreState; post: WantedPost }> {
  if (!state.users[actorId]) {
    return { ok: false, error: "Sign in to post on the Wanted Board." };
  }
  const post: WantedPost = {
    ...input,
    id: makeId("wanted"),
    requesterId: actorId,
    status: "open",
    createdAt: nowIso(),
  };
  return {
    ok: true,
    data: {
      post,
      state: {
        ...state,
        wantedPosts: [post, ...state.wantedPosts],
      },
    },
  };
}

export function updateWantedPostInStore(
  state: DemoStoreState,
  actorId: string,
  postId: string,
  patch: Partial<Omit<WantedPost, "id" | "requesterId" | "createdAt">>
): ActionResult<DemoStoreState> {
  const existing = state.wantedPosts.find((w) => w.id === postId);
  if (!existing) return { ok: false, error: "Wanted post not found." };
  if (existing.requesterId !== actorId) {
    return { ok: false, error: "Only the post owner can edit this wanted post." };
  }
  return {
    ok: true,
    data: {
      ...state,
      wantedPosts: state.wantedPosts.map((w) =>
        w.id === postId ? { ...w, ...patch } : w
      ),
    },
  };
}

export function deleteWantedPostInStore(
  state: DemoStoreState,
  actorId: string,
  postId: string
): ActionResult<DemoStoreState> {
  const existing = state.wantedPosts.find((w) => w.id === postId);
  if (!existing) return { ok: false, error: "Wanted post not found." };
  if (existing.requesterId !== actorId) {
    return { ok: false, error: "Only the post owner can delete this wanted post." };
  }
  return {
    ok: true,
    data: {
      ...state,
      wantedPosts: state.wantedPosts.filter((w) => w.id !== postId),
      wantedResponses: state.wantedResponses.filter((r) => r.wantedPostId !== postId),
    },
  };
}

export function respondToWantedPostInStore(
  state: DemoStoreState,
  actorId: string,
  input: { wantedPostId: string; listingId: string; message: string }
): ActionResult<DemoStoreState> {
  const post = state.wantedPosts.find((w) => w.id === input.wantedPostId);
  const listing = state.listings.find((l) => l.id === input.listingId);
  const responder = state.users[actorId];
  if (!post || !listing || !responder) {
    return { ok: false, error: "Wanted post or selected listing was not found." };
  }
  if (post.requesterId === actorId) {
    return { ok: false, error: "You cannot respond to your own wanted post." };
  }
  if (listing.ownerId !== actorId) {
    return { ok: false, error: "You can only offer one of your own listings." };
  }
  const duplicate = state.wantedResponses.some(
    (r) =>
      r.wantedPostId === post.id &&
      r.responderId === actorId &&
      r.listingId === listing.id &&
      r.status !== "rejected"
  );
  if (duplicate) {
    return { ok: false, error: "You already offered this listing on that post." };
  }

  const response: WantedResponse = {
    id: makeId("wresp"),
    wantedPostId: post.id,
    responderId: actorId,
    listingId: listing.id,
    message: input.message.trim(),
    status: "pending",
    createdAt: nowIso(),
  };

  const notifications = addNotification(
    state.notifications,
    post.requesterId,
    "wanted_response_new",
    `${responder.shortName} responded to your Wanted post`,
    `${responder.name} offered "${listing.title}" for "${post.title}".`,
    "/wanted"
  );

  return {
    ok: true,
    data: {
      ...state,
      wantedResponses: [response, ...state.wantedResponses],
      notifications,
    },
  };
}

export function decideWantedResponseInStore(
  state: DemoStoreState,
  actorId: string,
  responseId: string,
  decision: "accepted" | "rejected"
): ActionResult<DemoStoreState> {
  const response = state.wantedResponses.find((r) => r.id === responseId);
  if (!response) return { ok: false, error: "Response not found." };
  const post = state.wantedPosts.find((w) => w.id === response.wantedPostId);
  if (!post) return { ok: false, error: "Wanted post not found." };
  if (post.requesterId !== actorId) {
    return {
      ok: false,
      error: "Only the wanted post owner can accept or reject responses.",
    };
  }
  if (response.status !== "pending") {
    return { ok: false, error: "This response has already been decided." };
  }

  const listing = state.listings.find((l) => l.id === response.listingId);
  const requester = state.users[actorId];
  const notifications = addNotification(
    state.notifications,
    response.responderId,
    "wanted_response_decided",
    decision === "accepted"
      ? `${requester?.shortName ?? "Student"} accepted your offer`
      : `${requester?.shortName ?? "Student"} declined your offer`,
    `Offer for "${post.title}" (${listing?.title ?? "listing"}) was ${decision}.`,
    listing ? `/listings/${listing.id}` : "/wanted"
  );

  return {
    ok: true,
    data: {
      ...state,
      wantedResponses: state.wantedResponses.map((r) =>
        r.id === responseId ? { ...r, status: decision } : r
      ),
      wantedPosts:
        decision === "accepted"
          ? state.wantedPosts.map((w) =>
              w.id === post.id ? { ...w, status: "fulfilled" } : w
            )
          : state.wantedPosts,
      notifications,
    },
  };
}

// ---------- Saved Items, Notifications & Profile ----------

export function toggleSavedItemInStore(
  state: DemoStoreState,
  userId: string,
  listingId: string
): ActionResult<{ state: DemoStoreState; saved: boolean }> {
  if (!userId || !state.users[userId]) {
    return { ok: false, error: "Please sign in to save listings." };
  }
  const listingExists = state.listings.some((l) => l.id === listingId);
  if (!listingExists) {
    return { ok: false, error: "Listing not found." };
  }
  const exists = state.savedItems.some(
    (s) => s.userId === userId && s.listingId === listingId
  );
  const nextSaved = exists
    ? state.savedItems.filter((s) => !(s.userId === userId && s.listingId === listingId))
    : [{ userId, listingId, savedAt: nowIso() }, ...state.savedItems];

  return {
    ok: true,
    data: {
      saved: !exists,
      state: { ...state, savedItems: nextSaved },
    },
  };
}

export function updateProfileInStore(
  state: DemoStoreState,
  actorId: string,
  targetUserId: string,
  patch: {
    name?: string;
    department?: string;
    yearOfStudy?: string;
    campusZone?: string;
    bio?: string;
    notificationPrefs?: Partial<NotificationPreferences>;
  }
): ActionResult<DemoStoreState> {
  if (actorId !== targetUserId) {
    return { ok: false, error: "Users cannot modify another student's profile." };
  }
  const existing = state.users[targetUserId];
  if (!existing) return { ok: false, error: "User profile not found." };

  const trimmedName = patch.name !== undefined ? patch.name.trim() : existing.name;
  const parts = trimmedName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : trimmedName.slice(0, 2).toUpperCase();
  const shortName =
    parts.length >= 2 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : trimmedName;

  const updated = {
    ...existing,
    name: trimmedName,
    shortName,
    initials,
    department: patch.department ?? existing.department,
    yearOfStudy: patch.yearOfStudy ?? existing.yearOfStudy,
    campusZone: patch.campusZone ?? existing.campusZone,
    bio: patch.bio ?? existing.bio,
    notificationPrefs: patch.notificationPrefs
      ? { ...existing.notificationPrefs, ...patch.notificationPrefs }
      : existing.notificationPrefs,
  };

  return {
    ok: true,
    data: {
      ...state,
      users: { ...state.users, [targetUserId]: updated },
    },
  };
}

// ---------- Demo Authentication (Registration & Login) ----------

export function registerDemoUserInStore(
  state: DemoStoreState,
  input: {
    fullName: string;
    email: string;
    password: string;
    collegeId: string;
  }
): ActionResult<{ state: DemoStoreState; user: User }> {
  const trimmedName = input.fullName.trim();
  if (trimmedName.length < 2) {
    return { ok: false, error: "Enter your full name (min 2 characters)." };
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { ok: false, error: "Enter a valid college email address." };
  }

  if (!input.password || input.password.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters." };
  }

  const college = DEMO_COLLEGES.find((c) => c.id === input.collegeId);
  if (!college) {
    return { ok: false, error: "Please select a valid college." };
  }

  const duplicate = Object.values(state.users).some(
    (u) => u.email.trim().toLowerCase() === normalizedEmail
  );
  if (duplicate) {
    return {
      ok: false,
      error: "An account with this college email already exists. Please log in instead.",
    };
  }

  const parts = trimmedName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : trimmedName.slice(0, 2).toUpperCase();
  const shortName =
    parts.length >= 2 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : trimmedName;

  const newUser: User = {
    id: makeId("user"),
    name: trimmedName,
    shortName,
    initials,
    email: normalizedEmail,
    collegeId: college.id,
    collegeName: college.name,
    department: "Undergraduate Student",
    yearOfStudy: "Current Student",
    bio: `Joined BorrowBox at ${college.shortName}.`,
    campusZone: DEMO_CAMPUS.zones[0].shortLabel,
    roleSummary: "Newly registered demo student",
    isVerifiedDemo: false,
    demoTrustScore: 90,
    completedHandovers: 0,
    rating: 5.0,
    onTimeRate: 100,
    responseEstimate: "New member",
    notificationPrefs: {
      requestUpdates: true,
      handoverReminders: true,
      wantedAlerts: true,
    },
  };

  const notifications = addNotification(
    state.notifications,
    newUser.id,
    "listing_published",
    `Welcome to BorrowBox, ${shortName}`,
    "Your demo student account is ready. Browse items to borrow or list gear you own to lend.",
    "/browse"
  );

  return {
    ok: true,
    data: {
      user: newUser,
      state: {
        ...state,
        currentUserId: newUser.id,
        users: { ...state.users, [newUser.id]: newUser },
        demoCredentials: {
          ...state.demoCredentials,
          [normalizedEmail]: input.password,
        },
        notifications,
      },
    },
  };
}

export function loginDemoUserInStore(
  state: DemoStoreState,
  input: { email: string; password: string }
): ActionResult<{ state: DemoStoreState; user: User }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = Object.values(state.users).find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (!user) {
    return {
      ok: false,
      error: "No demo account found for that college email.",
    };
  }
  const expectedPassword = state.demoCredentials[normalizedEmail];
  if (!expectedPassword || expectedPassword !== input.password) {
    return {
      ok: false,
      error: "Incorrect password for this demo account.",
    };
  }

  return {
    ok: true,
    data: {
      user,
      state: {
        ...state,
        currentUserId: user.id,
      },
    },
  };
}
