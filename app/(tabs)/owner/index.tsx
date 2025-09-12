import { getOwnerBookings, getOwnerFields, OwnerField } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, RefreshControl, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function OwnerDashboardScreen() {
  const [fields, setFields] = useState<OwnerField[]>([]);
  const [bookingsCount, setBookingsCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={['#6bbe92', '#7ed08f']}
        style={{ 
          height: Platform.OS === 'android' ? 0 : 20, 
          justifyContent: "center" 
        }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
      </LinearGradient>

      {/* Header */}
      <LinearGradient
        colors={['#6bbe92', '#7ed08f']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 20 : 4,
          paddingBottom:  Platform.OS === 'android' ?  20 : 20,
          paddingHorizontal: 16,
          paddingVertical: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: '#e5e5e5',
        }}
      >
        <Text style={[styles.headerTitle, { color: '#ffffffff' }]}>Quản lý sân</Text>
        <TouchableOpacity onPress={() => router.push('/owner/qr' as any)} style={{ paddingVertical: 6, paddingHorizontal: 10, backgroundColor: '#6bbe92', borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="qr-code-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
          <Text style={{ color: '#fff', fontWeight: '600' }}>Quản lý ảnh thanh toán</Text>
        </TouchableOpacity>
      </LinearGradient>

      <FlatList
        data={fields}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={
          <View style={styles.cardsRow}>
            <TouchableOpacity style={styles.bookingCard} onPress={() => router.push('/owner/bookings')}>
              <View style={styles.bookingTopRow}>
                <View style={styles.cardIconWrap}>
                  <Ionicons name="calendar-outline" size={26} color="#34a853" />
                </View>
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text style={styles.bookingCardTitle}>Quản lý đặt lịch</Text>
                  <Text style={styles.bookingCardSubtitle}>Xem và quản lý các lịch đặt của khách</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.bookingCount}>{bookingsCount}</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.bookingButton} onPress={() => router.push('/owner/bookings')}>
                <LinearGradient
                  colors={["#6bbe92", "#7ed08f"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.bookingButtonGradient}
                >
                  <Ionicons name="calendar" size={18} color="#fff" />
                  <Text style={styles.bookingButtonText}>Mở đặt lịch</Text>
                </LinearGradient>
              </TouchableOpacity>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => {
          const courts = (item as any).courts || [];
          const weekdayPrice = courts.length > 0 ? courts[0].weekdayPrice : 0;
          const weekendPrice = courts.length > 0 ? courts[0].weekendPrice : 0;
          return (
            <Link
              href={{
                pathname: '/venue/[id]',
                params: {
                  id: String(item.id),
                  name: item.name || 'Không có tên',
                  address: item.address || 'Không có địa chỉ',
                  image: (item as any).image || '',
                  rating: String((item as any).rating || 0),
                  distance: (item as any).distance || '0km',
                  weekdayPrice: String(weekdayPrice),
                  weekendPrice: String(weekendPrice),
                  courts: JSON.stringify(courts),
                  open: (item as any).open || '05:00 - 23:00',
                  phone: (item as any).phone || 'Không có thông tin',
                }
              }}
              asChild
            >
              <TouchableOpacity style={styles.fieldItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldName}>{item.name}</Text>
                  {!!item.address && <Text style={styles.fieldAddress} numberOfLines={1}>{item.address}</Text>}
                </View>
                <Ionicons name="chevron-forward" size={22} color="#999" />
              </TouchableOpacity>
            </Link>
          );
        }}
        ListEmptyComponent={!loading ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>Chưa có sân nào</Text>
          </View>
        ) : null}
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </SafeAreaView>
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
  bookingCard: {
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
  bookingTopRow: { flexDirection: 'row', alignItems: 'center' },
  bookingCardTitle: { fontSize: 16, fontWeight: '700', color: '#222' },
  bookingCardSubtitle: { marginTop: 4, fontSize: 12, color: '#666' },
  bookingCount: { fontSize: 18, fontWeight: '700', color: '#111' },
  bookingButton: { marginTop: 12, borderRadius: 10 },
  bookingButtonGradient: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 10, borderRadius: 10, width: '100%' },
  bookingButtonText: { color: '#fff', marginLeft: 8, fontWeight: '700' },
  cardIconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#e8f5ea', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { marginTop: 8, fontSize: 14, color: '#333' },
  cardStat: { marginTop: 2, fontSize: 18, fontWeight: '700', color: '#111' },
  fieldItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },
  fieldName: { fontSize: 16, fontWeight: '600', color: '#111' },
  fieldAddress: { marginTop: 2, fontSize: 13, color: '#666' },
  emptyWrap: { alignItems: 'center', padding: 24 },
  emptyText: { color: '#666' },
});
