import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
    Image, KeyboardAvoidingView, Modal, Platform, SafeAreaView, ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';

interface Comment {
    id: string;
    author: string;
    avatar: string;
    content: string;
    timeAgo: string;
    likes: number;
    isLiked: boolean;
}

interface PostDetailScreenProps {
    visible: boolean;
    onClose: () => void;
    post: {
        id: string;
        author: string;
        avatar: string;
        timeAgo: string;
        title: string;
        content: string;
        image: string;
        likes: number;
        comments: number;
        sport: string;
        topic: string;
        location: string;
    };
}

const PostDetailScreen: React.FC<PostDetailScreenProps> = ({
    visible,
    onClose,
    post
}) => {
    const [commentText, setCommentText] = useState('');
    const [isLiked, setIsLiked] = useState(false);
    const [likesCount, setLikesCount] = useState(post.likes);
    const [commentsData, setCommentsData] = useState<Comment[]>([
        {
            id: '1',
            author: 'Toàn Minh Khang',
            avatar: 'https://i.pravatar.cc/150?img=5',
            content: 'Mình có hứng thú tham gia. Sân ở đâu vậy bạn?',
            timeAgo: '1 giờ trước',
            likes: 3,
            isLiked: false,
        },
        {
            id: '2',
            author: 'Lê Thị Hương',
            avatar: 'https://i.pravatar.cc/150?img=9',
            content: 'Cho mình hỏi thời gian bắt đầu bao nhiêu không?',
            timeAgo: '45 phút trước',
            likes: 1,
            isLiked: false,
        }
    ]);

    const handleLike = () => {
        setIsLiked(!isLiked);
        setLikesCount(isLiked ? likesCount - 1 : likesCount + 1);
    };

    const handleCommentLike = (commentId: string) => {
        setCommentsData(prevComments =>
            prevComments.map(comment =>
                comment.id === commentId
                    ? {
                        ...comment,
                        isLiked: !comment.isLiked,
                        likes: comment.isLiked ? comment.likes - 1 : comment.likes + 1
                    }
                    : comment
            )
        );
    };

    const handleReply = (commentId: string, authorName: string) => {
        setCommentText(`@${authorName} `);
    };

    const handleSendComment = () => {
        if (commentText.trim()) {
            // Logic để gửi comment
            console.log('Sending comment:', commentText);
            setCommentText('');
        }
    };
    

    return (
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="pageSheet"
        >
            <View style={styles.container}>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />

                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity onPress={onClose} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={24} color="#ffffffff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Chi tiết bài viết</Text>
                    <View style={styles.placeholder} />
                </View>

                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    {/* User Info */}
                    <View style={styles.userInfo}>
                        <Image source={{ uri: post.avatar }} style={styles.avatar} />
                        <View style={styles.userDetails}>
                            <Text style={styles.userName}>{post.author}</Text>
                            <Text style={styles.timeAgo}>{post.timeAgo}</Text>
                        </View>
                        <TouchableOpacity>
                            <Ionicons name="ellipsis-horizontal" size={20} color="#666" />
                        </TouchableOpacity>
                    </View>

                    {/* Post Content */}
                    <Text style={styles.postTitle}>{post.title}</Text>

                    {/* Tags */}
                    <View style={styles.tagsContainer}>
                        <View style={[styles.tag, styles.sportTag]}>
                            <Ionicons name="football" size={12} color="#4CAF50" />
                            <Text style={[styles.tagText, styles.sportTagText]}>{post.sport}</Text>
                        </View>
                        <View style={[styles.tag, styles.topicTag]}>
                            <Ionicons name="people" size={12} color="#2196F3" />
                            <Text style={[styles.tagText, styles.topicTagText]}>{post.topic}</Text>
                        </View>
                        <View style={[styles.tag, styles.locationTag]}>
                            <Ionicons name="location" size={12} color="#FF9800" />
                            <Text style={[styles.tagText, styles.locationTagText]}>{post.location}</Text>
                        </View>
                    </View>

                    {/* Post Image */}
                    <Image source={{ uri: post.image }} style={styles.postImage} />

                    {/* Post Description */}
                    <View style={styles.postDescription}>
                        <Text style={styles.postContent}>{post.content}</Text>

                        <Text style={styles.contactLabel}>Yêu Cầu:</Text>
                        <Text style={styles.requirements}>
                            • Nam từ 18-35 tuổi{'\n'}
                            • Có kinh nghiệm chơi bóng{'\n'}
                            • Tinh thần fair play
                        </Text>

                        <Text style={styles.contactLabel}>
                            Liên hệ: 0123456789 (Anh An)
                        </Text>
                    </View>

                    {/* Action Buttons */}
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

                        <TouchableOpacity
                            style={styles.actionButton}
                            activeOpacity={0.7}
                        >
                            <View style={styles.actionIconContainer}>
                                <Ionicons name="chatbubble-outline" size={18} color="#666" />
                            </View>
                            <Text style={styles.actionText}>{commentsData.length}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.actionButton}
                            activeOpacity={0.7}
                        >
                            <View style={styles.actionIconContainer}>
                                <Ionicons name="paper-plane-outline" size={18} color="#666" />
                            </View>
                            <Text style={styles.actionText}>Nhắn tin</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.actionButton}
                            activeOpacity={0.7}
                        >
                            <View style={styles.actionIconContainer}>
                                <Ionicons name="share-outline" size={18} color="#666" />
                            </View>
                            <Text style={styles.actionText}>Chia sẻ</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Comments Section */}
                    <View style={styles.commentsSection}>
                        <View style={styles.commentsSectionHeader}>
                            <Text style={styles.commentsTitle}>Bình luận</Text>
                            <View style={styles.commentsCount}>
                                <Text style={styles.commentsCountText}>{commentsData.length}</Text>
                            </View>
                        </View>

                        {commentsData.map((comment) => (
                            <View key={comment.id} style={styles.commentItem}>
                                <Image source={{ uri: comment.avatar }} style={styles.commentAvatar} />

                                <View style={styles.commentContent}>
                                    <View style={styles.commentBubble}>
                                        <View style={styles.commentHeader}>
                                            <Text style={styles.commentAuthor}>{comment.author}</Text>
                                        </View>
                                        <Text style={styles.commentText}>{comment.content}</Text>
                                    </View>

                                    {/* Comment Actions */}
                                    <View style={styles.commentActions}>
                                        <Text style={styles.commentTime}>{comment.timeAgo}</Text>

                                        <TouchableOpacity
                                            style={[
                                                styles.commentActionButton,
                                                comment.isLiked && styles.likedCommentButton
                                            ]}
                                            onPress={() => handleCommentLike(comment.id)}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons
                                                name={comment.isLiked ? "heart" : "heart-outline"}
                                                size={16}
                                                color={comment.isLiked ? "#FF6B6B" : "#888"}
                                            />
                                            <Text style={[
                                                styles.commentActionText,
                                                comment.isLiked && styles.likedCommentText
                                            ]}>
                                                {comment.likes > 0 ? comment.likes : 'Thích'}
                                            </Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={styles.commentActionButton}
                                            onPress={() => handleReply(comment.id, comment.author)}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons name="chatbubble-outline" size={16} color="#888" />
                                            <Text style={styles.commentActionText}>Trả lời</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        ))}
                    </View>
                </ScrollView>

                {/* Comment Input */}
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
                    // style={{ flex: 0 }}
                >
                    <SafeAreaView style={styles.commentInputContainer}>
                        <View style={styles.commentInputInner}>
                            <Image
                                source={{ uri: 'https://i.pravatar.cc/150?img=1' }}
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
                                />
                                <TouchableOpacity
                                    style={[
                                        styles.sendButton,
                                        commentText.trim() ? styles.sendButtonActive : styles.sendButtonInactive
                                    ]}
                                    onPress={handleSendComment}
                                    disabled={!commentText.trim()}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons
                                        name="send"
                                        size={20}
                                        color={commentText.trim() ? "#4CAF50" : "#ccc"}
                                    />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </SafeAreaView>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#E0E0E0',
        backgroundColor: '#4CAF50',
        paddingTop: 20,
    
    },
    backButton: {
        padding: 4,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffffff',
    },
    placeholder: {
        width: 32,
    },
    content: {
        flex: 1,
        paddingHorizontal: 16,
    },
    userInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 16,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        marginRight: 12,
    },
    userDetails: {
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
    },
    timeAgo: {
        fontSize: 12,
        color: '#666',
        marginTop: 2,
    },
    postTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#333',
        marginBottom: 12,
        lineHeight: 24,
    },
    tagsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 16,
    },
    tag: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        marginRight: 8,
        marginBottom: 4,
    },
    sportTag: {
        backgroundColor: '#E8F5E8',
    },
    topicTag: {
        backgroundColor: '#E3F2FD',
    },
    locationTag: {
        backgroundColor: '#FFF3E0',
    },
    tagText: {
        fontSize: 12,
        fontWeight: '500',
        marginLeft: 4,
    },
    sportTagText: {
        color: '#4CAF50',
    },
    topicTagText: {
        color: '#2196F3',
    },
    locationTagText: {
        color: '#FF9800',
    },
    postImage: {
        width: '100%',
        height: 200,
        borderRadius: 8,
        marginBottom: 16,
    },
    postDescription: {
        marginBottom: 16,
    },
    postContent: {
        fontSize: 14,
        color: '#333',
        lineHeight: 20,
        marginBottom: 12,
    },
    contactLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#333',
        // marginBottom: 2,
    },
    requirements: {
        fontSize: 14,
        color: '#666',
        lineHeight: 20,
        marginBottom: 12,
    },
    actionButtons: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 5,
        backgroundColor: '#FAFAFA',
        borderRadius: 12,
        marginVertical: 10,
        shadowColor: '#000',
        shadowOffset: {
            width: 3,
            height: 6,
        },
        shadowOpacity: 0.1,
        shadowRadius: 5,
        elevation: 2,
    },

    actionButton: {
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 20,
        backgroundColor: 'transparent',
        minWidth: 70,
        transform: [{ scale: 1 }],
    },

    likedButton: {
        backgroundColor: 'rgba(255, 107, 107, 0.1)',
    },

    actionIconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#F0F0F0',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 6,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 1,
        },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 1,
    },

    likedIconContainer: {
        backgroundColor: '#FF6B6B',
        shadowColor: '#FF6B6B',
        shadowOpacity: 0.3,
    },

    actionText: {
        fontSize: 12,
        color: '#666',
        fontWeight: '500',
        textAlign: 'center',
        marginTop: 2,
    },

    likedText: {
        color: '#FF6B6B',
        fontWeight: '600',
    },

    commentsSection: {
        marginBottom: 120,
        paddingTop: 8,
    },

    commentsSectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0',
    },

    commentsTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#333',
    },

    commentsCount: {
        backgroundColor: '#E3F2FD',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },

    commentsCountText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#2196F3',
    },

    commentItem: {
        flexDirection: 'row',
        marginBottom: 12,
        paddingHorizontal: 4,
    },

    commentAvatar: {
        width: 38,
        height: 38,
        borderRadius: 19,
        marginRight: 12,
        borderWidth: 2,
        borderColor: '#F0F0F0',
    },

    commentContent: {
        flex: 1,
    },

    commentBubble: {
        backgroundColor: '#F8F9FA',
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginBottom: 8,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 1,
        },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    },

    commentHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 6,
    },

    commentAuthor: {
        fontSize: 14,
        fontWeight: '700',
        color: '#333',
    },

    commentTime: {
        fontSize: 11,
        color: '#888',
        fontWeight: '500',
    },

    commentText: {
        fontSize: 14,
        color: '#444',
        lineHeight: 20,

    },

    commentActions: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 8,
    },

    commentActionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        marginLeft: 16,
        paddingVertical: 6,
        paddingHorizontal: 8,
        borderRadius: 12,
        backgroundColor: 'transparent',
    },

    likedCommentButton: {
        backgroundColor: 'rgba(255, 107, 107, 0.08)',
    },

    commentActionText: {
        fontSize: 12,
        color: '#888',
        marginLeft: 6,
        fontWeight: '600',
    },

    likedCommentText: {
        color: '#FF6B6B',
    },

    commentInputContainer: {
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#F0F0F0',
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: -2,
        },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 5,
    },

    commentInputInner: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },

    commentInputAvatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        marginRight: 12,
        borderWidth: 2,
        borderColor: '#F0F0F0',
    },

    commentInputWrapper: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8F9FA',
        borderRadius: 24,
        paddingHorizontal: 16,
        paddingVertical: 12,
        minHeight: 48,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 1,
        },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 1,
    },

    commentInput: {
        flex: 1,
        fontSize: 15,
        color: '#333',
        maxHeight: 100,
        minHeight: 20,
        paddingVertical: 8,
        paddingHorizontal: 0,
        lineHeight: 20,
        textAlignVertical: 'center',
    },

    sendButton: {
        width: 40,
        height: 40,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 8,
    },

    sendButtonActive: {
        backgroundColor: 'rgba(76, 175, 80, 0.1)',
        transform: [{ scale: 1 }],
    },

    sendButtonInactive: {
        backgroundColor: 'transparent',
        transform: [{ scale: 0.9 }],
    },
});


export default PostDetailScreen;
