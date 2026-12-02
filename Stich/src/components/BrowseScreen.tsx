import React, { useMemo, useState } from 'react';
import { ItemCategory, ListingItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface BrowseScreenProps {
  listings: ListingItem[];
  savedIds: string[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: ItemCategory | 'All';
  onSelectCategory: (cat: ItemCategory | 'All') => void;
  mapViewOpen: boolean;
  onToggleMapView: (open: boolean) => void;
  onToggleSave: (id: string) => void;
  onOpenListing: (item: ListingItem, openRequestModal?: boolean) => void;
}

export const BrowseScreen: React.FC<BrowseScreenProps> = ({
  listings,
  savedIds,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  mapViewOpen,
  onToggleMapView,
  onToggleSave,
  onOpenListing,
}) => {
  const [conditionFilter, setConditionFilter] = useState<'Any' | 'Like New' | 'Good Condition'>('Any');
  const [freeDepositOnly, setFreeDepositOnly] = useState(false);
  const [nearHalfMile, setNearHalfMile] = useState(true);
  const [sortBy, setSortBy] = useState<'Newest' | 'Closest' | 'Rating'>('Newest');
  const [selectedMapHub, setSelectedMapHub] = useState<string | null>(null);

  const categoryTabs: { id: ItemCategory | 'All'; label: string }[] = [
    { id: 'All', label: `All Items (${143 + listings.length})` },
    { id: 'Calculators', label: 'Calculators' },
    { id: 'Textbooks', label: 'Textbooks' },
    { id: 'Lab Gear', label: 'Lab Gear' },
    { id: 'Study Tech', label: 'Tech' },
    { id: 'Engineering', label: 'Engineering' },
  ];

  const activeFilterCount =
    (conditionFilter !== 'Any' ? 1 : 0) +
    (freeDepositOnly ? 1 : 0) +
    (nearHalfMile ? 1 : 0);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = listings.filter((item) => {
      if (item.availabilityStatus === 'paused') return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      if (conditionFilter !== 'Any' && item.condition !== conditionFilter) {
        return false;
      }
      if (freeDepositOnly && item.depositAmount > 0) {
        return false;
      }
      if (nearHalfMile && item.distanceMiles > 0.5) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.category} ${item.categoryLabel} ${item.pickupSpot} ${item.lender.name} ${item.tags.join(' ')}`.toLowerCase();
        // Support multi-term comma/space search gracefully
        const terms = q.split(/[\s,]+/).filter(Boolean);
        const matchesAnyOrAll =
          terms.length > 1
            ? terms.every((t) => hay.includes(t)) ||
              terms.some((t) => hay.includes(t))
            : hay.includes(q);
        if (!matchesAnyOrAll) return false;
      }
      return true;
    });

    if (sortBy === 'Closest') {
      return [...list].sort((a, b) => a.distanceMiles - b.distanceMiles);
    }
    if (sortBy === 'Rating') {
      return [...list].sort((a, b) => b.lender.rating - a.lender.rating);
    }
    return list;
  }, [
    listings,
    searchQuery,
    selectedCategory,
    conditionFilter,
    freeDepositOnly,
    nearHalfMile,
    sortBy,
  ]);

  const cycleCondition = () => {
    setConditionFilter((prev) =>
      prev === 'Any'
        ? 'Like New'
        : prev === 'Like New'
        ? 'Good Condition'
        : 'Any'
    );
  };

  const cycleSort = () => {
    setSortBy((prev) =>
      prev === 'Newest' ? 'Closest' : prev === 'Closest' ? 'Rating' : 'Newest'
    );
  };

  const campusHubPins = [
    {
      id: 'evans',
      name: 'Evans Hall Lobby',
      x: '58%',
      y: '34%',
      zone: 'Evans Hall',
    },
    {
      id: 'moffitt',
      name: 'Moffitt Library 3rd Fl',
      x: '36%',
      y: '46%',
      zone: 'Moffitt Library',
    },
    {
      id: 'jacobs',
      name: 'Jacobs Hall Maker Lab',
      x: '44%',
      y: '22%',
      zone: 'Jacobs Hall',
    },
    {
      id: 'unit1',
      name: 'Unit 1 Residence Hall',
      x: '68%',
      y: '74%',
      zone: 'Unit 1 Dorms',
    },
    {
      id: 'cory',
      name: 'Cory & Soda Hall Atrium',
      x: '74%',
      y: '25%',
      zone: 'Campus East',
    },
  ];

  return (
    <div className="flex flex-col w-full">
      {/* Search & Sticky Filters Container */}
      <div className="sticky top-16 z-40 bg-surface/95 backdrop-blur-md px-4 md:px-0 pt-2 pb-3 shadow-sm md:shadow-none md:border-b md:border-surface-container space-y-2.5">
        {/* Search Bar */}
        <div className="relative flex items-center">
          <div className="absolute left-3.5 flex items-center pointer-events-none text-secondary">
            <span className="material-symbols-outlined text-[20px]">search</span>
          </div>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search calculators, books, lab gear..."
            className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-secondary transition-all shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange('')}
              className="absolute right-3 w-6 h-6 flex items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:text-on-surface active:scale-95 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">
                close
              </span>
            </button>
          )}
        </div>

        {/* Category Pills Scroll Track */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 -mx-4 px-4 md:mx-0 md:px-0">
          {categoryTabs.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-semibold active:scale-95 transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-secondary text-on-secondary shadow-sm'
                    : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Micro Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={cycleCondition}
            className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
              conditionFilter !== 'Any'
                ? 'bg-secondary-fixed text-on-secondary-fixed-variant'
                : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span>Condition: {conditionFilter}</span>
            <span className="material-symbols-outlined text-[14px]">
              expand_more
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFreeDepositOnly((v) => !v)}
            className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
              freeDepositOnly
                ? 'bg-secondary-fixed text-on-secondary-fixed-variant'
                : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span>
              Deposit: {freeDepositOnly ? 'Free Only' : 'Any'}
            </span>
            <span className="material-symbols-outlined text-[14px]">
              expand_more
            </span>
          </button>

          <button
            type="button"
            onClick={() => setNearHalfMile((v) => !v)}
            className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
              nearHalfMile
                ? 'bg-secondary-fixed text-on-secondary-fixed-variant'
                : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[13px]">
              near_me
            </span>
            <span>&lt; 0.5 mi</span>
          </button>

          <button
            type="button"
            onClick={cycleSort}
            className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container text-on-surface-variant text-[11px] font-bold hover:text-on-surface transition-colors cursor-pointer"
          >
            <span>Sort: {sortBy}</span>
            <span className="material-symbols-outlined text-[14px]">sort</span>
          </button>
        </div>
      </div>

      {/* Main Feed Area */}
      <div className="px-4 md:px-0 pt-4 pb-8 flex flex-col gap-4">
        {/* Active Search Scope Banner */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-block w-2 h-2 rounded-full bg-secondary animate-pulse" />
            <p className="text-[13px] font-semibold text-on-surface truncate">
              Showing{' '}
              <span className="font-bold text-secondary tabular-nums">
                {filteredListings.length} items
              </span>{' '}
              around UC Berkeley Campus
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setConditionFilter('Any');
                  setFreeDepositOnly(false);
                  setNearHalfMile(false);
                  onSelectCategory('All');
                  onSearchChange('');
                }}
                className="flex items-center gap-1 text-secondary text-[12px] font-bold hover:underline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">
                  tune
                </span>
                <span>Reset ({activeFilterCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleMapView(!mapViewOpen)}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-inverse-surface text-inverse-on-surface text-[12px] font-semibold hover:bg-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-secondary-fixed">
                {mapViewOpen ? 'view_agenda' : 'map'}
              </span>
              <span>{mapViewOpen ? 'List View' : 'Campus Map View'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Campus Map View Panel (when toggled) */}
        {mapViewOpen && (
          <div className="rounded-2xl bg-surface-container-lowest shadow-sm border border-outline-variant/30 overflow-hidden">
            <div className="p-4 border-b border-surface-container flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-bold text-on-surface">
                  UC Berkeley Safe Handover Hubs
                </h3>
                <p className="text-[12px] text-on-surface-variant">
                  Tap a campus pin to see items ready for handover nearby
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedMapHub(null);
                  onToggleMapView(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface text-[12px] font-semibold hover:bg-surface-container cursor-pointer"
              >
                Close Map
              </button>
            </div>
            <div className="relative h-72 md:h-80 bg-gradient-to-br from-[#e5eeff] via-[#eff4ff] to-[#dbe1ff] overflow-hidden">
              {/* Stylized Campus Grid Paths */}
              <svg
                className="absolute inset-0 w-full h-full opacity-45"
                viewBox="0 0 800 360"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 170 Q 250 150 500 180 T 800 155"
                  stroke="#94a3b8"
                  strokeWidth="3"
                  fill="none"
                  strokeDasharray="6 6"
                />
                <path
                  d="M280 0 L 310 360 M 520 0 L 490 360"
                  stroke="#cbd5e1"
                  strokeWidth="2"
                  fill="none"
                />
                <rect
                  x="335"
                  y="110"
                  width="120"
                  height="70"
                  rx="12"
                  fill="#cbdbf5"
                  opacity="0.55"
                />
                <text
                  x="395"
                  y="150"
                  textAnchor="middle"
                  fill="#3f465c"
                  fontSize="11"
                  fontWeight="700"
                >
                  Memorial Glade
                </text>
              </svg>

              {campusHubPins.map((pin) => {
                const count = listings.filter((l) =>
                  l.pickupSpot.toLowerCase().includes(pin.zone.split(' ')[0].toLowerCase()) ||
                  l.lender.campusZone === pin.zone
                ).length;
                const selected = selectedMapHub === pin.id;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    style={{ left: pin.x, top: pin.y }}
                    onClick={() =>
                      setSelectedMapHub(selected ? null : pin.id)
                    }
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full shadow-md transition-all cursor-pointer ${
                      selected
                        ? 'bg-primary-container text-on-primary scale-110 z-20'
                        : 'bg-surface-container-lowest text-on-surface hover:bg-secondary hover:text-on-secondary z-10'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      pin_drop
                    </span>
                    <span className="text-[11px] font-bold whitespace-nowrap">
                      {pin.name}
                    </span>
                    <span className="px-1.5 py-0.2 rounded-full bg-secondary text-on-secondary text-[10px] font-bold tabular-nums">
                      {Math.max(1, count)}
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedMapHub && (
              <div className="p-3 bg-surface-container-low flex items-center justify-between gap-3">
                <div className="text-[12px] text-on-surface font-medium">
                  Showing listings near{' '}
                  <strong className="text-secondary">
                    {campusHubPins.find((p) => p.id === selectedMapHub)?.name}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMapHub(null)}
                  className="text-[12px] font-semibold text-secondary hover:underline cursor-pointer"
                >
                  Show all hubs
                </button>
              </div>
            )}
          </div>
        )}

        {/* Empty State */}
        {filteredListings.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-lowest p-8 text-center shadow-sm flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-surface-container-low text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]">
                search_off
              </span>
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-on-surface">
                No matching campus gear found
              </h3>
              <p className="text-[13px] text-on-surface-variant mt-1">
                Try clearing your search or expanding the distance filter beyond 0.5 mi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onSelectCategory('All');
                setConditionFilter('Any');
                setFreeDepositOnly(false);
                setNearHalfMile(false);
              }}
              className="px-4 py-2 rounded-xl bg-secondary text-on-secondary text-[13px] font-semibold cursor-pointer"
            >
              Show All Campus Items
            </button>
          </div>
        ) : (
          /* Campus Exchange Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredListings
              .filter((item) => {
                if (!selectedMapHub) return true;
                const pin = campusHubPins.find((p) => p.id === selectedMapHub);
                if (!pin) return true;
                return (
                  item.pickupSpot
                    .toLowerCase()
                    .includes(pin.zone.split(' ')[0].toLowerCase()) ||
                  item.lender.campusZone === pin.zone
                );
              })
              .map((item) => {
                const isSaved = savedIds.includes(item.id);
                const isSoon = item.availabilityStatus === 'soon';
                return (
                  <article
                    key={item.id}
                    onClick={() => onOpenListing(item)}
                    className="group relative flex flex-col bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                  >
                    {/* Media Visual Stage */}
                    <div className="relative w-full aspect-[16/10] bg-surface-container-low overflow-hidden">
                      <ResilientImage
                        src={item.image}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                      {/* Availability Badge */}
                      <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md shadow-sm">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSoon ? 'bg-[#f59e0b]' : 'bg-[#10b981]'
                          }`}
                        />
                        <span className="text-[11px] font-semibold text-on-surface">
                          {item.availabilityLabel}
                        </span>
                      </div>

                      {/* Category Chip */}
                      <div className="absolute bottom-2.5 left-2.5">
                        <span className="px-2 py-0.5 rounded-md bg-inverse-surface/80 text-inverse-on-surface backdrop-blur-sm text-[11px] font-bold">
                          {item.categoryLabel}
                        </span>
                      </div>

                      {/* Quick Favorite Heart */}
                      <button
                        type="button"
                        aria-label="Save item"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSave(item.id);
                        }}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-surface-container-lowest/85 backdrop-blur-md flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                          isSaved
                            ? 'text-error'
                            : 'text-on-surface-variant hover:text-error'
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
                    </div>

                    {/* Meta Content Section */}
                    <div className="p-3.5 flex flex-col gap-2.5 flex-1 justify-between">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[16px] text-on-surface font-semibold leading-tight line-clamp-1">
                            {item.title}
                          </h3>
                          <span className="shrink-0 text-[15px] text-secondary font-bold tabular-nums">
                            $0 / day
                          </span>
                        </div>

                        {/* Student Lender Trust Row */}
                        <div className="flex items-center justify-between text-on-surface-variant">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="material-symbols-outlined text-[18px] text-secondary">
                              verified_user
                            </span>
                            <span className="text-[13px] font-semibold text-on-surface truncate">
                              {item.lender.shortName}
                            </span>
                            <span className="text-[12px] text-on-surface-variant/80 shrink-0 tabular-nums">
                              ★ {item.lender.rating.toFixed(1)} •{' '}
                              {item.lender.lendsCount} lends
                            </span>
                          </div>
                          {item.depositAmount > 0 ? (
                            <span className="px-2 py-0.5 rounded bg-surface-variant text-on-secondary-fixed-variant text-[11px] font-semibold shrink-0">
                              ${item.depositAmount} Deposit
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant text-[11px] font-medium shrink-0">
                              Free Borrow
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Handover & Action Footer */}
                      <div className="pt-2 flex items-center justify-between bg-surface-container-low/50 -mx-3.5 -mb-3.5 px-3.5 py-2.5 mt-1">
                        <div className="flex items-center gap-1 text-on-surface-variant min-w-0">
                          <span className="material-symbols-outlined text-[16px] text-secondary">
                            pin_drop
                          </span>
                          <span className="text-[12px] truncate">
                            {item.pickupSpot}
                            {item.pickupTimeLabel
                              ? ` (${item.pickupTimeLabel})`
                              : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenListing(item, true);
                          }}
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-[13px] font-semibold active:scale-95 transition-transform shadow-sm cursor-pointer ${
                            isSoon
                              ? 'bg-surface-container-highest text-on-surface'
                              : 'bg-secondary text-on-secondary'
                          }`}
                        >
                          {isSoon ? 'Reserve' : 'Borrow'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        )}

        {/* Campus Safe Handover Trust Card */}
        <div className="mt-2 p-4 rounded-xl bg-surface-container-high/60 flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">
              shield
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[14px] font-semibold text-on-surface">
              Campus Verified Exchange
            </span>
            <p className="text-[12px] text-on-surface-variant mt-0.5 leading-relaxed">
              All listings are verified with a{' '}
              <code className="font-mono text-secondary font-semibold">
                @berkeley.edu
              </code>{' '}
              account. Meet safely at campus designated hubs with instant return
              QR codes.
            </p>
          </div>
        </div>
      </div>

      {/* Floating Map Toggle Pill (Mobile) */}
      <div className="md:hidden fixed bottom-20 left-1/2 -translate-x-1/2 z-40">
        <button
          type="button"
          onClick={() => onToggleMapView(!mapViewOpen)}
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-inverse-surface text-inverse-on-surface shadow-lg active:scale-95 transition-transform hover:bg-on-surface cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-secondary-fixed">
            {mapViewOpen ? 'view_list' : 'map'}
          </span>
          <span className="text-[13px] font-semibold whitespace-nowrap">
            {mapViewOpen ? 'List View' : 'Campus Map View'}
          </span>
          <span className="px-1.5 py-0.2 rounded-full bg-secondary text-on-secondary text-[10px] font-bold tabular-nums">
            {filteredListings.length}
          </span>
        </button>
      </div>
    </div>
  );
};
