import { useState, useEffect, useRef } from 'react';
import { getUserNotifications, getUnreadNotificationCount, NotificationItem } from '../services/api.service';
import { cacheService } from '../services/cache.service';

export const useNotifications = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef<number | null>(null);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const userData = await cacheService.getUserData();
      if (!userData?.id) {
        console.error('No user data found');
        return;
      }

      // Load notifications
      const notificationsResponse = await getUserNotifications(userData.id);
      if (notificationsResponse.success && notificationsResponse.data) {
        setNotifications(notificationsResponse.data);
      }

      // Load unread count
      const unreadResponse = await getUnreadNotificationCount(userData.id);
      if (unreadResponse.success && unreadResponse.data) {
        setUnreadCount(unreadResponse.data.count);
      }
    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const startPolling = () => {
    // Initial load
    loadNotifications();
    
    // Poll every 30 seconds for new notifications
    intervalRef.current = setInterval(() => {
      loadNotifications();
    }, 30000);
  };

  const stopPolling = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const markAsRead = (notificationId: number) => {
    setNotifications(prev => prev.map(notif => 
      notif.Id === notificationId ? { ...notif, Is_read: true } : notif
    ));
    
    // Update unread count
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(notif => ({ ...notif, Is_read: true })));
    setUnreadCount(0);
  };

  useEffect(() => {
    startPolling();
    
    return () => {
      stopPolling();
    };
  }, []);

  return {
    notifications,
    unreadCount,
    loading,
    loadNotifications,
    markAsRead,
    markAllAsRead,
    startPolling,
    stopPolling,
  };
};
