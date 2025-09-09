import { API_BASE_URL, uploadQrPayment } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function OwnerQrPaymentScreen() {
  const [currentQr, setCurrentQr] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const topInset = useMemo(() => (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0) + 10, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const user = await cacheService.getCurrentUser();
      if (!user) return;
      const role = (user as any).Role || user.role;
      if (role !== 'OWNER') {
        router.replace('/(tabs)/profile/index');
        return;
      }
      setCurrentQr(user.qrPayment || undefined);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pickAndUpload = useCallback(async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Thiếu quyền', 'Cần quyền truy cập thư viện ảnh để tải QR.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.9,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) return;

      const user = await cacheService.getCurrentUser();
      if (!user?.id) return;
      setUploading(true);
      const response = await uploadQrPayment(Number(user.id), asset.uri);
      if (!response?.success) {
        Alert.alert('Lỗi', response?.message || 'Tải ảnh QR thất bại');
      } else {
        // Server may return relative path; normalize to full URL
        let url = response.qrUrl || '';
        if (url && !url.startsWith('http')) {
          url = API_BASE_URL.replace(/\/$/, '') + (url.startsWith('/') ? url : ('/' + url));
        }
        await cacheService.updateUserData({ qrPayment: url });
        setCurrentQr(url);
        Alert.alert('Thành công', 'Đã cập nhật ảnh QR thanh toán');
      }
    } catch (e: any) {
      console.error('Upload QR error:', e);
      Alert.alert('Lỗi', e?.message || 'Không thể tải ảnh');
    } finally {
      setUploading(false);
    }
  }, []);

  return (
    <View style={styles.container}>
  <LinearGradient colors={["#6bbe92", "#7ed08f"]} style={{ paddingTop: topInset, paddingBottom: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/owner' as any)} style={{ padding: 8, marginRight: 4 }}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Quản lý ảnh thanh toán</Text>
      </LinearGradient>

      <View style={{ padding: 16 }}>
        {loading ? (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <ActivityIndicator />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.title}>Ảnh QR hiện tại</Text>
            {currentQr ? (
              <Image source={{ uri: currentQr }} resizeMode="contain" style={styles.qrImage} />
            ) : (
              <View style={styles.placeholder}> 
                <Ionicons name="qr-code-outline" size={48} color="#bbb" />
                <Text style={{ color: '#999', marginTop: 8 }}>Chưa có ảnh QR</Text>
              </View>
            )}

            <TouchableOpacity disabled={uploading} onPress={pickAndUpload} style={[styles.uploadBtn, uploading && { opacity: 0.7 }]}> 
              {uploading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.uploadText}>Tải ảnh QR lên</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  title: { fontSize: 16, fontWeight: '700', color: '#111', marginBottom: 12 },
  qrImage: { width: '100%', height: 360, borderRadius: 8, backgroundColor: '#fafafa' },
  placeholder: { height: 240, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: '#eee', borderRadius: 8, backgroundColor: '#fafafa' },
  uploadBtn: { marginTop: 14, backgroundColor: '#34a853', paddingVertical: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  uploadText: { color: '#fff', fontWeight: '700' },
});
