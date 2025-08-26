import CreatePostScreen from '@/components/CreatePostScreen';
import CreateTextPostScreen from '@/components/CreateTextPostScreen';
import PostCard from '@/components/PostCard';
import PostDetailScreen from '@/components/PostDetailScreen';
import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect } from 'react';
import {
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  RefreshControl
} from "react-native";
import { styles } from '../../styles/HomeStyles';
import { getAllPosts } from '../../../services/api.service';

export default function HomeScreen() {
  const [posts, setPosts] = useState<any[]>([]);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showCreateTextPost, setShowCreateTextPost] = useState(false);
  const [showPostDetail, setShowPostDetail] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Load posts khi component mount
  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = async () => {
    try {
      setIsLoading(true);
      const response = await getAllPosts();
      console.log('📋 Home - getAllPosts response:', response);
      
      if (response.success && response.data) {
        // Transform API data to match component format
        const transformedPosts = response.data.map((post: any) => {
          console.log('🔄 Transforming post:', {
            id: post.Id,
            title: post.Title,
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
          };
          
          console.log('✅ Transformed post:', {
            id: transformedPost.id,
            title: transformedPost.postTitle,
            postImages: transformedPost.postImages,
            imageCount: transformedPost.postImages?.length || 0
          });
          
          return transformedPost;
        });
        setPosts(transformedPosts);
      } else {
        console.error('Failed to load posts');
        // Fallback to sample data if API fails
        setPosts(getSamplePosts());
      }
    } catch (error) {
      console.error('Error loading posts:', error);
      // Fallback to sample data if API fails
      setPosts(getSamplePosts());
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPosts();
    setRefreshing(false);
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const postTime = new Date(dateString);
    const diffMs = now.getTime() - postTime.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) {
      return `${diffDays} ngày trước`;
    } else if (diffHours > 0) {
      return `${diffHours} giờ trước`;
    } else {
      return 'Vừa xong';
    }
  };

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
      topic: "Tìm bạn",
      location: "TP.HCM",
      tags: [] as string[],
      likes: 24,
      comments: 10,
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
    }
  ];

  const handleAddPost = () => {
    setShowCreatePost(true);
  };

  const handleCloseCreatePost = () => {
    setShowCreatePost(false);
  };

  const handleShowCreateTextPost = () => {
    setShowCreatePost(false);
    setShowCreateTextPost(true);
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
    await loadPosts();
    setShowCreateTextPost(false);
  };

  const handleCreateVideoPost = async () => {
    // Demo thêm bài viết video - trong tương lai có thể tích hợp API
    const newPost = {
      id: (posts.length + 1).toString(),
      userName: "Nguyễn Thị C",
      userAvatarText: "TC",
      userAvatar: "https://i.pravatar.cc/150?img=4",
      postTime: "Vừa xong",
      postImage: "https://images.unsplash.com/photo-1551698618-1dfe5d97d256?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      postTitle: "VIDEO HƯỚNG DẪN KỸ THUẬT TENNIS CƠ BẢN 🎾📹",
      postContent: "Video hướng dẫn các kỹ thuật cơ bản trong tennis cho người mới bắt đầu.",
      sport: "Tennis",
      topic: "Tìm bạn",
      location: "Hà Nội",
      tags: [],
      likes: 0,
      comments: 0,
    };
    setPosts([newPost, ...posts]);
    setShowCreatePost(false);
  };

  const getTopicLabel = (topicId: string): string => {
    const topicMap: { [key: string]: string } = {
      'find-friends': 'Tìm bạn',
      'tournament': 'Giải đấu',
      'recruitment': 'Tuyển thành viên'
    };
    return topicMap[topicId] || 'Khác';
  };

  const handleViewDetail = (post: any) => {
    setSelectedPost({
      id: post.id,
      author: post.userName,
      avatar: post.userAvatar || `https://i.pravatar.cc/150?img=${post.id}`,
      timeAgo: post.postTime,
      title: post.postTitle,
      content: post.postContent || post.postTitle,
      image: post.postImage || "https://images.unsplash.com/photo-1574629810360-7efbbe195018?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
      images: post.postImages || [], // Add multiple images support
      likes: post.likes,
      comments: post.comments,
      sport: post.sport,
      topic: post.topic,
      location: post.location,
    });
    setShowPostDetail(true);
  };

  const handleClosePostDetail = () => {
    setShowPostDetail(false);
    setSelectedPost(null);
    // Refresh posts to get updated comment count
    loadPosts();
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
    }
  };
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      {/* Header */}
  <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }]}> 
        <View style={styles.headerTop}>
          <Text style={styles.logo}>$ SPORTNET</Text>
          <View style={styles.headerIcons}>
            <TouchableOpacity style={styles.iconButton}>
              <Ionicons name="notifications-outline" size={24} color="white" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton}>
              <Ionicons name="chatbubble-outline" size={24} color="white" />
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput 
            style={styles.searchInput}
            placeholder="Bạn đang nghĩ gì?"
            placeholderTextColor="#666"
          />
        </View>
      </View>

      <ScrollView 
        style={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#4CAF50']}
            tintColor="#4CAF50"
          />
        }
      >
        {/* User Info Card */}
        <View style={styles.userCard}>
          <Text style={styles.sectionTitle}>Bảng tin</Text>
          <Text style={styles.sectionSubtitle}>Nhận gửi những hoạt động thể thao mới</Text>
          
          <View style={styles.userInfo}>
            <View style={styles.userAvatar}>
              <Text style={styles.avatarText}>NA</Text>
            </View>
            <View style={styles.userDetails}>
              <Text style={styles.userName}>Nguyễn Văn An</Text>
              <Text style={styles.userStatus}>Sinh viên</Text>
              <Text style={styles.userDescription}>
                Tìm 2 bạn nam đá bóng sáng chủ nhật
              </Text>
            </View>
            <TouchableOpacity style={styles.followButton}>
              <Text style={styles.followButtonText}>Kết bạn</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.postActions}>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionText}>Bình luận</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionText}>Tạo kèo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionText}>ĐẤU CỦA</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Post Cards */}
        {posts.map((post) => (
          <PostCard
            key={post.id}
            id={post.id}
            userId={post.userId} // Thêm userId prop
            userName={post.userName}
            userAvatarText={post.userAvatarText}
            userAvatar={post.userAvatar}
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
            onComment={() => console.log('Comment pressed for post', post.id)}
            onMessage={() => console.log('Message pressed for post', post.id)}
            onShare={() => console.log('Share pressed for post', post.id)}
            onMenuPress={() => console.log('Menu pressed for post', post.id)}
            onViewDetail={() => handleViewDetail(post)}
            onShowDetail={() => handleViewDetail(post)}
          />
        ))}
      </ScrollView>
      
      {/* Floating Add Post Button - Center Bottom like heart icon */}
      <TouchableOpacity style={styles.floatingCenterButton} onPress={handleAddPost}>
        <Ionicons name="add" size={24} color="white" />
      </TouchableOpacity>

      {/* Create Post Modal */}
      <Modal
        visible={showCreatePost}
        animationType="slide"
        presentationStyle="fullScreen"
      >
        <CreatePostScreen
          onClose={handleCloseCreatePost}
          onCreateTextPost={handleShowCreateTextPost}
          onCreateVideoPost={handleCreateVideoPost}
        />
      </Modal>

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
          visible={showPostDetail}
          onClose={handleClosePostDetail}
          onCommentsUpdated={handleCommentsUpdated}
          post={selectedPost}
        />
      )}
    </SafeAreaView>
  );
}

