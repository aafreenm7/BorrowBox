"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  Clock,
  Edit3,
  ExternalLink,
  HandHelping,
  MapPin,
  Megaphone,
  Plus,
  Search,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { DEMO_CAMPUS } from "@/data/campusConfig";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import {
  CATEGORIES,
  WantedPostFormValues,
  wantedPostSchema,
} from "@/lib/schemas";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Category, WantedPost } from "@/types/borrowbox";
import { cn } from "@/lib/utils";

export function WantedBoardClient({
  onlyOwnPosts = false,
}: {
  onlyOwnPosts?: boolean;
}) {
  const searchParams = useSearchParams();
  const {
    state,
    currentUser,
    getUserById,
    getResponsesForPost,
    createWantedPost,
    updateWantedPost,
    deleteWantedPost,
    respondToWantedPost,
    decideWantedResponse,
  } = useBorrowBox();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "All">("All");
  const [urgentOnly, setUrgentOnly] = useState(false);

  const [postDialogOpen, setPostDialogOpen] = useState(
    searchParams.get("post") === "1"
  );
  const [editingPost, setEditingPost] = useState<WantedPost | null>(null);
  const [deletingPost, setDeletingPost] = useState<WantedPost | null>(null);

  const [respondingPost, setRespondingPost] = useState<WantedPost | null>(null);
  const [selectedListingId, setSelectedListingId] = useState("");
  const [responseMessage, setResponseMessage] = useState("");

  const pickupHubs = Array.from(
    new Set(DEMO_CAMPUS.zones.flatMap((z) => z.hubs))
  );

  const postForm = useForm<WantedPostFormValues>({
    resolver: zodResolver(wantedPostSchema),
    defaultValues: {
      title: "",
      courseCode: "",
      category: "Calculators",
      description: "",
      neededBy: "Tomorrow 9:00 AM",
      durationNote: "3 days",
      pickupHub: pickupHubs[0] ?? "Science Hall Lobby",
      isUrgent: false,
      urgencyTag: "",
    },
  });

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.wantedPosts.filter((post) => {
      if (onlyOwnPosts && post.requesterId !== currentUser?.id) return false;
      if (urgentOnly && !post.isUrgent) return false;
      if (categoryFilter !== "All" && post.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const requester = getUserById(post.requesterId);
        const hay = `${post.title} ${post.courseCode} ${post.description} ${post.category} ${post.pickupHub} ${requester?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    state.wantedPosts,
    onlyOwnPosts,
    currentUser?.id,
    urgentOnly,
    categoryFilter,
    search,
    getUserById,
  ]);

  const myOfferableListings = currentUser
    ? state.listings.filter(
        (l) =>
          l.ownerId === currentUser.id && l.availabilityStatus === "available"
      )
    : [];

  const openCreateModal = () => {
    setEditingPost(null);
    postForm.reset({
      title: "",
      courseCode: "",
      category: "Calculators",
      description: "",
      neededBy: "Tomorrow 9:00 AM",
      durationNote: "3 days",
      pickupHub: pickupHubs[0] ?? "Science Hall Lobby",
      isUrgent: false,
      urgencyTag: "",
    });
    setPostDialogOpen(true);
  };

  const openEditModal = (post: WantedPost) => {
    setEditingPost(post);
    postForm.reset({
      title: post.title,
      courseCode: post.courseCode,
      category: post.category,
      description: post.description,
      neededBy: post.neededBy,
      durationNote: post.durationNote,
      pickupHub: post.pickupHub,
      isUrgent: post.isUrgent,
      urgencyTag: post.urgencyTag ?? "",
    });
    setPostDialogOpen(true);
  };

  const onSubmitPost = postForm.handleSubmit((values) => {
    if (editingPost) {
      const res = updateWantedPost(editingPost.id, {
        ...values,
        urgencyTag: values.isUrgent
          ? values.urgencyTag?.trim() || "Urgent"
          : undefined,
      });
      if (res.ok) {
        setPostDialogOpen(false);
        setEditingPost(null);
      }
    } else {
      const res = createWantedPost({
        ...values,
        urgencyTag: values.isUrgent
          ? values.urgencyTag?.trim() || "Urgent"
          : undefined,
      });
      if (res.ok) {
        setPostDialogOpen(false);
      }
    }
  });

  const openRespondModal = (post: WantedPost) => {
    setRespondingPost(post);
    setSelectedListingId(myOfferableListings[0]?.id ?? "");
    setResponseMessage(
      `Hi! I can help with your "${post.title}" request using my listing.`
    );
  };

  const handleSendResponse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondingPost || !selectedListingId) return;
    const res = respondToWantedPost({
      wantedPostId: respondingPost.id,
      listingId: selectedListingId,
      message: responseMessage,
    });
    if (res.ok) {
      setRespondingPost(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] md:text-[28px] font-bold tracking-tight text-on-surface">
            {onlyOwnPosts ? "My Wanted Posts" : "Campus Wanted Board"}
          </h1>
          <p className="text-[13px] text-on-surface-variant">
            {onlyOwnPosts
              ? "Manage your study gear requests and accept or decline peer offers."
              : "Students requesting study gear, calculators, textbooks, and lab tools."}
          </p>
        </div>
        {currentUser && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            Post Study Request
          </Button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm border border-outline-variant/25 space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by item, course code (e.g. Math 203), or pickup hub..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-surface-container-low text-[13px] text-on-surface border border-outline-variant/30 focus:outline-none focus:ring-2 focus:ring-secondary"
            />
          </div>
          <button
            type="button"
            onClick={() => setUrgentOnly((v) => !v)}
            className={cn(
              "h-10 px-3.5 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0",
              urgentOnly
                ? "bg-status-pending-bg text-status-pending-fg border-status-pending-dot/40"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/40"
            )}
          >
            <Zap className="w-3.5 h-3.5" />
            Urgent Only
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(["All", ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap",
                categoryFilter === cat
                  ? "bg-secondary text-on-secondary"
                  : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
              )}
            >
              {cat === "All" ? "All Categories" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Posts Grid */}
      {filteredPosts.length === 0 ? (
        <Card>
          <CardContent className="pt-10 pb-10 text-center space-y-2">
            <Megaphone className="w-8 h-8 text-secondary mx-auto" />
            <h2 className="text-[16px] font-bold text-on-surface">
              No wanted posts match your filters
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Try clearing your filters or create a new request.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPosts.map((post) => {
            const requester = getUserById(post.requesterId);
            const isOwner = currentUser?.id === post.requesterId;
            const responses = getResponsesForPost(post.id);

            return (
              <Card
                key={post.id}
                className={cn(
                  "border border-outline-variant/25 flex flex-col justify-between overflow-hidden",
                  post.isUrgent && "border-t-4 border-t-secondary"
                )}
              >
                <CardContent className="pt-4 space-y-3.5">
                  {/* Requester Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold text-[12px] flex items-center justify-center shrink-0">
                        {requester?.initials ?? "ST"}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[14px] font-semibold text-on-surface truncate">
                            {requester?.name ?? "Student"}
                          </span>
                          <Badge variant="neutral">{post.courseCode}</Badge>
                        </div>
                        <div className="text-[11px] text-on-surface-variant truncate">
                          {requester?.department} • {post.pickupHub}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {post.isUrgent && (
                        <Badge variant="pending">
                          <Zap className="w-3 h-3" />
                          {post.urgencyTag ?? "Urgent"}
                        </Badge>
                      )}
                      <Badge
                        variant={
                          post.status === "fulfilled" ? "completed" : "available"
                        }
                      >
                        {post.status === "fulfilled" ? "Fulfilled" : "Open"}
                      </Badge>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase text-secondary">
                      {post.category}
                    </div>
                    <h2 className="text-[17px] font-semibold text-on-surface">
                      {post.title}
                    </h2>
                    <p className="text-[13px] text-on-surface-variant leading-relaxed">
                      {post.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-surface-container-low text-[12px] text-on-surface-variant">
                    <div className="flex items-center gap-1.5 truncate">
                      <Clock className="w-3.5 h-3.5 text-secondary shrink-0" />
                      <span className="truncate">
                        {post.neededBy} ({post.durationNote})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-secondary shrink-0" />
                      <span className="truncate">{post.pickupHub}</span>
                    </div>
                  </div>

                  {/* Responses List */}
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Peer Offers ({responses.length})
                    </div>
                    {responses.length === 0 ? (
                      <p className="text-[12px] text-on-surface-variant">
                        No listing offers yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {responses.map((resp) => {
                          const responder = getUserById(resp.responderId);
                          const offeredListing = state.listings.find(
                            (l) => l.id === resp.listingId
                          );
                          return (
                            <div
                              key={resp.id}
                              className="p-2.5 rounded-xl bg-surface-container-low space-y-1.5 text-[12px]"
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-semibold text-on-surface">
                                  {responder?.shortName ?? "Peer"} offered{" "}
                                  {offeredListing ? (
                                    <Link
                                      href={`/listings/${offeredListing.id}`}
                                      className="text-secondary hover:underline inline-flex items-center gap-0.5"
                                    >
                                      {offeredListing.title}
                                      <ExternalLink className="w-3 h-3" />
                                    </Link>
                                  ) : (
                                    "a listing"
                                  )}
                                </span>
                                <Badge
                                  variant={
                                    resp.status === "accepted"
                                      ? "approved"
                                      : resp.status === "rejected"
                                      ? "rejected"
                                      : "pending"
                                  }
                                >
                                  {resp.status}
                                </Badge>
                              </div>
                              {resp.message && (
                                <p className="text-on-surface-variant">
                                  “{resp.message}”
                                </p>
                              )}

                              {/* Only post owner can manage responses */}
                              {isOwner && resp.status === "pending" && (
                                <div className="flex items-center gap-2 pt-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      decideWantedResponse(resp.id, "accepted")
                                    }
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    Accept Offer
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() =>
                                      decideWantedResponse(resp.id, "rejected")
                                    }
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    Reject
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Post Footer Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-container">
                    {isOwner ? (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditModal(post)}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit Post
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingPost(post)}
                          className="text-error hover:bg-error-container/50 hover:text-error ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </Button>
                      </>
                    ) : (
                      currentUser && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openRespondModal(post)}
                          className="w-full"
                        >
                          <HandHelping className="w-4 h-4" />
                          Respond with My Listing
                        </Button>
                      )
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Wanted Post Dialog */}
      <Dialog
        open={postDialogOpen}
        onClose={() => setPostDialogOpen(false)}
        title={editingPost ? "Edit Wanted Post" : "Post a Study Request"}
        description="Alert verified campus students who may have what you need."
      >
        <form onSubmit={onSubmitPost} noValidate className="space-y-3.5">
          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              What do you need? *
            </label>
            <Input
              placeholder="e.g. TI-84 Plus Calculator, Molecular Model Kit"
              {...postForm.register("title")}
            />
            {postForm.formState.errors.title && (
              <p className="text-[11px] text-error mt-1">
                {postForm.formState.errors.title.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Course / Context *
              </label>
              <Input
                placeholder="e.g. Math 203"
                {...postForm.register("courseCode")}
              />
              {postForm.formState.errors.courseCode && (
                <p className="text-[11px] text-error mt-1">
                  {postForm.formState.errors.courseCode.message}
                </p>
              )}
            </div>
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Category
              </label>
              <Select {...postForm.register("category")}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Needed By *
              </label>
              <Input
                placeholder="e.g. Tomorrow 9:00 AM"
                {...postForm.register("neededBy")}
              />
            </div>
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Expected Duration *
              </label>
              <Input
                placeholder="e.g. 3 days"
                {...postForm.register("durationNote")}
              />
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Preferred Pickup Hub
            </label>
            <Select {...postForm.register("pickupHub")}>
              {pickupHubs.map((hub) => (
                <option key={hub} value={hub}>
                  {hub}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-on-surface block mb-1">
              Details *
            </label>
            <Textarea
              rows={3}
              placeholder="Explain when and why you need this item..."
              {...postForm.register("description")}
            />
            {postForm.formState.errors.description && (
              <p className="text-[11px] text-error mt-1">
                {postForm.formState.errors.description.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low">
            <label className="flex items-center gap-2 text-[13px] font-semibold text-on-surface cursor-pointer">
              <input
                type="checkbox"
                {...postForm.register("isUrgent")}
                className="accent-secondary w-4 h-4"
              />
              Mark as Urgent Request
            </label>
            <Input
              placeholder="Tag (e.g. Midterm)"
              className="h-9 w-36 text-[12px]"
              {...postForm.register("urgencyTag")}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPostDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingPost ? "Save Post Changes" : "Publish Wanted Post"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Respond to Wanted Post Dialog */}
      <Dialog
        open={Boolean(respondingPost)}
        onClose={() => setRespondingPost(null)}
        title="Offer One of Your Listings"
        description={respondingPost?.title}
      >
        {myOfferableListings.length === 0 ? (
          <div className="space-y-3 text-[13px]">
            <p className="text-on-surface-variant">
              You don&apos;t have any active available lending listings right now.
              Create a lending listing first to respond to this post.
            </p>
            <div className="flex gap-2">
              <Link
                href="/lend"
                className="px-4 py-2 rounded-xl bg-secondary text-on-secondary font-semibold text-[13px]"
              >
                Lend an Item
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSendResponse} className="space-y-3.5">
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Select Your Listing
              </label>
              <Select
                value={selectedListingId}
                onChange={(e) => setSelectedListingId(e.target.value)}
              >
                {myOfferableListings.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} (Borrow max {item.maxDurationDays}d)
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Message to Requester
              </label>
              <Textarea
                rows={3}
                value={responseMessage}
                onChange={(e) => setResponseMessage(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRespondingPost(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Send Offer</Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Delete Wanted Post Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingPost)}
        onClose={() => setDeletingPost(null)}
        onConfirm={() => {
          if (deletingPost) {
            deleteWantedPost(deletingPost.id);
          }
        }}
        title="Delete Wanted Post"
        description={`Delete "${deletingPost?.title}" and all associated peer responses?`}
        confirmLabel="Delete Post"
      />
    </div>
  );
}
