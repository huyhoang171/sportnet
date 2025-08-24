import CreatePostScreen from '@/components/CreatePostScreen';
import CreateTextPostScreen from '@/components/CreateTextPostScreen';
import PostCard from '@/components/PostCard';
import PostDetailScreen from '@/components/PostDetailScreen';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { styles } from '../../styles/HomeStyles';

export default function HomeScreen() {
  const [posts, setPosts] = useState([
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
  ]);

  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showCreateTextPost, setShowCreateTextPost] = useState(false);
  const [showPostDetail, setShowPostDetail] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);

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

  const handleCreateTextPost = (postData: {
    title: string;
    content: string;
    location: string;
    isPublic: boolean;
    tags: string[];
    images: string[];
    topic: string;
  }) => {
    // Tạo bài viết mới từ dữ liệu
    const newPost = {
      id: (posts.length + 1).toString(),
      userName: "Bạn", // Hoặc lấy từ user context
      userAvatarText: "B",
      userAvatar: "https://i.pravatar.cc/150?img=2",
      postTime: "Vừa xong",
      postImage: postData.images.length > 0 ? postData.images[0] : "",
      postTitle: postData.title,
      postContent: postData.content,
      sport: postData.tags.length > 0 ? postData.tags[0] : "Thể thao",
      topic: getTopicLabel(postData.topic),
      location: postData.location || "Không xác định",
      tags: postData.tags.slice(1), // Lấy các tags khác ngoài môn thể thao
      likes: 0,
      comments: 0,
    };
    setPosts([newPost, ...posts]);
    setShowCreateTextPost(false);
  };

  const handleCreateVideoPost = () => {
    // Demo thêm bài viết video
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
      avatar: post.userAvatar || "https://i.pravatar.cc/150?img=5",
      timeAgo: post.postTime,
      title: post.postTitle,
      content: post.postContent || post.postTitle,
      image: post.postImage || "https://images.unsplash.com/photo-1574629810360-7efbbe195018?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80",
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

      <ScrollView style={styles.content}>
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
            userName={post.userName}
            userAvatarText={post.userAvatarText}
            userAvatar={post.userAvatar}
            postTime={post.postTime}
            postImage={post.postImage}
            postTitle={post.postTitle}
            postContent={post.postContent}
            sport={post.sport}
            topic={post.topic}
            location={post.location}
            tags={post.tags}
            likes={post.likes}
            comments={post.comments}
            onLike={() => console.log('Like pressed for post', post.id)}
            onComment={() => console.log('Comment pressed for post', post.id)}
            onMessage={() => console.log('Message pressed for post', post.id)}
            onShare={() => console.log('Share pressed for post', post.id)}
            onMenuPress={() => console.log('Menu pressed for post', post.id)}
            onViewDetail={() => handleViewDetail(post)}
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
          post={selectedPost}
        />
      )}
    </SafeAreaView>
  );
}
