import { ChatMessage, getConversation, getUserInfo ,updateMessageStatus} from '@/services/api.service';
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
    View,
} from 'react-native';

interface ChatThreadProps {
  partnerId: number;
  onClose: () => void;
}

export default function ChatThread({ partnerId, onClose }: ChatThreadProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [partnerInfo, setPartnerInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [meId, setMeId] = useState<number | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const messageIdCounter = useRef(0);
  const tempIdCounter = useRef(0);

  useEffect(() => {
    loadPartnerInfo();
    loadUserData();
    setupWebSocket();
    
    return () => {
      // Cleanup WebSocket handlers
      websocketService.removeMessageHandler(handleNewMessage);
      websocketService.removeConversationHandler(handleConversation);
    };
  }, [partnerId]);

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

        updateMessageStatus(userData.id, partnerId);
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

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    try {
      const isMyMessage = item.senderId === meId;
      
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
            {partnerInfo?.Avatar ? (
              <Image source={{ uri: partnerInfo.Avatar }} style={{ width: 32, height: 32 }} />
            ) : (
              <Text style={{ color: '#6bbe92', fontWeight: '600', fontSize: 12 }}>
                {partnerInfo?.User_name?.charAt(0)?.toUpperCase() || 'U'}
              </Text>
            )}
          </View>
        )}
        
        <View style={{
          maxWidth: '70%',
          backgroundColor: isMyMessage ? '#0084ff' : '#f0f0f0',
          borderRadius: 18,
          paddingHorizontal: 16,
          paddingVertical: 10,
          marginLeft: isMyMessage ? 0 : 8,
        }}>
          <Text style={{
            color: isMyMessage ? 'white' : '#000',
            fontSize: 16,
            lineHeight: 20,
          }}>
            {item.content}
          </Text>
          <Text style={{
            color: isMyMessage ? 'rgba(255,255,255,0.7)' : '#999',
            fontSize: 11,
            marginTop: 4,
            alignSelf: 'flex-end',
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
        <TouchableOpacity onPress={onClose} style={{ padding: 8, marginRight: 8 }}>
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
          {partnerInfo?.Avatar ? (
            <Image source={{ uri: partnerInfo.Avatar }} style={{ width: 40, height: 40 }} />
          ) : (
            <Text style={{ color: '#6bbe92', fontWeight: '600', fontSize: 16 }}>
              {partnerInfo?.User_name?.charAt(0)?.toUpperCase() || 'U'}
            </Text>
          )}
        </View>
        
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: 'white' }}>
            {partnerInfo?.User_name || 'Người dùng'}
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
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
    </SafeAreaView>
  );
}
