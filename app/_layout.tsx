import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

// Disable console output to terminal (log, warn, error, info, debug)
// Replaces console methods with no-ops to prevent terminal spam.
// Adjust or remove this if you need logs during debugging.
if (typeof console !== 'undefined') {
  ['log', 'warn', 'error', 'info', 'debug'].forEach((m) => {
    try {
      (console as any)[m] = () => {};
    } catch (_e) {}
  });
}

import { AppThemeProvider, useAppTheme } from '@/contexts/AppThemeContext';
import { ChatProvider } from '@/contexts/ChatContext';
import { NotificationProvider } from '@/contexts/NotificationContext';
import { cacheService } from '@/services/cache.service';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { UserProvider } from '../context/UserContext';

function AppStack() {
  const { resolvedTheme } = useAppTheme();
  const segments = useSegments();
  const router = useRouter();

  // Check authentication status and redirect if needed
  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        const isLoggedIn = await cacheService.isUserLoggedIn();
        const user = await cacheService.getUserData();
        const needsFirstLoginChange = isLoggedIn && user?.firstlogin === true;
        const inAuthGroup = segments[0] === '(auth)';
        const onFirstLoginScreen = segments.length > 1 && segments[1] === 'first-login-change-password';

        if (needsFirstLoginChange) {
          // Force stay on first-login screen until password changed
            if (!onFirstLoginScreen) {
              router.replace('/(auth)/first-login-change-password');
            }
        } else if (isLoggedIn && inAuthGroup && !onFirstLoginScreen) {
            // Logged in and not needing first login change but still in auth group -> go home
            router.replace('/(tabs)/home');
        } else if (!isLoggedIn && !inAuthGroup) {
            router.replace('/(auth)/login');
        }
      } catch (error) {
        console.error('Error checking auth status:', error);
        // On error, redirect to login for safety
        if (segments[0] !== '(auth)') {
          router.replace('/(auth)/login');
        }
      }
    };

    checkAuthStatus();
  }, [segments]);

  return (
    <>
      <ThemeProvider value={resolvedTheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/forgot-password" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/register" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/first-login-change-password" options={{ headerShown: false }} />
          {/* Explicitly hide header for match detail route to avoid default white title bar */}
          <Stack.Screen name="match/[id]" options={{ headerShown: false }} />
          {/* Also handle the case when route is mounted under the (tabs) group */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="+not-found" options={{ headerShown: false }} />
        </Stack>
      </ThemeProvider>
      <StatusBar style="auto" />
    </>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  if (!loaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <NotificationProvider>
          <ChatProvider>
            <UserProvider>
              <AppStack />
            </UserProvider>
          </ChatProvider>
        </NotificationProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}