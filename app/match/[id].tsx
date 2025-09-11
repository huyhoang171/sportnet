import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, Image, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import matchDetailData from '../../data/matchDetailData.json';
import scheduleData from '../../data/scheduleData.json';

// Date helpers (dataset-aware) — mirror logic from schedule/index.tsx so
// detail pages render upcoming matches the same way as the list view.
const toDate = (iso: string) => new Date(iso + 'T00:00:00');
const yyyyMmDd = (d: Date) => d.toISOString().slice(0, 10);
const todayISO = yyyyMmDd(new Date());
const datasetDates = (scheduleData as any).DATES.map((d: any) => d.value).sort();
const findClosestOnOrAfter = (iso: string) => datasetDates.find((d: string) => d >= iso) || datasetDates[0];
const datasetToday = findClosestOnOrAfter(todayISO);

// Find the schedule group date for a given match id
function findGroupDateById(matchId: string | null): string | undefined {
  if (!matchId) return undefined;
  for (const group of (scheduleData as any).MATCHES || []) {
    if ((group.matches || []).some((m: any) => m.id === matchId)) {
      return group.date as string;
    }
  }
  return undefined;
}

const PAGE_WIDTH = Dimensions.get('window').width - 32;
const SANS_SERIF = Platform.OS === 'ios' ? 'Inter' : 'Roboto';

function PlaceholderLogo({ label }: { label: string }) {
  return (
    <View style={styles.logoPlaceholder}>
      <Text style={{ color: '#fff', fontWeight: '700' }}>{label.slice(0,2).toUpperCase()}</Text>
    </View>
  );
}

