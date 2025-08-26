import ChatThread from '@/components/ChatThread';
import CreatePostScreen from '@/components/CreatePostScreen';
import CreateTextPostScreen from '@/components/CreateTextPostScreen';
import PostCard from '@/components/PostCard';
import PostDetailScreen from '@/components/PostDetailScreen';
import { API_BASE_URL, ChatMessage, FollowingItem, getChatHistory, getFollowing } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { ConversationSummary, groupByPartner } from '@/services/chat.utils';
import { websocketService } from '@/services/websocket.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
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
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activePartner, setActivePartner] = useState<number | null>(null);
  const [meId, setMeId] = useState<number | null>(null);
  const [followingList, setFollowingList] = useState<FollowingItem[]>([]);

  useEffect(() => {
    // Load initial data: fetch chat history & following immediately on Home mount
  }, []);

  // Fetch chat history and following as soon as Home mounts (so header badge shows correct unread counts)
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

        const [hist, following] = await Promise.all([
          getChatHistory(me.id),
          getFollowing(me.id),
        ]);

        if (!mounted) return;

        setChatHistory(hist || []);
        setFollowingList(following || []);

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
      <LinearGradient
        colors={['#6bbe92', '#7ed08f']}
        style={{ height: 20, justifyContent: "center" }}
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
          paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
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
          }}>
            <Text style={{
              color: '#6bbe92',
              fontSize: 20,
              fontWeight: '700',
            }}>
              SN
            </Text>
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
                
                const [hist, following] = await Promise.all([
                  getChatHistory(me.id),
                  getFollowing(me.id),
                ]);
        
                setChatHistory(hist || []);
                setFollowingList(following || []);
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
            <Ionicons name="chatbubble-outline" size={24} color="white" />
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
                    borderRadius: 8,
                    minWidth: 16,
                    height: 16,
                    justifyContent: 'center',
                    alignItems: 'center',
                    paddingHorizontal: 4,
                  }}>
                    <Text style={{ color: 'white', fontSize: 10, fontWeight: '600' }}>{totalUnread > 99 ? '99+' : totalUnread}</Text>
                  </View>
                );
              })()}
          </TouchableOpacity>
          
          <TouchableOpacity style={{ position: 'relative' }}>
            <Ionicons name="notifications-outline" size={24} color="white" />
            <View style={{
              position: 'absolute',
              top: -2,
              right: -2,
              backgroundColor: 'red',
              borderRadius: 8,
              width: 16,
              height: 16,
              justifyContent: 'center',
              alignItems: 'center',
            }}>
              <Text style={{ color: 'white', fontSize: 10, fontWeight: '600' }}>1</Text>
            </View>
          </TouchableOpacity>
        </View>
      </LinearGradient>
      
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
        <TextInput 
          style={styles.searchInput}
          placeholder="Bạn đang nghĩ gì?"
          placeholderTextColor="#666"
        />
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
                                {String(name).split(' ').map((s:any) => s[0]).slice(0,2).join('').toUpperCase()}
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
                            {String(name).length > 10 ? String(name).slice(0,10) + '...' : String(name)}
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
                              {String(name).split(' ').map((s:any) => s[0]).slice(0,2).join('').toUpperCase()}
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
                              <Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>{conv.unreadCount}</Text>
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
    </SafeAreaView>
  );
}
