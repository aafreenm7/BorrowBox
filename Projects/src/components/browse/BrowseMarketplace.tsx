"use client";

import React, { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  RotateCcw,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { DEMO_CAMPUS } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { searchAndFilterListings } from "@/lib/marketplaceAdapter";
import { CATEGORIES, CONDITIONS } from "@/lib/schemas";
import { ListingCard } from "@/components/shared/ListingCard";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { Category, ItemCondition } from "@/types/borrowbox";
import { cn } from "@/lib/utils";

type SortMode = "newest" | "relevance";

export function BrowseMarketplace() {
  const searchParams = useSearchParams();
  const paramQuery = searchParams.get("q") ?? "";
  const paramCat = searchParams.get("category") ?? "";
  const paramSort = searchParams.get("sort") ?? "";

  return (
    <BrowseMarketplaceInner
      key={`${paramQuery}|${paramCat}|${paramSort}`}
      paramQuery={paramQuery}
      paramCat={paramCat}
      paramSort={paramSort}
    />
  );
}

function BrowseMarketplaceInner({
  paramQuery,
  paramCat,
  paramSort,
}: {
  paramQuery: string;
  paramCat: string;
  paramSort: string;
}) {
  const { state, selectedZoneId } = useBorrowBox();

  const initialCategory: Category | "All" =
    paramCat && (CATEGORIES as string[]).includes(paramCat)
      ? (paramCat as Category)
      : "All";
  const initialSort: SortMode =
    paramSort === "relevance" ? "relevance" : "newest";

  const [query, setQuery] = useState(paramQuery);
  const [category, setCategory] = useState<Category | "All">(initialCategory);
  const [condition, setCondition] = useState<ItemCondition | "Any">("Any");
  const [availabilityOnly, setAvailabilityOnly] = useState(true);
  const [zoneOnly, setZoneOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>(initialSort);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeZone = DEMO_CAMPUS.zones.find((z) => z.id === selectedZoneId);

  const results = useMemo(() => {
    return searchAndFilterListings(state.listings, {
      query,
      category,
      condition,
      availabilityOnly,
      sortBy,
      zoneHubs: zoneOnly && activeZone ? activeZone.hubs : undefined,
    });
  }, [
    state.listings,
    query,
    category,
    condition,
    availabilityOnly,
    sortBy,
    zoneOnly,
    activeZone,
  ]);

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    (category !== "All" ? 1 : 0) +
    (condition !== "Any" ? 1 : 0) +
    (!availabilityOnly ? 1 : 0) +
    (zoneOnly ? 1 : 0);

  const clearFilters = () => {
    setQuery("");
    setCategory("All");
    setCondition("Any");
    setAvailabilityOnly(true);
    setZoneOnly(false);
    setSortBy("newest");
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-on-surface">
            Browse Items to Borrow
          </h1>
          <p className="text-[13px] text-on-surface-variant">
            {DEMO_CAMPUS.shortName} • {results.length}{" "}
            {results.length === 1 ? "item available" : "items available"}
          </p>
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-secondary hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear filters
          </button>
        )}
      </div>

      {/* Compact Mobile-First Search + Category Chips + Filter Trigger */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items to borrow, courses, or pickup hubs..."
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-on-surface-variant/70 border border-outline-variant focus:outline-none focus:ring-2 focus:ring-secondary"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="md:hidden h-11 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-[13px] font-semibold text-on-surface inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-secondary" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-secondary text-on-secondary text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Category Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(["All", ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "shrink-0 px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap",
                category === cat
                  ? "bg-primary-container text-on-primary border-primary-container"
                  : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:text-on-surface"
              )}
            >
              {cat === "All" ? "All Categories" : cat}
            </button>
          ))}
        </div>

        {/* Desktop Inline Filters */}
        <div className="hidden md:grid md:grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant">
          <div>
            <label className="text-[11px] font-semibold uppercase text-on-surface-variant block mb-1">
              Condition
            </label>
            <Select
              value={condition}
              onChange={(e) => setCondition(e.target.value as ItemCondition | "Any")}
              className="h-9 text-[13px]"
            >
              <option value="Any">Any Condition</option>
              {CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="text-[11px] font-semibold uppercase text-on-surface-variant block mb-1">
              Sort By
            </label>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="h-9 text-[13px]"
            >
              <option value="newest">Newest First</option>
              <option value="relevance">Relevance</option>
            </Select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setAvailabilityOnly((v) => !v)}
              className={cn(
                "flex-1 h-9 px-2.5 rounded-lg text-[12px] font-semibold border transition-colors cursor-pointer",
                availabilityOnly
                  ? "bg-status-available-bg text-status-available-fg border-status-available-dot/30"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant"
              )}
            >
              {availabilityOnly ? "Available Only" : "Include Paused"}
            </button>
            <button
              type="button"
              onClick={() => setZoneOnly((v) => !v)}
              className={cn(
                "flex-1 h-9 px-2.5 rounded-lg text-[12px] font-semibold border transition-colors cursor-pointer truncate",
                zoneOnly
                  ? "bg-secondary-fixed text-on-secondary-fixed border-secondary/30"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant"
              )}
            >
              {zoneOnly ? activeZone?.shortLabel ?? "Zone" : "All Zones"}
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {results.length === 0 ? (
        <div className="rounded-xl bg-surface-container-lowest p-8 sm:p-10 text-center border border-outline-variant space-y-3">
          <SearchX className="w-8 h-8 text-on-surface-variant mx-auto" />
          <div className="space-y-1">
            <h2 className="text-[16px] font-bold text-on-surface">
              No matching borrow listings found
            </h2>
            <p className="text-[13px] text-on-surface-variant max-w-md mx-auto">
              Try clearing some filters or searching with broader keywords.
            </p>
          </div>
          <Button type="button" onClick={clearFilters}>
            <RotateCcw className="w-4 h-4" />
            Clear All Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {results.map((item) => (
            <ListingCard key={item.id} listing={item} />
          ))}
        </div>
      )}

      {/* Mobile Filters Sheet */}
      <Dialog
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Filter & Sort"
      >
        <div className="space-y-4">
          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Condition
            </label>
            <Select
              value={condition}
              onChange={(e) => setCondition(e.target.value as ItemCondition | "Any")}
            >
              <option value="Any">Any Condition</option>
              {CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Sort By
            </label>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
            >
              <option value="newest">Newest First</option>
              <option value="relevance">Relevance</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAvailabilityOnly((v) => !v)}
              className={cn(
                "h-10 px-3 rounded-xl text-[12px] font-semibold border cursor-pointer",
                availabilityOnly
                  ? "bg-status-available-bg text-status-available-fg border-status-available-dot/30"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant"
              )}
            >
              {availabilityOnly ? "Available Only" : "Include Paused"}
            </button>
            <button
              type="button"
              onClick={() => setZoneOnly((v) => !v)}
              className={cn(
                "h-10 px-3 rounded-xl text-[12px] font-semibold border cursor-pointer truncate",
                zoneOnly
                  ? "bg-secondary-fixed text-on-secondary-fixed border-secondary/30"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant"
              )}
            >
              {zoneOnly ? activeZone?.shortLabel ?? "My Zone" : "All Zones"}
            </button>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => {
                clearFilters();
                setMobileFiltersOpen(false);
              }}
            >
              Reset
            </Button>
            <Button
              type="button"
              className="flex-1"
              onClick={() => setMobileFiltersOpen(false)}
            >
              Show {results.length} Items
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
