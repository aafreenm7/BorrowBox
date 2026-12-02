"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Compass,
  Home,
  Package,
  Plus,
  Search,
  Settings,
  User as UserIcon,
  X,
} from "lucide-react";
import { DEMO_CAMPUS } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { ResilientImage } from "@/components/shared/ResilientImage";
import { cn } from "@/lib/utils";

const ACTIVITY_TABS = new Set([
  "activity",
  "borrow-requests",
  "incoming",
  "active",
  "completed",
]);

const PROTECTED_PREFIXES = [
  "/browse",
  "/lend",
  "/account",
  "/listings",
  "/wanted",
];

function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function getStackTitle(pathname: string): string | null {
  if (pathname.startsWith("/listings/")) return "Item Details";
  if (pathname === "/lend") return "Lend an Item";
  return null;
}

function isAuthRoute(pathname: string, hasUser: boolean): boolean {
  if (pathname === "/register" || pathname === "/login") return true;
  if (!hasUser) return true;
  return false;
}

function AuthRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    isHydrated,
    currentUser,
    wasExplicitSignOut,
    clearExplicitSignOut,
  } = useBorrowBox();

  const needsAuth = isProtectedRoute(pathname);
  const queryString = searchParams.toString();
  const requestedDestination = queryString
    ? `${pathname}?${queryString}`
    : pathname;

  useEffect(() => {
    if (!isHydrated) return;
    if (!needsAuth) {
      if (wasExplicitSignOut()) clearExplicitSignOut();
      return;
    }
    if (!currentUser) {
      if (wasExplicitSignOut()) {
        clearExplicitSignOut();
        router.replace("/login");
      } else {
        router.replace(
          `/login?next=${encodeURIComponent(requestedDestination)}`
        );
      }
    }
  }, [
    needsAuth,
    isHydrated,
    currentUser,
    requestedDestination,
    router,
    wasExplicitSignOut,
    clearExplicitSignOut,
  ]);

  if (needsAuth && !isHydrated) {
    return (
      <div className="py-16 text-center text-[13px] text-on-surface-variant">
        Checking your campus session...
      </div>
    );
  }

  if (needsAuth && !currentUser) {
    return (
      <div className="py-16 text-center text-[13px] text-on-surface-variant">
        Redirecting to log in...
      </div>
    );
  }

  return <>{children}</>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { toasts, dismissToast } = useBorrowBox();

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <Suspense
        fallback={
          <header className="sticky top-0 z-40 w-full h-14 md:h-16 bg-surface-container-lowest border-b border-outline-variant" />
        }
      >
        <AppHeader />
      </Suspense>

      <main className="flex-1 flex flex-col w-full bg-surface pb-24 md:pb-12">
        <div className="w-full max-w-5xl mx-auto px-4 md:px-6 py-4 md:py-6">
          <Suspense
            fallback={
              <div className="py-16 text-center text-[13px] text-on-surface-variant">
                Loading BorrowBox...
              </div>
            }
          >
            <AuthRouteGuard>{children}</AuthRouteGuard>
          </Suspense>
        </div>
      </main>

      {/* Global Toast Viewport */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:max-w-sm z-50 space-y-2 pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={cn(
                "pointer-events-auto p-3.5 rounded-xl shadow-lg flex items-center justify-between gap-2.5 text-[13px] font-semibold",
                t.tone === "error"
                  ? "bg-error text-on-error"
                  : "bg-primary-container text-on-primary"
              )}
            >
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Suspense fallback={null}>
        <MobileBottomBar />
      </Suspense>
    </div>
  );
}

