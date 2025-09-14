import ChatThread from '@/components/ChatThread';
import CreateTextPostScreen from '@/components/CreateTextPostScreen';
import FilterModal, { FilterOptions } from '@/components/FilterModal';
import { NotificationBadge } from '@/components/NotificationBadge';
import NotificationModal from '@/components/NotificationModal';
import PostCard from '@/components/PostCard';
import PostDetailScreen from '@/components/PostDetailScreen';
import SearchResultsScreen from '@/components/SearchResultsScreen';
import UserProfileScreen from '@/components/UserProfileScreen';
import VideoDetailScreen from '@/components/VideoDetailScreen';
import { useTabRefresh } from '@/contexts/TabRefreshContext';
import { API_BASE_URL, ChatMessage, checkFollowStatus, checkUserLikedPost, FollowingItem, formatTimeAgoVi, getAllPosts, getBlockedUsers, getChatHistory, getfriends, getUserProfileSimple } from '@/services/api.service';
import { blockUser } from '@/services/apivideo';
import { cacheService } from '@/services/cache.service';
import { ConversationSummary, groupByPartner } from '@/services/chat.utils';
import { websocketService } from '@/services/websocket.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  ActivityIndicator,
  AppState,
  Image,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { styles } from '../../styles/HomeStyles';

