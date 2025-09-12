import bankData from '@/data/bankData.json';
import { API_BASE_URL, getVietqrSettings, updateVietqrSettings, uploadQrPayment } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Keyboard, KeyboardAvoidingView, Modal, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function OwnerQrPaymentScreen() {
  const [currentQr, setCurrentQr] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  // VietQR settings state
  const [autoPay, setAutoPay] = useState<boolean>(false);
  const [bankCode, setBankCode] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountName, setAccountName] = useState<string>('');
  const [addinfoPrefix, setAddinfoPrefix] = useState<string>('');
  const [savingVietqr, setSavingVietqr] = useState<boolean>(false);
  const [bankPickerVisible, setBankPickerVisible] = useState<boolean>(false);
  const [kbVisible, setKbVisible] = useState<boolean>(false);
  const bottomPad = kbVisible ? 0 : 0;
  const scrollRef = useRef<ScrollView>(null);

  const scrollToEndSoon = useCallback(() => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        try { scrollRef.current?.scrollToEnd({ animated: true }); } catch { }
      }, 60);
    });
  }, []);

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
      // Load VietQR settings
      const settings = await getVietqrSettings(Number(user.id));
      if (settings) {
        setAutoPay(Boolean(settings.vietqr_is_enabled));
        setBankCode(settings.vietqr_bank_code || '');
        setAccountNumber(settings.vietqr_account_number || '');
        setAccountName(settings.vietqr_account_name || '');
        setAddinfoPrefix(settings.vietqr_addinfo_prefix || '');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onShow = () => setKbVisible(true);
    const onHide = () => setKbVisible(false);
    const subs = [
      Keyboard.addListener('keyboardDidShow', onShow),
      Keyboard.addListener('keyboardDidHide', onHide),
      Keyboard.addListener('keyboardWillShow', onShow),
      Keyboard.addListener('keyboardWillHide', onHide),
    ];
    return () => subs.forEach(s => s?.remove());
  }, []);

  // Reset padding when leaving this screen
  useFocusEffect(
    React.useCallback(() => {
      return () => setKbVisible(false);
    }, [])
  );

  // When keyboard opens, nudge scroll to reveal bottom inputs
  useEffect(() => {
    if (kbVisible) scrollToEndSoon();
  }, [kbVisible, scrollToEndSoon]);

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

  const handleSaveVietqr = useCallback(async () => {
    try {
      const user = await cacheService.getCurrentUser();
      if (!user?.id) return;
      setSavingVietqr(true);
      const resp = await updateVietqrSettings(Number(user.id), {
        vietqr_is_enabled: autoPay,
        vietqr_bank_code: bankCode?.trim() || undefined,
        vietqr_account_number: accountNumber?.trim() || undefined,
        vietqr_account_name: accountName?.trim() || undefined,
        vietqr_addinfo_prefix: addinfoPrefix?.trim() || undefined,
      });
      if (!resp?.success) {
        Alert.alert('Lỗi', resp?.message || 'Cập nhật VietQR thất bại');
      } else {
        Alert.alert('Thành công', 'Đã cập nhật cấu hình VietQR');
      }
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể cập nhật VietQR');
    } finally {
      setSavingVietqr(false);
    }
  }, [autoPay, bankCode, accountNumber, accountName, addinfoPrefix]);

  return (
    <SafeAreaView style={styles.container}>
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
        <TouchableOpacity onPress={() => router.replace('/(tabs)/owner' as any)} style={{ padding: 8, marginRight: 12 }}>
          <Ionicons name="arrow-back" size={22} color="#ffffffff" />
        </TouchableOpacity>
        <Text style={{ color: '#ffffffff', fontSize: 18, fontWeight: '700' }}>Quản lý ảnh thanh toán</Text>
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        enabled
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ padding: 0, paddingBottom: bottomPad }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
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
          {/* VietQR settings */}
          <View style={[styles.card, { marginTop: 16 }]}>
            <Text style={styles.title}>Tự động thanh toán </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ fontSize: 14, color: '#333', fontWeight: '600' }}>Kích hoạt</Text>
              <Switch value={autoPay} onValueChange={setAutoPay} thumbColor={autoPay ? '#34a853' : undefined} />
            </View>

            <View style={styles.fieldRow}>
              <Text style={styles.label}>Ngân hàng</Text>
              <TouchableOpacity style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]} onPress={() => setBankPickerVisible(true)}>
                <Text style={{ color: bankCode ? '#111' : '#999' }}>
                  {bankCode ? `${bankCode} - ${(bankData as any[]).find(b => b.code === bankCode)?.name || ''}` : 'Chọn ngân hàng hỗ trợ'}
                </Text>
                <Ionicons name="chevron-down" size={18} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.fieldRow}>
              <Text style={styles.label}>Số tài khoản</Text>
              <TextInput
                style={styles.input}
                placeholder="Nhập số tài khoản"
                keyboardType="number-pad"
                value={accountNumber}
                onChangeText={setAccountNumber}
              />
            </View>

            <View style={styles.fieldRow}>
              <Text style={styles.label}>Tên chủ tài khoản</Text>
              <TextInput
                style={styles.input}
                placeholder="Nhập tên chủ TK"
                value={accountName}
                onChangeText={setAccountName}
                onFocus={scrollToEndSoon}
                returnKeyType="done"
                blurOnSubmit={true}
              />
            </View>

            <View style={styles.fieldRow}>
              <Text style={styles.label}>Tiền tố nội dung</Text>
              <TextInput
                style={styles.input}
                placeholder="VD: SPORTNET-BOOKING"
                value={addinfoPrefix}
                onChangeText={setAddinfoPrefix}
                autoCapitalize="characters"
                onFocus={scrollToEndSoon}
                returnKeyType="done"
                blurOnSubmit={true}
              />
            </View>

            <TouchableOpacity disabled={savingVietqr} onPress={handleSaveVietqr} style={[styles.saveBtn, savingVietqr && { opacity: 0.7 }]}>
              {savingVietqr ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="save-outline" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.uploadText}>Lưu cấu hình VietQR</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {/* Bank picker modal */}
      <Modal visible={bankPickerVisible} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 12, maxHeight: '70%' }}>
            <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 16, fontWeight: '700' }}>Chọn ngân hàng</Text>
              <TouchableOpacity onPress={() => setBankPickerVisible(false)} style={{ padding: 6 }}>
                <Ionicons name="close" size={20} color="#333" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={(bankData as any[]).filter(b => b.supportsVietQR)}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={{ paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#f3f3f3' }}
                  onPress={() => {
                    setBankCode(item.code);
                    setBankPickerVisible(false);
                  }}
                >
                  <Text style={{ fontSize: 15, color: '#111' }}>{item.name}</Text>
                  <Text style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{item.code}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
  uploadBtn: { marginTop: 14, backgroundColor: '#6bbe92', paddingVertical: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  uploadText: { color: '#fff', fontWeight: '700' },
  fieldRow: { marginTop: 12 },
  label: { fontSize: 12, color: '#666', marginBottom: 6 },
  input: { backgroundColor: '#fafafa', borderWidth: StyleSheet.hairlineWidth, borderColor: '#eee', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, color: '#111' },
  saveBtn: { marginTop: 16, backgroundColor: '#6bbe92', paddingVertical: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
});
