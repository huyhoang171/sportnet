import axios from 'axios';
import { VideoItem } from '../app/(tabs)/video/data';
import { API_BASE_URL } from './api.service';
import cacheService from './cache.service';



const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

const formatCount = (n: number | undefined | null): string => {
  if (!n && n !== 0) return '0';
  const num = Number(n || 0);
  if (num >= 1000000) return (Math.round((num / 1000000) * 10) / 10).toString().replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (Math.round((num / 1000) * 10) / 10).toString().replace(/\.0$/, '') + 'K';
  return String(num);
};

// Ensure a media path is an absolute URL
const ensureAbsolute = (p?: string | null): string => {
  if (!p) return '';
  const str = String(p);
  if (str.startsWith('http://') || str.startsWith('https://')) return str;
  return API_BASE_URL + str;
};

export async function getRandomVideo(options?: { excludeIds?: Array<string | number> | string | number; userId?: number }): Promise<VideoItem | null> {
  try {
    const params: any = {};
    if (options?.excludeIds) {
      if (Array.isArray(options.excludeIds)) params.excludeIds = options.excludeIds.join(',');
      else params.excludeIds = String(options.excludeIds);
    }
    if (options?.userId) params.userId = options.userId;

    const resp = await client.get('/video/random', { params });
  const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    if (!payload) return null;

  const videoUrl = payload.Video ? ensureAbsolute(payload.Video) : '';
  const avatarUrl = payload.Avatar ? ensureAbsolute(payload.Avatar) : '';
  const thumbRaw = payload.Thumbnail ?? payload.thumbnail ?? payload.Thumb ?? payload.thumb ?? payload.Image ?? payload.image ?? payload.Cover ?? payload.cover ?? payload.Poster ?? payload.poster ?? null;
  const thumbUrl = thumbRaw ? ensureAbsolute(String(thumbRaw)) : '';

    const mapped: VideoItem = {
      id: String(payload.Id ?? payload.id ?? ''),
      user: ({
        name: payload.Fullname ?? payload.fullname ?? 'Người dùng',
        avatar: avatarUrl,
        // include uploader id when available (User_id, Id_account, account.Id, etc.)
        id: payload.User_id ?? payload.Id_account ?? payload.IdAccount ?? payload.account?.Id ?? payload.account?.Id_account ?? undefined,
        verified: true,
      } as any),
      description: payload.Title ?? payload.Title ?? payload.Content ?? '',
      hashtag: payload.Content ?? payload.Content ?? undefined,
      likes: String(payload.Heart_count ?? payload.heart_count ?? 0),
      comments: String(payload.Comment_count ?? payload.comment_count ?? 0),
      shares: String(payload.Shares ?? payload.shares ?? 0),
  videoUrl,
  thumbnail: thumbUrl || avatarUrl || undefined,
    };
    
    return mapped;
  } catch (e) {
    console.warn('getRandomVideo error', e);
    return null;
  }
}

export default {
  getRandomVideo,
};

// Additional API helpers used by the video UI
export async function getFirstTwo(): Promise<VideoItem[]> {
  try {
    const resp = await client.get('/video/first-two');
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    if (!payload) return [];
    const mapPost = (p: any): VideoItem => {
      const videoUrl = p.Video ? ensureAbsolute(p.Video) : '';
      const avatarUrl = p.Avatar ? ensureAbsolute(p.Avatar) : '';
      const thumbRaw = p.Thumbnail ?? p.thumbnail ?? p.Thumb ?? p.thumb ?? p.Image ?? p.image ?? p.Cover ?? p.cover ?? p.Poster ?? p.poster ?? null;
      const thumbUrl = thumbRaw ? ensureAbsolute(String(thumbRaw)) : '';
      return {
        id: String(p.Id ?? p.id ?? ''),
  user: ({ name: p.Fullname ?? p.fullname ?? p.Title ?? 'Người dùng', avatar: avatarUrl, id: p.User_id ?? p.Id_account ?? p.account?.Id ?? undefined } as any),
        description: p.Title ?? p.Content ?? '',
        hashtag: p.Content ?? undefined,
        likes: String(p.Heart_count ?? p.heart_count ?? 0),
        comments: String(p.Comment_count ?? p.comment_count ?? p._count?.comments ?? 0),
        shares: String(p.Shares ?? p.shares ?? 0),
        videoUrl,
        thumbnail: thumbUrl || avatarUrl || undefined,
      } as VideoItem;
    };

    if (Array.isArray(payload)) return payload.map(mapPost);
    return [mapPost(payload)];
  } catch (e) {
    console.warn('getFirstTwo error', e);
    return [];
  }
}