export default function HomeScreen() {
  const router = useRouter();
  const { homeTabRefreshRef } = useTabRefresh();
  const [posts, setPosts] = useState<any[]>([]);

  // ✅ Pagination states
  const [allPosts, setAllPosts] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize] = useState(5); // Show 5 posts per page initially
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [searchFocused, setSearchFocused] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [showCreateTextPost, setShowCreateTextPost] = useState(false);
  const [showPostDetail, setShowPostDetail] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activePartner, setActivePartner] = useState<number | null>(null);
  const [meId, setMeId] = useState<number | null>(null);
  const [followingList, setFollowingList] = useState<FollowingItem[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [isFiltered, setIsFiltered] = useState(false);
  const [showUserProfile, setShowUserProfile] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [showVideoDetail, setShowVideoDetail] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const [blockedUserIds, setBlockedUserIds] = useState<number[]>([]);
  const lastRefreshTime = useRef<number>(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const [followStatuses, setFollowStatuses] = useState<Record<number, boolean>>({});

  // 🔄 Function để refresh posts (có thể gọi từ tab press hoặc focus effect)
  const refreshPosts = useCallback(() => {
    const now = Date.now();
    // Prevent too frequent refreshes (minimum 1 second between refreshes)
    if (now - lastRefreshTime.current > 1000) {
      console.log('🔄 Refreshing posts - Resetting filter and loading...');
      lastRefreshTime.current = now;
      setIsFiltered(false);
      loadPosts();
    } else {
      console.log('🔄 Refresh skipped - Too recent');
    }
  }, []);
  const batchCheckFollowStatuses = async (uniqueAuthors: number[], currentUserId: number) => {
    if (!uniqueAuthors.length || !currentUserId) {
      console.log('🔍 [batchCheckFollowStatuses] Skipping - no authors or no current user');
      return {};
    }

    console.log(`🔍 [batchCheckFollowStatuses] Checking follow status for ${uniqueAuthors.length} unique authors`);
    try {
      const followChecks = uniqueAuthors.map(authorId => checkFollowStatus(currentUserId, authorId));
      const results = await Promise.all(followChecks);

      const followStatusObj: Record<number, boolean> = {};
      uniqueAuthors.forEach((authorId, i) => {
        followStatusObj[authorId] = results[i]?.success ? results[i].data?.isFollowing || false : false;
      });

      console.log('🔍 [batchCheckFollowStatuses] Results:', followStatusObj);
      return followStatusObj;
    } catch (error) {
      console.error('❌ [batchCheckFollowStatuses] Error batch checking follow statuses:', error);
      return {};
    }
  };
  const handleFollowUpdate = useCallback((userId: number, newStatus: boolean) => {
    console.log(`🔄 [HomeScreen] Updating follow status for user ${userId}: ${newStatus}`);
    setFollowStatuses(prev => ({
      ...prev,
      [userId]: newStatus
    }));
  }, []);
  // ✅ Register refresh function với context để tab layout có thể gọi
  useEffect(() => {
    homeTabRefreshRef.current = refreshPosts;
    return () => {
      homeTabRefreshRef.current = null;
    };
  }, [refreshPosts, homeTabRefreshRef]);

  // Load posts khi component mount
  useEffect(() => {
    loadPosts();
  }, []);

  // ✅ Refresh posts khi tab được focus (khi người dùng nhấn vào tab trang chủ từ tab khác)
  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      // Prevent too frequent refreshes (minimum 2 seconds between refreshes)
      if (now - lastRefreshTime.current > 2000) {
        console.log('🏠 Home tab focused from other tab - Refreshing posts...');
        lastRefreshTime.current = now;
        // Reset filter state khi quay lại trang chủ
        setIsFiltered(false);
        loadPosts();
      } else {
        console.log('🏠 Home tab focused - Skipping refresh (too recent)');
      }
    }, [])
  );

  //  Listen for app state changes (when app comes to foreground)
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active') {
        const now = Date.now();
        if (now - lastRefreshTime.current > 5000) { // 5 seconds for app state
          console.log('📱 App became active - Refreshing home posts...');
          lastRefreshTime.current = now;
          setIsFiltered(false);
          loadPosts();
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => subscription?.remove();
  }, []);

  // Fetch chat history and friends (mutual follows) as soon as Home mounts
  useEffect(() => {
    let mounted = true;
    const loadInitialChat = async () => {
      try {
        const me = await cacheService.getUserData();
        if (!me?.id) return;
        setMeId(me.id ?? null);

        // connect socket in background if needed (non-blocking)
        try {
          if (!websocketService.isSocketConnected()) {
            await websocketService.connect(me.id);
          }
        } catch (e) {
          console.warn('Socket connect failed on mount', e);
        }

        const [hist, friends] = await Promise.all([
          getChatHistory(me.id),
          getfriends(me.id),
        ]);

        if (!mounted) return;

        setChatHistory(hist || []);
        setFollowingList(friends || []);

        try {
          const conv = groupByPartner(hist || [], me.id);
          setConversations(conv);
        } catch (e) {
          console.warn('groupByPartner failed on mount', e);
        }
      } catch (e) {
        console.warn('Failed to load initial chat data', e);
      }
    };

    loadInitialChat();

    return () => { mounted = false; };
  }, []);

  // ✅ Function để lọc bài viết theo mode (public/friends/private)
  const filterPostsByMode = async (posts: any[], currentUserId?: number): Promise<any[]> => {
    if (!posts || posts.length === 0) return [];

    console.log('🔒 [filterPostsByMode] Filtering posts by mode for user:', currentUserId);
    console.log('🔒 [filterPostsByMode] Total input posts:', posts.length);

    const filteredPosts = [];

    for (const post of posts) {
      const postMode = post.Mode?.toLowerCase() || 'public';
      const postAuthorId = post.Id_account || post.User_id || post.account?.Id;

      console.log('🔍 [filterPostsByMode] Checking post:', {
        id: post.Id,
        title: post.Title,
        mode: postMode,
        authorId: postAuthorId,
        currentUserId
      });

      // mode = "public": Hiển thị cho tất cả user (kể cả chưa đăng nhập)
      if (postMode === 'public') {
        console.log('✅ [filterPostsByMode] Public post - showing to all users');
        filteredPosts.push(post);
        continue;
      }

      // Nếu user chưa đăng nhập, chỉ hiển thị public posts
      if (!currentUserId) {
        console.log('❌ [filterPostsByMode] User not logged in - skipping non-public post');
        continue;
      }

      // Nếu không có thông tin tác giả, skip để đảm bảo an toàn
      if (!postAuthorId) {
        console.log('❌ [filterPostsByMode] No author info - skipping post for safety');
        continue;
      }

      // mode = "private": Chỉ hiển thị cho chính tác giả của bài viết
      if (postMode === 'private') {
        if (currentUserId === postAuthorId) {
          console.log('✅ [filterPostsByMode] Private post from current user - showing');
          filteredPosts.push(post);
        } else {
          console.log('❌ [filterPostsByMode] Private post from other user - hiding');
        }
        continue;
      }

      // mode = "friends": Chỉ hiển thị cho user đã đăng nhập và mutual following
      if (postMode === 'friends') {
        // Nếu là bài viết của chính mình, luôn hiển thị
        if (currentUserId === postAuthorId) {
          console.log('✅ [filterPostsByMode] Friends post from current user - showing');
          filteredPosts.push(post);
          continue;
        }

        try {
          // Kiểm tra mutual following
          const [userFollowsAuthor, authorFollowsUser] = await Promise.all([
            checkFollowStatus(currentUserId, postAuthorId),
            checkFollowStatus(postAuthorId, currentUserId)
          ]);

          const isMutualFollowing = userFollowsAuthor?.data?.isFollowing && authorFollowsUser?.data?.isFollowing;

          console.log('🤝 [filterPostsByMode] Mutual following check:', {
            userFollowsAuthor: userFollowsAuthor?.data?.isFollowing,
            authorFollowsUser: authorFollowsUser?.data?.isFollowing,
            isMutualFollowing
          });

          if (isMutualFollowing) {
            console.log('✅ [filterPostsByMode] Friends post with mutual following - showing');
            filteredPosts.push(post);
          } else {
            console.log('❌ [filterPostsByMode] Friends post without mutual following - hiding');
          }
        } catch (error) {
          console.error('❌ [filterPostsByMode] Error checking follow status:', error);
          // Nếu có lỗi, không hiển thị bài viết để đảm bảo an toàn
        }
        continue;
      }

      // Default: nếu mode không xác định, coi như public
      console.log('⚠️ [filterPostsByMode] Unknown mode, treating as public:', postMode);
      filteredPosts.push(post);
    }

    console.log(`🔒 [filterPostsByMode] ✅ Filtered ${filteredPosts.length} posts from ${posts.length} total posts`);
    return filteredPosts;
  };

  const filterPostsByBlockUser = async (posts: any[], blockedUserIds: number[]): Promise<any[]> => {
    if (!posts || posts.length === 0) return [];
    if (!blockedUserIds || blockedUserIds.length === 0) return posts;

    console.log('🚫 [filterPostsByBlockUser] Filtering posts by blocked users:', blockedUserIds)
    const filteredPosts = posts.filter(post => {
      const postAuthorId = post.Id_account || post.User_id || post.account?.Id;
      const isBlocked = blockedUserIds.includes(postAuthorId);
      return !isBlocked;
    });

    console.log(`🚫 [filterPostsByBlockUser] Filtered ${filteredPosts.length} posts from ${posts.length} total posts`);
    return filteredPosts;
  };

  const loadPosts = async () => {
    try {
      setIsLoading(true);
      console.log('📋 [loadPosts] Starting to load posts from API...');

      // Get current user data
      const currentUser = await cacheService.getUserData();
      const currentUserId = currentUser?.id;
      console.log('📋 [loadPosts] Current user ID:', currentUserId);

      // ✅ Get blocked users list
      let blockedIds: number[] = [];
      if (currentUserId) {
        try {
          blockedIds = await getBlockedUsers(Number(currentUserId));
          setBlockedUserIds(blockedIds);
          console.log('🚫 [loadPosts] Loaded blocked users:', blockedIds);
        } catch (error) {
          console.warn('Failed to load blocked users:', error);
        }
      }

      const response = await getAllPosts();
      console.log('📋 [loadPosts] getAllPosts response:', response);

      if (response.success && response.data) {
        // ✅ Filter only posts with Type "image", exclude "video" posts
        const imagePosts = response.data.filter((post: any) => {
          const postType = post.Type?.toLowerCase();
          console.log('🔍 [loadPosts] Checking post type:', {
            id: post.Id,
            title: post.Title,
            type: post.Type,
            filtered: postType === 'image' || postType === 'text'
          });
          return postType === 'image' || postType === 'text';
        });

        console.log(`📋 [loadPosts] Filtered ${imagePosts.length} image posts from ${response.data.length} total posts`);

        // ✅ Apply blocked users filtering FIRST
        const filteredByBlockUsers = await filterPostsByBlockUser(imagePosts, blockedIds);
        console.log(`📋 [loadPosts] After blocked users filtering: ${filteredByBlockUsers.length} posts`);

        // ✅ Apply mode-based filtering
        const filteredByMode = await filterPostsByMode(filteredByBlockUsers, currentUserId);
        console.log(`📋 [loadPosts] After mode filtering: ${filteredByMode.length} posts`);

        // Transform API data to match component format
        const transformedPosts = await Promise.all(filteredByMode.map(async (post: any) => {
          console.log('🔄 [loadPosts] Transforming post:', {
            id: post.Id,
            title: post.Title,
            type: post.Type,
            mode: post.Mode,
            avatar: post.account?.Avatar,
            image: post.Image,
            images: post.images,
            imageCount: post.images?.length || 0
          });

          const transformedPost = {
            id: post.Id.toString(),
            userId: post.account?.Id, // Thêm userId để kiểm tra follow status
            userName: post.account?.Fullname || post.account?.User_name || 'Unknown User',
            userAvatarText: (post.account?.Fullname || post.account?.User_name || 'U').charAt(0).toUpperCase(),
            userAvatar: post.account?.Avatar || null,
            userInfo: post.account, // Thêm thông tin user đầy đủ
            postTime: formatTimeAgo(post.Time),
            postImage: post.Image || '', // Legacy support
            postImages: post.images || [], // Multiple images support
            postTitle: post.Title,
            postContent: post.Content,
            sport: post.Sports || 'Thể thao',
            topic: post.Topic || 'Khác',
            location: post.Address || 'Không xác định',
            tags: [],
            likes: post.Heart_count || 0,
            comments: post.comments?.length || 0,
            mode: post.Mode || 'public', // Thêm mode
            isLiked: false, // Default value, will be updated below
          };

          // ✅ Check like status for each post if user is logged in
          if (currentUserId) {
            try {
              const likeResponse = await checkUserLikedPost(Number(post.Id), currentUserId);
              if (likeResponse.success) {
                transformedPost.isLiked = likeResponse.data?.hasLiked || false;
              }
            } catch (error) {
              console.warn(`Failed to check like status for post ${post.Id}:`, error);
              transformedPost.isLiked = false;
            }
          }

          console.log('✅ [loadPosts] Transformed post:', {
            id: transformedPost.id,
            title: transformedPost.postTitle,
            mode: transformedPost.mode,
            postImages: transformedPost.postImages,
            imageCount: transformedPost.postImages?.length || 0,
            isLiked: transformedPost.isLiked
          });

          return transformedPost;
        }));
        const uniqueAuthors = [...new Set(transformedPosts.map(p => p.userId).filter(Boolean) as number[])];
        const newFollowStatuses = await batchCheckFollowStatuses(uniqueAuthors, currentUserId || 0);
        setFollowStatuses(prev => ({ ...prev, ...newFollowStatuses }));
        // ✅ Store all posts and show only first page
        setAllPosts(transformedPosts);
        const firstPage = transformedPosts.slice(0, pageSize);
        setPosts(firstPage);
        setCurrentPage(0);
        setHasNextPage(transformedPosts.length > pageSize);

        console.log(`✅ [loadPosts] Successfully loaded ${transformedPosts.length} image posts, showing first ${firstPage.length}`);

        // Scroll to top after loading posts
        setTimeout(() => {
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        }, 100);
      } else {
        console.error('[loadPosts] Failed to load posts from API');
        // Fallback to sample data if API fails
        const samplePosts = getSamplePosts();
        setAllPosts(samplePosts);
        const firstPage = samplePosts.slice(0, pageSize);
        setPosts(firstPage);
        setCurrentPage(0);
        setHasNextPage(samplePosts.length > pageSize);

        // Scroll to top for fallback data too
        setTimeout(() => {
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        }, 100);
      }
    } catch (error) {
      console.error('[loadPosts] Error loading posts:', error);
      // Fallback to sample data if API fails
      const samplePosts = getSamplePosts();
      setAllPosts(samplePosts);
      const firstPage = samplePosts.slice(0, pageSize);
      setPosts(firstPage);
      setCurrentPage(0);
      setHasNextPage(samplePosts.length > pageSize);

      // Scroll to top for error case too
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      }, 100);
    } finally {
      setIsLoading(false);
      console.log('📋 [loadPosts] Finished loading posts');
    }
  };

  // ✅ Load more posts for pagination
  const loadMorePosts = async () => {
    if (isLoadingMore || !hasNextPage) return;

    setIsLoadingMore(true);
    console.log(`📄 [loadMorePosts] Loading page ${currentPage + 1}...`);

    try {
      const nextPage = currentPage + 1;
      const startIndex = nextPage * pageSize;
      const endIndex = startIndex + pageSize;
      const nextPagePosts = allPosts.slice(startIndex, endIndex);

      if (nextPagePosts.length > 0) {
        setPosts(prevPosts => [...prevPosts, ...nextPagePosts]);
        setCurrentPage(nextPage);
        setHasNextPage(endIndex < allPosts.length);

        console.log(`✅ [loadMorePosts] Loaded ${nextPagePosts.length} more posts, total: ${posts.length + nextPagePosts.length}`);
      } else {
        setHasNextPage(false);
        console.log('📄 [loadMorePosts] No more posts to load');
      }
    } catch (error) {
      console.error('[loadMorePosts] Error loading more posts:', error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // ✅ Handle scroll to detect when near bottom
  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const paddingToBottom = 100; // Trigger when 100px from bottom
    const isCloseToBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;

    if (isCloseToBottom && hasNextPage && !isLoadingMore) {
      loadMorePosts();
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    console.log('🔄 Manual refresh triggered (pull to refresh)');
    lastRefreshTime.current = Date.now(); // Update time to prevent conflicts
    setIsFiltered(false); // Reset filter on manual refresh
    await loadPosts();
    setRefreshing(false);
  };

  const formatTimeAgo = (dateString: string) => formatTimeAgoVi(dateString);

  const getSamplePosts = () => [
    {
      id: '1',
      userName: "CLB Thể Thao Sunrise",
      userAvatarText: "CT",
      userAvatar: "https://i.pravatar.cc/150?img=3",
      postTime: "1 giờ trước",
      postImage: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      postTitle: "Tìm 2 bạn nam đá bóng sáng chủ nhật",
      postContent: "Tìm 2 bạn nam đá bóng sáng chủ nhật tại sân Rạch Miễu. Kick-off 7h sáng. Ai có hứng thú inbox mình nhé! Chúng ta sẽ chơi 90 phút, sau đó có thể đi ăn sáng cùng nhau.",
      sport: "Bóng đá",
  topic: "Tìm đồng đội",
      location: "TP.HCM",
      tags: [] as string[],
      likes: 24,
      comments: 10,
      mode: "public", // ✅ Thêm mode
    },
    {
      id: '2',
      userName: "Nguyễn Văn An",
      userAvatarText: "NA",
      userAvatar: "https://i.pravatar.cc/150?img=1",
      postTime: "2 giờ trước",
      postImage: "https://images.unsplash.com/photo-1551698618-1dfe5d97d256?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      postTitle: "TUYỂN SINH KHÓA HỌC TENNIS CƠ BẢN 🎾",
      postContent: "Câu lạc bộ tennis mở khóa học cơ bản cho người mới bắt đầu. Huấn luyện viên chuyên nghiệp, sân đầy đủ tiện nghi.",
      sport: "Tennis",
      topic: "Tuyển thành viên",
      location: "Đồng Hới",
      tags: [] as string[],
      likes: 15,
      comments: 5,
      mode: "public", // ✅ Thêm mode
    }
  ];

  const handleAddPost = () => {
    setShowCreateTextPost(true); // ✅ Hiển thị trực tiếp CreateTextPostScreen
  };

  const handleCloseCreateTextPost = () => {
    setShowCreateTextPost(false);
  };

  const handleCreateTextPost = async (postData: {
    title: string;
    content: string;
    location: string;
    isPublic: boolean;
    tags: string[];
    images: string[];
    topic: string;
  }) => {
    // Refresh posts sau khi tạo bài viết thành công
    console.log('✅ Post created successfully - Refreshing posts...');
    setIsFiltered(false); // Reset filter state khi có bài viết mới
    await loadPosts();
    setShowCreateTextPost(false);
  };

  const getTopicLabel = (topicId: string): string => {
    const topicMap: { [key: string]: string } = {
      'find-friends': 'Tìm đồng đội',
      'tournament': 'Giải đấu',
      'recruitment': 'Tuyển thành viên',
      'moment': 'Khoảnh khắc'
    };
    return topicMap[topicId] || 'Khác';
  };

  const handleViewDetail = (post: any) => {
    // ✅ Always get the latest state from posts array to ensure sync
    const latestPost = posts.find(p => p.id === post.id) || post;

    console.log(`🔍 [Home] handleViewDetail - Opening post ${post.id}:`, {
      originalLikes: post.likes,
      originalIsLiked: post.isLiked,
      latestLikes: latestPost.likes,
      latestIsLiked: latestPost.isLiked
    });

    setSelectedPost({
      id: latestPost.id,
      userId: latestPost.userId, // Add userId for follow functionality
      author: latestPost.userName,
      avatar: latestPost.userAvatar || "https://i.pravatar.cc/150?img=5",
      timeAgo: latestPost.postTime,
      title: latestPost.postTitle,
      content: latestPost.postContent || latestPost.postTitle,
      image: latestPost.postImage || "https://images.unsplash.com/photo-1574629810360-7efbbe195018?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      images: latestPost.postImages || [], // Add multiple images support
      likes: latestPost.likes,
      comments: latestPost.comments,
      sport: latestPost.sport,
      topic: latestPost.topic,
      location: latestPost.location,
      isLiked: latestPost.isLiked || false, // ✅ Always use latest like status from posts array
    });
    setShowPostDetail(true);
  };

  const handleClosePostDetail = () => {
    setShowPostDetail(false);
    setSelectedPost(null);
    // ✅ Don't reload all posts - likes and comments should already be synced via callbacks
    // loadPosts(); // Removed to prevent overriding synchronized state
  };

  const handleCommentsUpdated = (newCount: number) => {
    // Update the comment count in posts array
    if (selectedPost) {
      setPosts(prevPosts =>
        prevPosts.map(post =>
          post.id === selectedPost.id
            ? { ...post, comments: newCount }
            : post
        )
      );

      // ✅ Also update selectedPost to keep it in sync
      setSelectedPost((prev: any) => prev ? { ...prev, comments: newCount } : prev);
    }
  };

  // ✅ Handle likes update from PostCard
  const handleLikesUpdated = (postId: string, newLikesCount: number, isLiked: boolean) => {
    console.log(`🔄 [Home] handleLikesUpdated - Post ${postId}: ${newLikesCount} likes, isLiked: ${isLiked}`);

    setPosts(prevPosts =>
      prevPosts.map(post =>
        post.id === postId
          ? { ...post, likes: newLikesCount, isLiked: isLiked }
          : post
      )
    );

    // ✅ Also update selectedPost if it's currently being viewed
    if (selectedPost && selectedPost.id === postId) {
      setSelectedPost((prev: any) => prev ? { ...prev, likes: newLikesCount, isLiked: isLiked } : prev);
    }
  };

  // ✅ Handle likes update from PostDetailScreen
  const handleLikesUpdatedFromDetail = (postId: string, newLikesCount: number, isLiked: boolean) => {
    console.log(`🔄 [Home] handleLikesUpdatedFromDetail - Post ${postId}: ${newLikesCount} likes, isLiked: ${isLiked}`);

    setPosts(prevPosts =>
      prevPosts.map(post =>
        post.id === postId
          ? { ...post, likes: newLikesCount, isLiked: isLiked }
          : post
      )
    );

    // ✅ Also update selectedPost if it matches (same as comment logic)
    if (selectedPost && selectedPost.id === postId) {
      setSelectedPost((prev: any) => prev ? { ...prev, likes: newLikesCount, isLiked: isLiked } : prev);
    }

    // ✅ Log updated posts for debugging
    console.log(`🔄 [Home] Posts updated from detail screen for post ${postId}`);
  };

  const handleApplyFilter = async (filters: FilterOptions, filteredPosts?: any[]) => {
    // Xử lý áp dụng filter ở đây
    console.log('Applied filters:', filters);
    console.log('Filtered posts received:', filteredPosts?.length || 0);

    if (filteredPosts && filteredPosts.length >= 0) {
      // ✅ Filter only posts with Type "image", exclude "video" posts
      const imageFilteredPosts = filteredPosts.filter((post: any) => {
        const postType = post.Type?.toLowerCase();
        console.log('🔍 [handleApplyFilter] Checking post type:', {
          id: post.Id,
          title: post.Title,
          type: post.Type,
          filtered: postType === 'image' || postType === 'text'
        });
        return postType === 'image' || postType === 'text';
      });

      console.log(`📋 Filter - Filtered ${imageFilteredPosts.length} image posts from ${filteredPosts.length} filtered posts`);

      // ✅ Get current user and blocked users for filtering
      const currentUser = await cacheService.getUserData();
      const currentUserId = currentUser?.id;

      // ✅ Apply blocked users filtering
      const filteredByBlockUsers = await filterPostsByBlockUser(imageFilteredPosts, blockedUserIds);
      console.log(`📋 Filter - After blocked users filtering: ${filteredByBlockUsers.length} posts`);

      // ✅ Apply mode-based filtering to filtered posts
      const modeFilteredPosts = await filterPostsByMode(filteredByBlockUsers, currentUserId);
      console.log(`📋 Filter - After mode filtering: ${modeFilteredPosts.length} posts`);

      // Cập nhật posts với kết quả filter từ API
      const transformedPosts = await Promise.all(modeFilteredPosts.map(async (post: any) => {
        const transformedPost = {
          id: post.Id?.toString() || 'unknown',
          userId: post.User_id || post.account?.Id,
          userName: post.account?.Fullname || post.account?.User_name || 'Unknown User',
          userAvatar: post.account?.Avatar || null,
          userAvatarText: (post.account?.Fullname || post.account?.User_name || 'U')[0].toUpperCase(),
          postTime: formatTimeAgo(post.Time || post.CreateAt || new Date().toISOString()),
          postImage: post.Image || (post.images?.[0]?.Url || null),
          postImages: post.images || [],
          postTitle: post.Title || 'No Title',
          postContent: post.Content || '',
          sport: post.Sports || 'Khác',
          topic: post.Topic || 'other',
          location: post.Address || 'Không xác định',
          tags: [],
          likes: post._count?.likes || 0,
          comments: post._count?.comments || 0,
          mode: post.Mode || 'public', // Thêm mode
          isLiked: false, // Default value, will be updated below
        };

        // ✅ Check like status for each filtered post if user is logged in
        if (currentUserId) {
          try {
            const likeResponse = await checkUserLikedPost(Number(post.Id), currentUserId);
            if (likeResponse.success) {
              transformedPost.isLiked = likeResponse.data?.hasLiked || false;
            }
          } catch (error) {
            console.warn(`Failed to check like status for filtered post ${post.Id}:`, error);
            transformedPost.isLiked = false;
          }
        }

        return transformedPost;
      }));

      // ✅ Apply pagination to filtered results
      setAllPosts(transformedPosts);
      const firstPage = transformedPosts.slice(0, pageSize);
      setPosts(firstPage);
      setCurrentPage(0);
      setHasNextPage(transformedPosts.length > pageSize);
      setIsFiltered(true);
      console.log(`📋 Filter - Updated posts with ${transformedPosts.length} filtered image posts, showing first ${firstPage.length}`);
    } else {
      console.log('📋 Filter - No filtered posts received, keeping current posts');
    }

    // Đóng filter modal
    setShowFilterModal(false);
  };

  const handleShowAllPosts = async () => {
    console.log('🔄 Showing all posts - Resetting filter...');
    setIsFiltered(false);
    await loadPosts();
  };

  const handleSearch = () => {
    if (searchText.trim()) {
      setShowSearchResults(true);
    }
  };

  const handleUserPress = async (userId: number, userInfo: any) => {
    console.log('🔍 [handleUserPress] User pressed:', { userId, userInfo });

    try {
      // Show loading state
      setSelectedUser({
        ...userInfo,
        _count: { posts: 0, followers: 0, following: 0 }
      });
      setShowUserProfile(true);

      console.log('📡 [handleUserPress] Calling getUserProfile for userId:', userId);

      // Load full user profile with statistics
      const response = await getUserProfileSimple(userId);

      console.log('📊 [handleUserPress] getUserProfile response:', response);

      if (response.success && response.data) {
        console.log('✅ [handleUserPress] Loaded full user profile:', response.data);
        console.log('📊 [handleUserPress] User counts:', response.data._count);
        setSelectedUser(response.data);
      } else {
        console.error('❌ [handleUserPress] Failed to load user profile:', response);
        // Keep the basic user info if API fails
      }
    } catch (error) {
      console.error('❌ [handleUserPress] Error loading user profile:', error);
      // Keep the basic user info if API fails
    }
  };

  const handleCloseUserProfile = () => {
    setShowUserProfile(false);
    setSelectedUser(null);
  };

  const handleShowVideoDetail = (video: any) => {
    console.log('🎥 [Home] handleShowVideoDetail called with:', video);
    setSelectedVideo(video);
    setShowVideoDetail(true);
  };

  const handleCloseVideoDetail = () => {
    console.log('🎥 [Home] handleCloseVideoDetail called');
    setShowVideoDetail(false);
    setSelectedVideo(null);
  };

  const handleShowPostDetailFromProfile = (post: any) => {
    console.log('📝 [Home] handleShowPostDetailFromProfile called with:', post);
    setSelectedPost(post);
    setShowPostDetail(true);
  };

  const handleBlockUser = async (userId: number, userName: string) => {
    console.log('🚫 [Home] handleBlockUser called:', { userId, userName });

    try {
      const currentUser = await cacheService.getUserData();
      if (!currentUser?.id) {
        console.warn('🚫 [Home] No current user found');
        return;
      }

      // Block user via API
      await blockUser(Number(currentUser.id), userId);
      console.log('🚫 [Home] User blocked successfully');

      // ✅ Update blocked users list
      const updatedBlockedIds = await getBlockedUsers(Number(currentUser.id));
      setBlockedUserIds(updatedBlockedIds);
      console.log('🚫 [Home] Updated blocked users list:', updatedBlockedIds);

      // ✅ Remove posts from blocked user immediately from current posts
      setPosts(prev => {
        const filteredPosts = prev.filter(post => Number(post.userId) !== userId);
        console.log(`🚫 [Home] Removed ${prev.length - filteredPosts.length} posts from blocked user`);
        return filteredPosts;
      });

      console.log('🚫 [Home] Successfully blocked user and removed their posts:', { userId, userName });
    } catch (error) {
      console.error('❌ [Home] Error blocking user:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={['#6bbe92', '#7ed08f']}
        style={{
          height: Platform.OS === 'android' ? 0 : 20,
          justifyContent: "center"
        }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <StatusBar backgroundColor="#6bbe92" barStyle="light-content" />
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
          justifyContent: 'space-between',
        }}
      >
        {/* Logo và tên */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{
            width: 40,
            height: 40,
            borderRadius: 8,
            backgroundColor: 'white',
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
            color: 'white',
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
            style={{ marginRight: 16, position: 'relative' }}
            onPress={async () => {
              setShowChatModal(true);
              try {
                const me = await cacheService.getUserData();
                if (!me?.id) return;
                setMeId(me.id ?? null);

                // Connect to WebSocket if not already connected
                if (!websocketService.isSocketConnected()) {
                  await websocketService.connect(me.id);
                }
                const [hist, friends] = await Promise.all([
                  getChatHistory(me.id),
                  getfriends(me.id),
                ]);

                setChatHistory(hist || []);
                setFollowingList(friends || []);
                // group into conversations for display
                try {
                  const conv = groupByPartner(hist || [], me.id);
                  setConversations(conv);
                } catch (e) {
                  console.warn('groupByPartner failed', e);
                }
              } catch (e) {
                console.warn('Failed to load chat history', e);
              }
            }}
          >
            <Ionicons name="chatbubble-outline" size={28} color="white" />
            {/** show total unread count computed from conversations */}
            {(() => {
              const totalUnread = conversations.reduce((s, c) => s + (c.unreadCount || 0), 0);
              if (totalUnread <= 0) return null;
              return (
                <View style={{
                  position: 'absolute',
                  top: -2,
                  right: -2,
                  backgroundColor: 'red',
                  borderRadius: 8, // Giảm từ 20 về 8
                  minWidth: 16,    // Giảm kích thước
                  height: 16,      // Giảm kích thước
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: 3, // Giảm padding
                }}>
                  <Text style={{
                    color: 'white',
                    fontSize: 9,      // Giảm từ 10 về 9
                    fontWeight: '600',
                    textAlign: 'center',
                    lineHeight: 14,   // Giảm từ 16 về 14
                    alignContent: 'center',
                  }}>
                    {totalUnread > 99 ? '99+' : totalUnread}
                  </Text>
                </View>
              );
            })()}
          </TouchableOpacity>

          <TouchableOpacity
            style={{ position: 'relative' }}
            onPress={() => setShowNotificationModal(true)}
          >
            <Ionicons name="notifications-outline" size={30} color="white" />
            <NotificationBadge
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
                minWidth: 16,
                borderRadius: 15, // Giảm từ 10 về 8
                ...Platform.select({
                  ios: {
                    height: 16,
                    paddingHorizontal: 4,
                    justifyContent: 'center',
                    alignItems: 'center',
                  },
                  android: {
                    height: 16,
                  },
                }),

              }}
              textStyle={{
                ...Platform.select({
                  ios: {
                    fontSize: 8,
                    textAlign: 'center',
                    alignContent: 'center',
                  }, // Giảm từ 10 về 9
                  android: { fontSize: 9 }, // Giảm từ 10 về 9
                }),
              }} // Giảm từ 10 về 9
            />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Search Bar */}
      <TouchableOpacity
        style={[
          styles.searchContainer,
          searchFocused && {
            borderColor: '#6bbe92',
            borderWidth: 2,
            shadowOpacity: 0.15,
            transform: [{ scale: 1.01 }],
          }
        ]}
        onPress={() => setShowSearchResults(true)}
        activeOpacity={0.8}
      >
        <Ionicons
          name="search"
          size={22}
          color="#999"
          style={[styles.searchIcon, { opacity: 0.7 }]}
        />
        <Text style={[styles.searchPlaceholder]}>
          {searchText || "Tìm kiếm hoạt động thể thao..."}
        </Text>
      </TouchableOpacity>

      {/* Filter Status Indicator */}
      {/* {isFiltered && (
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#E8F5E9',
          marginHorizontal: 16,
          marginTop: 8,
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 8,
          borderLeftWidth: 4,
          borderLeftColor: '#4CAF50',
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <Ionicons name="funnel" size={16} color="#4CAF50" />
            <Text style={{
              marginLeft: 8,
              color: '#2E7D32',
              fontSize: 14,
              fontWeight: '500',
            }}>
              Đang hiển thị kết quả đã lọc ({posts.length} bài viết)
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleShowAllPosts}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#4CAF50',
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 6,
            }}
          >
            <Ionicons name="refresh" size={14} color="white" />
            <Text style={{
              color: 'white',
              fontSize: 12,
              fontWeight: '500',
              marginLeft: 4,
            }}>
              Tất cả
            </Text>
          </TouchableOpacity>
        </View>
      )} */}

      <ScrollView
        ref={scrollViewRef}
        style={styles.content}
        onScroll={handleScroll}
        scrollEventThrottle={400}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#4CAF50']}
            tintColor="#4CAF50"
          />
        }
      >
        {/* Bảng Tin Header */}
        <View style={styles.newsHeaderCard}>
          <View style={styles.newsHeaderContent}>
            <View style={styles.newsHeaderText}>
              <Text style={styles.newsTitle}>Bảng Tin</Text>
              <Text style={styles.newsSubtitle}>
                {isLoading && !refreshing ? 'Đang tải...' : 'Khám phá những hoạt động thể thao mới'}
              </Text>
            </View>
            <TouchableOpacity style={styles.filterButton} onPress={() => setShowFilterModal(true)}>
              <View style={styles.filterButtonContent}>
                <Ionicons name="funnel-outline" size={16} color="white" style={{ marginRight: 6 }} />
                <Text style={styles.filterButtonText}>Lọc</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Loading indicator khi đang load posts lần đầu */}
          {isLoading && !refreshing && (
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingTop: 8
            }}>
              <ActivityIndicator size="small" color="#4CAF50" />
              <Text style={{
                marginLeft: 8,
                color: '#666',
                fontSize: 12
              }}>
                Đang tải bài viết...
              </Text>
            </View>
          )}
        </View>

        {/* Post Cards */}
        {posts.map((post) => (
          <PostCard
            key={`${post.id}-${post.likes}-${post.isLiked}`} // ✅ Include likes and isLiked in key to force re-render
            id={post.id}
            userId={post.userId} // Thêm userId prop
            userName={post.userName}
            userAvatarText={post.userAvatarText}
            userAvatar={post.userAvatar}
            userInfo={post.userInfo} // Truyền thông tin user đầy đủ
            postTime={post.postTime}
            postImage={post.postImage}
            postImages={post.postImages} // Add this missing prop
            postTitle={post.postTitle}
            postContent={post.postContent}
            sport={post.sport}
            topic={post.topic}
            location={post.location}
            tags={post.tags}
            likes={post.likes}
            comments={post.comments}
            isLiked={post.isLiked} // ✅ Pass like status
            currentUserId={meId || undefined} // ✅ Pass current user ID
            onLike={(postId, userId) => console.log('Like pressed for post', postId)}
            onUnlike={(postId, userId) => console.log('Unlike pressed for post', postId)}
            onLikesUpdated={handleLikesUpdated} // ✅ Add likes update callback
            onComment={() => console.log('Comment pressed for post', post.id)}
            onShare={() => console.log('Share pressed for post', post.id)}
            onMenuPress={() => console.log('Menu pressed for post', post.id)}
            onViewDetail={() => handleViewDetail(post)}
            onShowDetail={() => handleViewDetail(post)}
            onFollow={handleFollowUpdate} // ✅ NEW: Pass callback to update global follow status
            isFollowing={followStatuses[post.userId || 0] || false} // ✅ NEW: Pass current follow status
            onUserPress={handleUserPress}
            onBlockUser={handleBlockUser} // ✅ Added block user callback
          />
        ))}

        {/* ✅ Pagination Loading Indicator */}
        {isLoadingMore && (
          <View style={{
            paddingVertical: 20,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <ActivityIndicator size="small" color="#4CAF50" />
            <Text style={{
              marginTop: 8,
              color: '#666',
              fontSize: 12,
            }}>
              Đang tải thêm bài viết...
            </Text>
          </View>
        )}

        {/* ✅ End of Posts Indicator */}
        {!hasNextPage && posts.length > 0 && (
          <View style={{
            paddingVertical: 20,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            {/* <Text style={{
              color: '#666',
              fontSize: 12,
              fontStyle: 'italic',
            }}>
              Đã hiển thị tất cả bài viết ({allPosts.length})
            </Text> */}
          </View>
        )}
      </ScrollView>

      {/* Floating Add Post Button - Center Bottom like heart icon */}
      <TouchableOpacity style={styles.floatingCenterButton} onPress={handleAddPost}>
        <Ionicons name="add" size={24} color="white" />
      </TouchableOpacity>

      {/* Create Text Post Modal */}
      <Modal
        visible={showCreateTextPost}
        animationType="slide"
        presentationStyle="fullScreen"
      >
        <CreateTextPostScreen
          onClose={handleCloseCreateTextPost}
          onPublish={handleCreateTextPost}
        />
      </Modal>

      {/* Post Detail Modal */}
      {selectedPost && (
        <PostDetailScreen
          key={selectedPost.id} // ✅ Add key to ensure proper re-mounting
          visible={showPostDetail}
          onClose={handleClosePostDetail}
          onCommentsUpdated={handleCommentsUpdated}
          onLikesUpdated={handleLikesUpdatedFromDetail} // ✅ Add likes update callback
          post={selectedPost}
        />
      )}

      {/* Chat Modal */}
      <Modal visible={showChatModal} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
          {activePartner ? (
            <ChatThread
              partnerId={activePartner}
              onClose={() => {
                setActivePartner(null);
                // Optionally disconnect WebSocket when closing chat
                // websocketService.disconnect();
              }}
              onMarkedRead={(pid) => {
                // Optimistically set unreadCount to 0 for this partner
                setConversations(prev => prev.map(c => c.partnerId === pid ? { ...c, unreadCount: 0 } : c));
              }}
            />
          ) : (
            <SafeAreaView style={{ flex: 1 }}>
              {/* Header */}
              <LinearGradient
                colors={['#6bbe92', '#7ed08f']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderBottomLeftRadius: 20,
                  borderBottomRightRadius: 20,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.2,
                  shadowRadius: 4,
                  elevation: 4,
                }}
              >
                <TouchableOpacity onPress={() => setShowChatModal(false)} style={{ padding: 8, marginRight: 8 }}>
                  <Ionicons name="arrow-back" size={24} color="white" />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: 'white', fontSize: 20, fontWeight: '700' }}>Tin nhắn</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, marginTop: 2 }}>Kết nối với bạn bè</Text>
                </View>
              </LinearGradient>

              {/* Search */}
              <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
                <View style={{
                  backgroundColor: 'white',
                  borderRadius: 20,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.1,
                  shadowRadius: 2,
                  elevation: 2,
                }}>
                  <Ionicons name="search" size={18} color="#666" />
                  <TextInput
                    placeholder="Tìm kiếm bạn bè..."
                    placeholderTextColor="#999"
                    style={{
                      marginLeft: 12,
                      flex: 1,
                      fontSize: 16,
                      color: '#000',
                    }}
                  />
                </View>
              </View>

              {/* Following horizontal list (people user follows) */}
              {followingList.length > 0 && (
                <View style={{ paddingHorizontal: 16, marginBottom: 16 }}>
                  <Text style={{ fontSize: 18, fontWeight: '600', color: '#000', marginBottom: 12 }}>Bạn bè</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {followingList.map((f, idx) => {
                      const id = f.Id;
                      const name = f.User_name || 'Người dùng';
                      const avatar = f.Avatar || '';
                      return (
                        <TouchableOpacity
                          key={id}
                          onPress={() => setActivePartner(id)}
                          style={{
                            alignItems: 'center',
                            marginRight: 16,
                            backgroundColor: 'white',
                            padding: 12,
                            borderRadius: 16,
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 1 },
                            shadowOpacity: 0.1,
                            shadowRadius: 2,
                            elevation: 2,
                          }}
                        >
                          <View style={{
                            width: 64,
                            height: 64,
                            borderRadius: 32,
                            backgroundColor: '#f0f0f0',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden',
                            borderWidth: 2,
                            borderColor: '#6bbe92',
                            marginBottom: 8,
                          }}>
                            {avatar ? (
                              <Image source={{ uri: avatar }} style={{ width: 64, height: 64 }} />
                            ) : (
                              <Text style={{ color: '#6bbe92', fontWeight: '700', fontSize: 20 }}>
                                {String(name).split(' ').map((s: any) => s[0]).slice(0, 2).join('').toUpperCase()}
                              </Text>
                            )}
                          </View>
                          <Text style={{
                            fontSize: 13,
                            fontWeight: '500',
                            color: '#000',
                            textAlign: 'center',
                            maxWidth: 80,
                          }}>
                            {String(name).length > 10 ? String(name).slice(0, 10) + '...' : String(name)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Chat List */}
              <ScrollView style={{ flex: 1, paddingHorizontal: 12 }} contentContainerStyle={{ paddingVertical: 8 }}>
                {conversations.length === 0 && (
                  <View style={{ alignItems: 'center', paddingTop: 40 }}>
                    <Ionicons name="chatbubble-outline" size={48} color="#ccc" />
                    <Text style={{ paddingTop: 12, paddingBottom: 6, color: '#999', fontSize: 16 }}>Chưa có cuộc trò chuyện nào</Text>
                    <Text style={{ color: '#ccc', fontSize: 14 }}>Bắt đầu trò chuyện với bạn bè của bạn</Text>
                  </View>
                )}

                {conversations.map((conv, idx) => {
                  // Skip if message object is invalid
                  const partner = conv.partner as any;
                  const name = partner?.User_name || partner?.UserName || partner?.username || `Người dùng`;
                  const avatar = partner?.Avatar || partner?.avatar || '';
                  const last = conv.lastMessage;
                  const timeText = last?.createdAt ? (() => { const d = new Date(String(last.createdAt)); return isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); })() : '';

                  return (
                    <TouchableOpacity
                      key={String(conv.partnerId)}
                      style={{
                        backgroundColor: 'white',
                        padding: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                        marginBottom: 1,
                        borderBottomWidth: 0.5,
                        borderBottomColor: '#f0f0f0',
                      }}
                      onPress={() => setActivePartner(conv.partnerId)}
                    >
                      <View style={{ position: 'relative', marginRight: 16 }}>
                        <View style={{
                          width: 56,
                          height: 56,
                          borderRadius: 28,
                          backgroundColor: '#6bbe92',
                          justifyContent: 'center',
                          alignItems: 'center',
                          overflow: 'hidden'
                        }}>
                          {avatar ? (
                            <Image source={{ uri: avatar.startsWith('http') ? avatar : API_BASE_URL + avatar }} style={{ width: 56, height: 56 }} />
                          ) : (
                            <Text style={{ color: 'white', fontWeight: '700', fontSize: 18 }}>
                              {String(name).split(' ').map((s: any) => s[0]).slice(0, 2).join('').toUpperCase()}
                            </Text>
                          )}
                        </View>
                        <View style={{
                          position: 'absolute',
                          bottom: 2,
                          right: 2,
                          width: 16,
                          height: 16,
                          borderRadius: 8,
                          backgroundColor: '#6bbe92',
                          borderWidth: 2,
                          borderColor: 'white',
                        }} />
                      </View>

                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontWeight: '700', fontSize: 16, color: '#000' }}>{name}</Text>
                          <Text style={{ color: '#999', fontSize: 12 }}>{timeText || ''}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                          <Text style={{ color: '#666', flex: 1, fontSize: 14 }} numberOfLines={1}>{last?.content}</Text>
                          {conv.unreadCount > 0 && (
                            <View style={{
                              marginLeft: 12,
                              backgroundColor: '#6bbe92',
                              minWidth: 20,
                              height: 20,
                              borderRadius: 10,
                              justifyContent: 'center',
                              alignItems: 'center',
                              paddingHorizontal: 6,
                            }}>
                              <Text style={{
                                color: 'white',
                                fontSize: 11,
                                fontWeight: '600',
                                textAlign: 'center',
                                lineHeight: 16,
                              }}>
                                {conv.unreadCount}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </SafeAreaView>
          )}
        </SafeAreaView>
      </Modal>

      {/* Notification Modal */}
      <NotificationModal
        visible={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
      />

      {/* Filter Modal */}
      <FilterModal
        visible={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        onApplyFilter={handleApplyFilter}
        blockedUserIds={blockedUserIds}
      />

      {/* Search Results Screen */}
      <SearchResultsScreen
        visible={showSearchResults}
        onClose={() => setShowSearchResults(false)}
        initialSearchText={searchText}
        blockedUserIds={blockedUserIds}
      />

      {/* User Profile Screen */}
      {selectedUser && (
        <UserProfileScreen
          visible={showUserProfile}
          onClose={handleCloseUserProfile}
          user={selectedUser}
        />
      )}

      {/* Video Detail Screen */}
      {selectedVideo && (
        <VideoDetailScreen
          visible={showVideoDetail}
          onClose={handleCloseVideoDetail}
          post={selectedVideo}
        />
      )}

      {/* Post Detail Screen from Profile */}
      {selectedPost && showPostDetail && (
        <PostDetailScreen
          visible={showPostDetail}
          onClose={handleClosePostDetail}
          onCommentsUpdated={handleCommentsUpdated}
          post={selectedPost}
        />
      )}
    </SafeAreaView>
  );
}
