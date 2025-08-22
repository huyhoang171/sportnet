import { Tabs } from 'expo-router';
import React from 'react';
import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { HapticTab } from '@/components/HapticTab';
import { IconSymbol } from '@/components/ui/IconSymbol';
import TabBarBackground from '@/components/ui/TabBarBackground';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: '#4CAF50', // nền xanh lá
        },
        tabBarActiveTintColor: 'white',   // icon/text khi chọn
        tabBarInactiveTintColor: '#d0ffd0', // icon/text khi chưa chọn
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
    </Tabs>
  );
}
