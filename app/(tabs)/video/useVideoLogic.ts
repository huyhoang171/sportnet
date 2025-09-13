import React from 'react';
import { Animated, Image, PanResponder } from 'react-native';
import { API_BASE_URL } from '../../../services/api.service';
import * as apivideo from '../../../services/apivideo';
import cacheService from '../../../services/cache.service';

// Import the VideoItem type from the local data file
import { VideoItem } from './data';

// WebView type is optional here; use any to avoid bundling type dependency
type WebViewType = any;

export function useVideoLogic() {
  const [currentVideoIndex, setCurrentVideoIndex] = React.useState<number>(0);
  const [initialLoading, setInitialLoading] = React.useState<boolean>(true);
  const [isLiked, setIsLiked] = React.useState(false);
  const [isFollowing, setIsFollowing] = React.useState(false);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [likeCount, setLikeCount] = React.useState<number>(0);
  const [commentCount, setCommentCount] = React.useState<number>(0);
  const [followDebug, setFollowDebug] = React.useState<{ uid?: number; uploaderId?: number; following?: boolean }>({});

  // queue of videos fetched from API (no more mock data)
  const [videos, setVideos] = React.useState<VideoItem[]>([]);
  const fetchedIdsRef = React.useRef<Set<string>>(new Set());
  const isLoadingRef = React.useRef(false);
  const lastErrorAtRef = React.useRef<number | null>(null);

  const translateY = React.useRef(new Animated.Value(0)).current;
  const webViewRef = React.useRef<WebViewType | null>(null);

  const currentIndexRef = React.useRef(currentVideoIndex);
  React.useEffect(() => { currentIndexRef.current = currentVideoIndex; }, [currentVideoIndex]);

  const isTogglingRef = React.useRef(false);
  const webViewReadyRef = React.useRef(false);

  // fetch a single random video excluding already fetched ids, append to queue
  const fetchAndAppendRandom = async (): Promise<VideoItem | null> => {
    if (isLoadingRef.current) return null;
    // basic backoff: if we recently failed (<1.5s), wait a bit
    const now = Date.now();
    if (lastErrorAtRef.current && now - lastErrorAtRef.current < 1500) {
      try { console.log('[useVideoLogic] backing off after recent error'); } catch(_) {}
      return null;
    }
    isLoadingRef.current = true;
    try {
      const exclude = Array.from(fetchedIdsRef.current);
      try { console.log('[useVideoLogic] fetchAndAppendRandom excludeIds', exclude); } catch(_) {}
      
      // Get current user ID for permission checking
      let userId: number | undefined;
      try {
        const user = await cacheService.getUserData();
        userId = user?.id ? Number(user.id) : undefined;
      } catch (e) {
        console.warn('Failed to get user data for video permission check', e);
      }
      
      const v = await apivideo.getRandomVideo({ excludeIds: exclude, userId });
      if (v) {
        try { console.log('[useVideoLogic] appended video', { id: v.id, url: (v as any)?.videoUrl }); } catch(_) {}
        setVideos(prev => {
          // avoid duplicates
          if (fetchedIdsRef.current.has(String(v.id))) return prev;
          fetchedIdsRef.current.add(String(v.id));
          return [...prev, v];
        });
        return v;
      } else {
        try { console.log('[useVideoLogic] no video returned from API'); } catch(_) {}
      }
    } catch (e) {
      console.warn('fetchAndAppendRandom error', e);
      lastErrorAtRef.current = Date.now();
    } finally {
      isLoadingRef.current = false;
    }
    return null;
  };

  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 10,
      onPanResponderMove: (_, gestureState) => { translateY.setValue(gestureState.dy); },
      onPanResponderRelease: (_, gestureState) => {
        const { dy, vy } = gestureState;
        const cur = currentIndexRef.current;
        const isSwipeDown = dy > 30 || (dy > 20 && vy > 0.3);
        const isSwipeUp = dy < -30 || (dy < -20 && vy < -0.3);

        if (isSwipeDown && cur > 0) {
          setCurrentVideoIndex(prev => Math.max(prev - 1, 0));
          setIsPlaying(false);
        } else if (isSwipeUp) {
          // if we have a next video in the queue, just move to it
          if (cur < videos.length - 1) {
            setCurrentVideoIndex(prev => Math.min(prev + 1, videos.length - 1));
            setIsPlaying(false);
          } else {
            // otherwise fetch one and move to it when available
            (async () => {
              const appended = await fetchAndAppendRandom();
              if (appended) {
                // move to the newly appended video index
                setCurrentVideoIndex(prev => prev + 1);
                setIsPlaying(false);
              }
            })();
          }
        }

        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  // Ref-backed copies of key state to avoid stale closures in async code
  const isLikedRef = React.useRef<boolean>(isLiked);
  const likeCountRef = React.useRef<number>(likeCount);
  const isFollowingRef = React.useRef<boolean>(isFollowing);
  React.useEffect(() => { isLikedRef.current = isLiked; }, [isLiked]);
  React.useEffect(() => { likeCountRef.current = likeCount; }, [likeCount]);
  React.useEffect(() => { isFollowingRef.current = isFollowing; }, [isFollowing]);

  // simple wrappers that delegate to API-backed implementations
  const toggleLike = () => toggleLikeWithApi();
  const toggleFollow = () => toggleFollowWithApi();

  // when toggling like/follow, call API if we have a logged-in user
  const toggleLikeWithApi = async () => {
    const vid = currentVideo;
    if (!vid) return;
    const user = await cacheService.getUserData();

    // optimistic next values
    const nextLiked = !isLiked;
    const nextLikeCount = likeCount + (nextLiked ? 1 : -1);

    // local state
    setIsLiked(nextLiked);
    setLikeCount(nextLikeCount);
    // also update cached video item so counts persist when navigating away/back
    setVideos(prev => {
      const idx = currentIndexRef.current;
      if (idx < 0 || idx >= prev.length) return prev;
      const updated = [...prev];
      updated[idx] = { ...updated[idx], likes: String(nextLikeCount) } as any;
      return updated;
    });

    // If not logged in, don't call API
    if (!user || !user.id) return;

    try {
      const postId = vid.id;
      if (nextLiked) {
        await (apivideo as any).likePost?.(postId, user.id as number);
        // notify post owner
        try {
          const ownerId = (vid.user as any)?.id ?? undefined;
          if (ownerId && Number(ownerId) !== Number(user.id)) {
            await (apivideo as any).createNotification?.(Number(ownerId), 'đã thích bài viết của bạn', Number(user.id));
          }
        } catch (notifErr) {
          console.warn('like notification failed', notifErr);
        }
      } else {
        await (apivideo as any).unlikePost?.(postId, user.id as number);
      }
    } catch (e) {
      console.warn('like API failed', e);
      // revert optimistic on error
      const revertCount = likeCount;
      setIsLiked(!nextLiked);
      setLikeCount(revertCount);
      setVideos(prev => {
        const idx = currentIndexRef.current;
        if (idx < 0 || idx >= prev.length) return prev;
        const updated = [...prev];
        updated[idx] = { ...updated[idx], likes: String(revertCount) } as any;
        return updated;
      });
    }
  };

  const toggleFollowWithApi = async () => {
    const vid = currentVideo;
    if (!vid) return;
    const user = await cacheService.getUserData();
    if (!user || !user.id) {
      setIsFollowing(prev => !prev);
      return;
    }
    const followerId = user.id as number;
    // VideoItem.user does not include numeric id in our type; skip follow API unless implemented
    const followingId = (vid.user as any)?.id ?? null;
    // optimistic
    const nowFollowing = !isFollowing;
    setIsFollowing(nowFollowing);
    try {
      if (followingId) {
        if (nowFollowing) {
          await (apivideo as any).followUser?.(followerId, Number(followingId));
          // notify target user when following
          try {
            if (Number(followingId) !== Number(followerId)) {
              await (apivideo as any).createNotification?.(Number(followingId), 'đã theo dõi bạn', Number(followerId));
            }
          } catch (notifErr) { console.warn('follow notification failed', notifErr); }
        } else {
          await (apivideo as any).unfollowUser?.(followerId, Number(followingId));
        }
      }
    } catch (e) {
      console.warn('follow API failed', e);
      setIsFollowing(prev => !prev);
    }
  };

  // Upload/create modal state
  const [uploadVisible, setUploadVisible] = React.useState(false);
  const handleUploadPress = () => {
    setUploadVisible(true);
  };
  const closeUpload = () => setUploadVisible(false);

  const togglePlayPause = () => {
    setIsPlaying(prev => !prev);
    if (!webViewRef.current) {
      return;
    }
    if (isTogglingRef.current) {
      return;
    }
    isTogglingRef.current = true;

    const toggleScript = `
      (function(){
        var v = document.getElementById('videoPlayer') || document.querySelector('video');
        if(!v){ window.ReactNativeWebView.postMessage('no-video'); return; }
        try {
          if (v.paused) {
            try { v.muted = false; v.volume = 1.0; } catch(e) {}
            v.play();
            window.ReactNativeWebView.postMessage('playing');
          } else {
            v.pause();
            window.ReactNativeWebView.postMessage('paused');
          }
        } catch(e) {
          window.ReactNativeWebView.postMessage('error:' + (e && e.message));
        }
      })();
      true;
    `;
    // @ts-ignore
    webViewRef.current.injectJavaScript && webViewRef.current.injectJavaScript(toggleScript);

    setTimeout(() => {
      if (isTogglingRef.current) {
        isTogglingRef.current = false;
      }
    }, 1000);
  };

  const [videoFrameUri, setVideoFrameUri] = React.useState<string | null>(null);

  const onWebViewMessage = (event: any) => {
    const data = String(event.nativeEvent.data || '');
    if (data === 'playing') {
      setIsPlaying(true);
      isTogglingRef.current = false;
      webViewReadyRef.current = true;
    } else if (data === 'paused') {
      setIsPlaying(false);
      isTogglingRef.current = false;
      webViewReadyRef.current = true;
    } else if (data === 'ready') {
      webViewReadyRef.current = true;
    } else if (data === 'no-video') {
      isTogglingRef.current = false;
    } else if (data.startsWith('frame:')) {
      const frameData = data.slice(6); // Remove 'frame:' prefix
      setVideoFrameUri(frameData);
    } else if (data.startsWith('error:')) {
      isTogglingRef.current = false;
    }
  };

  const currentVideo: VideoItem | undefined = videos[currentVideoIndex];

  // fetch like/follow state when currentVideo changes
  React.useEffect(() => {
    let mounted = true;
    (async () => {
      if (!currentVideo) return;
      try {
        // init counts from current video values
        const parseCount = (v: any): number => {
          if (typeof v === 'number') return v;
          if (typeof v === 'string') {
            const s = v.trim().toLowerCase();
            const match = s.match(/^([\d.,]+)\s*([km])?$/);
            if (match) {
              const num = parseFloat(match[1].replace(',', '.'));
              const unit = match[2];
              if (unit === 'k') return Math.floor(num * 1000);
              if (unit === 'm') return Math.floor(num * 1000000);
              return Math.floor(num);
            }
            const digits = parseInt(s.replace(/[^0-9]/g, ''), 10);
            return isNaN(digits) ? 0 : digits;
          }
          return 0;
        };
        if (mounted) {
          setLikeCount(parseCount(currentVideo.likes));
          setCommentCount(parseCount(currentVideo.comments));
        }
        const user = await cacheService.getUserData();
        const uid = user?.id != null ? Number(user.id) : undefined;
        if (!uid) {
          if (mounted) {
            setIsLiked(false);
            setIsFollowing(false);
          }
          return;
        }
        const postId = currentVideo.id;
        let liked = false;
        let following = false;
        try {
          if (postId) liked = await (apivideo as any).isPostLiked?.(postId, uid) ?? false;
        } catch (e) {
          liked = false;
        }
        try {
          const uploaderIdRaw = (currentVideo.user as any)?.id;
          const uploaderId = uploaderIdRaw != null ? Number(uploaderIdRaw) : undefined;
          if (uploaderId) {
            following = await (apivideo as any).isFollowing?.(uid, uploaderId) ?? false;
          } else {
            following = false;
          }
          setFollowDebug({ uid, uploaderId, following });
        } catch (e) {
          following = false;
          const uploaderIdRaw = (currentVideo.user as any)?.id;
          const uploaderId = uploaderIdRaw != null ? Number(uploaderIdRaw) : undefined;
          setFollowDebug({ uid, uploaderId, following: false });
        }
        if (mounted) {
          setIsLiked(!!liked);
          setIsFollowing(!!following);
        }
      } catch (e) {
      }
    })();
    return () => { mounted = false; };
  }, [currentVideo?.id, (currentVideo as any)?.user?.id]);

  // comments state + loader
  const [comments, setComments] = React.useState<any[]>([]);
  const commentAuthorMapRef = React.useRef<Record<string, number | undefined>>({});
  const [commentsVisible, setCommentsVisible] = React.useState(false);
  const [commentsLoading, setCommentsLoading] = React.useState(false);

  // fetch comments for a postId (or current video)
  const fetchComments = React.useCallback(async (postId?: string | number) => {
    try {
      setCommentsLoading(true);
      const id = postId ?? videos[currentVideoIndex]?.id;
      if (!id) {
        setComments([]);
        return [];
      }
      
      const resp = await (apivideo as any).getComments?.(id) ?? [];
      
      // resp is an array of comments mapped in apivideo.getComments
      const list = Array.isArray(resp) ? resp : [];
      // Build a map to nest replies using Parent_id
      const idMap: Record<string, any> = {};
      const roots: any[] = [];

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
        // ignore
        likedIds = [];
      }

      // first pass: normalize shape and index by id
      list.forEach((c: any) => {
        const cid = String(c.Id ?? c.id ?? c.Id_comment ?? c.id_comment ?? Date.now());
        try {
          const authorId = c.account?.Id ?? c.Id_account ?? c.Id_account ?? c.account?.Id ?? null;
          if (authorId != null) commentAuthorMapRef.current[cid] = Number(authorId);
        } catch (e) {
          // ignore
        }
        const normalized = {
          _raw: c, // keep raw for later
          id: cid,
          parentId: c.Parent_id ?? c.parent_id ?? c.ParentId ?? null,
          user: { name: c.account?.Fullname ?? c.account?.User_name ?? 'Người dùng', avatar: c.account?.Avatar ? (c.account.Avatar.startsWith('http') ? c.account.Avatar : API_BASE_URL + c.account.Avatar) : undefined },
          text: c.Content ?? c.content ?? '',
          time: formatTime(c.CreateAt ?? c.createAt ?? c.createdAt ?? undefined),
          likes: Number(c.Like_count ?? c.like_count ?? 0),
          replies: [],
          liked: likedIds.includes(Number(c.Id ?? c.id ?? c.Id_comment ?? c.id_comment ?? 0)),
        };
        idMap[cid] = normalized;
      });

      // second pass: attach children to parents
      Object.values(idMap).forEach((node: any) => {
        const pid = node.parentId != null ? String(node.parentId) : null;
        if (pid && idMap[pid]) {
          idMap[pid].replies.push(node);
        } else {
          roots.push(node);
        }
      });

  // update repliesCount for roots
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
      // compute total comments including replies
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
      // persist to current video in queue to keep counts when navigating
      setVideos(prev => {
        const idx = currentIndexRef.current;
        if (idx < 0 || idx >= prev.length) return prev;
        const updated = [...prev];
        updated[idx] = { ...updated[idx], comments: String(totalCount) } as any;
        return updated;
      });
      return normalized;
    } catch (err) {
      console.warn('fetchComments error', err);
      setComments([]);
      return [];
    } finally {
      setCommentsLoading(false);
    }
  }, [videos, currentVideoIndex]);

  const openComments = React.useCallback(async (postId?: string | number) => {
    
    // fetchComments returns the normalized array; return it to caller so the
    // UI can use the fresh list immediately (avoids showing stale comments).
    const normalized = await fetchComments(postId);
    setCommentsVisible(true);
    return normalized;
  }, [fetchComments]);

  const closeComments = React.useCallback(() => {
    setCommentsVisible(false);
  }, []);

  const createComment = React.useCallback(async (postId: string | number, userId: number, content: string, parentId?: number) => {
    try {
      const created = await (apivideo as any).createComment?.(postId, userId, content, parentId);
      // reload comments after create
      const normalized = await fetchComments(postId);
      // compute total comments including replies
      const countNodes = (nodes: any[]): number => {
        let total = 0;
        for (const n of nodes) {
          total += 1;
          if (Array.isArray(n.replies) && n.replies.length) total += countNodes(n.replies);
        }
        return total;
      };
      const nextCount = Array.isArray(normalized) ? countNodes(normalized) : commentCount + 1;
      setCommentCount(nextCount);
      // persist to current video in queue
      setVideos(prev => {
        const idx = currentIndexRef.current;
        if (idx < 0 || idx >= prev.length) return prev;
        const updated = [...prev];
        updated[idx] = { ...updated[idx], comments: String(nextCount) } as any;
        return updated;
      });
      // send notifications: notify post owner and (if reply) parent comment author
      try {
        const userData = await cacheService.getUserData();
        const actorId = userData?.id != null ? Number(userData.id) : undefined;
        // notify post owner
        const postOwnerId = (videos[currentIndexRef.current] as any)?.user?.id ?? undefined;
        if (actorId && postOwnerId && Number(postOwnerId) !== Number(actorId)) {
          await (apivideo as any).createNotification?.(Number(postOwnerId), 'đã bình luận về bài viết của bạn', Number(actorId));
        }
        // notify parent comment author (reply)
        if (parentId) {
          const parentAuthor = commentAuthorMapRef.current[String(parentId)];
          if (parentAuthor && actorId && Number(parentAuthor) !== Number(actorId)) {
            await (apivideo as any).createNotification?.(Number(parentAuthor), 'đã trả lời bình luận của bạn', Number(actorId));
          }
        }
      } catch (notifErr) {
        console.warn('createComment notification failed', notifErr);
      }

      return created;
    } catch (e) {
      console.warn('createComment error', e);
      return null;
    }
  }, [fetchComments, commentCount]);

  // helper to like a comment (local optimistic update + API)
  const likeComment = React.useCallback(async (commentId: string) => {

    try {
      const user = await cacheService.getUserData();

      const uid = user?.id;
      if (!uid) {
        console.warn('likeComment: no user id, aborting API call');
        return;
      }

      const cidNum = Number(commentId);
      if (isNaN(cidNum)) {
        console.warn('likeComment: invalid commentId', commentId);
        return;
      }

      // snapshot current comments for possible rollback
      const prevComments = comments;

      // helper to find original liked state
      const findOriginalLiked = (list: any[]): boolean => {
        let found = false;
        const dfs = (arr: any[]) => {
          for (const n of arr) {
            if (String(n.id) === String(commentId)) { found = !!n.liked; return true; }
            if (n.replies && n.replies.length) {
              if (dfs(n.replies)) return true;
            }
          }
          return false;
        };
        dfs(list);
        return found;
      };

      const origLiked = findOriginalLiked(prevComments);
      const nowLiked = !origLiked; // optimistic new state

      // optimistic update: toggle liked and adjust likes count (recursive)
      const toggleNode = (node: any) => {
        if (!node) return node;
        if (String(node.id) === String(commentId)) {
          const likesNum = Number(node.likes || 0);
          return {
            ...node,
            liked: nowLiked,
            likes: nowLiked ? likesNum + 1 : Math.max(0, likesNum - 1),
          };
        }
        if (node.replies && node.replies.length) {
          return { ...node, replies: node.replies.map(toggleNode) };
        }
        return node;
      };

      setComments(prev => prev.map(toggleNode));

      // call API
      if (nowLiked) {
        await apivideo.likeComment(cidNum, uid);
        // notify comment author if known
        try {
          const commentAuthor = commentAuthorMapRef.current[String(commentId)];
          if (commentAuthor && Number(commentAuthor) !== Number(uid)) {
            await apivideo.createNotification(Number(commentAuthor), 'đã thích bình luận của bạn', Number(uid));
          }
        } catch (notifErr) {
          console.warn('likeComment notification failed', notifErr);
        }
      } else {
        await apivideo.unlikeComment(cidNum, uid);
      }

      
    } catch (e) {
      console.warn('hook.likeComment error', e);
      // rollback to previous comments state if available
      try {
        // prevComments is captured above in try scope; if undefined, do nothing
        // (ts-ignore to allow access in older TS targets)
        // @ts-ignore
        if (typeof prevComments !== 'undefined') setComments(prevComments);
      } catch (rollbackErr) {
        console.warn('hook.likeComment rollback error', rollbackErr);
      }
    }
  }, [comments, fetchComments]);

  // preload a couple videos on mount
  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // fetch two videos to populate the queue
        if (mounted) {
          setInitialLoading(true);
          await fetchAndAppendRandom();
          await fetchAndAppendRandom();
        }
      } catch (e) {
        console.warn('initial preload failed', e);
      } finally {
        if (mounted) setInitialLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  // reload the video queue from scratch (clear cached ids + videos and re-fetch)
  const reloadFromStart = async () => {
    try {
      isLoadingRef.current = false;
      fetchedIdsRef.current.clear();
      setVideos([]);
      setCurrentVideoIndex(0);
      setIsPlaying(false);
      // fetch initial set
      await fetchAndAppendRandom();
      await fetchAndAppendRandom();
    } catch (e) {
      console.warn('reloadFromStart failed', e);
    }
  };

  // expose helper to preload more videos
  const preloadMore = async (count = 1) => {
    for (let i = 0; i < count; i++) await fetchAndAppendRandom();
  };

  const resolveAssetUri = (src: any) => {
    if (!src) return '';
    if (typeof src === 'number') {
      const resolved = Image.resolveAssetSource(src);
      return resolved?.uri ?? '';
    }
    if (typeof src === 'string') return src;
    return '';
  };

  const getVideoHTML = (video: VideoItem) => {
    const uri = encodeURI(resolveAssetUri(video.videoUrl));
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body{margin:0;padding:0;background:black;font-family:Arial, sans-serif}
          .video-container{position:relative;width:100%;height:100vh;background:black}
          video{width:100%;height:100%;object-fit:cover;background:black}
          .custom-controls{position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent, rgba(0,0,0,0.6));padding:12px 16px;opacity:1;transition:opacity .25s,transform .25s;pointer-events:auto;transform:translateY(0)}
          .progress-bar{width:100%;height:6px;background:rgba(255,255,255,0.18);border-radius:4px;cursor:pointer;overflow:hidden}
          .progress-fill{height:100%;background:#4CAF50;width:0%;transition:width .15s linear}
          .play-pause-btn{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:72px;height:72px;background:rgba(0,0,0,0.5);border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:0.85;transition:opacity .25s,transform .25s}
          .play-pause-btn svg{width:36px;height:36px;fill:white}
          .controls-hidden{opacity:0 !important;pointer-events:none !important;transform:translateY(8px)}
        </style>
      </head>
      <body>
        <div class="video-container">
          <video id="videoPlayer" src="${uri}" autoplay muted playsinline webkit-playsinline loop onclick="togglePlayPause()"
            onplay="window.ReactNativeWebView.postMessage('playing')" 
            onpause="window.ReactNativeWebView.postMessage('paused')" 
            ontimeupdate="updateProgress()" 
            onloadedmetadata="captureFrame()"
            >Your browser does not support the video tag.</video>
          <div class="play-pause-btn" onclick="togglePlayPause()" aria-label="PlayPause">
            <svg id="playIcon" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          </div>
          <div class="custom-controls" aria-hidden="false">
            <div class="progress-bar" onclick="seekVideo(event)"><div class="progress-fill" id="progressFill"></div></div>
          </div>
        </div>
        <script>
          const video = document.getElementById('videoPlayer');
          const progressFill = document.getElementById('progressFill');
          const playIcon = document.getElementById('playIcon');
          const controls = document.querySelector('.custom-controls');
          const playBtn = document.querySelector('.play-pause-btn');
          function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
          try{ if(video){ video.muted=false; video.volume=1.0; } } catch(e){}
          var hideControlsTimeout=null; var HIDE_DELAY=2000;
          function hideControls(){ try{ if(video && video.paused) return; controls && controls.classList.add('controls-hidden'); playBtn && playBtn.classList.add('controls-hidden'); }catch(e){}}
          function showControls(){ try{ controls && controls.classList.remove('controls-hidden'); playBtn && playBtn.classList.remove('controls-hidden'); if(hideControlsTimeout){clearTimeout(hideControlsTimeout);} if(video && !video.paused){ hideControlsTimeout = setTimeout(hideControls, HIDE_DELAY); } }catch(e){}}
          ['mousemove','mousedown','touchstart','touchmove','click'].forEach(evt=>{document.addEventListener(evt, showControls, { passive: true });});
          if(video){
            video.addEventListener('play', function(){ playIcon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>'; try{ if(playBtn) playBtn.style.display='flex'; }catch(e){} showControls(); });
            video.addEventListener('pause', function(){ playIcon.innerHTML = '<path d="M8 5v14l11-7z"/>'; try{ if(playBtn) playBtn.style.display='none'; }catch(e){} showControls(); if(hideControlsTimeout){ clearTimeout(hideControlsTimeout); hideControlsTimeout=null; }});
            video.addEventListener('loadedmetadata', function(){ updateProgress(); showControls(); });
            video.addEventListener('seeking', function(){ showControls(); });
            video.addEventListener('ended', function(){ showControls(); if(hideControlsTimeout){ clearTimeout(hideControlsTimeout); hideControlsTimeout=null; }});
          }
          function updateProgress(){ try{ if(!video || !progressFill) return; var dur = video.duration || 0; var cur = video.currentTime || 0; var progress = dur>0 ? (cur/dur)*100 : 0; progress = clamp(progress,0,100); progressFill.style.width = progress + '%'; }catch(e){} }
          var fallbackInterval = setInterval(function(){ updateProgress(); }, 250);
          function seekVideo(event){ if(!video || !video.duration) return; const progressBar = event.currentTarget; const rect = progressBar.getBoundingClientRect(); const clickX = (event.touches && event.touches[0]) ? event.touches[0].clientX - rect.left : event.clientX - rect.left; const progressBarWidth = rect.width || 1; const seekTime = (clickX / progressBarWidth) * video.duration; video.currentTime = Math.max(0, Math.min(video.duration, seekTime)); updateProgress(); showControls(); }
          function togglePlayPause(){ if(!video) return; showControls(); if(video.paused){ try{ video.muted=false; video.volume=1.0; }catch(e){} try{ if(playBtn) playBtn.style.display='flex'; }catch(e){} video.play(); } else { try{ if(playBtn) playBtn.style.display='none'; }catch(e){} video.pause(); } }
          function captureFrame() {
            try {
              if (!video) return;
              const canvas = document.createElement('canvas');
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
              const frameData = canvas.toDataURL('image/jpeg', 0.8);
              window.ReactNativeWebView.postMessage('frame:' + frameData);
            } catch(e) {
              console.error('Frame capture error:', e);
            }
          }

          window.ReactNativeWebView && window.ReactNativeWebView.postMessage('ready');
          setTimeout(function(){ try{ if(video && !video.paused){ hideControlsTimeout = setTimeout(hideControls, HIDE_DELAY); } }catch(e){} }, 800);
          window.addEventListener('unload', function(){ clearInterval(fallbackInterval); if(hideControlsTimeout) clearTimeout(hideControlsTimeout); });
        </script>
      </body>
      </html>
    `;
  };

  // Reset the queue so that a specific video is first, then lazily fetch more
  const resetWithFirstVideo = async (video: VideoItem) => {
    try {
      isLoadingRef.current = false;
      fetchedIdsRef.current.clear();
      if (video && video.id != null) fetchedIdsRef.current.add(String(video.id));
      setVideos([video]);
      setCurrentVideoIndex(0);
      setIsPlaying(false);
      // Preload the next one in background (no await)
      fetchAndAppendRandom();
    } catch (e) {
      console.warn('resetWithFirstVideo failed', e);
    }
  };

  return {
    currentVideoIndex,
    currentVideo,
  initialLoading,
    isLiked,
    isFollowing,
    isPlaying,
    likeCount,
    commentCount,
    followDebug,
    translateY,
    panResponder,
    webViewRef,
    toggleLike: toggleLikeWithApi,
    toggleFollow: toggleFollowWithApi,
    togglePlayPause,
    handleUploadPress,
    uploadVisible,
    closeUpload,
    getVideoHTML,
    onWebViewMessage,
    setCurrentVideoIndex,
    videoFrameUri,
    videos,
    preloadMore,
    fetchAndAppendRandom,
    comments,
    commentsVisible,
    commentsLoading,
    openComments,
    closeComments,
    createComment,
    likeComment,
    fetchComments,
  reloadFromStart,
  resetWithFirstVideo,
  };
}

// Default export to avoid Next.js "missing default export" warning in this folder
export default null;