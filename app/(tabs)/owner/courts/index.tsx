import { getOwnerCourts, getOwnerFields, OwnerCourt, OwnerField } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, RefreshControl, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function OwnerCourtsScreen() {
  const [courts, setCourts] = useState<OwnerCourt[]>([]);
  const [fields, setFields] = useState<OwnerField[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  const load = useCallback(async (fieldId?: number) => {
    setLoading(true);
    try {
      const u = await cacheService.getCurrentUser();
      if (!u?.id) return;
      const [fs, cs] = await Promise.all([
        getOwnerFields(Number(u.id)),
        getOwnerCourts(Number(u.id), fieldId),
      ]);
      setFields(fs);
      setCourts(cs);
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
    await load(selectedFieldId);
    setRefreshing(false);
  }, [load, selectedFieldId]);

  const FieldFilter = () => (
    <View style={styles.filterRow}>
      <TouchableOpacity
        style={[styles.filterChip, !selectedFieldId && styles.filterChipActive]}
        onPress={() => { setSelectedFieldId(undefined); load(undefined); }}
      >
        <Text style={[styles.filterText, !selectedFieldId && styles.filterTextActive]}>Tất cả</Text>
      </TouchableOpacity>
      {fields.map((f) => (
        <TouchableOpacity key={f.id}
          style={[styles.filterChip, selectedFieldId === f.id && styles.filterChipActive]}
          onPress={() => { setSelectedFieldId(f.id); load(f.id); }}>
          <Text style={[styles.filterText, selectedFieldId === f.id && styles.filterTextActive]} numberOfLines={1}>{f.name}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <LinearGradient colors={["#6bbe92", "#7ed08f"]} style={{ paddingTop: topInset, paddingBottom: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => {
              router.replace({ pathname: '/owner' as any });
            }}
            style={{ padding: 8, marginRight: 4 }}
          >
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Quản lý sân con</Text>
        </View>
  <TouchableOpacity onPress={() => router.push('/owner/courts/new' as any)} style={{ padding: 8 }}>
          <Ionicons name="add-circle-outline" size={24} color="#fff" />
        </TouchableOpacity>
      </LinearGradient>

      <FlatList
        data={courts}
        keyExtractor={(i) => String(i.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={<FieldFilter />}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.item} onPress={() => router.push({ pathname: '/owner/courts/[id]' as any, params: { id: String(item.id) } })}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.sub} numberOfLines={1}>{item.fieldName || '—'}{item.code ? ` • ${item.code}` : ''}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </TouchableOpacity>
        )}
        ListEmptyComponent={!loading ? (
          <View style={{ alignItems: 'center', padding: 24 }}>
            <Text style={{ color: '#666' }}>Chưa có sân con</Text>
          </View>
        ) : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  filterChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#f1f5f9' },
  filterChipActive: { backgroundColor: '#e8f5ea' },
  filterText: { color: '#334155', fontSize: 13 },
  filterTextActive: { color: '#2e7d32', fontWeight: '700' },
  item: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },
  name: { fontSize: 16, fontWeight: '600', color: '#111' },
  sub: { marginTop: 2, fontSize: 13, color: '#666' },
});
