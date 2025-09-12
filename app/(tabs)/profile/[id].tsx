import { BookingDetail, getBookingDetailByUser } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Platform, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function BookingDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = useMemo(() => Number(id), [id]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<BookingDetail | null>(null);

  const [userName, setUserName] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userPhone, setUserPhone] = useState<string>('');
  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const userData = await cacheService.getUserData();
      const uidRaw = (userData as any)?.id ?? (userData as any)?.userid ?? (userData as any)?.userId ?? (userData as any)?.Id;
      const uid = typeof uidRaw === 'string' ? parseInt(uidRaw, 10) : uidRaw;
      setUserName((userData as any)?.fullname || (userData as any)?.User_name || '');
      setUserEmail((userData as any)?.email || (userData as any)?.Email || '');
      setUserPhone((userData as any)?.phone || (userData as any)?.Phone || '');
      if (!uid || isNaN(uid) || !bookingId) {
        setDetail(null);
        return;
      }
      const d = await getBookingDetailByUser(Number(uid), Number(bookingId));
      setDetail(d);
    } catch (e) {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { load(); }, [load]);

   const statusMeta = useMemo(() => {
    const raw = detail?.status || '';
    const lower = raw.toLowerCase();
    const upper = raw.replace(/\s+/g, '_').toUpperCase();

    // Pending states
    if (upper === 'PENDING' || lower.includes('pending') || lower.includes('chờ')) {
      return { label: 'Đang chờ xác nhận', color: '#e6a23c', bg: 'rgba(230,162,60,0.12)', dot: '#e6a23c' } as const;
    }

    // Rejected / declined
    if (
      ['REJECTED','REJECT','DECLINED','DENIED','FAILED'].includes(upper) ||
      lower.includes('từ chối') || lower.includes('reject')
    ) {
      return { label: 'Đã từ chối', color: '#d64545', bg: 'rgba(214,69,69,0.12)', dot: '#d64545' } as const;
    }

    // Cancelled
    if (
      ['CANCELLED','CANCELED','CANCEL'].includes(upper) ||
      lower.includes('huỷ') || lower.includes('hủy')
    ) {
      return { label: 'Đã huỷ', color: '#d9534f', bg: 'rgba(217,83,79,0.12)', dot: '#d9534f' } as const;
    }

    // Confirmed / success
    if (
      ['CONFIRMED','CONFIRMER','APPROVED','SUCCESS'].includes(upper) ||
      lower.includes('xác nhận')
    ) {
      return { label: 'Đã xác nhận', color: '#2ca06f', bg: 'rgba(44,160,111,0.12)', dot: '#2ca06f' } as const;
    }

    // Fallback
    return { label: raw.trim() ? raw : 'Trạng thái', color: '#6a6a6a', bg: 'rgba(106,106,106,0.12)', dot: '#6a6a6a' } as const;
  }, [detail?.status]);

  const bookingCode = useMemo(() => String(detail?.bookingId || bookingId || ''), [detail?.bookingId, bookingId]);

  const paidMeta = useMemo(() => {
    const s = (detail?.status || '').toLowerCase();
    const upper = (detail?.status || '').replace(/\s+/g, '_').toUpperCase();
    if (s.includes('paid') || s.includes('success') || s.includes('đã thanh toán')) {
      return { label: 'Đã thanh toán', color: '#2ca06f' };
    }
    if (upper === 'PENDING' || s.includes('chờ')) {
      return { label: 'Chưa thanh toán', color: '#e6a23c' };
    }
    return { label: 'Trạng thái không xác định', color: '#6a6a6a' };
  }, [detail?.status]);

  const formatVnd = (val?: number) => {
    try { return new Intl.NumberFormat('vi-VN').format(Math.round(val || 0)) + 'đ'; } catch { return `${Math.round(val || 0)}đ`; }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f4f7f5' }}>
      {/* Header */}
      <LinearGradient colors={['#6bbe92', '#7ed08f']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.header, {
          paddingTop: Platform.OS === 'android' ? topInset + 8 : 28,
          paddingBottom: Platform.OS === 'android' ? 16 : 16,
        }]}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Chi tiết đặt lịch</Text>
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
            <InfoRow label="Tên khách" value={userName || '—'} />
            <InfoRow label="Email" value={userEmail || '—'} />
            <InfoRow label="Số điện thoại" value={userPhone || '—'} />
          </View>

          {/* Booking info */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="information-circle-outline" size={18} color="#2ca06f" />
              <Text style={styles.cardHeaderText}>Thông tin lịch đặt</Text>
            </View>
            <View style={{ marginTop: 8 }} />
            {/* New row: explicit status with left label for alignment */}
            <InfoRow label="Trạng thái" rightPill={statusMeta} />
            {/* Field name row aligned with labels */}
            <InfoRow label="Tên sân" value={detail.fieldName || '—'} />
            <InfoRow label="Địa chỉ" value={detail.fieldAddress || '—'} multiline />
            <InfoRow label="Liên hệ" value={detail.ownerEmail || '—'} />
            {/* Note */}
            {detail.note ? (
              <InfoRow label="Ghi chú" value={detail.note} multiline />
            ) : null}
            {/* Court names per slot with times, formatted as two columns; label placed above */}
            <View style={{ marginTop: 6 }}>
              <Text style={styles.infoLabel}>Sơ đồ</Text>
              {Array.isArray(detail.slots) && detail.slots.length > 0 ? (
                detail.slots.map((s, idx) => (
                  <View key={`court-${s.date}-${s.startTime}-${s.endTime}-${idx}`} style={styles.rowBetween}>
                    <Text style={styles.colLeft}>{s.courtName || '—'}</Text>
                    <Text style={styles.colRight}>{s.date} • {s.startTime} - {s.endTime}</Text>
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
            {detail.paymentProof ? (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.infoLabel}>Bằng chứng thanh toán</Text>
                <Image
                  source={{ uri: detail.paymentProof }}
                  style={{ width: '100%', height: 240, borderRadius: 8, marginTop: 6 }}
                  resizeMode="contain"
                  onError={(e) => {
                    console.warn('[PaymentProof][Profile] failed to load:', detail.paymentProof, e?.nativeEvent?.error);
                  }}
                />

              </View>
            ) : null}
          </View>

          {/* Removed cancel booking button as requested */}
        </ScrollView>
      )}
    </View>
  );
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
  header: {
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
  },
  headerBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.25)'
  },
  headerTitle: { color: '#fff', fontWeight: '700' },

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
  slotRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  slotText: { color: '#1a1c1e', marginLeft: 6 },
  // Two-column court/time styles
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  colLeft: { color: '#1a1c1e' },
  colRight: { color: '#1a1c1e', textAlign: 'right' },
  cancelBtn: {
    backgroundColor: '#e2584a',
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
  },
  cancelBtnText: { color: '#fff', fontWeight: '700' },
});
