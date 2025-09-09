import { Ionicons as Icon } from '@expo/vector-icons';
import { addDays, format, getDay, isSameDay } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getAvailability } from '../../services/api'; // Import API service

// --- DỮ LIỆU CỨNG CÒN LẠI ---
const timeSlots = Array.from({ length: 17 }, (_, i) => `${(i + 6).toString().padStart(2, '0')}:00`);

// --- KIỂU DỮ LIỆU ---
type CourtItem = { id: number; name: string; weekdayPrice: number; weekendPrice: number; };

// --- COMPONENT CHÍNH ---
export default function DirectBookingScreen() {
    const params = useLocalSearchParams();
    const router = useRouter();

    // --- STATE MANAGEMENT ---
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [selectedSlots, setSelectedSlots] = useState<{ courtId: number, time: string }[]>([]);
    const [bookedSlots, setBookedSlots] = useState<Record<string, string[]>>({});
    const [loadingSlots, setLoadingSlots] = useState(true);

    // --- LẤY VÀ XỬ LÝ DỮ LIỆU TỪ PARAMS ---
    const venue = useMemo(() => ({
        id: parseInt(params.id as string),
        name: params.name as string,
        city: params.city as string,
        address: params.address as string,
        weekdayPrice: parseFloat(params.weekdayPrice as string),
        weekendPrice: parseFloat(params.weekendPrice as string),
        // Parse mảng courts từ chuỗi JSON
        courts: JSON.parse(params.courts as string || '[]') as CourtItem[],
    }), [params]);

    // --- GỌI API LẤY LỊCH TRỐNG ---
    useEffect(() => {
            const fetchAvailability = async () => {
                setLoadingSlots(true);
                try {
                    const dateString = format(selectedDate, 'yyyy-MM-dd');
                    const response = await getAvailability(venue.id, dateString);

                    const formattedBookedSlots = response.data.reduce((acc: Record<string, string[]>, slot: any) => {
                        const utcTime = new Date(slot.startTime);
                        const localTime = new Date(utcTime.getTime() + 7 * 60 * 60 * 1000); // Chuyển từ UTC sang GMT+7
                        const time = format(localTime, 'HH:mm');
                        if (!acc[slot.courtId]) acc[slot.courtId] = [];
                        acc[slot.courtId].push(time);
                        return acc;
                    }, {} as Record<string, string[]>);

                    // Kiểm tra xem dữ liệu có đầy đủ không
                    if (Object.keys(formattedBookedSlots).length === 0) {
                        console.warn('Không có dữ liệu khung giờ đã đặt từ API.');
                    }

                    setBookedSlots(formattedBookedSlots);
                } catch (error) {
                    console.error("Lỗi khi lấy lịch trống:", error);
                    setBookedSlots({}); // Reset nếu có lỗi
                } finally {
                    setLoadingSlots(false);
                }
            };

            fetchAvailability();
        }, [selectedDate, venue.id]);

    // --- LOGIC TÍNH TOÁN ---
    const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(new Date(), i)), []);

    const { totalDuration, totalPrice, pricePerSlot } = useMemo(() => {
        const dayOfWeek = getDay(selectedDate);
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        const currentPrice = isWeekend ? venue.weekendPrice : venue.weekdayPrice;
        
        const totalSlots = selectedSlots.length;
        return {
            totalDuration: `${totalSlots}h00`,
            totalPrice: totalSlots * currentPrice,
            pricePerSlot: currentPrice,
        };
    }, [selectedSlots, selectedDate, venue.weekdayPrice, venue.weekendPrice]);

    // --- HÀM XỬ LÝ SỰ KIỆN ---
    const handleSelectSlot = (courtId: number, time: string) => {
        const isBooked = bookedSlots[courtId]?.includes(time);
        if (isBooked) {
            alert('Khung giờ này đã được đặt. Vui lòng chọn khung giờ khác.');
            return;
        }

        const slotIndex = selectedSlots.findIndex(s => s.courtId === courtId && s.time === time);
        if (slotIndex > -1) {
            setSelectedSlots(current => current.filter((_, index) => index !== slotIndex));
        } else {
            setSelectedSlots(current => [...current, { courtId, time }]);
        }
    };

    const isSlotSelected = (courtId: number, time: string) => {
    // Kiểm tra cả courtId và time để đảm bảo tính duy nhất
    return selectedSlots.some(s => s.courtId === courtId && s.time === time);
};

    return (
        <SafeAreaView style={styles.container}>
    ú        <Stack.Screen options={{ headerShown: false }} />
            <StatusBar barStyle="dark-content" />
            
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()}><Icon name="arrow-back" size={24} color="#FFF" /></TouchableOpacity>
                <Text style={styles.headerTitle}>Đặt sân trực quan</Text>
                <View style={{width: 24}} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
                {/* Venue Info */}
                <View style={styles.venueCard}>
                    <View style={styles.venueLogo}><Text style={styles.venueLogoText}>{(venue.name as string).substring(0,2).toUpperCase()}</Text></View>
                    <View style={styles.venueInfo}>
                        <Text style={styles.venueName}>{venue.name}</Text>
                        <Text style={styles.venueLocation}>{venue.city}</Text>
                    </View>
                    <View style={styles.dateDisplay}>
                        <Text style={styles.dateLabel}>Ngày đặt</Text>
                        <Text style={styles.dateText}>{format(selectedDate, 'E dd/LLL', { locale: vi })}</Text>
                    </View>
                </View>

                {/* Date Selector */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Chọn ngày</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {weekDates.map((date, index) => {
                            const isActive = isSameDay(date, selectedDate);
                            return (
                                <TouchableOpacity key={index} style={[styles.dateBox, isActive && styles.activeDateBox]} onPress={() => setSelectedDate(date)}>
                                    <Text style={[styles.dateBoxDay, isActive && styles.activeDateText]}>{format(date, 'E', { locale: vi })}</Text>
                                    <Text style={[styles.dateBoxDate, isActive && styles.activeDateText]}>{format(date, 'd')}</Text>
                                    {isActive && <View style={styles.activeDot} />}
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>

                {/* Legend */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Chú thích</Text>
                    <View style={styles.legendContainer}>
                        <View style={styles.legendItem}><View style={[styles.legendIndicator, styles.indicatorEmpty]} /><Text style={styles.legendText}>Trống</Text></View>
                        <View style={styles.legendItem}><View style={[styles.legendIndicator, styles.indicatorBooked]} /><Text style={styles.legendText}>Đã đặt</Text></View>
                        <View style={styles.legendItem}><View style={[styles.legendIndicator, styles.indicatorSelected]} /><Text style={styles.legendText}>Đang chọn</Text></View>
                    </View>
                </View>
                
                {/* Time Slot Grid */}
                <View style={styles.gridContainer}>
                    {loadingSlots ? (
                        <ActivityIndicator size="large" color="#6BBE92" style={{ marginVertical: 40 }}/>
                    ) : (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View>
                                <View style={styles.gridRow}>
                                    <Text style={[styles.gridCell, styles.courtHeaderCell]}>Sân</Text>
                                    {timeSlots.map(time => <Text key={time} style={[styles.gridCell, styles.timeHeaderCell]}>{time}</Text>)}
                                </View>
                                {venue.courts.map(court => (
                                    <View key={court.id} style={styles.gridRow}>
                                        <View style={[styles.gridCell, styles.courtHeaderCell]}><View style={styles.courtCircle}><Text style={styles.courtText}>{court.name}</Text></View></View>
                                        {timeSlots.map(time => {
                                            const isBooked = bookedSlots[court.id]?.includes(time);
                                            const isSelected = isSlotSelected(court.id, time);
                                            const currentPriceString = (pricePerSlot / 1000).toFixed(2);
                                            return (
                                                <TouchableOpacity 
                                                    key={time} 
                                                    style={[styles.gridCell, styles.slotCell, isBooked ? styles.slotBooked : (isSelected ? styles.slotSelected : styles.slotAvailable)]}
                                                    onPress={() => !isBooked && handleSelectSlot(court.id, time)}
                                                    disabled={isBooked}
                                                >
                                                    {isBooked ? <Text style={styles.slotBookedText}>X</Text> : (isSelected ? <Icon name="checkmark-sharp" size={18} color="#FFF" /> : <Text style={styles.slotAvailableText}>{currentPriceString}</Text>)}
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                ))}
                            </View>
                        </ScrollView>
                    )}
                </View>
            </ScrollView>

            {/* Đảm bảo nút thanh toán hiển thị rõ ràng */}
            <View style={styles.footer}>
                <View style={styles.summaryRow}>
                    <Text style={styles.summaryText}>Tổng: {totalDuration}</Text>
                    <Text style={styles.totalPriceText}>{totalPrice.toLocaleString('vi-VN')}đ</Text>
                </View>
                {selectedSlots.length > 0 && (
                    <View>
                        <Text style={styles.selectedSlotsLabel}>Khung giờ đã chọn:</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectedSlotsContainer}>
                            {selectedSlots.map(({ courtId, time }) => {
                                const courtName = venue.courts.find(c => c.id === courtId)?.name || `Sân ${courtId}`;
                                return (
                                    <View key={`${courtId}-${time}`} style={styles.slotTag}>
                                        <Text style={styles.slotTagText}>{courtName} - {time} ({pricePerSlot.toLocaleString('vi-VN')}đ)</Text>
                                    </View>
                                );
                            })}
                        </ScrollView>
                    </View>
                )}
                <TouchableOpacity 
                  style={[styles.checkoutButton, selectedSlots.length === 0 && styles.checkoutButtonDisabled]} 
                  disabled={selectedSlots.length === 0}
                  onPress={() => {
                    if (selectedSlots.length > 0) {
                      router.push({ 
                        pathname: '/payment', 
                        params: { 
                          venueName: venue.name,
                          venueAddress: venue.address,
                          fieldId: String(venue.id),
                          totalPrice: totalPrice,
                          selectedSlots: JSON.stringify(selectedSlots),
                          selectedDateString: format(selectedDate, 'yyyy-MM-dd'), // Gửi ngày đã chọn
                        }
                      });
                    }
                  }}
                >
                    <Icon name="card-outline" size={20} color={selectedSlots.length > 0 ? "#FFF" : "#A0A0A0"} />
                    <Text style={[styles.checkoutButtonText, selectedSlots.length === 0 && styles.checkoutButtonTextDisabled]}>
                        {selectedSlots.length > 0 ? 'Thanh toán ngay' : 'Chọn khung giờ để thanh toán'}
                    </Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}

// --- STYLESHEET ---
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F0F4F3' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#6BBE92', padding: 15, paddingTop: 50 },
    headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    venueCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 12, padding: 15, margin: 15, elevation: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5 },
    venueLogo: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#6BBE92', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    venueLogoText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    venueInfo: { flex: 1 },
    venueName: { fontSize: 16, fontWeight: 'bold', color: '#333' },
    venueLocation: { fontSize: 13, color: '#888' },
    dateDisplay: { alignItems: 'flex-end' },
    dateLabel: { fontSize: 12, color: '#888' },
    dateText: { fontSize: 14, fontWeight: 'bold', color: '#333' },
    section: { paddingHorizontal: 15, marginBottom: 15 },
    sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 10 },
    dateBox: { alignItems: 'center', backgroundColor: '#FFF', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 15, marginRight: 10, borderWidth: 1, borderColor: '#E0E0E0' },
    activeDateBox: { backgroundColor: '#6BBE92', borderColor: '#6BBE92' },
    dateBoxDay: { fontSize: 13, color: '#888' },
    dateBoxDate: { fontSize: 18, fontWeight: 'bold', color: '#333' },
    activeDateText: { color: '#FFF' },
    activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFF', marginTop: 4 },
    legendContainer: { flexDirection: 'row', alignItems: 'center' },
    legendItem: { flexDirection: 'row', alignItems: 'center', marginRight: 20 },
    legendIndicator: { width: 14, height: 14, borderRadius: 4, marginRight: 6 },
    indicatorEmpty: { borderWidth: 1, borderColor: '#DDD' },
    indicatorBooked: { backgroundColor: '#F0F0F0' },
    indicatorSelected: { backgroundColor: '#6BBE92' },
    legendText: { fontSize: 13, color: '#555' },
    
    // Grid styles
    gridContainer: { marginHorizontal: 15, backgroundColor: '#FFF', borderRadius: 12, paddingVertical: 10, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 3 },
    gridRow: { flexDirection: 'row' },
    gridCell: { width: 80, height: 50, justifyContent: 'center', alignItems: 'center' },
    courtHeaderCell: { width: 60, fontWeight: '500' },
    timeHeaderCell: { color: '#888', fontSize: 12 },
    courtCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F0F4F3', justifyContent: 'center', alignItems: 'center' },
    courtText: { color: '#555', fontWeight: 'bold' },
    slotCell: { borderRadius: 8, margin: 3, width: 74, height: 44 },
    slotAvailable: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E0E0E0' },
    slotAvailableText: { fontSize: 11, color: '#555' },
    slotBooked: { backgroundColor: '#F0F0F0' },
    slotBookedText: { color: '#A0A0A0', fontSize: 14, fontWeight: 'bold' },
    slotSelected: { backgroundColor: '#6BBE92' },

    // Footer styles
    footer: { backgroundColor: '#FFF', padding: 15, borderTopWidth: 1, borderColor: '#E0E0E0', elevation: 10 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    summaryText: { fontSize: 14, color: '#555' },
    totalPriceText: { fontSize: 18, fontWeight: 'bold', color: '#333' },
    selectedSlotsLabel: { fontSize: 13, color: '#888', marginBottom: 8 },
    selectedSlotsContainer: { paddingBottom: 10 },
    slotTag: { backgroundColor: '#E8F5E9', borderRadius: 6, paddingVertical: 6, paddingHorizontal: 10, marginRight: 8 },
    slotTagText: { color: '#6BBE92', fontSize: 12, fontWeight: '500' },
    checkoutButton: { flexDirection: 'row', backgroundColor: '#6BBE92', height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
    checkoutButtonDisabled: { backgroundColor: '#E0E0E0' },
    checkoutButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginLeft: 8 },
    checkoutButtonTextDisabled: { color: '#A0A0A0' },
    // New styles for court name and payment button
    courtColumn: { marginRight: 15 },
    courtName: { fontSize: 14, fontWeight: 'bold', color: '#333', marginBottom: 5, textAlign: 'center' },
    slotBox: { 
      borderRadius: 8, 
      margin: 3, 
      width: 74, 
      height: 44, 
      justifyContent: 'center', 
      alignItems: 'center' 
    },
    bookedSlot: { backgroundColor: '#F0F0F0' },
    selectedSlot: { backgroundColor: '#6BBE92' },
    slotText: { color: '#333', fontWeight: '500' },
    paymentContainer: { 
      padding: 15, 
      borderTopWidth: 1, 
      borderColor: '#E0E0E0', 
      backgroundColor: '#FFF', 
      elevation: 10 
    },
    paymentButton: { 
      backgroundColor: '#6BBE92', 
      borderRadius: 12, 
      height: 50, 
      justifyContent: 'center', 
      alignItems: 'center' 
    },
    paymentButtonText: { 
      color: '#FFF', 
      fontSize: 16, 
      fontWeight: 'bold' 
    },
});