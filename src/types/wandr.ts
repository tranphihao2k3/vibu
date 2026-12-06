export type TripStyle =
  | "chill"
  | "food_tour"
  | "checkin"
  | "phuot"
  | "budget";

export type RouteMode =
  | "save_time"
  | "save_money"
  | "less_travel"
  | "popular";

export type ExpenseCategory =
  | "food"
  | "stay"
  | "transport"
  | "ticket"
  | "shopping";

export type CurrencyCode = "VND" | "USD" | "JPY" | "THB" | "KRW";

export interface TripMember {
  id: string;
  name: string;
  avatar: string;
  role: "owner" | "member";
  color: string;
}

export interface PlaceCandidate {
  id: string;
  placeId: string;
  name: string;
  category: "cafe" | "food" | "sightseeing" | "hotel" | "nightlife" | "shopping";
  address: string;
  lat: number;
  lng: number;
  openHours: string;
  closedDay?: number; // 0 = CN, 1 = Thứ 2, ...
  estimatedCost: number; // VND
  durationMin: number;
  ratingGoogle: number;
  ratingWandr: number;
  vibeScore: number; // "độ sống ảo" / 5
  tags: string[];
  emoji: string;
  note?: string;
  indoor?: boolean; // Dùng cho gợi ý khi trời mưa ở Trip Mode
}

export interface Stop extends PlaceCandidate {
  stopId: string;
  startTime: string; // "08:30"
  done?: boolean;
}

export interface DayPlan {
  id: string;
  dayNumber: number;
  date: string; // YYYY-MM-DD
  weekday: number; // 0-6
  title: string;
  color: string;
  stops: Stop[];
}

export interface Expense {
  id: string;
  title: string;
  amount: number; // Quy đổi sang VND
  originalAmount?: number;
  currency: CurrencyCode;
  category: ExpenseCategory;
  paidById: string;
  splitBetweenIds: string[];
  date: string;
  note?: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: string[]; // member IDs
}

export interface TripPoll {
  id: string;
  question: string;
  createdBy: string;
  options: PollOption[];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  time: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  category: "giay_to" | "do_ca_nhan" | "cong_nghe" | "khac";
  assignedTo?: string;
  checked: boolean;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  country: string;
  coverGradient: string;
  emoji: string;
  startDate: string;
  endDate: string;
  totalBudget: number;
  categoryBudgets: Record<ExpenseCategory, number>;
  styles: TripStyle[];
  members: TripMember[];
  days: DayPlan[];
  expenses: Expense[];
  routeMode: RouteMode;
  lat: number;
  lng: number;
  polls?: TripPoll[];
  messages?: ChatMessage[];
  checklist?: ChecklistItem[];
  isPublished?: boolean;
  publishedByName?: string;
  publishedByAvatar?: string;
  cloneCount?: number;
}

export interface SmartAlert {
  id: string;
  type: "warning" | "danger" | "tip";
  dayNumber: number;
  message: string;
}

export interface DestinationPin {
  id: string;
  name: string;
  country: string;
  emoji: string;
  lat: number;
  lng: number;
  vibe: string;
  avgBudget: string;
  popularSpots: number;
  accent: string;
  tripTemplateId?: string;
}

export interface DebtTransfer {
  from: TripMember;
  to: TripMember;
  amount: number;
}

export interface WandrReview {
  id: string;
  placeId: string;
  placeName: string;
  destination: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  createdAt: string;
  comment: string;
  photoUrl?: string;
  badgeId?: string;
  badgeLabel?: string;
  tags: string[];
  ratingGoogle: number;
  scores: {
    view: number;
    price: number;
    food: number;
    service: number;
    vibe: number; // Độ sống ảo
  };
  likes: number;
  likedByMe?: boolean;
}

export interface CommunityTripTemplate {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  clones: number;
  likes: number;
  trip: Trip;
}
