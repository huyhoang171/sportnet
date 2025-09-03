import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Platform,
  Image,
  Alert,
  ActivityIndicator,
  FlatList,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
const screenWidth = Dimensions.get('window').width;
import {
  API_BASE_URL,
  checkFollowStatus,
  followUser,
  unfollowUser,
  getAllPosts,
  getPostById,
} from '../services/api.service';
import { cacheService } from '../services/cache.service';
import PostCard from './PostCard';
import VideoDetailScreen from './VideoDetailScreen';
import PostDetailScreen from './PostDetailScreen';
import * as apivideo from '../services/apivideo';
import * as VideoThumbnails from 'expo-video-thumbnails';

console.log('🚀 [UserProfile] UserProfileScreen module loaded');

interface UserProfileScreenProps {
  visible: boolean;
  onClose: () => void;
  defaultTab?: 'activity' | 'video'; // ✅ Add defaultTab prop
  user: {
    Id: number;
    Fullname?: string;
    User_name: string;
    Avatar?: string;
    Story?: string;
    _count?: {
      posts?: number;
      followers?: number;
      following?: number;
    };
  };
}

type TabType = 'activity' | 'video';

const UserProfileScreen: React.FC<UserProfileScreenProps> = ({
  visible,
  onClose,
  defaultTab = 'activity', // ✅ Default to 'activity'
  user
}) => {
  const [activeTab, setActiveTab] = useState<TabType>(defaultTab); // ✅ Use defaultTab
  const [isFollowing, setIsFollowing] = useState(false);
  const [followActionLoading, setFollowActionLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Detail screen states
  const [showVideoDetail, setShowVideoDetail] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const [showPostDetail, setShowPostDetail] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);

  // Load user data from video/post ID
  const getUserFromVideoId = async (videoId: string) => {
    try {
      console.log('🔍 [UserProfile] Getting user info from video ID:', videoId);

      // Get post details which includes user info
      const postResponse = await getPostById(parseInt(videoId));
      console.log('📝 [UserProfile] Post response:', postResponse);

      if (postResponse.success && postResponse.data) {
        const post = postResponse.data;
        const userInfo = {
          id: post.account?.Id || post.User_id,
          name: post.account?.Fullname || post.account?.User_name || 'Unknown User',
          username: post.account?.User_name || '',
          avatar: post.account?.Avatar || null,
          email: post.account?.Email || '',
          story: post.account?.Story || '',
          role: post.account?.Role || ''
        };

        console.log('👤 [UserProfile] User info from video:', userInfo);
        return userInfo;
      }

      return null;
    } catch (error) {
      console.error('❌ [UserProfile] Error getting user from video ID:', error);
      return null;
    }
  };

  // Test console.log to ensure the component is working
  console.log('🏠 [UserProfile] Component rendered with:', {
    visible,
    userId: user.Id,
    userName: user.User_name,
    activeTab
  });

  // Debug API_BASE_URL
  console.log('🔗 [UserProfile] API_BASE_URL:', API_BASE_URL);

  // Load current user data
  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const userData = await cacheService.getCurrentUser();
        console.log('👤 [UserProfile] Current user loaded:', userData);
        setCurrentUser(userData);
      } catch (error) {
        console.error('Error loading current user:', error);
      }
    };

    if (visible) {
      console.log('👤 [UserProfile] Component became visible, loading current user');
      loadCurrentUser();

      // For testing, set some mock videos immediately
      console.log('🧪 [UserProfile] Setting test videos for debugging');
      const testVideos = [
        {
          id: 'test-1',
          videoUrl: 'http://192.168.1.29:3000/uploads/videos/sample.mp4',
          description: 'Test Video 1',
          thumbnail: null,
          likes: '10',
          user: {
            name: user.Fullname || user.User_name,
            id: user.Id
          }
        },
        {
          id: 'test-2',
          videoUrl: 'http://192.168.1.29:3000/uploads/videos/sample2.mp4',
          description: 'Test Video 2',
          thumbnail: null,
          likes: '5',
          user: {
            name: user.Fullname || user.User_name,
            id: user.Id
          }
        }
      ];
      setVideos(testVideos);
      console.log('🧪 [UserProfile] Test videos set:', testVideos);
    }
  }, [visible]);

  // Check follow status when user changes
  useEffect(() => {
    console.log('🔄 [UserProfile] useEffect triggered:', {
      currentUserId: currentUser?.id,
      targetUserId: user?.Id,
      visible,
      activeTab
    });

    if (currentUser?.id && user?.Id && visible) {
      checkUserFollowStatus();
      if (activeTab === 'activity') {
        console.log('📝 [UserProfile] Loading posts for activity tab');
        loadUserPosts();
      } else if (activeTab === 'video') {
        console.log('🎬 [UserProfile] Loading videos for video tab');
        loadUserVideos();
      }
    }
  }, [currentUser, user, visible, activeTab]);

  const checkUserFollowStatus = async () => {
    try {
      if (currentUser?.id === user?.Id) return; // Don't check for self

      const response = await checkFollowStatus(currentUser.id, user.Id);
      if (response.success) {
        setIsFollowing(response.data?.isFollowing || false);
      }
    } catch (error) {
      console.error('Error checking follow status:', error);
    }
  };

  const loadUserPosts = async () => {
    setLoading(true);
    console.log('🔄 [UserProfile] Loading posts for user:', {
      userId: user.Id,
      userName: user.User_name,
      activeTab: activeTab
    });

    try {
      const response = await getAllPosts();
      console.log('📥 [UserProfile] getAllPosts response:', {
        success: response.success,
        dataLength: response.data?.length || 0,
        samplePost: response.data?.[0] ? {
          id: response.data[0].Id,
          userId: response.data[0].User_id,
          type: response.data[0].Type,
          hasAccount: !!response.data[0].account,
          hasImages: !!response.data[0].images
        } : 'No posts'
      });

      if (response.success && response.data) {
        // Filter posts by user and type
        const userPosts = response.data.filter((post: any) => {
          const isUserPost = post.User_id === user.Id;
          const postType = post.Type?.toLowerCase();

          console.log('🔍 [UserProfile] Filtering post:', {
            postId: post.Id,
            postUserId: post.User_id,
            targetUserId: user.Id,
            isUserPost: isUserPost,
            postType: postType,
            activeTab: activeTab,
            shouldInclude: activeTab === 'activity' ? (isUserPost && postType === 'image') :
              activeTab === 'video' ? (isUserPost && postType === 'video') : false
          });

          if (activeTab === 'activity') {
            return isUserPost && postType === 'image';
          } else if (activeTab === 'video') {
            return isUserPost && postType === 'video';
          }

          return false;
        });

        console.log('✅ [UserProfile] Filtered posts:', {
          totalPosts: response.data.length,
          userPosts: userPosts.length,
          activeTab: activeTab
        });

        // Transform posts to match component format
        const transformedPosts = userPosts.map((post: any) => {
          console.log('🔄 [UserProfile] Transforming post:', {
            id: post.Id,
            title: post.Title,
            type: post.Type,
            avatar: post.account?.Avatar,
            image: post.Image,
            images: post.images,
            imageCount: post.images?.length || 0
          });

          // Process avatar URL
          let avatarUrl = null;
          if (post.account?.Avatar) {
            avatarUrl = post.account.Avatar.startsWith('http')
              ? post.account.Avatar
              : `${API_BASE_URL}${post.account.Avatar}`;
          }

          // Process main image URL
          let mainImageUrl = null;
          if (post.Image) {
            mainImageUrl = post.Image.startsWith('http')
              ? post.Image
              : `${API_BASE_URL}${post.Image}`;
          }

          // Process images array
          const processedImages = post.images?.map((img: any) => {
            const imageUrl = img.Url?.startsWith('http')
              ? img.Url
              : `${API_BASE_URL}${img.Url || ''}`;

            console.log('🖼️ [UserProfile] Processing image:', {
              originalUrl: img.Url,
              processedUrl: imageUrl,
              id: img.Id,
              order: img.Order
            });

            return {
              Id: img.Id,
              Url: imageUrl,
              Order: img.Order || 0
            };
          }) || [];

          const transformedPost = {
            id: post.Id.toString(),
            userId: post.User_id,
            userAvatar: avatarUrl,
            userName: post.account?.Fullname || post.account?.User_name || 'Unknown',
            postTime: formatTimeAgo(post.Time),
            postImage: mainImageUrl,
            postImages: processedImages,
            postTitle: post.Title || '',
            postContent: post.Content || '',
            sport: post.Sports || '',
            topic: post.Topic || '',
            location: post.Address || '',
            likes: post._count?.likes || 0,
            comments: post._count?.comments || 0,
            isLiked: false, // Will be checked in PostCard
            currentUserId: currentUser?.id,
          };

          console.log('✅ [UserProfile] Transformed post:', {
            id: transformedPost.id,
            userAvatar: transformedPost.userAvatar,
            postImage: transformedPost.postImage,
            postImagesCount: transformedPost.postImages.length,
            postImagesUrls: transformedPost.postImages.map((img: any) => img.Url)
          });

          return transformedPost;
        });

        setPosts(transformedPosts);

        console.log('📊 [UserProfile] Final posts set:', {
          count: transformedPosts.length,
          posts: transformedPosts.map((p: any) => ({
            id: p.id,
            title: p.postTitle,
            hasAvatar: !!p.userAvatar,
            hasMainImage: !!p.postImage,
            imagesCount: p.postImages?.length || 0
          }))
        });
      }
    } catch (error) {
      console.error('❌ [UserProfile] Error loading user posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUserVideos = async () => {
    setLoading(true);
    console.log('🔄 [UserProfile] Loading videos for user:', {
      userId: user.Id,
      userName: user.User_name
    });

    try {
      // Test API directly first
      console.log('🔄 [UserProfile] Testing getUserProfile API call...');
      const userProfile = await apivideo.getUserProfile(user.Id, currentUser?.id);
      console.log('📥 [UserProfile] getUserProfile response:', {
        success: !!userProfile,
        profile: userProfile,
        hasVideos: !!(userProfile && userProfile.videos),
        videosLength: userProfile?.videos?.length || 0
      });

      if (userProfile && userProfile.videos) {
        console.log('🎬 [UserProfile] Found videos:', userProfile.videos.length);
        console.log('🎬 [UserProfile] Video details:', userProfile.videos.map((v: any) => ({
          id: v.id,
          videoUrl: v.videoUrl,
          description: v.description,
          thumbnail: v.thumbnail
        })));

        // For testing, let's add some mock videos if none exist
        let videosToProcess = userProfile.videos;
        if (videosToProcess.length === 0) {
          console.log('⚠️ [UserProfile] No videos from API, creating mock video for testing...');
          videosToProcess = [{
            id: 'test-video-1',
            videoUrl: 'http://192.168.1.29:3000/uploads/videos/sample.mp4',
            description: 'Test Video',
            thumbnail: null,
            likes: '10',
            user: {
              name: user.Fullname || user.User_name,
              id: user.Id
            }
          }];
        }

        // Generate thumbnails for videos that don't have them
        const enrichedVideos = await Promise.all(
          videosToProcess.map(async (video: any) => {
            console.log('🎬 [UserProfile] Processing video:', {
              id: video.id,
              videoUrl: video.videoUrl,
              thumbnail: video.thumbnail,
              description: video.description
            });

            try {
              if (!video.thumbnail && video.videoUrl) {
                console.log('🖼️ [UserProfile] Generating thumbnail for video:', video.id);
                const { uri } = await VideoThumbnails.getThumbnailAsync(video.videoUrl, { time: 1000 });
                video.thumbnail = uri;
                console.log('🖼️ [UserProfile] Generated thumbnail for video:', video.id, uri);
              }
            } catch (e) {
              console.warn('⚠️ [UserProfile] Error generating thumbnail for video:', video.id, e);
            }
            return video;
          })
        );

        setVideos(enrichedVideos);
        console.log('✅ [UserProfile] Final videos set:', {
          count: enrichedVideos.length,
          videos: enrichedVideos.map((v: any) => ({
            id: v.id,
            hasVideoUrl: !!v.videoUrl,
            hasThumbnail: !!v.thumbnail,
            description: v.description
          }))
        });
      } else {
        setVideos([]);
        console.log('❌ [UserProfile] No videos found for user:', user.Id);

        // For testing purposes, let's add a mock video
        console.log('🧪 [UserProfile] Adding mock video for testing...');
        const mockVideo = {
          id: 'mock-video-1',
          videoUrl: 'http://192.168.1.29:3000/uploads/videos/sample.mp4',
          description: 'Mock Test Video',
          thumbnail: null,
          likes: '5',
          user: {
            name: user.Fullname || user.User_name,
            id: user.Id
          }
        };
        setVideos([mockVideo]);
      }
    } catch (error) {
      console.error('❌ [UserProfile] Error loading user videos:', error);
      setVideos([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!currentUser?.id || followActionLoading) return;

    setFollowActionLoading(true);

    try {
      const response = isFollowing
        ? await unfollowUser(currentUser.id, user.Id)
        : await followUser(currentUser.id, user.Id);

      if (response.success) {
        setIsFollowing(!isFollowing);
        Alert.alert(
          'Thành công',
          isFollowing ? 'Đã hủy theo dõi' : 'Đã theo dõi người dùng'
        );
      } else {
        Alert.alert('Lỗi', response.message || 'Không thể thực hiện thao tác');
      }
    } catch (error: any) {
      console.error('Error toggling follow status:', error);
      Alert.alert('Lỗi', `Không thể thực hiện thao tác: ${error?.message || 'Unknown error'}`);
    } finally {
      setFollowActionLoading(false);
    }
  };

  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (minutes < 60) {
      return `${minutes} phút trước`;
    } else if (hours < 24) {
      return `${hours} giờ trước`;
    } else {
      return `${days} ngày trước`;
    }
  };

  const formatCount = (n: number) => {
    if (!n && n !== 0) return '';
    if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}K`;
    return String(n);
  };

  const tabs = useMemo(() => ([
    { key: 'activity', label: 'Hoạt động', icon: 'pulse-outline' },
    { key: 'video', label: 'Video', icon: 'play-circle-outline' },
  ]), []);

  const handleTabChange = (tabKey: TabType) => {
    console.log('🔄 [UserProfile] Tab changed from', activeTab, 'to', tabKey);
    setActiveTab(tabKey);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    if (activeTab === 'activity') {
      await loadUserPosts();
    } else if (activeTab === 'video') {
      await loadUserVideos();
    }
    setRefreshing(false);
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={onClose} style={styles.backButton}>
        <Ionicons name="arrow-back" size={24} color="#333" />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>Hồ sơ</Text>
      <View style={styles.headerRight} />
    </View>
  );

  const renderProfileCard = () => {
    // Process avatar URL with proper handling
    const getAvatarUrl = () => {
      if (!user.Avatar) {
        return 'https://i.pravatar.cc/150?img=1';
      }

      const avatarUrl = user.Avatar.startsWith('http')
        ? user.Avatar
        : `${API_BASE_URL}${user.Avatar}`;

      console.log('🖼️ [UserProfile] Avatar URL:', {
        original: user.Avatar,
        processed: avatarUrl
      });

      return avatarUrl;
    };

    return (
      <LinearGradient
        colors={['#6bbe92', '#7ed08f']}
        style={styles.headerCard}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.headerRow}>
          <View style={styles.avatarWrap}>
            <Image
              source={{ uri: getAvatarUrl() }}
              style={styles.avatar}
              onError={(error) => {
                console.error('❌ [UserProfile] Avatar load error:', error.nativeEvent.error);
              }}
              onLoad={() => {
                console.log('✅ [UserProfile] Avatar loaded successfully');
              }}
            />
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.displayName}>
              {user.Fullname || user.User_name}
            </Text>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>
                  {formatCount(user._count?.posts || 0)}
                </Text>
                <Text style={styles.statLabel}>Bài viết</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>
                  {formatCount(user._count?.followers || 0)}
                </Text>
                <Text style={styles.statLabel}>Người theo dõi</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>
                  {formatCount(user._count?.following || 0)}
                </Text>
                <Text style={styles.statLabel}>Đang theo dõi</Text>
              </View>
            </View>
          </View>
          {currentUser?.id !== user.Id && (
            <TouchableOpacity
              style={[
                styles.followButton,
                isFollowing && styles.followingButton
              ]}
              onPress={handleFollowToggle}
              disabled={followActionLoading}
            >
              {followActionLoading ? (
                <ActivityIndicator size="small" color={isFollowing ? "#fff" : "#fff"} />
              ) : (
                <View style={styles.followButtonContent}>
                  <Ionicons
                    name={isFollowing ? "checkmark-circle-outline" : "person-add-outline"}
                    size={16}
                    color="#fff"
                    style={styles.followButtonIcon}
                  />
                  <Text style={[
                    styles.followButtonText,
                    isFollowing && styles.followingButtonText
                  ]}>
                    {isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
        {user.Story && (
          <View style={styles.bioRow}>
            <Text style={styles.bioText}>{user.Story}</Text>
          </View>
        )}
      </LinearGradient>
    );
  };

  const renderTabs = () => {
    console.log('🎛️ [UserProfile] Rendering tabs with activeTab:', activeTab);
    return (
      <View style={styles.tabsContainer}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabBtn}
            onPress={() => {
              console.log('🎛️ [UserProfile] Tab pressed:', tab.key);
              handleTabChange(tab.key as TabType);
            }}
          >
            <View style={styles.tabInner}>
              <Ionicons
                name={tab.icon as any}
                size={18}
                color={activeTab === tab.key ? '#1a1c1e' : '#7b7b7b'}
                style={{ marginRight: 6 }}
              />
              <Text style={[
                styles.tabText,
                activeTab === tab.key && styles.tabTextActive
              ]}>
                {tab.label}
              </Text>
            </View>
            {activeTab === tab.key && <View style={styles.tabUnderline} />}
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyStateContainer}>
      <View style={styles.emptyStateIcon}>
        <Ionicons
          name={activeTab === 'activity' ? 'image-outline' : 'videocam-outline'}
          size={48}
          color="#ccc"
        />
      </View>
      <Text style={styles.emptyStateTitle}>
        Chưa có {activeTab === 'activity' ? 'bài viết' : 'video'} nào
      </Text>
      <Text style={styles.emptyStateSubtitle}>
        {user.Fullname || user.User_name} chưa đăng {activeTab === 'activity' ? 'bài viết' : 'video'} nào.
      </Text>
    </View>
  );

  const renderPosts = () => {
    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.loadingText}>Đang tải...</Text>
        </View>
      );
    }

    // Handle video tab
    if (activeTab === 'video') {
      console.log('🎬 [UserProfile] Rendering video tab with videos:', {
        videosLength: videos.length,
        videos: videos.map((v: any) => ({
          id: v.id,
          description: v.description,
          hasVideoUrl: !!v.videoUrl,
          hasThumbnail: !!v.thumbnail
        }))
      });

      if (videos.length === 0) {
        console.log('🎬 [UserProfile] No videos to display, showing empty state');
        return renderEmptyState();
      }

      console.log('🎬 [UserProfile] Rendering video list with', videos.length, 'videos');
      return (
        <FlatList
          data={videos}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.videoItem}
              onPress={async () => {
                console.log('🎥 [UserProfile] Video item pressed:', {
                  videoId: item.id,
                  videoUrl: item.videoUrl,
                  thumbnail: item.thumbnail,
                  description: item.description
                });

                // Get detailed user info from video/post ID
                const userFromVideo = await getUserFromVideoId(item.id);

                if (userFromVideo) {

                  const videoWithUser = {
                    ...item,
                    user: {
                      id: userFromVideo.id,
                      name: userFromVideo.name,
                      avatar: userFromVideo.avatar ? (userFromVideo.avatar.startsWith('http') ? userFromVideo.avatar : `${API_BASE_URL}${userFromVideo.avatar}`) : undefined
                    }
                  };
                  console.log('🎥 [UserProfile] Showing video detail with:', videoWithUser);
                  setSelectedVideo(videoWithUser);
                  setShowVideoDetail(true);
                } else {
                  // Fallback to original user info if API call fails
                  const videoWithUser = {
                    ...item,
                    user: item.user || {
                      id: user.Id,
                      name: user.Fullname || user.User_name,
                      avatar: user.Avatar ? (user.Avatar.startsWith('http') ? user.Avatar : `${API_BASE_URL}${user.Avatar}`) : undefined
                    }
                  };

                }
              }}
            >
              {item.thumbnail ? (
                <Image source={{ uri: item.thumbnail }} style={styles.videoThumbnail} />
              ) : (
                <View style={[styles.videoThumbnail, { backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' }]}>
                  <Ionicons name="videocam" size={32} color="#9aa0a6" />
                </View>
              )}
              <View style={styles.videoInfo}>
                <Text style={styles.videoTitle} numberOfLines={2}>{item.description || 'Video'}</Text>
                <Text style={styles.videoMeta}>{item.user?.name || user.User_name} • {item.likes || '0'} likes</Text>
              </View>
            </TouchableOpacity>
          )}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          contentContainerStyle={styles.postsList}
          showsVerticalScrollIndicator={false}
        />
      );
    }

    // Handle activity/posts tab
    if (posts.length === 0) {
      return renderEmptyState();
    }

    return (
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          console.log('🎯 [UserProfile] Rendering PostCard for:', {
            id: item.id,
            title: item.postTitle,
            userAvatar: item.userAvatar,
            postImage: item.postImage,
            postImagesCount: item.postImages?.length || 0,
            postImagesFirst: item.postImages?.[0]?.Url || 'none'
          });

          return (
            <PostCard
              {...item}
              onLike={(postId, userId) => {
                // Handle like logic if needed
              }}
              onUnlike={(postId, userId) => {
                // Handle unlike logic if needed
              }}
              onComment={() => {
                // Handle comment logic if needed
              }}
              onShare={() => {
                // Handle share logic if needed
              }}
              onUserPress={() => {
                // In UserProfileScreen, clicking on user info doesn't need to do anything
                // since we're already viewing that user's profile
              }}
              onViewDetail={() => {
                // Use internal state management to show post detail
                console.log('📝 [UserProfile] onViewDetail clicked for post:', item.id);
                const postForDetail = {
                  id: item.id,
                  author: item.userName,
                  avatar: item.userAvatar || 'https://i.pravatar.cc/150?img=1',
                  timeAgo: item.postTime,
                  title: item.postTitle,
                  content: item.postContent,
                  image: item.postImage,
                  images: item.postImages,
                  likes: item.likes,
                  comments: item.comments,
                  sport: item.sport,
                  topic: item.topic,
                  location: item.location,
                  isLiked: item.isLiked
                };
                console.log('📝 [UserProfile] Post detail data:', postForDetail);
                setSelectedPost(postForDetail);
                setShowPostDetail(true);
              }}
            />
          );
        }}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        contentContainerStyle={styles.postsList}
        showsVerticalScrollIndicator={false}
      />
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
    >
      <SafeAreaView style={styles.container}>
        <StatusBar backgroundColor="#fff" barStyle="dark-content" />

        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {renderHeader()}
          {renderProfileCard()}
          {renderTabs()}
          {renderPosts()}
        </ScrollView>
      </SafeAreaView>

      {/* Video Detail Screen */}
      {selectedVideo && (
        <VideoDetailScreen
          visible={showVideoDetail}
          post={selectedVideo}
          onClose={() => {
            setShowVideoDetail(false);
            setSelectedVideo(null);
          }}
        />
      )}

      {/* Post Detail Screen */}
      {selectedPost && (
        <PostDetailScreen
          visible={showPostDetail}
          post={selectedPost}
          onClose={() => {
            setShowPostDetail(false);
            setSelectedPost(null);
          }}
        />
      )}
    </Modal>
  );
};

const styles = {
  container: {
    flex: 1,
    backgroundColor: '#f4f7f5',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#333',
  },
  headerRight: {
    width: 40,
  },
  headerCard: {
    ...Platform.select({
      ios: {
        margin: 16,
        padding: 16,
        borderRadius: 16,
      },
      android: {
        margin: 16,
        padding: 16,
        borderRadius: 16,
        width: "95%",
        alignSelf: "center",
      },
    }),


  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  avatarWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden' as const,
    backgroundColor: 'rgba(255,255,255,0.7)',
    marginRight: 12,
  },
  avatar: {
    width: '100%' as const,
    height: '100%' as const,
  },
  headerInfo: {
    flex: 1,
  },
  displayName: {
    color: '#1f2d2a',
    fontSize: 16,
    fontWeight: '700' as const,
    marginBottom: 6,
  },
  statsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  statItem: {
    alignItems: 'center' as const,
  },
  statNumber: {
    color: '#1f2d2a',
    fontWeight: '700' as const,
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
  followButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 20,
    minWidth: 100,
    alignItems: 'center' as const,
    marginBottom: 40,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderColor: '#ffffffff',       // viền xám
    borderWidth: 1,
    minHeight: 28,
    marginRight: 6,
    flexShrink: 0,
  },
  followingButton: {
    backgroundColor: 'transparent',
    borderRadius: 20,
    minWidth: 100,
    alignItems: 'center' as const,
    marginBottom: 40,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderColor: '#ffffffff',       // viền xám
    borderWidth: 1,
    minHeight: 28,
    marginRight: 6,
    flexShrink: 0,

  },
  followButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  followButtonContent: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  followButtonIcon: {
    marginRight: 4,
  },
  followingButtonText: {
    color: '#fff',
  },
  bioRow: {
    marginTop: 10,
  },
  bioText: {
    color: '#224e40',
    fontSize: 14,
  },
  tabsContainer: {
    ...Platform.select({
      ios: {
        flexDirection: 'row' as const,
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
      android: {
        flexDirection: 'row' as const,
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
        width: "95%",
        alignSelf: "center",
      },
    }),
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center' as const,
  },
  tabInner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginTop: 6,
  },
  tabText: {
    color: '#7b7b7b',
    fontSize: 14,
  },
  tabTextActive: {
    color: '#1a1c1e',
    fontWeight: '700' as const,
  },
  tabUnderline: {
    marginTop: 6,
    height: 3,
    width: 60,
    backgroundColor: '#6ac49d',
    borderRadius: 999,
  },
  postsList: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  loadingContainer: {
    alignItems: 'center' as const,
    paddingVertical: 40,
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
    marginTop: 12,
  },
  emptyStateContainer: {
    alignItems: 'center' as const,
    paddingVertical: 40,
    paddingHorizontal: 32,
  },
  emptyStateIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#333',
    textAlign: 'center' as const,
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center' as const,
    lineHeight: 20,
  },
  // Video item styles
  videoItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 12,
    marginBottom: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  videoThumbnail: {
    width: 120,
    height: 84,
    borderRadius: 10,
    backgroundColor: '#eee',
    overflow: 'hidden' as const,
  },
  videoInfo: {
    flex: 1,
    marginLeft: 12,
  },
  videoTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#0f172a',
    marginBottom: 4,
  },
  videoMeta: {
    fontSize: 12,
    color: '#64748b',
  },
};

export default UserProfileScreen;
