import io from 'socket.io-client';
import { API_BASE_URL, normalizeRawMessage } from './api.service';

export interface ChatMessage {
  id: number;
  content: string;
  senderId: number;
  receiverId: number;
  createdAt: string;
  sender?: { Id: number; User_name: string; Avatar?: string };
  receiver?: { Id: number; User_name: string; Avatar?: string };
}

export interface UserInfo {
  Id: number;
  User_name: string;
  Avatar?: string;
}

class WebSocketService {
  private socket: ReturnType<typeof io> | null = null;
  private isConnected = false;
  private messageHandlers: ((message: ChatMessage) => void)[] = [];
  private conversationHandlers: ((data: { with: UserInfo; messages: ChatMessage[] }) => void)[] = [];

  async connect(userId: number): Promise<void> {
    try {
      if (this.socket && this.isConnected) {
        return;
      }

      this.socket = io(API_BASE_URL, { 
        transports: ['websocket'],
        timeout: 10000,
      });

      this.socket.on('connect', () => {
        console.log('WebSocket connected');
        this.isConnected = true;
        this.socket?.emit('join', userId);
      });

      this.socket.on('disconnect', () => {
        console.log('WebSocket disconnected');
        this.isConnected = false;
      });

      this.socket.on('connect_error', (error: any) => {
        console.error('WebSocket connection error:', error);
        this.isConnected = false;
      });

      this.socket.on('newMessage', (raw: any) => {
        try {
          const message = normalizeRawMessage(raw);
          this.messageHandlers.forEach(handler => handler(message));
        } catch (e) {
          console.warn('Failed to normalize incoming newMessage', e, raw);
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

      this.socket.on('openChat', (data: { from: number; user: UserInfo }) => {
        console.log('Open chat notification:', data);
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
      this.socket.emit('sendMessage', { senderId, receiverId, content });
    } else {
      console.warn('WebSocket not connected, message not sent');
    }
  }

  openChat(openerId: number, targetId: number): void {
    if (this.socket && this.isConnected) {
      this.socket.emit('openChat', { openerId, targetId });
    } else {
      console.warn('WebSocket not connected, openChat not sent');
    }
  }

  onNewMessage(handler: (message: ChatMessage) => void): void {
    this.messageHandlers.push(handler);
  }

  onConversation(handler: (data: { with: UserInfo; messages: ChatMessage[] }) => void): void {
    this.conversationHandlers.push(handler);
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

  isSocketConnected(): boolean {
    return this.isConnected;
  }
}

export const websocketService = new WebSocketService();
