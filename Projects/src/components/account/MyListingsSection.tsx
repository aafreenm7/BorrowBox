"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Edit3, ExternalLink, PauseCircle, PlayCircle, PlusSquare, Trash2 } from "lucide-react";
import { DEMO_CAMPUS } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { CATEGORIES, CONDITIONS } from "@/lib/schemas";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ResilientImage } from "@/components/shared/ResilientImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TabsStrip } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Category, ItemCondition, Listing, ListingVisibility } from "@/types/borrowbox";

type ListingFilterTab = "all" | "available" | "inactive";

export function MyListingsSection() {
  const {
    state,
    currentUser,
    updateListing,
    toggleListingAvailability,
    deleteListing,
  } = useBorrowBox();

  const [tab, setTab] = useState<ListingFilterTab>("all");
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [deletingListing, setDeletingListing] = useState<Listing | null>(null);

  // Edit form controlled state
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCategory, setEditCategory] = useState<Category>("Calculators");
  const [editCondition, setEditCondition] = useState<ItemCondition>("Like New");
  const [editPickup, setEditPickup] = useState("");
  const [editVisibility, setEditVisibility] = useState<ListingVisibility>("campus");
  const [editMaxDays, setEditMaxDays] = useState(7);
  const [editDeposit, setEditDeposit] = useState(0);
  const [editError, setEditError] = useState<string | null>(null);

  if (!currentUser) return null;

  const myListings = state.listings.filter((l) => l.ownerId === currentUser.id);
  const availableCount = myListings.filter(
    (l) => l.availabilityStatus === "available"
  ).length;
  const inactiveCount = myListings.filter(
    (l) => l.availabilityStatus === "unavailable"
  ).length;

  const visibleListings = myListings.filter((l) => {
    if (tab === "available") return l.availabilityStatus === "available";
    if (tab === "inactive") return l.availabilityStatus === "unavailable";
    return true;
  });

  const pickupHubs = Array.from(
    new Set(DEMO_CAMPUS.zones.flatMap((z) => z.hubs))
  );

  const openEdit = (item: Listing) => {
    setEditingListing(item);
    setEditTitle(item.title);
    setEditDesc(item.description);
    setEditCategory(item.category);
    setEditCondition(item.condition);
    setEditPickup(item.pickupSpot);
    setEditVisibility(item.visibility);
    setEditMaxDays(item.maxDurationDays);
    setEditDeposit(item.depositAmount ?? 0);
    setEditError(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingListing) return;
    if (editTitle.trim().length < 3) {
      setEditError("Title must be at least 3 characters.");
      return;
    }
    if (editDesc.trim().length < 10) {
      setEditError("Description must be at least 10 characters.");
      return;
    }

    const res = updateListing(editingListing.id, {
      title: editTitle,
      description: editDesc,
      category: editCategory,
      condition: editCondition,
      pickupSpot: editPickup,
      visibility: editVisibility,
      maxDurationDays: editMaxDays,
      depositAmount: editDeposit,
    });

    if (res.ok) {
      setEditingListing(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-bold text-on-surface">
            My Lending Listings ({myListings.length})
          </h2>
          <p className="text-[12px] text-on-surface-variant">
            Manage items you share for borrowing on {DEMO_CAMPUS.shortName}.
          </p>
        </div>
        <Link
          href="/lend"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-container transition-colors self-start sm:self-auto"
        >
          <PlusSquare className="w-3.5 h-3.5" />
          Lend an Item
        </Link>
      </div>

      <TabsStrip
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: "all", label: "All", count: myListings.length },
          { id: "available", label: "Available", count: availableCount },
          { id: "inactive", label: "Paused", count: inactiveCount },
        ]}
      />

      {visibleListings.length === 0 ? (
        <Card>
          <CardContent className="pt-8 pb-8 text-center space-y-2">
            <p className="text-[15px] font-semibold text-on-surface">
              No lending listings in this tab
            </p>
            <p className="text-[13px] text-on-surface-variant">
              List a calculator, textbook, or lab kit to lend it to campus peers.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleListings.map((item) => {
            const isPaused = item.availabilityStatus === "unavailable";
            return (
              <Card key={item.id} className="border border-outline-variant">
                <CardContent className="pt-4 space-y-3">
                  <div className="flex gap-3">
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-surface-container shrink-0">
                      <ResilientImage
                        src={item.images[0]}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant={isPaused ? "pending" : "available"}>
                          {isPaused ? "Unavailable" : "Available"}
                        </Badge>
                        <Badge variant="neutral">{item.condition}</Badge>
                      </div>
                      <h3 className="text-[15px] font-semibold text-on-surface truncate">
                        {item.title}
                      </h3>
                      <p className="text-[12px] text-on-surface-variant truncate">
                        {item.category} • {item.pickupSpot} • Max{" "}
                        {item.maxDurationDays}d
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-container">
                    <Link
                      href={`/listings/${item.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-[12px] font-semibold text-on-surface"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View
                    </Link>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openEdit(item)}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => toggleListingAvailability(item.id)}
                    >
                      {isPaused ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5 text-status-available-dot" />
                          Reactivate
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-3.5 h-3.5 text-status-pending-dot" />
                          Mark Unavailable
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingListing(item)}
                      className="text-error hover:bg-error-container/50 hover:text-error ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Listing Dialog */}
      <Dialog
        open={Boolean(editingListing)}
        onClose={() => setEditingListing(null)}
        title="Edit Lending Listing"
        description={editingListing?.title}
      >
        {editingListing && (
          <form onSubmit={handleSaveEdit} className="space-y-3.5">
            {editError && (
              <div className="p-3 rounded-xl bg-error-container text-on-error-container text-[12px] font-semibold">
                {editError}
              </div>
            )}

            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Title
              </label>
              <Input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  Category
                </label>
                <Select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as Category)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  Condition
                </label>
                <Select
                  value={editCondition}
                  onChange={(e) =>
                    setEditCondition(e.target.value as ItemCondition)
                  }
                >
                  {CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Description
              </label>
              <Textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  Max Duration (days)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={120}
                  value={editMaxDays}
                  onChange={(e) => setEditMaxDays(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  User-Reported Deposit (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={editDeposit}
                  onChange={(e) => setEditDeposit(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  Pickup Location
                </label>
                <Select
                  value={editPickup}
                  onChange={(e) => setEditPickup(e.target.value)}
                >
                  {pickupHubs.map((hub) => (
                    <option key={hub} value={hub}>
                      {hub}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  Visibility
                </label>
                <Select
                  value={editVisibility}
                  onChange={(e) =>
                    setEditVisibility(e.target.value as ListingVisibility)
                  }
                >
                  <option value="campus">All Campus</option>
                  <option value="zone_only">Nearby Zone Focus</option>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditingListing(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingListing)}
        onClose={() => setDeletingListing(null)}
        onConfirm={() => {
          if (deletingListing) {
            deleteListing(deletingListing.id);
          }
        }}
        title="Delete Listing"
        description={`Are you sure you want to delete "${deletingListing?.title}"? This removes it from BorrowBox and your saved items.`}
        confirmLabel="Delete Listing"
      />
    </div>
  );
}
