
import { NotificationBadge } from '@/components/NotificationBadge';
import NotificationModal from '@/components/NotificationModal';
import PostCard from '@/components/PostCard';
import PostDetailScreen from '@/components/PostDetailScreen';
import VideoDetailScreen from '@/components/VideoDetailScreen';
import { useAppTheme } from '@/contexts/AppThemeContext';
import { checkUserLikedPost, getBookingsByUser, getnumberfollow, getPostsByUserId, likePost, unlikePost, updateFullname, updatePassword, updatePhone, updateStory, uploadAvatar } from '@/services/api.service';
import { cacheService, UserSettings } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as VideoThumbnails from 'expo-video-thumbnails';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import * as apivideo from '../../../services/apivideo';
import { SafeAreaFrameContext } from 'react-native-safe-area-context';
import { set } from 'date-fns';

export default function ProfileScreen() {
  // Add safe-area spacing to avoid top content being hidden under system status bar
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0;
  const [activeTab, setActiveTab] = useState<'activity' | 'schedule' | 'video'>('activity');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  const router = useRouter();
  const [followersCount, setFollowersCount] = useState<number>(0);
  const [followingCount, setFollowingCount] = useState<number>(0);

  const formatCount = (n: number) => {
    if (!n && n !== 0) return '';
    if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}K`;
    return String(n);
  };

  // Theme context (global)
  const { appTheme, setAppTheme, primaryColor, setPrimaryColor, resolvedTheme } = useAppTheme();

  // Derived theme values
  const isDark = resolvedTheme === 'dark';
  const themePalette = useMemo(() => {
    switch (primaryColor) {
      case 'blue':
        return { hex: '#4e8cff', gradient: ['#4e8cff', '#6aa8ff'] as const };
      case 'violet':
        return { hex: '#8c7ae6', gradient: ['#8c7ae6', '#a698f0'] as const };
      default:
        return { hex: '#20b584', gradient: ['#6bbe92', '#7ed08f'] as const };
    }
  }, [primaryColor]);

  // Helpers: extract and log API error
  const extractApiErrorMessage = (error: any): string => {
    try {
      if (error?.response?.data?.message) return String(error.response.data.message);
      if (error?.response?.data?.error) return String(error.response.data.error);
      if (typeof error?.message === 'string') return error.message;
      return 'Lỗi không xác định';
    } catch {
      return 'Lỗi không xác định';
    }
  };

  const logApiError = (action: string, error: any) => {
    const msg = extractApiErrorMessage(error);
    console.error(`[Profile] ${action} failed:`, msg, error?.response?.data || error);
    return msg;
  };

  // Format ISO date/time to a Vietnamese "time ago" string
  const formatTimeAgo = (dateString?: string) => {
    try {
      const input = dateString || new Date().toISOString();
      const now = new Date();
      const d = new Date(input);
      if (isNaN(d.getTime())) return '';
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays > 0) return `${diffDays} ngày trước`;
      if (diffHours > 0) return `${diffHours} giờ trước`;
      if (diffMins > 0) return `${diffMins} phút trước`;
      return 'Vừa xong';
    } catch {
      return '';
    }
  };

  // Profile state (used by header card)
  const [profileName, setProfileName] = useState('');
  const [profileStory, setProfileStory] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [profilePhone, setProfilePhone] = useState('');

  // Edit form state
  const [editFullname, setEditFullname] = useState(profileName);
  const [editStory, setEditStory] = useState(profileStory);
  const [editAvatarUri, setEditAvatarUri] = useState<string | null>(avatarUri);
  const [editPhone, setEditPhone] = useState(profilePhone);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Privacy state
  const [isPrivate, setIsPrivate] = useState(false);
  const [hideCounts, setHideCounts] = useState(false);
  const [allowMessages, setAllowMessages] = useState(true);
  const [showActivity, setShowActivity] = useState(true);

  // Notifications state
  const [notifPush, setNotifPush] = useState(true);
  const [notifEmail, setNotifEmail] = useState(false);
  const [notifSound, setNotifSound] = useState(true);

  // Language & Display state
  const [language, setLanguage] = useState<'vi' | 'en'>('vi');
  const [fontSize, setFontSize] = useState<'small' | 'normal' | 'large'>('normal');

  // Profile posts state
  const [profilePosts, setProfilePosts] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingPosts, setLoadingPosts] = useState(false);
  // Videos state
  const [userVideos, setUserVideos] = useState<any[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [videoModalVisible, setVideoModalVisible] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<any | null>(null);
  // Post detail modal state (like Home)
  const [showPostDetail, setShowPostDetail] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any | null>(null);
  // Keep my user id to properly tag own videos and hide follow button in detail view
  const [myUserId, setMyUserId] = useState<number | null>(null);
  const [profileOwnerId, setProfileOwnerId] = useState<number | null>(null);
  // Bookings state
  const [bookings, setBookings] = useState<Array<{ id: number; date: string; totalPrice: number; status: string; fieldName: string | null }>>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  // Loader for profile posts (reusable)
  const loadProfilePosts = useCallback(async () => {
    try {
      setLoadingPosts(true);
      const userData = await cacheService.getUserData();
      const possibleId = userData?.id ?? (userData as any)?.userid ?? (userData as any)?.userId ?? (userData as any)?.Id;
      const userIdNum = typeof possibleId === 'string' ? parseInt(possibleId, 10) : possibleId;
      console.log('[Profile] loadProfilePosts userId:', userIdNum);
      if (userIdNum && !isNaN(userIdNum)) {
        const res = await getPostsByUserId(Number(userIdNum));
        if (res && res.success && Array.isArray(res.data)) {
          // ✅ Check like status for each post
          const postsWithLikeStatus = await Promise.all(
            res.data.map(async (post) => {
              try {
                const postId = post.Id || post.id;
                const likeResponse = await checkUserLikedPost(Number(postId), userIdNum);
                const isLiked = likeResponse?.success && likeResponse?.data?.hasLiked ? true : false;

                console.log(`[Profile] Post ${postId} like status:`, { isLiked });

                return {
                  ...post,
                  isLiked: isLiked
                };
              } catch (error) {
                console.error(`[Profile] Error checking like status for post ${post.Id || post.id}:`, error);
                return {
                  ...post,
                  isLiked: false
                };
              }
            })
          );

          setProfilePosts(postsWithLikeStatus);
        } else {
          setProfilePosts([]);
        }
      } else {
        setProfilePosts([]);
      }
    } catch (error) {
      console.error('Error loading profile posts:', error);
      setProfilePosts([]);
    } finally {
      setLoadingPosts(false);
      setRefreshing(false);
    }
  }, []);

  // Like handling callbacks
  const handleLikesUpdated = useCallback(async (postId: string, newLikesCount: number, isLiked: boolean) => {
    try {
      console.log(`[Profile] handleLikesUpdated called:`, { postId, newLikesCount, isLiked });

      // Update the post in the posts array
      setProfilePosts(prevPosts =>
        prevPosts.map(post => {
          if ((post.Id || post.id) === postId) {
            return {
              ...post,
              Heart_count: newLikesCount,
              heart_count: newLikesCount,
              like_count: newLikesCount,
              Like_count: newLikesCount,
              likes: newLikesCount,
              Likes: newLikesCount,
              likeCount: newLikesCount,
              LikeCount: newLikesCount,
              totalLikes: newLikesCount,
              TotalLikes: newLikesCount,
              isLiked: isLiked
            };
          }
          return post;
        })
      );

      // Also update the selected post if it's the same one
      if (selectedPost && (selectedPost.id === postId)) {
        setSelectedPost((prev: any) => prev ? { ...prev, likes: newLikesCount, isLiked } : null);
      }
    } catch (error) {
      console.error('Error updating likes in profile posts:', error);
    }
  }, [selectedPost]);

  const handleLikesUpdatedFromDetail = useCallback(async (postId: string, newLikesCount: number, isLiked: boolean) => {
    try {
      console.log(`[Profile] handleLikesUpdatedFromDetail called:`, { postId, newLikesCount, isLiked });

      // Update the post in the posts array
      setProfilePosts(prevPosts =>
        prevPosts.map(post => {
          if ((post.Id || post.id) === postId) {
            return {
              ...post,
              Heart_count: newLikesCount,
              heart_count: newLikesCount,
              like_count: newLikesCount,
              Like_count: newLikesCount,
              likes: newLikesCount,
              Likes: newLikesCount,
              likeCount: newLikesCount,
              LikeCount: newLikesCount,
              totalLikes: newLikesCount,
              TotalLikes: newLikesCount,
              isLiked: isLiked
            };
          }
          return post;
        })
      );
    } catch (error) {
      console.error('Error updating likes from detail in profile posts:', error);
    }
  }, []);

  // Fetch user's videos when opening Video tab (apply same thumbnail logic as UserProfileScreen)
  const loadUserVideos = useCallback(async () => {
    try {
      setLoadingVideos(true);
      const userData = await cacheService.getUserData();
      const uidRaw = userData?.id ?? (userData as any)?.userid ?? (userData as any)?.userId ?? (userData as any)?.Id;
      const uid = typeof uidRaw === 'string' ? parseInt(uidRaw, 10) : uidRaw;
      if (!uid || isNaN(uid)) {
        setUserVideos([]);
        return;
      }
      // record which user's profile/videos we're loading
      setProfileOwnerId(uid);
      const prof = await apivideo.getUserProfile(uid, uid);
      const vids = Array.isArray((prof as any)?.videos) ? (prof as any).videos : [];

      // On Android, skip client-side thumbnail generation to avoid native crashes on some devices/codecs.
      // if (Platform.OS === 'android') {
      //   setUserVideos(vids);
      // } else {
      // iOS-only: if a video lacks thumbnail, generate at 1s using expo-video-thumbnails
      const enriched = await Promise.all(
        vids.map(async (video: any) => {
          try {
            const hasThumb = !!video.thumbnail;
            const src: string | undefined = (video.videoUrl ?? video.Video) as any;
            if (!hasThumb && src) {
              const { uri } = await VideoThumbnails.getThumbnailAsync(src, { time: 1000 });
              return { ...video, thumbnail: uri };
            }
          } catch (e) {
            // best-effort: keep original video if generation fails
          }
          return video;
        })
      );
      setUserVideos(enriched);
      // }
    } catch (e) {
      console.warn('[Profile] loadUserVideos failed', e);
      setUserVideos([]);
    } finally {
      setLoadingVideos(false);
    }
  }, []);

  // Load user's bookings when opening Schedule tab
  const loadUserBookings = useCallback(async () => {
    try {
      setLoadingBookings(true);
      const userData = await cacheService.getUserData();
      const uidRaw = (userData as any)?.id ?? (userData as any)?.userid ?? (userData as any)?.userId ?? (userData as any)?.Id;
      const uid = typeof uidRaw === 'string' ? parseInt(uidRaw, 10) : uidRaw;
      if (!uid || isNaN(uid)) {
        setBookings([]);
        return;
      }
      const list = await getBookingsByUser(Number(uid));
      setBookings(Array.isArray(list) ? list : []);
    } catch (e) {
      console.warn('[Profile] loadUserBookings failed', e);
      setBookings([]);
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  // Load followers/following counters
  const loadFollowingData = useCallback(async () => {
    try {
      const userData = await cacheService.getUserData();
      const uidRaw = (userData as any)?.id ?? (userData as any)?.userid ?? (userData as any)?.userId ?? (userData as any)?.Id;
      const uidNum = typeof uidRaw === 'string' ? parseInt(uidRaw, 10) : uidRaw;
      if (uidNum && !isNaN(uidNum)) {
        const followData = await getnumberfollow(Number(uidNum));
        setFollowersCount(followData.numberfollower || 0);
        setFollowingCount(followData.numberfollowing || 0);
      } else {
        setFollowersCount(0);
        setFollowingCount(0);
      }
    } catch (error) {
      console.error('Error loading following data:', error);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'video') {
      loadUserVideos();
    }
    if (activeTab === 'schedule') {
      loadUserBookings();
    }
  }, [activeTab, loadUserVideos]);

  // Ensure data is fresh when opening Settings so stats are accurate
  useEffect(() => {
    if (!isSettingsOpen) return;
    if (!profilePosts || profilePosts.length === 0) {
      loadProfilePosts();
    }
    if (!userVideos || userVideos.length === 0) {
      loadUserVideos();
    }
    if (!bookings || bookings.length === 0) {
      loadUserBookings();
    }
  }, [isSettingsOpen, loadProfilePosts, loadUserVideos, loadUserBookings]);

  const openVideo = (v: any) => {
    setSelectedVideo(v);
    setVideoModalVisible(true);
  };
  const closeVideo = () => {
    setVideoModalVisible(false);
    setSelectedVideo(null);
  };

  const resolveUri = (src: any): string => {
    if (!src) return '';
    if (typeof src === 'string') return src;
    try { const r = Image.resolveAssetSource(src); return r?.uri ?? ''; } catch { return ''; }
  };
  const getVideoHTML = (videoUrl: any) => {
    const uri = encodeURI(resolveUri(videoUrl));
    return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>html,body{margin:0;padding:0;background:#000;height:100%}video{width:100%;height:100%;object-fit:cover;background:#000}</style></head><body><video id="v" src="${uri}" autoplay muted playsinline webkit-playsinline controls></video><script>try{var v=document.getElementById('v'); if(v){ v.muted=false; v.volume=1.0; }}</script></body></html>`;
  };

  // Helper: detect if a post object represents a video post
  const isVideoPost = (p: any): boolean => {
    if (!p) return false;
    // Common API shapes: p.type, p.postType, p.mediaType, or presence of video fields
    const t = (p.type ?? p.postType ?? p.mediaType ?? '').toString().toLowerCase();
    if (t === 'video' || t === 'clip' || t === 'movie') return true;
    // If API returns a `videoUrl` / `video` / `video_id` field, treat as video
    if (p.videoUrl || p.video || p.Video || p.videos || p.video_id || p.videoId) return true;
    // Some payloads put media info under `media` or `attachments`
    const media = p.media ?? p.Media ?? p.attachments ?? p.Attachments;
    if (Array.isArray(media) && media.some((m: any) => (m.type || m.mediaType || '').toString().toLowerCase() === 'video')) return true;
    return false;
  };

  // Memoized list of non-video posts
  const filteredPosts = useMemo(() => {
    return Array.isArray(profilePosts) ? profilePosts.filter(p => !isVideoPost(p)) : [];
  }, [profilePosts]);

  // Open post detail (mirror Home)
  const handleViewDetail = (post: any) => {
    // Normalize like and comment counts defensively
    const initialLikes = Number(
      (Array.isArray(post.likes) ? post.likes.length :
        Array.isArray(post.Likes) ? post.Likes.length :
          post.likes ?? post.Likes ?? post._count?.likes ?? post._count?.Hearts ?? post._count?.hearts ?? post.Like_count ?? post.like_count ?? post.Heart_count ?? post.heart_count ?? 0) as any
    );
    const initialComments = Number(
      (Array.isArray(post.comments) ? post.comments.length :
        Array.isArray(post.Comments) ? post.Comments.length :
          post.comments ?? post.Comments ?? post.CommentCount ?? post.comment_count ?? 0) as any
    );
    setSelectedPost({
      id: post.id,
      userId: post.userId,
      author: post.userName,
      avatar: post.userAvatar || 'https://i.pravatar.cc/150?img=5',
      timeAgo: post.postTime,
      title: post.postTitle,
      content: post.postContent || post.postTitle,
      image: post.postImage,
      images: post.postImages || [],
      likes: initialLikes,
      comments: initialComments,
      sport: post.sport,
      topic: post.topic,
      location: post.location,
    });
    setShowPostDetail(true);
  };

  const handleClosePostDetail = () => {
    setShowPostDetail(false);
    setSelectedPost(null);
    // Refresh to reflect updated counts
    loadProfilePosts();
  };

  const handleCommentsUpdated = (newCount: number) => {
    if (!selectedPost) return;
    const selId = String(selectedPost.id || '');
    setProfilePosts(prev =>
      Array.isArray(prev)
        ? prev.map((p: any) => {
          const pid = String(p.Id ?? p.id ?? p.postId ?? p.Post_id ?? p.PostId ?? '');
          if (pid === selId) {
            // Best-effort update common count fields
            const clone = { ...p } as any;
            if (typeof clone.comment_count === 'number') clone.comment_count = newCount;
            if (typeof clone.CommentCount === 'number') clone.CommentCount = newCount;
            return clone;
          }
          return p;
        })
        : prev
    );
  };

  // Delete post handler (used for both posts and videos)
  const deletePostFromProfile = async (postId: string | number) => {
    try {
      const userData = await cacheService.getUserData();
      const uidRaw = (userData as any)?.id ?? (userData as any)?.userid ?? (userData as any)?.userId ?? (userData as any)?.Id;
      const uid = typeof uidRaw === 'string' ? parseInt(uidRaw, 10) : uidRaw;
      if (!uid || isNaN(uid)) {
        Alert.alert('Lỗi', 'Không xác định được người dùng. Vui lòng đăng nhập lại.');
        return;
      }

      Alert.alert('Xóa bài viết', 'Bạn có chắc muốn xóa bài viết này?', [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            try {
              await apivideo.deletePost(postId, Number(uid));
              // refresh lists
              await Promise.all([loadProfilePosts(), loadUserVideos(), loadFollowingData()]);
              Alert.alert('Đã xóa', 'Bài viết đã được xóa.');
            } catch (e) {
              const msg = extractApiErrorMessage(e);
              Alert.alert('Lỗi', msg || 'Không thể xóa bài viết.');
            }
          }
        }
      ]);
    } catch (e) {
      console.error('deletePostFromProfile failed', e);
      Alert.alert('Lỗi', 'Không thể xóa bài viết.');
    }
  };

  // Load cached user data and settings on mount
  useEffect(() => {
    const loadCachedData = async () => {
      try {
        // Load user data
        const userData = await cacheService.getUserData();
        if (userData) {
          setProfileName(userData.fullname || '');
          setProfileStory(userData.story || '');
          setAvatarUri(userData.avatar || null);
          setProfilePhone(userData.phone || '');
          // cache my user id for later comparisons (e.g., hide follow on own video)
          const uidRaw = (userData as any)?.id ?? (userData as any)?.userid ?? (userData as any)?.userId ?? (userData as any)?.Id;
          const uidNum = typeof uidRaw === 'string' ? parseInt(uidRaw, 10) : uidRaw;
          if (uidNum && !isNaN(uidNum)) setMyUserId(Number(uidNum));
        }

        // Load user settings
        const userSettings = await cacheService.getUserSettings();
        if (userSettings) {
          setIsPrivate(userSettings.privacy.isPrivate);
          setHideCounts(userSettings.privacy.hideCounts);
          setAllowMessages(userSettings.privacy.allowMessages);
          setShowActivity(userSettings.privacy.showActivity);

          setNotifPush(userSettings.notifications.push);
          setNotifEmail(userSettings.notifications.email);
          setNotifSound(userSettings.notifications.sound);

          setLanguage(userSettings.language);
          setFontSize(userSettings.fontSize);
        }
      } catch (error) {
        console.error('Error loading cached data:', error);
      }
    };
    loadCachedData();
    loadFollowingData();
    // load posts on mount
    loadProfilePosts();
  }, [loadFollowingData, loadProfilePosts]);

  // Save settings to cache when they change
  const saveSettingsToCache = async () => {
    try {
      const userSettings: UserSettings = {
        privacy: {
          isPrivate,
          hideCounts,
          allowMessages,
          showActivity,
        },
        notifications: {
          push: notifPush,
          email: notifEmail,
          sound: notifSound,
        },
        language,
        fontSize,
      };

      await cacheService.saveUserSettings(userSettings);
      console.log('User settings saved to cache');
    } catch (error) {
      console.error('Error saving settings to cache:', error);
    }
  };

  // Update settings and save to cache
  const updatePrivacySetting = (key: keyof UserSettings['privacy'], value: boolean) => {
    switch (key) {
      case 'isPrivate':
        setIsPrivate(value);
        break;
      case 'hideCounts':
        setHideCounts(value);
        break;
      case 'allowMessages':
        setAllowMessages(value);
        break;
      case 'showActivity':
        setShowActivity(value);
        break;
    }
    // Save to cache after a short delay to avoid excessive writes
    setTimeout(saveSettingsToCache, 500);
  };

  const updateNotificationSetting = (key: keyof UserSettings['notifications'], value: boolean) => {
    switch (key) {
      case 'push':
        setNotifPush(value);
        break;
      case 'email':
        setNotifEmail(value);
        break;
      case 'sound':
        setNotifSound(value);
        break;
    }
    setTimeout(saveSettingsToCache, 500);
  };

  const updateLanguage = (newLanguage: 'vi' | 'en') => {
    setLanguage(newLanguage);
    setTimeout(saveSettingsToCache, 500);
  };

  const updateFontSize = (newFontSize: 'small' | 'normal' | 'large') => {
    setFontSize(newFontSize);
    setTimeout(saveSettingsToCache, 500);
  };

  const tabs = useMemo(() => ([
    { key: 'activity', label: 'Bài viết' as const, icon: 'pulse-outline' as const },
    { key: 'schedule', label: 'Đặt lịch' as const, icon: 'calendar-outline' as const },
    { key: 'video', label: 'Video' as const, icon: 'play-circle-outline' as const },
  ]), []);

  const handleLogout = () => {
    setIsMenuOpen(false);
    setIsSettingsOpen(false);
    Alert.alert(
      'Đăng xuất',
      'Bạn có chắc muốn đăng xuất?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: async () => {
            try {
              // Clear user data from cache
              await cacheService.clearUserData();
              console.log('User data cleared from cache');
              router.replace('/(auth)/login');
            } catch (error) {
              console.error('Error clearing cache:', error);
              router.replace('/(auth)/login');
            }
          },
        },
      ]
    );
  };

  const openEditProfile = () => {
    setEditFullname(profileName);
    setEditStory(profileStory);
    setEditAvatarUri(avatarUri);
    // Sync current values into edit form when opening
    setEditFullname(profileName);
    setEditStory(profileStory);
    setEditAvatarUri(avatarUri);
    setEditPhone(profilePhone);
    setIsEditProfileOpen(true);
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: false,
      });

      if (!result.canceled && result.assets[0]) {
        setEditAvatarUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Lỗi', 'Không thể chọn ảnh. Vui lòng thử lại.');
    }
  };

  const saveEditProfile = async () => {
    const newName = editFullname.trim() || profileName;
    const newStory = editStory.trim();
    const newPhone = (editPhone ?? '').trim();
    setProfileName(newName);
    setProfileStory(newStory);
    setProfilePhone(newPhone);
    setAvatarUri(editAvatarUri || avatarUri);
    setIsEditProfileOpen(false);

    // Persist to API and cache
    try {
      const userData = await cacheService.getUserData();
      const userId = (userData?.id ?? (userData as any)?.userid) as number | undefined;
      if (!userId) {
        Alert.alert('Lỗi', 'Không xác định được người dùng. Vui lòng đăng nhập lại.');
        return;
      }

      const tasks: Array<Promise<any>> = [];
      const actions: string[] = [];
      const didChangeName = newName !== (userData?.fullname ?? '');
      const didChangeStory = newStory !== (userData?.story ?? '');
      const didChangePhone = newPhone !== (userData?.phone ?? '');
      const newAvatarValue = editAvatarUri || avatarUri || '';
      const didChangeAvatar = newAvatarValue !== (userData?.avatar ?? '');

      if (didChangeName) { tasks.push(updateFullname(userId, newName)); actions.push('Cập nhật họ tên'); }
      if (didChangeStory) { tasks.push(updateStory(userId, newStory)); actions.push('Cập nhật giới thiệu'); }
      if (didChangePhone) { tasks.push(updatePhone(userId, newPhone)); actions.push('Cập nhật số điện thoại'); }
      if (didChangeAvatar && newAvatarValue) {
        // Nếu là file local (bắt đầu bằng file:// hoặc có dạng uri), upload lên server
        if (newAvatarValue.startsWith('file://') || newAvatarValue.startsWith('content://') || newAvatarValue.match(/^\/.*\.(jpg|jpeg|png)$/i)) {
          tasks.push(uploadAvatar(userId, newAvatarValue));
          actions.push('Cập nhật ảnh đại diện');
        } else {
          // Nếu là url đã có sẵn, không upload lại
          // tasks.push(Promise.resolve({ success: true }));
        }
      }

      if (tasks.length > 0) {
        const results = await Promise.allSettled(tasks);
        let avatarUrlFromServer = undefined;
        // Nếu uploadAvatar thành công, lấy url mới
        results.forEach((r, idx) => {
          if (actions[idx] === 'Cập nhật ảnh đại diện' && r.status === 'fulfilled' && r.value?.success && r.value?.avatarUrl) {
            avatarUrlFromServer = r.value.avatarUrl;
          }
        });
        const anyRejected = results.some(r => r.status === 'rejected' || (r.status === 'fulfilled' && r.value && r.value.success === false));
        if (anyRejected) {
          results.forEach((r, idx) => {
            const action = actions[idx] ?? 'Cập nhật hồ sơ';
            if (r.status === 'rejected') {
              logApiError(action, (r as PromiseRejectedResult).reason);
            } else if (r.value && r.value.success === false) {
              console.error(`[Profile] ${action} failed:`, r.value?.message || r.value);
            }
          });
          const firstFulfilledFail = results.find(r => r.status === 'fulfilled' && (r as any).value?.success === false) as any;
          const errorMsg = firstFulfilledFail?.value?.message || 'Cập nhật hồ sơ thất bại.';
          Alert.alert('Lỗi', errorMsg);
        } else {
          await cacheService.updateUserData({ fullname: newName, story: newStory, avatar: avatarUrlFromServer || newAvatarValue });
          Alert.alert('Thành công', 'Thông tin đã được cập nhật.');
          await cacheService.updateUserData({ fullname: newName, story: newStory, phone: newPhone, avatar: avatarUrlFromServer || newAvatarValue });
        }
      } else {
        // Nothing changed; still ensure cache reflects local state
        await cacheService.updateUserData({ fullname: newName, story: newStory, phone: newPhone, avatar: newAvatarValue });
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Lỗi', 'Không thể cập nhật hồ sơ. Vui lòng thử lại.');
    }
  };

  const openChangePassword = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setIsChangePasswordOpen(true);
  };

  const saveChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Thiếu thông tin', 'Vui lòng điền đủ các trường.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mật khẩu không khớp', 'Vui lòng kiểm tra lại.');
      return;
    }
    try {
      const userData = await cacheService.getUserData();
      const userId = (userData?.id ?? (userData as any)?.userid) as number | undefined;
      if (!userId) {
        Alert.alert('Lỗi', 'Không xác định được người dùng. Vui lòng đăng nhập lại.');
        return;
      }

      const res = await updatePassword(userId, currentPassword, newPassword);
      if (res?.success) {
        Alert.alert('Thành công', 'Mật khẩu đã được cập nhật.');
        setIsChangePasswordOpen(false);
      } else {
        Alert.alert('Lỗi', res?.message || 'Không thể đổi mật khẩu.');
      }
    } catch (error) {
      console.error('Error changing password:', error);
      Alert.alert('Lỗi', 'Không thể đổi mật khẩu. Vui lòng thử lại.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#101214' : '#f4f7f5' }]}>
      <LinearGradient
        colors={['#ffffff', '#ffffff']}
        style={{
          height: Platform.OS === 'android' ? 0 : 20,
          justifyContent: "center"
        }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
      </LinearGradient>

      {/* Header */}
      <LinearGradient
        colors={['#ffffff', '#ffffff']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
          paddingHorizontal: 16,
          paddingVertical: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: '#e5e5e5',
        }}
      >
        {/* Logo và tên */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{
            width: 40,
            height: 40,
            borderRadius: 8,
            backgroundColor: '#f0f0f0',
            justifyContent: 'center',
            alignItems: 'center',
            marginRight: 12,
            overflow: 'hidden',
          }}>
            <Image
              source={require('../../../assets/images/logo2.jpg')}
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
              }}
              resizeMode="cover"
            />
          </View>
          <Text style={{
            color: '#1f2d2a',
            fontSize: 20,
            fontWeight: '700',
            letterSpacing: 1,
          }}>
            SPORTNET
          </Text>
        </View>

        {/* Icons với notification badges */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => setIsNotificationModalOpen(true)}
            style={{ position: 'relative', marginRight: 16 }}
          >
            <Ionicons name="notifications-outline" size={24} color="#1f2d2a" />
            <NotificationBadge
              style={{
                position: 'absolute',
                top: -1,
                right: -1,
                backgroundColor: 'red',
                borderRadius: 8,
                minWidth: 16,
                height: 16,
                justifyContent: 'center',
                alignItems: 'center',
                paddingHorizontal: 3,
              }}
              textStyle={{
                color: 'white',
                fontSize: 9,
                fontWeight: '600',
                textAlign: 'center',
                lineHeight: 14,
              }}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setIsMenuOpen(true)}>
            <Ionicons name="menu-outline" size={26} color="#1f2d2a" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => {
          try {
            setRefreshing(true);
            await Promise.all([
              activeTab === 'video' ? loadUserVideos() : (activeTab === 'schedule' ? loadUserBookings() : loadProfilePosts()),
              loadFollowingData(),
            ]);
          } finally {
            setRefreshing(false);
          }
        }} />}
      >
        {/* Header card */}
        <LinearGradient colors={themePalette.gradient as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headerCard}>
          <View style={styles.headerRow}>
            <View style={styles.avatarWrap}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatar} resizeMode="cover" />
              ) : (
                <Image source={require('../../../assets/images/icon.png')} style={styles.avatar} resizeMode="cover" />
              )}
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.displayName}>{profileName}</Text>
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statNumber}>{formatCount(followersCount)}</Text>
                  <Text style={styles.statLabel}>Người theo dõi</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.statItem}>
                  <Text style={styles.statNumber}>{formatCount(followingCount)}</Text>
                  <Text style={styles.statLabel}>Đang theo dõi</Text>
                </View>
              </View>
            </View>
            {/* three-dots button removed */}
          </View>
          <View style={styles.bioRow}>
            <Ionicons name="person" size={16} color="#2c5647" style={{ marginRight: 6 }} />
            <Text style={styles.bioText}>{profileStory}</Text>
          </View>
          {profilePhone ? (
            <View style={styles.metaRow}>
              <Ionicons name="call-outline" size={14} color="#2c5647" style={{ marginRight: 6 }} />
              <Text style={styles.metaText}>{profilePhone}</Text>
            </View>
          ) : null}

        </LinearGradient>

        {/* Segmented control */}
        <View style={styles.tabsContainer}>
          {tabs.map(t => (
            <TouchableOpacity key={t.key} style={styles.tabBtn} onPress={() => setActiveTab(t.key as 'activity' | 'schedule' | 'video')}>
              <View style={styles.tabInner}>
                <Ionicons
                  name={t.icon as any}
                  size={16}
                  color={activeTab === t.key ? '#1a1c1e' : '#7b7b7b'}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.tabText, activeTab === t.key && styles.tabTextActive]}>{t.label}</Text>
              </View>
              {activeTab === t.key && <View style={[styles.tabUnderline, { backgroundColor: themePalette.hex }]} />}
            </TouchableOpacity>
          ))}
        </View>

        {/* Feed cards (user activity) */}
        {activeTab === 'activity' && (
          <View style={styles.feedWrap}>
            {loadingPosts ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={themePalette.hex} />
              </View>
            ) : filteredPosts.length === 0 ? (
              <View style={{ paddingHorizontal: 16 }}>
                <Text style={{ color: '#6a6a6a' }}>Không có bài viết nào</Text>
              </View>
            ) : (
              filteredPosts.map((p) => {
                const postId = String(p.Id ?? p.id ?? p.postId ?? p.Post_id ?? p.PostId ?? '') || Math.random().toString(36).slice(2, 9);
                const account = p.account || p.Account || {};
                const authorId = account.Id ?? account.Id_account ?? undefined;
                const postRightAccessory = (myUserId && authorId && Number(myUserId) === Number(authorId)) ? (
                  <TouchableOpacity onPress={() => deletePostFromProfile(postId)} style={styles.deleteBtn}>
                    <Ionicons name="trash-outline" size={18} color="#fff" />
                  </TouchableOpacity>
                ) : null;

                return (
                  <View key={postId} style={{ position: 'relative' }}>
                    <PostCard
                      id={postId}
                      userId={account.Id ?? account.Id_account ?? account.Id}
                      currentUserId={account.Id ?? account.Id_account ?? account.Id}
                      userAvatar={account.Avatar}
                      userName={account.Fullname ?? account.User_name ?? account.UserName ?? 'Người dùng'}
                      postTime={formatTimeAgo(String(p.Time ?? p.time ?? p.CreateAt ?? p.createAt ?? p.createdAt ?? ''))}
                      postImages={p.images ?? p.Images ?? []}
                      tags={p.tags ?? p.Tags ?? p.hashTags ?? p.hashtags ?? []}
                      postTitle={p.Title ?? p.title ?? ''}
                      postContent={p.Content ?? p.content ?? ''}
                      sport={
                        p.sports ?? p.Sports ?? p.sport ?? p.Sport ?? p.sport_name ?? p.sportName ?? ''
                      }
                      topic={
                        p.topic ?? p.Topic ?? p.topicId ?? p.TopicId ?? p.topic_name ?? p.topicName ?? ''
                      }
                      location={
                        p.address ?? p.Address ?? p.location ?? p.Location ?? p.venueAddress ?? p.place ?? ''
                      }
                      likes={Number((
                        Array.isArray(p.likes) ? p.likes.length :
                          Array.isArray(p.Likes) ? p.Likes.length :
                            p._count?.likes ?? p._count?.Hearts ?? p._count?.hearts ??
                            p.likes ?? p.Likes ?? p.like_count ?? p.Like_count ?? p.Heart_count ?? p.heart_count ?? 0
                      ) as any)}
                      comments={Number((
                        Array.isArray(p.comments) ? p.comments.length :
                          Array.isArray(p.Comments) ? p.Comments.length :
                            p.comments ?? p.Comments ?? p.comment_count ?? p.CommentCount ?? 0
                      ) as any)}
                      isLiked={p.isLiked || false}
                      onLikesUpdated={handleLikesUpdated}
                      onViewDetail={() => handleViewDetail({
                        id: postId,
                        userId: account.Id ?? account.Id_account ?? account.Id,
                        userAvatar: account.Avatar,
                        userName: account.Fullname ?? account.User_name ?? account.UserName ?? 'Người dùng',
                        postTime: formatTimeAgo(String(p.Time ?? p.time ?? p.CreateAt ?? p.createAt ?? p.createdAt ?? '')),
                        postImages: p.images ?? p.Images ?? [],
                        postTitle: p.Title ?? p.title ?? '',
                        postContent: p.Content ?? p.content ?? '',
                        sport: p.sports ?? p.Sports ?? p.sport ?? p.Sport ?? p.sport_name ?? p.sportName ?? '',
                        topic: p.topic ?? p.Topic ?? p.topicId ?? p.TopicId ?? p.topic_name ?? p.topicName ?? '',
                        location: p.address ?? p.Address ?? p.location ?? p.Location ?? p.venueAddress ?? p.place ?? '',
                        likes: Number((
                          Array.isArray(p.likes) ? p.likes.length :
                            Array.isArray(p.Likes) ? p.Likes.length :
                              p._count?.likes ?? p._count?.Hearts ?? p._count?.hearts ??
                              p.likes ?? p.Likes ?? p.like_count ?? p.Like_count ?? p.Heart_count ?? p.heart_count ?? 0
                        ) as any),
                        comments: Number((
                          Array.isArray(p.comments) ? p.comments.length :
                            Array.isArray(p.Comments) ? p.Comments.length :
                              p.comments ?? p.Comments ?? p.comment_count ?? p.CommentCount ?? 0
                        ) as any),
                      })}
                      onShowDetail={() => handleViewDetail({
                        id: postId,
                        userId: account.Id ?? account.Id_account ?? account.Id,
                        userAvatar: account.Avatar,
                        userName: account.Fullname ?? account.User_name ?? account.UserName ?? 'Người dùng',
                        postTime: formatTimeAgo(String(p.Time ?? p.time ?? p.CreateAt ?? p.createAt ?? p.createdAt ?? '')),
                        postImages: p.images ?? p.Images ?? [],
                        postTitle: p.Title ?? p.title ?? '',
                        postContent: p.Content ?? p.content ?? '',
                        sport: p.sports ?? p.Sports ?? p.sport ?? p.Sport ?? p.sport_name ?? p.sportName ?? '',
                        topic: p.topic ?? p.Topic ?? p.topicId ?? p.TopicId ?? p.topic_name ?? p.topicName ?? '',
                        location: p.address ?? p.Address ?? p.location ?? p.Location ?? p.venueAddress ?? p.place ?? '',
                        likes: Number((
                          Array.isArray(p.likes) ? p.likes.length :
                            Array.isArray(p.Likes) ? p.Likes.length :
                              p._count?.likes ?? p._count?.Hearts ?? p._count?.hearts ??
                              p.likes ?? p.Likes ?? p.like_count ?? p.Like_count ?? p.Heart_count ?? p.heart_count ?? 0
                        ) as any),
                        comments: Number((
                          Array.isArray(p.comments) ? p.comments.length :
                            Array.isArray(p.Comments) ? p.Comments.length :
                              p.comments ?? p.Comments ?? p.comment_count ?? p.CommentCount ?? 0
                        ) as any),
                      })}
                    />
                    {postRightAccessory ? (
                      <View style={styles.postDeleteOverlay} pointerEvents="box-none">
                        {postRightAccessory}
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        )}

        {activeTab === 'schedule' && (
          <View style={{ paddingHorizontal: 12, paddingTop: 4 }}>
            {loadingBookings ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={themePalette.hex} />
              </View>
            ) : bookings.length === 0 ? (
              <Text style={{ color: '#6a6a6a', paddingHorizontal: 4 }}>Bạn chưa có lịch đặt nào.</Text>
            ) : (
              bookings.map((b) => {
                // Determine status style and label
                const rawStatus = String(b.status || '');
                const s = rawStatus.toLowerCase();
                const normalizedUpper = rawStatus.replace(/\s+/g, '_').toUpperCase();
                const isPending = s.includes('chờ') || s.includes('pending') || normalizedUpper === 'PENDING';
                const isConfirmed = s.includes('xác nhận') || s.includes('confirmed') || normalizedUpper === 'CONFIRMED' || normalizedUpper === 'CONFIRMER' || normalizedUpper === 'CONFIRM';
                const isRejected = s.includes('từ chối') || s.includes('rejected') || normalizedUpper === 'REJECTED';
                // Colors: PENDING = yellow, CONFIRMER/CONFIRMED = green, REJECTED = red
                const statusBg = isRejected ? '#fde8e8' : isConfirmed ? '#e6f5ee' : isPending ? '#fff4e5' : '#eef1f4';
                const statusColor = isRejected ? '#d64545' : isConfirmed ? '#2ca06f' : isPending ? '#e6a23c' : '#6a6a6a';
                const statusLabel = normalizedUpper === 'PENDING'
                  ? 'Đang chờ xác nhận'
                  : (normalizedUpper === 'CONFIRMER' || normalizedUpper === 'CONFIRMED')
                    ? 'Đã xác nhận'
                    : (normalizedUpper === 'REJECTED')
                      ? 'Đã từ chối'
                      : (b.status || 'Trạng thái');

                // Format price to VND string, e.g., 320.000đ
                const priceText = (() => {
                  try {
                    return (new Intl.NumberFormat('vi-VN').format(Math.round(b.totalPrice)) + 'đ');
                  } catch {
                    return `${Math.round(b.totalPrice)}đ`;
                  }
                })();

                return (
                  <TouchableOpacity key={String(b.id)} style={styles.bookingCard} activeOpacity={0.9} onPress={() => router.push({ pathname: '/profile/[id]', params: { id: String(b.id) } })}>
                    <View style={styles.bookingLeft}>
                      <View style={styles.bookingIconCircle}>
                        <Ionicons name="tennisball-outline" size={18} color="#2ca06f" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.bookingTitle} numberOfLines={1}>{b.fieldName || 'Sân thể thao'}</Text>
                        <Text style={styles.bookingSub} numberOfLines={1}>{b.date || ''}</Text>
                      </View>
                    </View>
                    <View style={styles.bookingRight}>
                      <View style={[styles.statusPill, { backgroundColor: statusBg }]}>
                        <Text style={[styles.statusText, { color: statusColor }]} numberOfLines={1}>
                          {statusLabel}
                        </Text>
                      </View>
                      <Text style={styles.priceText}>{priceText}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}

        {activeTab === 'video' && (
          <View style={{ paddingHorizontal: 12, paddingTop: 4 }}>
            {loadingVideos ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={themePalette.hex} />
              </View>
            ) : userVideos.length === 0 ? (
              <Text style={{ color: '#6a6a6a', paddingHorizontal: 4 }}>Chưa có video nào.</Text>
            ) : (
              <View style={styles.videoGrid}>
                {userVideos.map((v: any) => {
                  const vid = String(v.Id ?? v.id ?? v.postId ?? '');
                  const thumb = v.thumbnail ?? v.Thumbnail ?? v.Thumb ?? v.thumb ?? v.Image ?? v.image ?? v.Cover ?? v.cover ?? v.Avatar ?? v.avatar ?? null;
                  const authorId = v.user?.id ?? v.User_id ?? v.account?.Id ?? undefined;
                  const authorIdStr = authorId != null ? String(authorId) : '';
                  const myIdStr = myUserId != null ? String(myUserId) : '';
                  const ownerIdStr = profileOwnerId != null ? String(profileOwnerId) : '';
                  return (
                    <View key={vid} style={[styles.videoCell, { position: 'relative' }]}>
                      <TouchableOpacity style={{ flex: 1 }} activeOpacity={0.9} onPress={() => openVideo(v)}>
                        <View style={styles.videoThumbWrap}>
                          {thumb ? (
                            <Image source={typeof thumb === 'string' ? { uri: thumb } : thumb} style={styles.videoThumb} resizeMode="cover" />
                          ) : (
                            <Image source={require('../../../assets/images/partial-react-logo.png')} style={styles.videoThumb} resizeMode="cover" />
                          )}
                          <View style={styles.playOverlay}><Ionicons name="play" size={18} color="#fff" /></View>
                          <View style={styles.videoStatBar}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <Ionicons name="heart" size={12} color="#fff" />
                              <Text style={styles.videoStatText}>
                                {String(v.likes ?? v.Heart_count ?? v.heart_count ?? '0')}
                              </Text>
                            </View>
                            {v.duration ? (
                              <Text style={styles.videoDuration}>{v.duration}</Text>
                            ) : null}
                          </View>
                        </View>
                      </TouchableOpacity>
                      {(myIdStr && authorIdStr && myIdStr === authorIdStr) || (myIdStr && !authorIdStr && ownerIdStr && myIdStr === ownerIdStr) ? (
                        <TouchableOpacity style={styles.videoDeleteBtn} onPress={() => deletePostFromProfile(vid)}>
                          <Ionicons name="trash" size={14} color="#fff" />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>
      {isMenuOpen && (
        <View style={styles.menuOverlay}>
          <TouchableWithoutFeedback onPress={() => setIsMenuOpen(false)}>
            <View style={styles.overlayTouchable} />
          </TouchableWithoutFeedback>
          <View style={[styles.sideMenu, { paddingTop: topInset + 20 }]}>
            <View style={styles.sideMenuHeader}>
              <Text style={styles.sideMenuTitle}>Menu</Text>
              <TouchableOpacity onPress={() => setIsMenuOpen(false)}>
                <Ionicons name="close" size={22} color="#6a6a6a" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setIsMenuOpen(false); setIsSettingsOpen(true); }}>
              <View style={[styles.menuIconCircle, { backgroundColor: 'rgba(44,160,111,0.15)' }]}>
                <Ionicons name="settings-outline" size={18} color="#2ca06f" />
              </View>
              <Text style={styles.menuItemText}>Cài đặt</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem}>
              <View style={[styles.menuIconCircle, { backgroundColor: 'rgba(99,145,255,0.15)' }]}>
                <Ionicons name="chatbubbles-outline" size={18} color="#5b7cff" />
              </View>
              <Text style={styles.menuItemText}>Hỗ trợ</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
              <View style={[styles.menuIconCircle, { backgroundColor: 'rgba(255,105,97,0.15)' }]}>
                <Ionicons name="log-out-outline" size={18} color="#ff6b61" />
              </View>
              <Text style={styles.menuItemText}>Đăng xuất</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {isSettingsOpen && (
        <SafeAreaView style={styles.settingsOverlay}>
          {/* <LinearGradient colors={themePalette.gradient as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={[styles.settingsHeader, {
              paddingTop: Platform.OS === 'android' ? topInset + 12 : 26,
              paddingBottom: Platform.OS === 'android' ? 10 : 14,
            }]}>
            <TouchableOpacity onPress={() => setIsSettingsOpen(false)} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.settingsTitle}>Cài đặt</Text>
            <View style={{ width: 32 }} />
          </LinearGradient> */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            style={{
              height: Platform.OS === 'android' ? 0 : 20,
              justifyContent: "center"
            }}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
          </LinearGradient>

          {/* Header */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
              paddingHorizontal: 16,
              paddingVertical: 16,
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: '#e5e5e5',
            }}
          >
            <TouchableOpacity onPress={() => setIsSettingsOpen(false)} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.settingsTitle, {
                textAlign: 'center',
                marginLeft: 0, // Bỏ marginLeft cũ
              }]}>
                Cài đặt
              </Text>
            </View>

            {/* Placeholder để cân bằng - giữ nguyên */}
            <View style={{ width: 32 }} />
          </LinearGradient>

          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            <View style={styles.settingsSection}>
              <Text style={styles.sectionTitle}>Cài đặt tài khoản</Text>
              <Text style={styles.sectionSub}>Thông tin cá nhân và bảo mật</Text>
            </View>
            {[
              { icon: 'person-circle-outline', color: '#20b584', bg: 'rgba(32,181,132,0.12)', title: 'Cập nhật thông tin', sub: 'Chỉnh sửa thông tin cá nhân, ảnh đại diện', onPress: openEditProfile },
              { icon: 'lock-closed-outline', color: '#5b7cff', bg: 'rgba(91,124,255,0.12)', title: 'Mật khẩu', sub: 'Đổi mật khẩu', onPress: openChangePassword },
              { icon: 'shield-checkmark-outline', color: '#ff9f40', bg: 'rgba(255,159,64,0.12)', title: 'Quyền riêng tư', sub: 'Kiểm soát ai có thể xem hồ sơ của bạn', onPress: () => setIsPrivacyOpen(true) },
              { icon: 'notifications-outline', color: '#6ac49d', bg: 'rgba(106,196,157,0.12)', title: 'Thông báo', sub: 'Cài đặt thông báo push, email', onPress: () => setIsNotificationsOpen(true) },
              { icon: 'color-palette-outline', color: '#e17055', bg: 'rgba(225,112,85,0.12)', title: 'Giao diện', sub: 'Chế độ sáng/tối, màu sắc', onPress: () => setIsAppearanceOpen(true) },
              { icon: 'language-outline', color: '#8c7ae6', bg: 'rgba(140,122,230,0.12)', title: 'Ngôn ngữ và hiển thị', sub: 'Thay đổi ngôn ngữ, kích cỡ chữ', onPress: () => setIsLanguageOpen(true) },
            ].map((item, idx) => (
              <TouchableOpacity key={idx} style={styles.settingItem} onPress={item.onPress as any}>
                <View style={[styles.settingIcon, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon as any} size={20} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingTitle}>{item.title}</Text>
                  <Text style={styles.sectionSub}>{item.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#9aa0a6" />
              </TouchableOpacity>
            ))}

            <View style={[styles.settingsSection, { marginTop: 10 }]}>
              <Text style={styles.sectionTitle}>Hệ thống</Text>
              <Text style={styles.sectionSub}>Phần mềm ứng dụng và hỗ trợ</Text>
            </View>
            <TouchableOpacity style={styles.settingItem}>
              <View style={[styles.settingIcon, { backgroundColor: 'rgba(32,181,132,0.12)' }]}>
                <Ionicons name="information-circle-outline" size={20} color="#20b584" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Thông tin ứng dụng</Text>
                <Text style={styles.settingSub}>Phiên bản, điều khoản, chính sách</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9aa0a6" />
            </TouchableOpacity>

            {/* App item with update info */}
            <View style={styles.appUpdateItem}>
              <LinearGradient colors={themePalette.gradient as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.settingIcon}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>SN</Text>
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>SportNet</Text>
                <Text style={styles.settingSub}>Phiên bản 1.2.0</Text>
              </View>
              <Text style={styles.updateDate}>Cập nhật mới nhất{"\n"}01/09/2025</Text>
            </View>

            {/* Stats card */}
            <LinearGradient colors={themePalette.gradient as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.statsCard}>
              <Text style={styles.statsHeaderAlt}>Thống kê hoạt động</Text>
              <View style={styles.statsGrid}>
                <View style={styles.statCell}>
                  <Text style={styles.statCellNumberAlt}>{filteredPosts?.length ?? 0}</Text>
                  <Text style={styles.statCellLabelAlt}>Bài đăng</Text>
                </View>
                <View style={styles.statDividerAlt} />
                <View style={styles.statCell}>
                  <Text style={styles.statCellNumberAlt}>{bookings?.length ?? 0}</Text>
                  <Text style={styles.statCellLabelAlt}>Lịch đặt</Text>
                </View>
                <View style={styles.statDividerAlt} />
                <View style={styles.statCell}>
                  <Text style={styles.statCellNumberAlt}>{userVideos?.length ?? 0}</Text>
                  <Text style={styles.statCellLabelAlt}>Video</Text>
                </View>
              </View>
            </LinearGradient>

            {/* Danger zone */}
            <View style={styles.dangerWrap}>
              <Text style={styles.dangerHeader}>Vùng nguy hiểm</Text>
              <Text style={styles.dangerNote}>Các hành động này không thể hoàn tác</Text>
              <TouchableOpacity style={styles.dangerItem}>
                <View style={[styles.settingIcon, { backgroundColor: 'rgba(255,105,97,0.12)' }]}>
                  <Ionicons name="trash-outline" size={20} color="#ff6b61" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dangerTitle}>Xóa tài khoản</Text>
                  <Text style={styles.dangerSub}>Xóa vĩnh viễn tài khoản và tất cả dữ liệu</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#ff6b61" />
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* Edit Profile overlay */}
      {isEditProfileOpen && (
        <SafeAreaView style={styles.settingsOverlay}>
          {/* <LinearGradient colors={themePalette.gradient as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={[styles.settingsHeader, {
              paddingTop: Platform.OS === 'android' ? topInset + 12 : 26,
              paddingBottom: Platform.OS === 'android' ? 10 : 14,
            }]}>
            <TouchableOpacity onPress={() => setIsEditProfileOpen(false)} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.settingsTitle}>Cập nhật thông tin</Text>
            <TouchableOpacity onPress={saveEditProfile} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Lưu</Text>
            </TouchableOpacity>
          </LinearGradient> */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            style={{
              height: Platform.OS === 'android' ? 0 : 20,
              justifyContent: "center"
            }}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
          </LinearGradient>

          {/* Header */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
              paddingHorizontal: 16,
              paddingVertical: 16,
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: '#e5e5e5',
            }}
          >
            <TouchableOpacity onPress={() => {
              setIsEditProfileOpen(false);
              setIsSettingsOpen(true);
            }} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.settingsTitle, {
                textAlign: 'center',
                marginLeft: 0, // Bỏ marginLeft cũ
              }]}>
                Cập nhật thông tin
              </Text>
            </View>
            <TouchableOpacity onPress={saveEditProfile} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Lưu</Text>
            </TouchableOpacity>

            {/* Placeholder để cân bằng - giữ nguyên */}
            <View style={{ width: 32 }} />
          </LinearGradient>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            <View style={styles.editAvatarRow}>
              <View style={styles.editAvatarWrap}>
                {editAvatarUri ? (
                  <Image source={{ uri: editAvatarUri }} style={styles.editAvatarImg} />
                ) : (
                  <Ionicons name="person-circle-outline" size={80} color="#b3d9c7" />
                )}
              </View>
              <TouchableOpacity style={styles.changePhotoBtn} onPress={pickImage}>
                <Ionicons name="image-outline" size={16} color="#1a1c1e" style={{ marginRight: 6 }} />
                <Text style={styles.changePhotoText}>Chọn ảnh</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inputBlock}>
              <Text style={styles.inputLabel}>Họ và tên</Text>
              <TextInput
                value={editFullname}
                onChangeText={setEditFullname}
                placeholder="Nhập họ và tên"
                placeholderTextColor="#999"
                style={styles.textField}
              />
            </View>

            <View style={styles.inputBlock}>
              <Text style={styles.inputLabel}>Số điện thoại</Text>
              <TextInput
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="Nhập số điện thoại"
                placeholderTextColor="#999"
                keyboardType="phone-pad"
                style={styles.textField}
              />
            </View>

            <View style={styles.inputBlock}>
              <Text style={styles.inputLabel}>Giới thiệu</Text>
              <TextInput
                value={editStory}
                onChangeText={setEditStory}
                placeholder="Viết đôi dòng về bạn..."
                placeholderTextColor="#999"
                style={[styles.textField, { height: 110, textAlignVertical: 'top' }]}
                multiline
                numberOfLines={5}
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* Change Password overlay */}
      {isChangePasswordOpen && (
        <SafeAreaView style={styles.settingsOverlay}>
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            style={{
              height: Platform.OS === 'android' ? 0 : 20,
              justifyContent: "center"
            }}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
          </LinearGradient>

          {/* Header */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
              paddingHorizontal: 16,
              paddingVertical: 16,
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: '#e5e5e5',
            }}
          >
            <TouchableOpacity onPress={() => {
              setIsChangePasswordOpen(false);
              setIsSettingsOpen(true);
            }} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.settingsTitle, {
                textAlign: 'center',
                marginLeft: 0, // Bỏ marginLeft cũ
              }]}>
                Đổi mật khẩu
              </Text>
            </View>
            <TouchableOpacity onPress={saveChangePassword} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Lưu</Text>
            </TouchableOpacity>

            {/* Placeholder để cân bằng - giữ nguyên */}
            <View style={{ width: 32 }} />
          </LinearGradient>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            <View style={styles.inputBlock}>
              <Text style={styles.inputLabel}>Mật khẩu hiện tại</Text>
              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Nhập mật khẩu hiện tại"
                placeholderTextColor="#999"
                style={styles.textField}
                secureTextEntry
              />
            </View>
            <View style={styles.inputBlock}>
              <Text style={styles.inputLabel}>Mật khẩu mới</Text>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Nhập mật khẩu mới"
                placeholderTextColor="#999"
                style={styles.textField}
                secureTextEntry
              />
            </View>
            <View style={styles.inputBlock}>
              <Text style={styles.inputLabel}>Xác nhận mật khẩu mới</Text>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Nhập lại mật khẩu mới"
                placeholderTextColor="#999"
                style={styles.textField}
                secureTextEntry
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* Privacy overlay */}
      {isPrivacyOpen && (
        <SafeAreaView style={styles.settingsOverlay}>
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            style={{
              height: Platform.OS === 'android' ? 0 : 20,
              justifyContent: "center"
            }}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
          </LinearGradient>

          {/* Header */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
              paddingHorizontal: 16,
              paddingVertical: 16,
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: '#e5e5e5',
            }}
          >
            <TouchableOpacity onPress={() => {
              setIsPrivacyOpen(false);
              setIsSettingsOpen(true);
            }} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.settingsTitle, {
                textAlign: 'center',
                marginLeft: 0, // Bỏ marginLeft cũ
              }]}>
                Quyền riêng tư
              </Text>
            </View>
            <TouchableOpacity onPress={() => setIsPrivacyOpen(false)} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Lưu</Text>
            </TouchableOpacity>

            {/* Placeholder để cân bằng - giữ nguyên */}
            <View style={{ width: 32 }} />
          </LinearGradient>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            <View style={styles.settingsSection}>
              <Text style={styles.sectionTitle}>Hiển thị hồ sơ</Text>
              <Text style={styles.sectionSub}>Kiểm soát quyền xem và thông tin hiển thị</Text>
            </View>

            <View style={styles.privacyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Hồ sơ riêng tư</Text>
                <Text style={styles.settingSub}>Chỉ người theo dõi mới xem được hồ sơ của bạn</Text>
              </View>
              <Switch value={isPrivate} onValueChange={(value) => updatePrivacySetting('isPrivate', value)} trackColor={{ true: themePalette.hex }} />
            </View>

            <View style={styles.privacyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Ẩn số người theo dõi</Text>
                <Text style={styles.settingSub}>Không hiển thị đếm người theo dõi/đang theo dõi</Text>
              </View>
              <Switch value={hideCounts} onValueChange={(value) => updatePrivacySetting('hideCounts', value)} trackColor={{ true: themePalette.hex }} />
            </View>

            <View style={styles.privacyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Tin nhắn từ người lạ</Text>
                <Text style={styles.settingSub}>Cho phép nhận tin nhắn từ người không theo dõi</Text>
              </View>
              <Switch value={allowMessages} onValueChange={(value) => updatePrivacySetting('allowMessages', value)} trackColor={{ true: themePalette.hex }} />
            </View>

            <View style={styles.privacyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Trạng thái hoạt động</Text>
                <Text style={styles.settingSub}>Hiển thị khi bạn đang hoạt động</Text>
              </View>
              <Switch value={showActivity} onValueChange={(value) => updatePrivacySetting('showActivity', value)} trackColor={{ true: themePalette.hex }} />
            </View>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* Notifications overlay */}
      {isNotificationsOpen && (
        <SafeAreaView style={styles.settingsOverlay}>
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            style={{
              height: Platform.OS === 'android' ? 0 : 20,
              justifyContent: "center"
            }}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
          </LinearGradient>

          {/* Header */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
              paddingHorizontal: 16,
              paddingVertical: 16,
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: '#e5e5e5',
            }}
          >
            <TouchableOpacity onPress={() => {
              setIsNotificationsOpen(false);
              setIsSettingsOpen(true);
            }} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.settingsTitle, {
                textAlign: 'center',
                marginLeft: 0, // Bỏ marginLeft cũ
              }]}>
                Thông báo
              </Text>
            </View>
            <TouchableOpacity onPress={() => setIsNotificationsOpen(false)} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Xong</Text>
            </TouchableOpacity>

            {/* Placeholder để cân bằng - giữ nguyên */}
            <View style={{ width: 32 }} />
          </LinearGradient>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            <View style={styles.privacyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Thông báo đẩy</Text>
                <Text style={styles.settingSub}>Nhận thông báo khi có hoạt động mới</Text>
              </View>
              <Switch value={notifPush} onValueChange={(value) => updateNotificationSetting('push', value)} trackColor={{ true: themePalette.hex }} />
            </View>
            <View style={styles.privacyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Email</Text>
                <Text style={styles.settingSub}>Nhận tổng hợp cập nhật qua email</Text>
              </View>
              <Switch value={notifEmail} onValueChange={(value) => updateNotificationSetting('email', value)} trackColor={{ true: themePalette.hex }} />
            </View>
            <View style={styles.privacyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Âm thanh</Text>
                <Text style={styles.settingSub}>Phát âm thanh khi có thông báo</Text>
              </View>
              <Switch value={notifSound} onValueChange={(value) => updateNotificationSetting('sound', value)} trackColor={{ true: themePalette.hex }} />
            </View>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* Appearance overlay */}
      {isAppearanceOpen && (
        <SafeAreaView style={styles.settingsOverlay}>
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            style={{
              height: Platform.OS === 'android' ? 0 : 20,
              justifyContent: "center"
            }}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
          </LinearGradient>

          {/* Header */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
              paddingHorizontal: 16,
              paddingVertical: 16,
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: '#e5e5e5',
            }}
          >
            <TouchableOpacity onPress={() => {
              setIsAppearanceOpen(false);
              setIsSettingsOpen(true);
            }} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.settingsTitle, {
                textAlign: 'center',
                marginLeft: 0, // Bỏ marginLeft cũ
              }]}>
                Giao diện
              </Text>
            </View>
            <TouchableOpacity onPress={() => setIsAppearanceOpen(false)} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Xong</Text>
            </TouchableOpacity>

            {/* Placeholder để cân bằng - giữ nguyên */}
            <View style={{ width: 32 }} />
          </LinearGradient>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            <Text style={styles.sectionTitle}>Chủ đề</Text>
            <View style={styles.optionRow}>
              {(['system', 'light', 'dark'] as Array<'system' | 'light' | 'dark'>).map(t => (
                <TouchableOpacity key={t} style={[styles.optionChip, appTheme === t && styles.optionChipActive]} onPress={() => setAppTheme(t)}>
                  <Text style={[styles.optionChipText, appTheme === t && styles.optionChipTextActive]}>
                    {t === 'system' ? 'Theo hệ thống' : t === 'light' ? 'Sáng' : 'Tối'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Màu chủ đạo</Text>
            <View style={styles.colorRow}>
              {([
                { k: 'green', c: '#20b584' },
                { k: 'blue', c: '#4e8cff' },
                { k: 'violet', c: '#8c7ae6' },
              ] as Array<{ k: 'green' | 'blue' | 'violet'; c: string }>).map(({ k, c }) => (
                <TouchableOpacity
                  key={k}
                  style={[styles.colorSwatch, { backgroundColor: c, borderWidth: primaryColor === k ? 2 : 0, borderColor: primaryColor === k ? '#1a1c1e' : 'transparent' }]}
                  onPress={() => setPrimaryColor(k as 'green' | 'blue' | 'violet')}
                />
              ))}
            </View>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* Language & Display overlay */}
      {isLanguageOpen && (
        <SafeAreaView style={styles.settingsOverlay}>
           <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            style={{
              height: Platform.OS === 'android' ? 0 : 20,
              justifyContent: "center"
            }}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
          </LinearGradient>

          {/* Header */}
          <LinearGradient
            colors={['#6bbe92', '#7ed08f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
              paddingHorizontal: 16,
              paddingVertical: 16,
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: '#e5e5e5',
            }}
          >
            <TouchableOpacity onPress={() => {
              setIsLanguageOpen(false);
              setIsSettingsOpen(true);
            }} style={styles.settingsBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.settingsTitle, {
                textAlign: 'center',
                marginLeft: 0, // Bỏ marginLeft cũ
              }]}>
                Ngôn ngữ & hiển thị
              </Text>
            </View>
            <TouchableOpacity onPress={() => setIsLanguageOpen(false)} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Xong</Text>
            </TouchableOpacity>

            {/* Placeholder để cân bằng - giữ nguyên */}
            <View style={{ width: 32 }} />
          </LinearGradient>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            <Text style={styles.sectionTitle}>Ngôn ngữ</Text>
            <View style={styles.optionRow}>
              {(['vi', 'en'] as ('vi' | 'en')[]).map(l => (
                <TouchableOpacity key={l} style={[styles.optionChip, language === l && styles.optionChipActive]} onPress={() => updateLanguage(l)}>
                  <Text style={[styles.optionChipText, language === l && styles.optionChipTextActive]}>
                    {l === 'vi' ? 'Tiếng Việt' : 'English'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Kích cỡ chữ</Text>
            <View style={styles.optionRow}>
              {(['small', 'normal', 'large'] as ('small' | 'normal' | 'large')[]).map(s => (
                <TouchableOpacity key={s} style={[styles.optionChip, fontSize === s && styles.optionChipActive]} onPress={() => updateFontSize(s)}>
                  <Text style={[styles.optionChipText, fontSize === s && styles.optionChipTextActive]}>
                    {s === 'small' ? 'Nhỏ' : s === 'normal' ? 'Vừa' : 'Lớn'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </SafeAreaView>
      )}

      {/* Notification Modal */}
      <NotificationModal
        visible={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
      />

      {/* Post detail modal */}
      {selectedPost && (
        <PostDetailScreen
          visible={showPostDetail}
          onClose={handleClosePostDetail}
          onCommentsUpdated={handleCommentsUpdated}
          onLikesUpdated={handleLikesUpdatedFromDetail}
          post={selectedPost}
        />
      )}

      {/* Video detail modal: show full info/actions like Home profile modal */}
      {videoModalVisible && selectedVideo && (
        <VideoDetailScreen
          visible={videoModalVisible}
          onClose={closeVideo}
          post={(() => {
            const id = selectedVideo.Id ?? selectedVideo.id ?? '';
            const videoUrl = selectedVideo.videoUrl ?? selectedVideo.Video ?? '';
            // Helper: pick first non-empty string
            const pickNonEmpty = (...vals: any[]): string | undefined => {
              for (const v of vals) {
                if (v === null || v === undefined) continue;
                const s = String(v);
                if (s.trim().length > 0) return s;
              }
              return undefined;
            };
            const rawUserId = (selectedVideo.user?.id ?? selectedVideo.User_id ?? selectedVideo.userId ?? selectedVideo.account?.Id ?? undefined);
            const userId = rawUserId != null && String(rawUserId).trim() !== ''
              ? rawUserId
              : (myUserId != null ? myUserId : '');
            // Prefer values from the video item; fall back to the current profile header (self profile)
            const userNameRaw = pickNonEmpty(
              selectedVideo.user?.name,
              selectedVideo.userName,
              selectedVideo.Fullname,
              selectedVideo.User_name,
              selectedVideo.account?.Fullname,
              profileName // fallback to profile header name
            ) || 'Người dùng';
            // If the resolved name is just a placeholder, use the profile header name instead
            const userName = (() => {
              const n = String(userNameRaw || '').trim();
              if (!n || n === 'Người dùng' || n.toLowerCase() === 'unknown user' || n.toLowerCase() === 'user') {
                return profileName || 'Người dùng';
              }
              return n;
            })();
            const userAvatar = pickNonEmpty(
              selectedVideo.user?.avatar,
              selectedVideo.Avatar,
              selectedVideo.avatar,
              selectedVideo.account?.Avatar,
              avatarUri || undefined // fallback to profile header avatar
            );

            // Prefer a meaningful title/description. Fall back gracefully.
            const titleVal = selectedVideo.Title ?? selectedVideo.title ?? undefined;
            const descVal = selectedVideo.description ?? titleVal ?? '';
            // Hashtags/content line used in detail UI
            const contentVal = selectedVideo.Content ?? selectedVideo.content ?? selectedVideo.hashtag ?? undefined;
            const hashtagVal = selectedVideo.hashtag ?? (typeof contentVal === 'string' ? contentVal : '') ?? '';

            const base = {
              ...selectedVideo,
              id,
              videoUrl,
              user: { id: userId, name: userName || 'Người dùng', avatar: userAvatar },
              likes: selectedVideo.likes ?? selectedVideo.Heart_count ?? selectedVideo.heart_count ?? 0,
              comments: selectedVideo.comments ?? selectedVideo.CommentCount ?? selectedVideo.comment_count ?? 0,
              description: descVal,
              hashtag: hashtagVal,
            } as any;
            // Only include Title/Content when present to avoid overriding with empty strings
            if (titleVal) base.Title = titleVal;
            if (contentVal) base.Content = contentVal;
            return base;
          })()}
          showUserInfo={true}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f7f5',
  },
  scrollContent: {
    paddingBottom: 24,
  },
  topBar: {
    paddingHorizontal: 20, // ✅ Tăng từ 16 lên 20
    paddingTop: 16, // ✅ Tăng từ 12 lên 16
    paddingBottom: 16, // ✅ Tăng từ 8 lên 16
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#eaeaea',
    backgroundColor: '#fff',
    minHeight: 32, // ✅ Thêm chiều cao tối thiểu
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#2ca06f',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  brandBadgeGradient: {
    width: 42, // ✅ Tăng từ 24 lên 32
    height: 42, // ✅ Tăng từ 24 lên 32
    borderRadius: 8, // ✅ Tăng từ 12 lên 16
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12, // ✅ Tăng từ 8 lên 12
  },
  brandBadgeText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15, // ✅ Tăng từ 12 lên 15
  },
  brandText: {
    color: '#1f2d2a',
    fontWeight: '700',
    fontSize: 20, // ✅ Thêm fontSize rõ ràng
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4, // ✅ Thêm padding dọc
  },
  headerCard: {
    margin: 16,
    padding: 16,
    borderRadius: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.7)',
    marginRight: 12,
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  headerInfo: {
    flex: 1,
  },
  displayName: {
    color: '#1f2d2a',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    color: '#1f2d2a',
    fontWeight: '700',
  },
  statLabel: {
    color: '#2c5647',
    fontSize: 12,
  },
  divider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.6)',
    marginHorizontal: 14,
  },
  menuBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  bioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  bioText: {
    color: '#224e40',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  metaText: {
    color: '#224e40',
    fontSize: 12,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
  },
  tabInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabText: {
    color: '#7b7b7b',
  },
  tabTextActive: {
    color: '#1a1c1e',
    fontWeight: '700',
  },
  tabUnderline: {
    marginTop: 6,
    height: 3,
    width: 60,
    backgroundColor: '#6ac49d',
    borderRadius: 999,
  },
  feedWrap: {
    paddingHorizontal: 16,
    gap: 12,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardMenu: {
    padding: 6,
    borderRadius: 999,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  cardHeaderText: {
    color: '#1a1c1e',
    fontWeight: '700',
  },
  cardSubText: {
    color: '#6a6a6a',
    marginTop: 6,
    marginBottom: 10,
  },
  cardImage: {
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#e9f5ef',
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  metaItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaItemText: {
    color: '#7f7f7f',
    fontSize: 12,
  },
  metaTime: {
    color: '#9a9a9a',
    fontSize: 12,
  },
  cardActionsRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWithText: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 14,
  },
  actionText: {
    color: '#6a6a6a',
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 18,
    backgroundColor: 'rgba(220,53,69,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
    marginRight: 5,
  },
  videoDeleteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(220,53,69,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    elevation: 20,
  },
  postDeleteOverlay: {
    position: 'absolute',
    top: 8,
    right: 12,
  },
  overlayTouchable: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  menuOverlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 20, // Bằng với header
  },

  sideMenu: {
    width: 260,
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 16, // Padding cố định thay vì dynamic
    paddingBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  sideMenuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sideMenuTitle: {
    color: '#1a1c1e',
    fontWeight: '700',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  menuIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  menuItemText: {
    color: '#1a1c1e',
  },
  settingsOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#f7faf8',
  },
  settingsHeader: {
    backgroundColor: '#6ac49d',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingsBackBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  settingsTitle: {
    color: '#fff',
    fontWeight: '700',
  },
  settingsSection: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  sectionTitle: {
    color: '#1a1c1e',
    fontWeight: '700',
    marginBottom: 4,
  },
  sectionSub: {
    color: '#6a6a6a',
    fontSize: 12,
  },
  settingItem: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingTitle: {
    color: '#1a1c1e',
    marginBottom: 2,
    fontWeight: '700',
  },
  settingSub: {
    color: '#7a7a7a',
    fontSize: 12,
  },
  appUpdateItem: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  updateDate: {
    color: '#7a7a7a',
    textAlign: 'right',
    fontSize: 12,
  },
  statsCard: {
    borderRadius: 14,
    padding: 14,
    marginTop: 6,
    marginBottom: 12,
  },
  statsHeaderAlt: {
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '700',
    marginBottom: 10,
    fontSize: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statCellNumberAlt: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  statCellLabelAlt: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
  },
  statDividerAlt: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  dangerWrap: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  dangerHeader: {
    color: '#e2584a',
    fontWeight: '700',
    marginBottom: 2,
  },
  dangerNote: {
    color: '#c76b66',
    fontSize: 12,
    marginBottom: 10,
  },
  dangerItem: {
    backgroundColor: 'rgba(255,105,97,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,105,97,0.35)',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dangerTitle: {
    color: '#bf3e35',
    marginBottom: 2,
    fontWeight: '700',
  },
  dangerSub: {
    color: '#bf3e35',
    fontSize: 12,
  },
  saveBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 10,
  },
  saveBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
  editAvatarRow: {
    alignItems: 'center',
    marginBottom: 16,
  },
  editAvatarWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#e9f5ef',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  editAvatarImg: {
    width: '100%',
    height: '100%',
  },
  changePhotoBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  changePhotoText: {
    color: '#1a1c1e',
  },
  inputBlock: {
    marginBottom: 14,
  },
  inputLabel: {
    color: '#1a1c1e',
    fontWeight: '700',
    marginBottom: 8,
  },
  textField: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: '#1a1c1e',
  },
  privacyRow: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  optionChip: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  optionChipActive: {
    borderColor: '#20b584',
    backgroundColor: 'rgba(32,181,132,0.1)',
  },
  optionChipText: { color: '#1a1c1e' },
  optionChipTextActive: { color: '#1a1c1e', fontWeight: '700' },
  colorRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  colorSwatch: { width: 28, height: 28, borderRadius: 14, borderColor: '#1a1c1e' },
  // Video grid styles
  videoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  videoCell: {
    width: '48%',
    marginBottom: 10,
  },
  videoThumbWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0b0b0b',
  },
  videoThumb: {
    width: '100%',
    height: 160,
  },
  playOverlay: {
    position: 'absolute',
    top: '45%',
    left: '45%',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoStatBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  videoStatText: {
    color: '#fff',
    fontSize: 11,
    marginLeft: 4,
  },
  videoDuration: {
    color: '#fff',
    fontSize: 11,
  },
  viewerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  viewerContent: {
    width: '96%',
    height: '80%',
    backgroundColor: 'black',
    borderRadius: 12,
    overflow: 'hidden',
  },
  viewerClose: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
  },
  // Booking list styles
  bookingCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
    borderWidth: 1,
    borderColor: '#e7efe9',
  },
  bookingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  bookingIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(44,160,111,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  bookingTitle: {
    color: '#1a1c1e',
    fontWeight: '700',
  },
  bookingSub: {
    color: '#6a6a6a',
    fontSize: 12,
    marginTop: 2,
  },
  bookingRight: {
    alignItems: 'flex-end',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  priceText: {
    color: '#1a1c1e',
    fontWeight: '700',
  },
});