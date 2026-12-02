"use client";

import React from "react";
import Link from "next/link";
import { Bookmark, Compass } from "lucide-react";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { ListingCard } from "@/components/shared/ListingCard";
import { Card, CardContent } from "@/components/ui/card";

export function SavedItemsSection() {
  const { state, savedListingIds } = useBorrowBox();

  const savedListings = state.listings.filter((l) =>
    savedListingIds.includes(l.id)
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[19px] font-bold text-on-surface">
          Saved Items ({savedListings.length})
        </h2>
        <p className="text-[12px] text-on-surface-variant">
          Bookmarked borrow listings persist per demo student account.
        </p>
      </div>

      {savedListings.length === 0 ? (
        <Card>
          <CardContent className="pt-10 pb-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-surface-container-low text-secondary flex items-center justify-center mx-auto">
              <Bookmark className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-[16px] font-bold text-on-surface">
                No saved listings yet
              </h3>
              <p className="text-[13px] text-on-surface-variant max-w-md mx-auto">
                Bookmark items while browsing so you can quickly check
                availability, pickup hubs, and borrowing windows later.
              </p>
            </div>
            <Link
              href="/browse"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary text-on-secondary text-[13px] font-semibold"
            >
              <Compass className="w-4 h-4" />
              Browse Marketplace
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedListings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  );
}
