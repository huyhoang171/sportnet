# Chat Feature - SportNet App

## Tổng quan
Tính năng chat đã được tích hợp vào ứng dụng SportNet với giao diện giống Facebook Messenger và tích hợp WebSocket real-time.

## Tính năng chính

### 1. Giao diện chat
- **Header**: Thiết kế giống Messenger với avatar, tên người dùng, và các nút gọi điện/video
- **Danh sách tin nhắn**: Hiển thị tin nhắn với bubble chat, thời gian, và trạng thái đã đọc
- **Input area**: Ô nhập tin nhắn với nút gửi và các tính năng phụ trợ
- **Following list**: Danh sách bạn bè có thể chat với giao diện card đẹp mắt

### 2. Tích hợp WebSocket
- **Real-time messaging**: Gửi và nhận tin nhắn ngay lập tức
- **Auto-connect**: Tự động kết nối WebSocket khi mở chat
- **Message handling**: Xử lý tin nhắn mới và cập nhật giao diện

### 3. API Integration
- **Chat history**: Lấy lịch sử chat từ server
- **User info**: Lấy thông tin người dùng
- **Following list**: Danh sách bạn bè
- **Send message**: Gửi tin nhắn qua API

## Cấu trúc code

### Components
- `ChatThread.tsx`: Component chính cho cuộc trò chuyện
- `index.tsx`: Màn hình chính với modal chat

### Services
- `api.service.ts`: API calls cho chat
- `websocket.service.ts`: WebSocket connection và message handling
- `cache.service.ts`: Cache user data

### Interfaces
```typescript
interface ChatMessage {
  id: number;
  content: string;
  senderId: number;
  receiverId: number;
  createdAt: string;
  sender?: { Id: number; User_name: string; Avatar?: string };
  receiver?: { Id: number; User_name: string; Avatar?: string };
}

interface FollowingItem {
  Id: number;
  User_name: string;
  Avatar?: string;
}
```

## Cách sử dụng

### 1. Mở chat
- Nhấn vào icon chat (chatbubble-outline) trên header
- Chọn người dùng từ danh sách following hoặc từ lịch sử chat

### 2. Gửi tin nhắn
- Nhập tin nhắn vào ô input
- Nhấn nút gửi hoặc Enter
- Tin nhắn sẽ được gửi qua WebSocket và hiển thị ngay lập tức

### 3. Nhận tin nhắn
- Tin nhắn mới sẽ tự động hiển thị
- Scroll tự động xuống tin nhắn mới nhất

## WebSocket Events

### Client → Server
- `join`: Tham gia room theo userId
- `sendMessage`: Gửi tin nhắn mới
- `openChat`: Thông báo mở chat với người dùng

### Server → Client
- `newMessage`: Nhận tin nhắn mới
- `conversation`: Nhận lịch sử chat
- `openChat`: Thông báo ai đó mở chat

## Server Requirements

### Endpoints
- `GET /chat/history?userId={id}`: Lấy lịch sử chat
- `GET /chat/following?userId={id}`: Lấy danh sách following
- `GET /chat/user-info?userId={id}`: Lấy thông tin user
- `GET /chat/conversation?userId={id}&otherId={id}`: Lấy cuộc trò chuyện
- `POST /chat/send-message`: Gửi tin nhắn

### WebSocket Gateway
- Xử lý các events: `join`, `sendMessage`, `openChat`
- Emit events: `newMessage`, `conversation`, `openChat`

## Styling

### Colors
- Primary: `#0084ff` (Facebook blue)
- Background: `#f5f5f5`
- Text: `#000`, `#666`, `#999`
- Borders: `#e1e1e1`

### Shadows
- Cards: `shadowOpacity: 0.1`, `shadowRadius: 2`
- Header: `shadowOpacity: 0.1`, `shadowRadius: 4`

## Troubleshooting

### WebSocket không kết nối
- Kiểm tra API_BASE_URL trong `api.service.ts`
- Đảm bảo server WebSocket đang chạy
- Kiểm tra CORS settings trên server

### Tin nhắn không gửi được
- Kiểm tra WebSocket connection status
- Kiểm tra userId và partnerId
- Kiểm tra server logs

### Giao diện không hiển thị
- Kiểm tra console logs
- Đảm bảo tất cả dependencies đã được cài đặt
- Kiểm tra TypeScript compilation

## Future Enhancements

1. **Push notifications**: Thông báo khi có tin nhắn mới
2. **File sharing**: Gửi hình ảnh, file
3. **Voice messages**: Tin nhắn thoại
4. **Group chat**: Chat nhóm
5. **Message reactions**: React với emoji
6. **Typing indicators**: Hiển thị "đang nhập..."
7. **Message search**: Tìm kiếm tin nhắn
8. **Message deletion**: Xóa tin nhắn
9. **Read receipts**: Xác nhận đã đọc
10. **Online status**: Hiển thị trạng thái online