// Search posts by query string. Maps Title + Content into description.
export async function searchPosts(q: string, limit = 50, userId?: number): Promise<VideoItem[]> {
  try {
    const params: any = { q };
    if (limit) params.limit = limit;
    if (userId) params.userId = userId;

    const resp = await client.get('/video/search/posts', { params });
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    if (!payload) return [];

    const mapPost = (p: any): VideoItem => {
  const videoUrl = p.Video ? ensureAbsolute(p.Video) : '';
  const avatarUrl = p.Avatar ? ensureAbsolute(p.Avatar) : '';
  const thumbRaw = p.Thumbnail ?? p.thumbnail ?? p.Thumb ?? p.thumb ?? p.Image ?? p.image ?? p.Cover ?? p.cover ?? p.Poster ?? p.poster ?? null;
  const thumbUrl = thumbRaw ? ensureAbsolute(String(thumbRaw)) : '';
      const title = p.Title ?? p.title ?? '';
      const content = p.Content ?? p.content ?? '';
      const description = title && content ? `${title} — ${content}` : (title || content || '');
      return {
        id: String(p.Id ?? p.id ?? ''),
        user: ({
          name: p.Fullname ?? p.account?.Fullname ?? p.fullname ?? p.User_name ?? 'Người dùng',
          avatar: avatarUrl,
          id: p.User_id ?? p.Id_account ?? p.account?.Id ?? undefined,
          verified: true,
        } as any),
        description,
        hashtag: p.Topic ?? p.Sports ?? p.Topic ?? undefined,
        likes: String(p.Heart_count ?? p.heart_count ?? 0),
        comments: String(p.Comment_count ?? p.comment_count ?? p._count?.comments ?? 0),
        shares: String(p.Shares ?? p.shares ?? 0),
  videoUrl,
  thumbnail: thumbUrl || avatarUrl || undefined,
      } as VideoItem;
    };

    const list = Array.isArray(payload) ? payload.map(mapPost) : [mapPost(payload)];
    console.log('[apivideo] searchPosts', { q, resultCount: list.length });
    return list;
  } catch (e) {
    console.warn('searchPosts error', e);
    return [];
  }
}

// Search users by query string. Returns simple user entries { id, name, avatar }
export async function searchUsers(q: string, limit = 50, userId?: number) {
  try {
    const params: any = { q };
    if (limit) params.limit = limit;
    if (userId) params.userId = userId;
    const resp = await client.get('/video/search/users', { params });
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    if (!payload) return [];

    // Debug: print raw API request/response for user search to terminal (Metro/device logs)
    try {
      console.log('[apivideo] searchUsers request', { endpoint: '/video/search/users', params });
      console.log('[apivideo] searchUsers raw payload:', payload);
    } catch (e) {
      // ignore logging errors
    }

    const mapUser = (u: any) => {
      const avatar = u.Avatar ? (u.Avatar.startsWith('http') ? u.Avatar : API_BASE_URL + u.Avatar) : undefined;
      return {
        id: u.Id ?? u.id ?? u.Id_account ?? u.userId ?? u.User_id ?? null,
        name: u.Fullname ?? u.fullname ?? u.User_name ?? u.UserName ?? u.email ?? 'Người dùng',
        avatar,
      };
    };

    const list = Array.isArray(payload) ? payload.map(mapUser) : [mapUser(payload)];
    console.log('[apivideo] searchUsers', { q, resultCount: list.length });
    return list;
  } catch (e) {
    console.warn('searchUsers error', e);
    return [];
  }
}

