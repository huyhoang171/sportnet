import { useColorScheme } from '@/hooks/useColorScheme';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { WebView } from 'react-native-webview';
import CommentUI, { Comment } from './CommentUI';
import { mockComments as rawMockComments } from './data';
import { useVideoLogic } from './useVideoLogic';

export default function VideoScreen() {
  const colorScheme = useColorScheme();
  const {
    currentVideo,
    currentVideoIndex,
    isLiked,
    isFollowing,
    isPlaying,
    translateY,
    panResponder,
    webViewRef,
    toggleLike,
    toggleFollow,
    togglePlayPause,
    handleUploadPress,
    getVideoHTML,
    onWebViewMessage,
  } = useVideoLogic();

  const parseCount = (v: any): number => {
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
      const s = v.trim().toLowerCase();
      const match = s.match(/^([\d.,]+)\s*([km])?$/);
      if (match) {
        const num = parseFloat(match[1].replace(',', '.'));
        const unit = match[2];
        if (unit === 'k') return Math.round(num * 1000);
        if (unit === 'm') return Math.round(num * 1000000);
        return Math.round(num);
      }
      const digits = parseInt(s.replace(/[^0-9]/g, ''), 10);
      return isNaN(digits) ? 0 : digits;
    }
    return 0;
  };

  const convertComment = (item: any): Comment => ({
    id: item.id,
    user: { name: item.user?.name ?? 'Người dùng', avatar: item.user?.avatar },
    text: item.content ?? '',
    time: item.timeAgo ?? '1h',
    likes: parseCount(item.likes),
    repliesCount: Array.isArray(item.replies) ? item.replies.length : 0,
    liked: false,
    replies: Array.isArray(item.replies) ? item.replies.map((r: any) => convertComment(r)) : [],
  });

  const [commentsVisible, setCommentsVisible] = useState(false);
  const [commentsList, setCommentsList] = useState<Comment[]>([]);
  const [shareVisible, setShareVisible] = useState(false);
  const [moreVisible, setMoreVisible] = useState(false);
  const [thumbError, setThumbError] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);

  const shareUsers = [
    { id: 'NVA', name: 'Nguyễn Văn A', status: 'Đang hoạt động', avatar: 'NY' },
    { id: 'TTB', name: 'Trần Thị B', status: 'Hoạt động 2h trước', avatar: 'TT' },
    { id: 'LMC', name: 'Lê Minh C', status: 'Đang hoạt động', avatar: 'LM' },
    { id: 'PDD', name: 'Phan Đức D', status: 'Hoạt động 2h trước', avatar: 'PD' },
    { id: 'HME', name: 'Hoàng Mai E', status: 'Đang hoạt động', avatar: 'HM' },
  ];

  const handleOpenComments = () => {
    if (rawMockComments && rawMockComments.length > 0 && currentVideo) {
      const filtered = rawMockComments
        .filter(c => c.videoId === currentVideo.id)
        .map(convertComment);
      setCommentsList(filtered);
    } else {
      setCommentsList([]);
    }
    setCommentsVisible(true);
  };

  // helper: add reply to nested comment by id (returns new array)
  const addReplyById = (list: Comment[], targetId: string, reply: Comment): Comment[] => {
    return list.map(c => {
      if (c.id === targetId) {
        const nextReplies = Array.isArray(c.replies) ? [...c.replies, reply] : [reply];
        return {
          ...c,
          replies: nextReplies,
          repliesCount: (c.repliesCount ?? 0) + 1,
        };
      }
      if (c.replies && c.replies.length > 0) {
        return { ...c, replies: addReplyById(c.replies, targetId, reply) };
      }
      return c;
    });
  };

  // updated: onSubmit may receive replyToId
  const handleCommentSubmit = (text: string, replyToId?: string) => {
    const newItem: Comment = {
      id: Date.now().toString(),
      user: { name: 'Bạn', avatar: undefined },
      text,
      time: 'Vừa xong',
      likes: 0,
      repliesCount: 0,
      liked: false,
      replies: [],
    };

    if (replyToId) {
      setCommentsList(prev => addReplyById(prev, replyToId, newItem));
    } else {
      setCommentsList(prev => [newItem, ...prev]);
    }
  };

  const handleLikeComment = (id: string) => {
    setCommentsList(prev =>
      prev.map(c =>
        c.id === id
          ? { ...c, liked: !c.liked, likes: (c.likes ?? 0) + (c.liked ? -1 : 1) }
          : // also try nested replies
          (c.replies && c.replies.length > 0)
            ? { ...c, replies: (function upd(list: Comment[]): Comment[] { return list.map(r => r.id === id ? { ...r, liked: !r.liked, likes: (r.likes ?? 0) + (r.liked ? -1 : 1) } : (r.replies && r.replies.length>0) ? { ...r, replies: upd(r.replies) } : r); })(c.replies) }
            : c
      )
    );
  };

  const handleReplyComment = (id: string) => {
    console.log('Reply to comment', id);
  };

  if (!currentVideo) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Không có video nào</Text>
      </View>
    );
  }

  const videoHTML = getVideoHTML(currentVideo);

  // compute thumbnail source with fallback when missing or when load fails
  const thumbnailSource = thumbError
    ? require('../../../assets/images/partial-react-logo.png')
    : (currentVideo.thumbnail
        ? (typeof currentVideo.thumbnail === 'string' ? { uri: currentVideo.thumbnail } : currentVideo.thumbnail)
        : require('../../../assets/images/partial-react-logo.png'));

  const renderVideoPlayer = () => (
    <View style={styles.videoContainer}>
      <WebView
        key={`video-${currentVideoIndex}`}
        ref={webViewRef}
        source={{ html: videoHTML }}
        style={styles.videoPlayer}
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onMessage={onWebViewMessage}
        onError={(e) => { console.warn('WebView error: ', e.nativeEvent); }}
      />
    </View>
  );

  const renderUserInfo = () => (
    <View style={styles.userInfoContainer}>
      <View style={styles.userRow}>
        <Image
          source={
            typeof currentVideo.user.avatar === 'string'
              ? { uri: currentVideo.user.avatar }
              : currentVideo.user.avatar
          }
          style={styles.userAvatar}
        />
        <View style={styles.userDetails}>
          <View style={styles.userNameRow}>
            <Text style={styles.userName}>{currentVideo.user.name}</Text>
            {currentVideo.user.verified && (
              <Ionicons name="checkmark-circle" size={16} color="#1DA1F2" />
            )}
          </View>
          <TouchableOpacity
            style={[styles.followButton, isFollowing && styles.followingButton]}
            onPress={toggleFollow}
          >
            <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>
              {isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.descriptionContainer}>
        <Text style={styles.description}>{currentVideo.description}</Text>

        {currentVideo.hashtag ? (
          <Text style={styles.hashtagText}>{currentVideo.hashtag}</Text>
        ) : null}
      </View>
    </View>
  );

  const renderActionButtons = () => (
    <View style={styles.actionButtonsContainer}>
      <TouchableOpacity style={styles.actionButton} onPress={toggleLike} activeOpacity={0.8}>
         <View style={[styles.iconCircle, isLiked && styles.iconCircleActive]}>
           <Ionicons
             name={isLiked ? "heart" : "heart-outline"}
             size={26}
             color={isLiked ? "#FF3040" : "white"}
           />
         </View>
         <Text style={styles.actionButtonText}>{currentVideo.likes}</Text>
       </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={handleOpenComments}>
        <View style={styles.iconCircle}>
          <Ionicons name="chatbubble-outline" size={26} color="white" />
        </View>
        <Text style={styles.actionButtonText}>{currentVideo.comments}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={() => setShareVisible(true)}>
        <View style={styles.iconCircle}>
          <Ionicons name="share-outline" size={24} color="white" />
        </View>
        <Text style={styles.actionButtonText}>{currentVideo.shares}</Text>
      </TouchableOpacity>

  <TouchableOpacity style={styles.actionButton} onPress={() => setMoreVisible(true)}>
        <View style={styles.iconCircle}>
          <Ionicons name="ellipsis-vertical" size={20} color="white" />
        </View>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <Animated.View
        style={[styles.videoWrapper, { transform: [{ translateY }] }]}
        {...panResponder.panHandlers}
      >
        {renderVideoPlayer()}

        <View style={styles.contentOverlay} pointerEvents="box-none">
          <View style={styles.contentContainer}>
            {renderUserInfo()}
            {renderActionButtons()}
          </View>
        </View>

        <TouchableOpacity style={styles.uploadButton} onPress={handleUploadPress} activeOpacity={0.85}>
          <View style={styles.uploadInner}>
            <Ionicons name="add" size={32} color="white" />
          </View>
        </TouchableOpacity>

        <View style={styles.topNavigation}>
          <View style={styles.topNavBlur}>
          </View>
        </View>
      </Animated.View>

      {/* Share modal */}
      <Modal visible={shareVisible} transparent animationType="slide" onRequestClose={() => setShareVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.shareModalContent}>
            <View style={styles.shareHeader}>
              <Text style={styles.shareTitle}>Chia sẻ video</Text>
              <Pressable onPress={() => setShareVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#000" />
              </Pressable>
            </View>

            <View style={styles.videoPreviewContainer}>
              <Image 
                source={thumbnailSource}
                style={styles.videoThumbnail}
                resizeMode="cover"
                onError={() => setThumbError(true)}
              />
              <View style={styles.videoInfo}>
                <Text style={styles.videoTitle} numberOfLines={2}>{currentVideo.description}</Text>
                <Text style={styles.videoAuthor}>{currentVideo.user.name}</Text>
              </View>
            </View>

            <View style={styles.shareSection}>
              <Text style={styles.sectionTitle}>Gửi tin nhắn riêng</Text>
              <ScrollView style={styles.usersList}>
                {shareUsers.map(user => {
                  const selected = selectedUsers.includes(user.id);
                  return (
                    <Pressable
                      key={user.id}
                      style={styles.userItem}
                      onPress={() => {
                        setSelectedUsers(prev => prev.includes(user.id) ? prev.filter(id => id !== user.id) : [...prev, user.id]);
                      }}
                    >
                      <View style={[styles.shareUserAvatar, selected && styles.shareUserAvatarSelected]}>
                        <Text style={styles.userAvatarText}>{user.avatar}</Text>
                      </View>
                      <View style={styles.userInfo}>
                        <Text style={styles.shareUserName}>{user.name}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.shareActions}>
              <TouchableOpacity style={styles.addUserButton}>
                <Ionicons name="add" size={24} color="#4CAF50" />
                <Text style={styles.addUserText}>Thêm tin nhắn</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* More modal */}
      <Modal visible={moreVisible} transparent animationType="fade" onRequestClose={() => setMoreVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setMoreVisible(false)}>
          <View style={styles.modalContent}>
            <Pressable style={styles.modalOption} onPress={() => { console.log('Report'); setMoreVisible(false); }}>
              <Text style={styles.modalOptionText}>Báo cáo</Text>
            </Pressable>
            <Pressable style={styles.modalOption} onPress={() => { console.log('Toggle notifications'); setMoreVisible(false); }}>
              <Text style={styles.modalOptionText}>Bật thông báo</Text>
            </Pressable>
            <Pressable style={[styles.modalOption, styles.modalCancel]} onPress={() => setMoreVisible(false)}>
              <Text style={[styles.modalOptionText, styles.modalCancelText]}>Hủy</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <CommentUI
        visible={commentsVisible}
        comments={commentsList}
        onClose={() => setCommentsVisible(false)}
        onSubmit={handleCommentSubmit}
        onLike={handleLikeComment}
        onReply={handleReplyComment}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  shareModalContent: {
  backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '90%',
    width: '100%',
    position: 'absolute',
    bottom: 0,
  },
  shareHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  shareTitle: {
    color: '#111',
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
  },
  videoPreviewContainer: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  videoThumbnail: {
    width: 120,
    height: 160,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  videoInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  videoTitle: {
    color: '#111',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  videoAuthor: {
    color: '#666',
    fontSize: 14,
  },
  shareSection: {
    padding: 16,
  },
  sectionTitle: {
    color: '#111',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  usersList: {
    maxHeight: 240,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  shareUserAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareUserAvatarSelected: {
    borderWidth: 2,
    borderColor: '#1E90FF',
  },
  userAvatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  userInfo: {
    marginLeft: 12,
    flex: 1,
  },
  shareUserName: {
  color: '#111',
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 4,
  },
  
  shareActions: {
    padding: 16,
  },
  addUserButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(76,175,80,0.08)',
    marginBottom: 24,
  },
  addUserText: {
    color: '#4CAF50',
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 8,
  },
  videoWrapper: {
    flex: 1,
    backgroundColor: 'black',
  },
  videoContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: 'black',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
    backgroundColor: 'black',
  },
  contentOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 40,
  },
  userInfoContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingLeft: 20,
    paddingBottom: 20,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  userAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 15,
  },
  userDetails: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  userName: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginRight: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  followButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  followingButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  followButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  followingButtonText: {
    color: 'white',
  },
  descriptionContainer: {
    marginBottom: 20,
  },
  description: {
    color: 'white',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  actionButtonsContainer: {
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingRight: 20,
    paddingBottom: 20,
  },
  actionButton: {
    alignItems: 'center',
    marginBottom: 18,
    borderRadius: 28,
    overflow: 'hidden',
  },
   iconCircle: {
     width: 56,
     height: 56,
     borderRadius: 28,
     backgroundColor: 'rgba(255,255,255,0.08)',
     justifyContent: 'center',
     alignItems: 'center',
     overflow: 'hidden',
     ...Platform.select({
       ios: {
         shadowColor: '#000',
         shadowOffset: { width: 0, height: 2 },
         shadowOpacity: 0.25,
         shadowRadius: 3,
       },
       android: {
         elevation: 0,
       },
     }),
   },
   iconCircleActive: {
     backgroundColor: 'rgba(255,48,64,0.16)',
   },
  actionButtonText: {
    color: 'white',
    fontSize: 12,
    marginTop: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  topNavigation: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  topNavBlur: {
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  topNavContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 15,
  },
  topNavTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  searchButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'white',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 100,
  },
  uploadButton: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  uploadInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  hashtagText: {
    color: '#1E90FF',
    marginTop: 6,
    fontWeight: '600',
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    margin: 8,
  },
  modalOption: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  modalOptionText: {
    fontSize: 16,
    color: '#111',
  },
  modalCancel: {
    borderBottomWidth: 0,
    marginTop: 6,
  },
  modalCancelText: {
    textAlign: 'center',
    color: '#1E90FF',
    fontWeight: '600',
  },
});