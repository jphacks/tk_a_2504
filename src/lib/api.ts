import { getAuthHeaders } from './auth';
import type { Post, PostFilters, Application, Message, AIRecommendation, AIWritingSuggestion, Profile } from '../types';

export const API_URL =
  import.meta.env.DEV
    ? "/api"   // ← 開発中はViteのプロキシ
    : (import.meta.env.VITE_API_URL || "https://your-prod-api.example.com");

export async function fetchPosts(filters: PostFilters = {}): Promise<Post[]> {
  const params = new URLSearchParams();

  if (filters.q) params.append('q', filters.q);
  if (filters.isMeet !== undefined) params.append('is_meet', filters.isMeet.toString());
  if (filters.minReward) params.append('min_reward', filters.minReward.toString());
  if (filters.deadlineTo) params.append('deadline_to', filters.deadlineTo);
  if (filters.sort) params.append('sort', filters.sort);
  if (filters.genreIds) {
    filters.genreIds.forEach(id => params.append('genre_ids', id));
  }

  const response = await fetch(`${API_URL}/posts?${params}`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) throw new Error('Failed to fetch posts');
  return await response.json();
}

export async function fetchPostById(id: string): Promise<Post | null> {
  const response = await fetch(`${API_URL}/posts/${id}`, {
    headers: getAuthHeaders(),
  });

  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Failed to fetch post');
  return await response.json();
}

export async function createPost(post: {
  title: string;
  description: string;
  is_meet: boolean;
  address?: string;
  lat?: number;
  lng?: number;
  deadline: string;
  extra_reward: number;
  gender_display: string;
  genreIds: string[];
}): Promise<Post> {
  const response = await fetch(`${API_URL}/posts`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      title: post.title,
      description: post.description,
      is_meet: post.is_meet,
      address: post.address,
      lat: post.lat,
      lng: post.lng,
      deadline: post.deadline,
      extra_reward: post.extra_reward,
      gender_display: post.gender_display,
      genre_ids: post.genreIds,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'Failed to create post');
  }
  return await response.json();
}

export async function fetchGenres() {
  const response = await fetch(`${API_URL}/genres`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) throw new Error('Failed to fetch genres');
  return await response.json();
}

export async function applyToPost(postId: string, message: string) {
  const res = await fetch(`${API_URL}/applications/posts/${postId}/apply`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ message }),
  });

  if (!res.ok) {
    const text = await res.text(); // ← JSONじゃない場合も拾う
    // 500の時は text に "Internal Server Error" などが入る
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchApplications(postId: string): Promise<Application[]> {
  const response = await fetch(`${API_URL}/applications/posts/${postId}`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) throw new Error('Failed to fetch applications');
  return await response.json();
}

export async function approveApplication(applicationId: string): Promise<void> {
  const response = await fetch(`${API_URL}/applications/${applicationId}/approve`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'Failed to approve application');
  }
}

export async function fetchChatMessages(postId: string): Promise<Message[]> {
  const response = await fetch(`${API_URL}/chats/${postId}/messages`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) throw new Error('Failed to fetch messages');
  return await response.json();
}

export async function sendMessage(postId: string, text: string): Promise<Message> {
  const response = await fetch(`${API_URL}/chats/${postId}/messages`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'Failed to send message');
  }
  return await response.json();
}

export async function completePost(postId: string): Promise<void> {
  const response = await fetch(`${API_URL}/chats/${postId}/complete`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });

  if (!response.ok) throw new Error('Failed to complete post');
}

export async function submitRating(
  postId: string,
  rateeId: string,
  score: number,
  comment: string
): Promise<void> {
  const response = await fetch(`${API_URL}/chats/${postId}/rate`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ ratee_id: rateeId, score, comment }),
  });

  if (!response.ok) throw new Error('Failed to submit rating');
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const response = await fetch(`${API_URL}/profiles/${userId}`,
    {
      headers: getAuthHeaders(),
    }
  );

  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Failed to fetch profile');
  return await response.json();
}

export async function fetchUserPosts(userId: string): Promise<Post[]> {
  const response = await fetch(`${API_URL}/users/${userId}/posts`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) throw new Error('Failed to fetch user posts');
  return await response.json();
}

export async function fetchAIRecommendations(): Promise<AIRecommendation[]> {
  const response = await fetch(`${API_URL}/ai/recommendations`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) return [];
  return await response.json();
}

export async function fetchAIWritingSuggestions(
  title: string,
  description: string,
  task: 'title' | 'summary' | 'polish' | 'shorten',
  tone: 'friendly' | 'polite' | 'casual' = 'polite'
): Promise<AIWritingSuggestion> {
  const response = await fetch(`${API_URL}/ai/writing-assist`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ title, description, task, tone }),
  });

  if (!response.ok) throw new Error('Failed to get AI suggestions');
  return await response.json();
}

export async function fetchUserRatings(userId: string) {
  const response = await fetch(`${API_URL}/users/${userId}/ratings`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Failed to fetch ratings');
  return await response.json();
}

export async function fetchUserBadges(userId: string) {
  const response = await fetch(`${API_URL}/users/${userId}/badges`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Failed to fetch badges');
  return await response.json();
}

export async function fetchHelpedPosts(userId: string) {
  // ✅ 呼び先を /applications 側の新APIに変更
  const response = await fetch(`${API_URL}/applications/helped_posts/${userId}`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Failed to fetch helped posts');
  return await response.json();
}

export async function fetchShopItems() {
  const response = await fetch(`${API_URL}/shop/items`, { headers: getAuthHeaders() });
  if (!response.ok) throw new Error('Failed to fetch shop items');
  return await response.json();
}

export async function fetchMyItems() {
  const response = await fetch(`${API_URL}/shop/me/items`, { headers: getAuthHeaders() });
  if (!response.ok) throw new Error('Failed to fetch my items');
  return await response.json();
}

export async function exchangeItem(itemId: string) {
  const response = await fetch(`${API_URL}/shop/items/${itemId}/exchange`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    const e = await response.json();
    throw new Error(e.detail || 'Failed to exchange item');
  }
  return await response.json();
}

export async function fetchMyMatches() {
  const res = await fetch(`${API_URL}/me/matches`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch matches');
  return await res.json();
}

export async function fetchNotifications() {
  const res = await fetch(`${API_URL}/me/notifications`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch notifications');
  return await res.json();
}

export async function readNotification(notifId: string) {
  const res = await fetch(`${API_URL}/me/notifications/${notifId}/read`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  if (!res.ok) throw new Error('Failed to mark as read');
}

export async function fetchUserApplications(userId: string) {
  const res = await fetch(`${API_URL}/users/${userId}/applications`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch applications');
  return await res.json();
}