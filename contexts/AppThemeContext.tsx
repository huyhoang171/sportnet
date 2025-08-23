import { cacheService, ThemeSettings } from '@/services/cache.service';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ColorSchemeName, useColorScheme } from 'react-native';

export type AppThemeMode = 'system' | 'light' | 'dark';
export type PrimaryColorKey = 'green' | 'blue' | 'violet';

type AppThemeContextValue = {
  appTheme: AppThemeMode;
  setAppTheme: (m: AppThemeMode) => void;
  primaryColor: PrimaryColorKey;
  setPrimaryColor: (c: PrimaryColorKey) => void;
  resolvedTheme: Exclude<ColorSchemeName, 'no-preference'> | 'light';
};

const AppThemeContext = createContext<AppThemeContextValue | undefined>(undefined);

export const AppThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [appTheme, setAppTheme] = useState<AppThemeMode>('system');
  const [primaryColor, setPrimaryColor] = useState<PrimaryColorKey>('green');

  // Load cached theme settings on mount
  useEffect(() => {
    const loadCachedSettings = async () => {
      try {
        const cachedSettings = await cacheService.getThemeSettings();
        if (cachedSettings) {
          setAppTheme(cachedSettings.appTheme);
          setPrimaryColor(cachedSettings.primaryColor);
        }
      } catch (error) {
        console.error('Error loading cached theme settings:', error);
      }
    };

    loadCachedSettings();
  }, []);

  // Save theme settings to cache when they change
  const handleSetAppTheme = async (theme: AppThemeMode) => {
    setAppTheme(theme);
    try {
      const currentSettings = await cacheService.getThemeSettings();
      const updatedSettings: ThemeSettings = {
        appTheme: theme,
        primaryColor: currentSettings?.primaryColor || 'green'
      };
      await cacheService.saveThemeSettings(updatedSettings);
    } catch (error) {
      console.error('Error saving theme settings to cache:', error);
    }
  };

  const handleSetPrimaryColor = async (color: PrimaryColorKey) => {
    setPrimaryColor(color);
    try {
      const currentSettings = await cacheService.getThemeSettings();
      const updatedSettings: ThemeSettings = {
        appTheme: currentSettings?.appTheme || 'system',
        primaryColor: color
      };
      await cacheService.saveThemeSettings(updatedSettings);
    } catch (error) {
      console.error('Error saving theme settings to cache:', error);
    }
  };

  const resolvedTheme: 'light' | 'dark' = useMemo(() => {
    if (appTheme === 'system') {
      return systemScheme === 'dark' ? 'dark' : 'light';
    }
    return appTheme;
  }, [appTheme, systemScheme]);

  const value = useMemo(
    () => ({ 
      appTheme, 
      setAppTheme: handleSetAppTheme, 
      primaryColor, 
      setPrimaryColor: handleSetPrimaryColor, 
      resolvedTheme 
    }),
    [appTheme, primaryColor, resolvedTheme]
  );

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
};

export function useAppTheme() {
  const ctx = useContext(AppThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used within AppThemeProvider');
  return ctx;
}