// Fetch a user's profile including counts and their videos
export async function getUserProfile(targetUserId: number | string, requesterId?: number) {
  try {
    const params: any = {};
    if (requesterId) params.userId = requesterId;
    // Debug: explicitly log the ids used in this request
    try {
      console.log('[apivideo] getUserProfile ids', { targetUserId: targetUserId, requesterId });
    } catch (e) {
      // ignore logging errors
    }
    const resp = await client.get(`/video/user/${targetUserId}`, { params });
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    // Debug: print raw API request/response for user profile to terminal (Metro/device logs)
    try {
      const fullUrl = `/video/user/${targetUserId}` + (params && params.userId ? `?userId=${params.userId}` : '');
      console.log('[apivideo] getUserProfile request', { endpoint: fullUrl, params, status: resp.status });
      console.log('[apivideo] getUserProfile raw payload:', payload);
    } catch (e) {
      // ignore logging errors
    }
    if (!payload) return null;

    // If API returns a nested `user` object (some backends do), prefer its fields
  const source = payload.user ? { ...payload.user, // user-level fields
      // allow top-level videos to override nested videos if provided
      videos: payload.videos ?? payload.user.videos } : payload;

    // Map videos if present
    const mapPost = (p: any): VideoItem => {
      const videoUrl = p.Video ? ensureAbsolute(p.Video) : '';
      const avatarUrl = p.Avatar ? ensureAbsolute(p.Avatar) : '';
      const thumbRaw = p.Thumbnail ?? p.thumbnail ?? p.Thumb ?? p.thumb ?? p.Image ?? p.image ?? p.Cover ?? p.cover ?? p.Poster ?? p.poster ?? null;
      const thumbUrl = thumbRaw ? ensureAbsolute(String(thumbRaw)) : '';
      const title = p.Title ?? p.title ?? '';
      const content = p.Content ?? p.content ?? '';
      const description = title && content ? `${title} — ${content}` : (title || content || '');
      return {
        id: String(p.Id ?? p.id ?? ''),
        user: ({ name: p.Fullname ?? p.account?.Fullname ?? p.fullname ?? 'Người dùng', avatar: avatarUrl, id: p.User_id ?? p.Id_account ?? p.account?.Id ?? undefined } as any),
        description,
        hashtag: p.Topic ?? p.Sports ?? undefined,
        likes: String(p.Heart_count ?? p.heart_count ?? 0),
        comments: String(p.Comment_count ?? p.comment_count ?? p._count?.comments ?? 0),
        shares: String(p.Shares ?? p.shares ?? 0),
        videoUrl,
        thumbnail: thumbUrl || avatarUrl || undefined,
      } as VideoItem;
    };
    const videos = Array.isArray(payload.videos) ? payload.videos.map(mapPost) : (Array.isArray(source.videos) ? source.videos.map(mapPost) : []);

    // helper to read counts from either top-level payload or nested source
    const pickCount = (...keys: Array<string | undefined>) => {
      for (const k of keys) {
        if (!k) continue;
        if ((payload as any)[k] != null) return (payload as any)[k];
        if ((source as any)[k] != null) return (source as any)[k];
      }
      return null;
    };

    return {
      id: source.Id ?? source.id ?? payload.Id ?? payload.id ?? null,
      // include the requester userId used in the query string so callers can see it
      userId: requesterId ?? undefined,
      name: source.Fullname ?? source.fullname ?? source.User_name ?? source.UserName ?? null,
      avatar: source.Avatar ? (String(source.Avatar).startsWith('http') ? String(source.Avatar) : API_BASE_URL + String(source.Avatar)) : undefined,
      story: source.Story ?? source.story ?? payload.Story ?? payload.story ?? null,
      // normalize several possible server shapes for follower/following counts
      followerCount: pickCount('followerCount', 'followers', 'followersCount', 'followers_count') ?? payload._count?.followers ?? source._count?.followers ?? null,
      followingCount: pickCount('followingCount', 'following', 'following_count') ?? payload._count?.following ?? source._count?.following ?? null,
      isFollowing: !!(payload.isFollowing ?? source.isFollowing),
      videos,
    };
  } catch (e) {
    console.warn('getUserProfile error', e);
    return null;
  }
}

export async function getComments(postId: string | number) {
  try {
    const resp = await client.get(`/video/${postId}/comments`);
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    if (!payload) return [];
  // Return raw payload (array) so callers can access Parent_id, CreateAt, account, etc.
  return Array.isArray(payload) ? payload : [payload];
  } catch (e) {
    console.warn('getComments error', e);
    return [];
  }
}

export async function createComment(postId: string | number, userId: number, content: string, parentId?: number) {
  try {
    const body: any = { userId, content };
    if (parentId) body.parentId = parentId;
    const resp = await client.post(`/video/${postId}/comments`, body);
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    return payload;
  } catch (e) {
    console.warn('createComment error', e);
    throw e;
  }
}

