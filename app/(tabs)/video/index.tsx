import { useColorScheme } from '@/hooks/useColorScheme';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import * as VideoThumbnails from 'expo-video-thumbnails';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { WebView } from 'react-native-webview';
import SharePostModal from '../../../components/SharePostModal';
import UserProfileScreen from '../../../components/UserProfileScreen';
import { API_BASE_URL, getUserProfileSimple } from '../../../services/api.service';
import * as apivideo from '../../../services/apivideo';
import cacheService from '../../../services/cache.service';
import CommentUI, { Comment } from './CommentUI';
import { useVideoLogic } from './useVideoLogic';

export default function VideoScreen() {
  const colorScheme = useColorScheme();
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(['kỹ thuật bóng đá', 'tennis cơ bản', 'pickleball', 'slam dunk', 'cầu lông viet nam']);
  const [trending, setTrending] = useState<string[]>(['kỹ thuật bóng đá', 'tennis cơ bản', 'pickleball', 'slam dunk', 'cầu lông việt nam']);
  const {
    currentVideo,
    currentVideoIndex,
    initialLoading,
    isLiked,
    isFollowing,
    isPlaying,
    likeCount,
    commentCount,
    translateY,
    panResponder,
    webViewRef,
    toggleLike,
    toggleFollow,
    togglePlayPause,
    handleUploadPress,
    uploadVisible,
    closeUpload,
    getVideoHTML,
    onWebViewMessage,
    reloadFromStart,
  setFirstVideo,
    comments,
    commentsLoading,
    openComments,
    closeComments,
    createComment,
    likeComment,
  } = useVideoLogic();
  const router = useRouter();
  const isFocused = useIsFocused();

  const openUserProfile = async (user: any) => {
    try {
      const uid = user?.id != null ? Number(user.id) : undefined;
      const name = user?.name ?? 'Người dùng';
      const avatar = typeof user?.avatar === 'string' ? user.avatar : undefined;

      if (!uid) {
        console.warn('No user ID provided for profile');
        return;
      }

      console.log('🔍 [Video] Opening user profile for:', { uid, name, avatar });

      // Show loading state
      setSelectedUser({
        Id: uid,
        Fullname: name,
        User_name: name,
        Avatar: avatar,
        Story: '',
        _count: { posts: 0, followers: 0, following: 0 }
      });
      setShowUserProfile(true);

      // Load full user profile with statistics
      const me = await cacheService.getUserData();
      const requesterId = me?.id != null ? Number(me.id) : undefined;

      // ✅ Use getUserProfileSimple to get complete post count (image + video)
      const profileResponse = await getUserProfileSimple(uid);

      if (profileResponse.success && profileResponse.data) {
        const profileData = profileResponse.data;

        const transformedUser = {
          Id: profileData.Id || uid,
          Fullname: profileData.Fullname || name,
          User_name: profileData.User_name || name,
          Avatar: profileData.Avatar || avatar,
          Story: profileData.Story || '',
          _count: {
            posts: profileData._count?.posts || 0, // ✅ Now includes both image and video posts
            followers: profileData._count?.followers || 0,
            following: profileData._count?.following || 0,
          },
        };

        console.log('📊 [Video] Complete user profile loaded:', transformedUser);
        setSelectedUser(transformedUser);
      }
    } catch (error) {
      console.error('❌ [Video] Error loading user profile:', error);
      // Keep the basic user info if API fails
    }
  };

  const handleCloseUserProfile = () => {
    setShowUserProfile(false);
    setSelectedUser(null);
  };

  // Pause/mute WebView video when screen is not focused (e.g. user switches tabs)
  useEffect(() => {
    try {
      if (!webViewRef || !webViewRef.current) return;
      if (!isFocused) {
        const pauseScript = `
          (function(){
            var v = document.getElementById('videoPlayer') || document.querySelector('video');
            if(v){ try { v.pause(); v.muted = true; } catch(e){} window.ReactNativeWebView.postMessage('paused'); }
          })();
          true;
        `;
        // @ts-ignore
        webViewRef.current.injectJavaScript && webViewRef.current.injectJavaScript(pauseScript);
      }
    } catch (e) {
      // swallow - non-critical
      console.warn('pause-on-blur failed', e);
    }
  }, [isFocused, webViewRef]);

  // Video data is provided by the useVideoLogic hook (which fetches from API)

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
  const [videoThumbUri, setVideoThumbUri] = useState<string | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [mutualUsers, setMutualUsers] = useState<any[]>([]);
  const [mutualLoading, setMutualLoading] = useState(false);
  const [postDescription, setPostDescription] = useState('');
  const [customTag, setCustomTag] = useState('');
  const [tags, setTags] = useState<string[]>(['Bóng đá', 'Basketball', 'Tennis', 'Cầu lông', 'Pickleball', 'Bóng chuyền', 'Bóng bàn']);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedPrivacy, setSelectedPrivacy] = useState<'public' | 'friends' | 'private'>('public');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [selectedVideoName, setSelectedVideoName] = useState<string | null>(null);
  const [selectedVideoUri, setSelectedVideoUri] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [myUserId, setMyUserId] = useState<number | undefined>(undefined);

  // ✅ User Profile Modal states
  const [showUserProfile, setShowUserProfile] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  // ✅ Function để reset toàn bộ form tạo video
  const resetVideoForm = () => {
    setPostDescription('');
    setCustomTag('');
    setSelectedTags([]);
    setSelectedPrivacy('public');
    setSelectedVideoId(null);
    setSelectedVideoName(null);
    setSelectedVideoUri(null);
    setSelectedUsers([]);
    console.log('📝 Form tạo video đã được reset');
  };

  // load logged-in user id so we can hide follow button for own posts
  useEffect(() => {
    (async () => {
      try {
        const user = await cacheService.getUserData();
        setMyUserId(user?.id != null ? Number(user.id) : undefined);
      } catch (e) {
        // ignore
      }
    })();
  }, []);

  // ✅ Reset form khi modal upload được mở
  useEffect(() => {
    if (uploadVisible) {
      resetVideoForm();
    }
  }, [uploadVisible]);

  const handlePickVideo = async () => {
    // When picking a video on iOS, try to ensure the picked file is an .mp4
    // (use ffmpeg-kit if available, otherwise fallback to copy+rename).
    const convertToMp4IfNeeded = async (uri: string | undefined, filename?: string, resolvedLocalUri?: string) => {
      try {
        if (!uri) return uri;
        // lazy require to avoid hard native dependency if not installed
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { Platform } = require('react-native');
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const FileSystem = require('expo-file-system');

        if (Platform.OS !== 'ios') {
          // no conversion needed on Android in this project
          return uri;
        }

        // If caller provided a resolved local URI (e.g. asset.localUri from ImagePicker), prefer it
        if (resolvedLocalUri) {
          uri = resolvedLocalUri;
        }

        const lower = String(uri).toLowerCase();
        if (lower.endsWith('.mp4')) return uri;

        const cacheDir = FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
        const safeUri = String(uri || '');
        const base = (filename || safeUri.split('/').pop() || 'video').replace(/\.[^/.]+$/, '');
        const out = `${cacheDir}${base}-${Date.now()}.mp4`;

        // NOTE: ffmpeg-kit native conversion is intentionally omitted here to avoid
        // requiring a native dependency at runtime which can crash on devices
        // where the native module isn't installed. If you want real transcoding
        // on-device, install and configure `ffmpeg-kit-react-native` and add a
        // guarded dynamic import here.

        // Fallback: copy the picked file to cache and rename extension to .mp4
        try {
          const info = await FileSystem.getInfoAsync(uri);
          if (info.exists) {
            await FileSystem.copyAsync({ from: uri, to: out });
            const outInfo = await FileSystem.getInfoAsync(out);
            if (outInfo.exists) return out;
          }
        } catch (err) {
          console.warn('copy fallback failed', err);
        }

        // final fallback: return original uri
        return uri;
      } catch (e) {
        console.warn('convertToMp4IfNeeded error', e);
        return uri;
      }
    };

    // ✅ Test function để kiểm tra permissions trước khi mở picker
    const testIOSPermissions = async () => {
      if (Platform.OS === 'ios') {
        try {
          console.log('Testing iOS permissions...');
          const currentPerm = await ImagePicker.getMediaLibraryPermissionsAsync();
          console.log('Current ImagePicker permission:', currentPerm);
          
          // Test MediaLibrary permissions nếu có
          try {
            const MediaLibrary = require('expo-media-library');
            const mediaPerm = await MediaLibrary.getPermissionsAsync(false, ['photo', 'video']);
            console.log('Current MediaLibrary permission:', mediaPerm);
          } catch (e) {
            console.log('MediaLibrary not available:', e);
          }
          
          return currentPerm.status === 'granted';
        } catch (e) {
          console.warn('Permission test failed:', e);
          return false;
        }
      }
      return true;
    };

    setIsPicking(true);
    try {
      // ✅ Test permissions trước cho iOS
      await testIOSPermissions();
      
      // clear current selection briefly to ensure picker can be opened again
      // (helps on iOS where reopening picker immediately can fail)
      setSelectedVideoId(null);
      setSelectedVideoUri(null);
      setSelectedVideoName(null);
      // small delay to allow UI state to settle before opening native picker
      await new Promise(res => setTimeout(res, 200));
      
      // ✅ Cải thiện xử lý permissions cho iOS
      let permissionStatus = await ImagePicker.getMediaLibraryPermissionsAsync();
      console.log('Current permission status:', permissionStatus);
      
      if (permissionStatus.status !== 'granted') {
        // ✅ Yêu cầu quyền với legacy support cho iOS
        permissionStatus = await ImagePicker.requestMediaLibraryPermissionsAsync(false);
        console.log('New permission status:', permissionStatus);
        
        if (permissionStatus.status === 'denied') {
          Alert.alert(
            'Cần cấp quyền', 
            'Vui lòng vào Cài đặt > Quyền riêng tư > Ảnh và cho phép ứng dụng truy cập ảnh/video của bạn',
            [
              { text: 'Hủy', style: 'cancel' },
              { text: 'Mở Cài đặt', onPress: () => ImagePicker.requestMediaLibraryPermissionsAsync() }
            ]
          );
          return;
        }
        
        if (permissionStatus.status !== 'granted') {
          Alert.alert('Quyền truy cập', 'Ứng dụng cần quyền truy cập thư viện để chọn video.');
          return;
        }
      }
      
      // ✅ Cấu hình picker tối ưu cho iOS
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: false,
        quality: 1,
        // ✅ Thêm cấu hình đặc biệt cho iOS
        ...(Platform.OS === 'ios' && {
          presentationStyle: ImagePicker.UIImagePickerPresentationStyle.AUTOMATIC,
          videoExportPreset: ImagePicker.VideoExportPreset.MediumQuality,
        }),
      });
      if (result.canceled) return;
      const asset = result.assets && result.assets[0];
      if (!asset?.uri) {
        Alert.alert('Lỗi', 'Không lấy được đường dẫn video.');
        return;
      }

      // If the picked asset is a PH / assets-library URI (iCloud), try to resolve
      // a local file URI via expo-media-library before proceeding. If we cannot
      // obtain a localUri after a short polling attempt, show a helpful alert.
      let resolvedLocalUriFromMedia: string | undefined = undefined;
      const uriLower = String(asset.uri).toLowerCase();
      if (uriLower.startsWith('ph:') || uriLower.startsWith('assets-library:')) {
        console.warn('Picked asset appears to be a PH/assets-library URI (iCloud):', asset);
        const assetId = (asset as any).assetId || (asset as any).id || undefined;
        if (!assetId) {
          Alert.alert('Lỗi', 'Không thể xác định asset để tải. Vui lòng lưu video về thiết bị rồi thử lại.');
          return;
        }

        try {
          // lazy require so app doesn't crash on platforms without the module
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const MediaLibrary = require('expo-media-library');

          // request permission to access media library (sometimes required to download)
          try {
            // ✅ Cải thiện xử lý MediaLibrary permissions
            const existingPerm = await MediaLibrary.getPermissionsAsync(false, ['photo', 'video']);
            console.log('MediaLibrary existing permission:', existingPerm);
            
            if (existingPerm.status !== 'granted') {
              // requestPermissionsAsync returns { status }
              const newPerm = await MediaLibrary.requestPermissionsAsync(false, ['photo', 'video']);
              console.log('MediaLibrary new permission:', newPerm);
              
              if (newPerm.status !== 'granted') {
                console.warn('MediaLibrary permission denied, trying anyway...');
              }
            }
          } catch (permErr) {
            // continue even if permission request fails; getAssetInfoAsync may still work
            console.warn('media-library permission request failed', permErr);
          }

          // poll getAssetInfoAsync for a short time until localUri appears
          const MAX_ATTEMPTS = 6;
          for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
            try {
              // getAssetInfoAsync accepts either asset object or id
              // it returns an object that may include localUri when available
              // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
              const info = await MediaLibrary.getAssetInfoAsync(assetId);
              // @ts-ignore
              if (info && info.localUri) {
                // @ts-ignore
                resolvedLocalUriFromMedia = info.localUri as string;
                break;
              }
            } catch (infoErr) {
              console.warn('getAssetInfoAsync failed (will retry)', infoErr);
            }
            // wait 1s before retrying to give Photos time to download
            // eslint-disable-next-line no-await-in-loop
            await new Promise(res => setTimeout(res, 1000));
          }

          if (!resolvedLocalUriFromMedia) {
            console.warn('Could not obtain localUri for asset after polling', assetId);
            Alert.alert(
              'Lỗi',
              'Không thể tải video từ iCloud tự động. Vui lòng mở Photos, lưu video về thiết bị (tap để tải) rồi thử lại.'
            );
            return;
          }
        } catch (err) {
          console.warn('expo-media-library not available or failed resolving asset', err);
          Alert.alert(
            'Lỗi',
            'Ứng dụng không thể truy cập thư viện để tải video tự động. Vui lòng lưu video về thiết bị rồi thử lại.'
          );
          return;
        }
      }

      // Attempt to convert to mp4 on iOS (or at least copy/rename)
      const nameGuess = asset.fileName || asset.uri.split('/').pop() || 'video';
      const assetId = (asset as any).assetId || (asset as any).id || undefined;
      // prefer any resolved localUri we obtained from MediaLibrary polling, then asset.localUri, then undefined
      const resolvedLocal = (typeof resolvedLocalUriFromMedia === 'string' && resolvedLocalUriFromMedia)
        || (asset as any).localUri
        || undefined;
      console.debug('handlePickVideo uris:', { assetUri: asset.uri, resolvedLocal, assetId });
      const finalUri = await convertToMp4IfNeeded(asset.uri, nameGuess, resolvedLocal);

      setSelectedVideoId('device');
      setSelectedVideoUri(finalUri ?? null);
      const finalName = finalUri ? finalUri.split('/').pop() : (asset.fileName || 'video.mp4');
      setSelectedVideoName(finalName ?? null);

      // OPTIONAL: enforce maximum duration (disabled by default)
      // const MAX_DURATION_SECONDS = 300; // e.g. 5 minutes
      // if (dur && dur > MAX_DURATION_SECONDS) {
      //   Alert.alert('Lỗi', `Video dài hơn ${MAX_DURATION_SECONDS} giây. Vui lòng chọn video ngắn hơn.`);
      //   // clear selection
      //   setSelectedVideoId(null);
      //   setSelectedVideoUri(null);
      //   setSelectedVideoName(null);
      //   setSelectedVideoDuration(null);
      //   return;
      // }
    } catch (e) {
      const err: any = e;
      // log full error to developer console for debugging
      console.warn('handlePickVideo error', err);
      
      // ✅ Xử lý riêng lỗi PHPhotosErrorDomain cho iOS
      if (Platform.OS === 'ios' && err?.message?.includes('PHPhotosErrorDomain')) {
        const errorCode = err.message.match(/error (\d+)/)?.[1];
        if (errorCode === '3164') {
          Alert.alert(
            'Lỗi truy cập ảnh', 
            'Không thể truy cập video này. Vui lòng:\n• Kiểm tra video có trong thư viện Photos\n• Tải video về thiết bị từ iCloud nếu cần\n• Thử chọn video khác',
            [
              { text: 'OK', style: 'default' },
              { text: 'Thử lại', onPress: () => handlePickVideo() }
            ]
          );
          return;
        }
      }
      
      // prepare a safe message to show in the alert
      let errMsg = 'Unknown error';
      if (typeof err === 'string') errMsg = err;
      else if (err && typeof err === 'object') errMsg = err.message ?? JSON.stringify(err);
      else errMsg = String(err);
      
      Alert.alert(
        'Lỗi', 
        `Không thể mở thư viện thiết bị.\n${errMsg}`,
        [
          { text: 'OK', style: 'default' },
          { text: 'Thử lại', onPress: () => handlePickVideo() }
        ]
      );
    }
    finally {
      setIsPicking(false);
    }
  };

  const handleCreatePost = async () => {
    const errors: string[] = [];
    if (!selectedVideoId) errors.push('Vui lòng chọn video từ thiết bị.');
    if (selectedTags.length === 0) errors.push('Vui lòng chọn ít nhất 1 tag.');
    if (errors.length) {
      Alert.alert('Thiếu thông tin', errors.join('\n'));
      return;
    }
    setIsUploading(true);
    try {
      const user = await cacheService.getUserData();
      const uid = Number(user?.id);
      if (!uid) {
        Alert.alert('Lỗi', 'Bạn cần đăng nhập để đăng video.');
        setIsUploading(false);
        return;
      }
      if (!selectedVideoUri) {
        Alert.alert('Lỗi', 'Không tìm thấy đường dẫn video.');
        setIsUploading(false);
        return;
      }
      const title = postDescription?.trim() || 'Video mới';
      const content = selectedTags.length ? selectedTags.map(t => `#${t.replace(/\s+/g, '')}`).join(' ') : '';
      const mode = selectedPrivacy;
      // determine filename and mime type from selectedVideoName if available
      const name = selectedVideoName || (selectedVideoUri ? selectedVideoUri.split('/').pop() : 'upload.mp4');
      const ext = String(name).split('.').pop()?.toLowerCase() || 'mp4';
      const mime = ext === 'mov' ? 'video/quicktime' : (ext === 'mp4' ? 'video/mp4' : 'video/mp4');

      const uploaded = await apivideo.uploadVideo({
        userId: uid,
        title,
        content,
        mode,
        file: { uri: selectedVideoUri, name: name, type: mime },
      });
      try {
        // If API returned the created post payload, map and set it as first video
        if (uploaded) {
          const mapped = (apivideo as any).mapApiToVideoItemAsync ? await (apivideo as any).mapApiToVideoItemAsync(uploaded) : null;
          if (mapped && (mapped as any).id) {
            // Enrich with current user's name and avatar because upload response lacks them
            try {
              const fallbackName = (user as any)?.fullname || (user as any)?.username || 'Bạn';
              const fallbackAvatarRaw = (user as any)?.avatar as string | undefined;
              const fallbackAvatar = fallbackAvatarRaw
                ? (fallbackAvatarRaw.startsWith('http') ? fallbackAvatarRaw : (API_BASE_URL + fallbackAvatarRaw))
                : undefined;
              (mapped as any).user = {
                ...(mapped as any).user,
                id: (mapped as any).user?.id ?? uid,
                name: (mapped as any).user?.name || fallbackName,
                avatar: (mapped as any).user?.avatar || fallbackAvatar,
              };
            } catch(_) {}
            // use hook helper to set this as the first video and select it
            // setFirstVideo is exposed by useVideoLogic
            // @ts-ignore
            setFirstVideo && setFirstVideo(mapped as any);
          } else {
            // Fallback: try fetching my profile videos and select the first
            try {
              const myProfile = await (apivideo as any).getUserProfile?.(uid);
              const firstVideo = myProfile?.videos && myProfile.videos.length > 0 ? myProfile.videos[0] : null;
              if (firstVideo) {
                // @ts-ignore
                setFirstVideo && setFirstVideo(firstVideo);
              } else {
                await reloadFromStart();
              }
            } catch (pfErr) {
              await reloadFromStart();
            }
          }
        } else {
          // Try profile fallback when nothing returned
          try {
            const myProfile = await (apivideo as any).getUserProfile?.(uid);
            const firstVideo = myProfile?.videos && myProfile.videos.length > 0 ? myProfile.videos[0] : null;
            if (firstVideo) {
              // @ts-ignore
              setFirstVideo && setFirstVideo(firstVideo);
            } else {
              await reloadFromStart();
            }
          } catch (pfErr) {
            await reloadFromStart();
          }
        }
      } catch (mapErr) {
        console.warn('post-upload mapping failed', mapErr);
      }
      Alert.alert('Thành công', 'Đăng video thành công.');
      resetVideoForm();
      closeUpload();
    } catch (e: any) {
      Alert.alert('Lỗi', 'Tải lên thất bại. Vui lòng thử lại.');
    } finally {
      setIsUploading(false);
    }
  };

  // duration formatting removed per request

  const shareUsers = [
    { id: 'NVA', name: 'Nguyễn Văn A', status: 'Đang hoạt động', avatar: 'NY' },
    { id: 'TTB', name: 'Trần Thị B', status: 'Hoạt động 2h trước', avatar: 'TT' },
    { id: 'LMC', name: 'Lê Minh C', status: 'Đang hoạt động', avatar: 'LM' },
    { id: 'PDD', name: 'Phan Đức D', status: 'Hoạt động 2h trước', avatar: 'PD' },
    { id: 'HME', name: 'Hoàng Mai E', status: 'Đang hoạt động', avatar: 'HM' },
  ];

  const handleOpenComments = () => {
    // fetch via hook and open
    (async () => {
      // call openComments without passing id so the hook uses its current index
      // (avoids passing a possibly-stale currentVideo prop from the component)
      const normalized = await openComments();
      // openComments now returns normalized array
      const list = Array.isArray(normalized) ? normalized : (comments || []);
      setCommentsList(list as any);
      setCommentsVisible(true);
    })();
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
    // attempt server create using logged-in user
    (async () => {
      try {
        const user = await cacheService.getUserData();
        const uid = user?.id;
        if (uid && currentVideo?.id) {
          await createComment(currentVideo.id, uid as number, text, replyToId ? Number(replyToId) : undefined);
          // reload comments using hook's current index and get normalized list
          const updated = await openComments();
          setCommentsList(Array.isArray(updated) ? updated : commentsList);
        }
      } catch (err: any) {
        console.warn('submit comment failed', err);
      }
    })();
  };

  const handleLikeComment = async (id: string) => {
    // optimistic UI update for both root comments and nested replies
    const toggleNode = (node: Comment): Comment => {
      if (node.id === id) {
        const currentLikes = Number(node.likes || 0);
        const nowLiked = !node.liked;
        return {
          ...node,
          liked: nowLiked,
          likes: nowLiked ? currentLikes + 1 : Math.max(0, currentLikes - 1),
        };
      }
      if (node.replies && node.replies.length) {
        return { ...node, replies: node.replies.map(toggleNode) };
      }
      return node;
    };

    setCommentsList(prev => prev.map(toggleNode));

    try {
      const user = await cacheService.getUserData();
      if (!user?.id) {
        console.warn('No user id available for likeComment');
        return;
      }
      await likeComment(id);
    } catch (err: any) {

      // Optional: could refetch comments to ensure consistency
    }
  };

  const handleReplyComment = (id: string) => {

  };

  const handleBlockAuthor = async () => {
    if (!currentVideo || !currentVideo.user || !currentVideo.user.id) {
      Alert.alert('Lỗi', 'Không tìm thấy thông tin tác giả.');
      return;
    }
    Alert.alert(
      'Chặn tác giả',
      'Bạn có chắc muốn chặn tác giả này? Bạn sẽ không thấy video từ tác giả này nữa.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Chặn',
          style: 'destructive',
          onPress: async () => {
            try {
              const user = await cacheService.getUserData();
              const uid = Number(user?.id);
              if (!uid) {
                Alert.alert('Vui lòng đăng nhập', 'Bạn cần đăng nhập để chặn người dùng.');
                return;
              }

              // Prevent blocking yourself
              if (Number(currentVideo.user.id) === uid) {
                Alert.alert('Không thể chặn', 'Bạn không thể chặn chính mình.');
                setMoreVisible(false);
                return;
              }

              await apivideo.blockUser(uid, Number(currentVideo.user.id));
              Alert.alert('Đã chặn', 'Tác giả đã bị chặn.');
              setMoreVisible(false);
            } catch (err: any) {
              console.warn('block error', err);
              Alert.alert('Lỗi', 'Không thể chặn tác giả. Vui lòng thử lại.');
            }
          },
        },
      ]
    );
  };

  // currentVideo comes from the hook and is fetched from API
  // If the current video doesn't have a playable URL, treat it as missing
  // so we show the "no videos" message instead of an empty player.
  const effectiveVideo = currentVideo && (currentVideo as any).videoUrl ? currentVideo : null;

  const videoHTML = effectiveVideo ? getVideoHTML(effectiveVideo as any) : '';

  if (initialLoading && !effectiveVideo) {
    return (
      <View style={styles.container}>
        <ActivityIndicator style={{ marginTop: 100 }} size="large" color="#4CAF50" />
        <Text style={styles.errorText}>Đang tải video...</Text>
      </View>
    );
  }
  if (!effectiveVideo) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Không có video nào</Text>
        <TouchableOpacity style={styles.reloadButton} onPress={reloadFromStart}>
          <Text style={styles.reloadButtonText}>Tải lại</Text>
        </TouchableOpacity>
        {/* Create Video button shown when there are no videos */}
        <TouchableOpacity
          style={[styles.reloadButton, { backgroundColor: '#34a853', marginTop: 10 }]}
          onPress={handleUploadPress}
        >
          <Text style={styles.reloadButtonText}>Tạo video</Text>
        </TouchableOpacity>
        {/* Mount the upload/create modal here as well so it appears immediately even when there are no videos */}
        <Modal visible={uploadVisible} transparent animationType="slide" onRequestClose={closeUpload}>
          <View style={styles.modalOverlay}>
            <View style={styles.createSheet}>
              <View style={styles.createHeader}>
                <Text style={styles.createTitle}>Tạo Video</Text>
                <View style={styles.headerActions}>
                  <Pressable 
                    onPress={resetVideoForm} 
                    style={styles.resetButton}
                    disabled={isUploading}
                  >
                    <Ionicons name="refresh" size={20} color="#6b7280" />
                    <Text style={styles.resetText}>Reset</Text>
                  </Pressable>
                  <Pressable onPress={closeUpload} style={styles.closeButton}>
                    <Ionicons name="close" size={24} color="#000" />
                  </Pressable>
                </View>
              </View>
              <ScrollView contentContainerStyle={styles.createContent} showsVerticalScrollIndicator={false}>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Mô tả video</Text>
                  <TextInput
                    placeholder="Mô tả video của bạn..."
                    placeholderTextColor="#9aa0a6"
                    multiline
                    value={postDescription}
                    onChangeText={setPostDescription}
                    style={styles.textArea}
                    editable={!isUploading}
                  />
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Chọn video</Text>
                  <Pressable onPress={handlePickVideo} style={[styles.videoPickItem, selectedVideoId && styles.videoPickItemSelected]} disabled={isUploading}>
                    <View style={styles.videoPickIconWrap}>
                      <Ionicons name="videocam" size={20} color="#fff" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.videoPickTitle}>{selectedVideoName ?? 'Chọn video từ thiết bị'}</Text>
                    </View>
                  </Pressable>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Môn thể thao & Tags</Text>
                  <View style={styles.tagsWrap}>
                    {tags.map(t => {
                      const isSelected = selectedTags.includes(t);
                      return (
                        <Pressable
                          key={t}
                          onPress={() => { if (!isUploading) { setSelectedTags(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]); } }}
                          style={[styles.tagChip, isSelected && styles.tagChipSelected]}
                          disabled={isUploading}
                        >
                          <Text style={[styles.tagText, isSelected && styles.tagTextSelected]}>{t}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.addTagRow}>
                    <TextInput
                      placeholder="Thêm tag tùy chỉnh..."
                      placeholderTextColor="#9aa0a6"
                      value={customTag}
                      onChangeText={setCustomTag}
                      style={[styles.input, { flex: 1 }]}
                      editable={!isUploading}
                    />
                    <TouchableOpacity style={styles.addTagBtn} onPress={() => { if (customTag.trim() && !isUploading) { const t = customTag.trim(); setTags(prev => prev.includes(t) ? prev : [t, ...prev]); setCustomTag(''); } }} disabled={isUploading}>
                      <Text style={styles.addTagBtnText}>Thêm</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Quyền riêng tư</Text>
                  {[
                    { key: 'public', title: 'Công khai', desc: 'Mọi người có thể xem' },
                    { key: 'friends', title: 'Bạn bè', desc: 'Chỉ bạn bè có thể xem' },
                    { key: 'private', title: 'Riêng tư', desc: 'Chỉ mình bạn có thể xem' },
                  ].map(opt => (
                    <Pressable key={opt.key} onPress={() => !isUploading && setSelectedPrivacy(opt.key as any)} style={[styles.privacyRow, selectedPrivacy === opt.key && styles.privacySelected]} disabled={isUploading}>
                      <View style={styles.privacyRadio}>
                        {selectedPrivacy === opt.key ? <View style={styles.radioDot} /> : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.privacyTitle}>{opt.title}</Text>
                        <Text style={styles.privacyDesc}>{opt.desc}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              {isUploading && (
                <View style={styles.uploadingOverlay}>
                  <View style={styles.uploadingContent}>
                    <ActivityIndicator size="large" color="#34a853" />
                    <Text style={styles.uploadingText}>Đang tải lên video...</Text>
                    <Text style={styles.uploadingSubtext}>Vui lòng đợi trong giây lát</Text>
                  </View>
                </View>
              )}
              <View style={styles.createFooter}>
                <TouchableOpacity
                  onPress={handleCreatePost}
                  disabled={!selectedVideoId || selectedTags.length === 0 || isUploading}
                  style={[styles.createButton, (!selectedVideoId || selectedTags.length === 0 || isUploading) && styles.createButtonDisabled]}
                >
                  {isUploading ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={styles.createButtonText}>Tạo</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Picking spinner while processing selected video */}
        <Modal visible={isPicking} transparent animationType="none">
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ padding: 20, backgroundColor: '#fff', borderRadius: 8, alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#34a853" />
              <Text style={{ marginTop: 12 }}>Đang xử lý video...</Text>
            </View>
          </View>
        </Modal>
      </View>
    );
  }
  const thumbnailSource = thumbError
    ? require('../../../assets/images/partial-react-logo.png')
    : (effectiveVideo.thumbnail
      ? (typeof effectiveVideo.thumbnail === 'string' ? { uri: effectiveVideo.thumbnail } : effectiveVideo.thumbnail)
      : require('../../../assets/images/partial-react-logo.png'));

  const renderVideoPlayer = () => (
    <View style={styles.videoContainer}>
      <WebView
        key={`video-${currentVideoIndex}-${(effectiveVideo as any)?.id ?? ''}`}
        ref={webViewRef}
        source={{ html: videoHTML }}
        style={styles.videoPlayer}
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        mixedContentMode="always"
        allowingReadAccessToURL="*"
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        scrollEnabled={false}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onMessage={onWebViewMessage}
        onError={(e) => { }}
      />
    </View>
  );

  const renderUserInfo = () => (
    <View style={styles.userInfoContainer}>
      <View style={styles.userRow}>
        <TouchableOpacity onPress={() => openUserProfile(effectiveVideo.user)}>
          <Image
            source={
              typeof effectiveVideo.user.avatar === 'string'
                ? { uri: effectiveVideo.user.avatar }
                : effectiveVideo.user.avatar
            }
            style={styles.userAvatar}
          />
        </TouchableOpacity>
        <View style={styles.userDetails}>
          <View style={styles.userNameRow}>
            <TouchableOpacity onPress={() => openUserProfile(effectiveVideo.user)}>
              <Text style={styles.userName}>{effectiveVideo.user.name}</Text>
            </TouchableOpacity>
            {effectiveVideo.user.verified && (
              <Ionicons name="checkmark-circle" size={16} color="#1DA1F2" />
            )}
          </View>
          {
            String(effectiveVideo.user?.id) !== String(myUserId) ? (
              <TouchableOpacity
                style={[styles.followButton, isFollowing && styles.followingButton]}
                onPress={toggleFollow}
              >
                <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>
                  {isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
                </Text>
              </TouchableOpacity>
            ) : null
          }
        </View>
      </View>

      <View style={styles.descriptionContainer}>
        <Text style={styles.description}>{effectiveVideo.description}</Text>

        {effectiveVideo.hashtag ? (
          <Text style={styles.hashtagText}>{effectiveVideo.hashtag}</Text>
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
        <Text style={styles.actionButtonText}>{likeCount}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={handleOpenComments}>
        <View style={styles.iconCircle}>
          <Ionicons name="chatbubble-outline" size={26} color="white" />
        </View>
        <Text style={styles.actionButtonText}>{commentCount}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={openShareModal}>
        <View style={styles.iconCircle}>
          <Ionicons name="share-outline" size={24} color="white" />
        </View>
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={() => setMoreVisible(true)}>
        <View style={styles.iconCircle}>
          <Ionicons name="ellipsis-vertical" size={20} color="white" />
        </View>
      </TouchableOpacity>
    </View>
  );

  const openShareModal = async () => {
    // show modal immediately
    setShareVisible(true);
    setVideoThumbUri(null);
    setThumbError(false);

    // On Android, skip client-side thumbnail generation to avoid native crashes
    // if (Platform.OS === 'android') {
    //   const serverThumb = (effectiveVideo as any)?.thumbnail;
    //   if (typeof serverThumb === 'string' && serverThumb) {
    //     setVideoThumbUri(serverThumb);
    //   }
    // } else {
    // iOS: try generating a 1s thumbnail
    try {
      const videoUri = (effectiveVideo as any)?.videoUrl ?? currentVideo?.videoUrl;
      if (videoUri) {
        const { uri } = await VideoThumbnails.getThumbnailAsync(videoUri, { time: 1000 });
        setVideoThumbUri(uri);
      }
    } catch (err) {
      console.warn('generate video thumbnail failed', err);
      setThumbError(true);
    }
    // }

    // fetch mutual-following users (limit 2) for share recipients
    try {
      const u = myUserId;
      if (u) {
        setMutualLoading(true);
        const list = await apivideo.getMutualFollowing(u, 2);
        setMutualUsers(Array.isArray(list) ? list : []);
      }
    } catch (e) {
      console.warn('fetch mutual following failed', e);
      setMutualUsers([]);
    } finally {
      setMutualLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Animated.View
        style={[styles.videoWrapper, { transform: [{ translateY }] }]}
        {...panResponder.panHandlers}
      >
        {renderVideoPlayer()}

        <View style={styles.contentOverlay} pointerEvents="box-none">
          <View style={styles.contentContainer}>
            {/* render user info using effectiveVideo */}
            {renderUserInfo()}
            {renderActionButtons()}
          </View>
        </View>

        <TouchableOpacity style={styles.uploadButton} onPress={handleUploadPress} activeOpacity={0.85}>
          <View style={styles.uploadInner}>
            <View style={styles.uploadGradient}>
              <Ionicons name="add" size={28} color="white" />
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.topNavigation}>
          <View style={styles.topNavBlur}>
          </View>
          <View style={styles.topNavActions}>
            <TouchableOpacity onPress={() => router.push('/(tabs)/video/search')} style={styles.searchButton}>
              <Ionicons name="search" size={22} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>

      {/* Create/Upload modal */}
      <Modal visible={uploadVisible} transparent animationType="slide" onRequestClose={closeUpload}>
        <View style={styles.modalOverlay}>
          <View style={styles.createSheet}>
            <View style={styles.createHeader}>
              <Text style={styles.createTitle}>Tạo Video</Text>
              <View style={styles.headerActions}>
                {/* ✅ Nút reset form */}
                <Pressable 
                  onPress={resetVideoForm} 
                  style={styles.resetButton}
                  disabled={isUploading}
                >
                  <Ionicons name="refresh" size={20} color="#6b7280" />
                  <Text style={styles.resetText}>Reset</Text>
                </Pressable>
                <Pressable onPress={closeUpload} style={styles.closeButton}>
                  <Ionicons name="close" size={24} color="#000" />
                </Pressable>
              </View>
            </View>
            <ScrollView contentContainerStyle={styles.createContent} showsVerticalScrollIndicator={false}>
              {/* Mô tả */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Mô tả video</Text>
                <TextInput
                  placeholder="Mô tả video của bạn..."
                  placeholderTextColor="#9aa0a6"
                  multiline
                  value={postDescription}
                  onChangeText={setPostDescription}
                  style={styles.textArea}
                  editable={!isUploading}
                />
              </View>

              {/* Chọn video */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Chọn video</Text>
                <Pressable onPress={handlePickVideo} style={[styles.videoPickItem, selectedVideoId && styles.videoPickItemSelected]} disabled={isUploading}>
                  <View style={styles.videoPickIconWrap}>
                    <Ionicons name="videocam" size={20} color="#fff" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.videoPickTitle}>{selectedVideoName ?? 'Chọn video từ thiết bị'}</Text>
                  </View>
                </Pressable>
                {/* ✅ Thêm hướng dẫn cho iOS */}
                {/* {Platform.OS === 'ios' && (
                  <Text style={styles.iosHint}>
                    💡 Lưu ý: Nếu gặp lỗi, hãy đảm bảo video đã được tải về thiết bị từ iCloud Photos
                  </Text>
                )} */}
              </View>

              {/* Môn thể thao & Tags */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Môn thể thao & Tags</Text>
                <View style={styles.tagsWrap}>
                  {tags.map(t => {
                    const isSelected = selectedTags.includes(t);
                    return (
                      <Pressable
                        key={t}
                        onPress={() => {
                          if (!isUploading) {
                            setSelectedTags(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
                          }
                        }}
                        style={[styles.tagChip, isSelected && styles.tagChipSelected]}
                        disabled={isUploading}
                      >
                        <Text style={[styles.tagText, isSelected && styles.tagTextSelected]}>{t}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={styles.addTagRow}>
                  <TextInput
                    placeholder="Thêm tag tùy chỉnh..."
                    placeholderTextColor="#9aa0a6"
                    value={customTag}
                    onChangeText={setCustomTag}
                    style={[styles.input, { flex: 1 }]}
                    editable={!isUploading}
                  />
                  <TouchableOpacity style={styles.addTagBtn} onPress={() => { if (customTag.trim() && !isUploading) { const t = customTag.trim(); setTags(prev => prev.includes(t) ? prev : [t, ...prev]); setCustomTag(''); } }} disabled={isUploading}>
                    <Text style={styles.addTagBtnText}>Thêm</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Quyền riêng tư */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Quyền riêng tư</Text>
                {[
                  { key: 'public', title: 'Công khai', desc: 'Mọi người có thể xem' },
                  { key: 'friends', title: 'Bạn bè', desc: 'Chỉ bạn bè có thể xem' },
                  { key: 'private', title: 'Riêng tư', desc: 'Chỉ mình bạn có thể xem' },
                ].map(opt => (
                  <Pressable key={opt.key} onPress={() => !isUploading && setSelectedPrivacy(opt.key as any)} style={[styles.privacyRow, selectedPrivacy === opt.key && styles.privacySelected]} disabled={isUploading}>
                    <View style={styles.privacyRadio}>
                      {selectedPrivacy === opt.key ? <View style={styles.radioDot} /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.privacyTitle}>{opt.title}</Text>
                      <Text style={styles.privacyDesc}>{opt.desc}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
            {isUploading && (
              <View style={styles.uploadingOverlay}>
                <View style={styles.uploadingContent}>
                  <ActivityIndicator size="large" color="#34a853" />
                  <Text style={styles.uploadingText}>Đang tải lên video...</Text>
                  <Text style={styles.uploadingSubtext}>Vui lòng đợi trong giây lát</Text>
                </View>
              </View>
            )}
            <View style={styles.createFooter}>
              <TouchableOpacity
                onPress={handleCreatePost}
                disabled={!selectedVideoId || selectedTags.length === 0 || isUploading}
                style={[styles.createButton, (!selectedVideoId || selectedTags.length === 0 || isUploading) && styles.createButtonDisabled]}
              >
                {isUploading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.createButtonText}>Tạo</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Picking spinner */}
      <Modal visible={isPicking} transparent animationType="none">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ padding: 20, backgroundColor: '#fff', borderRadius: 8, alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#34a853" />
            <Text style={{ marginTop: 12 }}>Đang xử lý video...</Text>
          </View>
        </View>
      </Modal>

      {/* Share modal (use centralized SharePostModal for consistency with VideoDetailScreen) */}
      <SharePostModal
        visible={shareVisible}
        onClose={() => {
          setShareVisible(false);
          setVideoThumbUri(null);
          setSelectedUsers([]);
        }}
        post={{
          id: String(((currentVideo as any)?.id ?? (currentVideo as any)?.Id ?? '')),
          title: (currentVideo as any)?.description ?? (currentVideo as any)?.Title ?? 'Video thể thao',
          author: currentVideo?.user?.name ?? 'Người dùng',
          avatar: currentVideo?.user?.avatar ?? thumbnailSource?.uri ?? '',
          image: videoThumbUri ?? (typeof (effectiveVideo as any)?.thumbnail === 'string' ? (effectiveVideo as any).thumbnail : undefined),
          videoUrl: (currentVideo as any)?.videoUrl ?? (currentVideo as any)?.Video ?? undefined,
          postType: 'video',
        }}
      />


      {/* More modal */}
      <Modal visible={moreVisible} transparent animationType="fade" onRequestClose={() => setMoreVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setMoreVisible(false)}>
          <View style={styles.modalContent}>
            {/* (removed floating + button) */}

            {/* Options list */}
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

            <Pressable style={styles.modalOptionRow} onPress={() => { /* Sao chép liên kết */ setMoreVisible(false); }}>
              <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(52,168,83,0.12)' }]}>
                <Ionicons name="link" size={20} color="#34a853" />
              </View>
              <View style={styles.optionTextWrap}>
                <Text style={styles.optionTitle}>Sao chép liên kết</Text>
                <Text style={styles.optionSubtitle}>Chia sẻ video này</Text>
              </View>
            </Pressable>

            <Pressable style={styles.blockAction} onPress={handleBlockAuthor}>
              <View style={styles.blockInner}>
                <View style={[styles.optionIconWrap, { backgroundColor: 'rgba(255,48,64,0.08)', marginRight: 10 }]}>
                  <Ionicons name="close-circle" size={20} color="#FF3040" />
                </View>
                <Text style={styles.blockTitle}>Chặn trang này</Text>
              </View>
              <Text style={styles.blockSubtitle}>Không hiển thị video từ tác giả</Text>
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

      {/* Search modal */}
      <Modal visible={searchVisible} transparent animationType="slide" onRequestClose={() => setSearchVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.searchSheet}>
            <View style={styles.searchHeader}>
              <View style={styles.searchInputWrap}>
                <Ionicons name="search" size={18} color="#6b7280" style={{ marginRight: 8 }} />
                <TextInput
                  placeholder="Tìm kiếm video, người dùng, giải đấu..."
                  placeholderTextColor="#94a3b8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={styles.searchInput}
                  autoFocus
                />
                {searchQuery.length > 0 ? (
                  <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 6 }}>
                    <Ionicons name="close" size={16} color="#6b7280" />
                  </TouchableOpacity>
                ) : null}
              </View>
              <TouchableOpacity onPress={() => setSearchVisible(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.searchContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.sectionTitleSmall}>Tìm kiếm gần đây</Text>
              {recentSearches.map(s => (
                <View key={s} style={styles.recentRow}>
                  <Text style={styles.recentText}>{s}</Text>
                  <TouchableOpacity onPress={() => setRecentSearches(prev => prev.filter(x => x !== s))}>
                    <Ionicons name="close" size={18} color="#9aa0a6" />
                  </TouchableOpacity>
                </View>
              ))}

              <Text style={[styles.sectionTitleSmall, { marginTop: 18 }]}>Xu hướng tìm kiếm</Text>
              <View style={styles.trendingWrap}>
                {trending.map(t => (
                  <TouchableOpacity key={t} style={styles.trendChip} onPress={() => { setSearchQuery(t); }}>
                    <Text style={styles.trendText}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* User Profile Modal */}
      {selectedUser && (
        <UserProfileScreen
          visible={showUserProfile}
          onClose={handleCloseUserProfile}
          user={selectedUser}
          defaultTab="video" // ✅ Mặc định hiển thị tab video
        />
      )}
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
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '92%',
    width: '100%',
    position: 'absolute',
    bottom: 0,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  createSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '94%',
    width: '100%',
    position: 'absolute',
    bottom: 0,
  },
  createHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  createTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1b4332',
  },
  createContent: {
    padding: 12,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 12,
    marginBottom: 12,
  },
  cardTitle: {
    color: '#1b4332',
    fontWeight: '700',
    marginBottom: 8,
  },
  textArea: {
    minHeight: 90,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 12,
    color: '#111',
    textAlignVertical: 'top',
    backgroundColor: '#fafafa',
  },
  videoPickItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#fff',
  },
  videoPickItemSelected: {
    borderColor: '#34a853',
    backgroundColor: '#f0fdf4',
  },
  videoPickIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#8b5cf6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  videoPickTitle: {
    color: '#111',
    fontWeight: '600',
    marginBottom: 4,
  },
  videoPickMeta: {
    color: '#6b7280',
    fontSize: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: '#111',
    backgroundColor: '#fafafa',
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#eef2ff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e0e7ff',
    marginRight: 6,
    marginBottom: 6,
  },
  tagChipSelected: {
    backgroundColor: '#dcfce7',
    borderColor: '#86efac',
  },
  tagText: {
    color: '#1e293b',
    fontSize: 12,
    fontWeight: '600',
  },
  tagTextSelected: {
    color: '#166534',
  },
  addTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addTagBtn: {
    backgroundColor: '#34a853',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    marginLeft: 10,
  },
  addTagBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#fff',
  },
  privacySelected: {
    borderColor: '#34a853',
    backgroundColor: '#f0fdf4',
  },
  privacyRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#34a853',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#34a853',
  },
  privacyTitle: {
    color: '#111',
    fontWeight: '700',
    marginBottom: 2,
  },
  privacyDesc: {
    color: '#6b7280',
    fontSize: 12,
  },
  reloadButton: {
    marginTop: 12,
    alignSelf: 'center',
    backgroundColor: '#1E90FF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  reloadButtonText: {
    color: 'white',
    fontWeight: '700',
  },
  createFooter: {
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.06)',
    backgroundColor: '#fff',
  },
  createButton: {
    backgroundColor: '#34a853',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  createButtonDisabled: {
    backgroundColor: '#a7f3d0',
  },
  createButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  uploadingContent: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  uploadingText: {
    color: '#111',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 15,
  },
  uploadingSubtext: {
    color: '#6b7280',
    fontSize: 14,
    marginTop: 5,
  },
  shareHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
    backgroundColor: '#fff',
  },

  shareHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  shareTitle: {
    color: '#1f2937',
    fontSize: 18,
    fontWeight: '700',
  },

  closeButton: {
    padding: 4,
  },

  closeButtonContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },

  videoPreviewContainer: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
    backgroundColor: '#fff',
  },

  videoThumbnailContainer: {
    position: 'relative',
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f3f4f6',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },

  videoThumbnail: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f0f0f0',
  },

  playIconOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 48,
    height: 48,
    marginTop: -24,
    marginLeft: -24,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },

  videoInfo: {
    flex: 1,
    marginLeft: 16,
    justifyContent: 'flex-start',
    paddingVertical: 4,
  },

  videoTitle: {
    color: '#1f2937',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    lineHeight: 22,
  },

  videoAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  videoAuthor: {
    color: '#6b7280',
    fontSize: 14,
    marginLeft: 6,
    fontWeight: '500',
  },

  videoStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },

  videoStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  videoStatText: {
    color: '#6b7280',
    fontSize: 13,
    fontWeight: '500',
  },

  shareSection: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    backgroundColor: '#fff',
  },

  sectionTitle: {
    color: '#1f2937',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },

  usersList: {
    flex: 1,
    paddingBottom: 20,
  },

  // New improved user card styles
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginHorizontal: 4,
    marginVertical: 6,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },

  userCardSelected: {
    backgroundColor: '#f0fdf4',
    borderColor: '#34a853',
    borderWidth: 2,
    ...Platform.select({
      ios: {
        shadowColor: '#34a853',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },

  shareUserAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },

  shareUserAvatarSelected: {
    borderColor: '#34a853',
    backgroundColor: '#dcfce7',
  },

  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },

  userAvatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },

  userAvatarTextSelected: {
    color: '#166534',
  },

  userInfo: {
    marginLeft: 12,
    flex: 1,
  },

  shareUserName: {
    color: '#1f2937',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },

  shareUserNameSelected: {
    color: '#166534',
  },

  userStatus: {
    fontSize: 13,
    color: '#6b7280',
  },

  checkboxContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#d1d5db',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },

  checkboxSelected: {
    backgroundColor: '#34a853',
    borderColor: '#34a853',
  },

  // Loading state styles
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },

  loadingText: {
    marginLeft: 12,
    fontSize: 14,
    color: '#6b7280',
  },

  // Empty state styles
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },

  emptyText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
  },

  emptySubtext: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },

  shareActions: {
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.06)',
    backgroundColor: '#fafafa',
  },

  selectedUsersPreview: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },

  selectedUsersText: {
    color: '#166534',
    fontSize: 14,
    fontWeight: '600',
  },

  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#34a853',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#34a853',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },

  shareButtonDisabled: {
    backgroundColor: '#f3f4f6',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },

  shareButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },

  shareButtonTextDisabled: {
    color: '#9ca3af',
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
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
    backgroundColor: 'rgba(97, 97, 97, 0.77)',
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
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  uploadGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#6bbe92',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.3)',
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
  /* New styles for expanded options UI */
  modalOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  optionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
  },
  topNavActions: {
    position: 'absolute',
    right: 14,
    top: Platform.OS === 'ios' ? 92 : 46,
  },
  searchSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '90%',
    width: '100%',
    position: 'absolute',
    bottom: 0,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
  },
  cancelBtn: {
    marginLeft: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  cancelText: {
    color: '#1e293b',
    fontWeight: '600',
  },
  searchContent: {
    padding: 12,
  },
  sectionTitleSmall: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.04)',
  },
  recentText: {
    color: '#334155',
    fontSize: 14,
  },
  trendingWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  trendChip: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  trendText: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '600',
  },
  optionSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  blockAction: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  blockInner: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 6,
  },
  blockTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FF3040',
  },
  blockSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginLeft: 56, // align subtitle with other option text
  },
  // ✅ Style cho iOS hint
  iosHint: {
    fontSize: 12,
    color: '#6b7280',
    fontStyle: 'italic',
    marginTop: 8,
    paddingHorizontal: 4,
    lineHeight: 16,
  },
  // ✅ Styles cho header actions và reset button
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    gap: 4,
  },
  resetText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '600',
  },
});