
import axios from 'axios';
import { cacheService } from './cache.service';

const API_BASE_URL = 'http://192.168.1.21:3000'; // For Android emulator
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
  console.log('Login response data:', data);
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
    console.log('Rendering avatarUri:', data.avatar);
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

