import { getOwnerBookings, getOwnerFields, OwnerField } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, RefreshControl, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function OwnerDashboardScreen() {
  const [fields, setFields] = useState<OwnerField[]>([]);
  const [bookingsCount, setBookingsCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const user = await cacheService.getCurrentUser();
      if (!user?.id) return;
      const role = (user as any).Role || user.role;
      if (role !== 'OWNER') {
        router.replace('/(tabs)/profile/index');
        return;
      }
      const [fs, bs] = await Promise.all([
        getOwnerFields(Number(user.id)),
        getOwnerBookings(Number(user.id)),
      ]);
      setFields(fs);
      setBookingsCount(bs.length);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsub = cacheService.addUserChangeListener((u) => {
      const role = (u as any)?.Role || u?.role;
      if (role !== 'OWNER') {
        router.replace('/(tabs)/profile/index');
      } else {
        loadData();
      }
    });
    return () => unsub();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#6bbe92", "#7ed08f"]} style={[styles.header, { paddingTop: topInset }]}> 
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.headerTitle}>Quản lý sân</Text>
          <TouchableOpacity onPress={() => router.push('/owner/qr' as any)} style={{ paddingVertical: 6, paddingHorizontal: 10, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="qr-code-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
            <Text style={{ color: '#fff', fontWeight: '600' }}>Quản lý ảnh thanh toán</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <FlatList
        data={fields}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={
          <View style={styles.cardsRow}>
            <TouchableOpacity style={styles.card} onPress={() => router.push('/owner/fields')}>
              <View style={styles.cardIconWrap}>
                <Ionicons name="business-outline" size={26} color="#34a853" />
              </View>
              <Text style={styles.cardTitle}>Sân của tôi</Text>
              <Text style={styles.cardStat}>{fields.length}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.card} onPress={() => router.push('/owner/bookings')}>
              <View style={styles.cardIconWrap}>
                <Ionicons name="calendar-outline" size={26} color="#34a853" />
              </View>
              <Text style={styles.cardTitle}>Đặt lịch</Text>
              <Text style={styles.cardStat}>{bookingsCount}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.card} onPress={() => router.push('/owner/courts')}>
              <View style={styles.cardIconWrap}>
                <Ionicons name="grid-outline" size={26} color="#34a853" />
              </View>
              <Text style={styles.cardTitle}>Sân con</Text>
              <Text style={styles.cardStat}>→</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.fieldItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldName}>{item.name}</Text>
              {!!item.address && <Text style={styles.fieldAddress} numberOfLines={1}>{item.address}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={22} color="#999" />
          </View>
        )}
        ListEmptyComponent={!loading ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>Chưa có sân nào</Text>
          </View>
        ) : null}
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { paddingHorizontal: 16, paddingBottom: 14 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: '700' },
  cardsRow: { flexDirection: 'row', gap: 12, padding: 16 },
  card: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardIconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#e8f5ea', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { marginTop: 8, fontSize: 14, color: '#333' },
  cardStat: { marginTop: 2, fontSize: 18, fontWeight: '700', color: '#111' },
  fieldItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },
  fieldName: { fontSize: 16, fontWeight: '600', color: '#111' },
  fieldAddress: { marginTop: 2, fontSize: 13, color: '#666' },
  emptyWrap: { alignItems: 'center', padding: 24 },
  emptyText: { color: '#666' },
});
