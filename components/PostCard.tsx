import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { styles } from '../app/styles/PostCardStyles';
import {
  checkFollowStatus,
  checkUserLikedPost,
  followUser,
  getCommentsByPostId,
  likePost,
  unfollowUser,
  unlikePost
} from '../services/api.service';
import { cacheService } from '../services/cache.service';
import ImageViewer from './ImageViewer';
import SharePostModal from './SharePostModal';

// Add this import or define API_BASE_URL here
import { API_BASE_URL } from '../services/api.service'; // Adjust path if needed
import { blockUser } from '../services/apivideo';
// If not exported from api.service, you can define it directly:
// const API_BASE_URL = 'https://your-api-base-url.com';

const { width: screenWidth } = Dimensions.get('window');
const imageContainerWidth = screenWidth - 32; // Account for card padding

interface PostCardProps {
  id: string;
  userId?: number; // ID của người đăng bài
  userAvatar?: string;
  userName: string;
  userAvatarText?: string;
  userInfo?: any; // Thông tin user đầy đủ từ API
  postTime: string;
  postImage?: string;
  postImages?: { Id: number; Url: string; Order: number }[];
  postTitle: string;
  postContent?: string;
  sport: string;
  topic: string;
  location: string;
  tags?: string[];
  likes: number;
  comments: number;
  isLiked?: boolean;
  currentUserId?: number;
  onLike?: (postId: string, userId: number) => void;
  onUnlike?: (postId: string, userId: number) => void;
  onLikesUpdated?: (postId: string, newLikesCount: number, isLiked: boolean) => void; // ✅ Add callback for likes update
  onComment?: () => void;
  onShare?: () => void;
  onMenuPress?: () => void;
  onViewDetail?: () => void;
  onShowDetail?: () => void;
  onFollow?: (userId: number) => void; // Added for follow functionality
  onUserPress?: (userId: number, userInfo: any) => void; // Added for user profile navigation
  onBlockUser?: (userId: number, userName: string) => void; // Added for block functionality
}

