export type Gender = 'male' | 'female' | 'hidden';
export type AgeBand = 'teens' | '20s' | '30s' | '40s' | '50s' | '60plus';
export type PostStatus = 'OPEN' | 'MATCHED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED' | 'EXPIRED';
export type ApplicationStatus = 'PENDING' | 'REJECTED' | 'APPROVED';
export type TransactionReason = 'RESERVE' | 'RELEASE' | 'REWARD' | 'EXCHANGE' | 'INITIAL';

export interface User {
  id: string;
  email: string;
  created_at: string;
  is_active: boolean;
}

export interface Profile {
  user_id: string;
  name: string;
  icon_url: string;
  gender: Gender;
  age_band: AgeBand;
  bio: string;
  trust_level: number;
  points: number;
  skilled_genres: string[];
  created_at: string;
  updated_at: string;
}

export interface Genre {
  id: string;
  name: string;
}

export interface Post {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  is_meet: boolean;
  address: string;
  lat: number | null;
  lng: number | null;
  deadline: string;
  min_reward: number;
  extra_reward: number;
  status: PostStatus;
  gender_display: Gender;
  created_at: string;
  updated_at: string;
  owner?: Profile;
  genres?: Genre[];
}

export interface Application {
  id: string;
  post_id: string;
  applicant_id: string;
  message: string;
  status: ApplicationStatus;
  created_at: string;
  applicant?: Profile;
}

export interface Match {
  id: string;
  post_id: string;
  helper_id: string;
  reserved_extra: number;
  started_at: string;
}

export interface Chat {
  id: string;
  post_id: string;
  helper_id: string;
  opened_at: string;
  closed_at: string | null;
}

export interface Message {
  id: string;
  chat_id: string;
  sender_id: string;
  text: string;
  image_url: string;
  created_at: string;
  sender?: Profile;
}

export interface Rating {
  id: string;
  post_id: string;
  rater_id: string;
  ratee_id: string;
  score: number;
  comment: string;
  created_at: string;
}

export interface PointTransaction {
  id: string;
  user_id: string;
  delta: number;
  reason: TransactionReason;
  ref_id: string | null;
  created_at: string;
}

export interface Badge {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface UserBadge {
  user_id: string;
  badge_id: string;
  granted_at: string;
  badge?: Badge;
}

export interface AIRecommendation {
  post_id: string;
  post: Post;
  score: number;
  reason: string;
}

export interface AIWritingSuggestion {
  suggestions: string[];
  warning?: string;
}

export interface AuthResponse {
  user: User;
  profile: Profile;
}

export interface PostFilters {
  q?: string;
  genreIds?: string[];
  minReward?: number;
  deadlineTo?: string;
  isMeet?: boolean;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  sort?: 'new' | 'deadline' | 'reward';
}

// 既存の export 群に追加
export type NotificationRow = {
  id: string;
  user_id: string;
  type: string;
  title: string | null;
  body: string | null;
  ref_kind?: string | null;
  ref_id?: string | null;
  is_read: boolean;
  created_at: string; // ISO8601
};