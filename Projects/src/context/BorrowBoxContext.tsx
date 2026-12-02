"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import { createInitialDemoState } from "@/data/seedData";
import {
  cancelBorrowRequestInStore,
  confirmBorrowHandoverInStore,
  confirmBorrowReturnInStore,
  createBorrowRequestInStore,
  createListingInStore,
  CreateListingInput,
  createWantedPostInStore,
  decideWantedResponseInStore,
  deleteListingInStore,
  deleteWantedPostInStore,
  DEMO_STORAGE_KEY,
  loadInitialSeedStore,
  loginDemoUserInStore,
  parseDemoStore,
  registerDemoUserInStore,
  requestBorrowReturnInStore,
  respondToBorrowRequestInStore,
  respondToWantedPostInStore,
  sanitizeStateForPersistence,
  toggleListingAvailabilityInStore,
  toggleSavedItemInStore,
  updateListingInStore,
  updateProfileInStore,
  updateWantedPostInStore,
} from "@/lib/marketplaceAdapter";
import {
  ActionResult,
  BorrowRequest,
  DemoStoreState,
  ItemCondition,
  Listing,
  Notification,
  NotificationPreferences,
  User,
  WantedPost,
  WantedResponse,
} from "@/types/borrowbox";

export interface ToastItem {
  id: string;
  message: string;
  tone: "success" | "error" | "info";
}

const SERVER_SNAPSHOT: DemoStoreState = createInitialDemoState();
let cachedRaw: string | null | undefined = undefined;
let cachedSnapshot: DemoStoreState = SERVER_SNAPSHOT;
let memoryOnlyFallback = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === DEMO_STORAGE_KEY) {
      memoryOnlyFallback = false;
      cachedRaw = undefined;
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getClientSnapshot(): DemoStoreState {
  if (memoryOnlyFallback) {
    return cachedSnapshot;
  }
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    const parsed = parseDemoStore(raw);
    if (parsed) {
      cachedRaw = raw;
      cachedSnapshot = parsed;
      return cachedSnapshot;
    }
    cachedRaw = raw;
    cachedSnapshot = loadInitialSeedStore();
    return cachedSnapshot;
  } catch {
    return cachedSnapshot;
  }
}

function getServerSnapshot(): DemoStoreState {
  return SERVER_SNAPSHOT;
}

function writeSnapshot(next: DemoStoreState): void {
  cachedSnapshot = next;
  try {
    const serializable = sanitizeStateForPersistence(next);
    const raw = JSON.stringify(serializable);
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    const verified = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (verified === raw) {
      cachedRaw = raw;
      memoryOnlyFallback = false;
    } else {
      memoryOnlyFallback = true;
    }
  } catch {
    // Keep runtime session active in memory if localStorage quota or private mode blocks writes.
    memoryOnlyFallback = true;
  }
  notifyListeners();
}

const subscribeNoop = () => () => {};

