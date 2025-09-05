import React from 'react';
import { View, Text } from 'react-native';
import { useNotificationContext } from '../contexts/NotificationContext';

interface NotificationBadgeProps {
  style?: any;
  textStyle?: any;
  showZero?: boolean;
}

export const NotificationBadge = ({ style, textStyle, showZero = false }: NotificationBadgeProps) => {
  const { unreadCount } = useNotificationContext();

  if (!showZero && unreadCount === 0) {
    return null;
  }

  return (
    <View
      style={[
        {
          backgroundColor: '#ff3b30',
          borderRadius: 12, // Tăng để bo tròn hoàn hảo hơn
          minWidth: 24,     // Tăng kích thước 
          height: 24,       // Tăng kích thước
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: 6,
        },
        style,
      ]}
    >
      <Text
        style={[
          {
            color: 'white',
            fontSize: 12,
            fontWeight: 'bold',
            textAlign: 'center',
            lineHeight: 16,
            textAlignVertical: 'center',
          },
          textStyle,
        ]}
      >
        {unreadCount > 99 ? '99+' : unreadCount.toString()}
      </Text>
    </View>
  );
};
