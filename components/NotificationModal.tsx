import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  SafeAreaView,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { markNotificationAsRead, markAllNotificationsAsRead, NotificationItem, API_BASE_URL } from '../services/api.service';
import { cacheService } from '../services/cache.service';
import { useNotificationContext } from '../contexts/NotificationContext';

interface NotificationModalProps {
  visible: boolean;
  onClose: () => void;
}

const getNotificationIcon = (title: string) => {
  if (title.includes('thích bài viết') || title.includes('đã thích')) {
    return 'heart';
  } else if (title.includes('bình luận') || title.includes('comment')) {
    return 'chatbubble';
  } else if (title.includes('trả lời bình luận') || title.includes('đã trả lời')) {
    return 'chatbubble-ellipses';
  } else if (title.includes('theo dõi') || title.includes('follow')) {
    return 'person-add';
  } else if (title.includes('đăng bài')) {
    return 'document-text';
  }
  return 'notifications';
};

const getNotificationColor = (title: string) => {
  if (title.includes('thích bài viết') || title.includes('đã thích')) {
    return '#ff6b6b';
  } else if (title.includes('bình luận') || title.includes('comment')) {
    return '#4ecdc4';
  } else if (title.includes('trả lời bình luận') || title.includes('đã trả lời')) {
    return '#ffa726';
  } else if (title.includes('theo dõi') || title.includes('follow')) {
    return '#45b7d1';
  } else if (title.includes('đăng bài')) {
    return '#6bbe92';
  }
  return '#6bbe92';
};

const formatTimeAgo = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
  
  if (diffInMinutes < 1) {
    return 'Vừa xong';
  } else if (diffInMinutes < 60) {
    return `${diffInMinutes} phút trước`;
  } else if (diffInMinutes < 1440) {
    return `${Math.floor(diffInMinutes / 60)} giờ trước`;
  } else {
    return `${Math.floor(diffInMinutes / 1440)} ngày trước`;
  }
};

export default function NotificationModal({ visible, onClose }: NotificationModalProps) {
  const { notifications, loadNotifications, markAsRead, markAllAsRead: contextMarkAllAsRead } = useNotificationContext();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  };

  const handleMarkAsRead = async (notificationId: number) => {
    try {
      const userData = await cacheService.getUserData();
      if (!userData?.id) return;

      await markNotificationAsRead(notificationId, userData.id);
      markAsRead(notificationId);
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const userData = await cacheService.getUserData();
      if (!userData?.id) return;

      setLoading(true);
      const response = await markAllNotificationsAsRead(userData.id);
      if (response.success) {
        contextMarkAllAsRead();
        Alert.alert('Thành công', 'Đã đánh dấu tất cả thông báo là đã đọc');
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      Alert.alert('Lỗi', 'Không thể đánh dấu tất cả thông báo');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      loadNotifications();
    }
  }, [visible]);

  const renderNotification = (notification: NotificationItem) => (
    <TouchableOpacity
      key={notification.Id}
      style={{
        flexDirection: 'row',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: notification.Is_read ? 'transparent' : '#f8f9fa',
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
      }}
      activeOpacity={0.7}
      onPress={() => handleMarkAsRead(notification.Id)}
    >
      {/* Avatar */}
      <View style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#e9ecef',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
        position: 'relative',
      }}>
        {notification.actor?.Avatar ? (
          <Image
            source={{ uri: notification.actor.Avatar }}
            style={{ width: 48, height: 48, borderRadius: 24 }}
            resizeMode="cover"
          />
        ) : (
          <Text style={{
            color: '#6bbe92',
            fontWeight: '600',
            fontSize: 16,
          }}>
            {notification.actor?.Fullname?.charAt(0).toUpperCase() || 
             notification.Title.charAt(0).toUpperCase()}
          </Text>
        )}
        
        {/* Notification type icon */}
        <View style={{
          position: 'absolute',
          bottom: -2,
          right: -2,
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: getNotificationColor(notification.Title),
          justifyContent: 'center',
          alignItems: 'center',
          borderWidth: 2,
          borderColor: 'white',
        }}>
          <Ionicons
            name={getNotificationIcon(notification.Title) as any}
            size={12}
            color="white"
          />
        </View>
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        <Text style={{
          fontSize: 14,
          color: '#333',
          lineHeight: 20,
          marginBottom: 4,
        }}>
          {notification.Title}
        </Text>
        <Text style={{
          fontSize: 12,
          color: '#999',
        }}>
          {formatTimeAgo(notification.CreateAt)}
        </Text>
      </View>

      {/* Unread indicator */}
      {!notification.Is_read && (
        <View style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: '#6bbe92',
          marginLeft: 8,
          alignSelf: 'center',
        }} />
      )}
    </TouchableOpacity>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
        {/* Header */}
        <LinearGradient
          colors={['#6bbe92', '#7ed08f']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: '#e1e1e1',
          }}
        >
          <TouchableOpacity
            onPress={onClose}
            style={{
              padding: 8,
              marginRight: 8,
            }}
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          
          <Text style={{
            flex: 1,
            fontSize: 20,
            fontWeight: '600',
            color: 'white',
            textAlign: 'center',
          }}>
            Thông báo
          </Text>

          <TouchableOpacity
            onPress={handleMarkAllAsRead}
            disabled={loading}
            style={{
              padding: 8,
            }}
          >
            <Ionicons name="checkmark-done" size={24} color="white" />
          </TouchableOpacity>
        </LinearGradient>

        {/* Notifications List */}
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        >
          {notifications.length > 0 ? (
            notifications.map(renderNotification)
          ) : (
            <View style={{
              flex: 1,
              justifyContent: 'center',
              alignItems: 'center',
              paddingTop: 100,
            }}>
              <Ionicons name="notifications-off" size={64} color="#ccc" />
              <Text style={{
                fontSize: 16,
                color: '#999',
                marginTop: 16,
              }}>
                Chưa có thông báo nào
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