interface BorrowBoxContextValue {
  isHydrated: boolean;
  state: DemoStoreState;
  currentUser: User | null;
  allUsers: User[];
  selectedZoneId: string;
  setSelectedZoneId: (zoneId: string) => void;
  registerDemoUser: (input: {
    fullName: string;
    email: string;
    password: string;
    collegeId: string;
  }) => ActionResult<User>;
  loginDemoUser: (input: { email: string; password: string }) => ActionResult<User>;
  switchDemoUser: (userId: string) => void;
  signOutDemo: () => void;
  wasExplicitSignOut: () => boolean;
  clearExplicitSignOut: () => void;
  resetDemoData: () => void;
  notifications: Notification[];
  savedListingIds: string[];
  toasts: ToastItem[];
  showToast: (message: string, tone?: ToastItem["tone"]) => void;
  dismissToast: (id: string) => void;
  // Actions
  createListing: (input: CreateListingInput) => ActionResult<Listing>;
  updateListing: (
    listingId: string,
    patch: Partial<CreateListingInput>
  ) => ActionResult;
  toggleListingAvailability: (listingId: string) => ActionResult;
  deleteListing: (listingId: string) => ActionResult;
  toggleSaved: (listingId: string) => ActionResult<boolean>;
  createBorrowRequest: (input: {
    listingId: string;
    startDate: string;
    endDate: string;
    pickupSpot: string;
    message: string;
  }) => ActionResult<BorrowRequest>;
  respondToBorrowRequest: (
    requestId: string,
    decision: "approved" | "rejected"
  ) => ActionResult;
  cancelBorrowRequest: (requestId: string) => ActionResult;
  confirmBorrowHandover: (
    requestId: string,
    conditionNote?: { condition: ItemCondition; notes: string }
  ) => ActionResult;
  requestBorrowReturn: (
    requestId: string,
    conditionNote?: { condition: ItemCondition; notes: string }
  ) => ActionResult;
  confirmBorrowReturn: (requestId: string) => ActionResult;
  createWantedPost: (
    input: Omit<WantedPost, "id" | "requesterId" | "status" | "createdAt">
  ) => ActionResult<WantedPost>;
  updateWantedPost: (
    postId: string,
    patch: Partial<Omit<WantedPost, "id" | "requesterId" | "createdAt">>
  ) => ActionResult;
  deleteWantedPost: (postId: string) => ActionResult;
  respondToWantedPost: (input: {
    wantedPostId: string;
    listingId: string;
    message: string;
  }) => ActionResult;
  decideWantedResponse: (
    responseId: string,
    decision: "accepted" | "rejected"
  ) => ActionResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateProfile: (
    targetUserId: string,
    patch: {
      name?: string;
      department?: string;
      yearOfStudy?: string;
      campusZone?: string;
      bio?: string;
      notificationPrefs?: Partial<NotificationPreferences>;
    }
  ) => ActionResult;
  getUserById: (userId: string) => User | undefined;
  getResponsesForPost: (postId: string) => WantedResponse[];
}

const BorrowBoxContext = createContext<BorrowBoxContextValue | null>(null);

