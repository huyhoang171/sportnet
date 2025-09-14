import React from 'react';
import { Text, View } from 'react-native';
import { useChatContext } from '../contexts/ChatContext';

interface ChatNotificationBadgeProps {
  style?: any;
  textStyle?: any;
  showWhenNoUnread?: boolean;
}

export const ChatNotificationBadge = ({ 
  style, 
  textStyle, 
  showWhenNoUnread = false 
}: ChatNotificationBadgeProps) => {
  const { hasUnreadChats } = useChatContext();

  // Only show badge if there are unread chats (or forced to show)
  if (!showWhenNoUnread && !hasUnreadChats) {
    return null;
  }

  return (
    <View
      style={[
        {
          backgroundColor: '#ff3b30',
          borderRadius: 8,        // Small rounded badge
          minWidth: 16,           // Smaller minimum width
          height: 16,             // Smaller height
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: 3,   // Less padding
        },
        style,
      ]}
    >
      <Text
        style={[
          {
            color: 'white',
            fontSize: 9,           // Smaller font
            fontWeight: '600',
            textAlign: 'center',
            lineHeight: 14,        // Adjusted line height
            textAlignVertical: 'center',
          },
          textStyle,
        ]}
      >
        {hasUnreadChats ? '1' : ''}
      </Text>
    </View>
  );
};

// Helper component for status indicator (dot without number)
export const ChatStatusDot = ({ style }: { style?: any }) => {
  const { hasUnreadChats } = useChatContext();

  if (!hasUnreadChats) {
    return null;
  }

  return (
    <View
      style={[
        {
          backgroundColor: '#ff3b30',
          borderRadius: 6,
          width: 12,
          height: 12,
        },
        style,
      ]}
    />
  );
};