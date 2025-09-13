import { deleteOwnerCourt, getOwnerCourts, getOwnerFields, OwnerField, updateOwnerCourt } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function EditCourtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
      if (!u?.id || !id) return;
      const [fs, cs] = await Promise.all([
        getOwnerFields(Number(u.id)),
        getOwnerCourts(Number(u.id)),
      ]);
      setFields(fs);
      const c = cs.find(x => String(x.id) === String(id));
      if (c) {
        setName(c.name || '');
        setCode(c.code || '');
        setFieldId(c.fieldId);
      }
    })();
  }, [id]);

  const onSave = async () => {
    if (!id) return;
    const ok = await updateOwnerCourt(Number(id), { name: name.trim(), code: code.trim(), fieldId });
  if (ok) router.replace('/owner/courts');
    else Alert.alert('Không thể cập nhật');
  };

  const onDelete = async () => {
    if (!id) return;
    const ok = await deleteOwnerCourt(Number(id));
  if (ok) router.replace('/owner/courts');
    else Alert.alert('Không thể xóa');
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <LinearGradient colors={["#6bbe92", "#7ed08f"]} style={{ paddingTop: topInset, paddingBottom: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity onPress={() => { router.replace({ pathname: '/owner/courts' as any }); }} style={{ padding: 8, marginRight: 4 }}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Sửa sân con</Text>
        </View>
        <TouchableOpacity onPress={onDelete} style={{ padding: 8 }}>
          <Ionicons name="trash-outline" size={22} color="#fff" />
        </TouchableOpacity>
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
