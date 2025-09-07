import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React, { useMemo } from 'react';

import { HapticTab } from '@/components/HapticTab';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { useAppTheme } from '@/contexts/AppThemeContext';
import { TabRefreshProvider, useTabRefresh } from '@/contexts/TabRefreshContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { LinearGradient } from 'expo-linear-gradient';

function TabLayoutContent() {
  const colorScheme = useColorScheme();
  const { primaryColor } = useAppTheme();
  const { homeTabRefreshRef } = useTabRefresh();

  const gradient = useMemo(() => {
    switch (primaryColor) {
      case 'blue':
        return ['#4e8cff', '#6aa8ff'] as const;
      case 'violet':
        return ['#8c7ae6', '#a698f0'] as const;
      default:
        return ['#6bbe92', '#7ed08f'] as const;
    }
  }, [primaryColor]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
        },
        tabBarBackground: () => (
          <LinearGradient
            colors={gradient as any}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1 }}
          />
        ),
        tabBarActiveTintColor: '#ffffff',
        tabBarInactiveTintColor: 'rgba(255,255,255,0.75)'
      }}
    >
      <Tabs.Screen
        name="home/index"
        options={{
          title: 'Trang chủ',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="house.fill" color={color} />
          ),
        }}
        listeners={{
          tabPress: (e) => {
            // Trigger refresh when home tab is pressed
            console.log('🏠 Home tab pressed - Triggering refresh...');
            if (homeTabRefreshRef.current) {
              homeTabRefreshRef.current();
            }
          },
        }}
      />
      <Tabs.Screen
        name="schedule/index"
        options={{
          title: 'Lịch thi đấu',
          tabBarIcon: ({ color }) => (
            <Ionicons name="calendar-outline" size={28} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="booking/index"
        options={{
          title: 'Đặt sân',
          tabBarIcon: ({ color }) => (
            <Ionicons size={28} name="location-outline" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="video/index"
        options={{
          title: 'Video',
          tabBarIcon: ({ color }) => (
            <Ionicons size={28} name="play-circle-outline" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="video/CommentUI"
        options={{
          headerShown: false,
          tabBarIcon: () => null,
          href: null,
        }}
      />
      <Tabs.Screen
        name="profile/index"
        options={{
          title: 'Hồ sơ',
          tabBarIcon: ({ color }) => (
            <Ionicons size={28} name="person-circle-outline" color={color} />
          ),
        }}
      />
      {/** Extra safety: hide any nested legacy profile/booking routes from tab bar */}
      <Tabs.Screen
        name="profile/booking"
        options={{ headerShown: false, tabBarIcon: () => null, href: null }}
      />
      <Tabs.Screen
        name="profile/booking/index"
        options={{ headerShown: false, tabBarIcon: () => null, href: null }}
      />
      <Tabs.Screen
        name="profile/booking/[id]"
        options={{ headerShown: false, tabBarIcon: () => null, href: null }}
      />
      {/** Hide profile detail dynamic route from tab bar */}
      <Tabs.Screen
        name="profile/[id]"
        options={{
          headerShown: false,
          tabBarIcon: () => null,
          href: null,
        }}
      />
      <Tabs.Screen
        name="video/search"
        options={{
          headerShown: false,
          tabBarIcon: () => null,
          href: null,
        }}
      />
      <Tabs.Screen
        name="video/[userId]"
        options={{
          headerShown: false,
          tabBarIcon: () => null,
          href: null,
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  return (
    <TabRefreshProvider>
      <TabLayoutContent />
    </TabRefreshProvider>
  );
}
