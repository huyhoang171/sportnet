import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image, KeyboardAvoidingView, Modal, Platform,
    Pressable,
    SafeAreaView, ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import {
    checkFollowStatus,
    checkUserLikedPost,
    CommentResponse,
    createComment,
    followUser, formatTimeAgoVi, getCommentsByPostId,
    getPostLikes,
    likeComment,
    likePost,
    removeImageFromPost,
    replyToComment,
    unfollowUser,
    unlikeComment,
    unlikePost,
} from '../services/api.service';
import { blockUser } from '../services/apivideo';
import { cacheService } from '../services/cache.service';
import { getAvatarUrl } from '../utils/urlHelper';
import ImageViewer from './ImageViewer';
import SharePostModal from './SharePostModal';

interface PostDetailScreenProps {
    visible: boolean;
    onClose: () => void;
    onCommentsUpdated?: (newCount: number) => void;
    onLikesUpdated?: (postId: string, newLikesCount: number, isLiked: boolean) => void;
    post: {
        id: string;
        userId?: number;
        author: string;
        avatar: string;
        timeAgo: string;
        title: string;
        content: string;
        image?: string;
        images?: { Id: number; Url: string; Order: number }[];
        likes: number;
        comments: number;
        sport: string;
        topic: string;
        location: string;
        isLiked?: boolean;
    };
}