export async function isPostLiked(postId: string | number, userId: number): Promise<boolean> {
  try {
    const resp = await client.get(`/video/${postId}/liked`, { params: { userId } });
    return !!(resp.data && (resp.data.liked ?? resp.data));
  } catch (e) {
    console.warn('isPostLiked error', e);
    return false;
  }
}

export async function likePost(postId: string | number, userId: number) {
  try {
    const resp = await client.post(`/video/${postId}/like`, { userId });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('likePost error', e);
    throw e;
  }
}

export async function unlikePost(postId: string | number, userId: number) {
  try {
    const resp = await client.delete(`/video/${postId}/like`, { params: { userId } });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('unlikePost error', e);
    throw e;
  }
}

export async function isFollowing(followerId: number, followingId: number): Promise<boolean> {
  try {
    const resp = await client.get('/video/following', { params: { followerId, followingId } });
    const result = !!(resp.data && (resp.data.following ?? resp.data));
    return result;
  } catch (e) {
    console.warn('isFollowing error', e);
    return false;
  }
}

export async function followUser(followerId: number, followingId: number) {
  try {
    const resp = await client.post('/video/follow', { followerId, followingId });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('followUser error', e);
    throw e;
  }
}

export async function unfollowUser(followerId: number, followingId: number) {
  try {
    const resp = await client.delete('/video/follow', { params: { followerId, followingId } });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('unfollowUser error', e);
    throw e;
  }
}

// Get users that the given user mutually follows (both follow each other)
export async function getMutualFollowing(userId: number, limit = 50) {
  try {
    const params: any = { userId };
    if (limit) params.limit = limit;
    const resp = await client.get('/video/mutual-following', { params });
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    if (!payload) return [];

    const mapUser = (u: any) => {
      const avatar = u.Avatar ? (u.Avatar.startsWith('http') ? u.Avatar : API_BASE_URL + u.Avatar) : undefined;
      return {
        id: u.Id ?? u.id ?? u.Id_account ?? u.userId ?? u.User_id ?? null,
        name: u.Fullname ?? u.fullname ?? u.User_name ?? u.UserName ?? u.email ?? 'Người dùng',
        avatar,
      };
    };

    const list = Array.isArray(payload) ? payload.map(mapUser) : [mapUser(payload)];
    console.log('[apivideo] getMutualFollowing', { userId, resultCount: list.length });
    return list;
  } catch (e) {
    console.warn('getMutualFollowing error', e);
    return [];
  }
}

// Block a user (idempotent)
export async function blockUser(userId: number, blockedId: number) {
  try {
    const resp = await client.post('/video/block', { userId, blockedId });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('blockUser error', e);
    throw e;
  }
}

// Unblock a user
export async function unblockUser(userId: number, blockedId: number) {
  try {
    const resp = await client.delete('/video/block', { params: { userId, blockedId } });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('unblockUser error', e);
    throw e;
  }
}

export async function likeComment(commentId: number, userId: number) {
  try {
    
    const resp = await client.post(`/video/comments/${commentId}/like`, { userId });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('likeComment error', e);
    throw e;
  }
}

export async function unlikeComment(commentId: number, userId: number) {
  try {
    const resp = await client.delete(`/video/comments/${commentId}/like`, { params: { userId } });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('unlikeComment error', e);
    throw e;
  }
}

// Return array of comment ids that the user has liked for a post
export async function getLikedComments(postId: string | number, userId: number): Promise<number[]> {
  try {
    const resp = await client.get(`/video/${postId}/liked-comments`, { params: { userId } });
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    if (!payload) return [];
    if (Array.isArray(payload)) {
      // payload items include comment relation under `comment`
      return payload.map((p: any) => {
        const cid = p.comment?.Id ?? p.comment?.id ?? p.Comment_id ?? p.Comment?.Id ?? null;
        return cid != null ? Number(cid) : null;
      }).filter((n: any) => n != null) as number[];
    }
    return [];
  } catch (e) {
    console.warn('getLikedComments error', e);
    return [];
  }
}

// Notification APIs
export async function createNotification(userId: number, title: string, actorId?: number) {
  try {
    const body: any = { userId, title };
    if (actorId !== undefined && actorId !== null) body.actorId = actorId;
    const resp = await client.post('/video/notification', body);
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('createNotification error', e);
    throw e;
  }
}