function AppHeader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    currentUser,
    selectedZoneId,
    setSelectedZoneId,
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    savedListingIds,
  } = useBorrowBox();

  const [zoneMenuOpen, setZoneMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const zoneRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const inAuthScreen = isAuthRoute(pathname, Boolean(currentUser));
  const stackTitle = getStackTitle(pathname);
  const isStackScreen = stackTitle !== null;

  const currentZone =
    DEMO_CAMPUS.zones.find((z) => z.id === selectedZoneId) ||
    DEMO_CAMPUS.zones[0];
  const unreadCount = notifications.filter((n) => n.unread).length;
  const accountTab = searchParams.get("tab") ?? "";
  const isActivityActive =
    pathname === "/account" && ACTIVITY_TABS.has(accountTab);
  const isProfileActive =
    pathname === "/account" && !ACTIVITY_TABS.has(accountTab);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (zoneRef.current && !zoneRef.current.contains(e.target as Node)) {
        setZoneMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (inAuthScreen) {
    const nextParam = searchParams.get("next");
    const nextSuffix =
      nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
        ? `?next=${encodeURIComponent(nextParam)}`
        : "";
    return (
      <header className="sticky top-0 z-40 pt-safe w-full bg-surface-container-lowest border-b border-outline-variant">
        <div className="max-w-5xl mx-auto h-14 px-4 md:px-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <ResilientImage
              src="/images/brand/borrowbox-logo.svg"
              alt="BorrowBox"
              className="h-7 w-7 rounded-md"
            />
            <span className="text-[15px] font-bold tracking-tight text-on-surface">
              BorrowBox
            </span>
          </Link>
          <div className="flex items-center gap-3 text-[13px] font-semibold">
            <Link
              href="/login?next=%2Fbrowse"
              className="text-on-surface-variant hover:text-on-surface"
            >
              Browse items
            </Link>
            <Link
              href={
                pathname === "/login"
                  ? `/register${nextSuffix}`
                  : `/login${nextSuffix}`
              }
              className="text-secondary hover:underline"
            >
              {pathname === "/login" ? "Create account" : "Log in"}
            </Link>
          </div>
        </div>
      </header>
    );
  }

  const desktopNav = [
    { href: "/", label: "Home", active: pathname === "/" },
    {
      href: "/browse",
      label: "Browse",
      active: pathname.startsWith("/browse"),
    },
    {
      href: "/account?tab=activity",
      label: "My Activity",
      active: isActivityActive,
    },
    {
      href: "/account",
      label: "Profile",
      active: isProfileActive,
    },
  ];

  return (
    <header className="sticky top-0 z-40 pt-safe w-full bg-surface-container-lowest border-b border-outline-variant">
      <div className="max-w-5xl mx-auto h-14 md:h-16 px-4 md:px-6 flex items-center justify-between gap-3">
        {/* Left: Stack Back OR Brand + Zone */}
        {isStackScreen ? (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              aria-label="Go Back"
              onClick={() => router.back()}
              className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-lg text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-[16px] font-semibold text-on-surface truncate">
              {stackTitle}
            </h1>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 min-w-0 relative" ref={zoneRef}>
            <Link
              href="/"
              className="flex items-center gap-2 shrink-0 focus:outline-none"
              aria-label="BorrowBox Home"
            >
              <ResilientImage
                src="/images/brand/borrowbox-logo.svg"
                alt="BorrowBox Logo"
                className="h-8 w-8 object-contain rounded-lg"
              />
            </Link>
            <div className="flex flex-col min-w-0">
              <span className="text-[14px] font-bold tracking-tight text-on-surface leading-tight">
                BorrowBox
              </span>
              <button
                type="button"
                onClick={() => setZoneMenuOpen((prev) => !prev)}
                className="flex items-center gap-0.5 text-left text-[11px] font-medium text-on-surface-variant hover:text-secondary transition-colors cursor-pointer truncate"
                aria-expanded={zoneMenuOpen}
              >
                <span className="truncate max-w-[140px] sm:max-w-[190px]">
                  {currentZone.shortLabel}
                </span>
                <ChevronDown className="w-3 h-3 shrink-0" />
              </button>
            </div>

            {zoneMenuOpen && (
              <div className="absolute left-0 top-12 w-72 bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant p-1.5 z-50">
                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Campus Pickup Zone
                </div>
                {DEMO_CAMPUS.zones.map((zone) => {
                  const active = zone.id === selectedZoneId;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => {
                        setSelectedZoneId(zone.id);
                        setZoneMenuOpen(false);
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-lg flex items-start justify-between gap-2 transition-colors cursor-pointer",
                        active
                          ? "bg-surface-container-low text-secondary"
                          : "hover:bg-surface-container-low/70 text-on-surface"
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold truncate">
                          {zone.label}
                        </div>
                        <div className="text-[11px] text-on-surface-variant truncate">
                          {zone.hubs.join(" · ")}
                        </div>
                      </div>
                      {active && (
                        <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Center: Clean 4+1 Desktop Navigation */}
        {!isStackScreen && (
          <nav
            className="hidden md:flex items-center gap-6"
            aria-label="Main navigation"
          >
            {desktopNav.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "py-2 text-[14px] whitespace-nowrap transition-colors border-b-2",
                  item.active
                    ? "text-secondary font-semibold border-secondary"
                    : "text-on-surface-variant hover:text-on-surface font-medium border-transparent"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {!isStackScreen && (
            <Link
              href="/lend"
              className="hidden md:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-secondary hover:bg-secondary-container text-on-secondary text-[13px] font-semibold transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Lend an Item</span>
            </Link>
          )}

          {/* Mobile Search Shortcut */}
          {!isStackScreen && (
            <Link
              href="/browse"
              aria-label="Search items to borrow"
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low transition-colors"
            >
              <Search className="w-5 h-5" />
            </Link>
          )}

          {/* Notifications */}
          {currentUser && (
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative w-9 h-9 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-error ring-2 ring-surface-container-lowest" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 w-80 sm:w-96 bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant p-3 z-50">
                  <div className="flex items-center justify-between px-1 pb-2 border-b border-outline-variant">
                    <span className="text-[13px] font-semibold text-on-surface">
                      Notifications ({unreadCount} unread)
                    </span>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[12px] font-semibold text-secondary hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                      <Link
                        href="/account?tab=notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-[12px] font-medium text-on-surface-variant hover:text-on-surface"
                      >
                        View all
                      </Link>
                    </div>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-[12px] text-on-surface-variant py-4 text-center">
                      No notifications yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-outline-variant max-h-72 overflow-y-auto mt-1">
                      {notifications.slice(0, 6).map((n) => (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                          }}
                          className={cn(
                            "block px-2 py-2.5 hover:bg-surface-container-low transition-colors",
                            n.unread && "bg-surface-container-low/60"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-on-surface truncate">
                              {n.title}
                            </span>
                            {n.unread && (
                              <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
                            )}
                          </div>
                          <p className="text-[12px] text-on-surface-variant mt-0.5 line-clamp-2">
                            {n.body}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Account Menu / Auth Shortcut */}
          <div className="relative" ref={accountRef}>
            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={() => setAccountOpen((prev) => !prev)}
                  aria-label={`${currentUser.name} account menu`}
                  className="flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-lg hover:bg-surface-container-low transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold text-[12px] flex items-center justify-center">
                    {currentUser.initials}
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant hidden sm:block" />
                </button>

                {accountOpen && (
                  <div className="absolute right-0 top-11 w-56 bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant p-1.5 z-50 space-y-0.5">
                    <div className="px-3 py-2 border-b border-outline-variant">
                      <div className="text-[13px] font-semibold text-on-surface truncate">
                        {currentUser.name}
                      </div>
                      <div className="text-[11px] text-on-surface-variant truncate">
                        {currentUser.email}
                      </div>
                    </div>
                    {[
                      { href: "/account", label: "Profile", icon: UserIcon },
                      {
                        href: "/account?tab=activity",
                        label: "My Activity",
                        icon: Activity,
                      },
                      {
                        href: "/account?tab=listings",
                        label: "My Lending Listings",
                        icon: Package,
                      },
                      {
                        href: "/account?tab=saved",
                        label: `Saved Items (${savedListingIds.length})`,
                        icon: Bookmark,
                      },
                      {
                        href: "/account?tab=settings",
                        label: "Settings",
                        icon: Settings,
                      },
                    ].map((entry) => {
                      const Icon = entry.icon;
                      return (
                        <Link
                          key={entry.href}
                          href={entry.href}
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium text-on-surface hover:bg-surface-container-low transition-colors"
                        >
                          <Icon className="w-4 h-4 text-on-surface-variant" />
                          <span>{entry.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <Link
                href="/login"
                className="h-9 px-3 rounded-lg bg-secondary text-on-secondary text-[13px] font-semibold inline-flex items-center"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function MobileBottomBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { currentUser } = useBorrowBox();

  if (isAuthRoute(pathname, Boolean(currentUser))) return null;
  if (getStackTitle(pathname) !== null) return null;

  const accountTab = searchParams.get("tab") ?? "";
  const isActivityActive =
    pathname === "/account" && ACTIVITY_TABS.has(accountTab);
  const isProfileActive =
    pathname === "/account" && !ACTIVITY_TABS.has(accountTab);

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 w-full z-40 pb-safe bg-surface-container-lowest border-t border-outline-variant"
    >
      <div className="flex items-center justify-around h-16 px-1">
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center min-w-[54px] h-12 transition-colors",
            pathname === "/"
              ? "text-secondary font-semibold"
              : "text-on-surface-variant"
          )}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] mt-1">Home</span>
        </Link>

        <Link
          href="/browse"
          className={cn(
            "flex flex-col items-center justify-center min-w-[54px] h-12 transition-colors",
            pathname.startsWith("/browse")
              ? "text-secondary font-semibold"
              : "text-on-surface-variant"
          )}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[11px] mt-1">Browse</span>
        </Link>

        <Link
          href="/lend"
          aria-label="Lend an Item"
          className="flex flex-col items-center justify-center min-w-[54px] h-12 text-secondary font-semibold"
        >
          <span className="w-8 h-8 rounded-full bg-secondary text-on-secondary flex items-center justify-center">
            <Plus className="w-4 h-4" />
          </span>
          <span className="text-[10px] mt-0.5">Lend</span>
        </Link>

        <Link
          href="/account?tab=activity"
          className={cn(
            "flex flex-col items-center justify-center min-w-[54px] h-12 transition-colors",
            isActivityActive
              ? "text-secondary font-semibold"
              : "text-on-surface-variant"
          )}
        >
          <Activity className="w-5 h-5" />
          <span className="text-[11px] mt-1">Activity</span>
        </Link>

        <Link
          href="/account"
          className={cn(
            "flex flex-col items-center justify-center min-w-[54px] h-12 transition-colors",
            isProfileActive
              ? "text-secondary font-semibold"
              : "text-on-surface-variant"
          )}
        >
          <UserIcon className="w-5 h-5" />
          <span className="text-[11px] mt-1">Profile</span>
        </Link>
      </div>
    </nav>
  );
}
