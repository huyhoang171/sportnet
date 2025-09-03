import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    FlatList,
    Image,
    ImageSourcePropType,
    KeyboardAvoidingView,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export type Comment = {
    id: string;
    user: { name: string; avatar?: string | ImageSourcePropType };
    text: string;
    time?: string;
    likes?: number;
    repliesCount?: number;
    liked?: boolean;
    replies?: Comment[];
};

type CommentUIProps = {
    visible: boolean;
    comments: Comment[];
    onClose: () => void;
    // updated: optional replyToId passed when submitting a reply
    onSubmit: (text: string, replyToId?: string) => void;
    onLike?: (id: string) => void;
    onReply?: (id: string) => void;
    placeholder?: string;
};

export default function CommentUI({
    visible,
    comments,
    onClose,
    onSubmit,
    onLike,
    onReply,
    placeholder = 'Viết bình luận...',
}: CommentUIProps) {
    const [text, setText] = useState('');
    const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
    // reply target id and name for UI
    const [replyTarget, setReplyTarget] = useState<{ id: string; name?: string } | null>(null);
    const inputRef = useRef<TextInput | null>(null);

    useEffect(() => {
        if (!visible) {
            setText('');
            setReplyTarget(null);
            setExpandedReplies({});
        }
    }, [visible]);

    const submitDisabled = useMemo(() => text.trim().length === 0, [text]);

    const handlePressReply = (id: string, name?: string) => {
        // expand replies for this comment and set reply target, then focus input
        setExpandedReplies(prev => ({ ...prev, [id]: true }));
        setReplyTarget({ id, name });
        setTimeout(() => {
            inputRef.current?.focus();
        }, 50);
        if (onReply) onReply(id);
    };

    const cancelReply = () => {
        setReplyTarget(null);
        // keep replies expanded
    };

    const renderReplyItem = (reply: Comment) => (
        <View key={reply.id} style={styles.replyRow}>
            <Image
                source={
                    reply.user.avatar
                        ? typeof reply.user.avatar === 'string'
                            ? { uri: reply.user.avatar }
                            : (reply.user.avatar as ImageSourcePropType)
                        : { uri: 'https://via.placeholder.com/36' }
                }
                style={styles.replyAvatar}
            />
            <View style={styles.replyBody}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.nameText}>{reply.user.name}</Text>
                    <Text style={styles.timeText}> • {reply.time ?? '1h'}</Text>
                </View>
                <Text style={styles.commentText}>{reply.text}</Text>
                <View style={{ flexDirection: 'row', marginTop: 6 }}>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => onLike && onLike(reply.id)}>
                        <Ionicons
                            name={reply.liked ? 'heart' : 'heart-outline'}
                            size={18}
                            color={reply.liked ? '#FF3040' : 'black'}
                        />
                        <Text style={styles.actionText}>{reply.likes ?? 0}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );

    const renderItem = ({ item }: { item: Comment }) => {
        const avatarSource: ImageSourcePropType =
            item.user.avatar
                ? typeof item.user.avatar === 'string'
                    ? { uri: item.user.avatar }
                    : (item.user.avatar as ImageSourcePropType)
                : { uri: 'https://via.placeholder.com/40' };

        const cid = (c: any) => Number(c.Id ?? c.id ?? c.Comment_id ?? c.Comment?.Id ?? 0);

        return (
            <View style={styles.commentRow}>
                <Image
                    source={avatarSource}
                    style={styles.avatar}
                />
                <View style={styles.commentBody}>
                    <View style={styles.nameRow}>
                        <Text style={styles.nameText}>{item.user.name}</Text>
                        <Text style={styles.timeText}>{item.time ?? '1h'}</Text>
                    </View>
                    <Text style={styles.commentText}>{item.text}</Text>
                    <View style={styles.commentActions}>
                        <TouchableOpacity
                            style={styles.actionBtn}
                            onPress={() => onLike && onLike(item.id)}
                        >
                            <Ionicons
                                name={item.liked ? 'heart' : 'heart-outline'}
                                size={18}
                                color={item.liked ? '#FF3040' : 'black'}
                            />
                            <Text style={styles.actionText}>{item.likes ?? 0}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.actionBtn}
                            onPress={() => handlePressReply(item.id, item.user.name)}
                        >
                            <Ionicons name="chatbubble-ellipses-outline" size={16} color="black" />
                            <Text style={styles.actionText}>{item.repliesCount ?? 0} Trả lời</Text>
                        </TouchableOpacity>
                    </View>

                    {expandedReplies[item.id] && item.replies && item.replies.length > 0 ? (
                        <View style={styles.repliesContainer}>
                            {item.replies.map(r => renderReplyItem(r))}
                        </View>
                    ) : null}
                </View>
            </View>
        );
    };

    return (
        <Modal animationType="slide" visible={visible} transparent onRequestClose={onClose}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.modalContainer}
            >
                <View style={styles.sheet}>
                    <View style={styles.header}>
                        <Text style={styles.headerTitle}>Bình luận</Text>
                        <TouchableOpacity onPress={() => { onClose(); }} style={styles.closeBtn}>
                            <Ionicons name="close" size={24} color="black" />
                        </TouchableOpacity>
                    </View>

                    <FlatList
                        data={comments}
                        keyExtractor={(i) => i.id}
                        renderItem={renderItem}
                        contentContainerStyle={styles.listContent}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        ListEmptyComponent={
                            <View style={styles.empty}>
                                <Text style={styles.emptyText}>Chưa có bình luận nào</Text>
                            </View>
                        }
                    />

                    {/* Reply indicator when replying to a specific comment */}
                    {replyTarget ? (
                        <View style={styles.replyingBar}>
                            <Text style={styles.replyingText}>Trả lời {replyTarget.name ? `@${replyTarget.name}` : ''}</Text>
                            <TouchableOpacity onPress={cancelReply} style={styles.replyingCancel}>
                                <Ionicons name="close-circle" size={20} color="rgba(0,0,0,0.6)" />
                            </TouchableOpacity>
                        </View>
                    ) : null}

                    <View style={styles.inputRow}>
                        <Image
                            source={{ uri: 'https://via.placeholder.com/40' }}
                            style={styles.inputAvatar}
                        />
                        <TextInput
                            ref={ref => { inputRef.current = ref; }}
                            style={styles.input}
                            placeholder={replyTarget ? `Trả lời ${replyTarget.name ?? ''}` : placeholder}
                            placeholderTextColor="rgba(0,0,0,0.5)"
                            value={text}
                            onChangeText={setText}
                            multiline
                        />
                        <TouchableOpacity
                            style={[styles.sendBtn, submitDisabled && styles.sendBtnDisabled]}
                            onPress={() => {
                                if (!submitDisabled) {
                                    onSubmit(text.trim(), replyTarget?.id);
                                    setText('');
                                    setReplyTarget(null);
                                }
                            }}
                        >
                            <Ionicons name="send" size={20} color="black" />
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'transparent',
    },
    sheet: {
        maxHeight: '80%',
        backgroundColor: '#ffffff',
        borderTopLeftRadius: 12,
        borderTopRightRadius: 12,
        paddingBottom: Platform.OS === 'ios' ? 20 : 10,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomColor: 'rgba(255,255,255,0.03)',
        borderBottomWidth: 1,
    },
    headerTitle: {
        color: 'black',
        fontSize: 16,
        fontWeight: '600',
    },
    closeBtn: {
        position: 'absolute',
        right: 12,
        top: 10,
        padding: 6,
    },
    listContent: {
        paddingHorizontal: 12,
        paddingTop: 8,
        paddingBottom: 12,
    },
    commentRow: {
        flexDirection: 'row',
        marginBottom: 12,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        marginRight: 10,
    },
    commentBody: {
        flex: 1,
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 4,
    },
    nameText: {
        color: 'black',
        fontWeight: '600',
        marginRight: 8,
    },
    timeText: {
        color: 'rgba(0,0,0,0.45)',
        fontSize: 12,
    },
    commentText: {
        color: 'black',
        lineHeight: 18,
    },
    commentActions: {
        flexDirection: 'row',
        marginTop: 8,
    },
    actionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        marginRight: 16,
    },
    actionText: {
        color: 'rgba(0,0,0,0.75)',
        marginLeft: 6,
        fontSize: 13,
    },
    empty: {
        paddingVertical: 40,
        alignItems: 'center',
    },
    emptyText: {
        color: 'rgba(0,0,0,0.6)',
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        paddingHorizontal: 12,
        paddingTop: 8,
    },
    inputAvatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        marginRight: 8,
    },
    input: {
        flex: 1,
        minHeight: 36,
        maxHeight: 120,
        paddingVertical: 8,
        paddingHorizontal: 12,
        backgroundColor: 'rgba(0,0,0,0.03)',
        borderRadius: 20,
        color: 'black',
    },
    sendBtn: {
        marginLeft: 8,
        backgroundColor: '#1E90FF',
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sendBtnDisabled: {
        backgroundColor: 'rgba(30,144,255,0.4)',
    },
    replyRow: {
        flexDirection: 'row',
        marginTop: 8,
        marginLeft: 44,
    },
    replyAvatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        marginRight: 8,
    },
    replyBody: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.02)',
        padding: 8,
        borderRadius: 8,
    },
    repliesContainer: {
        marginTop: 8,
    },
    replyingBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderTopColor: 'rgba(0,0,0,0.06)',
        borderTopWidth: 1,
    },
    replyingText: {
        color: 'rgba(0,0,0,0.85)',
        flex: 1,
    },
    replyingCancel: {
        paddingLeft: 8,
    },
});