export default function MatchDetail() {
  const router = useRouter();
  const params = useLocalSearchParams();
  // try parse data param and id
  const raw = (params.data as string) ?? null;
  const idParam = (params.id as string) ?? null;
  let matchFromRoute: any = null;
  try { matchFromRoute = raw ? JSON.parse(String(raw)) : null; } catch (e) { matchFromRoute = null; }

  // Resolve detail by id (prefer explicit id param), fall back to route-provided object
  const detailId = idParam || matchFromRoute?.id || matchFromRoute?.matchId || null;
  let detailById = detailId ? (matchDetailData as any)[detailId] : null;

  // If not present in matchDetailData, try to find minimal info from scheduleData
  if (!detailById && detailId) {
    for (const group of (scheduleData as any).MATCHES || []) {
      const found = (group.matches || []).find((m: any) => m.id === detailId);
      if (found) {
        // include the group's ISO date so we can determine upcoming vs past
        const dateISO = group.date;
        detailById = {
          league: found.league || group.type || (matchDetailData as any)._default.league,
          round: "-",
          dateLabel: `${group.date} | ${found.time || ''}`,
          dateISO,
          stadium: found.stadium || group.stadium || "-",
          home: found.home || { name: 'Home', logo: '' },
          away: found.away || { name: 'Away', logo: '' },
          score: found.score || 'VS',
          status: found.status || (matchDetailData as any)._default.status,
          channel: found.channel || '',
          liveUpdates: [],
          referee: '-',
          weather: '-',
          attendance: '-',
          stadiumInfo: found.stadium || '-',
          stats: { possession: '-', shotsOnTarget: '-' },
          events: [],
          lineups: { home: [], away: [] },
          comments: [],
        };
        break;
      }
    }
  }

  const data = {
    ...(matchDetailData as any)._default,
    ...(detailById || {}),
    // Now compute rendering-only overrides: if the match date is on/after
    // datasetToday then render as upcoming (unless live). Do not write back
    // to data files; keep this local to the UI.
    ...(function () {
      const base = { ...(matchFromRoute || {}) };
      const matchDate = (detailById && detailById.dateISO) || base.dateISO || findGroupDateById(detailId) || null;
      if (!matchDate) return base;
      if (toDate(matchDate) >= toDate(datasetToday)) {
        // upcoming or live
        const isLive = (matchFromRoute && matchFromRoute.status === 'Đang diễn ra') || (detailById && detailById.status === 'Đang diễn ra');
        return {
          ...base,
          status: isLive ? 'Đang diễn ra' : 'Sắp diễn ra',
          score: isLive ? (detailById?.score || base.score) : 'VS',
        };
      }
      // past match: prefer stored detail values
      return base;
    })(),
  };

  const [tab, setTab] = useState<'overview'|'stats'|'events'|'lineups'|'comments'>('overview');
  const scrollRef = useRef<ScrollView | null>(null);
  const tabScrollRef = useRef<ScrollView | null>(null);
  const tabButtonRefs = useRef<Array<View | null>>([]);

  const TAB_KEYS = ['overview','stats','events','lineups','comments'];

  const scrollToTab = (key: string) => {
    const index = TAB_KEYS.indexOf(key);
    if (index < 0) return;
    setTab(key as any);
    try { scrollRef.current?.scrollTo({ x: index * PAGE_WIDTH, animated: true }); } catch (e) {}
  };

  const scrollTabIntoView = (index: number) => {
    const tabButton = tabButtonRefs.current[index];
    if (tabScrollRef.current && tabButton) {
      (tabButton as any).measure((fx: number, fy: number, width: number, height: number, px: number, py: number) => {
        tabScrollRef.current?.scrollTo({
          x: px - (Dimensions.get('window').width / 2) + (width / 2),
          animated: true,
        });
      });
    }
  };

  useEffect(() => {
    const index = TAB_KEYS.indexOf(tab);
    scrollTabIntoView(index);
  }, [tab]);

  return (
    <View style={{ flex: 1, backgroundColor: '#f7f8fc' }}>
      <LinearGradient colors={['#6bbe92', '#7ed08f']}
                     start={{ x: 0, y: 0 }}
                     end={{ x: 1, y: 0 }}
                     style={{
                       paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 16 : 34,
                       paddingBottom: 20,
                       paddingHorizontal: 30,
                       flexDirection: 'row',
                       alignItems: 'center',
                       justifyContent: 'space-between',
                     }}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/schedule')} style={styles.headerIcon}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={styles.topTitle}>{data.league}</Text>
        </View>
        {/* right placeholder to keep title centered */}
        <View style={{ width: 38 }} />
      </LinearGradient>

      <ScrollView style={{ flex: 1 }}>
        <View style={[styles.cardLarge, { marginHorizontal: 16 }]}>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.leagueRound}>{data.league} - {data.round}</Text>
            <Text style={styles.dateLabel}>{data.dateLabel}</Text>
            <Text style={styles.stadiumLabel}>{data.stadium}</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 }}>
            <View style={{ alignItems: 'center', flex: 1 }}>
              {data.home.logo ? <Image source={{ uri: data.home.logo }} style={styles.teamLogoBig} /> : <PlaceholderLogo label={data.home.name} />} 
              <Text style={styles.teamNameBig}>{data.home.name}</Text>
            </View>

            <View style={{ alignItems: 'center', width: 140 }}>
              <Text style={styles.scoreBig}>{data.score}</Text>
              <Text style={styles.matchStatus}>{data.status}</Text>
              {data.channel ? <Text style={styles.channelInfo}>Live on {data.channel}</Text> : null}
            </View>

            <View style={{ alignItems: 'center', flex: 1 }}>
              {data.away.logo ? <Image source={{ uri: data.away.logo }} style={styles.teamLogoBig} /> : <PlaceholderLogo label={data.away.name} />} 
              <Text style={styles.teamNameBig}>{data.away.name}</Text>
            </View>
          </View>
        </View>

        <ScrollView ref={tabScrollRef} horizontal showsHorizontalScrollIndicator={false} style={[styles.tabBar, { marginHorizontal: 16 }]}>
          {TAB_KEYS.map((k, index) => (
            <TouchableOpacity
              key={k}
              ref={(el: View | null) => { tabButtonRefs.current[index] = el as React.ComponentRef<typeof TouchableOpacity> | null; }}
              onPress={() => scrollToTab(k)}
              style={[styles.tabItem, tab === k && styles.tabItemActive]}
            >
              <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>{k === 'overview' ? 'Tổng quan' : k === 'stats' ? 'Thống kê' : k === 'events' ? 'Diễn biến' : k === 'lineups' ? 'Đội hình' : 'Bình luận'}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={{ paddingHorizontal: 16 }}>
          <ScrollView ref={scrollRef} horizontal pagingEnabled showsHorizontalScrollIndicator={true} style={{ marginTop: 12 }} onMomentumScrollEnd={(e)=>{
            const x = e.nativeEvent.contentOffset.x; const idx = Math.round(x / PAGE_WIDTH); const k = TAB_KEYS[idx] ?? 'overview'; setTab(k as any);
          }}>
            {/* Overview */}
            <View style={{ width: PAGE_WIDTH }}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Cập nhật trực tiếp</Text>
                {data.liveUpdates && data.liveUpdates.map((update: string, idx: number) => (
                  <Text key={idx} style={{ color: '#666', marginTop: 8 }}>{update}</Text>
                ))}
                <Text style={{ color: '#666', marginTop: 8 }}>Trọng tài: {data.referee}</Text>
                <Text style={{ color: '#666', marginTop: 8 }}>Thời tiết: {data.weather}</Text>
              </View>

              <View style={[styles.sectionCard,{ marginTop: 12 }]}>
                <Text style={styles.sectionTitle}>Thông tin sân</Text>
                <Text style={{ color: '#666', marginTop: 8 }}>{data.stadiumInfo}</Text>
              </View>
            </View>

            {/* Stats */}
            <View style={{ width: PAGE_WIDTH }}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Thống kê chính</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                  <Text style={{ fontWeight: '700' }}>Cầm bóng</Text>
                  <Text>{data.stats.possession}</Text>
                </View>
                <View style={{ height: 10 }} />
                <Text style={{ fontWeight: '700' }}>Sút trúng/ngoài</Text>
                <Text style={{ color: '#666', marginTop: 6 }}>{data.stats.shotsOnTarget}</Text>
              </View>
            </View>

            {/* Events */}
            <View style={{ width: PAGE_WIDTH }}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Diễn biến</Text>
                <View style={{ marginTop: 8 }}>
                  {data.events && data.events.map((event: string, idx: number) => (
                    <Text key={idx} style={{ marginTop: 6 }}>{event}</Text>
                  ))}
                </View>
              </View>
            </View>

            {/* Lineups */}
            <View style={{ width: PAGE_WIDTH }}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Đội hình ra sân</Text>
                <Text style={{ marginTop: 8 }}>{data.home.name}</Text>
                {data.lineups && data.lineups.home.map((player: string, idx: number) => (
                  <Text key={idx}>{player}</Text>
                ))}
                <Text style={{ marginTop: 8 }}>{data.away.name}</Text>
                {data.lineups && data.lineups.away.map((player: string, idx: number) => (
                  <Text key={idx}>{player}</Text>
                ))}
              </View>
            </View>

            {/* Comments */}
            <View style={{ width: PAGE_WIDTH }}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Bình luận</Text>
                <View style={{ marginTop: 8 }}>
                  {data.comments && data.comments.map((comment: string, idx: number) => (
                    <Text key={idx} style={{ color: '#666' }}>{comment}</Text>
                  ))}
                </View>
                <View style={{ marginTop: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <TextInput placeholder="Viết bình luận..." style={{ flex: 1, backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 }} />
                    <TouchableOpacity style={{ marginLeft: 8, backgroundColor: '#6bbe92', padding: 10, borderRadius: 18 }}>
                      <Text style={{ color: '#fff', fontWeight: '700' }}>Gửi</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

// Hide the automatic stack header (the white bar that showed "match/[id]")
export const options = {
  headerShown: false,
};

const styles = StyleSheet.create({
  topBar: {
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 12,
    paddingHorizontal: 12,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  headerIcon: { padding: 6 },
  topTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cardLarge: { backgroundColor: '#fff', borderRadius: 12, padding: 12 },
  leagueRound: { fontWeight: '700' },
  dateLabel: { color: '#666', marginTop: 4 },
  stadiumLabel: { color: '#666', marginTop: 4 },
  teamLogoBig: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#ddd' },
  teamNameBig: { marginTop: 8, fontWeight: '800', fontSize: 16 },
  scoreBig: { fontSize: 34, fontWeight: '900', color: '#2e7d32' },
  matchStatus: { color: '#666', marginTop: 6 },
  channelInfo: { color: '#666', marginTop: 4 },
  logoPlaceholder: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#9bd7b5', alignItems: 'center', justifyContent: 'center' },
  tabBar: { flexDirection: 'row', marginTop: 16, backgroundColor: 'transparent' },
  tabItem: { paddingVertical: 8, paddingHorizontal: 12, marginRight: 6, borderRadius: 8 },
  tabItemActive: { backgroundColor: '#2e7d32' },
  tabText: { color: '#444' },
  tabTextActive: { color: '#fff', fontWeight: '700' },
  sectionCard: { backgroundColor: '#fff', borderRadius: 10, padding: 12 },
  sectionTitle: { fontWeight: '700', marginBottom: 6 },
});
