import { deleteOwnerField, getOwnerFields, updateOwnerField } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function EditFieldScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  useEffect(() => {
    (async () => {
      const u = await cacheService.getCurrentUser();
      const role = (u as any)?.Role || u?.role;
      if (role !== 'OWNER') {
        router.replace('/(tabs)/profile/index');
        return;
      }
      if (!u?.id || !id) return;
      setLoading(true);
      try {
        const fields = await getOwnerFields(Number(u.id));
        const f = fields.find(x => String(x.id) === String(id));
        if (f) {
          setName(f.name || '');
          setAddress(f.address || '');
        }
      } finally { setLoading(false); }
    })();
  }, [id]);

  const onSave = async () => {
    if (!id) return;
    const ok = await updateOwnerField(Number(id), { name: name.trim(), address: address.trim() });
  if (ok) router.replace('/owner/fields');
    else Alert.alert('Không thể cập nhật');
  };

  const onDelete = async () => {
    if (!id) return;
    const ok = await deleteOwnerField(Number(id));
  if (ok) router.replace('/owner/fields');
    else Alert.alert('Không thể xóa');
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <LinearGradient colors={["#6bbe92", "#7ed08f"]} style={{ paddingTop: topInset, paddingBottom: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity onPress={() => { router.replace({ pathname: '/owner/fields' as any }); }} style={{ padding: 8, marginRight: 4 }}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Sửa sân</Text>
        </View>
        <TouchableOpacity onPress={onDelete} style={{ padding: 8 }}>
          <Ionicons name="trash-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </LinearGradient>
      <View style={{ padding: 16, gap: 12 }}>
        <Text style={styles.label}>Tên sân</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Tên sân" style={styles.input} />
        <Text style={styles.label}>Địa chỉ</Text>
        <TextInput value={address} onChangeText={setAddress} placeholder="Địa chỉ" style={styles.input} />
        <TouchableOpacity onPress={onSave} style={styles.saveBtn}><Text style={styles.saveTxt}>Lưu</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, color: '#374151' },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12 },
  saveBtn: { backgroundColor: '#34a853', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  saveTxt: { color: '#fff', fontWeight: '700' },
});
