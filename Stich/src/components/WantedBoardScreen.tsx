import React, { useMemo, useState } from 'react';
import { WantedRequest } from '../types';
import { MAYA_AVATAR_URL } from '../data/seedData';
import { ResilientImage } from './ResilientImage';

interface WantedBoardScreenProps {
  requests: WantedRequest[];
  postModalOpen: boolean;
  onOpenPostModal: (open: boolean) => void;
  onAddRequest: (req: WantedRequest) => void;
  onToggleBookmark: (id: string) => void;
  onOfferLend: (req: WantedRequest) => void;
  onMessageRequester: (req: WantedRequest) => void;
}

type FilterTab =
  | 'All'
  | 'Needed Today'
  | 'Math & CS'
  | 'Chemistry'
  | 'Engineering'
  | 'Architecture';

export const WantedBoardScreen: React.FC<WantedBoardScreenProps> = ({
  requests,
  postModalOpen,
  onOpenPostModal,
  onAddRequest,
  onToggleBookmark,
  onOfferLend,
  onMessageRequester,
}) => {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('All');
  const [urgentOnly, setUrgentOnly] = useState(false);

  // Post Request Form State
  const [newTitle, setNewTitle] = useState('');
  const [newCourse, setNewCourse] = useState('');
  const [newCategory, setNewCategory] = useState<WantedRequest['category']>('Math & CS');
  const [newUrgency, setNewUrgency] = useState('Tomorrow 10:00 AM');
  const [newDuration, setNewDuration] = useState('2 days');
  const [newDesc, setNewDesc] = useState('');
  const [newPickupHub, setNewPickupHub] = useState('Soda Hall Atrium');

  const chips: { id: FilterTab; label: string; count?: number; bolt?: boolean }[] = [
    { id: 'All', label: 'All Requests', count: 39 + requests.length },
    { id: 'Needed Today', label: 'Needed Today', bolt: true },
    { id: 'Math & CS', label: 'Math & CS' },
    { id: 'Chemistry', label: 'Chemistry' },
    { id: 'Engineering', label: 'Engineering' },
    { id: 'Architecture', label: 'Architecture' },
  ];

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((req) => {
      if (urgentOnly && !req.isUrgent) return false;
      if (activeFilter === 'Needed Today') {
        const urgentText = `${req.urgencyLabel} ${req.isUrgent ? 'urgent' : ''}`.toLowerCase();
        if (!req.isUrgent && !urgentText.includes('tonight') && !urgentText.includes('tomorrow')) {
          return false;
        }
      } else if (activeFilter !== 'All' && req.category !== activeFilter) {
        return false;
      }
      if (q) {
        const hay = `${req.title} ${req.courseCode} ${req.description} ${req.requesterName} ${req.requesterMeta}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, search, activeFilter, urgentOnly]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created: WantedRequest = {
      id: `req-${Date.now()}`,
      requesterName: 'Maya Lin',
      requesterAvatar: MAYA_AVATAR_URL,
      requesterInitials: 'ML',
      requesterMeta: `EECS '26 • ${newPickupHub}`,
      courseCode: newCourse.trim() || 'Campus',
      category: newCategory,
      title: newTitle.trim(),
      description:
        newDesc.trim() ||
        'Verified Cal student looking to borrow for upcoming coursework. Will return in original condition.',
      urgencyLabel: `Needed ${newUrgency}`,
      isUrgent: true,
      urgencyTag: 'New',
      durationNote: newDuration,
      perkNote: newPickupHub,
      perkIcon: 'location_on',
    };
    onAddRequest(created);
    setNewTitle('');
    setNewCourse('');
    setNewDesc('');
    onOpenPostModal(false);
  };

  return (
    <div className="flex flex-col w-full">
      {/* Screen Header & Actions */}
      <div className="px-4 md:px-0 pt-3 md:pt-6 pb-3 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h1 className="text-[26px] md:text-[28px] font-bold text-on-surface tracking-tight leading-tight">
              Campus Wanted Board
            </h1>
            <p className="text-[12px] md:text-[13px] text-on-surface-variant mt-0.5 leading-snug">
              Students looking for study gear, calculators &amp; lab supplies
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenPostModal(true)}
            className="flex-shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-primary-container hover:bg-inverse-surface text-on-secondary shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span className="text-[13px] font-semibold whitespace-nowrap">
              Post Request
            </span>
          </button>
        </div>

        {/* Live Search & Sort Bar */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="material-symbols-outlined text-[20px] text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by class, e.g. Math 53, Chem 3B..."
              className="w-full h-11 pl-9 pr-3 rounded-lg bg-surface-container-lowest text-on-surface text-[14px] placeholder:text-outline outline-none shadow-sm focus:ring-2 focus:ring-secondary transition-all"
            />
          </div>
          <button
            type="button"
            aria-label="Toggle urgent requests only"
            onClick={() => setUrgentOnly((v) => !v)}
            className={`w-11 h-11 rounded-lg flex items-center justify-center shadow-sm transition-colors flex-shrink-0 cursor-pointer ${
              urgentOnly
                ? 'bg-secondary text-on-secondary'
                : 'bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
            }`}
            title="Filter urgent requests"
          >
            <span className="material-symbols-outlined text-[20px]">tune</span>
          </button>
        </div>

        {/* Campus Filter Chips (Horizontally Scrollable) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar">
          {chips.map((chip) => {
            const active = activeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setActiveFilter(chip.id)}
                className={`flex-shrink-0 h-8 px-3.5 rounded-full text-[13px] font-semibold shadow-sm transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-surface-container-lowest text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span>{chip.label}</span>
                {chip.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-on-secondary/20 text-on-secondary'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {chip.count}
                  </span>
                )}
                {chip.bolt && (
                  <span className={active ? 'text-white' : 'text-secondary-container'}>
                    ⚡
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Feed Container */}
      <div className="px-4 md:px-0 grid grid-cols-1 md:grid-cols-2 gap-3.5 pb-4">
        {filteredRequests.length === 0 ? (
          <div className="md:col-span-2 rounded-xl bg-surface-container-lowest p-8 text-center shadow-sm space-y-2">
            <span className="material-symbols-outlined text-[32px] text-secondary">
              campaign
            </span>
            <p className="text-[15px] font-bold text-on-surface">
              No matching requests right now
            </p>
            <p className="text-[13px] text-on-surface-variant">
              Try clearing your filter or post a study request for your class.
            </p>
          </div>
        ) : (
          filteredRequests.map((req) => {
            const firstName = req.requesterName.split(' ')[0];
            return (
              <article
                key={req.id}
                className="relative flex flex-col justify-between bg-surface-container-lowest rounded-xl shadow-md p-4 transition-all hover:shadow-lg"
              >
                {req.isUrgent && (
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-secondary to-secondary-container rounded-t-xl" />
                )}

                <div>
                  {/* Requester & Verified Header */}
                  <div className="flex items-center justify-between gap-3 pt-0.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative flex-shrink-0">
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-secondary-fixed text-on-secondary-fixed font-bold text-xs flex items-center justify-center">
                          <ResilientImage
                            src={req.requesterAvatar}
                            alt={req.requesterName}
                            className="w-full h-full object-cover"
                            fallbackText={req.requesterInitials}
                            fallbackClassName="bg-secondary-fixed text-on-secondary-fixed w-full h-full"
                          />
                        </div>
                        <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-surface-container-lowest flex items-center justify-center">
                          <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                        </span>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[14px] font-semibold text-on-surface truncate">
                            {req.requesterName}
                          </span>
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-surface-container-high text-secondary text-[10px] font-bold tracking-tight shrink-0">
                            <span className="material-symbols-outlined text-[11px] material-symbols-filled">
                              verified
                            </span>
                            <span>Cal ID</span>
                          </span>
                        </div>
                        <span className="text-[12px] text-on-surface-variant truncate">
                          {req.requesterMeta}
                        </span>
                      </div>
                    </div>

                    {req.isUrgent ? (
                      <button
                        type="button"
                        aria-label="Bookmark request"
                        onClick={() => onToggleBookmark(req.id)}
                        className={`p-1 rounded-full hover:bg-surface-container-low transition-colors cursor-pointer ${
                          req.isBookmarked
                            ? 'text-secondary'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <span
                          className={`material-symbols-outlined text-[20px] ${
                            req.isBookmarked ? 'material-symbols-filled' : ''
                          }`}
                        >
                          {req.isBookmarked ? 'bookmark' : 'bookmark_border'}
                        </span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-on-surface text-[11px] font-semibold flex-shrink-0">
                        <span className="material-symbols-outlined text-[13px]">
                          schedule
                        </span>
                        <span>{req.urgencyLabel}</span>
                      </span>
                    )}
                  </div>

                  {/* Urgency Alert Bar */}
                  {req.isUrgent && (
                    <div className="mt-3 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-surface-container-high text-on-secondary-fixed">
                      <span className="material-symbols-outlined text-[16px] text-secondary">
                        timer
                      </span>
                      <span className="text-[13px] font-semibold">
                        {req.urgencyLabel}
                      </span>
                      {req.urgencyTag && (
                        <span className="ml-auto inline-flex items-center px-1.5 py-0.5 rounded bg-secondary text-on-secondary text-[10px] font-bold uppercase tracking-wider">
                          {req.urgencyTag}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Item Request Details */}
                  <div className="mt-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-[17px] text-on-surface font-semibold leading-tight">
                        {req.title}
                      </h2>
                      <span className="text-[11px] font-bold text-secondary bg-surface-container px-2 py-0.5 rounded shrink-0">
                        {req.courseCode}
                      </span>
                    </div>
                    <p className="text-[12px] md:text-[13px] text-on-surface-variant mt-1.5 leading-relaxed">
                      {req.description}
                    </p>
                  </div>

                  {/* Context Specs Row */}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-on-surface-variant bg-surface-container-low p-2.5 rounded-lg">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="material-symbols-outlined text-[16px] text-secondary shrink-0">
                        date_range
                      </span>
                      <span className="text-[12px] truncate">
                        {req.durationNote}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="material-symbols-outlined text-[16px] text-secondary shrink-0">
                        {req.perkIcon}
                      </span>
                      <span className="text-[12px] truncate">
                        {req.perkNote}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <div className="mt-4 pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOfferLend(req)}
                    className={`flex-1 h-11 px-4 rounded-lg text-[14px] font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer ${
                      req.offeredByMe
                        ? 'bg-[#ECFDF5] text-[#065F46]'
                        : req.isUrgent
                        ? 'bg-secondary hover:bg-secondary-container text-on-secondary'
                        : 'bg-primary-container hover:bg-inverse-surface text-on-secondary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {req.offeredByMe
                        ? 'check_circle'
                        : req.isUrgent
                        ? 'volunteer_activism'
                        : 'handshake'}
                    </span>
                    <span className="truncate">
                      {req.offeredByMe
                        ? `Offer Sent to ${firstName}`
                        : req.isUrgent
                        ? `I Have This (Lend to ${firstName})`
                        : `Lend Item to ${firstName}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Message ${req.requesterName}`}
                    onClick={() => onMessageRequester(req)}
                    className="w-11 h-11 rounded-lg bg-surface-container text-on-surface flex items-center justify-center hover:bg-surface-container-high transition-colors cursor-pointer shrink-0"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      chat_bubble_outline
                    </span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Community Impact Counter Bar */}
      <div className="px-4 md:px-0 pb-6 pt-1">
        <div className="bg-surface-container-low rounded-xl p-3.5 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-secondary/10 text-secondary flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-[24px]">
              diversity_3
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[13px] font-bold text-on-surface tabular-nums">
                {308 + requests.length} campus items shared
              </span>
              <span className="text-[10px] text-secondary font-bold uppercase tracking-wider bg-surface-container-high px-1.5 py-0.5 rounded">
                This Semester
              </span>
            </div>
            <p className="text-[12px] text-on-surface-variant truncate mt-0.5">
              Over{' '}
              <span className="font-semibold text-secondary tabular-nums">
                $18,400 saved
              </span>{' '}
              together by verified UC Berkeley students.
            </p>
          </div>
        </div>
      </div>

      {/* Post Study Request Modal */}
      {postModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-end md:items-center justify-center"
          onClick={() => onOpenPostModal(false)}
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest rounded-t-3xl md:rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[20px] font-bold text-on-surface">
                  Post a Study Request
                </h3>
                <p className="text-[12px] text-on-surface-variant">
                  Alert verified Cal peers nearby who own what you need
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenPostModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  What do you need to borrow?
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Molecular Model Kit, TI-84 Plus, Lab Coat M"
                  className="w-full h-11 px-3.5 rounded-lg bg-surface-container-low text-on-surface text-[14px] focus:outline-none focus:ring-2 focus:ring-secondary"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[12px] font-semibold text-on-surface block mb-1">
                    Course Code
                  </label>
                  <input
                    type="text"
                    value={newCourse}
                    onChange={(e) => setNewCourse(e.target.value)}
                    placeholder="e.g. Chem 3A"
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-on-surface text-[13px] focus:outline-none focus:ring-2 focus:ring-secondary"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-semibold text-on-surface block mb-1">
                    Department
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as WantedRequest['category'])
                    }
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-on-surface text-[13px] focus:outline-none focus:ring-2 focus:ring-secondary"
                  >
                    <option value="Math & CS">Math &amp; CS</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Architecture">Architecture</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[12px] font-semibold text-on-surface block mb-1">
                    Needed By
                  </label>
                  <select
                    value={newUrgency}
                    onChange={(e) => setNewUrgency(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-on-surface text-[13px]"
                  >
                    <option>Today 5:00 PM</option>
                    <option>Tonight 8:00 PM</option>
                    <option>Tomorrow 9:00 AM</option>
                    <option>This Friday</option>
                  </select>
                </div>
                <div>
                  <label className="text-[12px] font-semibold text-on-surface block mb-1">
                    Loan Duration
                  </label>
                  <select
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-on-surface text-[13px]"
                  >
                    <option>3 hours</option>
                    <option>2 days</option>
                    <option>1 Week loan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  Preferred Campus Handover Zone
                </label>
                <select
                  value={newPickupHub}
                  onChange={(e) => setNewPickupHub(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-on-surface text-[13px]"
                >
                  <option>Soda Hall Atrium</option>
                  <option>Evans Hall Lobby</option>
                  <option>Moffitt Library 3rd Fl</option>
                  <option>Latimer Hall</option>
                </select>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-on-surface block mb-1">
                  Quick Context
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Share why you need it (e.g. midterm tomorrow, lab checkoff)..."
                  className="w-full p-3 rounded-lg bg-surface-container-low text-on-surface text-[13px] focus:outline-none focus:ring-2 focus:ring-secondary resize-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-secondary hover:bg-secondary-container text-on-secondary text-[15px] font-semibold flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                campaign
              </span>
              <span>Post to Wanted Board</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
