import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Image,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { styles } from '../app/styles/PostCardStyles';

interface PostCardProps {
  id: string;
  userAvatar?: string;
  userName: string;
  userAvatarText?: string;
  postTime: string;
  postImage?: string;
  postTitle: string;
  postContent?: string; // Nội dung chi tiết bài viết
  sport: string; // Môn thể thao
  topic: string; // Topic bài viết (Tìm bạn, Giải đấu, Tuyển thành viên)
  location: string; // Địa chỉ
  tags?: string[]; // Tags tùy chọn khác
  likes: number;
  comments: number;
  onLike?: () => void;
  onComment?: () => void;
  onMessage?: () => void; // Đổi từ onShare thành onMessage
  onShare?: () => void; // Đổi từ onSave thành onShare
  onMenuPress?: () => void;
  onViewDetail?: () => void; // Callback cho nút xem chi tiết
}

export default function PostCard({
  id,
  userName,
  userAvatarText = 'CT',
  postTime,
  postImage,
  postTitle,
  postContent = '',
  sport,
  topic,
  location,
  tags = [],
  likes,
  comments,
  onLike,
  onComment,
  onMessage,
  onShare,
  onMenuPress,
  onViewDetail,
}: PostCardProps) {
  return (
    <View style={styles.postCard}>
      {/* {postImage && postImage.length > 0 && (
        <Image 
          source={{ uri: postImage }}
          style={styles.postImage}
        />
      )} */}
      <View style={styles.postContent}>
        <View style={styles.postHeader}>
          <View style={styles.postUserInfo}>
            <View style={styles.smallAvatar}>
              <Text style={styles.smallAvatarText}>{userAvatarText}</Text>
            </View>
            <View>
              <Text style={styles.postUserName}>{userName}</Text>
              <Text style={styles.postTime}>{postTime}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onMenuPress}>
            <Ionicons name="ellipsis-horizontal" size={20} color="#666" />
          </TouchableOpacity>
        </View>

        <Text style={styles.postTitle}>
          {postTitle}
        </Text>

        <View style={styles.postTags}>
          {/* Môn thể thao */}
          <View style={[styles.tag, styles.sportTag]}>
            <Ionicons name="basketball-outline" size={14} color="#FF5722" />
            <Text style={[styles.tagText, styles.sportTagText]}>{sport}</Text>
          </View>

          {/* Topic bài viết */}
          <View style={[styles.tag, styles.topicTag]}>
            <Ionicons name="people-outline" size={14} color="#2196F3" />
            <Text style={[styles.tagText, styles.topicTagText]}>{topic}</Text>
          </View>

          {/* Địa chỉ */}
          <View style={[styles.tag, styles.locationTag]}>
            <Ionicons name="location-outline" size={14} color="#9C27B0" />
            <Text style={[styles.tagText, styles.locationTagText]}>{location}</Text>
          </View>


          {/* Tags tùy chọn khác */}
          {tags && tags.map((tag, index) => (
            <View key={index} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
        {postImage && postImage.length > 0 && (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: postImage }}
              style={styles.postImage}
            />
            {/* Nút Xem chi tiết */}
            <TouchableOpacity style={styles.viewDetailButton} onPress={onViewDetail}>
              <Text style={styles.viewDetailText}>Xem chi tiết</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.postStats}>
          <TouchableOpacity style={styles.statItem} onPress={onLike}>
            <Ionicons name="heart-outline" size={16} color="#666" />
            <Text style={styles.statText}>{likes}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.statItem} onPress={onComment}>
            <Ionicons name="chatbubble-outline" size={16} color="#666" />
            <Text style={styles.statText}>{comments}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.statItem} onPress={onMessage}>
            <Ionicons name="chatbox-outline" size={16} color="#666" />
            <Text style={styles.statText}>Nhắn tin</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveButton} onPress={onShare}>
            <Ionicons name="share-outline" size={16} color="#666" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// const styles = StyleSheet.create({
//   postCard: {
//     backgroundColor: 'white',
//     borderRadius: 12,
//     marginBottom: 16,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.1,
//     shadowRadius: 4,
//     elevation: 3,
//   },
//   postImage: {
//     width: '100%',
//     height: 200,
//     borderTopLeftRadius: 12,
//     borderTopRightRadius: 12,
//   },
//   postContent: {
//     padding: 16,
//   },
//   postHeader: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//     marginBottom: 12,
//   },
//   postUserInfo: {
//     flexDirection: 'row',
//     alignItems: 'center',
//   },
//   smallAvatar: {
//     width: 40,
//     height: 40,
//     borderRadius: 20,
//     backgroundColor: '#4CAF50',
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginRight: 8,
//   },
//   smallAvatarText: {
//     color: 'white',
//     fontWeight: 'bold',
//     fontSize: 14,
//   },
//   postUserName: {
//     fontSize: 16,
//     fontWeight: 'bold',
//     color: '#333',
//   },
//   postTime: {
//     fontSize: 12,
//     color: '#666',
//     marginTop: 2,
//   },
//   postTitle: {
//     fontSize: 16,
//     fontWeight: 'bold',
//     color: '#333',
//     marginBottom: 12,
//     lineHeight: 22,
//   },
//   postTags: {
//     flexDirection: 'row',
//     flexWrap: 'wrap',
//     marginBottom: 16,
//     gap: 8,
//   },
//   tag: {
//     backgroundColor: '#e8f5e8',
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//     borderRadius: 15,
//   },
//   tagText: {
//     fontSize: 12,
//     color: '#4CAF50',
//     fontWeight: '500',
//   },
//   postStats: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//     borderTopWidth: 1,
//     borderTopColor: '#f0f0f0',
//     paddingTop: 12,
//   },
//   statItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 4,
//   },
//   statText: {
//     fontSize: 14,
//     color: '#666',
//   },
//   saveButton: {
//     padding: 4,
//   },
// });
