import { getOwnerBookings, getOwnerFields, OwnerBookingSummary, OwnerField } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const resolveStatus = (s: string) => {
  const upper = (s || '').replace(/\s+/g, '_').toUpperCase();
  if (upper === 'PENDING') return { label: 'Đang chờ xác nhận', bg: '#fff4e5', color: '#e6a23c' } as const; // yellow
  if (upper === 'CONFIRMER' || upper === 'CONFIRMED') return { label: 'Đã xác nhận', bg: '#e6f5ee', color: '#2ca06f' } as const; // green
  if (upper === 'REJECTED') return { label: 'Đã từ chối', bg: '#fde8e8', color: '#d64545' } as const; // red
  return { label: s || 'Trạng thái', bg: '#eef1f4', color: '#6a6a6a' } as const;
};

export default function OwnerBookingsScreen() {
  const [list, setList] = useState<OwnerBookingSummary[]>([]);
  const [fields, setFields] = useState<OwnerField[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filterFieldName, setFilterFieldName] = useState<string | null>(null);
  const [filterDayKey, setFilterDayKey] = useState<'all' | 'today' | 'tomorrow' | 'custom'>('all');
  const [fieldModalVisible, setFieldModalVisible] = useState(false);
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [customDate, setCustomDate] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const u = await cacheService.getCurrentUser();
      if (!u?.id) return;
      const [data, fs] = await Promise.all([
        getOwnerBookings(Number(u.id)),
        getOwnerFields(Number(u.id))
      ]);
      setList(data);
      setFields(fs);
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

  // Helpers for date normalization
  function pad2(n: number) { return n < 10 ? `0${n}` : String(n); }
  function getDateKey(d: Date) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function normalizeDateKey(input?: string): string | null {
    if (!input) return null;
    try {
      const d = new Date(input);
      if (!isNaN(d.getTime())) return getDateKey(d);
    } catch { }
    // Fallback: try split by space
    const parts = String(input).split(/[T ]/);
    const datePart = parts[0];
    // Accept dd/MM/yyyy or yyyy-MM-dd
    const m1 = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m1) return `${m1[1]}-${m1[2]}-${m1[3]}`;
    const m2 = datePart.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m2) return `${m2[3]}-${m2[2]}-${m2[1]}`;
    return null;
  }

  const todayKey = useMemo(() => getDateKey(new Date()), []);
  const tomorrowKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return getDateKey(d);
  }, []);
  const customKey = useMemo(() => (customDate ? getDateKey(customDate) : null), [customDate]);

  // Compute filtered list
  const filteredList = useMemo(() => {
    const norm = (s?: string | null) => String(s ?? '').trim().toLowerCase();
    const selected = norm(filterFieldName);
    return list.filter(item => {
      const itemName = norm(item.fieldName);
      const byField = filterFieldName ? (itemName === selected || itemName.includes(selected)) : true;
      const byDay = (() => {
        const key = normalizeDateKey(item.date);
        if (filterDayKey === 'all') return true;
        if (!key) return false;
        if (filterDayKey === 'today') return key === todayKey;
        if (filterDayKey === 'tomorrow') return key === tomorrowKey;
        if (filterDayKey === 'custom') return !!customKey && key === customKey;
        return true;
      })();
      return byField && byDay;
    });
  }, [list, filterFieldName, filterDayKey, todayKey, tomorrowKey, customKey]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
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
          paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
          paddingHorizontal: 16,
          paddingVertical: 16,
          flexDirection: 'row',
          alignItems: 'center',
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: '#e5e5e5',
        }}
      >
        <TouchableOpacity
          onPress={() => {
            router.replace({ pathname: '/owner' as any });
          }}
          style={{ padding: 8, marginRight: 12 }}
        >
          <Ionicons name="arrow-back" size={22} color="#ffffffff" />
        </TouchableOpacity>
        <Text style={{ color: '#ffffffff', fontSize: 18, fontWeight: '700' }}>Đặt lịch</Text>
      </LinearGradient>

      {/* Filter bar */}
      <View style={{ paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <TouchableOpacity
          onPress={() => setFieldModalVisible(true)}
          style={styles.filterChip}
          activeOpacity={0.8}
        >
          <Ionicons name="business-outline" size={14} color="#2ca06f" />
          <Text style={styles.filterChipText}>{filterFieldName ? filterFieldName : 'Tất cả sân'}</Text>
          <Ionicons name="chevron-down" size={14} color="#2ca06f" />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setDateModalVisible(true)}
          style={styles.filterChip}
          activeOpacity={0.8}
        >
          <Ionicons name="funnel-outline" size={14} color="#2ca06f" />
          <Text style={styles.filterChipText}>{
            filterDayKey === 'today' ? 'Hôm nay' :
              filterDayKey === 'tomorrow' ? 'Ngày mai' :
                filterDayKey === 'custom' && customDate ? `${pad2(customDate.getDate())}/${pad2(customDate.getMonth() + 1)}/${customDate.getFullYear()}` :
                  'Tất cả ngày'
          }</Text>
          <Ionicons name="chevron-down" size={14} color="#2ca06f" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredList}
        keyExtractor={(i) => String(i.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item }) => {
          const { dateText, timeText } = formatDateTimeReadable(item.date);
          return (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push(`/owner/bookings/${item.id}` as any)}
              style={styles.card}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item.fieldName || '—'}</Text>
                <View style={styles.metaRow}>
                  <Ionicons name="pricetag-outline" size={14} color="#888" />
                  <Text style={styles.metaText}>Mã: #{item.id}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Ionicons name="calendar-outline" size={14} color="#2ca06f" />
                  <Text style={styles.metaText}>{dateText}</Text>
                  <Ionicons name="time-outline" size={14} color="#2ca06f" style={{ marginLeft: 8 }} />
                  <Text style={styles.metaText}>{timeText}</Text>
                </View>

                <Text style={[styles.sub, { marginTop: 6 }]}>Tổng tiền: {new Intl.NumberFormat('vi-VN').format(item.totalPrice)}₫</Text>
              </View>
              {(() => {
                const m = resolveStatus(item.status); return (
                  <View style={[styles.pill, { backgroundColor: m.bg }]}>
                    <Text style={[styles.pillText, { color: m.color }]}>{m.label}</Text>
                  </View>
                );
              })()}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={!loading ? (
          <View style={{ alignItems: 'center', padding: 24 }}>
            <Text style={{ color: '#666' }}>Chưa có đặt lịch nào</Text>
          </View>
        ) : null}
        contentContainerStyle={{ padding: 16 }}
      />

      {/* Field picker modal */}
      {fieldModalVisible && (
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: 420 }]}>
            <Text style={styles.modalTitle}>Chọn sân</Text>
            <TouchableOpacity style={styles.modalRow} onPress={() => { setFilterFieldName(null); setFieldModalVisible(false); }}>
              <Ionicons name="checkmark-circle" size={16} color="#2ca06f" />
              <Text style={styles.modalRowText}>Tất cả sân</Text>
            </TouchableOpacity>
            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator>
              {fields.map(f => {
                const fname = (f as any).name ?? (f as any).Name ?? '';
                return (
                  <TouchableOpacity key={f.id} style={styles.modalRow} onPress={() => { setFilterFieldName(fname || null); setFieldModalVisible(false); }}>
                    <Ionicons name="golf-outline" size={16} color="#2ca06f" />
                    <Text style={styles.modalRowText}>{fname}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity style={styles.modalClose} onPress={() => setFieldModalVisible(false)}>
              <Text style={styles.modalCloseText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Date picker modal (simple presets) */}
      {dateModalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Lọc theo ngày</Text>
            <TouchableOpacity style={styles.modalRow} onPress={() => { setFilterDayKey('all'); setDateModalVisible(false); }}>
              <Ionicons name="radio-button-off" size={16} color="#2ca06f" />
              <Text style={styles.modalRowText}>Tất cả ngày</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalRow} onPress={() => { setFilterDayKey('today'); setDateModalVisible(false); }}>
              <Ionicons name="today-outline" size={16} color="#2ca06f" />
              <Text style={styles.modalRowText}>Hôm nay</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalRow} onPress={() => { setFilterDayKey('tomorrow'); setDateModalVisible(false); }}>
              <Ionicons name="calendar-outline" size={16} color="#2ca06f" />
              <Text style={styles.modalRowText}>Ngày mai</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalRow} onPress={() => { setDateModalVisible(false); setShowDatePicker(true); }}>
              <Ionicons name="calendar" size={16} color="#2ca06f" />
              <Text style={styles.modalRowText}>Ngày tuỳ chọn…</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalClose} onPress={() => setDateModalVisible(false)}>
              <Text style={styles.modalCloseText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {showDatePicker && (
        <DateTimePicker
          value={customDate || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'calendar'}
          onChange={(event: DateTimePickerEvent, date?: Date) => {
            // Close the picker on both platforms after a selection or dismissal
            if (event.type === 'set' && date) {
              setCustomDate(date);
              setFilterDayKey('custom');
            }
            setShowDatePicker(false);
          }}
          maximumDate={new Date(new Date().getFullYear() + 2, 11, 31)}
          minimumDate={new Date(2020, 0, 1)}
        />
      )}
    </SafeAreaView>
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
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, flexWrap: 'wrap' },
  metaText: { marginLeft: 6, fontSize: 13, color: '#1a1c1e' },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: '700' },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#cfe9dc',
    backgroundColor: '#f3faf6',
    gap: 6,
  },
  filterChipText: { color: '#1a1c1e', fontSize: 13 },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCard: {
    width: '86%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#1a1c1e', marginBottom: 8 },
  modalRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
  modalRowText: { color: '#1a1c1e' },
  modalClose: { alignSelf: 'flex-end', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#e8f5ea', borderRadius: 8, marginTop: 6 },
  modalCloseText: { color: '#2ca06f', fontWeight: '700' },
});

function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

function formatDateTimeReadable(input?: string): { dateText: string; timeText: string } {
  if (!input) return { dateText: '—', timeText: '—' };
  try {
    const d = new Date(input);
    if (!isNaN(d.getTime())) {
      const dateText = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
      const timeText = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      return { dateText, timeText };
    }
  } catch { }
  // Fallback: try split by space "YYYY-MM-DD HH:mm" or "DD/MM/YYYY HH:mm"
  const parts = String(input).split(/[T ]/);
  const dateText = parts[0] || input;
  const timeRaw = parts[1] || '';
  const m = timeRaw.match(/^(\d{1,2}):(\d{2})/);
  const timeText = m ? `${pad2(Number(m[1]))}:${m[2]}` : (timeRaw || '—');
  return { dateText, timeText };
}
