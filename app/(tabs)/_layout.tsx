import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/HapticTab';
import { IconSymbol } from '@/components/ui/IconSymbol';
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
          height: 70, // Tăng chiều cao tab bar
          paddingBottom: 8, // Thêm padding bottom
          paddingTop: 8, // Thêm padding top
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