export default function PostCard({
  id,
  userId, // ID của người đăng bài
  userAvatar,
  userName,
  userAvatarText = 'CT',
  userInfo, // Thông tin user đầy đủ từ API
  postTime,
  postImage,
  postImages = [],
  postTitle,
  postContent = '',
  sport,
  topic,
  location,
  tags = [],
  likes,
  comments,
  isLiked = false,
  currentUserId,
  onLike,
  onUnlike,
  onLikesUpdated, // ✅ Add callback prop
  onComment,
  onShare,
  onMenuPress,
  onViewDetail,
  onShowDetail,
  onFollow, // Added to props
  onUserPress, // Added for user profile navigation
  onBlockUser, // Added for block functionality
}: PostCardProps) {
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isLikedState, setIsLikedState] = useState(isLiked || false); // ✅ Use props as initial value
  const [likesCount, setLikesCount] = useState(likes);
  const [commentsCount, setCommentsCount] = useState(0);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false); // State for follow button
  const [moreVisible, setMoreVisible] = useState(false); // Modal for "more" menu

  // ✅ Debug initial state
  console.log(`🔍 [PostCard] Initial state for post ${id}:`, {
    propsLikes: likes,
    propsIsLiked: isLiked,
    stateLikes: likesCount,
    stateIsLiked: isLikedState
  });

  const getTotalCommentsCount = (comments: any[]): number => {
    return comments.reduce((total, comment) => {
      // Count the comment itself
      let count = 1;

      // Recursively count all nested replies
      if (comment.replies && comment.replies.length > 0) {
        count += getTotalCommentsCount(comment.replies);
      }

      return total + count;
    }, 0);
  };

  useEffect(() => {
    loadUserData();
    loadCommentsCount();
    checkFollowStatusIfNeeded();
  }, []);

  // ✅ Sync likes count from props
  useEffect(() => {
    setLikesCount(likes);
  }, [likes]);

  useEffect(() => {
    if (comments > 0) {
      setCommentsCount(comments);
    }
  }, [comments]);

  // ✅ Sync isLiked state when props change
  useEffect(() => {
    console.log(`🔄 [PostCard] Props isLiked changed for post ${id}:`, {
      propsIsLiked: isLiked,
      currentStateIsLiked: isLikedState,
      propsLikes: likes,
      currentStateLikes: likesCount
    });
    
    if (isLiked !== undefined && isLiked !== null) {
      setIsLikedState(isLiked);
    }
    setLikesCount(likes);
  }, [isLiked, likes, id]);

  useEffect(() => {
    if (currentUser?.id && id) {
      // ✅ Only check like status once when component mounts
      checkLikeStatus();
    }
  }, [currentUser?.id]); // ✅ Only depend on user ID, not the whole object

  useEffect(() => {
    checkFollowStatusIfNeeded();
  }, [currentUser, userId]);

  const checkFollowStatusIfNeeded = async () => {
    if (currentUser?.id && userId && currentUser.id !== userId) {
      await checkUserFollowStatus();
    }
  };

  const checkUserFollowStatus = async () => {
    try {
      const response = await checkFollowStatus(currentUser.id, userId!);
      if (response.success) {
        setIsFollowing(response.data?.isFollowing || false);
      }
    } catch (error) {
      console.error('Error checking follow status:', error);
    }
  };

  const loadUserData = async () => {
    try {
      const userData = await cacheService.getUserData();
      setCurrentUser(userData);
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const checkLikeStatus = async () => {
    try {
      // ✅ Only check from API if props don't provide like status
      if (isLiked === undefined || isLiked === null) {
        console.log(`🔍 [PostCard] No like status in props for post ${id}, checking from API...`);
        const response = await checkUserLikedPost(Number(id), currentUser.id);
        if (response.success) {
          const serverLikeStatus = response.data?.hasLiked || false;
          console.log(`🔍 [PostCard] Server like status for post ${id}: ${serverLikeStatus}`);
          setIsLikedState(serverLikeStatus);
        }
      } else {
        console.log(`🔍 [PostCard] Using like status from props for post ${id}: ${isLiked}`);
        setIsLikedState(isLiked);
      }
    } catch (error) {
      console.error('Error checking like status:', error);
    }
  };

  const loadCommentsCount = async () => {
    try {
      const response = await getCommentsByPostId(Number(id));
      if (response.success && response.data) {
        const totalComments = getTotalCommentsCount(response.data);
        setCommentsCount(totalComments);
        console.log('Total comments loaded:', totalComments, 'for post:', id);
      }
    } catch (error) {
      console.error('Error loading comments count:', error);
    }
  };

  const handleLike = async () => {
    try {
      if (!currentUser?.id) {
        Alert.alert('Đăng nhập', 'Vui lòng đăng nhập để like bài viết');
        return;
      }

      const postId = Number(id);
      const userId = currentUser.id;

      console.log(`${isLikedState ? 'Unliking' : 'Liking'} post:`, postId);

      const response = isLikedState
        ? await unlikePost(postId, userId)
        : await likePost(postId, userId);

      console.log('Post like response:', response);

      if (response.success) {
        const newIsLiked = !isLikedState;
        const newLikesCount = isLikedState ? likesCount - 1 : likesCount + 1;
        
        setIsLikedState(newIsLiked);
        setLikesCount(newLikesCount);
        
        console.log(`Post ${isLikedState ? 'unliked' : 'liked'} successfully`);
        
        // ✅ Call callback to update parent component
        if (onLikesUpdated) {
          console.log(`🔄 [PostCard] Calling onLikesUpdated callback for post ${id}:`, {
            newLikesCount,
            newIsLiked
          });
          onLikesUpdated(id, newLikesCount, newIsLiked);
        } else {
          console.warn(`⚠️ [PostCard] onLikesUpdated callback not provided for post ${id}`);
        }
        
        // ✅ Call legacy callbacks if provided
        if (newIsLiked && onLike) {
          onLike(id, userId);
        } else if (!newIsLiked && onUnlike) {
          onUnlike(id, userId);
        }
      } else {
        console.error('Failed to like/unlike post:', response);
        Alert.alert('Lỗi', response.message || 'Không thể thực hiện thao tác');
      }
    } catch (error: any) {
      console.error('Error in handleLike:', error);
      Alert.alert('Lỗi', `Không thể thực hiện thao tác: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleFollow = async () => {
    try {
      if (!currentUser?.id) {
        Alert.alert('Đăng nhập', 'Vui lòng đăng nhập để theo dõi');
        return;
      }

      if (!userId) {
        Alert.alert('Lỗi', 'Không thể xác định người dùng');
        return;
      }

      // Prevent self-follow
      if (currentUser.id === userId) {
        Alert.alert('Lỗi', 'Không thể tự theo dõi bản thân');
        return;
      }

      const response = isFollowing
        ? await unfollowUser(currentUser.id, userId)
        : await followUser(currentUser.id, userId);

      if (response.success) {
        // Cập nhật trạng thái based on response hoặc toggle current state
        const newFollowingState = response.isFollowing !== undefined
          ? response.isFollowing
          : !isFollowing;

        setIsFollowing(newFollowingState);

        // Chỉ hiển thị alert cho các thao tác thành công thực sự
        // if (response.message.includes('Successfully')) {
        //   Alert.alert(
        //     'Thành công', 
        //     newFollowingState ? 'Đã theo dõi thành công' : 'Đã bỏ theo dõi'
        //   );
        // }

        if (onFollow) {
          onFollow(userId);
        }
      } else {
        Alert.alert('Lỗi', response.message || 'Không thể thực hiện thao tác');
      }
    } catch (error: any) {
      console.error('Error in handleFollow:', error);
      Alert.alert('Lỗi', `Không thể thực hiện thao tác: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleUserPress = () => {
    if (userId && onUserPress) {
      // Sử dụng userInfo đầy đủ nếu có, nếu không tạo object cơ bản
      const fullUserInfo = userInfo || {
        Id: userId,
        User_name: userName,
        Fullname: userName,
        Avatar: userAvatar,
      };
      console.log('🔍 [PostCard] handleUserPress - User info:', fullUserInfo);
      onUserPress(userId, fullUserInfo);
    }
  };

  const imagesToDisplay = postImages && postImages.length > 0 ?
    postImages.sort((a, b) => a.Order - b.Order) :
    (postImage ? [{ Id: 0, Url: postImage, Order: 1 }] : []);

  const handleImagePress = (index: number = 0) => {
    setSelectedImageIndex(index);
    setImageViewerVisible(true);
  };

  const handleShare = () => {
    setShareModalVisible(true);
  };

  const handleShareComplete = () => {
    setShareModalVisible(false);
    Alert.alert('Thành công', 'Đã chia sẻ bài viết!');
  };

  const handleOpenMore = () => setMoreVisible(true);
  const handleCloseMore = () => setMoreVisible(false);

  const handleBlockAuthorFromPost = async () => {
    try {
      if (!currentUser?.id) {
        Alert.alert('Đăng nhập', 'Vui lòng đăng nhập để chặn người dùng.');
        return;
      }

      if (!userId) {
        Alert.alert('Lỗi', 'Không thể xác định tác giả.');
        return;
      }

      if (Number(currentUser.id) === Number(userId)) {
        Alert.alert('Lỗi', 'Không thể chặn chính mình.');
        handleCloseMore();
        return;
      }

      // Call block API from apivideo
      const resp = await blockUser(Number(currentUser.id), Number(userId));

      // Many apivideo helpers return resp.data or a raw payload; consider truthy as success.
      const ok = resp && (resp.success === true || resp.ok === true || resp === true || !!resp);

      if (ok) {
        Alert.alert('Đã chặn', 'Bạn đã chặn tác giả này.');
        // ✅ Call the callback to refresh posts list in home screen
        if (onBlockUser && userId) {
          onBlockUser(userId, userName);
        }
      } else {
        Alert.alert('Lỗi', (resp && resp.message) ? resp.message : 'Không thể chặn tác giả.');
      }

      handleCloseMore();
    } catch (e: any) {
      console.warn('block error', e);
      Alert.alert('Lỗi', `Không thể chặn tác giả: ${e?.message || String(e)}`);
    }
  };

  const getTopicLabel = (topicId: string): string => {
    const topicMap: { [key: string]: string } = {
      'find-friends': 'Tìm bạn',
      'tournament': 'Giải đấu',
      'recruitment': 'Tuyển thành viên'
    };
    return topicMap[topicId] || topicId || 'Khác';
  };

  const renderModernImageLayout = () => {
    if (imagesToDisplay.length === 0) return null;

    const imageCount = imagesToDisplay.length;

    return (
      <View style={modernStyles.imageContainer}>
        {imageCount === 1 && (
          <TouchableOpacity
            style={modernStyles.singleImageWrapper}
            onPress={() => handleImagePress(0)}
            activeOpacity={0.95}
          >
            <Image
              source={{ uri: imagesToDisplay[0].Url }}
              style={modernStyles.singleImage}
              resizeMode="cover"
            />
            <View style={modernStyles.imageOverlay}>
              <View style={modernStyles.expandIcon}>
                <Ionicons name="expand-outline" size={18} color="white" />
              </View>
            </View>
          </TouchableOpacity>
        )}

        {imageCount === 2 && (
          <View style={modernStyles.twoImageContainer}>
            {imagesToDisplay.slice(0, 2).map((image, index) => (
              <TouchableOpacity
                key={image.Id}
                style={modernStyles.twoImageWrapper}
                onPress={() => handleImagePress(index)}
                activeOpacity={0.95}
              >
                <Image
                  source={{ uri: image.Url }}
                  style={modernStyles.twoImage}
                  resizeMode="cover"
                />
                {index === 1 && (
                  <View style={modernStyles.imageOverlay}>
                    <View style={modernStyles.expandIcon}>
                      <Ionicons name="expand-outline" size={16} color="white" />
                    </View>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {imageCount === 3 && (
          <View style={modernStyles.threeImageContainer}>
            <TouchableOpacity
              style={modernStyles.threeMainImageWrapper}
              onPress={() => handleImagePress(0)}
              activeOpacity={0.95}
            >
              <Image
                source={{ uri: imagesToDisplay[0].Url }}
                style={modernStyles.threeMainImage}
                resizeMode="cover"
              />
            </TouchableOpacity>

            <View style={modernStyles.threeSideContainer}>
              {imagesToDisplay.slice(1, 3).map((image, index) => (
                <TouchableOpacity
                  key={image.Id}
                  style={modernStyles.threeSideImageWrapper}
                  onPress={() => handleImagePress(index + 1)}
                  activeOpacity={0.95}
                >
                  <Image
                    source={{ uri: image.Url }}
                    style={modernStyles.threeSideImage}
                    resizeMode="cover"
                  />
                  {index === 1 && (
                    <View style={modernStyles.imageOverlay}>
                      <View style={modernStyles.expandIcon}>
                        <Ionicons name="expand-outline" size={14} color="white" />
                      </View>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {imageCount >= 4 && (
          <View style={modernStyles.gridContainer}>
            <View style={[modernStyles.gridImageWrapper, modernStyles.gridTopLeft]}>
              <TouchableOpacity
                onPress={() => handleImagePress(0)}
                activeOpacity={0.95}
                style={{ flex: 1 }}
              >
                <Image
                  source={{ uri: imagesToDisplay[0].Url }}
                  style={modernStyles.gridImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            </View>

            <View style={[modernStyles.gridImageWrapper, modernStyles.gridTopRight]}>
              <TouchableOpacity
                onPress={() => handleImagePress(1)}
                activeOpacity={0.95}
                style={{ flex: 1 }}
              >
                <Image
                  source={{ uri: imagesToDisplay[1].Url }}
                  style={modernStyles.gridImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            </View>

            <View style={[modernStyles.gridImageWrapper, modernStyles.gridBottomLeft]}>
              <TouchableOpacity
                onPress={() => handleImagePress(2)}
                activeOpacity={0.95}
                style={{ flex: 1 }}
              >
                <Image
                  source={{ uri: imagesToDisplay[2].Url }}
                  style={modernStyles.gridImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            </View>

            <View style={[modernStyles.gridImageWrapper, modernStyles.gridBottomRight]}>
              <TouchableOpacity
                onPress={() => handleImagePress(3)}
                activeOpacity={0.95}
                style={{ flex: 1, position: 'relative' }}
              >
                <Image
                  source={{ uri: imagesToDisplay[3].Url }}
                  style={modernStyles.gridImage}
                  resizeMode="cover"
                />

                {imageCount > 4 && (
                  <View style={modernStyles.moreImagesOverlay}>
                    <Text style={modernStyles.moreImagesText}>+{imageCount - 4}</Text>
                    <Text style={modernStyles.moreImagesSubText}>more</Text>
                  </View>
                )}

                <View style={modernStyles.imageOverlay}>
                  <View style={modernStyles.expandIcon}>
                    <Ionicons name="expand-outline" size={14} color="white" />
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={modernStyles.imageCountIndicator}>
          <Ionicons name="images-outline" size={14} color="#666" />
          <Text style={modernStyles.imageCountText}>{imageCount}</Text>
        </View>

        {(imagesToDisplay.length > 0) && (
          <View style={modernStyles.viewDetailOverlay}>
            <TouchableOpacity style={modernStyles.viewDetailButton} onPress={onViewDetail}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={modernStyles.viewDetailText}>
                  Chi tiết
                </Text>
                <Ionicons name="chevron-forward" size={12} color="#4CAF50" />
              </View>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.postCard}>
      <View style={styles.postContent}>
        <View style={styles.postHeader}>
          <TouchableOpacity style={styles.postUserInfo} onPress={handleUserPress}>
            <View style={styles.smallAvatar}>
              {userAvatar ? (
                <Image
                  source={{ uri: userAvatar }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.avatarImage, styles.defaultAvatarContainer]}>
                  <Ionicons name="person" size={20} color="#666" />
                </View>
              )}
            </View>
            <View style={styles.userNameContainer}>
              <Text style={styles.postUserName} numberOfLines={1} ellipsizeMode="tail">
                {userName}
              </Text>
              <Text style={styles.postTime}>{postTime}</Text>
            </View>
          </TouchableOpacity>
          <View style={modernStyles.headerRightActions}>
            {/* Chỉ hiển thị nút follow khi không phải là bài viết của người dùng hiện tại */}
            {currentUser?.id && userId && currentUser.id !== userId && (
              <TouchableOpacity
                style={[
                  modernStyles.followButton,
                  isFollowing && modernStyles.followingButton
                ]}
                onPress={handleFollow}
              >
                <View style={modernStyles.followIconContainer}>
                  <Ionicons
                    name={isFollowing ? "person-remove-outline" : "person-add-outline"}
                    size={16}
                    color={isFollowing ? "#65676B" : "#4CAF50"}
                  />
                </View>
                <Text
                  style={[
                    modernStyles.followButtonText,
                    isFollowing && modernStyles.followingButtonText
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {isFollowing ? "Đang theo dõi" : "Theo dõi"}
                </Text>
              </TouchableOpacity>
            )}
            {/* Chỉ hiển thị menu 3 chấm nếu không phải chính chủ */}
            {currentUserId !== userId && (
              <TouchableOpacity style={modernStyles.menuButton} onPress={handleOpenMore}>
                <Ionicons name="ellipsis-horizontal" size={20} color="#666" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <Text style={styles.postTitle}>{postTitle}</Text>

        <View style={styles.postTags}>
          <View style={[styles.tag, styles.sportTag]}>
            <Ionicons name="basketball-outline" size={14} color="#FF5722" />
            <Text style={[styles.tagText, styles.sportTagText]}>{sport}</Text>
          </View>

          <View style={[styles.tag, styles.topicTag]}>
            <Ionicons name="people-outline" size={14} color="#2196F3" />
            <Text style={[styles.tagText, styles.topicTagText]}>{getTopicLabel(topic)}</Text>
          </View>

          <View style={[styles.tag, styles.locationTag]}>
            <Ionicons name="location-outline" size={14} color="#9C27B0" />
            <Text style={[styles.tagText, styles.locationTagText]}>{location}</Text>
          </View>

          {tags && tags.map((tag, index) => (
            <View key={index} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>

        {renderModernImageLayout()}

        <View style={modernStyles.postStats}>
          <TouchableOpacity style={modernStyles.actionButton} onPress={handleLike}>
            <View style={[modernStyles.iconContainer, isLikedState && modernStyles.likedContainer]}>
              <Ionicons
                name={isLikedState ? "heart" : "heart-outline"}
                size={23}
                color={isLikedState ? "#FF3040" : "#65676B"}
              />
            </View>
            {likesCount > 0 && (
              <Text style={[modernStyles.actionText, isLikedState && modernStyles.likedText]}>
                {likesCount > 999 ? `${Math.floor(likesCount / 1000)}K` : likesCount}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={modernStyles.actionButton} onPress={onShowDetail}>
            <View style={modernStyles.iconContainerComment}>
              <Ionicons name="chatbubble-outline" size={20} color="#65676B" />
            </View>
            {commentsCount > 0 && (
              <Text style={modernStyles.actionText}>
                {commentsCount > 999 ? `${Math.floor(commentsCount / 1000)}K` : commentsCount}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={modernStyles.actionButton} onPress={handleShare}>
            <View style={modernStyles.iconContainer}>
              <Ionicons name="share-outline" size={20} color="#65676B" />
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <ImageViewer
        visible={imageViewerVisible}
        images={imagesToDisplay}
        initialIndex={selectedImageIndex}
        onClose={() => setImageViewerVisible(false)}
      />

      <SharePostModal
        visible={shareModalVisible}
        onClose={() => setShareModalVisible(false)}
        post={{
          id: id,
          title: postTitle,
          author: userName,
          avatar: userAvatar || 'https://i.pravatar.cc/150?img=1',
          image: postImage,
          images: postImages,
          postType: 'post' // ✅ Đánh dấu đây là post thường
        }}
        onShare={handleShareComplete}
      />

      {/* More options modal - matches video index styling */}
      <Modal visible={moreVisible} transparent animationType="fade" onRequestClose={handleCloseMore}>
        <Pressable style={modernStyles.modalOverlay} onPress={handleCloseMore}>
          <View style={modernStyles.modalContent}>
            <Pressable style={modernStyles.modalOptionRow} onPress={() => { /* Quan tâm */ handleCloseMore(); }}>
              <View style={[modernStyles.optionIconWrap, { backgroundColor: 'rgba(52,168,83,0.12)' }]}>
                <Ionicons name="heart" size={20} color="#34a853" />
              </View>
              <View style={modernStyles.optionTextWrap}>
                <Text style={modernStyles.optionTitle}>Quan tâm</Text>
                <Text style={modernStyles.optionSubtitle}>Xem thêm nội dung tương tự</Text>
              </View>
            </Pressable>

            <Pressable style={modernStyles.modalOptionRow} onPress={() => { /* Không quan tâm */ handleCloseMore(); }}>
              <View style={[modernStyles.optionIconWrap, { backgroundColor: 'rgba(0,0,0,0.06)' }]}>
                <Ionicons name="eye-off" size={20} color="#6b7280" />
              </View>
              <View style={modernStyles.optionTextWrap}>
                <Text style={modernStyles.optionTitle}>Không quan tâm</Text>
                <Text style={modernStyles.optionSubtitle}>Ít hiển thị nội dung như thế này</Text>
              </View>
            </Pressable>

            <Pressable style={modernStyles.modalOptionRow} onPress={() => { /* Sao chép liên kết */ handleCloseMore(); }}>
              <View style={[modernStyles.optionIconWrap, { backgroundColor: 'rgba(52,168,83,0.12)' }]}>
                <Ionicons name="link" size={20} color="#34a853" />
              </View>
              <View style={modernStyles.optionTextWrap}>
                <Text style={modernStyles.optionTitle}>Sao chép liên kết</Text>
                <Text style={modernStyles.optionSubtitle}>Chia sẻ bài viết này</Text>
              </View>
            </Pressable>

            <Pressable style={modernStyles.modalOptionRow} onPress={() => { /* Báo cáo */ handleCloseMore(); }}>
              <View style={[modernStyles.optionIconWrap, { backgroundColor: 'rgba(255,48,64,0.08)' }]}>
                <Ionicons name="flag" size={20} color="#FF3040" />
              </View>
              <View style={modernStyles.optionTextWrap}>
                <Text style={[modernStyles.optionTitle, { color: '#FF3040' }]}>Báo cáo</Text>
                <Text style={modernStyles.optionSubtitle}>Vi phạm quy định cộng đồng</Text>
              </View>
            </Pressable>

            <Pressable style={modernStyles.blockAction} onPress={handleBlockAuthorFromPost}>
              <View style={modernStyles.blockInner}>
                <View style={[modernStyles.optionIconWrap, { backgroundColor: 'rgba(255,48,64,0.08)', marginRight: 10 }]}>
                  <Ionicons name="close-circle" size={20} color="#FF3040" />
                </View>
                <Text style={modernStyles.blockTitle}>Chặn tác giả</Text>
              </View>
              <Text style={modernStyles.blockSubtitle}>Không hiển thị bài viết từ tác giả này</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const modernStyles = StyleSheet.create({
  imageContainer: {
    marginVertical: 12,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  postStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 8,
    paddingHorizontal: 4,
    marginTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: '#E4E6EA',
    minHeight: 52,
    flexWrap: 'nowrap',
  },

  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-start',
  },

  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },

  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 18,
    minHeight: 32,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    flex: 1,
    minWidth: 60,
  },

  iconContainer: {
    marginRight: 4,
    padding: 6,
    borderRadius: 18,
    minWidth: 36,
    minHeight: 36,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  iconContainerComment: {
    padding: 6,
    borderRadius: 18,
    marginRight: 4,
    minWidth: 36,
    minHeight: 36,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  likedContainer: {
    backgroundColor: 'rgba(255, 194, 199, 0.94)',
    borderRadius: 16,
    // Loại bỏ transform để tránh chồng lấp trên Android
  },

  actionText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#65676B',
    letterSpacing: 0.1,
    marginLeft: 2,
    flexShrink: 0,
    flexGrow: 0,
    textAlign: 'center',
    minWidth: 20,
  },

  likedText: {
    color: '#FF3040',
    fontWeight: '600',
  },

  shareButton: {
    padding: 6,
    borderRadius: 18,
    backgroundColor: 'transparent',
    minHeight: 32,
    minWidth: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },

  actionButtonPressed: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    transform: [{ scale: 0.98 }],
  },

  modernActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginRight: 12,
    borderRadius: 25,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E4E6EA',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },

  // Follow Button Styles
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 120, // Đặt width cố định để đảm bảo vị trí
    flexShrink: 0, // Không cho phép co lại
    marginLeft: 8, // Khoảng cách với phần user info
  },
  
  menuButton: {
    padding: 6,
    borderRadius: 16,
    minHeight: 32,
    minWidth: 32,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0, // Đảm bảo nút menu không bị co lại
  },
  followButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: '#E8F5E9',
    borderWidth: 1,
    borderColor: '#4CAF50',
    minHeight: 28,
    marginRight: 6,
    flexShrink: 0, // Không cho phép co lại để tránh text wrap
    maxWidth: 100, // Giới hạn width để đảm bảo consistency
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  followingButton: {
    backgroundColor: '#F5F6F5',
    borderColor: '#E4E6EA',
    marginRight: 5,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 1,
        maxWidth: 120, // Cùng maxWidth với followButton
        paddingHorizontal: 10, // Giảm padding để phù hợp với text dài hơn
      },
      android: {
        elevation: 1,
        maxWidth: 110, // Cùng maxWidth với followButton
        paddingHorizontal: 10, // Giảm padding để phù hợp với text dài hơn
      },
    }),
  },
  followIconContainer: {
    marginRight: 4,
    padding: 1,
    borderRadius: 50,
  },
  followButtonText: {
    fontWeight: '500',
    flexShrink: 0, // Không cho phép text bị co lại
    textAlign: 'center',
    fontSize: 11,
    color: '#4CAF50',
    letterSpacing: 0.1,
  },
  followingButtonText: {
    color: '#65676B',
  },

  singleImageWrapper: {
    position: 'relative',
    height: 280,
    borderRadius: 16,
    overflow: 'hidden',
  },
  singleImage: {
    width: '100%',
    height: '100%',
  },

  twoImageContainer: {
    flexDirection: 'row',
    height: 240,
    justifyContent: 'space-between',
  },
  twoImageWrapper: {
    width: '49%',
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
  },
  twoImage: {
    width: '100%',
    height: '100%',
  },

  threeImageContainer: {
    flexDirection: 'row',
    height: 220,
    justifyContent: 'space-between',
  },
  threeMainImageWrapper: {
    width: '65%',
    borderRadius: 12,
    overflow: 'hidden',
  },
  threeMainImage: {
    width: '100%',
    height: '100%',
  },
  threeSideContainer: {
    width: '33%',
    justifyContent: 'space-between',
  },
  threeSideImageWrapper: {
    height: '49%',
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
  },
  threeSideImage: {
    width: '100%',
    height: '100%',
  },

  gridContainer: {
    height: 300,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  gridImageWrapper: {
    overflow: 'hidden',
    marginBottom: 3,
  },
  gridTopLeft: {
    width: '49%',
    height: 148,
    borderTopLeftRadius: 16,
    marginRight: '2%',
  },
  gridTopRight: {
    width: '49%',
    height: 148,
    borderTopRightRadius: 16,
  },
  gridBottomLeft: {
    width: '49%',
    height: 148,
    borderBottomLeftRadius: 16,
    marginRight: '2%',
  },
  gridBottomRight: {
    width: '49%',
    height: 148,
    borderBottomRightRadius: 16,
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },

  imageOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 1,
  },
  expandIcon: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },

  moreImagesOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  moreImagesText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  moreImagesSubText: {
    color: 'white',
    fontSize: 14,
    opacity: 0.9,
    marginTop: 2,
  },

  imageCountIndicator: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  imageCountText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },

  viewDetailOverlay: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    zIndex: 2,
  },
  viewDetailButton: {
    backgroundColor: 'white',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: {
          width: 0,
          height: 2,
        },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  viewDetailText: {
    fontSize: 13,
    color: '#4CAF50',
    fontWeight: '500',
  },
  /* Modal / More menu styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    paddingVertical: 12,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  modalOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  optionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  optionSubtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  blockAction: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#f2f2f2',
  },
  blockInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blockTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  blockSubtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    marginLeft: 52,
  },
});

// Helper: remove API_BASE_URL prefix if có
const stripApiBaseFromUrl = (u?: string | null) => {
  if (!u) return u;
  try {
    // Nếu bắt đầu bằng API_BASE_URL, cắt phần đó
    if (u.startsWith(API_BASE_URL)) {
      return u.substring(API_BASE_URL.length);
    }
    // Nếu là absolute URL có cùng origin, trả về pathname + search + hash
    const parsed = new URL(u);
    if (parsed.origin === API_BASE_URL.replace(/\/$/, '')) {
      return parsed.pathname + parsed.search + parsed.hash;
    }
  } catch (e) {
    // ignore invalid URL parsing
  }
  return u;
};

// Normalizer: xử lý shared_post_data để loại bỏ base URL
const normalizeSharedPostData = (shared: any) => {
  if (!shared) return shared;

  const copy = { ...shared };

  if (typeof copy.avatar === 'string') {
    copy.avatar = stripApiBaseFromUrl(copy.avatar);
  }
  if (typeof copy.image === 'string') {
    copy.image = stripApiBaseFromUrl(copy.image);
  }
  if (Array.isArray(copy.images)) {
    copy.images = copy.images.map((img: any) => ({
      ...img,
      Url: typeof img.Url === 'string' ? stripApiBaseFromUrl(img.Url) : img.Url
    }));
  }

  // Nếu vẫn có nested fields chứa API_BASE_URL, expand xử lý ở đây nếu cần
  return copy;
};

// Trong normalizeRawMessage (hoặc nơi trả về raw message), áp dụng:
const normalizeRawMessage = (raw: any) => {
  // ...existing normalization logic...

  // Nếu server trả về shared_post_data với absolute URLs, loại bỏ phần base URL
  if (raw && raw.shared_post_data) {
    try {
      raw.shared_post_data = normalizeSharedPostData(raw.shared_post_data);
    } catch (e) {
      console.warn('Failed to strip API base URL from shared_post_data', e);
    }
  }

  // ...existing code...
  return raw;
};