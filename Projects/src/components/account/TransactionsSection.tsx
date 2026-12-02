"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Info,
  MapPin,
  PackageCheck,
  RotateCcw,
  X,
} from "lucide-react";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { CONDITIONS } from "@/lib/schemas";
import { ResilientImage } from "@/components/shared/ResilientImage";
import { Badge, BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  BorrowRequest,
  BorrowRequestStatus,
  ItemCondition,
} from "@/types/borrowbox";

function borrowBadge(status: BorrowRequestStatus): {
  variant: BadgeProps["variant"];
  label: string;
} {
  switch (status) {
    case "pending":
      return { variant: "pending", label: "Pending" };
    case "approved":
      return { variant: "approved", label: "Approved" };
    case "rejected":
      return { variant: "rejected", label: "Rejected" };
    case "active":
      return { variant: "active", label: "Active" };
    case "return_requested":
      return { variant: "pending", label: "Return Requested" };
    case "completed":
      return { variant: "completed", label: "Completed" };
    case "cancelled":
      return { variant: "neutral", label: "Cancelled" };
  }
}

export type TransactionScope =
  | "activity"
  | "borrowing"
  | "incoming"
  | "active"
  | "completed";

export function TransactionsSection({ scope }: { scope: TransactionScope }) {
  const {
    state,
    currentUser,
    getUserById,
    respondToBorrowRequest,
    cancelBorrowRequest,
    confirmBorrowHandover,
    requestBorrowReturn,
    confirmBorrowReturn,
  } = useBorrowBox();

  const [detailBorrowId, setDetailBorrowId] = useState<string | null>(null);
  const [conditionDialog, setConditionDialog] = useState<{
    mode: "handover" | "return";
    requestId: string;
    title: string;
  } | null>(null);
  const [reportCondition, setReportCondition] =
    useState<ItemCondition>("Like New");
  const [reportNotes, setReportNotes] = useState("");

  if (!currentUser) return null;

  const myBorrows = state.borrowRequests.filter(
    (b) => b.borrowerId === currentUser.id
  );
  const myLends = state.borrowRequests.filter(
    (b) => b.lenderId === currentUser.id
  );
  const myInvolved = state.borrowRequests.filter(
    (b) => b.borrowerId === currentUser.id || b.lenderId === currentUser.id
  );
  const activeTransactions = myInvolved.filter((b) =>
    ["approved", "active", "return_requested"].includes(b.status)
  );
  const completedTransactions = myInvolved.filter(
    (b) => b.status === "completed"
  );

  const activeDetailBorrow = detailBorrowId
    ? state.borrowRequests.find((b) => b.id === detailBorrowId) ?? null
    : null;

  const renderBorrowCard = (
    req: BorrowRequest,
    role: "borrower" | "lender",
    showRoleTag = false
  ) => {
    const listing = state.listings.find((l) => l.id === req.listingId);
    const peer = getUserById(
      role === "borrower" ? req.lenderId : req.borrowerId
    );
    const badge = borrowBadge(req.status);
    const myHandoverDone =
      role === "borrower"
        ? req.borrowerHandoverConfirmed
        : req.lenderHandoverConfirmed;

    return (
      <Card key={`${role}-${req.id}`} className="border border-outline-variant">
        <CardContent className="pt-4 space-y-3">
          <div className="flex gap-3">
            <div className="w-16 h-16 rounded-xl overflow-hidden bg-surface-container shrink-0">
              <ResilientImage
                src={listing?.images[0]}
                alt={listing?.title ?? "Borrow item"}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                  {showRoleTag && (
                    <Badge variant="neutral">
                      {role === "borrower" ? "Borrowing" : "Lending"}
                    </Badge>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-on-surface-variant tabular-nums">
                  {req.startDate} → {req.endDate}
                </span>
              </div>
              <Link
                href={`/listings/${req.listingId}`}
                className="text-[14px] font-semibold text-on-surface hover:text-secondary truncate block"
              >
                {listing?.title ?? "Listing removed"}
              </Link>
              <div className="text-[12px] text-on-surface-variant flex items-center gap-2 flex-wrap">
                <span>
                  {role === "borrower" ? "Lender" : "Borrower"}:{" "}
                  <strong className="text-on-surface">
                    {peer?.name ?? "Student"}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-secondary" />
                  {req.pickupSpot}
                </span>
              </div>
            </div>
          </div>

          {req.message && (
            <p className="text-[12px] text-on-surface-variant bg-surface-container-low rounded-xl px-3 py-2">
              “{req.message}”
            </p>
          )}

          {/* Role & Status Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-container">
            {role === "lender" && req.status === "pending" && (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => respondToBorrowRequest(req.id, "approved")}
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => respondToBorrowRequest(req.id, "rejected")}
                >
                  <X className="w-3.5 h-3.5" />
                  Reject
                </Button>
              </>
            )}

            {role === "borrower" &&
              (req.status === "pending" || req.status === "approved") && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => cancelBorrowRequest(req.id)}
                >
                  Cancel Request
                </Button>
              )}

            {req.status === "approved" && !myHandoverDone && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setReportCondition(listing?.condition ?? "Like New");
                  setReportNotes("");
                  setConditionDialog({
                    mode: "handover",
                    requestId: req.id,
                    title: listing?.title ?? "Borrow Item",
                  });
                }}
              >
                <PackageCheck className="w-3.5 h-3.5" />
                Confirm Handover
              </Button>
            )}

            {req.status === "approved" && myHandoverDone && (
              <span className="text-[11px] font-semibold text-secondary px-2 py-1 rounded-lg bg-surface-container-low">
                Waiting for {peer?.shortName ?? "peer"} to confirm handover
              </span>
            )}

            {role === "borrower" && req.status === "active" && (
              <Button
                type="button"
                variant="navy"
                size="sm"
                onClick={() => {
                  setReportCondition(listing?.condition ?? "Like New");
                  setReportNotes("");
                  setConditionDialog({
                    mode: "return",
                    requestId: req.id,
                    title: listing?.title ?? "Borrow Item",
                  });
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Request Return
              </Button>
            )}

            {role === "lender" && req.status === "return_requested" && (
              <Button
                type="button"
                size="sm"
                onClick={() => confirmBorrowReturn(req.id)}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Confirm Returned
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDetailBorrowId(req.id)}
              className="ml-auto"
            >
              <Info className="w-3.5 h-3.5" />
              Details
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {scope === "activity" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[18px] font-bold text-on-surface">
                Active Borrowings &amp; Lending ({activeTransactions.length})
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Approved pickups, ongoing loans, and pending returns.
              </p>
            </div>
            <Link
              href="/browse"
              className="text-[12px] font-semibold text-secondary hover:underline shrink-0"
            >
              Browse items
            </Link>
          </div>
          {activeTransactions.length === 0 ? (
            <Card>
              <CardContent className="pt-6 pb-6 text-[13px] text-on-surface-variant text-center">
                No active borrow or lend handovers right now.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeTransactions.map((req) =>
                renderBorrowCard(
                  req,
                  req.borrowerId === currentUser.id ? "borrower" : "lender",
                  true
                )
              )}
            </div>
          )}
        </section>
      )}

      {(scope === "activity" || scope === "incoming") && (
        <section className="space-y-3">
          <h2 className="text-[18px] font-bold text-on-surface">
            Requests Received ({myLends.length})
          </h2>
          {myLends.length === 0 ? (
            <Card>
              <CardContent className="pt-6 pb-6 text-[13px] text-on-surface-variant text-center">
                No incoming borrow requests on your listings yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myLends.map((req) => renderBorrowCard(req, "lender"))}
            </div>
          )}
        </section>
      )}

      {(scope === "activity" || scope === "borrowing") && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-bold text-on-surface">
              My Borrow Requests ({myBorrows.length})
            </h2>
            <Link
              href="/browse"
              className="text-[12px] font-semibold text-secondary hover:underline"
            >
              Find items to borrow
            </Link>
          </div>
          {myBorrows.length === 0 ? (
            <Card>
              <CardContent className="pt-6 pb-6 text-[13px] text-on-surface-variant text-center">
                No borrow requests submitted yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myBorrows.map((req) => renderBorrowCard(req, "borrower"))}
            </div>
          )}
        </section>
      )}

      {scope === "active" && (
        <section className="space-y-3">
          <h2 className="text-[18px] font-bold text-on-surface">
            Active Borrowings ({activeTransactions.length})
          </h2>
          {activeTransactions.length === 0 ? (
            <Card>
              <CardContent className="pt-6 pb-6 text-[13px] text-on-surface-variant text-center">
                No ongoing borrow or lend handovers at the moment.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeTransactions.map((req) =>
                renderBorrowCard(
                  req,
                  req.borrowerId === currentUser.id ? "borrower" : "lender",
                  true
                )
              )}
            </div>
          )}
        </section>
      )}

      {(scope === "activity" || scope === "completed") && (
        <section className="space-y-3">
          <h2 className="text-[18px] font-bold text-on-surface">
            Completed Borrowings ({completedTransactions.length})
          </h2>
          {completedTransactions.length === 0 ? (
            <Card>
              <CardContent className="pt-6 pb-6 text-[13px] text-on-surface-variant text-center">
                No completed borrow transactions yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {completedTransactions.map((req) =>
                renderBorrowCard(
                  req,
                  req.borrowerId === currentUser.id ? "borrower" : "lender",
                  true
                )
              )}
            </div>
          )}
        </section>
      )}

      {/* Handover / Return Condition Report Dialog */}
      <Dialog
        open={Boolean(conditionDialog)}
        onClose={() => setConditionDialog(null)}
        title={
          conditionDialog?.mode === "handover"
            ? "Confirm Pickup Handover"
            : "Request Borrow Return"
        }
        description={conditionDialog?.title}
      >
        {conditionDialog && (
          <div className="space-y-4">
            <p className="text-[12px] text-on-surface-variant">
              Record the observed item condition at campus handover (simulated
              demo confirmation — secure handover PIN verification will be added
              with backend support).
            </p>
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Observed Condition
              </label>
              <Select
                value={reportCondition}
                onChange={(e) =>
                  setReportCondition(e.target.value as ItemCondition)
                }
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="text-[12px] font-semibold text-on-surface block mb-1">
                Handover Notes (Optional)
              </label>
              <Textarea
                rows={3}
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                placeholder="e.g. Battery charged, case and cable included..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConditionDialog(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const note = { condition: reportCondition, notes: reportNotes };
                  if (conditionDialog.mode === "handover") {
                    confirmBorrowHandover(conditionDialog.requestId, note);
                  } else {
                    requestBorrowReturn(conditionDialog.requestId, note);
                  }
                  setConditionDialog(null);
                }}
              >
                <ClipboardCheck className="w-4 h-4" />
                Confirm
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Borrow Transaction Detail Modal */}
      <Dialog
        open={Boolean(activeDetailBorrow)}
        onClose={() => setDetailBorrowId(null)}
        title="Borrow Transaction Details"
      >
        {activeDetailBorrow && (
          <div className="space-y-4 text-[13px]">
            <div className="p-3.5 rounded-xl bg-surface-container-low space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-on-surface">
                  {state.listings.find((l) => l.id === activeDetailBorrow.listingId)
                    ?.title ?? "Borrow Item"}
                </span>
                <Badge variant={borrowBadge(activeDetailBorrow.status).variant}>
                  {borrowBadge(activeDetailBorrow.status).label}
                </Badge>
              </div>
              <div className="text-on-surface-variant flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-secondary" />
                {activeDetailBorrow.startDate} to {activeDetailBorrow.endDate}
              </div>
              <div className="text-on-surface-variant flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-secondary" />
                Pickup spot: {activeDetailBorrow.pickupSpot}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase text-on-surface-variant">
                Handover &amp; Return Checklist
              </div>
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="p-2.5 rounded-xl bg-surface-container-low">
                  Borrower pickup:{" "}
                  <strong>
                    {activeDetailBorrow.borrowerHandoverConfirmed
                      ? "Confirmed"
                      : "Pending"}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low">
                  Lender pickup:{" "}
                  <strong>
                    {activeDetailBorrow.lenderHandoverConfirmed
                      ? "Confirmed"
                      : "Pending"}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low">
                  Borrower return:{" "}
                  <strong>
                    {activeDetailBorrow.borrowerReturnRequested
                      ? "Requested"
                      : "Not yet"}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low">
                  Lender return:{" "}
                  <strong>
                    {activeDetailBorrow.lenderReturnConfirmed
                      ? "Confirmed"
                      : "Pending"}
                  </strong>
                </div>
              </div>
            </div>

            {activeDetailBorrow.conditionReports.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase text-on-surface-variant">
                  Condition Reports
                </div>
                {activeDetailBorrow.conditionReports.map((cr) => (
                  <div
                    key={cr.id}
                    className="p-2.5 rounded-xl bg-surface-container-low text-[12px]"
                  >
                    <div className="font-semibold text-on-surface capitalize">
                      {cr.stage} • {cr.condition} (by{" "}
                      {getUserById(cr.reportedByUserId)?.shortName ?? "Student"})
                    </div>
                    <p className="text-on-surface-variant">{cr.notes}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDetailBorrowId(null)}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
