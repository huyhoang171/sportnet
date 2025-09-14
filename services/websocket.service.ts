import io from 'socket.io-client';
import { API_BASE_URL, normalizeRawMessage } from './api.service';

export interface ChatMessage {
  id: number;
  content: string;
  senderId: number;
  receiverId: number;
  createdAt: string;
  sender?: { Id: number; Fullname: string; Avatar?: string };
  receiver?: { Id: number; Fullname: string; Avatar?: string };
}

export interface UserInfo {
  Id: number;
  Fullname: string;
  Avatar?: string;
}

class WebSocketService {
  private socket: ReturnType<typeof io> | null = null;
  private isConnected = false;
  private messageHandlers: ((message: ChatMessage) => void)[] = [];
  private conversationHandlers: ((data: { with: UserInfo; messages: ChatMessage[] }) => void)[] = [];
  // ✅ New handlers for conversation read status
  private conversationReadHandlers: ((data: { userId: number; partnerId: number }) => void)[] = [];
  private connectionHandlers: ((connected: boolean) => void)[] = [];

  async connect(userId: number): Promise<void> {
    try {
      if (this.socket && this.isConnected) {
        return;
      }

      this.socket = io(API_BASE_URL, { 
        transports: ['websocket'],
        timeout: 10000,
        reconnection: true,        // ✅ Enable auto reconnection
        reconnectionAttempts: 5,   // ✅ Try 5 times
        reconnectionDelay: 1000,   // ✅ Wait 1s between attempts
      });

      this.socket.on('connect', () => {
        console.log('✅ WebSocket connected');
        this.isConnected = true;
        this.socket?.emit('join', userId);
        // ✅ Notify connection handlers
        this.connectionHandlers.forEach(handler => handler(true));
      });

      this.socket.on('disconnect', () => {
        console.log('❌ WebSocket disconnected');
        this.isConnected = false;
        // ✅ Notify connection handlers
        this.connectionHandlers.forEach(handler => handler(false));
      });

      this.socket.on('connect_error', (error: any) => {
        console.error('❌ WebSocket connection error:', error);
        this.isConnected = false;
        this.connectionHandlers.forEach(handler => handler(false));
      });

      this.socket.on('reconnect', (attemptNumber: number) => {
        console.log(`🔄 WebSocket reconnected after ${attemptNumber} attempts`);
        this.isConnected = true;
        this.socket?.emit('join', userId);
        this.connectionHandlers.forEach(handler => handler(true));
      });

      this.socket.on('newMessage', (raw: any) => {
        try {
          console.log('📨 Received new message:', raw);
          const message = normalizeRawMessage(raw);
          console.log('✅ Normalized message:', message);
          this.messageHandlers.forEach(handler => {
            try {
              handler(message);
            } catch (e) {
              console.warn('❌ Message handler error:', e);
            }
          });
        } catch (e) {
          console.warn('❌ Failed to normalize incoming newMessage', e, raw);
        }
      });

      this.socket.on('conversation', (data: any) => {
        try {
          const withUser = data?.with ?? data?.user ?? null;
          const msgsRaw = Array.isArray(data?.messages) ? data.messages : (Array.isArray(data) ? data : []);
          const messages = msgsRaw.map((r: any) => normalizeRawMessage(r));
          const payload = { with: withUser, messages };
          this.conversationHandlers.forEach(handler => handler(payload));
        } catch (e) {
          console.warn('Failed to normalize conversation', e, data);
        }
      });

      // ✅ New event handler for conversation read status
      this.socket.on('conversationMarkedRead', (data: { userId: number; partnerId: number }) => {
        console.log('📖 Conversation marked as read:', data);
        this.conversationReadHandlers.forEach(handler => handler(data));
      });

      this.socket.on('openChat', (data: { from: number; user: UserInfo }) => {
        console.log('💬 Open chat notification:', data);
        // Handle open chat notification if needed
      });

    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
      throw error;
    }
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  sendMessage(senderId: number, receiverId: number, content: string): void {
    if (this.socket && this.isConnected) {
      console.log('📤 Sending message via WebSocket:', { senderId, receiverId, content });
      this.socket.emit('sendMessage', { senderId, receiverId, content });
    } else {
      console.warn('❌ WebSocket not connected, message not sent');
    }
  }

  openChat(openerId: number, targetId: number): void {
    if (this.socket && this.isConnected) {
      console.log('💬 Opening chat via WebSocket:', { openerId, targetId });
      this.socket.emit('openChat', { openerId, targetId });
    } else {
      console.warn('❌ WebSocket not connected, openChat not sent');
    }
  }

  // ✅ New method to mark conversation as read via WebSocket
  markConversationRead(userId: number, partnerId: number): void {
    if (this.socket && this.isConnected) {
      console.log('📖 Marking conversation as read via WebSocket:', { userId, partnerId });
      this.socket.emit('markConversationRead', { userId, partnerId });
    } else {
      console.warn('❌ WebSocket not connected, markConversationRead not sent');
    }
  }

  onNewMessage(handler: (message: ChatMessage) => void): void {
    this.messageHandlers.push(handler);
  }

  onConversation(handler: (data: { with: UserInfo; messages: ChatMessage[] }) => void): void {
    this.conversationHandlers.push(handler);
  }

  // ✅ New handler for conversation read events
  onConversationRead(handler: (data: { userId: number; partnerId: number }) => void): void {
    this.conversationReadHandlers.push(handler);
  }

  // ✅ New handler for connection status changes
  onConnectionChange(handler: (connected: boolean) => void): void {
    this.connectionHandlers.push(handler);
  }

  removeMessageHandler(handler: (message: ChatMessage) => void): void {
    const index = this.messageHandlers.indexOf(handler);
    if (index > -1) {
      this.messageHandlers.splice(index, 1);
    }
  }

  removeConversationHandler(handler: (data: { with: UserInfo; messages: ChatMessage[] }) => void): void {
    const index = this.conversationHandlers.indexOf(handler);
    if (index > -1) {
      this.conversationHandlers.splice(index, 1);
    }
  }

  // ✅ New remove handlers
  removeConversationReadHandler(handler: (data: { userId: number; partnerId: number }) => void): void {
    const index = this.conversationReadHandlers.indexOf(handler);
    if (index > -1) {
      this.conversationReadHandlers.splice(index, 1);
    }
  }

  removeConnectionHandler(handler: (connected: boolean) => void): void {
    const index = this.connectionHandlers.indexOf(handler);
    if (index > -1) {
      this.connectionHandlers.splice(index, 1);
    }
  }

  isSocketConnected(): boolean {
    return this.isConnected;
  }

  // ✅ Force reconnection method
  forceReconnect(): void {
    if (this.socket) {
      console.log('🔄 Forcing WebSocket reconnection...');
      this.socket.disconnect();
      this.socket.connect();
    }
  }
}

export const websocketService = new WebSocketService();
