import { getOwnerBookingDetail, updateOwnerBookingStatus } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type StatusKey = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CONFIRMER';

const statusLabel = (s: string) => {
  const x = (s || '').replace(/\s+/g, '_').toUpperCase();
  if (x === 'PENDING') return 'Đang chờ xác nhận';
  if (x === 'CONFIRMED' || x === 'CONFIRMER') return 'Đã xác nhận';
  if (x === 'REJECTED') return 'Đã từ chối';
  return s || '';
};

export default function OwnerBookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = Number(id);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof getOwnerBookingDetail>> | null>(null);

  const load = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    try {
      const user = await cacheService.getCurrentUser();
      const role = (user as any)?.Role || user?.role;
      if (role !== 'OWNER') {
        router.replace('/(tabs)/profile');
        return;
      }
      const ownerId = Number((user as any)?.Id || (user as any)?.id || user?.id);
      const d = await getOwnerBookingDetail(bookingId, ownerId);
      setDetail(d);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = useCallback(async (newStatus: StatusKey) => {
    if (!bookingId) return;
    const user = await cacheService.getCurrentUser();
    const ownerId = Number((user as any)?.Id || (user as any)?.id || (user as any)?.userid || user?.id);
    const ok = await updateOwnerBookingStatus(bookingId, newStatus, ownerId);
    if (ok) {
      await load();
    } else {
      Alert.alert('Lỗi', 'Cập nhật trạng thái thất bại');
    }
  }, [bookingId, load]);

  const statusMeta = useMemo(() => {
    const raw = detail?.status || '';
    const upper = raw.replace(/\s+/g, '_').toUpperCase();
    if (upper === 'PENDING' || raw.toLowerCase().includes('pending') || raw.toLowerCase().includes('chờ')) {
      return { label: 'Đang chờ xác nhận', color: '#e6a23c', bg: '#fff4e5', dot: '#e6a23c' } as const; // yellow
    }
    if (upper === 'REJECTED' || raw.toLowerCase().includes('từ chối') || raw.toLowerCase().includes('hủy')) {
      return { label: 'Đã từ chối', color: '#d64545', bg: '#fde8e8', dot: '#d64545' } as const; // red
    }
    if (upper === 'CONFIRMER' || upper === 'CONFIRMED') {
      return { label: 'Đã xác nhận', color: '#2ca06f', bg: '#e6f5ee', dot: '#2ca06f' } as const; // green
    }
    return { label: raw && raw.trim() ? raw : 'Trạng thái', color: '#6a6a6a', bg: '#eef1f4', dot: '#9aa0a6' } as const;
  }, [detail?.status]);

  const bookingCode = useMemo(() => String(detail?.bookingId || bookingId || ''), [detail?.bookingId, bookingId]);

  const paidMeta = useMemo(() => {
    const s = (detail?.status || '').toLowerCase();
    const upper = (detail?.status || '').replace(/\s+/g, '_').toUpperCase();
    if (s.includes('đã thanh toán') || s.includes('paid') || s.includes('success')) {
      return { label: 'Đã thanh toán', color: '#2ca06f' } as const;
    }
    if (upper === 'PENDING' || s.includes('chờ')) {
      return { label: 'Chưa thanh toán', color: '#e6a23c' } as const;
    }
    if (upper === 'REJECTED' || upper === 'CANCELLED') {
      return { label: 'Đã từ chối', color: '#d64545' } as const;
    }
    return { label: 'Trạng thái không xác định', color: '#6a6a6a' } as const;
  }, [detail?.status]);

  const formatVnd = (val?: number) => {
    try { return new Intl.NumberFormat('vi-VN').format(Math.round(val || 0)) + 'đ'; } catch { return `${Math.round(val || 0)}đ`; }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f4f7f5' }}>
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
          justifyContent: 'space-between',
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: '#e5e5e5',
        }}
      >
        <TouchableOpacity onPress={() => router.replace('/owner/bookings' as any)} style={{ padding: 8 }}>
          <Ionicons name="arrow-back" size={20} color="#ffffffff" />
        </TouchableOpacity>
        <Text style={{ color: '#ffffffff', fontWeight: '700', fontSize: 18 }}>Chi tiết đặt lịch</Text>
        <View style={{ width: 32 }} />
      </LinearGradient>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="small" color="#2ca06f" />
        </View>
      ) : !detail ? (
        <View style={{ padding: 16 }}>
          <Text style={{ color: '#6a6a6a' }}>Không tìm thấy thông tin đặt lịch.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
          {/* Status card */}
          <View style={styles.card}>
            <View style={styles.statusRow}>
              <View style={[styles.iconCircle, { backgroundColor: 'rgba(44,160,111,0.12)' }]}>
                <Ionicons name="tennisball-outline" size={18} color="#2ca06f" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#1a1c1e', fontWeight: '700' }}>{statusMeta.label}</Text>
                <Text style={{ color: '#6a6a6a', fontSize: 12 }}>Mã đặt lịch: {bookingCode}</Text>
              </View>
              <View style={[styles.statusDot, { backgroundColor: statusMeta.dot }]} />
            </View>
          </View>

          {/* Customer info */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="person-circle-outline" size={18} color="#2ca06f" />
              <Text style={styles.cardHeaderText}>Thông tin khách hàng</Text>
            </View>
            <View style={{ marginTop: 8 }} />
            <InfoRow label="Tên khách" value={detail.bookedBy || '—'} />
            <InfoRow label="Email" value={detail.bookedEmail || detail.ownerEmail || '—'} />
            <InfoRow label="SDT" value={detail.bookedPhone || '—'} />
          </View>

          {/* Booking info */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="information-circle-outline" size={18} color="#2ca06f" />
              <Text style={styles.cardHeaderText}>Thông tin lịch đặt</Text>
            </View>
            <View style={{ marginTop: 8 }} />
            <InfoRow label="Trạng thái" rightPill={statusMeta} />
            <InfoRow label="Tên sân" value={detail.fieldName || '—'} />
            <InfoRow label="Địa chỉ" value={detail.fieldAddress || '—'} multiline />
            <InfoRow label="Liên hệ" value={detail.ownerEmail || '—'} />
            {/* Note */}
            {detail.note ? (
              <InfoRow label="Ghi chú" value={detail.note} multiline />
            ) : null}
            <View style={{ marginTop: 6 }}>
              <Text style={styles.infoLabel}>Sơ đồ</Text>
              {Array.isArray(detail.slots) && detail.slots.length > 0 ? (
                detail.slots.map((s, idx) => (
                  <View key={`court-${s.date}-${s.startTime}-${s.endTime}-${idx}`} style={styles.rowBetween}>
                    <Text style={styles.colLeft}>{s.courtName || '—'}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="calendar-outline" size={14} color="#2ca06f" />
                      <Text style={[styles.colRight, { marginLeft: 6 }]}>{formatDisplayDate(s.date)}</Text>
                      <Ionicons name="time-outline" size={14} color="#2ca06f" style={{ marginLeft: 10 }} />
                      <Text style={[styles.colRight, { marginLeft: 6 }]}>{formatDisplayTime(s.startTime)} - {formatDisplayTime(s.endTime)}</Text>
                    </View>
                  </View>
                ))
              ) : (
                <View style={styles.rowBetween}>
                  <Text style={styles.colLeft}>—</Text>
                  <Text style={styles.colRight}>—</Text>
                </View>
              )}
            </View>
          </View>

          {/* Payment info */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="card-outline" size={18} color="#2ca06f" />
              <Text style={styles.cardHeaderText}>Thông tin thanh toán</Text>
            </View>
            <View style={{ marginTop: 8 }} />
            <InfoRow label="Tổng giờ" value={`${detail.totalHours || 0} giờ`} />
            <InfoRow label="Tổng tiền" value={formatVnd(detail.totalPrice)} strong />
            <InfoRow label="Trạng thái thanh toán" value={paidMeta.label} valueColor={paidMeta.color} />
            {detail?.paymentProof ? (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.infoLabel}>Bằng chứng thanh toán</Text>
                <Image
                  source={{ uri: detail.paymentProof }}
                  style={{ width: '100%', height: 240, borderRadius: 8, marginTop: 6 }}
                  resizeMode="contain"
                  onError={(e) => {
                    console.warn('[PaymentProof][Owner] failed to load:', detail.paymentProof, e?.nativeEvent?.error);
                  }}
                />

              </View>
            ) : null}
          </View>

          {/* Owner actions */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="refresh-outline" size={18} color="#2ca06f" />
              <Text style={styles.cardHeaderText}>Cập nhật trạng thái</Text>
            </View>
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#fff4e5' }]} onPress={() => changeStatus('PENDING')}>
                <Text style={[styles.actionBtnText, { color: '#e6a23c' }]}>Chờ xác nhận</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#e6f5ee' }]} onPress={() => changeStatus('CONFIRMED')}>
                <Text style={[styles.actionBtnText, { color: '#2ca06f' }]}>Đã xác nhận</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#fde8e8' }]} onPress={() => changeStatus('REJECTED')}>
                <Text style={[styles.actionBtnText, { color: '#d64545' }]}>Từ chối</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function formatDisplayDate(input?: string) {
  if (!input) return '';
  try {
    // If parseable by Date, format to dd/MM/yyyy
    const d = new Date(input);
    if (!isNaN(d.getTime())) return format(d, 'dd/MM/yyyy');
    // Fallback for yyyy-MM-dd
    const m = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  } catch { }
  return input;
}

function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

function formatDisplayTime(input?: string) {
  if (!input) return '';
  // HH:mm or H:mm or HH:mm:ss → HH:mm
  const mm = input.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (mm) {
    const h = pad2(Number(mm[1]));
    const m = mm[2];
    return `${h}:${m}`;
  }
  // ISO-like → use Date
  try {
    const d = new Date(input);
    if (!isNaN(d.getTime())) return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  } catch { }
  return input;
}

function InfoRow({ label, value, rightPill, strong, multiline, valueColor, customRight }: {
  label: string;
  value?: string;
  rightPill?: { label: string; color: string; bg: string } | null;
  strong?: boolean;
  multiline?: boolean;
  valueColor?: string;
  customRight?: React.ReactNode;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        {rightPill ? (
          <View style={[styles.pill, { backgroundColor: rightPill.bg }]}>
            <Text style={[styles.pillText, { color: rightPill.color }]}>{rightPill.label}</Text>
          </View>
        ) : null}
        {customRight ? (
          customRight
        ) : value !== undefined && value !== '' ? (
          <Text style={[styles.infoValue, strong && { fontWeight: '700' }, valueColor && { color: valueColor }]} numberOfLines={multiline ? 3 : 1}>
            {value}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center' },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  statusDot: { width: 16, height: 16, borderRadius: 8 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  cardHeaderText: { color: '#1a1c1e', fontWeight: '700', marginLeft: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  infoLabel: { color: '#6a6a6a' },
  infoValue: { color: '#1a1c1e', marginTop: 4 },
  pill: { alignSelf: 'flex-end', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  pillText: { fontSize: 11, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  colLeft: { color: '#1a1c1e' },
  colRight: { color: '#1a1c1e', textAlign: 'right' },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, marginRight: 8 },
  actionBtnText: { fontSize: 13, fontWeight: '700' },
});
