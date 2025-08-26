
import axios from 'axios';
import { cacheService } from './cache.service';

export const API_BASE_URL = 'https://fed9638e8003.ngrok-free.app'; // For Android emulator
// const API_BASE_URL = 'http://localhost:3000'; // For iOS simulator
// const API_BASE_URL = 'http://192.168.x.x:3000'; // For physical device (replace with your computer's IP)

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

export interface LoginResponse {
  success: boolean;
  message: string;
  username?: string;
  email?: string;
  userid?: number; 
  fullname?: string;
  role?: string; 
  story?:string;
  avatar?: string;
}

export const checkLogin = async (username: string, password: string): Promise<LoginResponse> => {
  const response = await api.post('/auth/login', { username, password });
  const data: LoginResponse = response.data;
  data.avatar = API_BASE_URL + data.avatar;
  if (data.success) {
    await cacheService.saveUserData({
      id: data.userid ?? undefined,
      username: data.username || '',
      email: data.email || '',
      fullname: data.fullname || '',
      role: data.role || '',
      avatar: data.avatar || '',
      story: data.story || '',
      isLoggedIn: true,
    });

  }
  return data;
};

export const registerUser = async (data: { username: string; email: string; password: string ;role:string}): Promise<{ success: boolean; message: string }> => {
  const response = await api.post('/auth/register', data);
  return response.data;
};

export const forgotPassword = async (email: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post('/auth/forgot-password', { email });
  return response.data;
};

export const updateFullname = async (userId: number, fullName: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post(`/profile/update-fullname`, { userId, fullName });
  return response.data;
};

export const updatePassword = async (userId: number, oldPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post(`/profile/update-password`, { userId,oldPassword, newPassword });
  return response.data;
};

export const updateStory = async (userId: number, story: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post(`/profile/update-story`, { userId,story });
  return response.data;
};

export const uploadAvatar = async (userId: number, avatarUri: string): Promise<{ success: boolean; message: string; avatarUrl?: string }> => {
  const formData = new FormData();
  formData.append('userId', String(userId));
  const fileName = avatarUri.split('/').pop() || `avatar_${Date.now()}.jpg`;
  const fileType = fileName.endsWith('.png') ? 'image/png' : 'image/jpeg';
  formData.append('file', {
    uri: avatarUri,
    name: fileName,
    type: fileType,
  } as any);
  const res = await fetch(`${API_BASE_URL}/profile/upload-avatar`, {
    method: 'POST',
    headers: {
      'Content-Type': 'multipart/form-data',
      'Accept': 'application/json',
    },
    body: formData,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || 'Upload avatar failed');
  }
  return await res.json();
};

export interface ChatMessage {
  id: number;
  content: string;
  senderId: number;
  receiverId: number;
  createdAt: string;
  status?: boolean;
  sender?: { Id: number; User_name: string; Avatar?: string };
  receiver?: { Id: number; User_name: string; Avatar?: string };
}

export interface FollowingItem {
  Id: number;
  User_name: string;
  Avatar?: string;
}

export interface UserInfo {
  Id: number;
  User_name: string;
  Avatar?: string;
}

export interface UserFollow{
  numberfollower : number ;
  numberfollowing : number;
}
// Normalize server message shapes to ChatMessage
export function normalizeRawMessage(raw: any): ChatMessage {
  const id = Number(raw.Id ?? raw.id ?? raw.Id_message ?? 0);
  const senderId = Number(raw.Sender_id ?? raw.senderId ?? raw.sender?.Id ?? raw.sender?.id ?? 0);
  const receiverId = Number(raw.Receiver_id ?? raw.receiverId ?? raw.receiver?.Id ?? raw.receiver?.id ?? 0);
  const content = raw.Content ?? raw.content ?? raw.Message ?? '';
  const createdAt = raw.CreateAt ?? raw.createdAt ?? raw.Create_at ?? raw.CreateAt ?? '';
  const sender = raw.sender ? { Id: Number(raw.sender.Id ?? raw.sender.id ?? raw.senderId ?? 0), User_name: raw.sender.User_name ?? raw.sender.username ?? raw.sender.UserName ?? '', Avatar: raw.sender.Avatar ?? raw.sender.avatar ?? '' } : undefined;
  const receiver = raw.receiver ? { Id: Number(raw.receiver.Id ?? raw.receiver.id ?? raw.receiverId ?? 0), User_name: raw.receiver.User_name ?? raw.receiver.username ?? raw.receiver.UserName ?? '', Avatar: raw.receiver.Avatar ?? raw.receiver.avatar ?? '' } : undefined;
  return {
    id,
    content,
    senderId,
    receiverId,
  createdAt: String(createdAt),
  status: raw.Status ?? raw.status ?? undefined,
  sender,
  receiver,
  ...(raw.tempId ?? raw.TempId ?? raw.temp_id ? { tempId: raw.tempId ?? raw.TempId ?? raw.temp_id } : {}),
  };
}

export const getChatHistory = async (userId: number): Promise<ChatMessage[]> => {
  const response = await api.get(`/chat/history`, { params: { userId } });
  const raw = response.data as any[];
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeRawMessage);
};

export const updateMessageStatus = async (userId: number, otherId: number): Promise<boolean> => {
  try {
    const response = await api.post(`/chat/updateStatus`, { userId, otherId });
    // Server trả true/false hoặc { success: true }
    const data = response.data;
    if (data === true) return true;
    if (data && typeof data === 'object' && ('success' in data)) return !!(data as any).success;
    return false;
  } catch (error) {
    console.error('Failed to call updateMessageStatus:', error);
    return false;
  }
};

export const getFollowing = async (userId: number): Promise<FollowingItem[]> => {
  const response = await api.get('/chat/following', { params: { userId } });
  return response.data as FollowingItem[];
};

export const getUserInfo = async (userId: number): Promise<UserInfo | null> => {
  try {
    const response = await api.get(`/chat/user-info`, { params: { userId } });
    return response.data as UserInfo;
  } catch (error) {
    console.error('Failed to get user info:', error);
    return null;
  }
};

export const getConversation = async (userId: number, otherId: number): Promise<ChatMessage[]> => {
  try {
    const response = await api.get(`/chat/conversation`, { 
      params: { userId, otherId } 
    });
  const raw = response.data as any[];
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeRawMessage);
  } catch (error) {
    console.error('Failed to get conversation:', error);
    return [];
  }
};

export const sendMessage = async (senderId: number, receiverId: number, content: string): Promise<ChatMessage | null> => {
  try {
    const response = await api.post('/chat/send-message', {
      senderId,
      receiverId,
      content
    });
  const raw = response.data;
  if (!raw) return null;
  return normalizeRawMessage(raw);
  } catch (error) {
    console.error('Failed to send message:', error);
    return null;
  }
};

export const getnumberfollow = async (userId: number): Promise<UserFollow> => {
  try {
    const response = await api.get(`/profile/getnumberfollow`, { params: { userId } });
    
    return response.data  as UserFollow || { numberfollower: 0, numberfollowing: 0 } as UserFollow;

  } catch (error) {
    console.error('Failed to get following count:', error);
    return { numberfollower: 0, numberfollowing: 0 } as UserFollow;
  }
};
