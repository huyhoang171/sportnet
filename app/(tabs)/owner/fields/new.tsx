import { createOwnerField } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function NewFieldScreen() {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  useEffect(() => {
    (async () => {
      const u = await cacheService.getCurrentUser();
      const role = (u as any)?.Role || u?.role;
      if (role !== 'OWNER') {
        router.replace('/(tabs)/profile/index');
      }
    })();
  }, []);

  const onSave = async () => {
    const u = await cacheService.getCurrentUser();
    if (!u?.id) return;
    if (!name.trim()) return Alert.alert('Thiếu tên sân');
    const created = await createOwnerField(Number(u.id), { name: name.trim(), address: address.trim() });
    if (created) {
      router.replace('/owner/fields');
    } else {
      Alert.alert('Không thể tạo sân');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <LinearGradient colors={["#6bbe92", "#7ed08f"]} style={{ paddingTop: topInset, paddingBottom: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }}>
  <TouchableOpacity onPress={() => router.replace('/owner/fields')} style={{ padding: 8, marginRight: 4 }}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Thêm sân</Text>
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
