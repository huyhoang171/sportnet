import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Platform,
  TextInput,
  FlatList,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { 
  searchAll, 
  searchPosts, 
  searchUsers, 
  API_BASE_URL,
  checkFollowStatus,
  followUser,
  unfollowUser
} from '../services/api.service';
import { cacheService } from '../services/cache.service';
import PostDetailScreen from './PostDetailScreen';
import UserProfileScreen from './UserProfileScreen';
import VideoDetailScreen from './VideoDetailScreen';

interface SearchResultsScreenProps {
  visible: boolean;
  onClose: () => void;
  initialSearchText?: string;
  blockedUserIds?: number[]; // ✅ Add blocked users prop
}

type TabType = 'all' | 'posts' | 'people';

interface TabItem {
  key: TabType;
  title: string;
  icon: string;
}

const SearchResultsScreen: React.FC<SearchResultsScreenProps> = ({
  visible,
  onClose,
  initialSearchText = '',
  blockedUserIds = [] // ✅ Add blocked users with default empty array
}) => {
  const [searchText, setSearchText] = useState(initialSearchText);
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [loading, setLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    posts: any[];
    users: any[];
    userPosts: any[]; // Bài viết từ những user được tìm thấy
  }>({
    posts: [],
    users: [],
    userPosts: [],
  });
  const [hasSearched, setHasSearched] = useState(false);
  const [followStates, setFollowStates] = useState<{ [key: number]: boolean }>({});
  const [followingActions, setFollowingActions] = useState<{ [key: number]: boolean }>({});
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [postDetailVisible, setPostDetailVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [userProfileVisible, setUserProfileVisible] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const [videoDetailVisible, setVideoDetailVisible] = useState(false);

  useEffect(() => {
    if (initialSearchText && visible) {
      performSearch(initialSearchText);
    }
  }, [initialSearchText, visible]);

  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const user = await cacheService.getCurrentUser();
        setCurrentUser(user);
      } catch (error) {
        console.error('Error loading current user:', error);
      }
    };
    
    if (visible) {
      loadCurrentUser();
    }
  }, [visible]);

  // ✅ Function để lọc posts từ users bị chặn
  const filterPostsByBlockedUsers = (posts: any[]): any[] => {
    if (!blockedUserIds || blockedUserIds.length === 0) return posts;

    return posts.filter(post => {
      const postAuthorId = post.Id_account || post.User_id || post.account?.Id;
      const isBlocked = blockedUserIds.includes(Number(postAuthorId));
      
      if (isBlocked) {
        console.log('🚫 [SearchResults] Filtering out post from blocked user:', {
          postId: post.Id,
          title: post.Title,
          authorId: postAuthorId
        });
      }
      
      return !isBlocked;
    });
  };

  // ✅ Function để lọc users bị chặn
  const filterBlockedUsers = (users: any[]): any[] => {
    if (!blockedUserIds || blockedUserIds.length === 0) return users;

    return users.filter(user => {
      const userId = user.Id || user.id;
      const isBlocked = blockedUserIds.includes(Number(userId));
      
      if (isBlocked) {
        console.log('🚫 [SearchResults] Filtering out blocked user:', {
          userId,
          name: user.Fullname || user.User_name
        });
      }
      
      return !isBlocked;
    });
  };

  const performSearch = async (query: string) => {
    if (!query.trim()) {
      setSearchResults({ posts: [], users: [], userPosts: [] });
      setHasSearched(false);
      return;
    }

    setLoading(true);
    setHasSearched(true);

    try {
      if (activeTab === 'all') {
        const result = await searchAll(query, 10, 10);
        
        // ✅ Apply blocked user filtering
        const filteredPosts = filterPostsByBlockedUsers(Array.isArray(result.posts) ? result.posts : []);
        const filteredUsers = filterBlockedUsers(Array.isArray(result.users) ? result.users : []);
        const filteredUserPosts = filterPostsByBlockedUsers(Array.isArray(result.userPosts) ? result.userPosts : []);
        
        const newResults = {
          posts: filteredPosts,
          users: filteredUsers,
          userPosts: filteredUserPosts,
        };
        
        console.log('🔍 [SearchResults] Filtered search results:', {
          originalPosts: (Array.isArray(result.posts) ? result.posts : []).length,
          filteredPosts: filteredPosts.length,
          originalUsers: (Array.isArray(result.users) ? result.users : []).length,
          filteredUsers: filteredUsers.length,
          originalUserPosts: (Array.isArray(result.userPosts) ? result.userPosts : []).length,
          filteredUserPosts: filteredUserPosts.length,
        });
        
        setSearchResults(newResults);
        
        // Kiểm tra follow status cho users
        if (newResults.users.length > 0) {
          await checkFollowStatuses(newResults.users);
        }
      } else if (activeTab === 'posts') {
        const posts = await searchPosts(query, 20);
        const filteredPosts = filterPostsByBlockedUsers(Array.isArray(posts) ? posts : []);
        
        console.log('🔍 [SearchResults] Filtered posts search:', {
          original: (Array.isArray(posts) ? posts : []).length,
          filtered: filteredPosts.length,
        });
        
        setSearchResults(prev => ({ 
          ...prev, 
          posts: filteredPosts
        }));
      } else if (activeTab === 'people') {
        const users = await searchUsers(query, 20);
        const filteredUsers = filterBlockedUsers(Array.isArray(users) ? users : []);
        
        console.log('🔍 [SearchResults] Filtered users search:', {
          original: (Array.isArray(users) ? users : []).length,
          filtered: filteredUsers.length,
        });
        
        setSearchResults(prev => ({ 
          ...prev, 
          users: filteredUsers
        }));
        
        // Kiểm tra follow status cho users
        if (filteredUsers.length > 0) {
          await checkFollowStatuses(filteredUsers);
        }
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults({ posts: [], users: [], userPosts: [] });
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    performSearch(searchText);
  };

  const handleTabChange = (newTab: TabType) => {
    setActiveTab(newTab);
    if (searchText.trim()) {
      performSearch(searchText);
    }
  };

  // Kiểm tra trạng thái follow cho tất cả users
  const checkFollowStatuses = async (users: any[]) => {
    if (!currentUser?.id || !users.length) return;

    const newFollowStates: { [key: number]: boolean } = {};
    
    try {
      const statusChecks = users.map(async (user) => {
        if (user.Id === currentUser.id) return; // Không check với chính mình
        
        try {
          const result = await checkFollowStatus(currentUser.id, user.Id);
          newFollowStates[user.Id] = result?.success ? (result.isFollowing || false) : false;
        } catch (error) {
          console.error(`Error checking follow status for user ${user.Id}:`, error);
          newFollowStates[user.Id] = false;
        }
      });

      await Promise.all(statusChecks);
      setFollowStates(newFollowStates);
    } catch (error) {
      console.error('Error checking follow statuses:', error);
    }
  };

  // Handle follow/unfollow action
  const handleFollowToggle = async (targetUserId: number) => {
    if (!currentUser?.id || followingActions[targetUserId]) return;
    
    setFollowingActions(prev => ({ ...prev, [targetUserId]: true }));
    
    try {
      const isCurrentlyFollowing = followStates[targetUserId];
      
      if (isCurrentlyFollowing) {
        await unfollowUser(currentUser.id, targetUserId);
        setFollowStates(prev => ({ ...prev, [targetUserId]: false }));
      } else {
        await followUser(currentUser.id, targetUserId);
        setFollowStates(prev => ({ ...prev, [targetUserId]: true }));
      }
    } catch (error) {
      console.error('Error toggling follow status:', error);
    } finally {
      setFollowingActions(prev => ({ ...prev, [targetUserId]: false }));
    }
  };

  // Handle mở post detail
  const handlePostPress = (post: any) => {
    // Chuyển đổi format từ backend sang format PostDetailScreen expects
    const formattedPost = {
      id: post.Id.toString(),
      userId: post.account?.Id, // Add userId for follow functionality
      author: post.account?.Fullname || post.account?.User_name || 'Unknown',
      avatar: post.account?.Avatar || '',
      timeAgo: formatTimeAgo(post.Time),
      title: post.Title || '',
      content: post.Content || '',
      image: post.images && post.images.length > 0 ? post.images[0].Url : null,
      images: post.images || [],
      likes: post._count?.likes || 0,
      comments: post._count?.comments || 0,
      sport: post.Sports || '',
      topic: post.Topic || '',
      location: post.Address || '',
      isLiked: false // Sẽ được check trong PostDetailScreen
    };
    
    setSelectedPost(formattedPost);
    setPostDetailVisible(true);
  };

  // Helper function để format time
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

  const handlePostDetailClose = () => {
    setPostDetailVisible(false);
    setSelectedPost(null);
  };

  // Handle mở user profile
  const handleUserPress = (user: any) => {
    setSelectedUser(user);
    setUserProfileVisible(true);
  };

  const handleUserProfileClose = () => {
    setUserProfileVisible(false);
    setSelectedUser(null);
  };

  const handleShowVideoDetail = (video: any) => {
    console.log('🎥 [SearchResults] handleShowVideoDetail called with:', video);
    setSelectedVideo(video);
    setVideoDetailVisible(true);
  };

  const handleVideoDetailClose = () => {
    console.log('🎥 [SearchResults] handleVideoDetailClose called');
    setVideoDetailVisible(false);
    setSelectedVideo(null);
  };

  const handleShowPostDetailFromProfile = (post: any) => {
    console.log('📝 [SearchResults] handleShowPostDetailFromProfile called with:', post);
    setSelectedPost(post);
    setPostDetailVisible(true);
  };

  const tabs: TabItem[] = [
    { key: 'all', title: 'Tất cả', icon: 'grid-outline' },
    { key: 'posts', title: 'Bài viết', icon: 'document-text-outline' },
    { key: 'people', title: 'Mọi người', icon: 'people-outline' },
  ];

  const renderTabBar = () => (
    <View style={styles.tabBarContainer}>
      <View style={styles.tabBarContent}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.tabItem,
              activeTab === tab.key && styles.activeTabItem
            ]}
            onPress={() => handleTabChange(tab.key)}
            activeOpacity={0.7}
          >
            <Ionicons 
              name={tab.icon as any} 
              size={20} 
              color={activeTab === tab.key ? '#4CAF50' : '#666'} 
              style={styles.tabIcon}
            />
            <Text style={[
              styles.tabTitle,
              activeTab === tab.key && styles.activeTabTitle
            ]}>
              {tab.title}
            </Text>
            {activeTab === tab.key && <View style={styles.activeTabIndicator} />}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderEmptyState = (type: string) => (
    <View style={styles.emptyStateContainer}>
      <View style={styles.emptyStateIcon}>
        <Ionicons 
          name={
            type === 'posts' ? 'document-text-outline' :
            type === 'people' ? 'people-outline' :
            'search-outline'
          } 
          size={48} 
          color="#ccc" 
        />
      </View>
      <Text style={styles.emptyStateTitle}>
        Không tìm thấy {type === 'all' ? 'kết quả' : type === 'posts' ? 'bài viết' : 'người dùng'} nào
      </Text>
      <Text style={styles.emptyStateSubtitle}>
        {searchText ? `Thử tìm kiếm với từ khóa khác hoặc kiểm tra chính tả` : 'Nhập từ khóa để bắt đầu tìm kiếm'}
      </Text>
    </View>
  );

  const renderPeople = () => {
    if (loading) {
      return (
        <View style={styles.emptyStateContainer}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.emptyStateTitle}>Đang tìm kiếm...</Text>
        </View>
      );
    }

    if (!hasSearched) {
      return renderEmptyState('people');
    }

    const users = Array.isArray(searchResults.users) ? searchResults.users : [];
    
    if (users.length === 0) {
      return renderEmptyState('people');
    }

    return (
      <View style={styles.peopleList}>
        {users.map((user: any) => {
          const isOwnProfile = currentUser?.id === user.Id;
          const isFollowing = followStates[user.Id] || false;
          const isActionLoading = followingActions[user.Id] || false;
          
          return (
            <TouchableOpacity 
              key={user.Id} 
              style={styles.personItem}
              onPress={() => handleUserPress(user)}
              activeOpacity={0.7}
            >
              <Image 
                source={{ 
                  uri: user.Avatar ? 
                    (user.Avatar.startsWith('http') ? user.Avatar : `${API_BASE_URL}${user.Avatar}`) : 
                    'https://i.pravatar.cc/150?img=1' 
                }} 
                style={styles.personAvatar} 
              />
              <View style={styles.personInfo}>
                <Text style={styles.personName}>{user.Fullname || user.User_name}</Text>
                <Text style={styles.personSport}>
                  {user.Story || `@${user.User_name}`}
                </Text>
                {user._count && (
                  <Text style={styles.personStats}>
                    {user._count.posts || 0} bài viết • {user._count.followers || 0} người theo dõi
                  </Text>
                )}
              </View>
              {!isOwnProfile && (
                <TouchableOpacity 
                  style={[
                    styles.followButton,
                    isFollowing && styles.followingButton,
                    isActionLoading && styles.followButtonDisabled
                  ]}
                  onPress={(e) => {
                    e.stopPropagation(); // Prevent triggering user profile
                    handleFollowToggle(user.Id);
                  }}
                  disabled={isActionLoading}
                >
                  {isActionLoading ? (
                    <ActivityIndicator size="small" color={isFollowing ? "#4CAF50" : "#fff"} />
                  ) : (
                    <Text style={[
                      styles.followButtonText,
                      isFollowing && styles.followingButtonText
                    ]}>
                      {isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
                    </Text>
                  )}
                </TouchableOpacity>
              )}
              {isOwnProfile && (
                <View style={styles.ownProfileBadge}>
                  <Text style={styles.ownProfileText}>Bạn</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const renderPosts = () => {
    if (loading) {
      return (
        <View style={styles.emptyStateContainer}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.emptyStateTitle}>Đang tìm kiếm...</Text>
        </View>
      );
    }

    if (!hasSearched) {
      return renderEmptyState('posts');
    }

    const posts = Array.isArray(searchResults.posts) ? searchResults.posts : [];
    const userPosts = Array.isArray(searchResults.userPosts) ? searchResults.userPosts : [];
    
    // Kết hợp cả bài viết từ search thông thường và bài viết từ user
    const allPosts = [...posts, ...userPosts];

    if (allPosts.length === 0) {
      return renderEmptyState('posts');
    }

    return (
      <View style={styles.postsList}>
        {allPosts.map((post: any, index: number) => (
          <TouchableOpacity 
            key={`${post.Id}_${index}`} 
            style={styles.postItem}
            onPress={() => handlePostPress(post)}
            activeOpacity={0.7}
          >
            {post.images && post.images.length > 0 && (
              <Image 
                source={{ uri: post.images[0].Url }} 
                style={styles.postImage} 
              />
            )}
            <View style={styles.postContent}>
              <Text style={styles.postTitle} numberOfLines={2}>
                {post.Title || post.Content}
              </Text>
              <Text style={styles.postMeta}>
                {post.account?.Fullname || post.account?.User_name} • {new Date(post.Time).toLocaleDateString('vi-VN')}
              </Text>
              <View style={styles.postSport}>
                <Ionicons name="text-outline" size={14} color="#4CAF50" />
                <Text style={styles.postSportText}>
                  {userPosts.some(p => p.Id === post.Id) ? 'Từ người dùng tìm thấy' : (post.Sports || 'Bài viết')}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const renderAllResults = () => (
    <ScrollView style={styles.contentContainer} showsVerticalScrollIndicator={false}>
      {/* Quick Filters */}
      {/* <View style={styles.quickFiltersContainer}>
        <Text style={styles.sectionTitle}>Bộ lọc</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {['Gần đây', 'Bạn bè', 'Địa điểm', 'Thể thao'].map((filter, index) => (
            <TouchableOpacity key={index} style={styles.filterChip}>
              <Text style={styles.filterChipText}>{filter}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View> */}

      {/* Sample result sections */}
      <View style={styles.resultSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Mọi người</Text>
          <TouchableOpacity onPress={() => setActiveTab('people')}>
            <Text style={styles.seeAllText}>Xem tất cả</Text>
          </TouchableOpacity>
        </View>
        {renderPeople()}
      </View>

      <View style={styles.resultSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Bài viết</Text>
          <TouchableOpacity onPress={() => setActiveTab('posts')}>
            <Text style={styles.seeAllText}>Xem tất cả</Text>
          </TouchableOpacity>
        </View>
        {renderPosts()}
      </View>

      {/* Hiển thị bài viết từ những user được tìm thấy */}
      {/* {searchResults.userPosts && searchResults.userPosts.length > 0 && (
        <View style={styles.resultSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Bài viết từ người dùng tìm thấy</Text>
            <TouchableOpacity onPress={() => setActiveTab('posts')}>
              <Text style={styles.seeAllText}>Xem tất cả</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.postsList}>
            {searchResults.userPosts.slice(0, 3).map((post: any, index: number) => (
              <TouchableOpacity 
                key={`userPost_${post.Id}_${index}`} 
                style={styles.postItem}
                onPress={() => handlePostPress(post)}
                activeOpacity={0.7}
              >
                {post.images && post.images.length > 0 && (
                  <Image source={{ uri: post.images[0].Url }} style={styles.postImage} />
                )}
                <View style={styles.postContent}>
                  <Text style={styles.postTitle} numberOfLines={2}>
                    {post.Title || post.Content}
                  </Text>
                  <Text style={styles.postMeta}>
                    {post.account?.Fullname || post.account?.User_name} • {new Date(post.Time).toLocaleDateString('vi-VN')}
                  </Text>
                  <View style={styles.postSport}>
                    <Ionicons name="person-outline" size={14} color="#4CAF50" />
                    <Text style={styles.postSportText}>Từ người dùng tìm thấy</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )} */}
    </ScrollView>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'all':
        return renderAllResults();
      case 'posts':
        return (
          <ScrollView style={styles.contentContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.resultSection}>
              {renderPosts()}
            </View>
          </ScrollView>
        );
      case 'people':
        return (
          <ScrollView style={styles.contentContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.resultSection}>
              {renderPeople()}
            </View>
          </ScrollView>
        );
      default:
        return renderAllResults();
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
    >
      <SafeAreaView style={styles.container}>
        <StatusBar backgroundColor="#fff" barStyle="dark-content" />
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Tìm kiếm..."
              placeholderTextColor="#999"
              value={searchText}
              onChangeText={setSearchText}
              autoFocus={false}
              returnKeyType="search"
              onSubmitEditing={handleSearch}
            />
            {searchText.length > 0 && (
              <TouchableOpacity 
                onPress={() => {
                  setSearchText('');
                  setSearchResults({ posts: [], users: [], userPosts: [] });
                  setHasSearched(false);
                }} 
                style={styles.clearButton}
              >
                <Ionicons name="close-circle" size={20} color="#666" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Tab Bar */}
        {renderTabBar()}

        {/* Content */}
        {renderContent()}
      </SafeAreaView>

      {/* PostDetailScreen Modal */}
      {selectedPost && (
        <PostDetailScreen
          visible={postDetailVisible}
          onClose={handlePostDetailClose}
          post={selectedPost}
          onCommentsUpdated={(newCount) => {
            // Cập nhật comment count nếu cần
            if (selectedPost) {
              setSelectedPost((prev: any) => ({ ...prev, comments: newCount }));
            }
          }}
        />
      )}

      {/* UserProfileScreen Modal */}
      {selectedUser && (
        <UserProfileScreen
          visible={userProfileVisible}
          onClose={handleUserProfileClose}
          user={selectedUser}
        />
      )}

      {/* Video Detail Screen */}
      {selectedVideo && (
        <VideoDetailScreen
          visible={videoDetailVisible}
          onClose={handleVideoDetailClose}
          post={selectedVideo}
        />
      )}

      {/* Post Detail Screen from Profile */}
      {selectedPost && postDetailVisible && (
        <PostDetailScreen
          visible={postDetailVisible}
          onClose={handlePostDetailClose}
          post={selectedPost}
        />
      )}
    </Modal>
  );
};

const styles = {
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    paddingVertical: 4,
  },
  clearButton: {
    padding: 4,
  },
  
  // Tab Bar Styles
  tabBarContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  tabBarContent: {
    flexDirection: 'row' as const,
    justifyContent: 'space-evenly' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginHorizontal: 4,
    borderRadius: 20,
    backgroundColor: 'transparent',
    position: 'relative' as const,
  },
  activeTabItem: {
    backgroundColor: '#f0f8f0',
  },
  tabIcon: {
    marginRight: 6,
  },
  tabTitle: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: '#666',
    textAlign: 'center' as const,
  },
  activeTabTitle: {
    color: '#4CAF50',
  },
  activeTabIndicator: {
    position: 'absolute' as const,
    bottom: -1,
    left: '50%' as const,
    transform: [{ translateX: -20 }] as any,
    width: 40,
    height: 2,
    backgroundColor: '#4CAF50',
    borderRadius: 1,
  },

  // Content Styles
  contentContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  
  // Quick Filters
  quickFiltersContainer: {
    padding: 16,
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  filterChip: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 12,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '500' as const,
    color: '#333',
  },

  // Result Sections
  resultSection: {
    backgroundColor: '#fff',
    marginBottom: 8,
    paddingVertical: 16,
  },
  sectionHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: '#333',
  },
  seeAllText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#4CAF50',
  },

  // Empty State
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

  // People List
  peopleList: {
    paddingHorizontal: 16,
  },
  personItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: '#fff',
    padding: 16,
    marginBottom: 8,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  personAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  personInfo: {
    flex: 1,
  },
  personName: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#333',
    marginBottom: 4,
  },
  personSport: {
    fontSize: 14,
    color: '#666',
  },
  followButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  followButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  followingButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  followingButtonText: {
    color: '#4CAF50',
  },
  followButtonDisabled: {
    opacity: 0.6,
  },
  ownProfileBadge: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  ownProfileText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  personStats: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },

  // Posts List
  postsList: {
    paddingHorizontal: 16,
  },
  postItem: {
    flexDirection: 'row' as const,
    backgroundColor: '#fff',
    padding: 12,
    marginBottom: 8,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  postImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 12,
  },
  postContent: {
    flex: 1,
    justifyContent: 'space-between' as const,
  },
  postTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#333',
    marginBottom: 4,
    lineHeight: 20,
  },
  postMeta: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  postSport: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  postSportText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600' as const,
    marginLeft: 4,
  },
};

export default SearchResultsScreen;
