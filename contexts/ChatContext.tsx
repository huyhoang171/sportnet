import React, { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import {
    getChatHistory,
    getUnreadConversationsCount,
    markConversationAsRead
} from '../services/api.service';
import { cacheService } from '../services/cache.service';
import { ConversationSummary, groupByPartner } from '../services/chat.utils';
import { websocketService } from '../services/websocket.service';

interface ChatContextType {
  // Conversation state
  conversations: ConversationSummary[];
  hasUnreadChats: boolean;
  loading: boolean;
  
  // Actions
  loadConversations: () => Promise<void>;
  markConversationRead: (partnerId: number) => Promise<void>;
  refreshUnreadStatus: () => Promise<void>;
  
  // Real-time connection
  isConnected: boolean;
  reconnect: () => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

interface ChatProviderProps {
  children: ReactNode;
}

export const ChatProvider = ({ children }: ChatProviderProps) => {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [hasUnreadChats, setHasUnreadChats] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  
  // Keep track of handlers to avoid memory leaks
  const messageHandlerRef = useRef<((message: any) => void) | null>(null);
  const conversationReadHandlerRef = useRef<((data: { userId: number; partnerId: number }) => void) | null>(null);
  const connectionHandlerRef = useRef<((connected: boolean) => void) | null>(null);
  const markAsReadTimeouts = useRef<Map<number, any>>(new Map());

  // Load conversations from server
  const loadConversations = async () => {
    try {
      setLoading(true);
      const userData = await cacheService.getUserData();
      
      if (!userData?.id) {
        console.warn('❌ [ChatContext] No user data found');
        return;
      }

      setCurrentUserId(userData.id);

      // Load chat history and group into conversations
      console.log('📡 [ChatContext] Loading chat history for userId:', userData.id);
      const chatHistory = await getChatHistory(userData.id);
      console.log('🔍 [ChatContext] Chat history response:', chatHistory.length, 'messages');
      
      const conversations = groupByPartner(chatHistory, userData.id);
      console.log('✅ [ChatContext] Grouped conversations:', conversations.length);
      console.log('📋 [ChatContext] Conversations data:', conversations);
      
      setConversations(conversations);

      // Load unread status
      await refreshUnreadStatus();

    } catch (error) {
      console.error('❌ [ChatContext] Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  // Refresh unread status only
  const refreshUnreadStatus = async () => {
    try {
      const userData = await cacheService.getUserData();
      if (!userData?.id) return;

      const unreadResponse = await getUnreadConversationsCount(userData.id);
      if (unreadResponse.success && unreadResponse.data) {
        setHasUnreadChats(unreadResponse.data.hasUnread);
        console.log('📊 [ChatContext] Updated unread status:', unreadResponse.data.hasUnread);
      }
    } catch (error) {
      console.error('❌ [ChatContext] Error refreshing unread status:', error);
    }
  };

  // Mark conversation as read with debouncing
  const markConversationRead = async (partnerId: number) => {
    try {
      const userData = await cacheService.getUserData();
      if (!userData?.id) return;

      console.log('🔄 [ChatContext] Marking conversation as read for partner:', partnerId);

      // Clear any existing timeout for this partner
      const existingTimeout = markAsReadTimeouts.current.get(partnerId);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }

      // Optimistically update local state immediately
      setConversations(prev => prev.map(conv => 
        conv.partnerId === partnerId 
          ? { ...conv, hasUnread: false }
          : conv
      ));

      // Debounce the server call
      const timeout = setTimeout(async () => {
        try {
          if (!userData.id) return;
          
          // Update server
          const result = await markConversationAsRead(userData.id, partnerId);
          if (result.success) {
            console.log('✅ [ChatContext] Marked conversation as read on server:', partnerId);
            
            // Also emit via WebSocket for real-time sync
            websocketService.markConversationRead(userData.id, partnerId);
            
            // Refresh unread status
            await refreshUnreadStatus();
          } else {
            console.warn('⚠️ [ChatContext] Failed to mark conversation as read:', result.message);
            // Revert optimistic update
            await loadConversations();
          }
        } catch (error) {
          console.error('❌ [ChatContext] Error marking conversation as read:', error);
          // Revert optimistic update
          await loadConversations();
        }
        
        // Clean up timeout reference
        markAsReadTimeouts.current.delete(partnerId);
      }, 500); // 500ms debounce

      // Store timeout reference
      markAsReadTimeouts.current.set(partnerId, timeout);
      
    } catch (error) {
      console.error('❌ [ChatContext] Error in markConversationRead:', error);
    }
  };

  // Force reconnect WebSocket
  const reconnect = () => {
    websocketService.forceReconnect();
  };

  // Setup WebSocket handlers
  useEffect(() => {
    const setupWebSocket = async () => {
      try {
        const userData = await cacheService.getUserData();
        if (!userData?.id) return;

        // Connect to WebSocket
        await websocketService.connect(userData.id);
        setIsConnected(websocketService.isSocketConnected());

        // Remove existing handlers if any
        if (messageHandlerRef.current) {
          websocketService.removeMessageHandler(messageHandlerRef.current);
        }
        if (conversationReadHandlerRef.current) {
          websocketService.removeConversationReadHandler(conversationReadHandlerRef.current);
        }
        if (connectionHandlerRef.current) {
          websocketService.removeConnectionHandler(connectionHandlerRef.current);
        }

        // Setup new message handler
        messageHandlerRef.current = (message: any) => {
          console.log('📨 [ChatContext] Received new message:', message);
          console.log('📊 [ChatContext] Current conversations count:', conversations.length);
          console.log('🔍 [ChatContext] Message details:', {
            senderId: message.senderId,
            receiverId: message.receiverId,
            currentUserId: userData.id,
            isMySentMessage: message.senderId === userData.id,
            isMyReceivedMessage: message.receiverId === userData.id,
            messageContent: message.content,
            senderInfo: message.sender,
            receiverInfo: message.receiver
          });
          
          // Update conversations list when new message arrives
          setConversations(prev => {
            const partnerId = message.senderId === userData.id ? message.receiverId : message.senderId;
            
            // Check if conversation already exists
            const existingConvIndex = prev.findIndex(conv => conv.partnerId === partnerId);
            
            const newLastMessage = {
              content: message.content,
              createdAt: message.createdAt,
              senderId: message.senderId
            };
            
            if (existingConvIndex >= 0) {
              // Update existing conversation
              const updatedConversations = [...prev];
              updatedConversations[existingConvIndex] = {
                ...updatedConversations[existingConvIndex],
                lastMessage: newLastMessage,
                hasUnread: message.receiverId === userData.id ? true : updatedConversations[existingConvIndex].hasUnread,
                lastActivity: message.createdAt
              };
              
              // Move updated conversation to top and sort by lastActivity
              const updatedConv = updatedConversations.splice(existingConvIndex, 1)[0];
              const finalList = [updatedConv, ...updatedConversations];
              
              // Sort conversations by lastActivity (newest first)
              return finalList.sort((a, b) => {
                const dateA = new Date(a.lastActivity).getTime();
                const dateB = new Date(b.lastActivity).getTime();
                return dateB - dateA; // Newest first
              });
            } else {
              // Create new conversation for new contact
              // Need to determine partner info based on whether I'm sender or receiver
              let partnerInfo;
              
              if (message.senderId === userData.id) {
                // I'm the sender, partner is the receiver
                partnerInfo = {
                  Id: partnerId,
                  Fullname: message.receiver?.Fullname || `User ${partnerId}`,
                  Avatar: message.receiver?.Avatar || ''
                };
              } else {
                // I'm the receiver, partner is the sender  
                partnerInfo = {
                  Id: partnerId,
                  Fullname: message.sender?.Fullname || `User ${partnerId}`,
                  Avatar: message.sender?.Avatar || ''
                };
              }
              
              const newConversation: ConversationSummary = {
                partnerId: partnerId,
                partner: partnerInfo,
                lastMessage: newLastMessage,
                hasUnread: message.receiverId === userData.id, // Only mark as unread if I'm the receiver
                lastActivity: message.createdAt
              };
              
              console.log('✨ [ChatContext] Created new conversation:', newConversation);
              console.log('👤 [ChatContext] Partner info:', partnerInfo);
              
              // If we don't have complete partner info, fetch it asynchronously
              const hasIncompleteInfo = partnerInfo.Fullname === `User ${partnerId}` || 
                                      !partnerInfo.Fullname || 
                                      partnerInfo.Fullname.startsWith('User ');
              
              if (hasIncompleteInfo) {
                console.log('🔄 [ChatContext] Fetching complete user info for:', partnerId);
                import('../services/api.service').then(({ getUserInfo }) => {
                  getUserInfo(partnerId).then(userInfo => {
                    if (userInfo) {
                      console.log('✅ [ChatContext] Fetched user info:', userInfo);
                      setConversations(currentConvs => 
                        currentConvs.map(conv => 
                          conv.partnerId === partnerId 
                            ? { 
                                ...conv, 
                                partner: {
                                  ...userInfo
                                }
                              }
                            : conv
                        )
                      );
                    }
                  }).catch(console.warn);
                });
              }
              
              return [newConversation, ...prev];
            }
          });

          // If message is for current user, update unread status
          if (message.receiverId === userData.id) {
            setHasUnreadChats(true);
          }
          
          // ✅ If conversations list was empty before and we just created a new one, 
          // refresh the full list to get complete user info
          setTimeout(() => {
            setConversations(currentConversations => {
              const messagePartnerId = message.senderId === userData.id ? message.receiverId : message.senderId;
              const hasNewConversation = currentConversations.some(conv => 
                conv.partnerId === messagePartnerId && 
                conv.partner?.Fullname === `User ${messagePartnerId}` // Indicates it's a fallback name
              );
              
              if (hasNewConversation) {
                // Reload to get complete partner info
                loadConversations().catch(console.warn);
              }
              
              return currentConversations;
            });
          }, 500);
        };

        // Setup conversation read handler
        conversationReadHandlerRef.current = (data: { userId: number; partnerId: number }) => {
          console.log('📖 [ChatContext] Conversation marked as read via WebSocket:', data);
          
          // Update local state
          setConversations(prev => prev.map(conv => 
            conv.partnerId === data.partnerId 
              ? { ...conv, hasUnread: false }
              : conv
          ));

          // Refresh unread status
          refreshUnreadStatus();
        };

        // Setup connection status handler
        connectionHandlerRef.current = (connected: boolean) => {
          console.log('🔌 [ChatContext] Connection status changed:', connected);
          setIsConnected(connected);
          
          if (connected) {
            // Reload conversations when reconnected
            loadConversations();
          }
        };

        // Register handlers
        websocketService.onNewMessage(messageHandlerRef.current);
        websocketService.onConversationRead(conversationReadHandlerRef.current);
        websocketService.onConnectionChange(connectionHandlerRef.current);

      } catch (error) {
        console.error('❌ [ChatContext] Error setting up WebSocket:', error);
      }
    };

    setupWebSocket();

    // Cleanup function
    return () => {
      if (messageHandlerRef.current) {
        websocketService.removeMessageHandler(messageHandlerRef.current);
      }
      if (conversationReadHandlerRef.current) {
        websocketService.removeConversationReadHandler(conversationReadHandlerRef.current);
      }
      if (connectionHandlerRef.current) {
        websocketService.removeConnectionHandler(connectionHandlerRef.current);
      }
    };
  }, []);

  // Initial load and user change listener
  useEffect(() => {
    // Load conversations on mount
    loadConversations();

    // Subscribe to user changes
    const unsubscribe = cacheService.addUserChangeListener(async (user) => {
      if (user?.id) {
        setCurrentUserId(user.id);
        await loadConversations();
      } else {
        // Reset state when user logs out
        setConversations([]);
        setHasUnreadChats(false);
        setCurrentUserId(null);
      }
    });

    return unsubscribe;
  }, []);

  // Periodic refresh every 30 seconds (fallback for missed WebSocket events)
  useEffect(() => {
    const interval = setInterval(() => {
      if (currentUserId && !loading) {
        refreshUnreadStatus();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [currentUserId, loading]);

  const contextValue: ChatContextType = {
    conversations,
    hasUnreadChats,
    loading,
    loadConversations,
    markConversationRead,
    refreshUnreadStatus,
    isConnected,
    reconnect,
  };

  return (
    <ChatContext.Provider value={contextValue}>
      {children}
    </ChatContext.Provider>
  );
};

export const useChatContext = () => {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChatContext must be used within a ChatProvider');
  }
  return context;
};