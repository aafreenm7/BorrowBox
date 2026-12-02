import React, { useState } from 'react';
import { ListingItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface ListingDetailsScreenProps {
  listing: ListingItem;
  isSaved: boolean;
  initialOpenRequest?: boolean;
  onToggleSave: (id: string) => void;
  onOpenChat: (listing: ListingItem) => void;
  onSubmitBorrowRequest: (params: {
    listing: ListingItem;
    pickupSpot: string;
    durationDays: number;
    pickupSlot: string;
    note: string;
  }) => void;
  onShowToast: (msg: string) => void;
}

export const ListingDetailsScreen: React.FC<ListingDetailsScreenProps> = ({
  listing,
  isSaved,
  initialOpenRequest = false,
  onToggleSave,
  onOpenChat,
  onSubmitBorrowRequest,
  onShowToast,
}) => {
  const [requestModalOpen, setRequestModalOpen] = useState(initialOpenRequest);
  const [selectedSpot, setSelectedSpot] = useState(listing.pickupSpot);
  const [pickupSlot, setPickupSlot] = useState('Tomorrow, 10:00 AM');
  const [durationDays, setDurationDays] = useState(Math.min(7, listing.maxDurationDays));
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const gallery = listing.gallery && listing.gallery.length > 0 ? listing.gallery : [listing.image];
  const displayPhotos = gallery.length >= 3 ? gallery : [gallery[0], gallery[0], gallery[0]];

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
      }
    } catch {
      // ignore clipboard restrictions
    }
    onShowToast(`Share link copied for ${listing.title}.`);
  };

  const handleSendRequest = () => {
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setRequestModalOpen(false);
      onSubmitBorrowRequest({
        listing,
        pickupSpot: selectedSpot,
        durationDays,
        pickupSlot,
        note,
      });
    }, 450);
  };

  return (
    <div className="flex flex-col w-full pb-12">
      {/* Top Auxiliary Action Utility Bar */}
      <div className="px-4 md:px-0 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-on-surface-variant text-[13px] font-semibold">
          <span className="material-symbols-outlined text-[18px] text-secondary">
            verified_user
          </span>
          <span>UC Berkeley Campus Network</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Share listing"
            onClick={handleShare}
            className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">share</span>
          </button>
          <button
            type="button"
            aria-label="Bookmark listing"
            onClick={() => onToggleSave(listing.id)}
            className={`w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center transition-colors active:scale-95 cursor-pointer ${
              isSaved ? 'text-secondary' : 'text-on-surface'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                isSaved ? 'material-symbols-filled' : ''
              }`}
            >
              {isSaved ? 'bookmark' : 'bookmark_border'}
            </span>
          </button>
        </div>
      </div>

      {/* Responsive Split on Desktop, Vertical Stack on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 px-4 md:px-0">
        {/* Left Column: Media + Title + Tags + Description */}
        <div className="lg:col-span-7 space-y-4">
          {/* Hero Item Media Showcase */}
          <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-surface-container shadow-sm">
            <ResilientImage
              src={displayPhotos[activePhotoIndex]}
              alt={listing.title}
              className="w-full h-full object-cover"
            />
            {/* Condition Overlay Badge */}
            <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-container/90 backdrop-blur-md text-on-primary text-[11px] font-bold shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                Condition: {listing.condition}
                {listing.conditionNote ? ` • ${listing.conditionNote}` : ''}
              </span>
            </div>

            <div className="absolute bottom-3 right-3 px-2.5 py-0.5 rounded-full bg-primary-container/80 backdrop-blur-md text-on-primary text-[11px] font-bold tabular-nums">
              {activePhotoIndex + 1} / {displayPhotos.length}
            </div>

            <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
              {displayPhotos.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Photo ${idx + 1}`}
                  onClick={() => setActivePhotoIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activePhotoIndex
                      ? 'w-5 bg-on-secondary'
                      : 'w-1.5 bg-on-secondary/50'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Title, Category & Micro Tags */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {listing.tags.map((tag, idx) => (
                <span
                  key={tag}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    idx === listing.tags.length - 1
                      ? 'bg-secondary-fixed text-on-secondary-fixed-variant'
                      : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {tag}
                </span>
              ))}
            </div>

            <h2 className="text-[24px] md:text-[28px] font-bold text-on-surface tracking-tight leading-snug">
              {listing.title}
            </h2>

            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full w-fit">
                <span className="material-symbols-outlined text-[16px] material-symbols-filled">
                  check_circle
                </span>
                <span className="text-[11px] font-bold">
                  {listing.availabilityStatus === 'soon'
                    ? listing.availabilityLabel
                    : 'Available Immediately'}
                </span>
              </div>
              <div className="flex items-center gap-1 text-on-surface-variant text-[13px] font-semibold">
                <span className="material-symbols-outlined text-[16px] text-secondary">
                  schedule
                </span>
                <span>{listing.durationLabel}</span>
              </div>
            </div>
          </div>

          {/* Description Section */}
          <div className="p-4 rounded-xl bg-surface-container-lowest shadow-sm space-y-2">
            <h3 className="text-[17px] font-semibold text-on-surface">
              About This Item
            </h3>
            <p className="text-[14px] text-on-surface-variant leading-relaxed">
              {listing.description}
            </p>
            {listing.specs.length > 0 && (
              <div className="pt-2 flex flex-wrap gap-2 text-on-surface text-[12px] font-medium">
                {listing.specs.map((spec) => (
                  <div
                    key={spec.label}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container"
                  >
                    <span className="material-symbols-outlined text-[16px] text-secondary">
                      {spec.icon}
                    </span>
                    <span>{spec.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Campus Exchange Rules Checklist */}
          <div className="p-4 rounded-xl bg-surface-container-lowest shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-on-surface">
                Borrower Handover Rules
              </h3>
              <span className="material-symbols-outlined text-secondary text-[20px]">
                assignment_turned_in
              </span>
            </div>
            <ul className="space-y-2 text-[13px] text-on-surface-variant">
              {listing.rules.map((rule) => (
                <li key={rule} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] text-emerald-600 flex-shrink-0">
                    check_circle
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right Column: Lending Model + Handover Point + Lender Profile */}
        <div className="lg:col-span-5 space-y-4">
          {/* Zero Cost & Honor Code Guarantee Bento Card */}
          <div className="p-4 rounded-xl bg-surface-container-low shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                  Lending Model
                </div>
                <div className="text-[20px] font-bold text-on-surface mt-0.5 tabular-nums">
                  $0.00 / day
                </div>
              </div>
              <span className="px-2.5 py-1 rounded bg-secondary/10 text-secondary text-[11px] font-bold">
                100% Free Campus Lend
              </span>
            </div>

            <div className="p-3 rounded-lg bg-surface-container-lowest space-y-1">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-on-surface-variant">
                  Refundable Security Deposit:
                </span>
                <span
                  className={`font-bold tabular-nums ${
                    listing.depositAmount === 0
                      ? 'text-emerald-700'
                      : 'text-on-surface'
                  }`}
                >
                  {listing.depositAmount === 0
                    ? '$0.00 Waived'
                    : `$${listing.depositAmount.toFixed(2)} Escrow`}
                </span>
              </div>
              <p className="text-[12px] text-on-surface-variant">
                {listing.depositAmount === 0
                  ? 'Deposit waived automatically for verified Cal peers with Trust Score > 90%.'
                  : 'Held securely in peer escrow and refunded instantly upon return QR scan.'}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-0.5 text-on-surface text-[12px] font-semibold">
              <span className="material-symbols-outlined text-[18px] text-secondary material-symbols-filled">
                handshake
              </span>
              <span>
                BorrowBox Honor Code: Return in agreed condition on time.
              </span>
            </div>
          </div>

          {/* Handover Location Quick Glance Card */}
          <div className="p-4 rounded-xl bg-surface-container-lowest shadow-sm flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary-fixed flex items-center justify-center flex-shrink-0 text-on-secondary-fixed">
              <span className="material-symbols-outlined text-[20px]">
                location_on
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-on-surface-variant uppercase">
                Pickup &amp; Handover Point
              </div>
              <div className="text-[17px] font-semibold text-on-surface truncate">
                {listing.pickupSpot}
              </div>
              {listing.altPickupSpot && (
                <div className="text-[12px] text-on-surface-variant mt-0.5">
                  Alt: {listing.altPickupSpot}
                </div>
              )}
            </div>
          </div>

          {/* Verified Lender Profile Card */}
          <div className="p-4 rounded-xl bg-surface-container-lowest shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                Item Owner
              </span>
              <span className="flex items-center gap-1 text-[11px] font-bold text-secondary">
                <span className="material-symbols-outlined text-[14px]">
                  bolt
                </span>
                {listing.lender.responseTime}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative flex-shrink-0">
                <div className="w-12 h-12 rounded-full overflow-hidden bg-secondary-fixed text-on-secondary-fixed font-bold flex items-center justify-center">
                  <ResilientImage
                    src={listing.lender.avatar}
                    alt={listing.lender.name}
                    className="w-full h-full object-cover"
                    fallbackText={listing.lender.initials}
                    fallbackClassName="bg-secondary-fixed text-on-secondary-fixed w-full h-full"
                  />
                </div>
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 text-on-primary flex items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-[13px]">
                    check
                  </span>
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-[17px] font-semibold text-on-surface truncate">
                    {listing.lender.name}
                  </h3>
                  <span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface text-[11px] font-bold">
                    Verified
                  </span>
                </div>
                <p className="text-[12px] text-on-surface-variant truncate">
                  {listing.lender.yearMajor}
                </p>
              </div>
            </div>

            {/* Trust Badges & Scoreboard Strip */}
            <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
              <div className="p-2 rounded-lg bg-surface-container-low">
                <div className="text-[15px] font-bold text-on-surface tabular-nums">
                  ★ {listing.lender.rating.toFixed(2)}
                </div>
                <div className="text-[11px] text-on-surface-variant">
                  Lender Rating
                </div>
              </div>
              <div className="p-2 rounded-lg bg-surface-container-low">
                <div className="text-[15px] font-bold text-on-surface tabular-nums">
                  {listing.lender.lendsCount}
                </div>
                <div className="text-[11px] text-on-surface-variant">
                  Items Lent
                </div>
              </div>
              <div className="p-2 rounded-lg bg-surface-container-low">
                <div className="text-[15px] font-bold text-emerald-700 tabular-nums">
                  {listing.lender.onTimeRate}%
                </div>
                <div className="text-[11px] text-on-surface-variant">
                  On-Time Return
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Inline CTA Card */}
          <div className="hidden lg:flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenChat(listing)}
              className="h-12 px-4 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface flex items-center justify-center gap-2 font-semibold text-[14px] transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                chat_bubble_outline
              </span>
              <span>Message {listing.lender.shortName}</span>
            </button>
            <button
              type="button"
              onClick={() => setRequestModalOpen(true)}
              className="h-12 flex-1 rounded-xl bg-primary-container hover:bg-on-background text-on-primary flex items-center justify-center gap-2 font-semibold text-[16px] shadow-md transition-all active:scale-[0.98] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                calendar_month
              </span>
              <span>Request to Borrow</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Floating CTA Action Bar (Mobile & Tablet) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-md px-4 py-2.5 pb-safe shadow-[0_-4px_16px_rgba(11,28,48,0.06)]">
        <div className="max-w-lg mx-auto flex items-center gap-2">
          <button
            type="button"
            aria-label="Ask Lender a Question"
            onClick={() => onOpenChat(listing)}
            className="h-12 w-12 rounded-xl bg-surface-container text-on-surface flex items-center justify-center flex-shrink-0 hover:bg-surface-container-high transition-transform active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]">
              chat_bubble_outline
            </span>
          </button>
          <button
            type="button"
            onClick={() => setRequestModalOpen(true)}
            className="h-12 flex-1 rounded-xl bg-primary-container text-on-primary flex items-center justify-center gap-2 text-[16px] font-semibold shadow-md hover:bg-on-background transition-transform active:scale-[0.98] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">
              calendar_month
            </span>
            <span>Request to Borrow</span>
          </button>
        </div>
      </div>

      {/* Interactive Request Confirmation Drawer Modal */}
      {requestModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-end md:items-center justify-center"
          onClick={() => setRequestModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-surface-container-lowest rounded-t-2xl md:rounded-2xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Handle & Header */}
            <div className="flex flex-col items-center gap-2">
              <div className="w-12 h-1.5 rounded-full bg-outline-variant md:hidden" />
              <div className="w-full flex items-center justify-between pt-1">
                <div className="min-w-0 pr-2">
                  <h3 className="text-[20px] font-bold text-on-surface">
                    Confirm Borrow Request
                  </h3>
                  <p className="text-[12px] text-on-surface-variant truncate">
                    {listing.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRequestModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface hover:bg-surface-container-high cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              </div>
            </div>

            {/* Dates Picker Preview */}
            <div className="p-3 rounded-xl bg-surface-container-low space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-on-surface-variant uppercase">
                  Reservation Window
                </span>
                <div className="flex items-center gap-1">
                  {[3, 7, 14]
                    .filter((d) => d <= listing.maxDurationDays)
                    .map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setDurationDays(days)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                          durationDays === days
                            ? 'bg-secondary text-on-secondary'
                            : 'bg-surface-container-lowest text-on-surface-variant'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                </div>
              </div>
              <div className="flex items-center justify-between text-on-surface">
                <div className="flex flex-col">
                  <span className="text-[11px] text-on-surface-variant">
                    Pickup
                  </span>
                  <select
                    value={pickupSlot}
                    onChange={(e) => setPickupSlot(e.target.value)}
                    className="text-[15px] font-semibold bg-transparent focus:outline-none text-on-surface cursor-pointer"
                  >
                    <option>Today, 4:30 PM</option>
                    <option>Tomorrow, 10:00 AM</option>
                    <option>Tomorrow, 2:00 PM</option>
                  </select>
                </div>
                <span className="material-symbols-outlined text-secondary">
                  arrow_forward
                </span>
                <div className="flex flex-col text-right">
                  <span className="text-[11px] text-on-surface-variant">
                    Return
                  </span>
                  <span className="text-[15px] font-semibold tabular-nums">
                    In {durationDays} Days
                  </span>
                </div>
              </div>
            </div>

            {/* Handover Spot Selection */}
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-on-surface">
                Select Meeting Point
              </label>
              <div className="space-y-2">
                <label
                  onClick={() => setSelectedSpot(listing.pickupSpot)}
                  className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                    selectedSpot === listing.pickupSpot
                      ? 'bg-surface-container'
                      : 'bg-surface-container-low'
                  }`}
                >
                  <input
                    type="radio"
                    name="pickup_location"
                    checked={selectedSpot === listing.pickupSpot}
                    onChange={() => setSelectedSpot(listing.pickupSpot)}
                    className="w-4 h-4 text-secondary accent-secondary"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-on-surface">
                      {listing.pickupSpot} (Default)
                    </div>
                    <div className="text-[12px] text-on-surface-variant">
                      Designated Campus Safe Zone handover
                    </div>
                  </div>
                </label>

                {listing.altPickupSpot && (
                  <label
                    onClick={() => setSelectedSpot(listing.altPickupSpot!)}
                    className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedSpot === listing.altPickupSpot
                        ? 'bg-surface-container'
                        : 'bg-surface-container-low'
                    }`}
                  >
                    <input
                      type="radio"
                      name="pickup_location"
                      checked={selectedSpot === listing.altPickupSpot}
                      onChange={() => setSelectedSpot(listing.altPickupSpot!)}
                      className="w-4 h-4 text-secondary accent-secondary"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-on-surface">
                        {listing.altPickupSpot}
                      </div>
                      <div className="text-[12px] text-on-surface-variant">
                        Alternative campus checkpoint
                      </div>
                    </div>
                  </label>
                )}
              </div>
            </div>

            {/* Student Message Note */}
            <div className="space-y-1.5">
              <label
                htmlFor="borrow-note"
                className="text-[13px] font-semibold text-on-surface"
              >
                Short Note to {listing.lender.shortName}
              </label>
              <textarea
                id="borrow-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={`Hey ${listing.lender.shortName}! Studying for midterms this week. Thanks a lot!`}
                className="w-full p-2.5 rounded-lg bg-surface-container-low text-on-surface text-[13px] outline-none focus:ring-2 focus:ring-secondary resize-none"
              />
            </div>

            {/* Action Confirmation */}
            <div className="pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={handleSendRequest}
                className="w-full h-12 rounded-xl bg-secondary hover:bg-secondary-container text-on-secondary text-[16px] font-semibold flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition-all cursor-pointer disabled:opacity-70"
              >
                <span
                  className={`material-symbols-outlined text-[20px] ${
                    submitting ? 'animate-spin' : ''
                  }`}
                >
                  {submitting ? 'progress_activity' : 'send'}
                </span>
                <span>
                  {submitting ? 'Sending...' : 'Send Borrow Request'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
