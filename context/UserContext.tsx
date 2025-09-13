import React, { createContext, useContext, useState, useEffect } from 'react';
import { cacheService, UserData } from '../services/cache.service';

interface UserContextType {
  user: UserData | null;
  isLoading: boolean;
  logout: () => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      setIsLoading(true);
      const userData = await cacheService.getUserData();
      setUser(userData);
      setIsLoading(false);
    };

    loadUser();

    // Lắng nghe sự thay đổi dữ liệu người dùng từ cacheService
    const unsubscribe = cacheService.addUserChangeListener((newUserData) => {
      setUser(newUserData);
    });

    return () => {
      unsubscribe(); // Hủy đăng ký khi component unmount
    };
  }, []);

  const logout = async () => {
    await cacheService.clearUserData();
    setUser(null);
  };

  return (
    <UserContext.Provider value={{ user, isLoading, logout }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): UserContextType => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};
