import { useChatContext } from '@/contexts/ChatContext';
import { ChatMessage, formatTimeAgoVi, getConversation, getPostById, getUserInfo } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { websocketService } from '@/services/websocket.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { getFullUrl } from '../constants/Config'; // ✅ Import standardized getFullUrl
import PostDetailScreen from './PostDetailScreen';
import SharedPostItem from './SharedPostItem';
import VideoDetailScreen from './VideoDetailScreen'; // ✅ Import VideoDetailScreen

interface ChatThreadProps {
  partnerId: number;
  onClose: () => void;
  // Note: onMarkedRead is now handled by ChatContext automatically
}

export default function ChatThread({ partnerId, onClose }: ChatThreadProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [partnerInfo, setPartnerInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [meId, setMeId] = useState<number | null>(null);
  // ✅ Add post detail modal state
  const [showPostDetail, setShowPostDetail] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  // ✅ Add video detail modal state
  const [showVideoDetail, setShowVideoDetail] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const flatListRef = useRef<FlatList>(null);
  const messageIdCounter = useRef(0);
  const tempIdCounter = useRef(0);
  
  // ✅ Use ChatContext for conversation management
  const { markConversationRead } = useChatContext();

  // Custom close handler to ensure conversation is marked as read
  const handleClose = async () => {
    console.log('🔄 [ChatThread] HandleClose - marking conversation as read for partner:', partnerId);
    if (meId) {
      try {
        await markConversationRead(partnerId);
        console.log('✅ [ChatThread] Successfully marked conversation as read on close');
      } catch (error) {
        console.warn('❌ [ChatThread] Failed to mark conversation as read on close:', error);
      }
    }
    onClose();
  };

  useEffect(() => {
    loadPartnerInfo();
    loadUserData();
    setupWebSocket();
    
    return () => {
      console.log('🔄 [ChatThread] Cleanup - marking conversation as read for partner:', partnerId);
      // Cleanup WebSocket handlers
      websocketService.removeMessageHandler(handleNewMessage);
      websocketService.removeConversationHandler(handleConversation);
      // ✅ Mark conversation as read on exit via ChatContext
      if (meId) {
        markConversationRead(partnerId).then(() => {
          console.log('✅ [ChatThread] Successfully marked conversation as read on exit');
        }).catch(() => {
          console.warn('❌ [ChatThread] Failed to mark conversation as read on exit');
        });
      }
    };
  }, [partnerId, meId, markConversationRead]);

  const loadPartnerInfo = async () => {
    try {
      const info = await getUserInfo(partnerId);
      if (info) {
        setPartnerInfo(info);
      } else {
        // Set fallback info if API returns null
        setPartnerInfo({
          Id: partnerId,
          User_name: `User ${partnerId}`,
          Avatar: ''
        });
      }
    } catch (error) {
      console.error('Failed to load partner info:', error);
      // Set fallback info on error
      setPartnerInfo({
        Id: partnerId,
        User_name: `User ${partnerId}`,
        Avatar: ''
      });
    }
  };

  const loadUserData = async () => {
    try {
      const userData = await cacheService.getUserData();
      if (userData?.id) {
        setMeId(userData.id);
        // Connect to WebSocket
        await websocketService.connect(userData.id);
        // Load conversation history
        await loadConversationHistory(userData.id);

        // ✅ Mark conversation as read on open via ChatContext
        try {
          await markConversationRead(partnerId);
        } catch (e) {
          console.warn('Failed to mark conversation as read on open:', e);
        }
        setIsLoading(false);
      }
    } catch (error) {
      console.error('Failed to load user data:', error);
      setIsLoading(false);
    }
  };

  const loadConversationHistory = async (userId: number) => {
    try {
      const conversation = await getConversation(userId, partnerId);
      setMessages(conversation || []);
      
      // Notify server that chat is opened
      websocketService.openChat(userId, partnerId);
    } catch (error) {
      console.error('Failed to load conversation history:', error);
      setMessages([]);
    }
  };

  const setupWebSocket = () => {
    // Handle new messages
    websocketService.onNewMessage(handleNewMessage);
    // Handle conversation data
    websocketService.onConversation(handleConversation);
  };

  const handleNewMessage = (message: ChatMessage) => {
    // Only add message if it's from current conversation
    if (message.senderId === partnerId || message.receiverId === partnerId) {
      setMessages(prev => {
        try {
          // If message with same server id already exists, ignore
          if (prev.some(m => m.id === message.id)) return prev;

          // If server echoed a tempId, try to match and replace the optimistic message
          const serverTempId = (message as any).tempId;
          if (serverTempId) {
            const tempIndex = prev.findIndex(m => (m as any).tempId && (m as any).tempId === serverTempId);
            if (tempIndex > -1) {
              const next = prev.slice();
              next[tempIndex] = message;
              return next;
            }
          }

          // Fallback: try to find a matching optimistic local message (negative id) by content/sender/receiver
          const localIndex = prev.findIndex(m => m.id < 0 && m.senderId === message.senderId && m.receiverId === message.receiverId && m.content === message.content);
          if (localIndex > -1) {
            // Replace the local optimistic message with server message (keeps ordering)
            const next = prev.slice();
            next[localIndex] = message;
            return next;
          }

          // Otherwise append as usual
          return [...prev, message];
        } finally {
          // Scroll to bottom after state update
          setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
          }, 100);
        }
      });
      // ✅ If incoming message is for me while this thread is open, mark as read immediately
      try {
        if (meId && message.receiverId === meId) {
          markConversationRead(partnerId).catch(() => {
            console.warn('Failed to mark conversation as read for incoming message');
          });
        }
      } catch (e) {
        console.warn('Error handling incoming message read status:', e);
      }
    }
  };

  const handleConversation = (data: { with: any; messages: ChatMessage[] }) => {
    // Update messages if this is the current conversation
    if (data.with.Id === partnerId) {
      setMessages(data.messages);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !meId || isSending) return;

    setIsSending(true);
    try {
      // Send message via WebSocket
      websocketService.sendMessage(meId, partnerId, newMessage.trim());
      
      // Create local message for immediate display with a tempId token
      const localTempId = `t-${++tempIdCounter.current}-${Date.now()}`;
      const localMessage: ChatMessage & { tempId?: string } = {
        id: -(++messageIdCounter.current), // Use negative ID to avoid conflicts with server IDs
        content: newMessage.trim(),
        senderId: meId,
        receiverId: partnerId,
        createdAt: new Date().toISOString(),
        tempId: localTempId,
      } as any;
      
      setMessages(prev => [...prev, localMessage]);
      setNewMessage('');
      
      // Scroll to bottom
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      console.error('Failed to send message:', error);
    } finally {
      setIsSending(false);
    }
  };

  // ✅ Handle shared post/video click
  const handleSharedPostClick = async (postId: number) => {
    try {
      console.log('Loading shared post/video:', postId);
      const response = await getPostById(postId);
      
      if (response.success && response.data) {
        const post = response.data;
        console.log('📄 Post data:', post);
        
        // ✅ Enhanced video detection - check multiple possible field names
        const isVideo = !!(
          post.videoUrl || 
          post.Video_url || 
          post.video_url ||
          post.VideoUrl ||
          (post.Type && post.Type.toLowerCase().includes('video')) ||
          (post.type && post.type.toLowerCase().includes('video'))
        );
        
        console.log('🎥 Is video?', isVideo);
        console.log('🔍 Video fields check:', {
          videoUrl: post.videoUrl,
          Video_url: post.Video_url, 
          video_url: post.video_url,
          VideoUrl: post.VideoUrl,
          Type: post.Type,
          type: post.type,
          allKeys: Object.keys(post)
        });
        
        if (isVideo) {
          // ✅ Get video URL and ensure proper format
          const rawVideoUrl = post.videoUrl || post.Video_url || post.video_url || post.VideoUrl;
          const videoUrl = rawVideoUrl ? getFullUrl(rawVideoUrl) : '';
          
          console.log('🎬 Raw video URL:', rawVideoUrl);
          console.log('🎬 Final video URL:', videoUrl);
          console.log('🎬 Post object keys:', Object.keys(post));
          console.log('🎬 Full post object:', JSON.stringify(post, null, 2));
          
          // Transform video data for VideoDetailScreen
          const transformedVideo = {
            id: post.Id,
            videoUrl: videoUrl,
            description: post.Title,
            Title: post.Title,
            title: post.Title,
            Content: post.Content,
            content: post.Content,
            user: {
              id: post.account?.Id,
              name: post.account?.Fullname || post.account?.User_name || 'Unknown User',
              avatar: post.account?.Avatar ? getFullUrl(post.account.Avatar) : 'https://i.pravatar.cc/150?img=1',
            },
            likes: post.Heart_count || 0,
            comments: 0, // Will be loaded by VideoDetailScreen
          };
          
          console.log('🚀 Opening VideoDetailScreen with:', transformedVideo);
          setSelectedVideo(transformedVideo);
          setShowVideoDetail(true);
        } else {
          // Transform post data for PostDetailScreen
          const transformedPost = {
            id: post.Id.toString(),
            userId: post.account?.Id, // Add userId for follow functionality
            author: post.account?.Fullname || post.account?.User_name || 'Unknown User',
            avatar: post.account?.Avatar ? getFullUrl(post.account.Avatar) : 'https://i.pravatar.cc/150?img=1',
            timeAgo: formatTimeAgo(post.Time),
            title: post.Title,
            content: post.Content,
            image: post.Image ? getFullUrl(post.Image) : '',
            images: post.images?.map((img: any) => ({
              ...img,
              Url: img.Url ? getFullUrl(img.Url) : img.Url
            })) || [],
            likes: post.Heart_count || 0,
            comments: 0, // Will be loaded by PostDetailScreen
            sport: post.Sports || 'Thể thao',
            topic: post.Topic || 'Khác',
            location: post.Address || 'Không xác định',
            isLiked: false, // Will be checked by PostDetailScreen
          };
          
          console.log('📝 Opening PostDetailScreen with:', transformedPost);
          setSelectedPost(transformedPost);
          setShowPostDetail(true);
        }
      }
    } catch (error) {
      console.error('Error loading shared post/video:', error);
    }
  };

  const formatTimeAgo = (dateString: string) => formatTimeAgoVi(dateString);

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    try {
      const isMyMessage = item.senderId === meId;
      
      // Debug avatar data
      if (!isMyMessage) {
        console.log('💬 Message avatar debug:', {
          senderId: item.senderId,
          senderAvatar: item.sender?.Avatar,
          senderName: item.sender?.Fullname,
          partnerAvatar: partnerInfo?.Avatar,
          partnerName: partnerInfo?.Fullname
        });
      }
      
      return (
      <View style={{
        flexDirection: 'row',
        marginVertical: 4,
        paddingHorizontal: 16,
        justifyContent: isMyMessage ? 'flex-end' : 'flex-start',
      }}>
        {!isMyMessage && (
          <View style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: '#e1e1e1',
            justifyContent: 'center',
            alignItems: 'center',
            marginRight: 8,
            overflow: 'hidden',
          }}>
            {/* Use sender's avatar from message, fallback to partnerInfo */}
            {(() => {
              const rawAvatarUrl = item.sender?.Avatar || partnerInfo?.Avatar;
              const avatarUrl = rawAvatarUrl ? getFullUrl(rawAvatarUrl) : '';
              const displayName = item.sender?.Fullname || partnerInfo?.Fullname || 'User';
              
              console.log('🖼️ Avatar processing:', {
                raw: rawAvatarUrl,
                full: avatarUrl,
                name: displayName
              });
              
              if (avatarUrl && avatarUrl.trim() !== '') {
                return (
                  <Image 
                    source={{ uri: avatarUrl }} 
                    style={{ width: 32, height: 32, borderRadius: 16 }} 
                    resizeMode="cover"
                    onError={(error) => {
                      console.log('❌ Avatar load error:', error.nativeEvent.error);
                      console.log('❌ Failed avatar URL:', avatarUrl);
                    }}
                    onLoad={() => {
                      console.log('✅ Avatar loaded successfully:', avatarUrl);
                    }}
                  />
                );
              } else {
                return (
                  <Text style={{ color: '#6bbe92', fontWeight: '600', fontSize: 12 }}>
                    {displayName.charAt(0)?.toUpperCase() || 'U'}
                  </Text>
                );
              }
            })()}
          </View>
        )}
        
        <View style={{
          maxWidth: '70%',
          backgroundColor: isMyMessage ? '#0084ff' : '#f0f0f0',
          borderRadius: 18,
          paddingHorizontal: item.sharedPost ? 0 : 16, // No padding for shared posts
          paddingVertical: item.sharedPost ? 0 : 10,
          marginLeft: isMyMessage ? 0 : 8,
          overflow: 'hidden',
        }}>
          {/* ✅ Render shared post if available */}
          {item.sharedPost ? (
            <View>
              <SharedPostItem 
                sharedPost={{
                  id: String(item.sharedPost.id),
                  title: item.sharedPost.title,
                  author: item.sharedPost.author,
                  avatar: item.sharedPost.avatar ? getFullUrl(item.sharedPost.avatar) : `https://i.pravatar.cc/150?u=${item.sharedPost.author}`,
                  image: item.sharedPost.image ? getFullUrl(item.sharedPost.image) : undefined,
                  images: item.sharedPost.images?.map((img: any) => ({
                    ...img,
                    Url: img.Url ? getFullUrl(img.Url) : img.Url
                  })) || [],
                  videoUrl: item.sharedPost.videoUrl ? getFullUrl(item.sharedPost.videoUrl) : undefined, // ✅ Ensure full URL
                  postType: item.sharedPost.postType || (item.sharedPost.videoUrl ? 'video' : 'post') // ✅ Detect type
                }}
                onPress={() => handleSharedPostClick(item.sharedPost!.id)}
              />
              {item.content && (
                <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
                  <Text style={{
                    color: isMyMessage ? 'white' : '#000',
                    fontSize: 14,
                    lineHeight: 18,
                  }}>
                    {item.content}
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <Text style={{
              color: isMyMessage ? 'white' : '#000',
              fontSize: 16,
              lineHeight: 20,
            }}>
              {item.content}
            </Text>
          )}
          <Text style={{
            color: isMyMessage ? 'rgba(255,255,255,0.7)' : '#999',
            fontSize: 11,
            marginTop: 4,
            alignSelf: 'flex-end',
            paddingHorizontal: item.sharedPost ? 16 : 0,
            paddingBottom: item.sharedPost ? 8 : 0,
          }}>
            {item.createdAt ? (() => {
              try {
                const d = new Date(item.createdAt);
                return isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              } catch (e) {
                return '';
              }
            })() : ''}
          </Text>
        </View>
      </View>
    );
    } catch (error) {
      console.error('Error rendering message:', error);
      return null;
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0084ff" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      {/* Header */}
              <LinearGradient
          colors={['#6bbe92', '#7ed08f']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            borderBottomWidth: 1,
            borderBottomColor: '#e1e1e1',
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
        <TouchableOpacity onPress={handleClose} style={{ padding: 8, marginRight: 8 }}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        
        <View style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: '#e1e1e1',
          justifyContent: 'center',
          alignItems: 'center',
          marginRight: 12,
          overflow: 'hidden',
        }}>
          {(() => {
            const rawAvatarUrl = partnerInfo?.Avatar;
            const avatarUrl = rawAvatarUrl ? getFullUrl(rawAvatarUrl) : '';
            
            console.log('🔧 Header avatar processing:', {
              raw: rawAvatarUrl,
              full: avatarUrl,
              partnerName: partnerInfo?.Fullname
            });
            
            if (avatarUrl && avatarUrl.trim() !== '') {
              return (
                <Image 
                  source={{ uri: avatarUrl }} 
                  style={{ width: 40, height: 40 }} 
                  resizeMode="cover"
                  onError={(error) => {
                    console.log('❌ Header avatar load error:', error.nativeEvent.error);
                    console.log('❌ Failed header avatar URL:', avatarUrl);
                  }}
                  onLoad={() => {
                    console.log('✅ Header avatar loaded successfully:', avatarUrl);
                  }}
                />
              );
            } else {
              return (
                <Text style={{ color: '#6bbe92', fontWeight: '600', fontSize: 16 }}>
                  {partnerInfo?.Fullname?.charAt(0)?.toUpperCase() || 'U'}
                </Text>
              );
            }
          })()}
        </View>
        
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: 'white' }}>
            {partnerInfo?.Fullname || 'Người dùng'}
          </Text>
          <Text style={{ fontSize: 14, color: 'rgba(255,255,255,0.8)' }}>
            Đang hoạt động
          </Text>
        </View>
        
        {/* Removed unused call and video icons for cleaner interface */}
       </LinearGradient>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item, index) => (item as any)?.tempId ?? item?.id?.toString() ?? `local-msg-${index}`}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingVertical: 16 }}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
      />

      {/* Input Area */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'position' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
        style={{
          borderTopWidth: 1,
          borderTopColor: '#e1e1e1',
          backgroundColor: '#fff',
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}
      >
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#f0f0f0',
          borderRadius: 24,
          paddingHorizontal: 16,
          paddingVertical: 8,
        }}>
          {/* Removed unused add icon for cleaner interface */}
          
          <TextInput
            style={{
              flex: 1,
              fontSize: 16,
              color: '#000',
              maxHeight: 100,
            }}
            placeholder="Nhập tin nhắn..."
            placeholderTextColor="#999"
            value={newMessage}
            onChangeText={setNewMessage}
            multiline
            textAlignVertical="center"
          />
          
          {newMessage.trim() && (
            <TouchableOpacity
              onPress={handleSendMessage}
              disabled={isSending}
              style={{
                backgroundColor: '#6bbe92',
                borderRadius: 20,
                width: 40,
                height: 40,
                justifyContent: 'center',
                alignItems: 'center',
                marginLeft: 8,
              }}
            >
              {isSending ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Ionicons name="send" size={20} color="white" />
              )}
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
      
      {/* ✅ Post Detail Modal */}
      {selectedPost && (
        <PostDetailScreen
          visible={showPostDetail}
          onClose={() => {
            setShowPostDetail(false);
            setSelectedPost(null);
          }}
          post={selectedPost}
        />
      )}
      
      {/* ✅ Video Detail Modal */}
      {selectedVideo && (
        <VideoDetailScreen
          visible={showVideoDetail}
          onClose={() => {
            setShowVideoDetail(false);
            setSelectedVideo(null);
          }}
          post={selectedVideo}
        />
      )}
    </SafeAreaView>
  );
}
