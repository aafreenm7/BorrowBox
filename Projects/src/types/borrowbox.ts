export type Category =
  | "Calculators"
  | "Textbooks"
  | "Lab Gear"
  | "Study Tech"
  | "Engineering"
  | "Sports & Rec";

export type ItemCategory = Category;

export type ItemCondition =
  | "Brand New"
  | "Like New"
  | "Good Condition"
  | "Fair";

export type ListingType = "borrow";
export type ListingMode = ListingType;

export type ListingAvailabilityStatus = "available" | "unavailable";
export type ListingVisibility = "campus" | "zone_only";

export type BorrowRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "active"
  | "return_requested"
  | "completed"
  | "cancelled";

export interface CampusZone {
  id: string;
  label: string;
  shortLabel: string;
  hubs: string[];
}

export interface College {
  id: string;
  name: string;
  shortName: string;
  emailDomain: string;
  isDemoCampus: boolean;
  zones: CampusZone[];
}

export type CampusConfig = College;

export interface NotificationPreferences {
  requestUpdates: boolean;
  handoverReminders: boolean;
  wantedAlerts: boolean;
}

export interface User {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  email: string;
  collegeId: string;
  collegeName: string;
  department: string;
  yearOfStudy: string;
  bio: string;
  campusZone: string;
  roleSummary: string;
  isVerifiedDemo: boolean;
  demoTrustScore: number;
  completedHandovers: number;
  rating: number;
  onTimeRate: number;
  responseEstimate: string;
  notificationPrefs: NotificationPreferences;
}

export type StudentProfile = User;

export interface ListingSpec {
  iconName: string;
  label: string;
}

export interface Listing {
  id: string;
  ownerId: string;
  listingType: ListingType;
  title: string;
  description: string;
  category: Category;
  categoryLabel: string;
  condition: ItemCondition;
  conditionNote?: string;
  images: string[];
  availabilityStatus: ListingAvailabilityStatus;
  visibility: ListingVisibility;
  maxDurationDays: number;
  depositAmount?: number;
  depositNote?: string;
  pickupSpot: string;
  altPickupSpot?: string;
  distanceMiles: number;
  tags: string[];
  specs: ListingSpec[];
  rules: string[];
  popularityScore: number;
  createdAt: string;
}

export type ListingItem = Listing;

export interface ConditionReport {
  id: string;
  stage: "handover" | "return";
  condition: ItemCondition;
  notes: string;
  reportedByUserId: string;
  reportedAt: string;
}

export interface BorrowRequest {
  id: string;
  listingId: string;
  borrowerId: string;
  lenderId: string;
  startDate: string;
  endDate: string;
  message: string;
  pickupSpot: string;
  status: BorrowRequestStatus;
  borrowerHandoverConfirmed: boolean;
  lenderHandoverConfirmed: boolean;
  borrowerReturnRequested: boolean;
  lenderReturnConfirmed: boolean;
  conditionReports: ConditionReport[];
  createdAt: string;
  updatedAt: string;
}

export type Transaction = BorrowRequest;

export interface WantedPost {
  id: string;
  requesterId: string;
  title: string;
  courseCode: string;
  category: Category;
  description: string;
  neededBy: string;
  isUrgent: boolean;
  urgencyTag?: string;
  durationNote: string;
  pickupHub: string;
  status: "open" | "fulfilled";
  createdAt: string;
}

export interface WantedResponse {
  id: string;
  wantedPostId: string;
  responderId: string;
  listingId: string;
  message: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
}

export type NotificationType =
  | "borrow_request_new"
  | "borrow_request_approved"
  | "borrow_request_rejected"
  | "handover_confirmed"
  | "return_requested"
  | "item_returned"
  | "listing_published"
  | "wanted_response_new"
  | "wanted_response_decided";

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string;
  unread: boolean;
  createdAt: string;
}

export type NotificationItem = Notification;

export interface SavedItem {
  userId: string;
  listingId: string;
  savedAt: string;
}

export interface DemoStoreState {
  version: number;
  currentUserId: string | null;
  selectedZoneId: string;
  users: Record<string, User>;
  demoCredentials: Record<string, string>;
  listings: Listing[];
  wantedPosts: WantedPost[];
  wantedResponses: WantedResponse[];
  borrowRequests: BorrowRequest[];
  savedItems: SavedItem[];
  notifications: Notification[];
}

export interface ListingSearchFilters {
  query?: string;
  category?: Category | "All";
  condition?: ItemCondition | "Any";
  availabilityOnly?: boolean;
  sortBy?: "newest" | "relevance";
  zoneHubs?: string[];
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}