export function BorrowBoxProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(
    subscribeStore,
    getClientSnapshot,
    getServerSnapshot
  );

  const isHydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastItem["tone"] = "success") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const currentUser =
    state.currentUserId && state.users[state.currentUserId]
      ? state.users[state.currentUserId]
      : null;

  const allUsers = Object.values(state.users);

  const runMutation = useCallback(
    <T = undefined,>(
      fn: (
        current: DemoStoreState,
        actorId: string
      ) => ActionResult<{ state: DemoStoreState; payload?: T } | DemoStoreState>
    ): ActionResult<T> => {
      const current = getClientSnapshot();
      if (!current.currentUserId || !current.users[current.currentUserId]) {
        const msg = "Please sign in to a demo student account first.";
        showToast(msg, "error");
        return { ok: false, error: msg };
      }
      const res = fn(current, current.currentUserId);
      if (!res.ok || !res.data) {
        if (res.error) showToast(res.error, "error");
        return { ok: false, error: res.error };
      }
      if ("state" in res.data) {
        writeSnapshot(res.data.state);
        return { ok: true, data: res.data.payload };
      }
      writeSnapshot(res.data);
      return { ok: true };
    },
    [showToast]
  );

  const setSelectedZoneId = useCallback(
    (zoneId: string) => {
      const current = getClientSnapshot();
      if (!current.currentUserId || !current.users[current.currentUserId]) {
        showToast("Please sign in to update campus zone.", "error");
        return;
      }
      writeSnapshot({ ...current, selectedZoneId: zoneId });
      showToast("Campus handover zone updated.", "info");
    },
    [showToast]
  );

  const explicitSignOutRef = React.useRef(false);

  const registerDemoUser = useCallback(
    (input: {
      fullName: string;
      email: string;
      password: string;
      collegeId: string;
    }): ActionResult<User> => {
      const current = getClientSnapshot();
      const res = registerDemoUserInStore(current, input);
      if (!res.ok || !res.data) {
        if (res.error) showToast(res.error, "error");
        return { ok: false, error: res.error };
      }
      explicitSignOutRef.current = false;
      writeSnapshot(res.data.state);
      showToast(`Welcome to BorrowBox, ${res.data.user.shortName}!`);
      return { ok: true, data: res.data.user };
    },
    [showToast]
  );

  const loginDemoUser = useCallback(
    (input: { email: string; password: string }): ActionResult<User> => {
      const current = getClientSnapshot();
      const res = loginDemoUserInStore(current, input);
      if (!res.ok || !res.data) {
        if (res.error) showToast(res.error, "error");
        return { ok: false, error: res.error };
      }
      explicitSignOutRef.current = false;
      writeSnapshot(res.data.state);
      showToast(`Signed in as ${res.data.user.name}.`);
      return { ok: true, data: res.data.user };
    },
    [showToast]
  );

  const switchDemoUser = useCallback(
    (userId: string) => {
      const current = getClientSnapshot();
      const target = current.users[userId];
      if (!target) return;
      explicitSignOutRef.current = false;
      writeSnapshot({ ...current, currentUserId: userId });
      showToast(`Switched demo session to ${target.name}.`, "info");
    },
    [showToast]
  );

  const signOutDemo = useCallback(() => {
    explicitSignOutRef.current = true;
    const current = getClientSnapshot();
    writeSnapshot({ ...current, currentUserId: null });
    showToast("Signed out of demo session.", "info");
  }, [showToast]);

  const wasExplicitSignOut = useCallback(() => explicitSignOutRef.current, []);
  const clearExplicitSignOut = useCallback(() => {
    explicitSignOutRef.current = false;
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = loadInitialSeedStore();
    memoryOnlyFallback = false;
    cachedRaw = undefined;
    writeSnapshot(fresh);
    showToast("Demo marketplace data reset to initial seed state.", "info");
  }, [showToast]);

  const createListing = useCallback(
    (input: CreateListingInput): ActionResult<Listing> => {
      const current = getClientSnapshot();
      if (!current.currentUserId || !current.users[current.currentUserId]) {
        const msg = "Please sign in to a demo account to publish a listing.";
        showToast(msg, "error");
        return { ok: false, error: msg };
      }
      const res = createListingInStore(current, current.currentUserId, input);
      if (!res.ok || !res.data) {
        if (res.error) showToast(res.error, "error");
        return { ok: false, error: res.error };
      }
      writeSnapshot(res.data.state);
      showToast(`Published "${res.data.listing.title}"!`);
      return { ok: true, data: res.data.listing };
    },
    [showToast]
  );

  const updateListing = useCallback(
    (listingId: string, patch: Partial<CreateListingInput>) => {
      const res = runMutation((curr, actor) =>
        updateListingInStore(curr, actor, listingId, patch)
      );
      if (res.ok) showToast("Listing updated.");
      return res;
    },
    [runMutation, showToast]
  );

  const toggleListingAvailability = useCallback(
    (listingId: string) => {
      const res = runMutation((curr, actor) =>
        toggleListingAvailabilityInStore(curr, actor, listingId)
      );
      if (res.ok) showToast("Listing availability updated.");
      return res;
    },
    [runMutation, showToast]
  );

  const deleteListing = useCallback(
    (listingId: string) => {
      const res = runMutation((curr, actor) =>
        deleteListingInStore(curr, actor, listingId)
      );
      if (res.ok) showToast("Listing deleted.");
      return res;
    },
    [runMutation, showToast]
  );

  const toggleSaved = useCallback(
    (listingId: string): ActionResult<boolean> => {
      const current = getClientSnapshot();
      if (!current.currentUserId || !current.users[current.currentUserId]) {
        const msg = "Sign in to a demo account to bookmark items.";
        showToast(msg, "error");
        return { ok: false, error: msg };
      }
      const res = toggleSavedItemInStore(current, current.currentUserId, listingId);
      if (!res.ok || !res.data) {
        if (res.error) showToast(res.error, "error");
        return { ok: false, error: res.error };
      }
      writeSnapshot(res.data.state);
      showToast(
        res.data.saved ? "Saved to your watchlist." : "Removed from Saved Items.",
        "info"
      );
      return { ok: true, data: res.data.saved };
    },
    [showToast]
  );

  const createBorrowRequest = useCallback(
    (input: {
      listingId: string;
      startDate: string;
      endDate: string;
      pickupSpot: string;
      message: string;
    }): ActionResult<BorrowRequest> => {
      const current = getClientSnapshot();
      if (!current.currentUserId || !current.users[current.currentUserId]) {
        const msg = "Please sign in to submit a borrow request.";
        showToast(msg, "error");
        return { ok: false, error: msg };
      }
      const res = createBorrowRequestInStore(
        current,
        current.currentUserId,
        input
      );
      if (!res.ok || !res.data) {
        if (res.error) showToast(res.error, "error");
        return { ok: false, error: res.error };
      }
      writeSnapshot(res.data.state);
      showToast("Borrow request submitted to lender!");
      return { ok: true, data: res.data.request };
    },
    [showToast]
  );

  const respondToBorrowRequest = useCallback(
    (requestId: string, decision: "approved" | "rejected") => {
      const res = runMutation((curr, actor) =>
        respondToBorrowRequestInStore(curr, actor, requestId, decision)
      );
      if (res.ok) {
        showToast(
          decision === "approved"
            ? "Borrow request approved."
            : "Borrow request rejected."
        );
      }
      return res;
    },
    [runMutation, showToast]
  );

  const cancelBorrowRequest = useCallback(
    (requestId: string) => {
      const res = runMutation((curr, actor) =>
        cancelBorrowRequestInStore(curr, actor, requestId)
      );
      if (res.ok) showToast("Borrow request cancelled.", "info");
      return res;
    },
    [runMutation, showToast]
  );

  const confirmBorrowHandover = useCallback(
    (
      requestId: string,
      conditionNote?: { condition: ItemCondition; notes: string }
    ) => {
      const res = runMutation((curr, actor) =>
        confirmBorrowHandoverInStore(curr, actor, requestId, conditionNote)
      );
      if (res.ok) showToast("Pickup handover confirmation recorded.");
      return res;
    },
    [runMutation, showToast]
  );

  const requestBorrowReturn = useCallback(
    (
      requestId: string,
      conditionNote?: { condition: ItemCondition; notes: string }
    ) => {
      const res = runMutation((curr, actor) =>
        requestBorrowReturnInStore(curr, actor, requestId, conditionNote)
      );
      if (res.ok) showToast("Return request sent to lender.");
      return res;
    },
    [runMutation, showToast]
  );

  const confirmBorrowReturn = useCallback(
    (requestId: string) => {
      const res = runMutation((curr, actor) =>
        confirmBorrowReturnInStore(curr, actor, requestId)
      );
      if (res.ok) showToast("Return confirmed! Borrow transaction completed.");
      return res;
    },
    [runMutation, showToast]
  );

  const createWantedPost = useCallback(
    (
      input: Omit<WantedPost, "id" | "requesterId" | "status" | "createdAt">
    ): ActionResult<WantedPost> => {
      const current = getClientSnapshot();
      if (!current.currentUserId) {
        const msg = "Please sign in to post on the Wanted Board.";
        showToast(msg, "error");
        return { ok: false, error: msg };
      }
      const res = createWantedPostInStore(current, current.currentUserId, input);
      if (!res.ok || !res.data) {
        if (res.error) showToast(res.error, "error");
        return { ok: false, error: res.error };
      }
      writeSnapshot(res.data.state);
      showToast("Study request posted to Wanted Board!");
      return { ok: true, data: res.data.post };
    },
    [showToast]
  );

  const updateWantedPost = useCallback(
    (
      postId: string,
      patch: Partial<Omit<WantedPost, "id" | "requesterId" | "createdAt">>
    ) => {
      const res = runMutation((curr, actor) =>
        updateWantedPostInStore(curr, actor, postId, patch)
      );
      if (res.ok) showToast("Wanted post updated.");
      return res;
    },
    [runMutation, showToast]
  );

  const deleteWantedPost = useCallback(
    (postId: string) => {
      const res = runMutation((curr, actor) =>
        deleteWantedPostInStore(curr, actor, postId)
      );
      if (res.ok) showToast("Wanted post deleted.", "info");
      return res;
    },
    [runMutation, showToast]
  );

  const respondToWantedPost = useCallback(
    (input: { wantedPostId: string; listingId: string; message: string }) => {
      const res = runMutation((curr, actor) =>
        respondToWantedPostInStore(curr, actor, input)
      );
      if (res.ok) showToast("Offer sent to requester!");
      return res;
    },
    [runMutation, showToast]
  );

  const decideWantedResponse = useCallback(
    (responseId: string, decision: "accepted" | "rejected") => {
      const res = runMutation((curr, actor) =>
        decideWantedResponseInStore(curr, actor, responseId, decision)
      );
      if (res.ok) {
        showToast(
          decision === "accepted"
            ? "Offer accepted! Post marked fulfilled."
            : "Offer declined.",
          "info"
        );
      }
      return res;
    },
    [runMutation, showToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    const current = getClientSnapshot();
    if (!current.currentUserId || !current.users[current.currentUserId]) return;
    writeSnapshot({
      ...current,
      notifications: current.notifications.map((n) =>
        n.id === id && n.userId === current.currentUserId
          ? { ...n, unread: false }
          : n
      ),
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const current = getClientSnapshot();
    if (!current.currentUserId || !current.users[current.currentUserId]) return;
    writeSnapshot({
      ...current,
      notifications: current.notifications.map((n) =>
        n.userId === current.currentUserId ? { ...n, unread: false } : n
      ),
    });
  }, []);

  const updateProfile = useCallback(
    (
      targetUserId: string,
      patch: {
        name?: string;
        department?: string;
        yearOfStudy?: string;
        campusZone?: string;
        bio?: string;
        notificationPrefs?: Partial<NotificationPreferences>;
      }
    ) => {
      const res = runMutation((curr, actor) =>
        updateProfileInStore(curr, actor, targetUserId, patch)
      );
      if (res.ok) showToast("Profile preferences saved.");
      return res;
    },
    [runMutation, showToast]
  );

  const notifications = currentUser
    ? state.notifications.filter((n) => n.userId === currentUser.id)
    : [];

  const savedListingIds = currentUser
    ? state.savedItems
        .filter((s) => s.userId === currentUser.id)
        .map((s) => s.listingId)
    : [];

  const getUserById = useCallback(
    (userId: string) => state.users[userId],
    [state.users]
  );

  const getResponsesForPost = useCallback(
    (postId: string) =>
      state.wantedResponses.filter((r) => r.wantedPostId === postId),
    [state.wantedResponses]
  );

  return (
    <BorrowBoxContext.Provider
      value={{
        isHydrated,
        state,
        currentUser,
        allUsers,
        selectedZoneId: state.selectedZoneId,
        setSelectedZoneId,
        registerDemoUser,
        loginDemoUser,
        switchDemoUser,
        signOutDemo,
        wasExplicitSignOut,
        clearExplicitSignOut,
        resetDemoData,
        notifications,
        savedListingIds,
        toasts,
        showToast,
        dismissToast,
        createListing,
        updateListing,
        toggleListingAvailability,
        deleteListing,
        toggleSaved,
        createBorrowRequest,
        respondToBorrowRequest,
        cancelBorrowRequest,
        confirmBorrowHandover,
        requestBorrowReturn,
        confirmBorrowReturn,
        createWantedPost,
        updateWantedPost,
        deleteWantedPost,
        respondToWantedPost,
        decideWantedResponse,
        markNotificationRead,
        markAllNotificationsRead,
        updateProfile,
        getUserById,
        getResponsesForPost,
      }}
    >
      {children}
    </BorrowBoxContext.Provider>
  );
}

export function useBorrowBox(): BorrowBoxContextValue {
  const ctx = useContext(BorrowBoxContext);
  if (!ctx) {
    throw new Error("useBorrowBox must be used inside BorrowBoxProvider");
  }
  return ctx;
}
