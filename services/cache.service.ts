import AsyncStorage from '@react-native-async-storage/async-storage';

// Cache keys
export const CACHE_KEYS = {
  USER_DATA: 'user_data',
  USER_SETTINGS: 'user_settings',
  THEME_SETTINGS: 'theme_settings',
  APP_DATA: 'app_data',
  CACHED_RESPONSES: 'cached_responses',
} as const;

// User data interface
export interface UserData {
  id?: number;
  username: string;
  email?: string;
  fullname?: string;
  role?: string;
  avatar?: string;
  token?: string;
  isLoggedIn: boolean;
  lastLogin?: string;
  story?: string;
  phone?: string; // Added phone field
}

// User settings interface
export interface UserSettings {
  privacy: {
    isPrivate: boolean;
    hideCounts: boolean;
    allowMessages: boolean;
    showActivity: boolean;
  };
  notifications: {
    push: boolean;
    email: boolean;
    sound: boolean;
  };
  language: 'vi' | 'en';
  fontSize: 'small' | 'normal' | 'large';
}

// Theme settings interface
export interface ThemeSettings {
  appTheme: 'system' | 'light' | 'dark';
  primaryColor: 'green' | 'blue' | 'violet';
}

// Cache service class
class CacheService {
  // Simple listeners to notify on user changes (login/logout/switch)
  private userChangeListeners = new Set<(user: UserData | null) => void>();

  addUserChangeListener(listener: (user: UserData | null) => void): () => void {
    this.userChangeListeners.add(listener);
    // Return unsubscribe function
    return () => {
      this.userChangeListeners.delete(listener);
    };
  }

  private notifyUserChange(user: UserData | null) {
    try {
      this.userChangeListeners.forEach((cb) => {
        try { cb(user); } catch (e) { console.warn('User change listener error:', e); }
      });
    } catch (e) {
      console.warn('Notify user change error:', e);
    }
  }
  // User data methods
  async saveUserData(userData: UserData): Promise<void> {
    try {
      await AsyncStorage.setItem(CACHE_KEYS.USER_DATA, JSON.stringify(userData));
      console.log('User data saved to cache');
      const cachedUser = await this.getUserData();
      console.log('User data in cache:', cachedUser);
      // Notify subscribers that user has changed (login or update)
      this.notifyUserChange(cachedUser);
    } catch (error) {
      console.error('Error saving user data:', error);
    }
  }

  async getUserData(): Promise<UserData | null> {
    try {
      const data = await AsyncStorage.getItem(CACHE_KEYS.USER_DATA);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting user data:', error);
      return null;
    }
  }

  // Alias for getUserData - for consistency with API calls
  async getCurrentUser(): Promise<UserData | null> {
    return this.getUserData();
  }

  async updateUserData(updates: Partial<UserData>): Promise<void> {
    try {
      const currentData = await this.getUserData();
      if (currentData) {
        const updatedData = { ...currentData, ...updates };
        await this.saveUserData(updatedData);
      }
    } catch (error) {
      console.error('Error updating user data:', error);
    }
  }

  async clearUserData(): Promise<void> {
    try {
      await AsyncStorage.removeItem(CACHE_KEYS.USER_DATA);
      console.log('User data cleared from cache');
  // Notify subscribers that user has been cleared (logout)
  this.notifyUserChange(null);
    } catch (error) {
      console.error('Error clearing user data:', error);
    }
  }

  // User settings methods
  async saveUserSettings(settings: UserSettings): Promise<void> {
    try {
      await AsyncStorage.setItem(CACHE_KEYS.USER_SETTINGS, JSON.stringify(settings));
      console.log('User settings saved to cache');
    } catch (error) {
      console.error('Error saving user settings:', error);
    }
  }

  async getUserSettings(): Promise<UserSettings | null> {
    try {
      const data = await AsyncStorage.getItem(CACHE_KEYS.USER_SETTINGS);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting user settings:', error);
      return null;
    }
  }

  async updateUserSettings(updates: Partial<UserSettings>): Promise<void> {
    try {
      const currentSettings = await this.getUserSettings();
      if (currentSettings) {
        const updatedSettings = { ...currentSettings, ...updates };
        await this.saveUserSettings(updatedSettings);
      }
    } catch (error) {
      console.error('Error updating user settings:', error);
    }
  }

  // Theme settings methods
  async saveThemeSettings(settings: ThemeSettings): Promise<void> {
    try {
      await AsyncStorage.setItem(CACHE_KEYS.THEME_SETTINGS, JSON.stringify(settings));
      console.log('Theme settings saved to cache');
    } catch (error) {
      console.error('Error saving theme settings:', error);
    }
  }

  async getThemeSettings(): Promise<ThemeSettings | null> {
    try {
      const data = await AsyncStorage.getItem(CACHE_KEYS.THEME_SETTINGS);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting theme settings:', error);
      return null;
    }
  }

  // Generic cache methods
  async setItem(key: string, value: any): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Error setting cache item ${key}:`, error);
    }
  }

  async getItem<T>(key: string): Promise<T | null> {
    try {
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error(`Error getting cache item ${key}:`, error);
      return null;
    }
  }

  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error(`Error removing cache item ${key}:`, error);
    }
  }

  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.clear();
      console.log('All cache cleared');
    } catch (error) {
      console.error('Error clearing all cache:', error);
    }
  }

  // Cache response data (for offline support)
  async cacheResponse(key: string, data: any, expiryMinutes: number = 60): Promise<void> {
    try {
      const cacheData = {
        data,
        timestamp: Date.now(),
        expiry: Date.now() + (expiryMinutes * 60 * 1000)
      };
      await this.setItem(`${CACHE_KEYS.CACHED_RESPONSES}_${key}`, cacheData);
    } catch (error) {
      console.error('Error caching response:', error);
    }
  }

  async getCachedResponse<T>(key: string): Promise<T | null> {
    try {
      const cacheData = await this.getItem<{
        data: T;
        timestamp: number;
        expiry: number;
      }>(`${CACHE_KEYS.CACHED_RESPONSES}_${key}`);

      if (cacheData && Date.now() < cacheData.expiry) {
        return cacheData.data;
      }
      return null;
    } catch (error) {
      console.error('Error getting cached response:', error);
      return null;
    }
  }

  // Check if user is logged in
  async isUserLoggedIn(): Promise<boolean> {
    try {
      const userData = await this.getUserData();
      return userData?.isLoggedIn || false;
    } catch (error) {
      console.error('Error checking login status:', error);
      return false;
    }
  }

  // Get user token
  async getUserToken(): Promise<string | null> {
    try {
      const userData = await this.getUserData();
      return userData?.token || null;
    } catch (error) {
      console.error('Error getting user token:', error);
      return null;
    }
  }
}

// Export singleton instance
export const cacheService = new CacheService();
export default cacheService;
