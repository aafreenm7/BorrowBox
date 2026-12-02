import React, { useState, useRef, useEffect } from 'react';
import { NotificationItem, ScreenRoute } from '../types';
import { BRAND_LOGO_URL, CAMPUS_ZONES, MAYA_AVATAR_URL } from '../data/seedData';
import { ResilientImage } from './ResilientImage';

interface AppShellProps {
  currentRoute: ScreenRoute;
  onNavigate: (route: ScreenRoute) => void;
  onBack?: () => void;
  stackTitle?: string;
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onClickNotification: (notification: NotificationItem) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentRoute,
  onNavigate,
  onBack,
  stackTitle,
  selectedZoneId,
  onSelectZone,
  notifications,
  onMarkAllRead,
  onClickNotification,
  children,
}) => {
  const [zoneMenuOpen, setZoneMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const zoneRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const isStackScreen =
    currentRoute === 'listing-details' || currentRoute === 'lend-post';

  const currentZone =
    CAMPUS_ZONES.find((z) => z.id === selectedZoneId) || CAMPUS_ZONES[0];
  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (zoneRef.current && !zoneRef.current.contains(e.target as Node)) {
        setZoneMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems: {
    route: ScreenRoute;
    label: string;
    icon: string;
  }[] = [
    { route: 'home-dashboard', label: 'Home', icon: 'grid_view' },
    { route: 'browse-catalog', label: 'Browse', icon: 'explore' },
    { route: 'wanted-board', label: 'Wanted', icon: 'campaign' },
    { route: 'my-box-account', label: 'My Box', icon: 'inventory_2' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Fixed Top Header */}
      <header className="fixed top-0 w-full z-50 pt-safe bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(11,28,48,0.04)]">
        <div className="max-w-6xl mx-auto h-16 px-4 md:px-6 flex items-center justify-between gap-4">
          {/* Left Zone: Either Stack Back+Title or BorrowBox Logo + Campus Selector */}
          {isStackScreen ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                aria-label="Go Back"
                onClick={onBack}
                className="w-11 h-11 -ml-2 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[24px]">
                  arrow_back
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('home-dashboard')}
                className="flex items-center gap-2 focus:outline-none cursor-pointer"
              >
                <ResilientImage
                  src={BRAND_LOGO_URL}
                  alt="BorrowBox Brand Logo"
                  className="h-7 w-7 object-contain flex-shrink-0 rounded-md"
                  fallbackIcon="inventory_2"
                />
              </button>
              <h1 className="text-[18px] font-semibold text-on-surface truncate ml-1">
                {stackTitle || 'BorrowBox'}
              </h1>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0 relative" ref={zoneRef}>
              <button
                type="button"
                onClick={() => onNavigate('home-dashboard')}
                className="flex-shrink-0 cursor-pointer focus:outline-none"
                aria-label="BorrowBox Home"
              >
                <ResilientImage
                  src={BRAND_LOGO_URL}
                  alt="BorrowBox Brand Logo"
                  className="h-8 w-8 object-contain rounded-lg"
                  fallbackIcon="inventory_2"
                />
              </button>
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-bold text-secondary uppercase tracking-wider truncate leading-tight">
                  BorrowBox
                </span>
                <button
                  type="button"
                  onClick={() => setZoneMenuOpen((prev) => !prev)}
                  className="flex items-center gap-0.5 text-left group min-h-[22px] min-w-0 cursor-pointer"
                >
                  <span className="text-[12px] text-on-surface font-semibold truncate group-hover:text-secondary transition-colors">
                    {currentZone.label}
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant flex-shrink-0">
                    arrow_drop_down
                  </span>
                </button>
              </div>

              {/* Campus Zone Dropdown */}
              {zoneMenuOpen && (
                <div className="absolute left-0 top-14 w-72 bg-surface-container-lowest rounded-2xl shadow-xl border border-outline-variant/30 p-2 z-50">
                  <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Select Campus Zone
                  </div>
                  {CAMPUS_ZONES.map((zone) => {
                    const active = zone.id === selectedZoneId;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => {
                          onSelectZone(zone.id);
                          setZoneMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-surface-container-low text-secondary'
                            : 'hover:bg-surface-container-low/60 text-on-surface'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold truncate">
                            {zone.label}
                          </div>
                          <div className="text-[11px] text-on-surface-variant truncate mt-0.5">
                            {zone.hubs.join(' · ')}
                          </div>
                        </div>
                        {active && (
                          <span className="material-symbols-outlined text-[18px] text-secondary shrink-0 mt-0.5">
                            check_circle
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Center Zone: Desktop Navigation (md+) */}
          {!isStackScreen && (
            <nav className="hidden md:flex items-center gap-6">
              {navItems.map((item) => {
                const isActive = currentRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className={`flex items-center gap-1.5 py-2 text-[14px] whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                      isActive
                        ? 'text-secondary font-semibold border-secondary'
                        : 'text-on-surface-variant hover:text-on-surface font-medium border-transparent'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[19px] ${
                        isActive ? 'material-symbols-filled' : ''
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right Zone: Desktop Post CTA + Notifications + Profile */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {!isStackScreen && (
              <button
                type="button"
                onClick={() => onNavigate('lend-post')}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary-container text-on-secondary text-[13px] font-semibold shadow-sm transition-all active:scale-95 whitespace-nowrap shrink-0 mr-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  add_box
                </span>
                <span>Lend Item</span>
              </button>
            )}

            {!isStackScreen && (
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[24px]">
                    notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-error ring-2 ring-surface-container-lowest" />
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-13 w-80 sm:w-96 bg-surface-container-lowest rounded-2xl shadow-xl border border-outline-variant/30 p-3 z-50">
                    <div className="flex items-center justify-between px-2 pb-2 border-b border-surface-container">
                      <span className="text-[13px] font-bold text-on-surface">
                        Campus Alerts ({unreadCount} new)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllRead}
                          className="text-[12px] font-semibold text-secondary hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-surface-container-low max-h-72 overflow-y-auto mt-1">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onClickNotification(n);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2.5 rounded-xl hover:bg-surface-container-low transition-colors cursor-pointer flex items-start gap-2.5 ${
                            n.unread ? 'bg-surface-container-low/50' : ''
                          }`}
                        >
                          <span
                            className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                              n.unread ? 'bg-secondary' : 'bg-outline-variant'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-on-surface truncate">
                                {n.title}
                              </span>
                              <span className="text-[11px] text-on-surface-variant shrink-0">
                                {n.time}
                              </span>
                            </div>
                            <p className="text-[12px] text-on-surface-variant mt-0.5 leading-snug">
                              {n.body}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('my-box-account')}
              aria-label="Maya Lin Account"
              className="relative flex items-center justify-center pl-1 cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-surface-container-high group-hover:ring-secondary transition-all">
                <ResilientImage
                  src={MAYA_AVATAR_URL}
                  alt="Maya Lin Profile"
                  className="w-full h-full object-cover"
                  fallbackText="ML"
                />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#10B981] ring-2 ring-surface-container-lowest flex items-center justify-center text-white">
                <span className="material-symbols-outlined text-[10px] font-bold">
                  check
                </span>
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 flex flex-col w-full pt-16 bg-surface ${
          isStackScreen ? 'pb-24' : 'pb-24 md:pb-12'
        }`}
      >
        <div className="w-full max-w-6xl mx-auto md:px-6">{children}</div>
      </main>

      {/* Fixed Bottom Tab Bar (Mobile Only - matching Stitch design) */}
      {!isStackScreen && (
        <nav className="md:hidden fixed bottom-0 w-full z-50 pb-safe bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_-2px_12px_rgba(11,28,48,0.06)]">
          <div className="flex items-center justify-around h-16 px-4 relative">
            <button
              type="button"
              onClick={() => onNavigate('home-dashboard')}
              className={`flex flex-col items-center justify-center min-w-[56px] h-11 transition-colors cursor-pointer ${
                currentRoute === 'home-dashboard'
                  ? 'text-secondary font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[24px] ${
                  currentRoute === 'home-dashboard' ? 'material-symbols-filled' : ''
                }`}
              >
                grid_view
              </span>
              <span className="text-[11px] font-bold tracking-wide mt-0.5">
                Home
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('browse-catalog')}
              className={`flex flex-col items-center justify-center min-w-[56px] h-11 transition-colors cursor-pointer ${
                currentRoute === 'browse-catalog'
                  ? 'text-secondary font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[24px] ${
                  currentRoute === 'browse-catalog' ? 'material-symbols-filled' : ''
                }`}
              >
                explore
              </span>
              <span className="text-[11px] font-bold tracking-wide mt-0.5">
                Browse
              </span>
            </button>

            {/* Center Elevated Post FAB */}
            <div className="relative -top-4 flex flex-col items-center">
              <button
                type="button"
                aria-label="Post a Listing"
                onClick={() => onNavigate('lend-post')}
                className="w-12 h-12 rounded-full bg-secondary text-on-secondary flex items-center justify-center shadow-[0_8px_16px_rgba(0,81,213,0.32)] active:scale-95 transition-transform hover:bg-secondary-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[26px]">
                  add_box
                </span>
              </button>
              <span className="text-[11px] text-on-surface font-semibold mt-1">
                Post
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('wanted-board')}
              className={`flex flex-col items-center justify-center min-w-[56px] h-11 transition-colors cursor-pointer ${
                currentRoute === 'wanted-board'
                  ? 'text-secondary font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[24px] ${
                  currentRoute === 'wanted-board' ? 'material-symbols-filled' : ''
                }`}
              >
                campaign
              </span>
              <span className="text-[11px] font-bold tracking-wide mt-0.5">
                Wanted
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('my-box-account')}
              className={`flex flex-col items-center justify-center min-w-[56px] h-11 transition-colors cursor-pointer ${
                currentRoute === 'my-box-account'
                  ? 'text-secondary font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[24px] ${
                  currentRoute === 'my-box-account' ? 'material-symbols-filled' : ''
                }`}
              >
                inventory_2
              </span>
              <span className="text-[11px] font-bold tracking-wide mt-0.5">
                My Box
              </span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};
