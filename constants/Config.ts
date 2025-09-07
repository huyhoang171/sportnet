// ✅ Global configuration constants
//export const API_BASE_URL = 'http://10.10.58.254:3000'; // For Android emulator
// export const API_BASE_URL = 'http://localhost:3000'; // For iOS simulator
// export const API_BASE_URL = 'http://192.168.x.x:3000'; // For physical device (replace with your computer's IP)
import { API_BASE_URL } from "@/services/api.service";
// ✅ Helper function to convert relative URL to absolute
export const getFullUrl = (relativePath: string): string => {
  if (!relativePath) return '';
  
  // If it's already a full URL, return as is
  if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) {
    return relativePath;
  }
  
  // Add base URL for relative paths
  return `${API_BASE_URL}${relativePath.startsWith('/') ? '' : '/'}${relativePath}`;
};

// ✅ Helper function to convert full URL to relative
export const toRelativeUrl = (url: string): string => {
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    // Extract path from full URL
    try {
      const urlObj = new URL(url);
      return urlObj.pathname;
    } catch (e) {
      // If URL parsing fails, try to extract manually
      const match = url.match(/https?:\/\/[^\/]+(.*)$/);
      return match ? match[1] : url;
    }
  }
  return url; // Already relative
};
