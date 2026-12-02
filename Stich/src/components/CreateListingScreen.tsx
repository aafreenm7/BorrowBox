import React, { useState } from 'react';
import { ItemCategory, ItemCondition, ListingItem } from '../types';
import { MAYA_AVATAR_URL } from '../data/seedData';
import { ResilientImage } from './ResilientImage';

interface CreateListingScreenProps {
  onPublish: (listing: ListingItem) => void;
  onSaveDraftToast: () => void;
}

const PRESET_PHOTOS: { label: string; url: string; category: ItemCategory }[] = [
  {
    label: 'Digital Vernier Caliper',
    url: '/images/vernier_calipers.png',
    category: 'Engineering',
  },
  {
    label: 'TI-84 Graphing Calculator',
    url: '/images/ti84_calculator.png',
    category: 'Calculators',
  },
  {
    label: 'Organic Chemistry Textbook',
    url: '/images/organic_chemistry.png',
    category: 'Textbooks',
  },
  {
    label: 'Study Headphones',
    url: '/images/sony_headphones.png',
    category: 'Study Tech',
  },
];

export const CreateListingScreen: React.FC<CreateListingScreenProps> = ({
  onPublish,
  onSaveDraftToast,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [photos, setPhotos] = useState<string[]>(['/images/vernier_calipers.png']);
  const [title, setTitle] = useState('Digital Vernier Caliper 6" Stainless');
  const [category, setCategory] = useState<ItemCategory>('Engineering');
  const [condition, setCondition] = useState<ItemCondition>('Like New');
  const [description, setDescription] = useState(
    'Mitutoyo style 0-150mm digital caliper in protective foam case. Includes fresh LR44 battery. Accurate to 0.01mm. Great for ME 102B or Jacobs Hall maker projects.'
  );
  const [durationDays, setDurationDays] = useState<number>(7);
  const [depositEnabled, setDepositEnabled] = useState<boolean>(true);
  const [depositAmount, setDepositAmount] = useState<string>('15.00');
  const [pickupSpot, setPickupSpot] = useState<string>(
    'Jacobs Hall Maker Lab Lobby (or Moffitt 3rd Fl)'
  );
  const [draftStatus, setDraftStatus] = useState<'Draft Saved' | 'Unsaved Edits'>(
    'Draft Saved'
  );

  const categories: { id: ItemCategory; label: string; icon?: string }[] = [
    { id: 'Engineering', label: 'Engineering Tools', icon: 'precision_manufacturing' },
    { id: 'Textbooks', label: 'Textbooks' },
    { id: 'Calculators', label: 'Calculators' },
    { id: 'Lab Gear', label: 'Lab Gear' },
    { id: 'Study Tech', label: 'Study Tech' },
  ];

  const conditions: { value: ItemCondition; subtitle: string }[] = [
    { value: 'Brand New', subtitle: 'Unopened in factory packaging' },
    { value: 'Like New', subtitle: 'Flawless, barely used in lab' },
    { value: 'Good Condition', subtitle: 'Minor cosmetic signs of use' },
    { value: 'Fair', subtitle: 'Fully functional, visible wear' },
  ];

  const durations: { days: number; label: string; badge?: string }[] = [
    { days: 3, label: '3 Days' },
    { days: 7, label: '7 Days', badge: 'Popular' },
    { days: 14, label: '14 Days' },
    { days: 90, label: 'Full Semester' },
  ];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || photos.length >= 5) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotos((prev) => [...prev, reader.result as string]);
        setDraftStatus('Unsaved Edits');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setDraftStatus('Unsaved Edits');
  };

  const handleSaveDraft = () => {
    setDraftStatus('Draft Saved');
    onSaveDraftToast();
  };

  const handleFinalPublish = () => {
    const parsedDeposit = depositEnabled ? Math.max(0, parseFloat(depositAmount) || 0) : 0;
    const newListing: ListingItem = {
      id: `listing-${Date.now()}`,
      title: title.trim() || 'Campus Study Gear',
      category,
      categoryLabel:
        categories.find((c) => c.id === category)?.label || category,
      condition,
      conditionNote: 'Verified Photo',
      dailyRate: 0,
      depositAmount: parsedDeposit,
      depositWaivedAboveTrust: parsedDeposit === 0,
      maxDurationDays: durationDays,
      durationLabel:
        durationDays === 90 ? 'Full Semester' : `Up to ${durationDays} days`,
      availabilityLabel: 'Available Now',
      availabilityStatus: 'available',
      pickupSpot: pickupSpot.split(' (')[0],
      altPickupSpot: 'Moffitt Library 3rd Floor',
      distanceMiles: 0.2,
      pickupTimeLabel: 'Just listed',
      image: photos[0] || '/images/vernier_calipers.png',
      gallery: photos.length > 0 ? photos : ['/images/vernier_calipers.png'],
      tags: [`#${category.replace(/\s+/g, '')}`, '#CalExchange', '#Verified'],
      description:
        description.trim() ||
        'Shared via BorrowBox Campus Exchange Honor Code.',
      specs: [
        { icon: 'verified', label: condition },
        {
          icon: 'schedule',
          label: durationDays === 90 ? 'Full Semester' : `${durationDays}d Max`,
        },
        {
          icon: 'shield',
          label: parsedDeposit === 0 ? 'Free Borrow' : `$${parsedDeposit} Escrow`,
        },
      ],
      rules: [
        'Inspect item condition together at campus handover hub.',
        'Flash valid Cal 1 Digital Card before checkout.',
        'Scan return QR code upon handover.',
      ],
      lender: {
        id: 'maya-lin',
        name: 'Maya Lin',
        shortName: 'Maya L.',
        initials: 'ML',
        avatar: MAYA_AVATAR_URL,
        yearMajor: 'EECS · Class of 2026',
        rating: 4.98,
        lendsCount: 43,
        onTimeRate: 100,
        responseTime: 'Responds ~10m',
        campusZone: 'Campus East',
      },
      isOwnerMaya: true,
    };

    onPublish(newListing);
  };

  return (
    <div className="flex flex-col w-full pb-10">
      {/* Sub-Header / Step Flow Indicator */}
      <div className="px-4 md:px-6 py-3 bg-surface-container-lowest shadow-sm mb-4 md:rounded-b-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-secondary text-on-secondary text-[11px] font-bold">
              {step}
            </span>
            <span className="text-[13px] font-semibold text-on-surface">
              {step === 1
                ? 'Step 1 of 2: Item Details & Terms'
                : 'Step 2 of 2: Review & Publish'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-secondary px-2 py-0.5 rounded-full bg-surface-container-high">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
            {draftStatus}
          </span>
        </div>
        {/* Linear Progress Track */}
        <div className="w-full bg-surface-container mt-2.5 h-1.5 rounded-full overflow-hidden">
          <div
            className="bg-secondary h-full rounded-full transition-all duration-300"
            style={{ width: step === 1 ? '50%' : '100%' }}
          />
        </div>
      </div>

      {step === 1 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStep(2);
          }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 px-4 md:px-0"
        >
          {/* Left Column: Photos & Basic Info */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Photos Upload Section */}
            <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <label className="text-[17px] font-semibold text-on-surface">
                  Photos &amp; Proof
                </label>
                <span className="text-[12px] text-on-surface-variant tabular-nums">
                  {photos.length} of 5 uploaded
                </span>
              </div>
              <p className="text-[12px] text-on-surface-variant">
                Add clear, unedited shots. Show exact condition, serial marks,
                or included cases.
              </p>

              {/* Thumbnails Strip */}
              <div className="flex items-center gap-2.5 pt-1 overflow-x-auto pb-1">
                {photos.map((photo, index) => (
                  <div
                    key={`${photo}-${index}`}
                    className="relative w-28 h-28 rounded-lg overflow-hidden flex-shrink-0 bg-surface-container shadow-sm"
                  >
                    <ResilientImage
                      src={photo}
                      alt={`Uploaded item ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {index === 0 && (
                      <span className="absolute top-1.5 left-1.5 bg-primary/80 backdrop-blur-sm text-on-primary text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
                        <span className="material-symbols-outlined text-[13px] text-secondary-fixed">
                          star
                        </span>
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => handleRemovePhoto(index)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-primary/70 text-on-primary flex items-center justify-center opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        close
                      </span>
                    </button>
                    <div className="absolute bottom-1 right-1 bg-surface-container-lowest/90 px-1 rounded text-[10px] font-bold text-on-surface flex items-center gap-0.5">
                      <span className="material-symbols-outlined text-[12px] text-secondary">
                        verified
                      </span>
                      Sharp
                    </div>
                  </div>
                ))}

                {/* Add More Dropzone Button */}
                {photos.length < 5 && (
                  <label className="w-28 h-28 rounded-lg bg-surface-container-low flex flex-col items-center justify-center text-center p-2 cursor-pointer hover:bg-surface-container transition-colors flex-shrink-0">
                    <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-secondary mb-1">
                      <span className="material-symbols-outlined text-[20px]">
                        add_a_photo
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-on-surface">
                      + Add Photo
                    </span>
                    <span className="text-[10px] text-on-surface-variant leading-tight">
                      Up to 15MB
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                )}

                {/* Quick Preset Selector */}
                <button
                  type="button"
                  onClick={() => {
                    const next =
                      PRESET_PHOTOS[photos.length % PRESET_PHOTOS.length];
                    if (photos.length < 5) {
                      setPhotos((prev) => [...prev, next.url]);
                      setDraftStatus('Unsaved Edits');
                    }
                  }}
                  className="w-28 h-28 rounded-lg bg-surface-container/60 hover:bg-surface-container flex flex-col items-center justify-center text-center p-2 flex-shrink-0 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
                    photo_library
                  </span>
                  <span className="text-[11px] text-on-surface-variant mt-1 font-medium">
                    Sample Shot
                  </span>
                </button>
              </div>

              {/* Campus Pro-tip Notice */}
              <div className="p-2.5 rounded-lg bg-surface-container-low flex items-start gap-2">
                <span className="material-symbols-outlined text-secondary text-[18px] mt-0.5 flex-shrink-0">
                  lightbulb
                </span>
                <p className="text-[12px] text-on-surface">
                  <strong className="font-bold">Campus Tip:</strong> Tools
                  showing calibration stickers and original foam containers are
                  requested 2.4x faster by lab mates.
                </p>
              </div>
            </div>

            {/* Basic Listing Info Card */}
            <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col gap-4">
              {/* Title Input */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="item-title"
                    className="text-[13px] font-semibold text-on-surface"
                  >
                    Item Title
                  </label>
                  <span className="text-[12px] text-on-surface-variant tabular-nums">
                    {title.length}/80
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="item-title"
                    type="text"
                    maxLength={80}
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setDraftStatus('Unsaved Edits');
                    }}
                    placeholder="e.g. TI-84 Plus CE, Soldering Iron Kit, Nikon 50mm"
                    className="w-full bg-surface-container-low text-on-surface text-[14px] rounded-lg px-4 pr-10 py-3 focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary shadow-sm"
                  />
                  {title.trim().length >= 3 && (
                    <span className="material-symbols-outlined absolute right-3 top-3 text-[20px] text-secondary">
                      check_circle
                    </span>
                  )}
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-col gap-2">
                <label className="text-[13px] font-semibold text-on-surface">
                  Department &amp; Gear Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategory(cat.id);
                          setDraftStatus('Unsaved Edits');
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                          active
                            ? 'bg-secondary text-on-secondary shadow-sm'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        {active && cat.icon && (
                          <span className="material-symbols-outlined text-[16px]">
                            {cat.icon}
                          </span>
                        )}
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Item Condition Radios */}
              <div className="flex flex-col gap-2">
                <label className="text-[13px] font-semibold text-on-surface">
                  Item Condition
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {conditions.map((cond) => {
                    const selected = condition === cond.value;
                    return (
                      <label
                        key={cond.value}
                        onClick={() => {
                          setCondition(cond.value);
                          setDraftStatus('Unsaved Edits');
                        }}
                        className={`p-2.5 rounded-lg flex flex-col gap-0.5 cursor-pointer transition-all ${
                          selected
                            ? 'bg-surface-container-high shadow-sm'
                            : 'bg-surface-container-low hover:bg-surface-container'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[13px] font-semibold ${
                              selected ? 'text-secondary' : 'text-on-surface'
                            }`}
                          >
                            {cond.value}
                          </span>
                          <input
                            type="radio"
                            name="item_condition"
                            checked={selected}
                            onChange={() => setCondition(cond.value)}
                            className="accent-secondary w-4 h-4"
                          />
                        </div>
                        <span className="text-[11px] text-on-surface-variant">
                          {cond.subtitle}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Item Description Textarea */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="item-desc"
                  className="text-[13px] font-semibold text-on-surface"
                >
                  Description &amp; Relevant Courses
                </label>
                <textarea
                  id="item-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setDraftStatus('Unsaved Edits');
                  }}
                  placeholder="Mention battery state, included adapters, course modules, or return expectations..."
                  className="w-full bg-surface-container-low text-on-surface text-[14px] rounded-lg p-3.5 focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary shadow-sm leading-relaxed"
                />
                <span className="text-[12px] text-on-surface-variant text-right tabular-nums">
                  {description.length} characters
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Lending Rules & Actions */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col gap-4">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-secondary text-[22px]">
                  verified_user
                </span>
                <h2 className="text-[18px] font-semibold text-on-surface">
                  Peer Lending Terms
                </h2>
              </div>

              {/* Maximum Lending Period */}
              <div className="flex flex-col gap-2">
                <label className="text-[13px] font-semibold text-on-surface">
                  Max Lending Duration
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {durations.map((dur) => {
                    const active = durationDays === dur.days;
                    return (
                      <button
                        key={dur.days}
                        type="button"
                        onClick={() => {
                          setDurationDays(dur.days);
                          setDraftStatus('Unsaved Edits');
                        }}
                        className={`py-2.5 px-2.5 rounded-lg text-[13px] font-semibold text-center transition-all flex items-center justify-center gap-1 cursor-pointer ${
                          active
                            ? 'bg-secondary text-on-secondary shadow-sm'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        <span>{dur.label}</span>
                        {dur.badge && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-container-lowest text-secondary">
                            {dur.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Security Deposit Section */}
              <div className="p-3 rounded-xl bg-surface-container-low flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-secondary text-[20px]">
                      lock_reset
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-on-surface">
                        Security Deposit Escrow
                      </p>
                      <p className="text-[11px] text-on-surface-variant">
                        Holds borrower accountable
                      </p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={depositEnabled}
                      onChange={(e) => {
                        setDepositEnabled(e.target.checked);
                        setDraftStatus('Unsaved Edits');
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-secondary" />
                  </label>
                </div>

                {depositEnabled && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[14px] text-on-surface font-semibold">
                      Deposit:
                    </span>
                    <div className="relative w-32">
                      <span className="absolute left-3 top-2 text-on-surface-variant text-[13px] font-semibold">
                        $
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={depositAmount}
                        onChange={(e) => {
                          setDepositAmount(e.target.value);
                          setDraftStatus('Unsaved Edits');
                        }}
                        className="w-full bg-surface-container-lowest text-on-surface text-[15px] font-semibold tabular-nums rounded-lg pl-7 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-secondary shadow-sm"
                      />
                    </div>
                    <span className="text-[12px] text-on-surface-variant">
                      USD (Refundable)
                    </span>
                  </div>
                )}

                <p className="text-[12px] text-on-surface-variant bg-surface-container-lowest/80 p-2 rounded leading-relaxed">
                  Held securely via campus peer escrow. Automatically refunded
                  once you scan the return QR and verify condition.
                </p>
              </div>

              {/* Campus Handover Spot */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="handover-loc"
                  className="text-[13px] font-semibold text-on-surface"
                >
                  Campus Pickup Spot
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-3 text-[20px] text-secondary">
                    location_on
                  </span>
                  <select
                    id="handover-loc"
                    value={pickupSpot}
                    onChange={(e) => {
                      setPickupSpot(e.target.value);
                      setDraftStatus('Unsaved Edits');
                    }}
                    className="w-full bg-surface-container-low text-on-surface text-[14px] rounded-lg pl-10 pr-8 py-3 appearance-none focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary shadow-sm cursor-pointer"
                  >
                    <option>
                      Jacobs Hall Maker Lab Lobby (or Moffitt 3rd Fl)
                    </option>
                    <option>Engineering Hall, 2nd Fl Commons</option>
                    <option>Main University Library Checkpoint</option>
                    <option>Chemistry Quad Patio Tables</option>
                    <option>Student Union South Atrium</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-3 text-[20px] text-on-surface-variant pointer-events-none">
                    expand_more
                  </span>
                </div>
              </div>
            </div>

            {/* Action Sticky/Bottom Bar Wrapper */}
            <div className="pt-1 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="w-1/3 py-3 rounded-xl bg-surface-container-high text-[13px] font-semibold text-on-surface hover:bg-surface-container transition-all flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    bookmark
                  </span>
                  <span>Save Draft</span>
                </button>
                <button
                  type="submit"
                  className="w-2/3 py-3 rounded-xl bg-secondary hover:bg-secondary-container text-[13px] font-semibold text-on-secondary shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Review &amp; Publish Listing</span>
                  <span className="material-symbols-outlined text-[18px]">
                    arrow_forward
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-center text-on-surface-variant">
                Listed under the Cal Student Exchange Honor Code • No listing
                fee
              </p>
            </div>
          </div>
        </form>
      ) : (
        /* Step 2: Review & Publish Preview */
        <div className="max-w-2xl mx-auto w-full px-4 md:px-0 space-y-4">
          <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-on-surface">
                Preview Your Campus Listing
              </h2>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-[13px] font-semibold text-secondary hover:underline cursor-pointer"
              >
                Edit Details
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <div className="w-full sm:w-44 aspect-[4/3] rounded-xl overflow-hidden bg-surface-container-low shrink-0">
                <ResilientImage
                  src={photos[0]}
                  alt={title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] text-[11px] font-bold">
                    {condition}
                  </span>
                  <span className="text-[12px] font-semibold text-secondary">
                    {category}
                  </span>
                </div>
                <h3 className="text-[18px] font-bold text-on-surface">
                  {title || 'Untitled Item'}
                </h3>
                <p className="text-[13px] text-on-surface-variant leading-relaxed">
                  {description}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-surface-container">
              <div className="p-3 rounded-xl bg-surface-container-low">
                <div className="text-[11px] font-bold text-on-surface-variant uppercase">
                  Max Window
                </div>
                <div className="text-[14px] font-semibold text-on-surface mt-0.5">
                  {durationDays === 90 ? 'Full Semester' : `${durationDays} Days`}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low">
                <div className="text-[11px] font-bold text-on-surface-variant uppercase">
                  Escrow Deposit
                </div>
                <div className="text-[14px] font-semibold text-on-surface mt-0.5 tabular-nums">
                  {depositEnabled ? `$${depositAmount || '0.00'}` : '$0.00 Free'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low">
                <div className="text-[11px] font-bold text-on-surface-variant uppercase">
                  Handover Spot
                </div>
                <div className="text-[14px] font-semibold text-on-surface mt-0.5 truncate">
                  {pickupSpot.split(' (')[0]}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-1/3 py-3.5 rounded-xl bg-surface-container-high text-[14px] font-semibold text-on-surface hover:bg-surface-container transition-all cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleFinalPublish}
              className="w-2/3 py-3.5 rounded-xl bg-secondary hover:bg-secondary-container text-[14px] font-semibold text-on-secondary shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                publish
              </span>
              <span>Publish to UC Berkeley Feed</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
