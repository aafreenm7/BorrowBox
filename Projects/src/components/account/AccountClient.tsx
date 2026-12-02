"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock,
  HandHelping,
  Inbox,
  Package,
  Settings,
  UserCheck,
} from "lucide-react";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { MyListingsSection } from "@/components/account/MyListingsSection";
import { NotificationsSection } from "@/components/account/NotificationsSection";
import { ProfileSection } from "@/components/account/ProfileSection";
import { SavedItemsSection } from "@/components/account/SavedItemsSection";
import { SettingsSection } from "@/components/account/SettingsSection";
import { TransactionsSection } from "@/components/account/TransactionsSection";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type AccountTab =
  | "profile"
  | "activity"
  | "borrow-requests"
  | "incoming"
  | "listings"
  | "active"
  | "completed"
  | "saved"
  | "notifications"
  | "settings";

const VALID_TABS: AccountTab[] = [
  "profile",
  "activity",
  "borrow-requests",
  "incoming",
  "listings",
  "active",
  "completed",
  "saved",
  "notifications",
  "settings",
];

export function AccountClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, currentUser, savedListingIds, notifications } = useBorrowBox();

  const rawTab = searchParams.get("tab");
  const hasExplicitTab = Boolean(
    rawTab && (VALID_TABS as string[]).includes(rawTab)
  );
  const activeTab: AccountTab = hasExplicitTab
    ? (rawTab as AccountTab)
    : "profile";

  const setTab = (next: AccountTab) => {
    router.replace(next === "profile" ? "/account" : `/account?tab=${next}`, {
      scroll: false,
    });
  };

  const counts = useMemo(() => {
    if (!currentUser) {
      return {
        listings: 0,
        borrows: 0,
        incoming: 0,
        active: 0,
        completed: 0,
        saved: 0,
        unreadNotifs: 0,
      };
    }
    const involved = state.borrowRequests.filter(
      (b) => b.borrowerId === currentUser.id || b.lenderId === currentUser.id
    );
    return {
      listings: state.listings.filter((l) => l.ownerId === currentUser.id).length,
      borrows: state.borrowRequests.filter(
        (b) => b.borrowerId === currentUser.id
      ).length,
      incoming: state.borrowRequests.filter((b) => b.lenderId === currentUser.id)
        .length,
      active: involved.filter((b) =>
        ["approved", "active", "return_requested"].includes(b.status)
      ).length,
      completed: involved.filter((b) => b.status === "completed").length,
      saved: savedListingIds.length,
      unreadNotifs: notifications.filter((n) => n.unread).length,
    };
  }, [state, currentUser, savedListingIds.length, notifications]);

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-8">
        <Card>
          <CardContent className="pt-6 text-center space-y-4">
            <h1 className="text-[20px] font-bold text-on-surface">
              Sign in to view your profile
            </h1>
            <p className="text-[13px] text-on-surface-variant">
              Create a new student account or log in to manage lending listings,
              borrow requests, saved items, and settings.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Link
                href="/login"
                className="flex-1 h-10 rounded-xl bg-secondary text-on-secondary text-[13px] font-semibold inline-flex items-center justify-center"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="flex-1 h-10 rounded-xl bg-surface-container-low text-on-surface border border-outline-variant text-[13px] font-semibold inline-flex items-center justify-center"
              >
                Create account
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const navItems: {
    id: AccountTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: "profile", label: "My Profile", icon: UserCheck },
    {
      id: "activity",
      label: "My Activity",
      icon: Activity,
      count: counts.active,
    },
    {
      id: "borrow-requests",
      label: "My Borrow Requests",
      icon: HandHelping,
      count: counts.borrows,
    },
    {
      id: "incoming",
      label: "Requests Received",
      icon: Inbox,
      count: counts.incoming,
    },
    {
      id: "listings",
      label: "My Lending Listings",
      icon: Package,
      count: counts.listings,
    },
    {
      id: "active",
      label: "Active Borrowings",
      icon: Clock,
      count: counts.active,
    },
    {
      id: "completed",
      label: "Completed Borrowings",
      icon: CheckCircle2,
      count: counts.completed,
    },
    { id: "saved", label: "Saved Items", icon: Bookmark, count: counts.saved },
    {
      id: "notifications",
      label: "Notifications",
      icon: Bell,
      count: counts.unreadNotifs,
    },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const activeNavMeta = navItems.find((i) => i.id === activeTab);

  return (
    <div className="space-y-4">
      {/* Mobile Sub-page Back Header when viewing a specific ?tab= */}
      {hasExplicitTab && (
        <div className="lg:hidden flex items-center gap-2 pb-1">
          <button
            type="button"
            onClick={() => router.replace("/account", { scroll: false })}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-secondary cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Profile</span>
          </button>
          <span className="text-on-surface-variant text-[13px]">/</span>
          <span className="text-[13px] font-semibold text-on-surface truncate">
            {activeNavMeta?.label ?? "Details"}
          </span>
        </div>
      )}

      {/* Mobile Profile Hub (shown on <lg when no ?tab= is active) */}
      {!hasExplicitTab && (
        <div className="lg:hidden space-y-4">
          <div className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold text-[16px] flex items-center justify-center shrink-0">
                {currentUser.initials}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-[17px] font-bold text-on-surface truncate">
                    {currentUser.name}
                  </h1>
                  <Badge
                    variant={currentUser.isVerifiedDemo ? "available" : "neutral"}
                  >
                    {currentUser.isVerifiedDemo ? "Demo Verified" : "Demo"}
                  </Badge>
                </div>
                <p className="text-[12px] text-on-surface-variant truncate">
                  {currentUser.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                router.replace("/account?tab=profile", { scroll: false })
              }
              className="text-[12px] font-semibold text-secondary shrink-0 cursor-pointer"
            >
              View Profile
            </button>
          </div>

          <div className="rounded-xl bg-surface-container-lowest border border-outline-variant divide-y divide-outline-variant overflow-hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    router.replace(`/account?tab=${item.id}`, { scroll: false })
                  }
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-surface-container-low transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-secondary shrink-0" />
                    <span className="text-[14px] font-medium text-on-surface truncate">
                      {item.label}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    {typeof item.count === "number" && item.count > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-semibold text-on-surface-variant tabular-nums">
                        {item.count}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-on-surface-variant" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Desktop 2-Column Layout + Mobile Active Tab View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3">
          <div className="rounded-xl bg-surface-container-lowest p-1.5 border border-outline-variant flex flex-col gap-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap",
                    active
                      ? "bg-secondary text-on-secondary"
                      : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === "number" && item.count > 0 && (
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums",
                        active
                          ? "bg-white/20 text-on-secondary"
                          : "bg-surface-container text-on-surface-variant"
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        <div
          className={cn(
            "lg:col-span-9 min-w-0",
            !hasExplicitTab && "hidden lg:block"
          )}
        >
          {activeTab === "profile" && <ProfileSection />}
          {activeTab === "activity" && <TransactionsSection scope="activity" />}
          {activeTab === "borrow-requests" && (
            <TransactionsSection scope="borrowing" />
          )}
          {activeTab === "incoming" && <TransactionsSection scope="incoming" />}
          {activeTab === "listings" && <MyListingsSection />}
          {activeTab === "active" && <TransactionsSection scope="active" />}
          {activeTab === "completed" && (
            <TransactionsSection scope="completed" />
          )}
          {activeTab === "saved" && <SavedItemsSection />}
          {activeTab === "notifications" && <NotificationsSection />}
          {activeTab === "settings" && (
            <SettingsSection onNavigateProfile={() => setTab("profile")} />
          )}
        </div>
      </div>
    </div>
  );
}
