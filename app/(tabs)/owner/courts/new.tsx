import { createOwnerCourt, getOwnerFields, OwnerField } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function NewCourtScreen() {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [fieldId, setFieldId] = useState<number | undefined>(undefined);
  const [fields, setFields] = useState<OwnerField[]>([]);
  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  useEffect(() => {
    (async () => {
      const u = await cacheService.getCurrentUser();
      const role = (u as any)?.Role || u?.role;
      if (role !== 'OWNER') {
        router.replace('/(tabs)/profile/index');
        return;
      }
      if (!u?.id) return;
      const fs = await getOwnerFields(Number(u.id));
      setFields(fs);
      if (fs.length) setFieldId(fs[0].id);
    })();
  }, []);

  const onSave = async () => {
    const u = await cacheService.getCurrentUser();
    if (!u?.id) return;
    if (!name.trim() || !fieldId) return Alert.alert('Thiếu thông tin');
    const created = await createOwnerCourt({ ownerId: Number(u.id), fieldId, name: name.trim(), code: code.trim() });
  if (created) router.replace('/owner/courts');
    else Alert.alert('Không thể tạo sân con');
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <LinearGradient colors={["#6bbe92", "#7ed08f"]} style={{ paddingTop: topInset, paddingBottom: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }}>
  <TouchableOpacity onPress={() => router.replace('/owner/courts')} style={{ padding: 8, marginRight: 4 }}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Thêm sân con</Text>
      </LinearGradient>
      <View style={{ padding: 16, gap: 12 }}>
        <Text style={styles.label}>Tên sân con</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Tên" style={styles.input} />
        <Text style={styles.label}>Mã</Text>
        <TextInput value={code} onChangeText={setCode} placeholder="Mã" style={styles.input} />
        <Text style={styles.label}>Thuộc sân</Text>
        <View style={[styles.input, { paddingVertical: 4 }]}>
          {fields.map(f => (
            <TouchableOpacity key={f.id} style={styles.selectRow} onPress={() => setFieldId(f.id)}>
              <View style={[styles.radio, fieldId === f.id && styles.radioActive]} />
              <Text style={{ color: '#111' }}>{f.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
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
  selectRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  radio: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#9ca3af' },
  radioActive: { borderColor: '#34a853', backgroundColor: '#34a853' },
});
