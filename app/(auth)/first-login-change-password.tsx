import { changePasswordFirstLogin } from '@/services/api.service';
import { cacheService } from '@/services/cache.service';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function FirstLoginChangePassword() {
  const router = useRouter();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const validations = useMemo(() => {
    const errors: string[] = [];
    if (!oldPassword) errors.push('Nhập mật khẩu tạm');
    if (!newPassword) errors.push('Nhập mật khẩu mới');
    if (newPassword && newPassword.length < 6) errors.push('Mật khẩu mới tối thiểu 6 ký tự');
    if (newPassword && !/[A-Za-z]/.test(newPassword)) errors.push('Mật khẩu mới cần chữ cái');
    if (newPassword && !/\d/.test(newPassword)) errors.push('Mật khẩu mới cần số');
    if (confirmPassword && newPassword !== confirmPassword) errors.push('Xác nhận mật khẩu không khớp');
    return errors;
  }, [oldPassword, newPassword, confirmPassword]);

  const canSubmit = validations.length === 0 && !!oldPassword && !!newPassword && !!confirmPassword && !submitting;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    try {
      setSubmitting(true);
      const user = await cacheService.getUserData();
      if (!user?.id) {
        Alert.alert('Lỗi', 'Không xác định được tài khoản. Vui lòng đăng nhập lại.');
        return;
      }
      const res = await changePasswordFirstLogin(user.id, oldPassword, newPassword);
      if (!res.success) {
        Alert.alert('Thất bại', res.message || 'Đổi mật khẩu không thành công');
        return;
      }
      // Đánh dấu đã qua lần đăng nhập đầu tiên và cập nhật cache
      await cacheService.updateUserData({ lastLogin: new Date().toISOString(), firstlogin: false });
      Alert.alert('Thành công', 'Đổi mật khẩu thành công.', [
        { text: 'Vào ứng dụng', onPress: () => router.replace('/(tabs)/home') }
      ]);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể đổi mật khẩu');
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, oldPassword, newPassword, router]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient colors={['#f0f7ff', '#eefbf5', '#f7f8fc']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.title}>Đổi mật khẩu lần đầu</Text>
            <Text style={styles.subtitle}>Vui lòng nhập mật khẩu tạm đã gửi email và tạo mật khẩu mới.</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Mật khẩu tạm</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={18} color="#20b584" style={{ marginRight: 8 }} />
                <TextInput
                  value={oldPassword}
                  onChangeText={setOldPassword}
                  secureTextEntry={!showOld}
                  placeholder="Nhập mật khẩu tạm"
                  style={styles.input}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowOld(p => !p)} style={styles.eyeBtn}>
                  <Ionicons name={showOld ? 'eye-off-outline' : 'eye-outline'} size={18} color="#666" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Mật khẩu mới</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="key-outline" size={18} color="#20b584" style={{ marginRight: 8 }} />
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={!showNew}
                  placeholder="Tối thiểu 6 ký tự chữ và số"
                  style={styles.input}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowNew(p => !p)} style={styles.eyeBtn}>
                  <Ionicons name={showNew ? 'eye-off-outline' : 'eye-outline'} size={18} color="#666" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Xác nhận mật khẩu mới</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="checkmark-done-outline" size={18} color="#20b584" style={{ marginRight: 8 }} />
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirm}
                  placeholder="Nhập lại mật khẩu mới"
                  style={styles.input}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowConfirm(p => !p)} style={styles.eyeBtn}>
                  <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'} size={18} color="#666" />
                </TouchableOpacity>
              </View>
            </View>

            {validations.length > 0 && (
              <View style={styles.errorBox}>
                {validations.map((e, i) => (
                  <Text key={i} style={styles.errorText}>• {e}</Text>
                ))}
              </View>
            )}

            <TouchableOpacity
              disabled={!canSubmit}
              style={[styles.submitBtn, !canSubmit && { opacity: 0.5 }]}
              onPress={handleSubmit}
              activeOpacity={0.85}
            >
              <LinearGradient colors={['#6bbe92', '#7ed08f']} style={styles.submitGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                {submitting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.submitText}>Đổi mật khẩu</Text>}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={styles.cancelBtn} onPress={() => router.replace('/(auth)/login')}>
              <Text style={styles.cancelText}>Quay lại đăng nhập</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, flexGrow: 1, justifyContent: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 24, elevation: 4, shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12 },
  title: { fontSize: 20, fontWeight: '700', color: '#1a1c1e', marginBottom: 6 },
  subtitle: { fontSize: 13, lineHeight: 18, color: '#555', marginBottom: 20 },
  field: { marginBottom: 18 },
  label: { fontSize: 13, fontWeight: '600', color: '#333', marginBottom: 6 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 14, backgroundColor: '#fff', paddingHorizontal: 12, height: 50 },
  input: { flex: 1, fontSize: 15, color: '#1a1c1e' },
  eyeBtn: { padding: 8 },
  errorBox: { backgroundColor: 'rgba(214,69,69,0.08)', padding: 10, borderRadius: 10, marginBottom: 12 },
  errorText: { fontSize: 12, color: '#d64545' },
  submitBtn: { borderRadius: 16, overflow: 'hidden', marginTop: 4 },
  submitGradient: { paddingVertical: 14, alignItems: 'center', borderRadius: 16 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  cancelBtn: { paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  cancelText: { color: '#2ca06f', fontSize: 13, fontWeight: '500' },
});
