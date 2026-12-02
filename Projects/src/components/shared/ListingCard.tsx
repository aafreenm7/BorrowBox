"use client";

import React from "react";
import Link from "next/link";
import { Bookmark, MapPin } from "lucide-react";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { ResilientImage } from "@/components/shared/ResilientImage";
import { Listing } from "@/types/borrowbox";
import { cn } from "@/lib/utils";

interface ListingCardProps {
  listing: Listing;
}

/**
 * Mobile-first borrow listing card:
 * - Mobile (<640px): Compact horizontal row with 1:1 square image on left.
 * - Tablet/Desktop (sm+): Clean vertical card with 4:3 product image.
 */
export function ListingCard({ listing }: ListingCardProps) {
  const { savedListingIds, toggleSaved, getUserById, currentUser } =
    useBorrowBox();
  const isSaved = savedListingIds.includes(listing.id);
  const owner = getUserById(listing.ownerId);
  const isOwner = currentUser?.id === listing.ownerId;
  const isUnavailable = listing.availabilityStatus !== "available";

  return (
    <article className="group flex flex-row sm:flex-col rounded-xl bg-surface-container-lowest border border-outline-variant overflow-hidden hover:border-outline/50 transition-colors">
      {/* Product Photo */}
      <div className="relative w-28 h-28 sm:w-full sm:h-auto sm:aspect-[4/3] shrink-0 bg-surface-container-low overflow-hidden">
        <Link
          href={`/listings/${listing.id}`}
          className="block w-full h-full focus:outline-none"
        >
          <ResilientImage
            src={listing.images[0]}
            alt={listing.title}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        </Link>

        <button
          type="button"
          aria-label={isSaved ? "Remove bookmark" : "Save listing"}
          onClick={() => toggleSaved(listing.id)}
          className={cn(
            "hidden sm:flex absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-surface-container-lowest/95 border border-outline-variant items-center justify-center transition-colors cursor-pointer",
            isSaved
              ? "text-secondary"
              : "text-on-surface-variant hover:text-secondary"
          )}
        >
          <Bookmark className={cn("w-4 h-4", isSaved && "fill-current")} />
        </button>
      </div>

      {/* Metadata */}
      <div className="flex-1 min-w-0 p-3 sm:p-4 flex flex-col justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={cn(
                  "text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0",
                  isUnavailable
                    ? "bg-surface-container text-on-surface-variant"
                    : "bg-secondary-fixed text-on-secondary-fixed-variant"
                )}
              >
                {isUnavailable ? "Unavailable" : "Available"}
              </span>
              <span className="text-[11px] text-on-surface-variant truncate">
                {listing.condition}
              </span>
            </div>

            <button
              type="button"
              aria-label={isSaved ? "Remove bookmark" : "Save listing"}
              onClick={() => toggleSaved(listing.id)}
              className={cn(
                "sm:hidden w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer",
                isSaved
                  ? "text-secondary"
                  : "text-on-surface-variant hover:text-secondary"
              )}
            >
              <Bookmark className={cn("w-4 h-4", isSaved && "fill-current")} />
            </button>
          </div>

          <Link
            href={`/listings/${listing.id}`}
            className="text-[14px] sm:text-[15px] font-semibold text-on-surface hover:text-secondary transition-colors line-clamp-1 block"
          >
            {listing.title}
          </Link>

          <p className="hidden sm:line-clamp-2 text-[12px] text-on-surface-variant leading-relaxed">
            {listing.description}
          </p>
        </div>

        {/* Borrow Terms & Lender/Hub */}
        <div className="flex items-end justify-between gap-2 pt-1.5 border-t border-surface-container">
          <div className="min-w-0 space-y-0.5">
            <div className="text-[13px] sm:text-[14px] font-semibold text-secondary tabular-nums">
              Free borrow{" "}
              <span className="text-[11px] font-medium text-on-surface-variant">
                • up to {listing.maxDurationDays}d
              </span>
            </div>
            <div className="text-[11px] text-on-surface-variant flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 text-on-surface-variant shrink-0" />
              <span className="truncate">
                {owner?.shortName ?? "Student"} • {listing.pickupSpot}
              </span>
            </div>
          </div>

          <Link
            href={`/listings/${listing.id}`}
            className="shrink-0 text-[12px] font-semibold text-secondary hover:underline whitespace-nowrap py-1"
          >
            {isOwner ? "Manage" : "View"}
          </Link>
        </div>
      </div>
    </article>
  );
}
