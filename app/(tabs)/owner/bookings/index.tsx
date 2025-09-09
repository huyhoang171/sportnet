import { getOwnerBookings, OwnerBookingSummary } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, RefreshControl, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const statusLabel = (s: string) => {
  const x = s?.toUpperCase?.() ?? s;
  if (x === 'PENDING') return 'Đang chờ xác nhận';
  if (x === 'CONFIRMED') return 'Đã thanh toán';
  if (x === 'REJECTED') return 'Đã hủy';
  return s || '';
};

export default function OwnerBookingsScreen() {
  const [list, setList] = useState<OwnerBookingSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const u = await cacheService.getCurrentUser();
      if (!u?.id) return;
      const data = await getOwnerBookings(Number(u.id));
      setList(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const u = await cacheService.getCurrentUser();
      const role = (u as any)?.Role || u?.role;
      if (role !== 'OWNER') {
        router.replace('/(tabs)/profile/index');
        return;
      }
      load();
    })();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <LinearGradient colors={["#6bbe92", "#7ed08f"]} style={{ paddingTop: topInset, paddingBottom: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }}>
        <TouchableOpacity
          onPress={() => {
            router.replace({ pathname: '/owner' as any });
          }}
          style={{ padding: 8, marginRight: 4 }}
        >
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Đặt lịch</Text>
      </LinearGradient>

      <FlatList
        data={list}
        keyExtractor={(i) => String(i.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push(`/owner/bookings/${item.id}` as any)}
            style={styles.card}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{item.fieldName || '—'}</Text>
              <Text style={styles.sub}>Mã: #{item.id} • {item.date}</Text>
              <Text style={[styles.sub, { marginTop: 2 }]}>Tổng tiền: {new Intl.NumberFormat('vi-VN').format(item.totalPrice)}₫</Text>
            </View>
            <View style={styles.pill}><Text style={styles.pillText}>{statusLabel(item.status)}</Text></View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={!loading ? (
          <View style={{ alignItems: 'center', padding: 24 }}>
            <Text style={{ color: '#666' }}>Chưa có đặt lịch nào</Text>
          </View>
        ) : null}
        contentContainerStyle={{ padding: 16 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  title: { fontSize: 16, fontWeight: '700', color: '#111' },
  sub: { marginTop: 4, fontSize: 13, color: '#666' },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#e8f5ea' },
  pillText: { color: '#2e7d32', fontSize: 12, fontWeight: '700' },
});
