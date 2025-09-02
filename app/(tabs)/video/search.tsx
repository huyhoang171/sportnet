import VideoDetailScreen from '@/components/VideoDetailScreen';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as VideoThumbnails from 'expo-video-thumbnails';
import React, { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as apivideo from '../../../services/apivideo';
import cacheService from '../../../services/cache.service';

export default function VideoSearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>(['kỹ thuật bóng đá','tennis cơ bản','pickleball','slam dunk','cầu lông viet nam']);
  const [trending] = useState<string[]>(['kỹ thuật bóng đá','tennis cơ bản','pickleball','slam dunk','cầu lông việt nam']);
  const [activeTab, setActiveTab] = useState<'video'|'users'>('video');
  const [searchedQuery, setSearchedQuery] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [postResults, setPostResults] = useState<any[]>([]);
  const [userResults, setUserResults] = useState<any[]>([]);
  const [showPostModal, setShowPostModal] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);

  const onSubmitSearch = () => {
    const trimmed = query.trim();
    if (!trimmed) return setSearchedQuery(null);
    performSearch(trimmed);
    setSearchedQuery(trimmed || null);
    if (trimmed.length > 0 && !recent.includes(trimmed)) {
      setRecent(prev => [trimmed, ...prev].slice(0, 10));
    }
  };

  const performSearch = async (term: string) => {
    setLoading(true);
    try {
      const user = await cacheService.getUserData();
      const uid = user?.id != null ? Number(user.id) : undefined;
      const [posts, users] = await Promise.all([
        apivideo.searchPosts(term, 50, uid),
        apivideo.searchUsers(term, 50, uid),
      ]);
      // attempt to generate cropped thumbnails for posts
      const enriched = Array.isArray(posts) ? await Promise.all(posts.map(async (p: any) => {
        try {
          const videoUri = p.videoUrl;
          if (videoUri) {
            const { uri, width, height } = await VideoThumbnails.getThumbnailAsync(videoUri, { time: 1000 });
            // use extracted frame as thumbnail; cropping requires expo-image-manipulator and is optional
            p.thumbnail = uri;
            return p;
          }
        } catch (e) {
          // ignore thumbnail errors
        }
        return p;
      })) : [];
      setPostResults(enriched || []);
      setUserResults(users || []);
    } catch (err) {
      console.warn('search error', err);
      setPostResults([]);
      setUserResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.inputWrap}>
          <Ionicons name="search" size={18} color="#6b7280" style={{ marginRight: 8 }} />
          <TextInput
            placeholder="Tìm kiếm video, người dùng..."
            placeholderTextColor="#94a3b8"
            value={query}
            onChangeText={setQuery}
            style={styles.input}
            autoFocus
            returnKeyType="search"
            onSubmitEditing={onSubmitSearch}
          />
          {query.length > 0 ? (
            <TouchableOpacity onPress={() => setQuery('')} style={{ padding: 6 }}>
              <Ionicons name="close" size={16} color="#6b7280" />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={onSubmitSearch} style={{ padding: 8 }}>
            <Ionicons name="arrow-forward-circle" size={22} color="#16a34a" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/video')} style={styles.cancelBtn}>
          <Text style={styles.cancelText}>Hủy</Text>
        </TouchableOpacity>
      </View>

      {/* If no search performed yet show recent + trending */}
      { !searchedQuery ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.sectionTitle}>Tìm kiếm gần đây</Text>
          {recent.map(s => (
            <View key={s} style={styles.recentRow}>
              <Text style={styles.recentText}>{s}</Text>
              <TouchableOpacity onPress={() => setRecent(prev => prev.filter(x => x !== s))}>
                <Ionicons name="close" size={18} color="#9aa0a6" />
              </TouchableOpacity>
            </View>
          ))}

          <Text style={[styles.sectionTitle, { marginTop: 18 }]}>Xu hướng tìm kiếm</Text>
          <View style={styles.trendingWrap}>
            {trending.map(t => (
              <TouchableOpacity key={t} style={styles.trendChip} onPress={() => { setQuery(t); setSearchedQuery(t); }}>
                <Text style={styles.trendText}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      ) : (
        // Results screen with two tabs: Video and Người dùng
        <View style={{ flex: 1 }}>
          <View style={styles.tabRow}>
            <TouchableOpacity 
              style={[styles.tabItem, activeTab === 'video' && styles.tabItemActive]} 
              onPress={() => setActiveTab('video')}
            >
              <Ionicons name="videocam" size={18} color={activeTab === 'video' ? '#16a34a' : '#64748b'} />
              <Text style={[styles.tabText, activeTab === 'video' && styles.tabTextActive]}>Video</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.tabItem, activeTab === 'users' && styles.tabItemActive]} 
              onPress={() => setActiveTab('users')}
            >
              <Ionicons name="people" size={18} color={activeTab === 'users' ? '#16a34a' : '#64748b'} />
              <Text style={[styles.tabText, activeTab === 'users' && styles.tabTextActive]}>Người dùng</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.resultsContainer}>
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#16a34a" />
                <Text style={styles.loadingText}>Đang tìm kiếm...</Text>
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                {activeTab === 'video' ? (
                  postResults.length === 0 ? (
                    <View style={styles.emptyWrap}>
                      <View style={styles.emptyIconWrap}>
                        <Ionicons name="search" size={48} color="#9aa0a6" />
                      </View>
                      <Text style={styles.emptyText}>Không tìm thấy kết quả cho "{searchedQuery}"</Text>
                      <Text style={styles.emptySubtext}>Thử tìm kiếm với từ khóa khác</Text>
                    </View>
                  ) : (
                    <ScrollView contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
                      {postResults.map(p => (
                        <TouchableOpacity key={p.id} style={styles.resultItem} onPress={() => { setSelectedPost(p); setShowPostModal(true); }}>
                          <View style={styles.thumbnailContainer}>
                            {p.thumbnail ? (
                              <Image source={ typeof p.thumbnail === 'string' ? { uri: p.thumbnail } : p.thumbnail } style={styles.resultThumb} />
                            ) : (
                              <View style={[styles.resultThumb, styles.placeholderThumb]}>
                                <Ionicons name="videocam" size={24} color="#9aa0a6" />
                              </View>
                            )}
                            <View style={styles.playOverlay}>
                              <Ionicons name="play" size={16} color="#ffffff" />
                            </View>
                          </View>
                          <View style={styles.resultMeta}>
                            <Text style={styles.resultTitle} numberOfLines={2}>{p.description ?? 'Không có tiêu đề'}</Text>
                            <View style={styles.metaRow}>
                              <View style={styles.authorInfo}>
                                <Text style={styles.authorName}>{p.user?.name ?? 'Người dùng'}</Text>
                              </View>
                              <View style={styles.statsRow}>
                                <View style={styles.statItem}>
                                  <Ionicons name="heart" size={12} color="#ef4444" />
                                  <Text style={styles.statText}>{p.likes ?? '0'}</Text>
                                </View>
                                <View style={styles.statItem}>
                                  <Ionicons name="chatbubble" size={12} color="#6b7280" />
                                  <Text style={styles.statText}>{p.comments ?? '0'}</Text>
                                </View>
                              </View>
                            </View>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )
                ) : (
                  // users tab
                  userResults.length === 0 ? (
                    <View style={styles.emptyWrap}>
                      <View style={styles.emptyIconWrap}>
                        <Ionicons name="people" size={48} color="#9aa0a6" />
                      </View>
                      <Text style={styles.emptyText}>Không tìm thấy người dùng cho "{searchedQuery}"</Text>
                      <Text style={styles.emptySubtext}>Thử tìm kiếm với tên khác</Text>
                    </View>
                  ) : (
                    <ScrollView contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
                      {userResults.map(u => (
                        <TouchableOpacity key={String(u.id)} style={styles.userRowResult} onPress={() => router.push({ pathname: '/(tabs)/video/[userId]', params: { userId: String(u.id), name: String(u.name || ''), avatar: String(u.avatar || '') } })}>
                          <View style={styles.userAvatarContainer}>
                            {u.avatar ? (
                              <Image source={ typeof u.avatar === 'string' ? { uri: u.avatar } : u.avatar } style={styles.userAvatarSmall} />
                            ) : (
                              <View style={[styles.userAvatarSmall, styles.placeholderAvatar]}>
                                <Ionicons name="person" size={20} color="#9aa0a6" />
                              </View>
                            )}
                          </View>
                          <View style={styles.userInfo}>
                            <Text style={styles.userName}>{u.name}</Text>
                            <Text style={styles.userHandle}>@{String(u.id)}</Text>
                          </View>
                          <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )
                )}
              </View>
            )}
          </View>

          {/* Post detail component controls its own Modal; only render when we have a selected post */}
          {showPostModal && selectedPost ? (
            <VideoDetailScreen
              visible={showPostModal}
              post={selectedPost}
              onClose={() => { setShowPostModal(false); setSelectedPost(null); }}
            />
          ) : null}
        </View>
      ) }
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 12, paddingTop: 48 },
  inputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  input: { flex: 1, fontSize: 15, color: '#0f172a' },
  cancelBtn: { marginLeft: 12, paddingHorizontal: 8, paddingVertical: 6 },
  cancelText: { color: '#1e293b', fontWeight: '600' },
  content: { padding: 12 },
  sectionTitle: { color: '#0f172a', fontSize: 14, fontWeight: '700', marginBottom: 8 },
  recentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(0,0,0,0.04)' },
  recentText: { color: '#334155', fontSize: 14 },
  trendingWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trendChip: { backgroundColor: '#f8fafc', borderColor: '#e2e8f0', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, marginRight: 8, marginBottom: 8 },
  trendText: { color: '#0f172a', fontSize: 13, fontWeight: '600' },
  tabRow: { 
    flexDirection: 'row', 
    backgroundColor: '#f8fafc',
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: 12,
    padding: 4,
  },
  tabItem: { 
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  tabItemActive: { 
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  tabText: { color: '#64748b', fontWeight: '600', fontSize: 15 },
  tabTextActive: { color: '#16a34a', fontWeight: '700' },
  resultsContainer: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { 
    flex: 1, 
    alignItems: 'center', 
    justifyContent: 'center',
    paddingVertical: 40
  },
  loadingText: { 
    marginTop: 16, 
    color: '#6b7280', 
    fontSize: 16, 
    fontWeight: '500' 
  },
  emptyWrap: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 20 },
  emptyIconWrap: { width: 96, height: 96, borderRadius: 48, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  emptyText: { color: '#64748b', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  emptySubtext: { color: '#94a3b8', fontSize: 14, textAlign: 'center', marginTop: 8 },
  resultItem: { 
    flexDirection: 'row', 
    alignItems: 'flex-start', 
    padding: 16, 
    marginBottom: 12, 
    backgroundColor: '#ffffff', 
    borderRadius: 16, 
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f1f5f9'
  },
  thumbnailContainer: { position: 'relative' },
  resultThumb: { width: 120, height: 90, borderRadius: 12, backgroundColor: '#f1f5f9' },
  placeholderThumb: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' },
  playOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  resultMeta: { flex: 1, marginLeft: 16, paddingTop: 4 },
  resultTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a', lineHeight: 20, marginBottom: 8 },
  metaRow: { flexDirection: 'column', gap: 8 },
  authorInfo: { flexDirection: 'row', alignItems: 'center' },
  authorName: { fontSize: 13, color: '#6b7280', fontWeight: '600' },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { fontSize: 12, color: '#6b7280', fontWeight: '500' },
  userRowResult: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    backgroundColor: '#ffffff', 
    borderRadius: 16, 
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f1f5f9'
  },
  userAvatarContainer: { marginRight: 12 },
  userAvatarSmall: { width: 48, height: 48, borderRadius: 24 },
  placeholderAvatar: { backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  userInfo: { flex: 1 },
  userName: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
  userHandle: { fontSize: 13, color: '#6b7280' },
});
