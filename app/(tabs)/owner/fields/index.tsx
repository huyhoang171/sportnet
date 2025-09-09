import { getOwnerFields, OwnerField } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, RefreshControl, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function OwnerFieldsScreen() {
  const [fields, setFields] = useState<OwnerField[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const u = await cacheService.getCurrentUser();
      if (!u?.id) return;
      const data = await getOwnerFields(Number(u.id));
      setFields(data);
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
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Sân của tôi</Text>
      </LinearGradient>

      <FlatList
        data={fields}
        keyExtractor={(i) => String(i.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              {!!item.address && <Text style={styles.addr} numberOfLines={1}>{item.address}</Text>}
            </View>
          </View>
        )}
        ListEmptyComponent={!loading ? (
          <View style={{ alignItems: 'center', padding: 24 }}>
            <Text style={{ color: '#666' }}>Chưa có sân nào</Text>
          </View>
        ) : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },
  name: { fontSize: 16, fontWeight: '600', color: '#111' },
  addr: { marginTop: 2, fontSize: 13, color: '#666' },
});