const PostDetailScreenProfile: React.FC<PostDetailScreenProps> = ({
    visible,
    onClose,
    onCommentsUpdated,
    onLikesUpdated,
    post
}) => {
    const [commentText, setCommentText] = useState('');
    const [isLiked, setIsLiked] = useState(post.isLiked || false);
    const [likesCount, setLikesCount] = useState<number>(Number(post.likes ?? 0));
    const [commentsData, setCommentsData] = useState<CommentResponse[]>([]);
    const [loading, setLoading] = useState(false);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [replyingTo, setReplyingTo] = useState<{ commentId: number, authorName: string } | null>(null);
    const [imageViewerVisible, setImageViewerVisible] = useState(false);
    const [selectedImageIndex, setSelectedImageIndex] = useState(0);
    const [shareModalVisible, setShareModalVisible] = useState(false);
    const [expandedComments, setExpandedComments] = useState<Set<number>>(new Set());
    const [showMoreReplies, setShowMoreReplies] = useState<Set<number>>(new Set());
    const [isFollowing, setIsFollowing] = useState(false);
    const [moreVisible, setMoreVisible] = useState(false);

    // Local images state to allow deletion/update without parent mutation
    const [localImages, setLocalImages] = useState<{ Id: number; Url: string; Order: number }[]>(post.images || []);

    // Load user data and comments when modal opens
    useEffect(() => {
        if (visible) {
            loadUserData();
            loadComments();
        }
    }, [visible]);

    // Sync props changes
    useEffect(() => {
        setLikesCount(post.likes);
        setIsLiked(post.isLiked || false);
        setLocalImages(post.images || []);
    }, [post.likes, post.isLiked, post.images, post.id]);

    // Check follow status when user data changes
    useEffect(() => {
        checkFollowStatusIfNeeded();
    }, [currentUser, post.userId]);

    const checkFollowStatusIfNeeded = async () => {
        if (currentUser?.id && post.userId && currentUser.id !== post.userId) {
            await checkUserFollowStatus();
        }
    };

    const checkUserFollowStatus = async () => {
        try {
            const response = await checkFollowStatus(currentUser.id, post.userId!);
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

    // Check user like status for post (only if not already provided in props)
    useEffect(() => {
        const checkLikeStatus = async () => {
            if (currentUser?.id && post.id) {
                if (post.isLiked === undefined || post.isLiked === null) {
                    try {
                        const response = await checkUserLikedPost(Number(post.id), currentUser.id);
                        if (response.success) {
                            const serverLikeStatus = response.data?.hasLiked || false;
                            setIsLiked(serverLikeStatus);
                        }
                    } catch (error) {
                        console.error('Error checking like status:', error);
                    }
                } else {
                    setIsLiked(post.isLiked);
                }
            }
        };

        checkLikeStatus();

    }, [currentUser, post.id]);

    // When post changes (open another post), reset local counters/state
    useEffect(() => {
        setLikesCount(Number(post.likes ?? 0));
        if (typeof post.isLiked === 'boolean') {
            setIsLiked(post.isLiked);
        }
        setLocalImages(post.images || []);
    }, [post.id]);

    const getTopicLabel = (topicId: string): string => {
        const topicMap: { [key: string]: string } = {
            'find-friends': 'Tìm đồng đội',
            'tournament': 'Giải đấu',
            'recruitment': 'Tuyển thành viên',
            'moment': 'Khoảnh khắc'
        };
        return topicMap[topicId] || topicId || 'Khác';
    };

    const getTotalCommentsCount = (comments: CommentResponse[]): number => {
        return comments.reduce((total, comment) => {
            let count = 1;
            if (comment.replies && comment.replies.length > 0) {
                count += getTotalCommentsCount(comment.replies);
            }
            return total + count;
        }, 0);
    };

    const loadComments = async () => {
        try {
            setLoading(true);
            const response = await getCommentsByPostId(parseInt(post.id));
            if (response.success && response.data) {
                setCommentsData(response.data);
                const totalComments = getTotalCommentsCount(response.data);
                if (onCommentsUpdated) onCommentsUpdated(totalComments);
            } else {
                console.error('Failed to load comments - API returned:', response);
            }
        } catch (error: any) {
            console.error('Error loading comments:', error);
            Alert.alert('Lỗi tải bình luận', `Không thể tải bình luận: ${error?.message || 'Unknown error'}`);
        } finally {
            setLoading(false);
        }
    };

    const formatTimeAgo = (dateString: string) => formatTimeAgoVi(dateString);

    const handleLike = async () => {
        try {
            if (!currentUser?.id) {
                Alert.alert('Đăng nhập', 'Vui lòng đăng nhập để like bài viết');
                return;
            }

            const postId = Number(post.id);
            const userId = currentUser.id;

            const response = isLiked
                ? await unlikePost(postId, userId)
                : await likePost(postId, userId);

            if (response.success) {
                const nowLiked = !isLiked;
                const newLikesCount = nowLiked ? Number(likesCount || 0) + 1 : Math.max(0, Number(likesCount || 0) - 1);
                setIsLiked(nowLiked);
                const prevLikes = Number(likesCount || 0);
                const optimisticCount = nowLiked ? prevLikes + 1 : Math.max(0, prevLikes - 1);
                setLikesCount(optimisticCount);

                try {
                    const likesRes = await getPostLikes(postId);
                    if (likesRes?.success && Array.isArray(likesRes.data)) {
                        const serverLikesCount = likesRes.data.length;
                        setLikesCount(serverLikesCount);
                        if (onLikesUpdated && serverLikesCount !== newLikesCount) {
                            onLikesUpdated(post.id, serverLikesCount, nowLiked);
                        }
                    }
                } catch {}

                if (onLikesUpdated) onLikesUpdated(post.id, newLikesCount, nowLiked);
            } else {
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

            if (!post.userId) {
                Alert.alert('Lỗi', 'Không thể xác định người dùng');
                return;
            }

            if (currentUser.id === post.userId) {
                Alert.alert('Lỗi', 'Không thể tự theo dõi bản thân');
                return;
            }

            const response = isFollowing
                ? await unfollowUser(currentUser.id, post.userId)
                : await followUser(currentUser.id, post.userId);

            if (response.success) {
                const newFollowingState = response.isFollowing !== undefined
                    ? response.isFollowing
                    : !isFollowing;

                setIsFollowing(newFollowingState);
            } else {
                Alert.alert('Lỗi', response.message || 'Không thể thực hiện thao tác');
            }
        } catch (error: any) {
            console.error('Error in handleFollow:', error);
            Alert.alert('Lỗi', `Không thể thực hiện thao tác: ${error?.message || 'Unknown error'}`);
        }
    };

    const handleOpenMore = () => setMoreVisible(true);
    const handleCloseMore = () => setMoreVisible(false);

    const handleBlockAuthorFromPost = async () => {
        try {
            if (!currentUser?.id) {
                Alert.alert('Đăng nhập', 'Vui lòng đăng nhập để chặn người dùng.');
                return;
            }

            if (!post.userId) {
                Alert.alert('Lỗi', 'Không thể xác định tác giả.');
                return;
            }

            if (Number(currentUser.id) === Number(post.userId)) {
                Alert.alert('Lỗi', 'Không thể chặn chính mình.');
                handleCloseMore();
                return;
            }

            const resp = await blockUser(Number(currentUser.id), Number(post.userId));
            const ok = resp && (resp.success === true || resp.ok === true || resp === true || !!resp);
            if (ok) {
                Alert.alert('Đã chặn', 'Bạn đã chặn tác giả này.');
            } else {
                Alert.alert('Lỗi', (resp && resp.message) ? resp.message : 'Không thể chặn tác giả.');
            }
            handleCloseMore();
        } catch (e: any) {
            console.warn('block error', e);
            Alert.alert('Lỗi', `Không thể chặn tác giả: ${e?.message || String(e)}`);
        }
    };

    const handleCommentLike = async (commentId: number) => {
        try {
            if (!currentUser?.id) {
                Alert.alert('Đăng nhập', 'Vui lòng đăng nhập để like bình luận');
                return;
            }

            const findComment = (comments: CommentResponse[]): CommentResponse | null => {
                for (const comment of comments) {
                    if (comment.Id === commentId) return comment;
                    if (comment.replies) {
                        const found = findComment(comment.replies);
                        if (found) return found;
                    }
                }
                return null;
            };

            const comment = findComment(commentsData);
            if (!comment) return;

            const isLiked = comment.likes?.some(like => like.User_id === currentUser.id);

            const response = isLiked
                ? await unlikeComment(commentId, currentUser.id)
                : await likeComment(commentId, currentUser.id);

            if (response.success) {
                setCommentsData(prevComments => {
                    const updateCommentLikes = (comments: CommentResponse[]): CommentResponse[] => {
                        return comments.map(comment => {
                            if (comment.Id === commentId) {
                                const updatedLikes = isLiked
                                    ? comment.likes?.filter(like => like.User_id !== currentUser.id) || []
                                    : [...(comment.likes || []), {
                                        Id: Date.now(),
                                        User_id: currentUser.id,
                                        Comment_id: commentId,
                                        account: {
                                            Id: currentUser.id,
                                            Fullname: currentUser.fullname || currentUser.user_name,
                                            User_name: currentUser.user_name,
                                            Avatar: currentUser.avatar
                                        }
                                    }];

                                return {
                                    ...comment,
                                    likes: updatedLikes,
                                    Like_count: isLiked ? Math.max(0, comment.Like_count - 1) : comment.Like_count + 1
                                };
                            }

                            if (comment.replies && comment.replies.length > 0) {
                                return {
                                    ...comment,
                                    replies: updateCommentLikes(comment.replies)
                                };
                            }

                            return comment;
                        });
                    };

                    return updateCommentLikes(prevComments);
                });
            } else {
                Alert.alert('Lỗi', response.message || 'Không thể thực hiện thao tác');
            }
        } catch (error: any) {
            console.error('Error in handleCommentLike:', error);
            Alert.alert('Lỗi', `Không thể thực hiện thao tác: ${error?.message || 'Unknown error'}`);
        }
    };

    const handleReply = (commentId: number, authorName: string) => {
        setReplyingTo({ commentId, authorName });
        setCommentText(`@${authorName} `);
    };

    const handleShare = () => {
        setShareModalVisible(true);
    };

    const handleShareComplete = () => {
        setShareModalVisible(false);
        Alert.alert('Thành công', 'Đã chia sẻ bài viết!');
    };

    const toggleCommentExpansion = (commentId: number) => {
        setExpandedComments(prev => {
            const newSet = new Set(prev);
            if (newSet.has(commentId)) {
                newSet.delete(commentId);
            } else {
                newSet.add(commentId);
            }
            return newSet;
        });
    };

    const toggleShowMoreReplies = (commentId: number) => {
        setShowMoreReplies(prev => {
            const newSet = new Set(prev);
            if (newSet.has(commentId)) {
                newSet.delete(commentId);
            } else {
                newSet.add(commentId);
            }
            return newSet;
        });
    };

    const flattenDeepReplies = (replies: CommentResponse[], currentLevel: number): CommentResponse[] => {
        const MAX_NESTING_LEVEL = 3;
        if (currentLevel >= MAX_NESTING_LEVEL) {
            const flattened: CommentResponse[] = [];
            const flattenRecursive = (comments: CommentResponse[]) => {
                comments.forEach(comment => {
                    flattened.push({
                        ...comment,
                        replies: []
                    });
                    if (comment.replies && comment.replies.length > 0) {
                        flattenRecursive(comment.replies);
                    }
                });
            };
            flattenRecursive(replies);
            return flattened;
        }
        return replies.map(reply => ({
            ...reply,
            replies: reply.replies ? flattenDeepReplies(reply.replies, currentLevel + 1) : []
        }));
    };

    const handleSendComment = async () => {
        if (!commentText.trim()) {
            return;
        }

        if (!currentUser) {
            Alert.alert('Lỗi', 'Vui lòng đăng nhập để bình luận');
            return;
        }

        if (!currentUser.id) {
            Alert.alert('Lỗi', 'Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.');
            return;
        }

        const userId = Number(currentUser.id);
        const postId = Number(post.id);

        if (isNaN(userId) || isNaN(postId)) {
            Alert.alert('Lỗi', 'Dữ liệu không hợp lệ');
            return;
        }

        try {
            if (replyingTo) {
                const response = await replyToComment({ postId, userId, content: commentText, parentId: replyingTo.commentId });
                if (response.success) {
                    const newReply = response.data;
                    if (newReply) {
                        const nowIso = new Date().toISOString();
                        const normalizedReply: CommentResponse = { ...newReply, CreateAt: nowIso, replies: Array.isArray(newReply.replies) ? newReply.replies : [] };
                        setCommentsData(prevComments => {
                            const updateCommentRecursively = (comments: CommentResponse[]): CommentResponse[] => {
                                return comments.map(comment => {
                                    if (comment.Id === replyingTo.commentId) {
                                        return { ...comment, replies: [...(comment.replies || []), normalizedReply] };
                                    }
                                    if (comment.replies && comment.replies.length > 0) {
                                        return { ...comment, replies: updateCommentRecursively(comment.replies) };
                                    }
                                    return comment;
                                });
                            };
                            return updateCommentRecursively(prevComments);
                        });
                        setExpandedComments(prev => new Set(prev).add(replyingTo.commentId));
                        setShowMoreReplies(prev => new Set(prev).add(replyingTo.commentId));
                        const newTotalComments = getTotalCommentsCount(commentsData) + 1;
                        if (onCommentsUpdated) onCommentsUpdated(newTotalComments);
                    }
                    setCommentText('');
                    setReplyingTo(null);
                } else {
                    Alert.alert('Lỗi gửi trả lời', response.message || 'Không thể gửi trả lời');
                }
            } else {
                const response = await createComment({ postId, userId, content: commentText });
                if (response.success) {
                    const newComment = response.data;
                    if (newComment) {
                        const nowIso = new Date().toISOString();
                        const normalizedComment: CommentResponse = { ...newComment, CreateAt: nowIso, replies: Array.isArray(newComment.replies) ? newComment.replies : [] };
                        setCommentsData(prevComments => [normalizedComment, ...prevComments]);
                        const newTotalComments = getTotalCommentsCount(commentsData) + 1;
                        if (onCommentsUpdated) onCommentsUpdated(newTotalComments);
                    }
                    setCommentText('');
                } else {
                    Alert.alert('Lỗi gửi bình luận', response.message || 'Không thể gửi bình luận');
                }
            }
        } catch (error: any) {
            console.error('Error sending comment:', error);
            Alert.alert('Lỗi gửi bình luận', `Không thể gửi bình luận: ${error?.message || 'Unknown error'}`);
        }
    };

    const cancelReply = () => {
        setReplyingTo(null);
        setCommentText('');
    };

    const renderComment = (comment: CommentResponse, isReply: boolean = false, level: number = 1) => {
        const processedReplies = comment.replies ? flattenDeepReplies(comment.replies, level + 1) : [];
        const INITIAL_REPLIES_LIMIT = 3;
        const shouldShowMore = showMoreReplies.has(comment.Id);
        const visibleReplies = shouldShowMore ? processedReplies : processedReplies.slice(0, INITIAL_REPLIES_LIMIT);
        const hasMoreReplies = processedReplies.length > INITIAL_REPLIES_LIMIT;

        return (
            <View key={comment.Id} style={[
                styles.commentItem,
                isReply && styles.replyItem,
                level >= 3 && styles.maxLevelReplyItem
            ]}>
                <View style={[
                    styles.avatarContainer,
                    isReply && styles.replyAvatarContainer,
                    level >= 3 && styles.maxLevelAvatarContainer
                ]}>
                    <Image
                        source={{ uri: getAvatarUrl(comment.account?.Avatar) }}
                        style={[
                            styles.commentAvatar,
                            isReply && styles.replyAvatar,
                            level >= 3 && styles.maxLevelAvatar
                        ]}
                        defaultSource={require('../assets/images/icon.png')}
                    />
                    <View style={[
                        styles.onlineIndicator,
                        isReply && styles.replyOnlineIndicator,
                        level >= 3 && styles.maxLevelOnlineIndicator
                    ]} />
                </View>

                <View style={styles.commentContent}>
                    <View style={[
                        styles.commentBubble,
                        isReply && styles.replyBubble,
                        level >= 3 && styles.maxLevelBubble
                    ]}>
                        <View style={styles.commentHeader}>
                            <Text style={[
                                styles.commentAuthor,
                                isReply && styles.replyAuthor,
                                level >= 3 && styles.maxLevelAuthor
                            ]}>
                                {comment.account?.Fullname || comment.account?.User_name || 'Unknown User'}
                            </Text>
                            <Text style={styles.commentTime}>{formatTimeAgo(comment.CreateAt)}</Text>
                        </View>
                        <Text style={[
                            styles.commentText,
                            isReply && styles.replyText,
                            level >= 3 && styles.maxLevelText
                        ]}>{comment.Content}</Text>
                    </View>

                    <View style={styles.commentActions}>
                        <TouchableOpacity
                            style={[
                                styles.commentActionButton,
                                comment.likes?.some(like => like.User_id === currentUser?.id) && styles.likedCommentButton
                            ]}
                            onPress={() => handleCommentLike(comment.Id)}
                            activeOpacity={0.7}
                        >
                            {comment.likes?.some(like => like.User_id === currentUser?.id) ? (
                                <Ionicons name="heart" size={14} color="#FF6B6B" />
                            ) : (
                                <Ionicons name="heart-outline" size={14} color="#888" />
                            )}
                            <Text style={[
                                styles.commentActionText,
                                comment.likes?.some(like => like.User_id === currentUser?.id) && styles.likedCommentText
                            ]}>
                                {comment.Like_count > 0 ? comment.Like_count : 'Thích'}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.commentActionButton}
                            onPress={() => handleReply(comment.Id, comment.account.Fullname || comment.account.User_name)}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="chatbubble-outline" size={14} color="#888" />
                            <Text style={styles.commentActionText}>Trả lời</Text>
                        </TouchableOpacity>
                    </View>

                    {processedReplies && processedReplies.length > 0 && (
                        <View style={[
                            styles.repliesContainer,
                            isReply && styles.nestedRepliesContainer,
                            level >= 3 && styles.maxLevelRepliesContainer
                        ]}>
                            <TouchableOpacity
                                style={styles.repliesHeader}
                                onPress={() => toggleCommentExpansion(comment.Id)}
                                activeOpacity={0.7}
                            >
                                <View style={styles.repliesLine} />
                                <View style={styles.repliesHeaderContent}>
                                    <Text style={styles.repliesCountText}>
                                        {processedReplies.length} phản hồi
                                    </Text>
                                    <Ionicons
                                        name={expandedComments.has(comment.Id) ? "chevron-up" : "chevron-down"}
                                        size={16}
                                        color="#4CAF50"
                                    />
                                </View>
                            </TouchableOpacity>

                            {expandedComments.has(comment.Id) && (
                                <>
                                    {visibleReplies.map((reply) => (
                                        <View key={reply.Id} style={styles.replyWrapper}>
                                            {renderComment(reply, true, level + 1)}
                                        </View>
                                    ))}

                                    {hasMoreReplies && expandedComments.has(comment.Id) && (
                                        <TouchableOpacity
                                            style={styles.showMoreRepliesButton}
                                            onPress={() => toggleShowMoreReplies(comment.Id)}
                                            activeOpacity={0.7}
                                        >
                                            <View style={styles.showMoreRepliesLine} />
                                            <Text style={styles.showMoreRepliesText}>
                                                {shouldShowMore
                                                    ? 'Ẩn bớt trả lời'
                                                    : `Xem thêm ${processedReplies.length - INITIAL_REPLIES_LIMIT} trả lời`
                                                }
                                            </Text>
                                            <Ionicons
                                                name={shouldShowMore ? "chevron-up" : "chevron-down"}
                                                size={14}
                                                color="#666"
                                            />
                                        </TouchableOpacity>
                                    )}
                                </>
                            )}
                        </View>
                    )}
                </View>
            </View>
        );
    };

    const handleDeleteImage = (imageId: number) => {
        if (!currentUser?.id || (post.userId && Number(currentUser.id) !== Number(post.userId))) {
            Alert.alert('Lỗi', 'Bạn không có quyền xóa ảnh này.');
            return;
        }
        Alert.alert('Xóa ảnh', 'Bạn có chắc muốn xóa ảnh này khỏi bài viết?', [
            { text: 'Hủy', style: 'cancel' },
            {
                text: 'Xóa', style: 'destructive', onPress: async () => {
                    try {
                        const res = await removeImageFromPost(Number(imageId));
                        if (res?.success) {
                            setLocalImages(prev => {
                                const newArr = prev.filter(img => img.Id !== imageId);
                                // Adjust viewer index if needed
                                if (imageViewerVisible) {
                                    const idx = Math.min(selectedImageIndex, Math.max(0, newArr.length - 1));
                                    setSelectedImageIndex(idx);
                                }
                                return newArr;
                            });
                            Alert.alert('Đã xóa', 'Ảnh đã được xóa khỏi bài viết.');
                        } else {
                            Alert.alert('Lỗi', res?.message || 'Không thể xóa ảnh.');
                        }
                    } catch (e: any) {
                        Alert.alert('Lỗi', e?.message || 'Không thể xóa ảnh.');
                    }
                }
            }
        ]);
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={onClose}
        >
            <SafeAreaView style={styles.container}>
                <StatusBar barStyle="light-content" backgroundColor="#6bbe92" />

                <LinearGradient
                    colors={['#6bbe92', '#7ed08f']}
                    style={{ height: Platform.OS === 'android' ? 0 : 0, justifyContent: 'center' }}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                >
                    <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
                </LinearGradient>

                <LinearGradient
                    colors={['#6bbe92', '#7ed08f']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{
                        paddingHorizontal: 16,
                        paddingVertical: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: '#e5e5e5',
                    }}
                >
                    <TouchableOpacity onPress={onClose} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={24} color="#ffffffff" />
                    </TouchableOpacity>

                    <View style={{ flex: 1 }}>
                        <Text style={[styles.headerTitle, { textAlign: 'center', marginLeft: 0 }]}>Chi tiết bài viết</Text>
                    </View>

                    <View style={{ width: 32 }} />
                </LinearGradient>

                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    <View style={styles.userInfo}>
                        <Image source={{ uri: post.avatar }} style={styles.avatar} />
                        <View style={styles.userDetails}>
                            <Text style={styles.userName}>{post.author}</Text>
                            <Text style={styles.timeAgo}>{post.timeAgo}</Text>
                        </View>
                        <View style={styles.headerRightActions}>
                            {currentUser?.id && post.userId && currentUser.id !== post.userId && (
                                <TouchableOpacity
                                    style={[styles.followButton, isFollowing && styles.followingButton]}
                                    onPress={handleFollow}
                                    activeOpacity={0.8}
                                >
                                    <View style={styles.followIconContainer}>
                                        <Ionicons
                                            name={isFollowing ? "person-remove-outline" : "person-add-outline"}
                                            size={16}
                                            color={isFollowing ? "#65676B" : "#4CAF50"}
                                        />
                                    </View>
                                    <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>
                                        {isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
                                    </Text>
                                </TouchableOpacity>
                            )}
                            {currentUser?.id && post.userId && currentUser.id !== post.userId && (
                                <TouchableOpacity style={styles.menuButton} onPress={handleOpenMore}>
                                    <Ionicons name="ellipsis-horizontal" size={20} color="#666" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    <Text style={styles.postTitle}>{post.title}</Text>

                    <View style={styles.tagsContainer}>
                        <View style={[styles.tag, styles.sportTag]}>
                            <Ionicons name="football" size={12} color="#4CAF50" />
                            <Text style={[styles.tagText, styles.sportTagText]}>{post.sport}</Text>
                        </View>
                        <View style={[styles.tag, styles.topicTag]}>
                            <Ionicons name="people" size={12} color="#2196F3" />
                            <Text style={[styles.tagText, styles.topicTagText]}>{getTopicLabel(post.topic)}</Text>
                        </View>
                        <View style={[styles.tag, styles.locationTag]}>
                            <Ionicons name="location" size={12} color="#FF9800" />
                            <Text style={[styles.tagText, styles.locationTagText]}>{post.location}</Text>
                        </View>
                    </View>

                    {(localImages && localImages.length > 0) && (
                        <View style={styles.imagesContainer}>
                            {localImages
                                .sort((a, b) => a.Order - b.Order)
                                .map((image, index) => (
                                    <View key={image.Id} style={styles.imageWrapper}>
                                        <TouchableOpacity
                                            activeOpacity={0.95}
                                            onPress={() => {
                                                setSelectedImageIndex(index);
                                                setImageViewerVisible(true);
                                            }}
                                        >
                                            <Image
                                                source={{ uri: image.Url }}
                                                style={[styles.postImage, localImages.length > 1 && styles.multipleImages]}
                                            />
                                        </TouchableOpacity>
                                        {currentUser?.id && post.userId && Number(currentUser.id) === Number(post.userId) && (
                                            <TouchableOpacity
                                                style={styles.imageDeleteButton}
                                                onPress={() => handleDeleteImage(image.Id)}
                                            >
                                                <Ionicons name="trash" size={16} color="#fff" />
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                ))
                            }
                            {localImages.length > 1 && (
                                <View style={styles.imageCounter}>
                                    <Ionicons name="images-outline" size={14} color="white" />
                                    <Text style={styles.imageCounterText}>
                                        {localImages.length} ảnh
                                    </Text>
                                </View>
                            )}
                        </View>
                    )}

                    <View style={styles.postDescription}>
                        <Text style={styles.postContent}>{post.content}</Text>
                    </View>

                    <View style={styles.actionButtons}>
                        <TouchableOpacity
                            style={[styles.actionButton, isLiked && styles.likedButton]}
                            onPress={handleLike}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.actionIconContainer, isLiked && styles.likedIconContainer]}>
                                <Ionicons
                                    name={isLiked ? "heart" : "heart-outline"}
                                    size={18}
                                    color={isLiked ? "#fff" : "#666"}
                                />
                            </View>
                            <Text style={[styles.actionText, isLiked && styles.likedText]}>{likesCount}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.actionButton} activeOpacity={0.7}>
                            <View style={styles.actionIconContainer}>
                                <Ionicons name="chatbubble-outline" size={18} color="#666" />
                            </View>
                            <Text style={styles.actionText}>{getTotalCommentsCount(commentsData)}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.actionButton} activeOpacity={0.7} onPress={handleShare}>
                            <View style={styles.actionIconContainer}>
                                <Ionicons name="share-outline" size={18} color="#666" />
                            </View>
                            <Text style={styles.actionText}>Chia sẻ</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.commentsSection}>
                        <View style={styles.commentsSectionHeader}>
                            <Text style={styles.commentsTitle}>Bình luận</Text>
                            <View style={styles.commentsCount}>
                                <Text style={styles.commentsCountText}>{getTotalCommentsCount(commentsData)}</Text>
                            </View>
                        </View>

                        {loading ? (
                            <View style={styles.loadingContainer}>
                                <ActivityIndicator size="small" color="#4CAF50" />
                                <Text style={styles.loadingText}>Đang tải bình luận...</Text>
                            </View>
                        ) : commentsData.length > 0 ? (
                            commentsData.map((comment) => renderComment(comment, false, 1))
                        ) : (
                            <View style={styles.noCommentsContainer}>
                                <Text style={styles.noCommentsText}>Chưa có bình luận nào</Text>
                                <Text style={styles.noCommentsSubText}>Hãy là người đầu tiên bình luận!</Text>
                            </View>
                        )}
                    </View>
                </ScrollView>

                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
                >
                    <SafeAreaView style={styles.commentInputContainer}>
                        {replyingTo && (
                            <View style={styles.replyIndicator}>
                                <Text style={styles.replyText}>Đang trả lời {replyingTo.authorName}</Text>
                                <TouchableOpacity onPress={cancelReply}>
                                    <Ionicons name="close" size={20} color="#666" />
                                </TouchableOpacity>
                            </View>
                        )}
                        <View style={styles.commentInputInner}>
                            <Image
                                source={{ uri: currentUser?.avatar || 'https://i.pravatar.cc/150?img=1' }}
                                style={styles.commentInputAvatar}
                            />
                            <View style={styles.commentInputWrapper}>
                                <TextInput
                                    style={styles.commentInput}
                                    placeholder="Viết bình luận..."
                                    placeholderTextColor="#999"
                                    value={commentText}
                                    onChangeText={setCommentText}
                                    multiline
                                    textAlignVertical="center"
                                    editable={!loading}
                                />
                                <TouchableOpacity
                                    style={[styles.sendButton, commentText.trim() ? styles.sendButtonActive : styles.sendButtonInactive]}
                                    onPress={handleSendComment}
                                    disabled={!commentText.trim() || loading}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons name="send" size={20} color={commentText.trim() && !loading ? "#4CAF50" : "#ccc"} />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </SafeAreaView>
                </KeyboardAvoidingView>
            </SafeAreaView>

            <ImageViewer
                visible={imageViewerVisible}
                images={localImages && localImages.length > 0 ? localImages.sort((a, b) => a.Order - b.Order) : (post.image ? [{ Id: 0, Url: post.image, Order: 1 }] : [])}
                initialIndex={selectedImageIndex}
                onClose={() => setImageViewerVisible(false)}
            />

            <SharePostModal visible={shareModalVisible} onClose={() => setShareModalVisible(false)} post={post} onShare={handleShareComplete} />

            <Modal visible={moreVisible} transparent animationType="fade" onRequestClose={handleCloseMore}>
                <Pressable style={styles.modalOverlay} onPress={handleCloseMore}>
                    <View style={styles.modalContent}>
                        <Pressable style={styles.modalOptionRow} onPress={() => { handleCloseMore(); }}>
                            <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(52,168,83,0.12)' }]}> 
                                <Ionicons name="heart" size={20} color="#34a853" />
                            </View>
                            <View style={styles.optionTextWrap}>
                                <Text style={styles.optionTitle}>Quan tâm</Text>
                                <Text style={styles.optionSubtitle}>Xem thêm nội dung tương tự</Text>
                            </View>
                        </Pressable>

                        <Pressable style={styles.modalOptionRow} onPress={() => { handleCloseMore(); }}>
                            <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(0,0,0,0.06)' }]}> 
                                <Ionicons name="eye-off" size={20} color="#6b7280" />
                            </View>
                            <View style={styles.optionTextWrap}>
                                <Text style={styles.optionTitle}>Không quan tâm</Text>
                                <Text style={styles.optionSubtitle}>Ít hiển thị nội dung như thế này</Text>
                            </View>
                        </Pressable>

                        <Pressable style={styles.modalOptionRow} onPress={() => { handleCloseMore(); }}>
                            <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(52,168,83,0.12)' }]}> 
                                <Ionicons name="link" size={20} color="#34a853" />
                            </View>
                            <View style={styles.optionTextWrap}>
                                <Text style={styles.optionTitle}>Sao chép liên kết</Text>
                                <Text style={styles.optionSubtitle}>Chia sẻ bài viết này</Text>
                            </View>
                        </Pressable>

                        <Pressable style={styles.blockAction} onPress={handleBlockAuthorFromPost}>
                            <View style={styles.blockInner}>
                                <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(255,48,64,0.08)', marginRight: 10 }]}> 
                                    <Ionicons name="close-circle" size={20} color="#FF3040" />
                                </View>
                                <Text style={styles.blockTitle}>Chặn tác giả</Text>
                            </View>
                            <Text style={styles.blockSubtitle}>Không hiển thị bài viết từ tác giả này</Text>
                        </Pressable>
                    </View>
                </Pressable>
            </Modal>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: '600', color: '#ffffffff' },
    content: { flex: 1, paddingHorizontal: 16 },
    userInfo: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
    avatar: { width: 40, height: 40, borderRadius: 20, marginRight: 12 },
    userDetails: { flex: 1 },
    userName: { fontSize: 16, fontWeight: '600', color: '#333' },
    timeAgo: { fontSize: 12, color: '#666', marginTop: 2 },
    postTitle: { fontSize: 18, fontWeight: '600', color: '#333', marginBottom: 12, lineHeight: 24 },
    tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 },
    tag: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, marginRight: 8, marginBottom: 4 },
    sportTag: { backgroundColor: '#E8F5E8' },
    topicTag: { backgroundColor: '#E3F2FD' },
    locationTag: { backgroundColor: '#FFF3E0' },
    tagText: { fontSize: 12, fontWeight: '500', marginLeft: 4 },
    sportTagText: { color: '#4CAF50' },
    topicTagText: { color: '#2196F3' },
    locationTagText: { color: '#FF9800' },
    postImage: { width: '100%', height: 200, borderRadius: 8, marginBottom: 16 },
    imagesContainer: { marginBottom: 16, position: 'relative' },
    imageWrapper: { position: 'relative' },
    multipleImages: { marginBottom: 8 },
    imageCounter: { position: 'absolute', bottom: 8, right: 8, backgroundColor: 'rgba(0, 0, 0, 0.7)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 4 },
    imageCounterText: { color: '#fff', fontSize: 12, fontWeight: '600' },
    imageDeleteButton: { position: 'absolute', top: 10, right: 10, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(220,53,69,0.95)', alignItems: 'center', justifyContent: 'center', zIndex: 10, elevation: 10 },
    postDescription: { marginBottom: 16 },
    postContent: { fontSize: 14, color: '#333', lineHeight: 20, marginBottom: 12 },
    actionButtons: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 5, backgroundColor: '#FAFAFA', borderRadius: 12, marginVertical: 10, shadowColor: '#000', shadowOffset: { width: 3, height: 6 }, shadowOpacity: 0.1, shadowRadius: 5, elevation: 2 },
    actionButton: { flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: 'transparent', transform: [{ scale: 1 }] },
    likedButton: { backgroundColor: 'rgba(255, 107, 107, 0.1)' },
    actionIconContainer: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F0F0F0', justifyContent: 'center', alignItems: 'center', marginBottom: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 1 },
    likedIconContainer: { backgroundColor: '#FF6B6B', shadowColor: '#FF6B6B', shadowOpacity: 0.3 },
    actionText: { fontSize: 10, color: '#666', fontWeight: '500', textAlign: 'center', marginTop: 2 },
    likedText: { color: '#FF6B6B', fontWeight: '600' },
    commentsSection: { marginBottom: 120, paddingTop: 16, backgroundColor: '#FAFAFA', borderRadius: 16, marginHorizontal: -16, paddingHorizontal: 16, marginTop: 16 },
    commentsSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15, paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: '#E8F5E8' },
    commentsTitle: { fontSize: 20, fontWeight: '800', color: '#2C3E50', letterSpacing: 0.5 },
    commentsCount: { backgroundColor: '#667eea', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, shadowColor: '#667eea', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 3 },
    commentsCountText: { fontSize: 13, fontWeight: '700', color: '#fff', textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
    commentItem: { flexDirection: 'row', marginBottom: 8, paddingHorizontal: 4, position: 'relative' },
    avatarContainer: { position: 'relative', marginRight: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
    replyAvatarContainer: { marginRight: 5 },
    commentAvatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 3, borderColor: '#fff', overflow: 'hidden' },
    replyAvatar: { width: 36, height: 36, borderRadius: 18, borderWidth: 2 },
    onlineIndicator: { position: 'absolute', bottom: 2, right: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: '#4CAF50', borderWidth: 2, borderColor: '#fff' },
    replyOnlineIndicator: { width: 10, height: 10, borderRadius: 5, bottom: 1, right: 1 },
    commentContent: { flex: 1 },
    commentBubble: { backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 0, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3, borderWidth: 1, borderColor: '#F0F2F5' },
    replyBubble: { backgroundColor: '#F8F9FA', borderLeftWidth: 4, borderLeftColor: '#4CAF50', borderRadius: 16 },
    commentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    commentAuthor: { fontSize: 15, fontWeight: '700', color: '#1A1A1A', letterSpacing: 0.3 },
    replyAuthor: { fontSize: 13, fontWeight: '600', color: '#0b0b0bff' },
    commentTime: { fontSize: 11, color: '#8E8E93', fontWeight: '500' },
    commentText: { fontSize: 15, color: '#2C3E50', lineHeight: 22, letterSpacing: 0.2 },
    replyText: { fontSize: 14, color: '#000000', fontWeight: '400' },
    mentionText: { color: '#0080FF', fontWeight: '600' },
    commentActions: { flexDirection: 'row', alignItems: 'center', paddingLeft: 6, paddingTop: 4 },
    commentActionButton: { flexDirection: 'row', alignItems: 'center', marginRight: 10, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, backgroundColor: 'transparent' },
    likedCommentButton: { backgroundColor: 'rgba(255, 107, 107, 0.08)' },
    commentActionText: { fontSize: 13, color: '#8E8E93', marginLeft: 6, fontWeight: '600', letterSpacing: 0.2 },
    likedCommentText: { color: '#FF6B6B' },
    repliesContainer: { marginTop: 8, marginLeft: 6, paddingLeft: 8, borderLeftWidth: 3, borderLeftColor: '#E8F5E8', borderRadius: 2 },
    nestedRepliesContainer: { marginLeft: 3, paddingLeft: 6, borderLeftWidth: 2, borderLeftColor: '#C8E6C9' },
    repliesHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingBottom: 8 },
    repliesLine: { flex: 1, height: 1, backgroundColor: '#E8F5E8', marginRight: 12 },
    repliesCount: { fontSize: 12, fontWeight: '600', color: '#4CAF50', backgroundColor: '#E8F5E8', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    repliesHeaderContent: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E8F5E8', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, gap: 6 },
    repliesCountText: { fontSize: 12, fontWeight: '600', color: '#4CAF50' },
    replyWrapper: { marginBottom: 12 },
    replyItem: { marginTop: 0, marginBottom: 8 },
    commentInputContainer: { backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F0F0F0', shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 5 },
    commentInputInner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
    commentInputAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 12, borderWidth: 2, borderColor: '#F0F0F0', overflow: 'hidden' },
    commentInputWrapper: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8F9FA', borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12, minHeight: 48, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 1 },
    commentInput: { flex: 1, fontSize: 15, color: '#333', maxHeight: 100, minHeight: 20, paddingVertical: 8, paddingHorizontal: 0, lineHeight: 20, textAlignVertical: 'center' },
    sendButton: { width: 40, height: 40, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
    sendButtonActive: { backgroundColor: 'rgba(76, 175, 80, 0.1)', transform: [{ scale: 1 }] },
    sendButtonInactive: { backgroundColor: 'transparent', transform: [{ scale: 0.9 }] },
    loadingContainer: { padding: 20, alignItems: 'center' },
    loadingText: { fontSize: 14, color: '#666' },
    noCommentsContainer: { padding: 30, alignItems: 'center' },
    noCommentsText: { fontSize: 16, fontWeight: '600', color: '#666', marginBottom: 4 },
    noCommentsSubText: { fontSize: 14, color: '#999' },
    replyIndicator: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#F0F8FF', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
    maxLevelReplyItem: { marginLeft: 0 },
    maxLevelAvatarContainer: { width: 28, height: 28 },
    maxLevelAvatar: { width: 26, height: 26, borderRadius: 13 },
    maxLevelOnlineIndicator: { width: 6, height: 6, bottom: -1, right: -1 },
    maxLevelBubble: { backgroundColor: '#F8F9FA', paddingHorizontal: 12, paddingVertical: 8 },
    maxLevelAuthor: { fontSize: 12, fontWeight: '600' },
    maxLevelText: { fontSize: 13, lineHeight: 18 },
    maxLevelRepliesContainer: { marginLeft: 0, paddingLeft: 4, borderLeftWidth: 1, borderLeftColor: '#DDD' },
    showMoreRepliesButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, marginTop: 4, marginBottom: 8 },
    showMoreRepliesLine: { flex: 1, height: 1, backgroundColor: '#E0E0E0', marginRight: 8 },
    showMoreRepliesText: { fontSize: 12, color: '#666', fontWeight: '500', marginRight: 4 },
    headerRightActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', minWidth: 120, flexShrink: 0, marginLeft: 8 },
    menuButton: { padding: 6, borderRadius: 16, minHeight: 32, minWidth: 32, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
    followButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 16, backgroundColor: '#E8F5E9', borderWidth: 1, borderColor: '#4CAF50', minHeight: 28, marginRight: 6, flexShrink: 0, maxWidth: 100, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2 }, android: { elevation: 1 } }) },
    followingButton: { backgroundColor: '#F5F6F5', borderColor: '#E4E6EA', marginRight: 5, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 1, maxWidth: 120, paddingHorizontal: 10 }, android: { elevation: 1, maxWidth: 110, paddingHorizontal: 10 } }) },
    followIconContainer: { marginRight: 4, padding: 1, borderRadius: 50 },
    followButtonText: { fontWeight: '500', flexShrink: 0, textAlign: 'center', fontSize: 11, color: '#4CAF50', letterSpacing: 0.1 },
    followingButtonText: { color: '#65676B' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: '#fff', paddingVertical: 12, borderTopLeftRadius: 12, borderTopRightRadius: 12 },
    modalOptionRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
    optionIconWrap: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    optionTextWrap: { flex: 1 },
    optionTitle: { fontSize: 16, fontWeight: '600' },
    optionSubtitle: { fontSize: 12, color: '#666', marginTop: 2 },
    blockAction: { paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: '#f2f2f2' },
    blockInner: { flexDirection: 'row', alignItems: 'center' },
    blockTitle: { fontSize: 16, fontWeight: '600' },
    blockSubtitle: { fontSize: 12, color: '#666', marginTop: 8, marginLeft: 52 },
});

export default PostDetailScreenProfile;
