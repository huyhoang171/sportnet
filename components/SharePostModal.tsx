import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Modal,
    SafeAreaView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { getFollowers, getFollowing, sharePostViaChat } from '../services/api.service';
import { cacheService } from '../services/cache.service';

interface User {
    Id: number;
    Fullname: string;
    User_name: string;
    Avatar?: string;
    isFollowing?: boolean;
    isFollower?: boolean;
}

interface SharePostModalProps {
    visible: boolean;
    onClose: () => void;
    post: {
        id: string;
        title: string;
        author: string;
        avatar: string;
        image?: string;
        images?: { Id: number; Url: string; Order: number }[];
        videoUrl?: string; // ✅ Thêm videoUrl để phân biệt video
        postType?: 'post' | 'video'; // ✅ Thêm type
    };
    onShare?: () => void; // Callback when share is completed
}

const SharePostModal: React.FC<SharePostModalProps> = ({
    visible,
    onClose,
    post,
    onShare
}) => {
    const [users, setUsers] = useState<User[]>([]);
    const [selectedUsers, setSelectedUsers] = useState<Set<number>>(new Set());
    const [searchText, setSearchText] = useState('');
    const [loading, setLoading] = useState(false);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (visible) {
            loadCurrentUser();
            loadShareableUsers();
            // Pre-fill message with post info - phân biệt video vs post
            const contentType = post.postType === 'video' ? 'video' : 'bài viết';
            setMessage(`Xem ${contentType} này: "${post.title}" từ ${post.author}`);
        }
    }, [visible, post]);

    const loadCurrentUser = async () => {
        try {
            const userData = await cacheService.getUserData();
            setCurrentUser(userData);
        } catch (error) {
            console.error('Error loading current user:', error);
        }
    };

    const loadShareableUsers = async () => {
        try {
            setLoading(true);
            
            // Load both followers and following users
            try {
                const [followers, following] = await Promise.all([
                    getFollowers().catch(err => {
                        console.warn('Could not load followers:', err);
                        return [];
                    }),
                    getFollowing().catch(err => {
                        console.warn('Could not load following:', err);
                        return [];
                    })
                ]);

                // Combine and deduplicate users
                const userMap = new Map<number, User>();
                
                // Add followers
                followers.forEach(user => {
                    userMap.set(user.Id, {
                        Id: user.Id,
                        Fullname: user.Fullname || user.User_name,
                        User_name: user.User_name,
                        Avatar: user.Avatar,
                        isFollowing: false,
                        isFollower: true
                    });
                });

                // Add following users (may overlap with followers)
                following.forEach(user => {
                    const existing = userMap.get(user.Id);
                    userMap.set(user.Id, {
                        Id: user.Id,
                        Fullname: user.Fullname || user.User_name,
                        User_name: user.User_name,
                        Avatar: user.Avatar,
                        isFollowing: true,
                        isFollower: existing?.isFollower || false
                    });
                });

                const combinedUsers = Array.from(userMap.values());
                
                // If no users found, show fallback message
                if (combinedUsers.length === 0) {
                    console.log('No followers or following users found');
                    Alert.alert('Thông báo', 'Bạn chưa có người theo dõi hoặc chưa theo dõi ai. Hãy kết bạn để có thể chia sẻ bài viết!');
                }
                
                setUsers(combinedUsers);
            } catch (apiError) {
                console.error('API error, using fallback:', apiError);
                
                // Fallback: Use mock data if APIs are not available
                const mockUsers: User[] = [
                    {
                        Id: 1,
                        Fullname: "Demo User 1",
                        User_name: "demo_user_1",
                        Avatar: "https://i.pravatar.cc/150?img=1",
                        isFollowing: true,
                        isFollower: false
                    },
                    {
                        Id: 2,
                        Fullname: "Demo User 2",
                        User_name: "demo_user_2",
                        Avatar: "https://i.pravatar.cc/150?img=2",
                        isFollowing: false,
                        isFollower: true
                    }
                ];
                
                setUsers(mockUsers);
                Alert.alert('Thông báo', 'Đang sử dụng dữ liệu demo. Vui lòng kiểm tra kết nối API.');
            }
        } catch (error) {
            console.error('Error loading shareable users:', error);
            Alert.alert('Lỗi', 'Không thể tải danh sách người dùng');
        } finally {
            setLoading(false);
        }
    };

    const filteredUsers = users.filter(user =>
        user.Fullname.toLowerCase().includes(searchText.toLowerCase()) ||
        user.User_name.toLowerCase().includes(searchText.toLowerCase())
    );

    const toggleUserSelection = (userId: number) => {
        const newSelected = new Set(selectedUsers);
        if (newSelected.has(userId)) {
            newSelected.delete(userId);
        } else {
            newSelected.add(userId);
        }
        setSelectedUsers(newSelected);
    };

    const handleShare = async () => {
        if (selectedUsers.size === 0) {
            Alert.alert('Thông báo', 'Vui lòng chọn ít nhất một người để chia sẻ');
            return;
        }

        if (!currentUser || !currentUser.id) {
            Alert.alert('Lỗi', 'Không tìm thấy thông tin người dùng');
            return;
        }

        try {
            setLoading(true);
            
            const userIds = Array.from(selectedUsers);
            const contentType = post.postType === 'video' ? 'video' : 'bài viết';
            const shareMessage = message || `đã chia sẻ ${contentType}: ${post.title}`;
            
            // ✅ Share post via chat to each selected user với postType
            const sharePromises = userIds.map(receiverId => 
                sharePostViaChat(
                    Number(currentUser.id), 
                    receiverId, 
                    Number(post.id), 
                    shareMessage,
                    post.postType || 'post' // ✅ Truyền postType
                )
            );
            
            await Promise.all(sharePromises);

            const successMessage = post.postType === 'video' 
                ? `Đã chia sẻ video qua tin nhắn đến ${selectedUsers.size} người`
                : `Đã chia sẻ bài viết qua tin nhắn đến ${selectedUsers.size} người`;

            Alert.alert('Thành công', successMessage, [
                {
                    text: 'OK',
                    onPress: () => {
                        setSelectedUsers(new Set());
                        setMessage('');
                        onClose();
                        if (onShare) {
                            onShare();
                        }
                    }
                }
            ]);
        } catch (error) {
            console.error('Error sharing post via chat:', error);
            const errorMessage = post.postType === 'video' 
                ? 'Không thể chia sẻ video qua tin nhắn'
                : 'Không thể chia sẻ bài viết qua tin nhắn';
            Alert.alert('Lỗi', errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const renderUserItem = ({ item }: { item: User }) => (
        <TouchableOpacity
            style={[
                styles.userItem,
                selectedUsers.has(item.Id) && styles.selectedUserItem
            ]}
            onPress={() => toggleUserSelection(item.Id)}
            activeOpacity={0.7}
        >
            <View style={styles.userInfo}>
                <Image
                    source={{ uri: item.Avatar || 'https://i.pravatar.cc/150?img=1' }}
                    style={styles.userAvatar}
                />
                <View style={styles.userDetails}>
                    <Text style={styles.userName}>{item.Fullname}</Text>
                    <View style={styles.userStatus}>
                        <Text style={styles.userUsername}>@{item.User_name}</Text>
                        <View style={styles.followStatus}>
                            {item.isFollowing && (
                                <View style={styles.statusBadge}>
                                    <Text style={styles.statusText}>Đang theo dõi</Text>
                                </View>
                            )}
                            {item.isFollower && (
                                <View style={[styles.statusBadge, styles.followerBadge]}>
                                    <Text style={[styles.statusText, styles.followerText]}>Theo dõi bạn</Text>
                                </View>
                            )}
                        </View>
                    </View>
                </View>
            </View>
            <View style={styles.selectionIndicator}>
                {selectedUsers.has(item.Id) ? (
                    <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                ) : (
                    <Ionicons name="ellipse-outline" size={24} color="#ccc" />
                )}
            </View>
        </TouchableOpacity>
    );

    return (
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="pageSheet"
        >
            <SafeAreaView style={styles.container}>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />
                
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                        <Ionicons name="close" size={24} color="#333" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Chia sẻ bài viết</Text>
                    <TouchableOpacity 
                        onPress={handleShare}
                        style={[
                            styles.shareButton,
                            selectedUsers.size === 0 && styles.shareButtonDisabled
                        ]}
                        disabled={selectedUsers.size === 0 || loading}
                    >
                        {loading ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <Text style={styles.shareButtonText}>Gửi</Text>
                        )}
                    </TouchableOpacity>
                </View>

                {/* Post Preview */}
                <View style={styles.postPreview}>
                    <Image
                        source={{ uri: post.avatar }}
                        style={styles.postAuthorAvatar}
                    />
                    <View style={styles.postInfo}>
                        <Text style={styles.postTitle} numberOfLines={2}>{post.title}</Text>
                        <Text style={styles.postAuthor}>bởi {post.author}</Text>
                    </View>
                    {(post.image || (post.images && post.images.length > 0)) && (
                        <Image
                            source={{ 
                                uri: post.image || post.images?.[0]?.Url 
                            }}
                            style={styles.postThumbnail}
                        />
                    )}
                </View>

                {/* Message Input */}
                <View style={styles.messageSection}>
                    <Text style={styles.sectionTitle}>Tin nhắn</Text>
                    <TextInput
                        style={styles.messageInput}
                        placeholder="Thêm tin nhắn..."
                        value={message}
                        onChangeText={setMessage}
                        multiline
                        maxLength={200}
                    />
                </View>

                {/* Search */}
                <View style={styles.searchSection}>
                    <Text style={styles.sectionTitle}>
                        Gửi đến ({selectedUsers.size} đã chọn)
                    </Text>
                    <View style={styles.searchContainer}>
                        <Ionicons name="search" size={20} color="#666" />
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Tìm kiếm người dùng..."
                            value={searchText}
                            onChangeText={setSearchText}
                        />
                    </View>
                </View>

                {/* Users List */}
                <FlatList
                    data={filteredUsers}
                    renderItem={renderUserItem}
                    keyExtractor={(item) => item.Id.toString()}
                    style={styles.usersList}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        loading ? (
                            <View style={styles.loadingContainer}>
                                <ActivityIndicator size="large" color="#4CAF50" />
                                <Text style={styles.loadingText}>Đang tải...</Text>
                            </View>
                        ) : (
                            <View style={styles.emptyContainer}>
                                <Ionicons name="people-outline" size={48} color="#ccc" />
                                <Text style={styles.emptyText}>Không tìm thấy người dùng</Text>
                            </View>
                        )
                    }
                />
            </SafeAreaView>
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
    },
    closeButton: {
        padding: 4,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#333',
    },
    shareButton: {
        backgroundColor: '#4CAF50',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        minWidth: 60,
        alignItems: 'center',
    },
    shareButtonDisabled: {
        backgroundColor: '#ccc',
    },
    shareButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    postPreview: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#f8f9fa',
        marginHorizontal: 16,
        marginTop: 8,
        borderRadius: 12,
    },
    postAuthorAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        marginRight: 12,
    },
    postInfo: {
        flex: 1,
    },
    postTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#333',
        marginBottom: 4,
    },
    postAuthor: {
        fontSize: 12,
        color: '#666',
    },
    postThumbnail: {
        width: 50,
        height: 50,
        borderRadius: 8,
        marginLeft: 8,
    },
    messageSection: {
        padding: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
        marginBottom: 8,
    },
    messageInput: {
        borderWidth: 1,
        borderColor: '#E0E0E0',
        borderRadius: 12,
        padding: 12,
        fontSize: 14,
        maxHeight: 80,
        textAlignVertical: 'top',
    },
    searchSection: {
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f8f9fa',
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    searchInput: {
        flex: 1,
        marginLeft: 8,
        fontSize: 14,
        color: '#333',
    },
    usersList: {
        flex: 1,
        paddingHorizontal: 16,
    },
    userItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 8,
        borderRadius: 12,
        marginBottom: 8,
    },
    selectedUserItem: {
        backgroundColor: '#E8F5E8',
    },
    userInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    userAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        marginRight: 12,
    },
    userDetails: {
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
        marginBottom: 4,
    },
    userStatus: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    userUsername: {
        fontSize: 14,
        color: '#666',
    },
    followStatus: {
        flexDirection: 'row',
        gap: 4,
    },
    statusBadge: {
        backgroundColor: '#4CAF50',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 8,
    },
    followerBadge: {
        backgroundColor: '#2196F3',
    },
    statusText: {
        fontSize: 10,
        color: '#fff',
        fontWeight: '500',
    },
    followerText: {
        color: '#fff',
    },
    selectionIndicator: {
        marginLeft: 8,
    },
    loadingContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    loadingText: {
        marginTop: 8,
        fontSize: 14,
        color: '#666',
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    emptyText: {
        marginTop: 8,
        fontSize: 16,
        color: '#666',
    },
});

export default SharePostModal;