export async function deleteNotification(userId: number, notificationId: number) {
  try {
    const resp = await client.delete('/video/notification', { params: { userId, notificationId } });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('deleteNotification error', e);
    throw e;
  }
}

// Delete a post. Caller must pass userId to authorize deletion (only owner can delete).
export async function deletePost(postId: string | number, userId: number) {
  try {
    const resp = await client.delete(`/video/${postId}`, { params: { userId } });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('deletePost error', e);
    throw e;
  }
}

export async function getNotifications(userId: number, limit = 50, unreadOnly = false) {
  try {
    const params: any = { userId };
    if (limit) params.limit = limit;
    if (unreadOnly !== undefined) params.unread = unreadOnly ? 'true' : 'false';
    const resp = await client.get('/video/notifications', { params });
    const payload = resp.data && resp.data.data ? resp.data.data : resp.data;
    if (!payload) return [];
    return Array.isArray(payload) ? payload : [payload];
  } catch (e) {
    console.warn('getNotifications error', e);
    return [];
  }
}

// Upload a new video post using multipart/form-data
export async function uploadVideo(options: {
  userId: number;
  title: string;
  content: string;
  mode: string; // 'public' | 'friends' | 'private'
  file: { uri: string; name?: string; type?: string };
}) {
  try {
    const form = new FormData();
    form.append('userId', String(options.userId));
    form.append('title', options.title ?? '');
    form.append('content', options.content ?? '');
    form.append('mode', options.mode ?? 'public');
    form.append('video', {
      // React Native FormData file shape
      uri: options.file.uri,
      name: options.file.name || 'upload.mp4',
      type: options.file.type || 'video/mp4',
    } as any);

    const resp = await client.post('/video/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      maxBodyLength: Infinity,
    });
    return resp.data && resp.data.data ? resp.data.data : resp.data;
  } catch (e) {
    console.warn('uploadVideo error', e);
    throw e;
  }
}

// Map an API video payload into VideoItem
export async function mapApiToVideoItemAsync(payload: any): Promise<VideoItem> {
  const videoUrl = payload.Video ? ensureAbsolute(payload.Video) : (payload.videoUrl ? ensureAbsolute(payload.videoUrl) : '');
  const avatarUrlFromPayload = payload.Avatar ? ensureAbsolute(payload.Avatar) : (payload.account?.Avatar ? ensureAbsolute(payload.account.Avatar) : '');
  const thumbRaw = payload.Thumbnail ?? payload.thumbnail ?? payload.Thumb ?? payload.thumb ?? payload.Image ?? payload.image ?? payload.Cover ?? payload.cover ?? payload.Poster ?? payload.poster ?? null;
  const thumbUrl = thumbRaw ? ensureAbsolute(String(thumbRaw)) : '';

  // Try to get current user info if uploader info missing
  let enrichedName: string | undefined;
  let enrichedAvatar: string | undefined;
  try {
    if (!payload.Fullname && !payload.fullname && !payload.account?.Fullname && !payload.account?.User_name) {
      const me = await cacheService.getUserData();
      enrichedName = me?.fullname || me?.username || undefined;
      if (me?.avatar) {
        enrichedAvatar = String(me.avatar).startsWith('http') ? me.avatar : API_BASE_URL + String(me.avatar);
      }
    }
  } catch { /* ignore */ }

  return {
    id: String(payload.Id ?? payload.id ?? ''),
    user: ({
      name: payload.Fullname ?? payload.fullname ?? payload.account?.Fullname ?? payload.account?.User_name ?? enrichedName ?? 'Người dùng',
      avatar: avatarUrlFromPayload || enrichedAvatar,
      id: payload.User_id ?? payload.Id_account ?? payload.IdAccount ?? payload.account?.Id ?? payload.account?.Id_account ?? undefined,
      verified: true,
    } as any),
    description: payload.Title ?? payload.title ?? payload.Content ?? payload.content ?? '',
    hashtag: payload.Content ?? payload.content ?? undefined,
    likes: String(payload.Heart_count ?? payload.heart_count ?? 0),
    comments: String(payload.Comment_count ?? payload.comment_count ?? 0),
    shares: String(payload.Shares ?? payload.shares ?? 0),
    videoUrl,
    thumbnail: thumbUrl || avatarUrlFromPayload || undefined,
  };
}