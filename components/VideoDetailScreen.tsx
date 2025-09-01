import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as VideoThumbnails from 'expo-video-thumbnails';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import CommentUI from '../app/(tabs)/video/CommentUI';
import * as apivideo from '../services/apivideo';
import cacheService from '../services/cache.service';

// match the API base used in apivideo.ts for resolving relative avatar paths
const API_BASE_URL = 'http://192.168.1.21:3000';

type Props = {
  visible: boolean;
  onClose: () => void;
  post: any;
  showUserInfo?: boolean;
};

export default function VideoDetailScreen({ visible, onClose, post, showUserInfo = true }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const webRef = useRef<any>(null);
  const [isLiked, setIsLiked] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [myUserId, setMyUserId] = useState<number | undefined>(undefined);
  const [likeCount, setLikeCount] = useState<number>(() => parseCount(post?.likes));
  const [commentCount, setCommentCount] = useState<number>(() => parseCount(post?.comments));
  const [commentsVisible, setCommentsVisible] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);

  const videoHTML = useMemo(() => {
    const src = post?.videoUrl || '';
    // ensure the HTML layout forces the video to fill the WebView viewport
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1" /><style>html,body{height:100%;margin:0;padding:0;background:#000;}#player{width:100vw;height:100vh;object-fit:cover;background:#000;border:0;margin:0;padding:0;}</style></head><body><video id="player" src="${src}" controls playsinline webkit-playsinline></video></body></html>`;
  }, [post?.videoUrl]);

  // helper to escape user-provided strings for RegExp
  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  useEffect(() => {
    // initialize like/follow state when modal opens or post changes
    let mounted = true;
    (async () => {
      try {
        const user = await cacheService.getUserData();
  setMyUserId(user?.id != null ? Number(user.id) : undefined);
        const uid = user?.id != null ? Number(user.id) : undefined;
        if (!uid) {
          if (mounted) {
            setIsLiked(false);
            setIsFollowing(false);
          }
          return;
        }
        if (post?.id) {
          try {
            const liked = await (apivideo as any).isPostLiked?.(post.id, uid) ?? false;
            if (mounted) setIsLiked(!!liked);
          } catch (e) {
            // ignore
          }
        }
        try {
          const uploaderIdRaw = (post?.user as any)?.id;
          const uploaderId = uploaderIdRaw != null ? Number(uploaderIdRaw) : undefined;
          if (uploaderId) {
            const following = await (apivideo as any).isFollowing?.(uid, uploaderId) ?? false;
            if (mounted) setIsFollowing(!!following);
          }
        } catch (e) {
          // ignore
        }
      } catch (e) {
        // ignore
      }
    })();
    return () => { mounted = false; };
  }, [post, visible]);

  // helper to parse counts like '12.3K' into integer
  function parseCount(v: any): number {
  if (typeof v === 'number') return v;
  // handle arrays (e.g. post.comments may be an array) or objects with length
  if (Array.isArray(v)) return v.length;
  if (v && typeof v === 'object' && typeof (v.length) === 'number') return Number(v.length);
    if (!v) return 0;
    const s = String(v).trim().toLowerCase();
    const m = s.match(/^([\d.,]+)\s*([km])?$/);
    if (m) {
      const num = parseFloat(m[1].replace(',', '.'));
      if (m[2] === 'k') return Math.round(num * 1000);
      if (m[2] === 'm') return Math.round(num * 1000000);
      return Math.round(num);
    }
    const digits = parseInt(s.replace(/[^0-9]/g, ''), 10);
    return isNaN(digits) ? 0 : digits;
  }

  const toggleLike = async () => {
    const postId = post?.id;
    if (!postId) return;
    const user = await cacheService.getUserData();
    const uid = user?.id != null ? Number(user.id) : undefined;

    // optimistic update
    const nextLiked = !isLiked;
    setIsLiked(nextLiked);
    setLikeCount(prev => Math.max(0, prev + (nextLiked ? 1 : -1)));

    if (!uid) return; // skip API call when not logged in

    try {
      if (nextLiked) await apivideo.likePost(postId, uid);
      else await apivideo.unlikePost(postId, uid);
      // notify post owner
      try {
        if (nextLiked) {
          const ownerId = (post?.user as any)?.id ?? undefined;
          if (ownerId && Number(ownerId) !== Number(uid)) {
            await apivideo.createNotification(Number(ownerId), 'đã thích bài viết của bạn', Number(uid));
          }
        }
      } catch (notifErr) { console.warn('like notification failed', notifErr); }
    } catch (e) {
      console.warn('like API failed', e);
      // revert on error
      setIsLiked(!nextLiked);
      setLikeCount(prev => Math.max(0, prev + (nextLiked ? -1 : 1)));
    }
  };

  const toggleFollow = async () => {
    const user = await cacheService.getUserData();
    const uid = user?.id != null ? Number(user.id) : undefined;
    const followingIdRaw = (post?.user as any)?.id;
    const followingId = followingIdRaw != null ? Number(followingIdRaw) : undefined;
    if (!followingId) return;

    // optimistic
    const nowFollowing = !isFollowing;
    setIsFollowing(nowFollowing);
    if (!uid) return;
    try {
      if (nowFollowing) await apivideo.followUser(uid, followingId);
      else await apivideo.unfollowUser(uid, followingId);
      // notify target user when following
      try {
        if (nowFollowing) {
          if (Number(followingId) !== Number(uid)) {
            await apivideo.createNotification(Number(followingId), 'đã theo dõi bạn', Number(uid));
          }
        }
      } catch (notifErr) { console.warn('follow notification failed', notifErr); }
    } catch (e) {
      console.warn('follow API failed', e);
      setIsFollowing(prev => !prev);
    }
  };

  const openComments = async () => {
    try {
      setCommentsLoading(true);
      const id = post?.id;
      if (!id) return;
      const resp = await apivideo.getComments(id);
      const list = Array.isArray(resp) ? resp : (resp ? [resp] : []);

      // helper to format time like useVideoLogic
      const formatTime = (iso?: string) => {
        if (!iso) return undefined;
        try {
          const d = new Date(iso);
          const diff = Date.now() - d.getTime();
          const sec = Math.floor(diff / 1000);
          if (sec < 60) return `${sec}s`;
          const min = Math.floor(sec / 60);
          if (min < 60) return `${min}m`;
          const hr = Math.floor(min / 60);
          if (hr < 24) return `${hr}h`;
          const days = Math.floor(hr / 24);
          return `${days}d`;
        } catch (e) {
          return String(iso);
        }
      };

      // fetch liked comment ids for current user so we can mark liked=true
      let likedIds: number[] = [];
      try {
        const user = await cacheService.getUserData();
        if (user?.id) {
          likedIds = await (apivideo as any).getLikedComments?.(id, user.id as number) ?? [];
        }
      } catch (e) {
        likedIds = [];
      }

      const idMap: Record<string, any> = {};
      const roots: any[] = [];

      // normalize and index
      list.forEach((c: any) => {
        const cid = String(c.Id ?? c.id ?? c.Id_comment ?? c.id_comment ?? Date.now());
        const avatarRaw = c.account?.Avatar ?? c.Avatar ?? c.avatar ?? null;
        const avatar = avatarRaw
          ? (typeof avatarRaw === 'string'
              ? (avatarRaw.startsWith('http') ? avatarRaw : API_BASE_URL + avatarRaw)
              : undefined)
          : undefined;
        const normalized = {
          _raw: c,
          id: cid,
          parentId: c.Parent_id ?? c.parent_id ?? c.ParentId ?? c.parentId ?? null,
          user: {
            name: c.account?.Fullname ?? c.Fullname ?? c.account?.User_name ?? c.User_name ?? 'Người dùng',
            avatar: avatar,
          },
          text: c.Content ?? c.content ?? c.comment ?? c.message ?? c.body ?? '',
          time: formatTime(c.CreateAt ?? c.createAt ?? c.createdAt ?? undefined),
          likes: Number(c.Like_count ?? c.like_count ?? c.Likes ?? c.likes ?? 0),
          replies: [],
          liked: likedIds.includes(Number(c.Id ?? c.id ?? 0)),
        };
        idMap[cid] = normalized;
      });

      // attach children
      Object.values(idMap).forEach((node: any) => {
        const pid = node.parentId != null ? String(node.parentId) : null;
        if (pid && idMap[pid]) {
          idMap[pid].replies.push(node);
        } else {
          roots.push(node);
        }
      });

      const normalized = roots.map((r: any) => ({
        id: r.id,
        user: r.user,
        text: r.text,
        time: r.time,
        likes: r.likes,
        repliesCount: r.replies.length,
        liked: r.liked,
        replies: r.replies.map((rr: any) => ({
          id: rr.id,
          user: rr.user,
          text: rr.text,
          time: rr.time,
          likes: rr.likes,
          repliesCount: rr.replies.length,
          liked: rr.liked,
          replies: rr.replies || [],
        })),
      }));

      setComments(normalized);
      setCommentsVisible(true);

      // compute total count
      const countNodes = (nodes: any[]): number => {
        let total = 0;
        for (const n of nodes) {
          total += 1;
          if (Array.isArray(n.replies) && n.replies.length) total += countNodes(n.replies);
        }
        return total;
      };
      const totalCount = countNodes(normalized);
      setCommentCount(totalCount);
    } catch (e) {
      console.warn('getComments failed', e);
      setComments([]);
    } finally {
      setCommentsLoading(false);
    }
  };

  // share / more modal state to mirror index UI
  const [shareVisible, setShareVisible] = useState(false);
  const [moreVisible, setMoreVisible] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [videoThumbUri, setVideoThumbUri] = useState<string | undefined>(undefined);
  const [thumbError, setThumbError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const openShareModal = async () => {
  setShareVisible(true);
  setVideoThumbUri(undefined);
    setThumbError(false);
    try {
      const videoUri = post?.videoUrl;
      if (videoUri) {
        try {
          const { uri, width, height } = await VideoThumbnails.getThumbnailAsync(videoUri, { time: 1000 });
          // use extracted frame as thumbnail; cropping requires expo-image-manipulator and is optional
          setVideoThumbUri(uri);
          return;
        } catch (err) {
          console.warn('video thumbnail extraction failed', err);
        }
      }
      const thumb = post?.thumbnail ?? post?.user?.avatar ?? null;
      if (thumb) setVideoThumbUri(thumb);
    } catch (e) {
      console.warn('openShareModal thumbnail failed', e);
      setThumbError(true);
    }
  };

  const submitComment = async (text: string, parentId?: string) => {
    try {
      const user = await cacheService.getUserData();
      const uid = user?.id != null ? Number(user.id) : undefined;
      if (!uid || !post?.id) return;
      await apivideo.createComment(post.id, uid, text, parentId ? Number(parentId) : undefined);
  // refresh comments (openComments will compute and set the total count)
  await openComments();
  // send notifications: notify post owner and parent comment author if reply
  try {
    if (post?.id) {
      const actorId = uid;
      const ownerId = (post?.user as any)?.id ?? undefined;
      if (actorId && ownerId && Number(ownerId) !== Number(actorId)) {
        await apivideo.createNotification(Number(ownerId), 'đã bình luận về bài viết của bạn', Number(actorId));
      }
      if (parentId) {
        // try to derive parent author from comments list
        const parent = comments.flatMap(c => [c, ...(c.replies || [])]).find((c: any) => String(c.id) === String(parentId));
        const parentAuthor = parent?.user?.id ?? parent?._raw?.Id ?? parent?._raw?.Id_account ?? undefined;
        if (parentAuthor && actorId && Number(parentAuthor) !== Number(actorId)) {
          await apivideo.createNotification(Number(parentAuthor), 'đã trả lời bình luận của bạn', Number(actorId));
        }
      }
    }
  } catch (notifErr) {
    console.warn('createComment notification failed', notifErr);
  }
    } catch (e) {
      console.warn('createComment failed', e);
    }
  };

  // render description text but style inline hashtags (e.g. "#Demo") with hashtag color
  const renderDescription = (text?: string | null) => {
    const t = text ?? '';
    if (!t) return null;
    // keep whitespace when splitting so we preserve original spacing
    const parts = t.split(/(\s+)/);
    return (
      <Text style={styles.description}>
        {parts.map((part, i) => (
          part.startsWith('#') ? (
            <Text key={i} style={styles.hashtagInline}>{part}</Text>
          ) : (
            // plain string pieces can be rendered directly
            <Text key={i}>{part}</Text>
          )
        ))}
      </Text>
    );
  };

  // compute description: prefer Title (or title) as primary description; content is treated as hashtag source
  const computedDescription = (() => {
  const rawTitle = post?.Title ?? post?.title ?? post?.description ?? '';
  const contentRaw = post?.Content ?? post?.content ?? post?.hashtag ?? '';
  if (!rawTitle) return '';
  if (!contentRaw) return rawTitle;
  // remove any occurrence of the content field from the title/description, along with common separators
  const cleaned = String(rawTitle).replace(new RegExp(`\s*[-–—]\s*${escapeRegExp(String(contentRaw))}\s*$`), '').replace(new RegExp(`${escapeRegExp(String(contentRaw))}\s*$`), '');
  return cleaned;
  })();

  // content field in DB is used to store hashtags; expose as contentField for rendering as hashtags
  const contentField = post?.Content ?? post?.content ?? post?.hashtag ?? '';

  // normalize avatar source: if avatar is a relative path, prefix API_BASE_URL
  const avatarSource = (() => {
    try {
      const av = post?.user?.avatar;
      if (!av) return undefined;
      // local asset require() returns a number
      if (typeof av === 'number') return av;
      // already an ImageSource object
      if (typeof av === 'object' && av !== null) {
        if ((av as any).uri) return av as any;
        // fallback to stringify
        const sObj = String(av);
        if (sObj.startsWith('http')) return { uri: sObj };
        return { uri: API_BASE_URL + (sObj.startsWith('/') ? sObj : '/' + sObj) };
      }
      const s = String(av);
      if (s.startsWith('http')) return { uri: s };
      // handle leading slash
      return { uri: API_BASE_URL + (s.startsWith('/') ? s : '/' + s) };
    } catch (e) {
      return undefined;
    }
  })();

  // Debug logging: print raw avatar value from post and the resolved avatarSource
  React.useEffect(() => {
    try {
      // Use console.log so it appears in Metro/device logs / terminal
      console.log('[VideoDetailScreen] avatar raw:', post?.user?.avatar, 'resolved avatarSource:', avatarSource);
    } catch (e) {
      // ignore logging errors
    }
  }, [post?.user?.avatar, avatarSource]);

  const likeComment = async (commentId: string) => {
    try {
      const user = await cacheService.getUserData();
      const uid = user?.id;
      if (!uid) return;
      const cidNum = Number(commentId);
      if (isNaN(cidNum)) return;

      // snapshot
      const prev = comments;

      // find original liked state
      const findLiked = (arr: any[]): boolean => {
        let found = false;
        const dfs = (nodes: any[]) => {
          for (const n of nodes) {
            if (String(n.id) === String(commentId)) { found = !!n.liked; return true; }
            if (n.replies && n.replies.length) {
              if (dfs(n.replies)) return true;
            }
          }
          return false;
        };
        dfs(arr);
        return found;
      };

      const orig = findLiked(prev);
      const nowLiked = !orig;

      const toggleNode = (node: any) => {
        if (!node) return node;
        if (String(node.id) === String(commentId)) {
          const likesNum = Number(node.likes || 0);
          return { ...node, liked: nowLiked, likes: nowLiked ? likesNum + 1 : Math.max(0, likesNum - 1) };
        }
        if (node.replies && node.replies.length) return { ...node, replies: node.replies.map(toggleNode) };
        return node;
      };

      setComments(prev => prev.map(toggleNode));

      if (nowLiked) await apivideo.likeComment(cidNum, uid);
      else await apivideo.unlikeComment(cidNum, uid);
      // notify comment author
      try {
        if (nowLiked) {
          // find author
          const found = comments.flatMap(c => [c, ...(c.replies || [])]).find((c: any) => String(c.id) === String(commentId));
          const authorId = found?.user?.id ?? found?._raw?.Id ?? found?._raw?.Id_account ?? undefined;
          if (authorId && Number(authorId) !== Number(uid)) {
            await apivideo.createNotification(Number(authorId), 'đã thích bình luận của bạn', Number(uid));
          }
        }
      } catch (notifErr) { console.warn('likeComment notification failed', notifErr); }
    } catch (e) {
      console.warn('likeComment failed', e);
      // best-effort rollback: refetch comments
      try {
        await openComments();
      } catch (err) {
        console.warn('rollback fetch failed', err);
      }
    }
  };

  // Confirm and block the video's author (calls apivideo.blockUser)
  const handleBlockUser = async () => {
    try {
      const blockedIdRaw = (post?.user as any)?.id;
      const blockedId = blockedIdRaw != null ? Number(blockedIdRaw) : undefined;
      const user = await cacheService.getUserData();
      const uid = user?.id != null ? Number(user.id) : undefined;
      if (!uid || !blockedId) {
        console.warn('handleBlockUser: missing ids', { uid, blockedId });
        Alert.alert('Lỗi', 'Không thể chặn trang này do thiếu thông tin người dùng.');
        return;
      }

      Alert.alert(
        'Chặn trang này',
        'Bạn có chắc chắn muốn chặn trang này? Bạn sẽ không còn thấy video từ tác giả này.',
        [
          { text: 'Hủy', style: 'cancel' },
          {
            text: 'Chặn',
            style: 'destructive',
            onPress: async () => {
              try {
                setBlocking(true);
                await apivideo.blockUser(uid, blockedId);
                console.log('blockUser success', { uid, blockedId });
                // close more modal and the detail view
                setMoreVisible(false);
                setBlocking(false);
                onClose();
              } catch (e) {
                console.warn('handleBlockUser failed', e);
                setBlocking(false);
                Alert.alert('Lỗi', 'Không thể chặn trang này. Vui lòng thử lại.');
              }
            },
          },
        ],
      );
    } catch (e) {
      console.warn('handleBlockUser error', e);
      Alert.alert('Lỗi', 'Không thể chặn trang này. Vui lòng thử lại.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="overFullScreen">
      <View style={styles.container}>
        <View style={styles.videoWrapper}>
          <WebView
            ref={webRef}
            source={{ html: videoHTML }}
            style={styles.videoPlayer}
            onLoadEnd={() => setLoading(false)}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            scrollEnabled={false}
            bounces={false}
          />

          {/* top navigation with back button instead of search */}
          <View style={styles.topNavigation} pointerEvents="box-none">
            <View style={styles.topNavBlur} />
            <View style={styles.topNavContent}>
              <TouchableOpacity onPress={onClose} style={styles.searchButton}>
                <Ionicons name="chevron-back" size={22} color="white" />
              </TouchableOpacity>
              <Text style={styles.topNavTitle}></Text>
              <View style={{ width: 40 }} />
            </View>
          </View>

          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#16a34a" />
            </View>
          )}

          {/* overlay with user info and action buttons like index */}
          <View style={styles.contentOverlay} pointerEvents="box-none">
            <View style={styles.contentContainer}>
              <View style={styles.userInfoContainer}>
                {showUserInfo ? (
                  <>
                    <View style={styles.userRow}>
                      {avatarSource && !avatarError ? (
                        <TouchableOpacity onPress={() => {
                          try {
                            const uid = post?.user?.id != null ? String(post.user.id) : '';
                            if (!uid) return;
                            router.push({ pathname: '/(tabs)/video/[userId]', params: { userId: uid, name: post?.user?.name ?? '', avatar: typeof post?.user?.avatar === 'string' ? post.user.avatar : undefined } } as any);
                          } catch (e) { console.warn('open profile failed', e); }
                        }}>
                          <Image source={avatarSource} style={[styles.userAvatar, { backgroundColor: '#cbd5e1' }]} onError={() => setAvatarError(true)} resizeMode="cover" />
                        </TouchableOpacity>
                      ) : (
                        <View style={[styles.userAvatar, { backgroundColor: '#cbd5e1' }]} />
                      )}
                      <View style={styles.userDetails}>
                        <View style={styles.userNameRow}>
                          <TouchableOpacity onPress={() => {
                            try {
                              const uid = post?.user?.id != null ? String(post.user.id) : '';
                              if (!uid) return;
                              router.push({ pathname: '/(tabs)/video/[userId]', params: { userId: uid, name: post?.user?.name ?? '', avatar: typeof post?.user?.avatar === 'string' ? post.user.avatar : undefined } } as any);
                            } catch (e) { console.warn('open profile failed', e); }
                          }}>
                            <Text style={styles.userName}>{post?.user?.name ?? 'Người dùng'}</Text>
                          </TouchableOpacity>
                        </View>
                        {
                          // show follow button only when viewing someone else's post
                          String(post?.user?.id) !== String(myUserId) ? (
                            <TouchableOpacity style={[styles.followButton, isFollowing && styles.followingButton]} onPress={toggleFollow}>
                              <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>{isFollowing ? 'Đang theo dõi' : 'Theo dõi'}</Text>
                            </TouchableOpacity>
                          ) : null
                        }
                      </View>
                    </View>

                    <View style={styles.descriptionContainer}>
                      {renderDescription(computedDescription)}
                    </View>
                    {contentField ? (
                      <View style={styles.hashtagRow}>
                        <Text style={styles.hashtagText}>{contentField}</Text>
                      </View>
                    ) : null}
                  </>
                ) : (
                  <View style={[styles.userInfoContainer, { paddingLeft: 20, paddingBottom: 20 }]}> 
                    <View style={styles.descriptionContainer}>
                        {renderDescription(computedDescription)}
                      </View>
                      {contentField ? (
                        <View style={styles.hashtagRow}>
                          <Text style={styles.hashtagText}>{contentField}</Text>
                        </View>
                      ) : null}
                  </View>
                )}
              </View>

              <View style={styles.actionButtonsContainer}>
                <TouchableOpacity style={styles.actionButton} onPress={toggleLike}>
                  <View style={[styles.iconCircle, isLiked && styles.iconCircleActive]}>
                    <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={28} color={isLiked ? '#FF3040' : 'white'} />
                  </View>
                  <Text style={styles.actionButtonText}>{likeCount}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionButton} onPress={openComments}>
                  <View style={styles.iconCircle}><Ionicons name="chatbubble-outline" size={22} color="white" /></View>
                  <Text style={styles.actionButtonText}>{commentCount}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionButton} onPress={openShareModal}>
                  <View style={styles.iconCircle}><Ionicons name="share-outline" size={24} color="white" /></View>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionButton} onPress={() => setMoreVisible(true)}>
                  <View style={[styles.iconCircle]}><Ionicons name="ellipsis-vertical" size={22} color="white" /></View>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
        <CommentUI
          visible={commentsVisible}
          comments={comments}
          onClose={() => setCommentsVisible(false)}
          onSubmit={(text, replyToId) => submitComment(text, replyToId)}
            onLike={(id) => { likeComment(id); }}
        />

        {/* Share modal - simplified to match index look */}
  <Modal visible={shareVisible} transparent animationType="slide" onRequestClose={() => { setShareVisible(false); setVideoThumbUri(undefined); }}>
          <View style={styles.modalOverlay}>
            <View style={styles.shareModalContent}>
              <View style={styles.shareHeader}>
                <Text style={styles.shareTitle}>Chia sẻ video</Text>
                <Pressable onPress={() => { setShareVisible(false); setVideoThumbUri(undefined); }} style={styles.closeButton}>
                  <Ionicons name="close" size={24} color="#000" />
                </Pressable>
              </View>

              <View style={styles.videoPreviewContainer}>
                <Image source={ videoThumbUri ? { uri: videoThumbUri } : undefined } style={styles.videoThumbnail} resizeMode="cover" onError={() => setThumbError(true)} />
                <View style={styles.videoInfo}>
                  <Text style={styles.videoTitle} numberOfLines={2}>{post?.description ?? ''}</Text>
                  <Text style={styles.videoAuthor}>{post?.user?.name ?? ''}</Text>
                </View>
              </View>

              <View style={styles.shareSection}>
                <Text style={styles.sectionTitle}>Gửi tin nhắn riêng</Text>
                <ScrollView style={styles.usersList}>
                  {/* Simplified placeholder users */}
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

        {/* More modal - options matching index */}
        <Modal visible={moreVisible} transparent animationType="fade" onRequestClose={() => setMoreVisible(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setMoreVisible(false)}>
            <View style={styles.modalContent}>
              <Pressable style={styles.modalOptionRow} onPress={() => { /* Quan tâm */ setMoreVisible(false); }}>
                <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(52,168,83,0.12)' }]}>
                  <Ionicons name="heart" size={20} color="#34a853" />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Quan tâm</Text>
                  <Text style={styles.optionSubtitle}>Xem thêm video tương tự</Text>
                </View>
              </Pressable>

              <Pressable style={styles.modalOptionRow} onPress={() => { /* Không quan tâm */ setMoreVisible(false); }}>
                <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(0,0,0,0.06)' }]}>
                  <Ionicons name="eye-off" size={20} color="#6b7280" />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Không quan tâm</Text>
                  <Text style={styles.optionSubtitle}>Ít hiển thị video như thế này</Text>
                </View>
              </Pressable>

              <Pressable style={styles.modalOptionRow} onPress={() => { /* Lưu video */ setMoreVisible(false); }}>
                <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(52,168,83,0.12)' }]}>
                  <Ionicons name="bookmark" size={20} color="#34a853" />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Lưu video</Text>
                  <Text style={styles.optionSubtitle}>Lưu vào bộ sưu tập</Text>
                </View>
              </Pressable>

              <Pressable style={styles.modalOptionRow} onPress={() => { /* Sao chép liên kết */ setMoreVisible(false); }}>
                <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(52,168,83,0.12)' }]}>
                  <Ionicons name="link" size={20} color="#34a853" />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Sao chép liên kết</Text>
                  <Text style={styles.optionSubtitle}>Chia sẻ video này</Text>
                </View>
              </Pressable>

              <Pressable style={styles.modalOptionRow} onPress={() => { /* Báo cáo */ setMoreVisible(false); }}>
                <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(255,48,64,0.08)' }]}>
                  <Ionicons name="flag" size={20} color="#FF3040" />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={[styles.optionTitle, { color: '#FF3040' }]}>Báo cáo video</Text>
                  <Text style={styles.optionSubtitle}>Vi phạm quy định cộng đồng</Text>
                </View>
              </Pressable>

              <Pressable
                style={styles.blockAction}
                onPress={async () => {
                  // delegate to confirmed handler below
                  setMoreVisible(false);
                  await handleBlockUser();
                }}
              >
                <View style={styles.blockInner}>
                  <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(255,48,64,0.08)', marginRight: 10 }] }>
                    <Ionicons name="close-circle" size={20} color="#FF3040" />
                  </View>
                  <Text style={styles.blockTitle}>Chặn trang này</Text>
                </View>
                <Text style={styles.blockSubtitle}>Không hiển thị video từ tác giả</Text>
              </Pressable>
            </View>
          </Pressable>
        </Modal>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'black' },
  videoWrapper: { flex: 1, backgroundColor: 'black' },
  videoPlayer: { width: '100%', height: '100%', backgroundColor: 'black' },
  loadingOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  contentOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'transparent' },
  contentContainer: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 40 },
  userInfoContainer: { flex: 1, justifyContent: 'flex-end', paddingLeft: 20, paddingBottom: 20 },
  userRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  userAvatar: { width: 50, height: 50, borderRadius: 25, marginRight: 15 },
  userDetails: { flex: 1 },
  userNameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  userName: { color: 'white', fontSize: 16, fontWeight: 'bold', marginRight: 8, textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 },
  followButton: { backgroundColor: '#4CAF50', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, alignSelf: 'flex-start' },
  followingButton: { backgroundColor: 'rgba(255,255,255,0.2)' },
  followButtonText: { color: 'white', fontSize: 12, fontWeight: '600' },
  followingButtonText: { color: 'white' },
  descriptionContainer: { marginBottom: 20 },
  description: { color: 'white', fontSize: 14, lineHeight: 20, marginBottom: 8, textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 },
  hashtagText: { color: '#1E90FF', marginTop: 6, fontWeight: '600', fontSize: 13 },
  // inline hashtag style used inside description
  hashtagInline: { color: '#1E90FF', fontWeight: '600' },
  hashtagRow: { width: '100%', marginTop: 6 },
  actionButtonsContainer: { justifyContent: 'flex-end', alignItems: 'center', paddingRight: 20, paddingBottom: 20 },
  actionButton: { alignItems: 'center', marginBottom: 18, borderRadius: 28, overflow: 'hidden' },
  iconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 3, }, android: { elevation: 0, }, }), },
  iconCircleActive: { backgroundColor: 'rgba(255,48,64,0.16)' },
  actionButtonText: { color: 'white', fontSize: 12, marginTop: 8, textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 },
  topNavigation: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  topNavBlur: { overflow: 'hidden', backgroundColor: 'transparent' },
  topNavContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 15 },
  topNavTitle: { color: 'white', fontSize: 20, fontWeight: 'bold', textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 },
  searchButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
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
  closeButton: { padding: 4 },
  videoPreviewContainer: { flexDirection: 'row', padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.1)' },
  videoThumbnail: { width: 120, height: 160, borderRadius: 8, backgroundColor: '#f0f0f0' },
  videoInfo: { flex: 1, marginLeft: 12, justifyContent: 'center' },
  videoTitle: { color: '#111', fontSize: 16, fontWeight: '500', marginBottom: 8 },
  videoAuthor: { color: '#666', fontSize: 14 },
  shareSection: { padding: 16 },
  sectionTitle: { color: '#111', fontSize: 16, fontWeight: '600', marginBottom: 12 },
  usersList: { maxHeight: 240 },
  shareActions: { padding: 16 },
  addUserButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 8, backgroundColor: 'rgba(76,175,80,0.08)', marginBottom: 24 },
  addUserText: { color: '#4CAF50', fontSize: 15, fontWeight: '600', marginLeft: 8 },
  modalContent: { backgroundColor: '#fff', paddingVertical: 8, paddingHorizontal: 12, borderTopLeftRadius: 12, borderTopRightRadius: 12, margin: 8 },
  modalOptionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(0,0,0,0.06)' },
  optionIconWrap: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  optionTextWrap: { flex: 1 },
  optionTitle: { fontSize: 16, fontWeight: '700', color: '#111' },
  optionSubtitle: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  blockAction: { flexDirection: 'column', alignItems: 'flex-start', paddingVertical: 14, paddingHorizontal: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(0,0,0,0.06)' },
  blockInner: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 6 },
  blockTitle: { fontSize: 16, fontWeight: '700', color: '#FF3040' },
  blockSubtitle: { fontSize: 13, color: '#6b7280', marginLeft: 56 },
});
