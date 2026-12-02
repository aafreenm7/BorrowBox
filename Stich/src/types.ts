export type ScreenRoute =
  | 'home-dashboard'
  | 'browse-catalog'
  | 'listing-details'
  | 'lend-post'
  | 'wanted-board'
  | 'my-box-account';

export type ItemCategory =
  | 'Calculators'
  | 'Textbooks'
  | 'Lab Gear'
  | 'Study Tech'
  | 'Engineering'
  | 'Sports & Rec';

export type ItemCondition = 'Brand New' | 'Like New' | 'Good Condition' | 'Fair';

export interface ListingItem {
  id: string;
  title: string;
  category: ItemCategory;
  categoryLabel: string;
  condition: ItemCondition;
  conditionNote?: string;
  dailyRate: number;
  depositAmount: number;
  depositWaivedAboveTrust?: boolean;
  maxDurationDays: number;
  durationLabel: string;
  availabilityLabel: string;
  availabilityStatus: 'available' | 'soon' | 'borrowed' | 'paused';
  pickupSpot: string;
  altPickupSpot?: string;
  distanceMiles: number;
  pickupTimeLabel?: string;
  image: string;
  gallery?: string[];
  tags: string[];
  description: string;
  specs: { icon: string; label: string }[];
  rules: string[];
  lender: {
    id: string;
    name: string;
    shortName: string;
    initials: string;
    avatar?: string;
    yearMajor: string;
    rating: number;
    lendsCount: number;
    onTimeRate: number;
    responseTime: string;
    campusZone: string;
  };
  isOwnerMaya?: boolean;
}

export interface WantedRequest {
  id: string;
  requesterName: string;
  requesterAvatar: string;
  requesterInitials: string;
  requesterMeta: string;
  courseCode: string;
  category: 'Math & CS' | 'Chemistry' | 'Engineering' | 'Architecture';
  title: string;
  description: string;
  urgencyLabel: string;
  isUrgent: boolean;
  urgencyTag?: string;
  durationNote: string;
  perkNote: string;
  perkIcon: string;
  isBookmarked?: boolean;
  offeredByMe?: boolean;
}

export interface BorrowActivity {
  id: string;
  listingId: string;
  title: string;
  image: string;
  lenderName: string;
  lenderLocation: string;
  dueLabel: string;
  pickupHub: string;
  stage: 'picked_up' | 'in_use' | 'return_pending';
  extendedDays?: number;
}

export interface LendActivity {
  id: string;
  listingId: string;
  title: string;
  image: string;
  borrowerName: string;
  borrowerLocation: string;
  status: 'Active' | 'Pending';
  dueOrPickupLabel: string;
  escrowLabel?: string;
  handoverPoint: string;
  passcode?: string;
}

export interface PeerReview {
  id: string;
  peerName: string;
  peerInitials: string;
  peerMajor: string;
  rating: number;
  itemTitle: string;
  dateLabel: string;
  comment: string;
  role: 'Borrowed from Maya' | 'Lent to Maya';
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'peer';
  text: string;
  time: string;
}

export interface ChatThread {
  peerId: string;
  peerName: string;
  peerSubtitle: string;
  peerAvatar?: string;
  peerInitials: string;
  itemContext?: string;
  messages: ChatMessage[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  targetRoute?: ScreenRoute;
}
