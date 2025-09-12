import { Ionicons as Icon } from '@expo/vector-icons';
import axios from 'axios';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Linking, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import ViewShot from 'react-native-view-shot';
import { useUser } from '../../context/UserContext';
import { buildVietQrFromSettings, createBookingWithProof, getOwnerIdByCourt, getOwnerIdByField, getQrByCourt, getQrByField } from '../../services/api'; // Import booking APIs
import { getVietqrSettings, type VietqrSettings } from '../../services/api.service';

// Placeholder QR image if remote not available
const QR_CODE_IMAGE = require('../../assets/images/QR.jpg');

export default function PaymentScreen() {
    const { user } = useUser(); // Lấy thông tin người dùng từ context
    const params = useLocalSearchParams();
    const router = useRouter();
    const viewShotRef = useRef<ViewShot>(null);
    const [phone, setPhone] = useState<string | null>(null);
    const [paymentProof, setPaymentProof] = useState<string | null>(null);
    // Lazily request Media Library permission only when needed to avoid Expo Go manifest mismatch
    const [hasMediaPermission, setHasMediaPermission] = useState<boolean | null>(null);
    const [qrUrl, setQrUrl] = useState<string | null>(null);
    const [vietqr, setVietqr] = useState<{ imageUrl: string; quickLink: string } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false); // 2. THÊM STATE LOADING
    const [note, setNote] = useState(''); // State for note

    // Thêm state để lưu thông tin ngân hàng và mã ngân hàng
    const [bank, setBank] = useState('BIDV'); // Giá trị mặc định là BIDV
    const [code, setCode] = useState('5602000488'); // Giá trị mặc định là 5602000488

    // Xử lý dữ liệu nhận được
    const venueName = params.venueName as string;
    const venueAddress = params.venueAddress as string;
    const totalPrice = parseFloat(params.totalPrice as string);
    const selectedDateString = params.selectedDateString as string; // Nhận ngày đã chọn
    const fieldIdParam = params.fieldId as string | undefined;
    type Slot = { courtId: number; time: string }; // courtId nên là number
    const selectedSlots: Slot[] = JSON.parse(params.selectedSlots as string);

    // Fetch VietQR auto-pay (if enabled) and fallback QR image
    useEffect(() => {
        const fetchQr = async () => {
            try {
                // Try resolve ownerId from fieldId to get VietQR settings
                let ownerId: number | null = null;
                if (fieldIdParam) {
                    ownerId = await getOwnerIdByField(Number(fieldIdParam));
                } else if (selectedSlots?.[0]?.courtId) {
                    ownerId = await getOwnerIdByCourt(Number(selectedSlots[0].courtId));
                }
                if (ownerId) {
                    const settings: VietqrSettings | null = await getVietqrSettings(ownerId);
                    const anyS: any = settings || {};
                    const isEnabled = !!(anyS.vietqr_is_enabled ?? anyS.is_enabled ?? anyS.enabled ?? anyS.vietqrEnabled);
                    const bankCode = anyS.vietqr_bank_code ?? anyS.bank_code ?? anyS.bankCode;
                    const accountNumber = anyS.vietqr_account_number ?? anyS.account_number ?? anyS.accountNumber;
                    const bankOk = !!bankCode && !!accountNumber;
                    if (isEnabled && bankOk) {
                        // Compose addInfo: prefix + booking meta (date, first court)
                        const prefix = anyS.vietqr_addinfo_prefix || anyS.addinfo_prefix || 'SPORTNET';
                        const firstCourtId = selectedSlots?.[0]?.courtId;
                        const addInfo = `${prefix}-${selectedDateString}-${firstCourtId ?? ''}`;
                        const built = buildVietQrFromSettings(settings!, Math.round(totalPrice), addInfo);
                        if (built) {
                            setVietqr(built);
                            setQrUrl(built.imageUrl);
                            return;
                        }
                    }
                }
                // Try by the first selected court (they belong to same field)
                const firstCourtId = selectedSlots?.[0]?.courtId;
                if (firstCourtId) {
                    const byCourt = await getQrByCourt(Number(firstCourtId));
                    if (byCourt) { setQrUrl(byCourt); return; }
                }
                // Fallback: by fieldId if provided
                if (fieldIdParam) {
                    const byField = await getQrByField(Number(fieldIdParam));
                    if (byField) { setQrUrl(byField); return; }
                }
                setQrUrl(null);
            } catch (e) {
                setQrUrl(null);
            }
        };
        fetchQr();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Hàm chọn ảnh bằng chứng thanh toán
    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [4, 3],
            quality: 1,
        });

        if (!result.canceled) {
            setPaymentProof(result.assets[0].uri);
        }
    };

    // Hàm lưu mã QR vào thư viện
    const saveQrCode = async () => {
        try {
            // In Expo Go on Android, requesting MediaLibrary permissions may include AUDIO which isn't declared.
            // Provide a graceful fallback instead of crashing.
            if (Platform.OS === 'android' && Constants.appOwnership === 'expo') {
                Alert.alert(
                    'Không thể lưu vào Thư viện trong Expo Go',
                    'Vui lòng chụp màn hình mã QR hoặc mở ảnh VietQR để lưu thủ công. Để lưu trực tiếp, hãy build ứng dụng (dev client).'
                );
                return;
            }

            // Lazy import to avoid initializing native module until necessary
            const MediaLibrary: typeof import('expo-media-library') = await import('expo-media-library');

            if (hasMediaPermission !== true) {
                const perm = await MediaLibrary.requestPermissionsAsync();
                const granted = perm.status === 'granted';
                setHasMediaPermission(granted);
                if (!granted) {
                    Alert.alert('Quyền truy cập bị từ chối', 'Vui lòng cấp quyền truy cập thư viện ảnh để lưu mã QR.');
                    return;
                }
            }

            if (viewShotRef.current && typeof viewShotRef.current.capture === 'function') {
                const uri = await viewShotRef.current.capture();
                const asset = await MediaLibrary.createAssetAsync(uri);
                await MediaLibrary.createAlbumAsync('SportNet QR', asset, false);
                Alert.alert('Thành công', 'Đã lưu mã QR vào thư viện ảnh của bạn.');
            } else {
                Alert.alert('Lỗi', 'Không thể truy cập mã QR. Vui lòng thử lại.');
            }
        } catch (error: any) {
            const msg = typeof error?.message === 'string' ? error.message : String(error);
            // Handle Android 13+ AUDIO permission mismatch gracefully
            if (/AUDIO permission/i.test(msg)) {
                Alert.alert(
                    'Thiếu quyền AUDIO trong Expo Go',
                    'Expo Go không khai báo quyền READ_MEDIA_AUDIO. Vui lòng chụp màn hình để lưu hoặc build ứng dụng/dev client để lưu trực tiếp.'
                );
                return;
            }
            console.error('saveQrCode error', error);
            Alert.alert('Lỗi', 'Không thể lưu mã QR. Vui lòng thử lại.');
        }
    };
    const handleSubmitBooking = async () => {
        if (!paymentProof) {
            Alert.alert("Thiếu thông tin", "Vui lòng tải lên bằng chứng thanh toán.");
            return;
        }

        // Kiểm tra xem đã có thông tin user chưa
        if (!user || !user.id) {
            Alert.alert("Lỗi xác thực", "Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.");
            return;
        }

        setIsSubmitting(true);
        try {
            // --- Chuẩn bị payload dữ liệu gửi lên backend ---
            const userId = user.id; // SỬ DỤNG USER ID TỪ CONTEXT

            const slotsToSubmit = selectedSlots.map(slot => {
                const localTime = new Date(`${selectedDateString}T${slot.time}:00`);
                // Chuyển đổi thời gian sang UTC trước khi gửi
                const startTimeISO = new Date(localTime.getTime() - (localTime.getTimezoneOffset() * 60000)).toISOString();
                return {
                    courtId: Number(slot.courtId),
                    startTime: startTimeISO,
                };
            });

            const bookingData = {
                userId,
                fullname: user.fullname, // Include fullname
                phone: user.phone,       // Include phone
                note,                    // Include note
                slots: slotsToSubmit
            };

            // --- Gọi API mới ---
            await createBookingWithProof(bookingData, paymentProof);

            Alert.alert(
                "Đặt sân thành công!",
                "Yêu cầu của bạn đã được gửi. Vui lòng chờ chủ sân xác nhận.",
                [{ text: "OK", onPress: () => router.replace('/(tabs)/booking') }] // Điều hướng về trang đặt sân
            );

        } catch (error) {
            if (typeof error === 'object' && error !== null) {
                const err = error as { response?: { data?: any }, message?: string };
                console.error("Lỗi khi tạo booking:", err.response?.data || err.message);
                const errorMessage = err.response?.data?.message || "Đã có lỗi xảy ra. Vui lòng thử lại.";
                Alert.alert("Đặt sân thất bại", errorMessage);
            } else {
                console.error("Lỗi khi tạo booking:", error);
                Alert.alert("Đặt sân thất bại", "Đã có lỗi xảy ra. Vui lòng thử lại.");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    useEffect(() => {
        const fetchPhone = async () => {
            if (user?.id) {
                try {
                    const response = await axios.get(`/user/${user.id}/phone`);
                    if (response.data.success) {
                        setPhone(response.data.phone);
                    } else {
                        console.error('Failed to fetch phone:', response.data.message);
                    }
                } catch (error) {
                    console.error('Error fetching phone:', error);
                }
            }
        };

        fetchPhone();
    }, [user]);

    // Lấy thông tin ngân hàng và mã ngân hàng
    useEffect(() => {
        const fetchAccountInfo = async () => {
            try {
                const response = await axios.get('/account'); // Gọi API để lấy thông tin ngân hàng và mã ngân hàng
                if (response.data.success) {
                    setBank(response.data.bank || 'BIDV'); // Nếu không có giá trị, dùng giá trị mặc định
                    setCode(response.data.code || '5602000488');
                } else {
                    console.error('Không thể lấy thông tin tài khoản:', response.data.message);
                }
            } catch (error) {
                console.error('Lỗi khi lấy thông tin tài khoản:', error);
            }
        };

        fetchAccountInfo();
    }, []); // Chỉ gọi một lần khi component được mount

    return (
        <SafeAreaView style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar barStyle="dark-content" />

            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()}><Icon name="arrow-back" size={24} color="#333" /></TouchableOpacity>
                <Text style={styles.headerTitle}>Xác nhận & Thanh toán</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContainer}>
                {/* Thông tin đặt sân */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>{venueName}</Text>
                    <Text style={styles.sectionSubtitle}>{venueAddress}</Text>
                </View>
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Thông tin người đặt</Text>
                    <Text>Họ và tên: {user?.fullname || 'Không có thông tin'}</Text>
                    <Text>Số điện thoại: {user?.phone || 'Không có thông tin'}</Text>
                </View>

                {/* Chi tiết khung giờ */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Khung giờ đã chọn</Text>
                    {selectedSlots.map(({ courtId, time }, index) => (
                        <View key={index} style={styles.slotItem}>
                            <Text style={styles.slotText}>Sân {courtId} - {selectedDateString} {time}</Text>
                            <Text style={styles.slotPrice}>{(totalPrice / selectedSlots.length).toLocaleString('vi-VN')}đ</Text>
                        </View>
                    ))}
                    <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>TỔNG CỘNG</Text>
                        <Text style={styles.totalPrice}>{totalPrice.toLocaleString('vi-VN')}đ</Text>
                    </View>
                </View>

                {/* Mã QR */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Quét mã để thanh toán</Text>
                    <View style={styles.qrContainer}>
                        <ViewShot ref={viewShotRef} options={{ format: 'jpg', quality: 1 }}>
                            {qrUrl ? (
                                <Image source={{ uri: qrUrl }} style={styles.qrImage} />
                            ) : (
                                <Image source={QR_CODE_IMAGE} style={styles.qrImage} />
                            )}
                        </ViewShot>
                        <View style={styles.buttonRow}>
                            <TouchableOpacity style={styles.downloadButton} onPress={saveQrCode}>
                                <Icon name="download-outline" size={18} color="#6BBE92" />
                                <Text style={styles.downloadButtonText}>Tải mã QR</Text>
                            </TouchableOpacity>

                            {vietqr?.imageUrl ? (
                                <TouchableOpacity
                                    style={[styles.downloadButton, { marginLeft: 10 }]} // đổi marginTop thành marginLeft
                                    onPress={() => Linking.openURL(vietqr.imageUrl)}
                                >
                                    <Icon name="open-outline" size={18} color="#6BBE92" />
                                    <Text style={styles.downloadButtonText}>Mở ảnh VietQR</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    </View>
                </View>

                {/* Upload bằng chứng */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Tải lên bằng chứng giao dịch</Text>
                    <TouchableOpacity style={styles.uploadBox} onPress={pickImage}>
                        {paymentProof ? (
                            <Image source={{ uri: paymentProof }} style={styles.proofImage} />
                        ) : (
                            <>
                                <Icon name="cloud-upload-outline" size={40} color="#A0A0A0" />
                                <Text style={styles.uploadText}>Nhấn để chọn ảnh</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>

                {/* Thông tin người đặt */}
                

                {/* Ghi chú */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Ghi chú</Text>
                    <TextInput
                        style={styles.noteInput}
                        placeholder="Nhập ghi chú..."
                        value={note}
                        onChangeText={setNote}
                    />
                </View>
            </ScrollView>

            {/* 4. CẬP NHẬT NÚT BẤM */}
            <View style={styles.footer}>
                <TouchableOpacity
                    style={[styles.submitButton, (!paymentProof || isSubmitting) && styles.submitButtonDisabled]}
                    disabled={!paymentProof || isSubmitting}
                    onPress={handleSubmitBooking}
                >
                    <Text style={styles.submitButtonText}>
                        {isSubmitting ? "Đang xử lý..." : "Gửi và Hoàn tất"}
                    </Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 8,
    },

    container: { flex: 1, backgroundColor: '#F0F4F3' },
    header: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        padding: 15, 
        borderBottomWidth: 1, 
        borderColor: '#E0E0E0', 
        backgroundColor: '#FFF', 
        paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 18 : 25, 
        paddingBottom: 25 
    },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
    scrollContainer: { padding: 15 },
    section: { backgroundColor: '#FFF', borderRadius: 12, padding: 15, marginBottom: 15 },
    sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 10 },
    sectionSubtitle: { fontSize: 14, color: '#888' },
    slotItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
    slotText: { color: '#555' },
    slotPrice: { color: '#555', fontWeight: '500' },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, marginTop: 5 },
    totalLabel: { color: '#333', fontWeight: 'bold' },
    totalPrice: { color: '#6BBE92', fontSize: 18, fontWeight: 'bold' },
    qrContainer: { alignItems: 'center' },
    qrImage: { width: 300, height: 386, marginBottom: 10 },
    downloadButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E8F5E9', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 20 },
    downloadButtonText: { color: '#6BBE92', fontWeight: '500', marginLeft: 8 },
    uploadBox: { height: 150, borderWidth: 2, borderColor: '#E0E0E0', borderStyle: 'dashed', borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F9F9F9' },
    uploadText: { color: '#A0A0A0', marginTop: 8 },
    proofImage: { width: '100%', height: '100%', borderRadius: 10 },
    footer: { padding: 15, backgroundColor: '#FFF', borderTopWidth: 1, borderColor: '#E0E0E0' },
    submitButton: { backgroundColor: '#6BBE92', height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    submitButtonDisabled: { backgroundColor: '#A5D6A7' },
    submitButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
    noteInput: {
        borderWidth: 1,
        borderColor: '#E0E0E0',
        borderRadius: 8,
        padding: 10,
        marginTop: 10,
        backgroundColor: '#FFF',
    },
});