"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Bookmark,
  Calendar,
  CheckCircle2,
  MapPin,
  Share2,
  ShieldCheck,
  Star,
} from "lucide-react";
import { DEMO_CAMPUS } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import {
  BorrowRequestFormValues,
  borrowRequestSchema,
} from "@/lib/schemas";
import { ResilientImage } from "@/components/shared/ResilientImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

function defaultDates(maxDays: number) {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setDate(end.getDate() + Math.min(3, maxDays));
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

export function ListingDetailClient({ listingId }: { listingId: string }) {
  const router = useRouter();
  const {
    state,
    currentUser,
    savedListingIds,
    toggleSaved,
    getUserById,
    createBorrowRequest,
    showToast,
  } = useBorrowBox();

  const listing = state.listings.find((l) => l.id === listingId);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [borrowModalOpen, setBorrowModalOpen] = useState(false);

  const initialDates = defaultDates(listing?.maxDurationDays ?? 7);

  const borrowForm = useForm<BorrowRequestFormValues>({
    resolver: zodResolver(borrowRequestSchema),
    defaultValues: {
      startDate: initialDates.startDate,
      endDate: initialDates.endDate,
      pickupSpot: listing?.pickupSpot ?? DEMO_CAMPUS.zones[0].hubs[0],
      message: "",
    },
  });

  if (!listing) {
    return (
      <div className="rounded-xl bg-surface-container-lowest p-8 border border-outline-variant text-center space-y-3 max-w-lg mx-auto my-8">
        <AlertCircle className="w-10 h-10 text-error mx-auto" />
        <h1 className="text-[20px] font-bold text-on-surface">
          Listing Not Found
        </h1>
        <p className="text-[13px] text-on-surface-variant">
          This listing may have been removed by its owner or the link is invalid.
        </p>
        <Link
          href="/browse"
          className="inline-flex items-center px-4 py-2 rounded-lg bg-secondary text-on-secondary text-[13px] font-semibold"
        >
          Back to Browse
        </Link>
      </div>
    );
  }

  const owner = getUserById(listing.ownerId);
  const isOwner = currentUser?.id === listing.ownerId;
  const isSaved = savedListingIds.includes(listing.id);
  const isAvailable = listing.availabilityStatus === "available";
  const gallery =
    listing.images.length > 0
      ? listing.images
      : ["/images/items/ti84_calculator.png"];

  const reservedWindows = state.borrowRequests.filter(
    (b) =>
      b.listingId === listing.id &&
      ["approved", "active", "return_requested"].includes(b.status)
  );

  const pickupOptions = Array.from(
    new Set(
      [
        listing.pickupSpot,
        listing.altPickupSpot,
        ...DEMO_CAMPUS.zones.flatMap((z) => z.hubs),
      ].filter((v): v is string => Boolean(v))
    )
  );

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
      }
    } catch {
      // Ignore clipboard restrictions
    }
    showToast(`Copied link for "${listing.title}".`, "info");
  };

  const onBorrowSubmit = borrowForm.handleSubmit((values) => {
    const res = createBorrowRequest({
      listingId: listing.id,
      startDate: values.startDate,
      endDate: values.endDate,
      pickupSpot: values.pickupSpot,
      message: values.message,
    });
    if (res.ok) {
      setBorrowModalOpen(false);
      router.push("/account?tab=borrow-requests");
    }
  });

  const primaryCta = !currentUser ? (
    <Link
      href="/login"
      className="w-full h-11 rounded-xl bg-secondary hover:bg-secondary-container text-on-secondary font-semibold text-[14px] flex items-center justify-center transition-colors"
    >
      Log in to request to borrow
    </Link>
  ) : isOwner ? (
    <Link
      href="/account?tab=listings"
      className="w-full h-11 rounded-xl bg-primary-container hover:bg-inverse-surface text-on-primary font-semibold text-[14px] flex items-center justify-center transition-colors"
    >
      You Own This Listing — Manage in My Lending Listings
    </Link>
  ) : !isAvailable ? (
    <Button type="button" size="lg" disabled className="w-full">
      Currently Unavailable
    </Button>
  ) : (
    <Button
      type="button"
      size="lg"
      onClick={() => setBorrowModalOpen(true)}
      className="w-full"
    >
      <Calendar className="w-4 h-4" />
      <span>Request to Borrow</span>
    </Button>
  );

  return (
    <div className="space-y-5 pb-16 lg:pb-0">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-on-surface-variant">
          {listing.category} • {listing.condition}
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShare}
          >
            <Share2 className="w-4 h-4" />
            Share
          </Button>
          <Button
            type="button"
            variant={isSaved ? "default" : "outline"}
            size="sm"
            onClick={() => toggleSaved(listing.id)}
          >
            <Bookmark className={cn("w-4 h-4", isSaved && "fill-current")} />
            {isSaved ? "Saved" : "Save"}
          </Button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-surface-container-low border border-outline-variant">
            <ResilientImage
              src={gallery[activeImageIdx] ?? gallery[0]}
              alt={listing.title}
              className="w-full h-full object-cover"
            />
          </div>

          {gallery.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {gallery.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={cn(
                    "w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer",
                    idx === activeImageIdx
                      ? "border-secondary"
                      : "border-transparent opacity-70 hover:opacity-100"
                  )}
                >
                  <ResilientImage
                    src={src}
                    alt={`${listing.title} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={isAvailable ? "available" : "rejected"}>
                {isAvailable ? "Available to Borrow" : "Currently Unavailable"}
              </Badge>
              {listing.conditionNote && (
                <Badge variant="neutral">{listing.conditionNote}</Badge>
              )}
            </div>
            <h1 className="text-[22px] sm:text-[26px] font-bold text-on-surface tracking-tight leading-snug">
              {listing.title}
            </h1>
            <p className="text-[12px] text-on-surface-variant">
              Listed{" "}
              {new Date(listing.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}{" "}
              • {DEMO_CAMPUS.shortName}
            </p>
          </div>

          <Card>
            <CardContent className="pt-4 space-y-3">
              <h2 className="text-[15px] font-semibold text-on-surface">
                Description
              </h2>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">
                {listing.description}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4 space-y-2">
              <h2 className="text-[15px] font-semibold text-on-surface">
                Handover guidelines
              </h2>
              <ul className="space-y-1.5 text-[13px] text-on-surface-variant">
                {listing.rules.map((rule) => (
                  <li key={rule} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-status-available-dot shrink-0 mt-0.5" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Borrowing terms
                </span>
                <span className="text-[18px] font-bold text-secondary">
                  Free • up to {listing.maxDurationDays} days
                </span>
              </div>
              <div className="rounded-lg bg-surface-container-low p-3 space-y-1 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">
                    User-reported deposit:
                  </span>
                  <span className="font-semibold text-on-surface">
                    {listing.depositAmount && listing.depositAmount > 0
                      ? `₹${listing.depositAmount} (unverified)`
                      : "None"}
                  </span>
                </div>
                <p className="text-[11px] text-on-surface-variant">
                  Any refundable deposit is arranged directly between students.
                  BorrowBox does not hold or transfer funds.
                </p>
              </div>

              {reservedWindows.length > 0 && (
                <div className="rounded-lg bg-status-pending-bg p-3 space-y-1">
                  <div className="text-[11px] font-bold uppercase text-status-pending-fg">
                    Reserved Dates (Demo Check)
                  </div>
                  {reservedWindows.map((w) => (
                    <div
                      key={w.id}
                      className="text-[12px] text-status-pending-fg tabular-nums"
                    >
                      {w.startDate} to {w.endDate} ({w.status})
                    </div>
                  ))}
                </div>
              )}

              <div className="hidden lg:block pt-1">{primaryCta}</div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4 flex items-start gap-3">
              <MapPin className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase text-on-surface-variant">
                  Pickup location
                </div>
                <div className="text-[15px] font-semibold text-on-surface">
                  {listing.pickupSpot}
                </div>
                {listing.altPickupSpot && (
                  <div className="text-[12px] text-on-surface-variant mt-0.5">
                    Alternate: {listing.altPickupSpot}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold text-[14px] flex items-center justify-center shrink-0">
                  {owner?.initials ?? "ST"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[15px] font-semibold text-on-surface truncate">
                      {owner?.name ?? "Campus Student"}
                    </span>
                    {owner?.isVerifiedDemo && (
                      <ShieldCheck className="w-4 h-4 text-secondary shrink-0" />
                    )}
                  </div>
                  <p className="text-[12px] text-on-surface-variant truncate">
                    {owner?.department} • {owner?.campusZone}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between text-[12px] text-on-surface-variant pt-2 border-t border-outline-variant">
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <strong className="text-on-surface">
                    {owner?.rating.toFixed(1) ?? "5.0"}
                  </strong>{" "}
                  ({owner?.completedHandovers ?? 0} handovers)
                </span>
                <span>{owner?.responseEstimate}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Sticky Mobile Bottom CTA */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest border-t border-outline-variant px-4 py-3 pb-safe">
        <div className="max-w-lg mx-auto">{primaryCta}</div>
      </div>

      {/* Borrow Request Dialog */}
      <Dialog
        open={borrowModalOpen}
        onClose={() => setBorrowModalOpen(false)}
        title="Request to Borrow"
        description={`${listing.title} • Max ${listing.maxDurationDays} days`}
      >
        <form onSubmit={onBorrowSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Start Date
              </label>
              <Input type="date" {...borrowForm.register("startDate")} />
              {borrowForm.formState.errors.startDate && (
                <p className="text-[11px] text-error mt-1">
                  {borrowForm.formState.errors.startDate.message}
                </p>
              )}
            </div>
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Return Date
              </label>
              <Input type="date" {...borrowForm.register("endDate")} />
              {borrowForm.formState.errors.endDate && (
                <p className="text-[11px] text-error mt-1">
                  {borrowForm.formState.errors.endDate.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Campus Pickup Hub
            </label>
            <Select {...borrowForm.register("pickupSpot")}>
              {pickupOptions.map((hub) => (
                <option key={hub} value={hub}>
                  {hub}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Message to {owner?.shortName ?? "Lender"} (Optional)
            </label>
            <Textarea
              rows={3}
              placeholder="Share which course or exam you need this for..."
              {...borrowForm.register("message")}
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setBorrowModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Submit Borrow Request</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
