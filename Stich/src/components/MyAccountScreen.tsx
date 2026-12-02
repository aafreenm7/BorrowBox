import React, { useState } from 'react';
import {
  BorrowActivity,
  LendActivity,
  ListingItem,
  PeerReview,
} from '../types';
import { MAYA_AVATAR_URL } from '../data/seedData';
import { ResilientImage } from './ResilientImage';

interface MyAccountScreenProps {
  borrows: BorrowActivity[];
  lends: LendActivity[];
  myListings: ListingItem[];
  reviews: PeerReview[];
  smsReminders: boolean;
  onToggleSmsReminders: () => void;
  onRequestExtension: (borrowId: string) => void;
  onCompleteReturn: (borrowId: string) => void;
  onToggleListingPause: (listingId: string) => void;
  onOpenListing: (listing: ListingItem) => void;
  onOpenChatForPeer: (peerName: string, subtitle: string, itemContext: string) => void;
  onShowToast: (msg: string) => void;
}

type ActivityTab = 'active' | 'listings' | 'reviews';

type SettingsModalType =
  | 'calid'
  | 'zones'
  | 'honor'
  | 'alerts'
  | 'mediation'
  | null;

export const MyAccountScreen: React.FC<MyAccountScreenProps> = ({
  borrows,
  lends,
  myListings,
  reviews,
  smsReminders,
  onToggleSmsReminders,
  onRequestExtension,
  onCompleteReturn,
  onToggleListingPause,
  onOpenListing,
  onOpenChatForPeer,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<ActivityTab>('active');
  const [passcodeModalLend, setPasscodeModalLend] = useState<LendActivity | null>(
    null
  );
  const [returnModalBorrow, setReturnModalBorrow] =
    useState<BorrowActivity | null>(null);
  const [settingsModal, setSettingsModal] = useState<SettingsModalType>(null);

  const activeCount = borrows.length + lends.length;

  return (
    <div className="flex flex-col w-full space-y-5 px-4 md:px-0 py-3 md:py-6 pb-10">
      {/* Top Grid: Profile & Trust Card + Quick Stats on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Profile & Credibility Card */}
        <section className="lg:col-span-7 w-full bg-surface-container-lowest rounded-xl p-4 md:p-5 shadow-sm space-y-4">
          <div className="flex items-start gap-4">
            <div className="relative flex-shrink-0">
              <div className="w-20 h-20 rounded-full overflow-hidden shadow-sm">
                <ResilientImage
                  src={MAYA_AVATAR_URL}
                  alt="Maya Lin profile photo"
                  className="w-full h-full object-cover"
                  fallbackText="ML"
                />
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-surface-container-lowest flex items-center justify-center shadow-xs">
                <div className="w-5 h-5 rounded-full bg-[#10B981] flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-[14px] font-bold">
                    verified
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-[20px] font-bold text-on-surface truncate">
                  Maya Lin
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] text-[11px] font-bold">
                  <span className="material-symbols-outlined text-[13px] text-[#065F46] material-symbols-filled">
                    check_circle
                  </span>
                  Cal Student
                </span>
              </div>
              <p className="text-[13px] font-semibold text-secondary truncate mt-0.5">
                UC Berkeley • EECS
              </p>
              <p className="text-[12px] text-on-surface-variant mt-1">
                Class of 2026 • @berkeley.edu
              </p>
            </div>
          </div>

          {/* Trust & Credibility Banner */}
          <div className="w-full bg-surface-container-low rounded-lg p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-secondary text-on-secondary flex items-center justify-center flex-shrink-0 shadow-sm">
                <span className="material-symbols-outlined text-[20px] material-symbols-filled">
                  workspace_premium
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[13px] font-semibold text-on-surface">
                    98% Campus Trust
                  </span>
                  <div className="flex text-amber-500">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span
                        key={i}
                        className="material-symbols-outlined text-[14px] material-symbols-filled"
                      >
                        star
                      </span>
                    ))}
                  </div>
                </div>
                <p className="text-[12px] text-on-surface-variant truncate">
                  Level 3 Peer Lender • 42 handovers
                </p>
              </div>
            </div>
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant flex-shrink-0">
              shield
            </span>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="bg-surface rounded-lg p-3 text-center flex flex-col items-center">
              <span className="text-[24px] font-bold text-secondary tabular-nums leading-none">
                {borrows.length}
              </span>
              <span className="text-[11px] font-bold text-on-surface-variant mt-1">
                Borrowing
              </span>
            </div>
            <div className="bg-surface rounded-lg p-3 text-center flex flex-col items-center">
              <span className="text-[24px] font-bold text-on-surface tabular-nums leading-none">
                {lends.length}
              </span>
              <span className="text-[11px] font-bold text-on-surface-variant mt-1">
                Lending Out
              </span>
            </div>
            <div className="bg-surface rounded-lg p-3 text-center flex flex-col items-center">
              <span className="text-[24px] font-bold text-[#10B981] tabular-nums leading-none">
                $145
              </span>
              <span className="text-[11px] font-bold text-on-surface-variant mt-1">
                Est. Saved
              </span>
            </div>
          </div>
        </section>

        {/* Campus Safe Zone & Account Navigation (Right col on desktop, below on mobile) */}
        <section className="lg:col-span-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h2 className="text-[16px] text-on-surface font-semibold px-1">
              Trust, Safety &amp; Settings
            </h2>
            <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden divide-y divide-surface-container-low">
              <button
                type="button"
                onClick={() => setSettingsModal('calid')}
                className="w-full flex items-center justify-between p-3.5 hover:bg-surface-container-low transition-colors group text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#ECFDF5] text-[#065F46] flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-[20px] material-symbols-filled">
                      badge
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] text-on-surface font-semibold group-hover:text-secondary transition-colors">
                      Campus ID Verification
                    </p>
                    <p className="text-[12px] text-[#065F46] flex items-center gap-1">
                      <span className="material-symbols-outlined text-[12px]">
                        check_circle
                      </span>
                      Verified via CalNet ID
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-on-surface-variant flex-shrink-0">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsModal('zones')}
                className="w-full flex items-center justify-between p-3.5 hover:bg-surface-container-low transition-colors group text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-surface-container text-secondary flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-[20px]">
                      pin_drop
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] text-on-surface font-semibold group-hover:text-secondary transition-colors">
                      Safe Handover Zones
                    </p>
                    <p className="text-[12px] text-on-surface-variant truncate">
                      Library desks, Student Union, MLK Hub
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-on-surface-variant flex-shrink-0">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsModal('honor')}
                className="w-full flex items-center justify-between p-3.5 hover:bg-surface-container-low transition-colors group text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-surface-container text-on-surface flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-[20px]">
                      handshake
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] text-on-surface font-semibold group-hover:text-secondary transition-colors">
                      Campus Honor Code
                    </p>
                    <p className="text-[12px] text-on-surface-variant">
                      Lender protection &amp; deposit guarantee
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-on-surface-variant flex-shrink-0">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsModal('alerts')}
                className="w-full flex items-center justify-between p-3.5 hover:bg-surface-container-low transition-colors group text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-surface-container text-on-surface flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-[20px]">
                      notifications_active
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] text-on-surface font-semibold group-hover:text-secondary transition-colors">
                      Alerts &amp; Reminders
                    </p>
                    <p className="text-[12px] text-on-surface-variant">
                      {smsReminders
                        ? 'SMS reminders 24h prior to return (On)'
                        : 'SMS reminders paused'}
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-on-surface-variant flex-shrink-0">
                  chevron_right
                </span>
              </button>
            </div>
          </div>

          {/* Help & Honor Banner */}
          <div className="w-full p-3.5 rounded-xl bg-surface-container-low flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[20px]">
                support_agent
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] text-on-surface font-semibold">
                Need Peer Mediation?
              </p>
              <p className="text-[12px] text-on-surface-variant truncate">
                Berkeley Student Union 24/7 support line
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettingsModal('mediation')}
              className="text-secondary text-[13px] font-bold px-2 py-1 hover:underline flex-shrink-0 cursor-pointer"
            >
              Get Help
            </button>
          </div>
        </section>
      </div>

      {/* Segmented Activity Tabs */}
      <div className="w-full max-w-2xl bg-surface-container-high rounded-full p-1 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          className={`flex-1 py-2 rounded-full text-[13px] font-semibold transition-all text-center cursor-pointer ${
            activeTab === 'active'
              ? 'text-on-secondary bg-secondary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Active ({activeCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('listings')}
          className={`flex-1 py-2 rounded-full text-[13px] font-semibold transition-all text-center cursor-pointer ${
            activeTab === 'listings'
              ? 'text-on-secondary bg-secondary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          My Box ({myListings.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className={`flex-1 py-2 rounded-full text-[13px] font-semibold transition-all text-center cursor-pointer ${
            activeTab === 'reviews'
              ? 'text-on-secondary bg-secondary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Past Reviews
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'active' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Currently Borrowing Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-secondary">
                  file_download
                </span>
                <h2 className="text-[16px] text-on-surface font-semibold">
                  Currently Borrowing
                </h2>
              </div>
              <span className="text-[11px] text-secondary bg-surface-container-high px-2.5 py-0.5 rounded-full font-bold tabular-nums">
                {borrows.length} {borrows.length === 1 ? 'ITEM' : 'ITEMS'}
              </span>
            </div>

            {borrows.length === 0 ? (
              <div className="bg-surface-container-lowest rounded-xl p-6 text-center shadow-sm text-[13px] text-on-surface-variant">
                You have no active borrowed items right now.
              </div>
            ) : (
              borrows.map((borrow) => (
                <div
                  key={borrow.id}
                  className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-4"
                >
                  <div className="flex gap-3.5">
                    <div className="w-24 h-24 rounded-lg overflow-hidden bg-surface-container-low flex-shrink-0 shadow-xs">
                      <ResilientImage
                        src={borrow.image}
                        alt={borrow.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <h3 className="text-[14px] text-on-surface font-semibold truncate leading-snug">
                        {borrow.title}
                      </h3>
                      <p className="text-[12px] text-on-surface-variant flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">
                          person
                        </span>
                        {borrow.lenderName} • {borrow.lenderLocation}
                      </p>
                      <div className="inline-flex items-center gap-1 bg-[#FEF3C7] text-[#92400E] px-2 py-0.5 rounded-md text-[11px] font-bold">
                        <span className="material-symbols-outlined text-[13px] material-symbols-filled">
                          schedule
                        </span>
                        <span>{borrow.dueLabel}</span>
                      </div>
                      <p className="text-[12px] text-on-surface-variant flex items-center gap-1 pt-0.5 truncate">
                        <span className="material-symbols-outlined text-[14px] text-secondary">
                          location_on
                        </span>
                        {borrow.pickupHub}
                      </p>
                    </div>
                  </div>

                  {/* Micro Handover Status Tracker */}
                  <div className="bg-surface-container-low rounded-lg p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-on-surface-variant text-[11px] font-bold">
                      <span className="text-[#065F46] flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px]">
                          check
                        </span>{' '}
                        Picked Up
                      </span>
                      <span className="text-secondary flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />{' '}
                        In Use
                      </span>
                      <span>Return Handover</span>
                    </div>
                    <div className="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden flex">
                      <div className="h-full bg-[#10B981] w-1/3" />
                      <div className="h-full bg-secondary w-1/3" />
                      <div className="h-full bg-surface-container-high w-1/3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onRequestExtension(borrow.id)}
                      className="w-full py-2.5 px-3 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-[13px] font-semibold text-center transition-colors cursor-pointer"
                    >
                      Request Extension
                    </button>
                    <button
                      type="button"
                      onClick={() => setReturnModalBorrow(borrow)}
                      className="w-full py-2.5 px-3 rounded-lg bg-primary-container text-on-primary text-[13px] font-semibold text-center shadow-xs hover:bg-[#1E293B] transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      Initiate Return
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Currently Lending Out Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-[#10B981]">
                  file_upload
                </span>
                <h2 className="text-[16px] text-on-surface font-semibold">
                  Currently Lending Out
                </h2>
              </div>
              <span className="text-[11px] text-[#065F46] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full font-bold tabular-nums">
                {lends.length} ACTIVE
              </span>
            </div>

            {lends.map((lend) => (
              <div
                key={lend.id}
                className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-3"
              >
                <div className="flex gap-3.5">
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-surface-container-low flex-shrink-0 shadow-xs">
                    <ResilientImage
                      src={lend.image}
                      alt={lend.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-1">
                      <h3 className="text-[14px] text-on-surface font-semibold truncate leading-snug">
                        {lend.title}
                      </h3>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                          lend.status === 'Active'
                            ? 'bg-[#ECFDF5] text-[#065F46]'
                            : 'bg-[#EFF6FF] text-secondary'
                        }`}
                      >
                        {lend.status}
                      </span>
                    </div>
                    <p className="text-[12px] text-on-surface-variant flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">
                        school
                      </span>
                      Borrower: {lend.borrowerName} ({lend.borrowerLocation})
                    </p>
                    <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                      {lend.status === 'Active' ? (
                        <>
                          <span className="text-[11px] font-semibold text-on-surface-variant flex items-center gap-0.5">
                            <span className="material-symbols-outlined text-[14px] text-secondary">
                              calendar_today
                            </span>
                            {lend.dueOrPickupLabel}
                          </span>
                          {lend.escrowLabel && (
                            <span className="text-[11px] font-bold text-[#065F46] bg-[#ECFDF5] px-1.5 py-0.5 rounded">
                              {lend.escrowLabel}
                            </span>
                          )}
                        </>
                      ) : (
                        <div className="inline-flex items-center gap-1 bg-[#EFF6FF] text-secondary px-2 py-0.5 rounded-md text-[11px] font-bold">
                          <span className="material-symbols-outlined text-[13px]">
                            alarm
                          </span>
                          <span>{lend.dueOrPickupLabel}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {lend.passcode ? (
                  <div className="flex items-center justify-between bg-surface rounded-lg p-2.5 px-3">
                    <div className="flex items-center gap-1.5 text-on-surface">
                      <span className="material-symbols-outlined text-[16px] text-[#10B981]">
                        qr_code_2
                      </span>
                      <span className="text-[13px] font-semibold">
                        Ready for QR Check-out
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPasscodeModalLend(lend)}
                      className="px-3 py-1.5 bg-secondary hover:bg-secondary-container text-on-secondary text-[11px] font-bold rounded-md shadow-xs active:scale-95 transition-transform cursor-pointer"
                    >
                      Show Passcode
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between bg-surface rounded-lg p-2.5 px-3">
                    <span className="text-[12px] text-on-surface-variant">
                      Handover: {lend.handoverPoint}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenChatForPeer(
                          lend.borrowerName,
                          lend.borrowerLocation,
                          lend.title
                        )
                      }
                      className="text-secondary text-[13px] font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        chat_bubble_outline
                      </span>
                      Message {lend.borrowerName.split(' ')[0]}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>
        </div>
      )}

      {activeTab === 'listings' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[16px] font-semibold text-on-surface">
              Your Shared Box Inventory ({myListings.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myListings.map((item) => {
              const paused = item.availabilityStatus === 'paused';
              return (
                <div
                  key={item.id}
                  className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div
                    onClick={() => onOpenListing(item)}
                    className="flex gap-3 cursor-pointer"
                  >
                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-surface-container-low shrink-0">
                      <ResilientImage
                        src={item.image}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[14px] font-semibold text-on-surface line-clamp-1">
                          {item.title}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            paused
                              ? 'bg-surface-container text-on-surface-variant'
                              : 'bg-[#ECFDF5] text-[#065F46]'
                          }`}
                        >
                          {paused ? 'Paused' : 'Live'}
                        </span>
                      </div>
                      <p className="text-[12px] text-on-surface-variant">
                        {item.categoryLabel} • {item.pickupSpot}
                      </p>
                      <p className="text-[12px] font-semibold text-secondary">
                        {item.depositAmount === 0
                          ? 'Free Borrow'
                          : `$${item.depositAmount} Escrow`}{' '}
                        · {item.durationLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-surface-container-low">
                    <button
                      type="button"
                      onClick={() => onOpenListing(item)}
                      className="flex-1 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-[12px] font-semibold text-on-surface cursor-pointer"
                    >
                      View Listing
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleListingPause(item.id)}
                      className="flex-1 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-[12px] font-semibold text-secondary cursor-pointer"
                    >
                      {paused ? 'Resume Listing' : 'Pause Availability'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === 'reviews' && (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold text-xs flex items-center justify-center shrink-0">
                    {rev.peerInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-on-surface truncate">
                      {rev.peerName}
                    </div>
                    <div className="text-[11px] text-on-surface-variant truncate">
                      {rev.peerMajor} · {rev.dateLabel}
                    </div>
                  </div>
                </div>
                <div className="flex text-amber-500 shrink-0">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <span
                      key={idx}
                      className="material-symbols-outlined text-[14px] material-symbols-filled"
                    >
                      star
                    </span>
                  ))}
                </div>
              </div>
              <div className="text-[11px] font-bold text-secondary bg-surface-container-low px-2.5 py-1 rounded-md w-fit">
                {rev.role}: {rev.itemTitle}
              </div>
              <p className="text-[13px] text-on-surface-variant leading-relaxed">
                “{rev.comment}”
              </p>
            </div>
          ))}
        </section>
      )}

      {/* QR Handover Passcode Modal */}
      {passcodeModalLend && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPasscodeModalLend(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-surface-container-lowest rounded-2xl p-6 shadow-2xl text-center space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold uppercase tracking-wider text-secondary">
                QR Check-out Passcode
              </span>
              <button
                type="button"
                onClick={() => setPasscodeModalLend(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>
            <div className="w-36 h-36 mx-auto rounded-2xl bg-surface-container-low flex flex-col items-center justify-center border border-outline-variant/40">
              <span className="material-symbols-outlined text-[88px] text-primary-container">
                qr_code_2
              </span>
            </div>
            <div>
              <p className="text-[13px] text-on-surface-variant">
                Meet {passcodeModalLend.borrowerName} at{' '}
                <strong className="text-on-surface">
                  {passcodeModalLend.handoverPoint}
                </strong>
              </p>
              <div className="mt-2 inline-block px-4 py-2 rounded-xl bg-surface-container text-[24px] font-bold tracking-[0.2em] text-secondary tabular-nums">
                {passcodeModalLend.passcode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onShowToast(
                  `Passcode ${passcodeModalLend.passcode} verified! Handover marked active.`
                );
                setPasscodeModalLend(null);
              }}
              className="w-full py-3 rounded-xl bg-secondary text-on-secondary text-[14px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Return Handover Modal */}
      {returnModalBorrow && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReturnModalBorrow(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-surface-container-lowest rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold text-on-surface">
                Initiate Return Handover
              </h3>
              <button
                type="button"
                onClick={() => setReturnModalBorrow(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              Returning{' '}
              <strong className="text-on-surface">
                {returnModalBorrow.title}
              </strong>{' '}
              to {returnModalBorrow.lenderName} at{' '}
              <strong className="text-on-surface">
                {returnModalBorrow.pickupHub}
              </strong>
              .
            </p>
            <div className="p-3 rounded-xl bg-[#ECFDF5] text-[#065F46] text-[12px] flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">
                verified
              </span>
              <span>
                Your +2% on-time return bonus applies immediately upon confirm.
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReturnModalBorrow(null)}
                className="flex-1 py-2.5 rounded-xl bg-surface-container text-on-surface text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onCompleteReturn(returnModalBorrow.id);
                  setReturnModalBorrow(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-secondary text-on-secondary text-[13px] font-semibold cursor-pointer"
              >
                Confirm Return
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Trust, Safety & Settings Modal */}
      {settingsModal && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSettingsModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface-container-lowest rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold text-on-surface">
                {settingsModal === 'calid' && 'Campus ID Verification'}
                {settingsModal === 'zones' && 'Safe Handover Zones'}
                {settingsModal === 'honor' && 'Cal Campus Honor Code'}
                {settingsModal === 'alerts' && 'Alerts & Return Reminders'}
                {settingsModal === 'mediation' && 'Berkeley Peer Mediation'}
              </h3>
              <button
                type="button"
                onClick={() => setSettingsModal(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            {settingsModal === 'calid' && (
              <div className="space-y-3 text-[13px] text-on-surface-variant">
                <div className="p-3.5 rounded-xl bg-[#ECFDF5] text-[#065F46] flex items-center gap-2.5 font-semibold">
                  <span className="material-symbols-outlined text-[22px] material-symbols-filled">
                    verified
                  </span>
                  <span>CalNet ID Verified · maya.lin@berkeley.edu</span>
                </div>
                <p>
                  Your verified UC Berkeley student status unlocks zero-deposit
                  borrowing on trusted listings and direct access to campus lab
                  gear.
                </p>
              </div>
            )}

            {settingsModal === 'zones' && (
              <ul className="space-y-2 text-[13px] text-on-surface">
                <li className="p-2.5 rounded-lg bg-surface-container-low">
                  <strong>Moffitt Library 3rd Fl</strong> — Turnstile Study Desk
                </li>
                <li className="p-2.5 rounded-lg bg-surface-container-low">
                  <strong>Soda Hall Atrium</strong> — 3rd Floor Alcove
                </li>
                <li className="p-2.5 rounded-lg bg-surface-container-low">
                  <strong>MLK Student Union</strong> — ASUC Info Desk
                </li>
                <li className="p-2.5 rounded-lg bg-surface-container-low">
                  <strong>Evans Hall Lobby</strong> — South Elevator Bank
                </li>
              </ul>
            )}

            {settingsModal === 'honor' && (
              <div className="space-y-2.5 text-[13px] text-on-surface-variant leading-relaxed">
                <p>
                  1. Inspect item condition together at pickup using the
                  in-app checklist.
                </p>
                <p>
                  2. Return gear charged, clean, and on time—or request a
                  24-hour renewal before deadline.
                </p>
                <p>
                  3. Escrow deposits are held neutrally and released immediately
                  when the return QR is scanned.
                </p>
              </div>
            )}

            {settingsModal === 'alerts' && (
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-low">
                <div>
                  <p className="text-[14px] font-semibold text-on-surface">
                    24h Return SMS Reminders
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    Text alert 24 hours before borrow deadline
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleSmsReminders}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold cursor-pointer ${
                    smsReminders
                      ? 'bg-secondary text-on-secondary'
                      : 'bg-surface-container-highest text-on-surface'
                  }`}
                >
                  {smsReminders ? 'Enabled' : 'Paused'}
                </button>
              </div>
            )}

            {settingsModal === 'mediation' && (
              <div className="space-y-2.5 text-[13px] text-on-surface-variant leading-relaxed">
                <p>
                  ASUC Student Union Peer Mediation desk assists with late
                  returns, damaged equipment reviews, and escrow disputes.
                </p>
                <div className="p-3 rounded-xl bg-surface-container-low text-on-surface font-semibold">
                  Location: MLK Jr. Student Union, Room 204 · Open 24/7 during
                  Midterms &amp; Finals
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSettingsModal(null)}
              className="w-full py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
