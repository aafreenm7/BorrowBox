import React, { useState } from 'react';
import { ItemCategory, ListingItem, ScreenRoute } from '../types';
import { ResilientImage } from './ResilientImage';

interface DashboardScreenProps {
  listings: ListingItem[];
  savedIds: string[];
  activeBorrowCount: number;
  activeLendCount: number;
  urgentRequestCount: number;
  onToggleSave: (id: string) => void;
  onNavigate: (route: ScreenRoute) => void;
  onSearchSubmit: (query: string) => void;
  onSelectCategory: (category: ItemCategory | 'All') => void;
  onOpenListing: (listing: ListingItem, openRequestModal?: boolean) => void;
  onOpenMapView: () => void;
  onOpenPostWanted: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  listings,
  savedIds,
  activeBorrowCount,
  activeLendCount,
  urgentRequestCount,
  onToggleSave,
  onNavigate,
  onSearchSubmit,
  onSelectCategory,
  onOpenListing,
  onOpenMapView,
  onOpenPostWanted,
}) => {
  const [searchInput, setSearchInput] = useState('');

  const categories: {
    name: ItemCategory;
    display: string;
    icon: string;
    baseCount: number;
  }[] = [
    { name: 'Textbooks', display: 'Textbooks', icon: 'menu_book', baseCount: 42 },
    { name: 'Calculators', display: 'Calculators', icon: 'calculate', baseCount: 18 },
    { name: 'Lab Gear', display: 'Lab & Medical', icon: 'science', baseCount: 27 },
    {
      name: 'Engineering',
      display: 'Engineering',
      icon: 'precision_manufacturing',
      baseCount: 15,
    },
    { name: 'Study Tech', display: 'Study Tech', icon: 'devices', baseCount: 34 },
    { name: 'Sports & Rec', display: 'Sports & Rec', icon: 'sports_tennis', baseCount: 12 },
  ];

  const handleSearchForm = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchInput);
  };

  const featuredListings = listings
    .filter((l) => !l.isOwnerMaya && l.availabilityStatus !== 'paused')
    .slice(0, 4);

  return (
    <div className="flex flex-col w-full px-4 md:px-0 py-3 md:py-6 space-y-5 md:space-y-6">
      {/* Desktop 12-col Hero Row: Welcome & Status Left, Urgent Banner Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
        {/* Welcome & Profile Identity Header + Bento Strip */}
        <section className="lg:col-span-7 flex flex-col justify-between gap-3 pt-1">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[24px] md:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
                  Hi Maya 👋
                </h1>
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] text-[11px] font-bold tracking-wide">
                  <span className="material-symbols-outlined text-[13px] material-symbols-filled">
                    verified
                  </span>
                  Verified
                </span>
              </div>
              <p className="text-[12px] md:text-[13px] text-on-surface-variant mt-0.5">
                UC Berkeley • EECS • Class of 2026
              </p>
            </div>

            {/* Trust Shield Score Widget */}
            <button
              type="button"
              onClick={() => onNavigate('my-box-account')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors shadow-sm cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-secondary text-[20px] material-symbols-filled">
                shield_person
              </span>
              <div className="flex flex-col text-right">
                <span className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant leading-none">
                  Trust
                </span>
                <span className="text-[13px] text-secondary font-bold tabular-nums leading-tight">
                  98%
                </span>
              </div>
            </button>
          </div>

          {/* Active Lending & Borrowing Status Bar (Bento-style strip) */}
          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-surface-container-lowest shadow-sm">
            <button
              type="button"
              onClick={() => onNavigate('my-box-account')}
              className="flex flex-col items-center justify-center py-1.5 px-1 text-center bg-surface-container-low hover:bg-surface-container rounded-lg transition-colors cursor-pointer"
            >
              <span className="text-[15px] font-bold tabular-nums text-on-surface">
                {activeBorrowCount}
              </span>
              <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-tight">
                Active Borrow
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-box-account')}
              className="flex flex-col items-center justify-center py-1.5 px-1 text-center bg-surface-container-low hover:bg-surface-container rounded-lg transition-colors cursor-pointer"
            >
              <span className="text-[15px] font-bold tabular-nums text-secondary">
                {activeLendCount}
              </span>
              <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-tight">
                Lent Out
              </span>
            </button>
            <div className="flex flex-col items-center justify-center py-1.5 px-1 text-center bg-[#ECFDF5] rounded-lg">
              <span className="text-[15px] font-bold tabular-nums text-[#065F46]">
                $45
              </span>
              <span className="text-[10px] font-bold text-[#065F46] uppercase tracking-tight">
                Saved This Term
              </span>
            </div>
          </div>
        </section>

        {/* Urgent Study Requests Teaser Banner */}
        <section className="lg:col-span-5 relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary-container to-[#1a2b4c] text-on-primary p-4 md:p-5 shadow-sm flex flex-col justify-between">
          <div className="relative z-10 flex flex-col justify-between h-full gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase px-2.5 py-0.5 rounded-full bg-secondary-container/50 text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                Midterm Sprint
              </span>
              <span className="text-[12px] text-primary-fixed-dim">
                {urgentRequestCount + 2} requests near Evans Hall
              </span>
            </div>
            <p className="text-[15px] md:text-[16px] font-semibold text-white leading-snug">
              2 students urgently need a Chem 3A model kit today!
            </p>
            <div className="flex items-center justify-between pt-1">
              <div className="flex -space-x-1.5 overflow-hidden">
                <div className="h-6 w-6 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[10px] font-bold flex items-center justify-center ring-2 ring-primary-container">
                  JK
                </div>
                <div className="h-6 w-6 rounded-full bg-surface-variant text-on-surface text-[10px] font-bold flex items-center justify-center ring-2 ring-primary-container">
                  AL
                </div>
                <div className="h-6 w-6 rounded-full bg-[#ECFDF5] text-[#065F46] text-[10px] font-bold flex items-center justify-center ring-2 ring-primary-container">
                  +4
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('wanted-board')}
                className="px-3.5 py-1.5 rounded-xl bg-secondary hover:bg-secondary-container text-on-secondary text-[13px] font-semibold active:scale-95 transition-all shadow cursor-pointer"
              >
                Lend &amp; Help
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Interactive Search Bar & Quick Actions Row */}
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
        <form
          onSubmit={handleSearchForm}
          className="relative flex items-center gap-2 flex-1"
        >
          <div className="relative flex-1 flex items-center">
            <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant text-[20px] pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search textbooks, calculators, lab gear..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-lowest text-on-surface text-[14px] placeholder:text-on-surface-variant/70 shadow-sm focus:outline-none focus:ring-2 focus:ring-secondary transition-all"
            />
          </div>
          <button
            type="submit"
            aria-label="Filter items"
            className="w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-xl bg-surface-container-lowest shadow-sm text-on-surface hover:text-secondary active:scale-95 transition-transform cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">tune</span>
          </button>
        </form>

        {/* Quick Actions Horizontal Scroll */}
        <section className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar">
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary-container text-on-primary text-[13px] font-semibold shadow-sm whitespace-nowrap active:scale-95 transition-transform cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-secondary-fixed">
              downloading
            </span>
            <span>Borrow Gear</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('lend-post')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface text-[13px] font-semibold shadow-sm whitespace-nowrap active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-secondary">
              inventory_2
            </span>
            <span>Lend an Item</span>
          </button>
          <button
            type="button"
            onClick={onOpenPostWanted}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface text-[13px] font-semibold shadow-sm whitespace-nowrap active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-secondary">
              add_circle
            </span>
            <span>Post Request</span>
          </button>
          <button
            type="button"
            onClick={onOpenMapView}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface text-[13px] font-semibold shadow-sm whitespace-nowrap active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-secondary">
              distance
            </span>
            <span>Handover Map</span>
          </button>
        </section>
      </div>

      {/* Campus Categories Horizontal Feed / Desktop 6-col Grid */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-semibold text-on-surface">
            Categories
          </h2>
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="text-[13px] font-semibold text-secondary hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <span>Explore all</span>
            <span className="material-symbols-outlined text-[16px]">
              chevron_right
            </span>
          </button>
        </div>

        <div className="flex md:grid md:grid-cols-6 gap-2.5 overflow-x-auto pb-1.5 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar">
          {categories.map((cat) => {
            const extra = listings.filter((l) => l.category === cat.name).length;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => onSelectCategory(cat.name)}
                className="flex flex-col justify-between min-w-[124px] md:min-w-0 p-3.5 rounded-2xl bg-surface-container-lowest hover:bg-surface-container-low/70 shadow-sm active:scale-[0.98] transition-all cursor-pointer text-left"
              >
                <div className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined text-[20px]">
                    {cat.icon}
                  </span>
                </div>
                <div className="mt-3">
                  <h3 className="text-[13px] font-semibold text-on-surface">
                    {cat.display}
                  </h3>
                  <span className="text-[11px] text-on-surface-variant">
                    {cat.baseCount + extra} available
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Available Near You Listings */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <h2 className="text-[18px] font-semibold text-on-surface">
              Available Near You
            </h2>
            <span className="w-2 h-2 rounded-full bg-secondary" />
          </div>
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="text-[13px] font-semibold text-secondary hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <span>View all ({64 + listings.length})</span>
            <span className="material-symbols-outlined text-[16px]">
              arrow_forward
            </span>
          </button>
        </div>

        {/* Feed Cards Grid: 1 col mobile, 2 col md, 4/2 col lg */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {featuredListings.map((item) => {
            const isSaved = savedIds.includes(item.id);
            return (
              <article
                key={item.id}
                onClick={() => onOpenListing(item)}
                className="flex flex-col rounded-2xl bg-surface-container-lowest shadow-sm overflow-hidden transition-all hover:shadow-md cursor-pointer group"
              >
                {/* Media Container */}
                <div className="relative w-full aspect-[4/3] bg-surface-container-low overflow-hidden">
                  <ResilientImage
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <span
                      className={`px-2.5 py-1 rounded-full backdrop-blur-sm text-[11px] font-bold shadow-xs ${
                        item.condition === 'Like New'
                          ? 'bg-[#ECFDF5]/95 text-[#065F46]'
                          : 'bg-surface-container-lowest/90 text-on-surface'
                      }`}
                    >
                      {item.condition}
                    </span>
                    {item.depositAmount === 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-secondary text-on-secondary text-[11px] font-bold shadow-xs">
                        Free Borrow
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={isSaved ? 'Remove from favorites' : 'Save item'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSave(item.id);
                    }}
                    className={`absolute top-3 right-3 w-8 h-8 rounded-full bg-surface-container-lowest/85 backdrop-blur-md flex items-center justify-center transition-colors shadow-xs cursor-pointer ${
                      isSaved
                        ? 'text-error'
                        : 'text-on-surface hover:text-error'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        isSaved ? 'material-symbols-filled' : ''
                      }`}
                    >
                      favorite
                    </span>
                  </button>

                  <div className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded-md bg-inverse-surface/80 backdrop-blur-sm text-inverse-on-surface text-[11px] font-semibold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[13px] text-secondary-fixed">
                      {item.depositAmount === 0 ? 'schedule' : 'calendar_today'}
                    </span>
                    <span>
                      {item.depositAmount === 0
                        ? `Free for ${item.maxDurationDays} days`
                        : item.durationLabel}
                    </span>
                  </div>
                </div>

                {/* Content Body */}
                <div className="flex flex-col p-4 gap-3 flex-1 justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="text-[11px] text-secondary uppercase font-bold tracking-wide">
                        {item.categoryLabel}
                      </span>
                      <h3 className="text-[16px] text-on-surface font-semibold truncate mt-0.5">
                        {item.title}
                      </h3>
                    </div>
                    <div className="flex flex-col items-end flex-shrink-0">
                      <span className="text-[18px] font-bold tabular-nums text-on-surface leading-tight">
                        $0
                      </span>
                      <span className="text-[10px] font-semibold text-on-surface-variant">
                        {item.depositAmount === 0
                          ? 'no deposit'
                          : `$${item.depositAmount} ref. deposit`}
                      </span>
                    </div>
                  </div>

                  {/* Handover & Peer Meta */}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center font-bold text-xs flex-shrink-0">
                        {item.lender.initials}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13px] text-on-surface truncate font-medium">
                          {item.lender.shortName}
                        </span>
                        <span className="text-[11px] text-on-surface-variant flex items-center gap-0.5 truncate">
                          <span className="material-symbols-outlined text-[12px] text-secondary">
                            pin_drop
                          </span>
                          {item.lender.campusZone} • {item.distanceMiles} mi
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenListing(item, true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-primary text-on-primary text-[13px] font-semibold hover:bg-inverse-surface active:scale-95 transition-all flex items-center gap-1 shadow-sm cursor-pointer shrink-0"
                    >
                      <span>Request</span>
                      <span className="material-symbols-outlined text-[16px]">
                        arrow_forward
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Campus Handover Safety Callout */}
      <section className="rounded-2xl bg-surface-container p-4 md:p-5 flex items-start gap-3 shadow-xs">
        <div className="w-9 h-9 rounded-xl bg-secondary text-on-secondary flex items-center justify-center flex-shrink-0">
          <span className="material-symbols-outlined text-[20px]">
            verified_user
          </span>
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <h4 className="text-[13px] text-on-surface font-bold">
            100% Student Verified Exchanging
          </h4>
          <p className="text-[12px] text-on-surface-variant mt-0.5 leading-relaxed">
            All exchanges happen in designated campus safe zones (Moffitt
            Library 3rd Fl, MLK Student Union, or Soda Hall atrium).
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenMapView}
          className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container-lowest text-secondary text-[12px] font-semibold hover:bg-surface-container-low transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]">map</span>
          <span>View Safe Zones</span>
        </button>
      </section>
    </div>
  );
};
