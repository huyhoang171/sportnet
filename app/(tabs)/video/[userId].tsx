import VideoDetailScreen from '@/components/VideoDetailScreen';
import { useAppTheme } from '@/contexts/AppThemeContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as VideoThumbnails from 'expo-video-thumbnails';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Platform, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as apivideo from '../../../services/apivideo';
import cacheService from '../../../services/cache.service';

export default function UserProfileVideos() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0;
  const { resolvedTheme, primaryColor } = useAppTheme();
  const isDark = resolvedTheme === 'dark';
  const themePalette = useMemo(() => {
    switch (primaryColor) {
      case 'blue': return ['#4e8cff', '#6aa8ff'];
      case 'violet': return ['#8c7ae6', '#a698f0'];
      default: return ['#6bbe92', '#7ed08f'];
    }
  }, [primaryColor]);

  const userId = String(params.userId || params.userId?.toString?.());
  const name = String(params.name || 'Người dùng');
  // keep avatar undefined when the route param is missing or empty so it doesn't
  // override a real avatar value via nullish coalescing later
  const avatar = params.avatar ? String(params.avatar) : undefined;

  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState<any[]>([]);
  const [profile, setProfile] = useState<any | null>(null);
  // default to false to avoid showing incorrect UI while loading
  const [isFollowingLocal, setIsFollowingLocal] = useState<boolean>(false);
  const [myUserId, setMyUserId] = useState<number | undefined>(undefined);

  useEffect(() => {
  const load = async () => {
      setLoading(true);
      try {
    // target user being viewed
    const targetUid = Number(userId) || undefined;
    // requester: currently signed-in user
    const me = await cacheService.getUserData();
    const requesterId = me?.id != null ? Number(me.id) : undefined;
    const prof = await apivideo.getUserProfile(targetUid ?? userId, requesterId);
        if (prof) {
          setProfile(prof);
          const vids = Array.isArray(prof.videos) ? prof.videos : [];
          // generate thumbnails from video files when missing
          const enriched = await Promise.all(vids.map(async (p: any) => {
            try {
              if (!p.thumbnail && p.videoUrl) {
                const { uri } = await VideoThumbnails.getThumbnailAsync(p.videoUrl, { time: 1000 });
                p.thumbnail = uri;
              }
            } catch (e) {
              // ignore thumbnail errors
            }
            // ensure post has user info (use profile as source of truth)
            // If the incoming p.user exists but contains a generic placeholder name like 'Người dùng',
            // prefer the profile's name so the UI shows the real uploader name.
            const incoming = p.user ?? {};
            const incomingName = incoming.name;
            const hasMeaningfulName = typeof incomingName === 'string' && incomingName.trim() !== '' && incomingName !== 'Người dùng';
            // prefer a meaningful (non-empty) incoming avatar, otherwise fall back
            // to profile.avatar or the route avatar. Treat empty string as missing.
            const incomingAvatar = typeof incoming.avatar === 'string' && incoming.avatar.trim() !== '' ? incoming.avatar : undefined;
            p.user = {
              id: incoming.id ?? prof.id ?? userId,
              name: hasMeaningfulName ? incomingName : (prof.name ?? name),
              avatar: incomingAvatar ?? prof.avatar ?? avatar,
            };
            return p;
          }));
          setPosts(enriched);
          setIsFollowingLocal(!!prof.isFollowing);
        } else {
          // fallback: use searchPosts
          const list = await apivideo.searchPosts('', 100, targetUid);
          const filtered = Array.isArray(list) ? list.filter(p => String((p.user as any)?.id) === String(targetUid) || !targetUid) : [];
          const enriched = await Promise.all(filtered.map(async (p: any) => {
            try {
              if (!p.thumbnail && p.videoUrl) {
                const { uri } = await VideoThumbnails.getThumbnailAsync(p.videoUrl, { time: 1000 });
                p.thumbnail = uri;
              }
            } catch (e) {}
            // ensure post has user info fallback to route params
            const incoming = p.user ?? {};
            const incomingName = incoming.name;
            const hasMeaningfulName = typeof incomingName === 'string' && incomingName.trim() !== '' && incomingName !== 'Người dùng';
            const incomingAvatar = typeof incoming.avatar === 'string' && incoming.avatar.trim() !== '' ? incoming.avatar : undefined;
            p.user = {
              id: incoming.id ?? (targetUid ?? userId),
              name: hasMeaningfulName ? incomingName : name,
              avatar: incomingAvatar ?? avatar,
            };
            return p;
          }));
          setPosts(enriched);
        }
      } catch (e) {
        console.warn('load user posts', e);
        setPosts([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [userId]);

  useEffect(() => {
    (async () => {
      try {
        const me = await cacheService.getUserData();
        setMyUserId(me?.id != null ? Number(me.id) : undefined);
      } catch (e) {}
    })();
  }, []);

  // helper: parse various shapes into a numeric count
  const parseCount = (v: any): number => {
    if (v == null) return 0;
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
      const cleaned = v.replace(/[+,\s]/g, '').trim();
      const n = parseInt(cleaned.replace(/[^0-9]/g, ''), 10);
      return isNaN(n) ? 0 : n;
    }
    if (Array.isArray(v)) return v.length;
    if (typeof v === 'object') {
      // common patterns: { count: 1 }, { followerCount: 1 }, { followers: 1 }, { _count: { followers: 1 } }
      if (typeof v.count === 'number') return v.count;
      if (typeof v.followerCount === 'number') return v.followerCount;
      if (typeof v.followers === 'number') return v.followers;
      if (v._count && typeof v._count.followers === 'number') return v._count.followers;
      if (typeof v.length === 'number') return v.length;
      const n = Number(v);
      return isNaN(n) ? 0 : n;
    }
    return 0;
  };

  // simple formatter (1 => '1', 1200 => '1.2K')
  const formatCount = (n: any) => {
    const num = parseCount(n);
    if (num >= 1000000) return (Math.round((num / 1000000) * 10) / 10).toString().replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (Math.round((num / 1000) * 10) / 10).toString().replace(/\.0$/, '') + 'K';
    return String(num);
  };

  const [showPostModal, setShowPostModal] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);

  const mergedSelectedPost = React.useMemo(() => {
    if (!selectedPost) return null;
    const userObj = selectedPost.user ?? { id: userId, name: profile?.name ?? name, avatar: profile?.avatar ?? avatar };
    return { ...selectedPost, user: userObj };
  }, [selectedPost, profile, userId, name, avatar]);

  return (
    <View style={[styles.container, { paddingTop: topInset + 64, backgroundColor: isDark ? '#0b0c0d' : '#f4f7f5' }]}> 
      {/* top horizontal bar with back button */}
      <View style={[styles.topBar, { height: topInset + 56, paddingTop: topInset, backgroundColor: isDark ? '#0b0c0d' : '#ffffff' }] }>
        <TouchableOpacity onPress={() => router.push('/(tabs)/video')} style={styles.topBarBack}>
          <Ionicons name="chevron-back" size={22} color={themePalette[0]} />
        </TouchableOpacity>
      </View>
      <LinearGradient colors={['rgba(0,0,0,0.02)', 'transparent']} start={[0,0]} end={[0,1]} style={styles.headerWrap}>
        <View style={styles.headerCard}>
          {/* Main horizontal row: Avatar + Name + Stats + Follow Button */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {profile?.avatar ? (
              <Image source={{ uri: profile.avatar }} style={styles.avatarLarge} />
            ) : avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatarLarge} />
            ) : (
              <View style={[styles.avatarLarge, { backgroundColor: '#e6eef6' }]} />
            )}
            
            <View style={{ marginLeft: 14, flex: 1 }}>
              <Text style={[styles.nameText]}>{profile?.name ?? name}</Text>
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                <View style={{ marginRight: 18 }}>
                  <Text style={styles.countNumber}>{formatCount(profile?.followerCount ?? profile?.followers ?? 0)}</Text>
                  <Text style={styles.countLabel}>Followers</Text>
                </View>
                <View>
                  <Text style={styles.countNumber}>{formatCount(profile?.followingCount ?? profile?.following ?? 0)}</Text>
                  <Text style={styles.countLabel}>Following</Text>
                </View>
              </View>
            </View>
            
            {
              // show follow button only when viewing another user's profile
              String(userId) !== String(myUserId) ? (
                <TouchableOpacity
                  style={[styles.followBtn, { backgroundColor: isFollowingLocal ? '#ffffff' : themePalette[0] }]}
                  onPress={async () => {
                    const current = !!isFollowingLocal;
                    // optimistic UI
                    setIsFollowingLocal(!current);
                    try {
                      const cache = await import('../../../services/cache.service');
                      const user = await cache.default.getUserData();
                      const myId = user?.id ? Number(user.id) : undefined;
                      if (!myId) { setIsFollowingLocal(current); return; }
                      const target = Number(userId);
                      if (!current) await apivideo.followUser(myId, target);
                      else await apivideo.unfollowUser(myId, target);
                      // notification for follow
                      try {
                        if (!current && Number(target) !== Number(myId)) {
                          await apivideo.createNotification(Number(target), 'đã theo dõi bạn', Number(myId));
                        }
                      } catch (notifErr) {
                        console.warn('follow notification failed', notifErr);
                      }
                    } catch (e) {
                      console.warn('follow toggle failed', e);
                      // rollback
                      setIsFollowingLocal(current);
                    }
                  }}
                >
                  <Text style={{ color: isFollowingLocal ? '#111827' : '#fff', fontWeight: '700' }}>{isFollowingLocal ? 'Đang theo dõi' : 'Theo dõi'}</Text>
                </TouchableOpacity>
              ) : null
            }
          </View>
          
          {/* Story section on separate row below */}
          {profile?.story ? (
            <View style={{ marginTop: 12, paddingHorizontal: 4 }}>
              <Text style={styles.storyText}>{profile.story}</Text>
            </View>
          ) : null}
        </View>
      </LinearGradient>

      <View style={styles.tabsContainer}>
        <View style={[styles.tabBtn, { flex: 1, alignItems: 'center' }] }>
          <Text style={[styles.tabTextActive]}>Video</Text>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {loading ? (
          <ActivityIndicator size="large" color="#16a34a" style={{ marginTop: 24 }} />
        ) : posts.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="videocam" size={48} color="#9aa0a6" />
            <Text style={styles.emptyText}>Không có video nào từ người dùng này</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 12 }}>
            {posts.map(p => (
              <TouchableOpacity key={p.id} style={styles.resultItem} onPress={() => { setSelectedPost(p); setShowPostModal(true); }}>
                {p.thumbnail ? (
                  <Image source={ typeof p.thumbnail === 'string' ? { uri: p.thumbnail } : p.thumbnail } style={styles.resultThumb} />
                ) : (
                  <View style={[styles.resultThumb, { backgroundColor: '#f1f5f9' }]} />
                )}
                <View style={styles.resultMeta}>
                  <Text style={styles.resultTitle} numberOfLines={2}>{p.description ?? ''}</Text>
                  <Text style={styles.resultSubtitle}>{p.user?.name ?? ''} • {p.likes ?? '0'} likes</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
      {showPostModal && mergedSelectedPost ? (
        <VideoDetailScreen visible={showPostModal} post={mergedSelectedPost} onClose={() => { setShowPostModal(false); setSelectedPost(null); }} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerCard: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#eee' },
  avatarLarge: { width: 72, height: 72, borderRadius: 36 },
  nameText: { fontSize: 16, fontWeight: '700', color: '#1a1c1e' },
  subText: { color: '#6b7280' },
  storyText: { fontSize: 14, color: '#4b5563', lineHeight: 20, fontStyle: 'italic' },
  tabsContainer: { flexDirection: 'row', backgroundColor: '#ffffff', margin: 12, borderRadius: 12, padding: 8 },
  tabBtn: { padding: 8 },
  tabTextActive: { color: '#1a1c1e', fontWeight: '700' },
  emptyWrap: { alignItems: 'center', marginTop: 28 },
  emptyText: { color: '#94a3b8', marginTop: 12 },
  resultItem: { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 12, backgroundColor: '#fff', borderRadius: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  resultThumb: { width: 120, height: 84, borderRadius: 10, backgroundColor: '#eee', overflow: 'hidden' },
  resultMeta: { flex: 1, marginLeft: 12 },
  resultTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  resultSubtitle: { fontSize: 12, color: '#64748b', marginTop: 6 },
  headerWrap: { paddingBottom: 10, paddingTop: 8 },
  countNumber: { fontWeight: '700', fontSize: 16, color: '#0f172a' },
  countLabel: { fontSize: 12, color: '#6b7280' },
  followBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  topBar: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 30, alignItems: 'flex-start', justifyContent: 'center', paddingHorizontal: 12 },
  topBarBack: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
});
