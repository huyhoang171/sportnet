import axios from 'axios';

const API_BASE_URL = 'http://192.168.1.7:3000'; // For Android emulator
// const API_BASE_URL = 'http://localhost:3000'; // For iOS simulator
// const API_BASE_URL = 'http://192.168.x.x:3000'; // For physical device (replace with your computer's IP)

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000, // 10 second timeout
});

export interface LoginResponse {
  success: boolean;
  message: string;
  username?: string;
  email?: string;
  userid?: number; 
  fullname?: string;
  role?: string; 
}

export const checkLogin = async (username: string, password: string): Promise<LoginResponse> => {
  // try {
  //   console.log('API call to:', `${API_BASE_URL}/auth/login`);
  //   const response = await api.post('/auth/login', { username, password });
  //   console.log('API response:', response.data);
  //   return response.data;
  // } catch (error: any) {
  //   console.error('API error:', error);
  //   if (error.response) {
  //     console.error('Response data:', error.response.data);
  //     console.error('Response status:', error.response.status);
  //   }
  //   throw error;
  // }
  if( username === 'testuser' && password === 'password123' ) {
    return {
      success: true,
      message: 'Login successful',
      username: 'testuser',
      email: 'testuser@example.com',
    };
  }

  return {
    success: false,
    message: 'Login failed',
  };
};

export const registerUser = async (data: { username: string; email: string; password: string }): Promise<{ success: boolean; message: string }> => {
  const response = await api.post('/auth/register', data);
  return response.data;
};