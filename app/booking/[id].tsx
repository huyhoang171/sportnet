import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, View, SafeAreaView, TouchableOpacity, ScrollView, StatusBar } from 'react-native';
import { Ionicons as Icon } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { format, addDays, isSameDay } from 'date-fns';
import { vi } from 'date-fns/locale';

// --- DỮ LIỆU MẪU ---
// Trong thực tế, dữ liệu này sẽ được fetch từ API dựa trên ngày được chọn
const courts = [
    { id: '6', name: 'Sân 6' }, { id: '7', name: 'Sân 7' }, { id: '8', name: 'Sân 8' },
    { id: '9', name: 'Sân 9' }, { id: '10', name: 'Sân 10' },
];
const timeSlots = Array.from({ length: 17 }, (_, i) => `${(i + 6).toString().padStart(2, '0')}:00`); // 06:00 -> 22:00
const bookedSlotsData: Record<string, string[]> = {
    '6': ['07:00', '13:00', '18:00'],
    '7': ['07:00', '10:00', '15:00', '19:00', '20:00'],
    '8': ['08:00', '16:00', '17:00', '22:00'],
    '9': ['09:00', '10:00', '11:00', '21:00'],
    '10': ['06:00', '12:00', '18:00', '20:00'],
};
const PRICE_PER_SLOT = 120000;

// --- COMPONENT CHÍNH ---
export default function DirectBookingScreen() {
    const venue = useLocalSearchParams();
    const router = useRouter();

    // --- STATE MANAGEMENT ---
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [selectedSlots, setSelectedSlots] = useState<{ courtId: string, time: string }[]>([]);

    // --- LOGIC TÍNH TOÁN ---
    // Tạo danh sách 7 ngày tới để chọn
    const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(new Date(), i)), []);

    // Tính tổng tiền và thời gian
    const { totalDuration, totalPrice } = useMemo(() => {
        const totalSlots = selectedSlots.length;
        return {
            totalDuration: `${totalSlots}h00`,
            totalPrice: totalSlots * PRICE_PER_SLOT,
        };
    }, [selectedSlots]);

    // --- HÀM XỬ LÝ SỰ KIỆN ---
    const handleSelectSlot = (courtId: string, time: string) => {
        const slotIndex = selectedSlots.findIndex(s => s.courtId === courtId && s.time === time);
        if (slotIndex > -1) {
            // Nếu slot đã được chọn -> Bỏ chọn
            setSelectedSlots(current => current.filter((_, index) => index !== slotIndex));
        } else {
            // Nếu slot chưa được chọn -> Thêm vào danh sách
            setSelectedSlots(current => [...current, { courtId, time }]);
        }
    };

    const isSlotSelected = (courtId: string, time: string) => {
        return selectedSlots.some(s => s.courtId === courtId && s.time === time);
    };

    return (
        <SafeAreaView style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar barStyle="dark-content" />
            
            {/* Header */}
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
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <View>
                            {/* Header Row */}
                            <View style={styles.gridRow}>
                                <Text style={[styles.gridCell, styles.courtHeaderCell]}>Sân</Text>
                                {timeSlots.map(time => <Text key={time} style={[styles.gridCell, styles.timeHeaderCell]}>{time}</Text>)}
                            </View>
                            {/* Data Rows */}
                            {courts.map(court => (
                                <View key={court.id} style={styles.gridRow}>
                                    <View style={[styles.gridCell, styles.courtHeaderCell]}><View style={styles.courtCircle}><Text style={styles.courtText}>{court.id}</Text></View></View>
                                    {timeSlots.map(time => {
                                        const isBooked = bookedSlotsData[court.id]?.includes(time);
                                        const isSelected = isSlotSelected(court.id, time);
                                        return (
                                            <TouchableOpacity 
                                                key={time} 
                                                style={[styles.gridCell, styles.slotCell, isBooked ? styles.slotBooked : (isSelected ? styles.slotSelected : styles.slotAvailable)]}
                                                onPress={() => !isBooked && handleSelectSlot(court.id, time)}
                                                disabled={isBooked}
                                            >
                                                {isBooked ? <Text style={styles.slotBookedText}>X</Text> : (isSelected ? <Icon name="checkmark-sharp" size={18} color="#FFF" /> : <Text style={styles.slotAvailableText}>120.00</Text>)}
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            ))}
                        </View>
                    </ScrollView>
                </View>

            </ScrollView>

            {/* Summary & Checkout Footer */}
            <View style={styles.footer}>
                <View style={styles.summaryRow}>
                    <Text style={styles.summaryText}>Tổng: {totalDuration}</Text>
                    <Text style={styles.totalPriceText}>{totalPrice.toLocaleString('vi-VN')}đ</Text>
                </View>
                {selectedSlots.length > 0 && (
                    <View>
                        <Text style={styles.selectedSlotsLabel}>Khung giờ đã chọn:</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectedSlotsContainer}>
                            {selectedSlots.map(({ courtId, time }) => (
                                <View key={`${courtId}-${time}`} style={styles.slotTag}>
                                    <Text style={styles.slotTagText}>Sân {courtId} - {time} ({PRICE_PER_SLOT.toLocaleString('vi-VN')}đ)</Text>
                                </View>
                            ))}
                        </ScrollView>
                    </View>
                )}
                <TouchableOpacity style={[styles.checkoutButton, selectedSlots.length === 0 && styles.checkoutButtonDisabled]} disabled={selectedSlots.length === 0}>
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
});