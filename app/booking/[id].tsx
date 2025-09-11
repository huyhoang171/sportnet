import { Ionicons as Icon } from '@expo/vector-icons';
import { addDays, format, getDay, isSameDay } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View ,Platform} from 'react-native';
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
                        const localTime = new Date(utcTime.getTime() - 7 * 60 * 60 * 1000); // Chuyển từ UTC sang GMT+7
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
                    <View style={styles.dateSelector}>
                        <ScrollView 
                            horizontal 
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.dateScrollContainer}
                        >
                            {weekDates.map((date, index) => {
                                const isActive = isSameDay(date, selectedDate);
                                const isToday = isSameDay(date, new Date());
                                return (
                                    <TouchableOpacity 
                                        key={index} 
                                        style={[
                                            styles.dateCard, 
                                            isActive && styles.activeDateCard,
                                            isToday && !isActive && styles.todayDateCard
                                        ]} 
                                        onPress={() => setSelectedDate(date)}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={[
                                            styles.dateDayText, 
                                            isActive && styles.activeDateText,
                                            isToday && !isActive && styles.todayDateText
                                        ]}>
                                            {format(date, 'E', { locale: vi })}
                                        </Text>
                                        <Text style={[
                                            styles.dateNumberText, 
                                            isActive && styles.activeDateText,
                                            isToday && !isActive && styles.todayDateText
                                        ]}>
                                            {format(date, 'd')}
                                        </Text>
                                        {isActive && <View style={styles.selectedIndicator} />}
                                        {isToday && !isActive && <View style={styles.todayIndicator} />}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                </View>

                {/* Legend */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Chú thích</Text>
                    <View style={styles.legendCard}>
                        <View style={styles.legendRow}>
                            <View style={styles.legendItem}>
                                <View style={[styles.legendIndicator, styles.indicatorEmpty]} />
                                <Text style={styles.legendText}>Trống</Text>
                            </View>
                            <View style={styles.legendItem}>
                                <View style={[styles.legendIndicator, styles.indicatorBooked]} />
                                <Text style={styles.legendText}>Đã đặt</Text>
                            </View>
                            <View style={styles.legendItem}>
                                <View style={[styles.legendIndicator, styles.indicatorSelected]} />
                                <Text style={styles.legendText}>Đang chọn</Text>
                            </View>
                        </View>
                    </View>
                </View>
                
                {/* Time Slot Grid */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Chọn khung giờ</Text>
                    <View style={styles.gridContainer}>
                        {loadingSlots ? (
                            <ActivityIndicator size="large" color="#6BBE92" style={{ marginVertical: 40 }}/>
                        ) : (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.gridScrollView}>
                                <View style={styles.gridWrapper}>
                                    {/* Header Row */}
                                    <View style={styles.headerRow}>
                                        <View style={styles.courtHeaderCell}>
                                            <Text style={styles.courtHeaderText}>Sân</Text>
                                        </View>
                                        {timeSlots.map(time => (
                                            <View key={time} style={styles.timeHeaderCell}>
                                                <Text style={styles.timeHeaderText}>{time}</Text>
                                            </View>
                                        ))}
                                    </View>
                                    
                                    {/* Court Rows */}
                                    {venue.courts.map(court => (
                                        <View key={court.id} style={styles.courtRow}>
                                            <View style={styles.courtLabelCell}>
                                                <View style={styles.courtBadge}>
                                                    <Text style={styles.courtBadgeText}>{court.name}</Text>
                                                </View>
                                            </View>
                                            {timeSlots.map(time => {
                                                const isBooked = bookedSlots[court.id]?.includes(time);
                                                const isSelected = isSlotSelected(court.id, time);
                                                const currentPriceString = (pricePerSlot / 1000).toFixed(0) + 'k';
                                                
                                                return (
                                                    <TouchableOpacity 
                                                        key={time} 
                                                        style={[
                                                            styles.timeSlotCell,
                                                            isBooked ? styles.slotBooked : 
                                                            isSelected ? styles.slotSelected : 
                                                            styles.slotAvailable
                                                        ]}
                                                        onPress={() => !isBooked && handleSelectSlot(court.id, time)}
                                                        disabled={isBooked}
                                                        activeOpacity={0.7}
                                                    >
                                                        {isBooked ? (
                                                            <View style={styles.bookedSlotContent}>
                                                                <Icon name="close" size={16} color="#999" />
                                                            </View>
                                                        ) : isSelected ? (
                                                            <View style={styles.selectedSlotContent}>
                                                                <Icon name="checkmark" size={16} color="#FFF" />
                                                            </View>
                                                        ) : (
                                                            <View style={styles.availableSlotContent}>
                                                                <Text style={styles.slotPriceText}>{currentPriceString}</Text>
                                                            </View>
                                                        )}
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    ))}
                                </View>
                            </ScrollView>
                        )}
                    </View>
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
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#6BBE92', padding: 15, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 25, paddingBottom: 25 },
    headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    venueCard: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        backgroundColor: '#FFF', 
        borderRadius: 16, 
        padding: 18, 
        margin: 15, 
        elevation: 3, 
        shadowColor: '#000', 
        shadowOpacity: 0.1, 
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        borderWidth: 1,
        borderColor: '#F0F4F3'
    },
    venueLogo: { 
        width: 52, 
        height: 52, 
        borderRadius: 26, 
        backgroundColor: '#6BBE92', 
        justifyContent: 'center', 
        alignItems: 'center', 
        marginRight: 15,
        elevation: 2,
        shadowColor: '#6BBE92',
        shadowOpacity: 0.3,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 }
    },
    venueLogoText: { 
        color: '#FFF', 
        fontSize: 18, 
        fontWeight: 'bold' 
    },
    venueInfo: { 
        flex: 1,
        marginRight: 10
    },
    venueName: { 
        fontSize: 17, 
        fontWeight: 'bold', 
        color: '#333',
        marginBottom: 2
    },
    venueLocation: { 
        fontSize: 14, 
        color: '#666',
        fontWeight: '500'
    },
    dateDisplay: { 
        alignItems: 'flex-end',
        backgroundColor: '#F8FAF9',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E8F5E9'
    },
    dateLabel: { 
        fontSize: 11, 
        color: '#6BBE92',
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5
    },
    dateText: { 
        fontSize: 14, 
        fontWeight: 'bold', 
        color: '#333',
        marginTop: 2
    },
    section: { paddingHorizontal: 15, marginBottom: 15 },
    sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 10 },
    
    // Date selector styles
    dateSelector: {
        backgroundColor: '#FFF',
        borderRadius: 16,
        padding: 8,
        elevation: 2,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 }
    },
    dateScrollContainer: {
        paddingHorizontal: 4,
        paddingVertical: 4
    },
    dateCard: {
        alignItems: 'center',
        backgroundColor: '#F8FAF9',
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 16,
        marginHorizontal: 4,
        borderWidth: 2,
        borderColor: 'transparent',
        minWidth: 64,
        elevation: 1,
        shadowColor: '#6BBE92',
        shadowOpacity: 0.1,
        shadowRadius: 3,
        shadowOffset: { width: 0, height: 1 }
    },
    activeDateCard: {
        backgroundColor: '#6BBE92',
        borderColor: '#5AAF82',
        elevation: 3,
        shadowOpacity: 0.2,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 }
    },
    todayDateCard: {
        backgroundColor: '#E8F5E9',
        borderColor: '#B8E6C1'
    },
    dateDayText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#666',
        textTransform: 'uppercase',
        marginBottom: 2
    },
    dateNumberText: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333'
    },
    activeDateText: {
        color: '#FFF'
    },
    todayDateText: {
        color: '#6BBE92'
    },
    selectedIndicator: {
        width: 20,
        height: 3,
        borderRadius: 2,
        backgroundColor: '#FFF',
        marginTop: 6,
        opacity: 0.9
    },
    todayIndicator: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#6BBE92',
        marginTop: 4
    },
    
    // Legacy styles (keeping for compatibility)
    dateBox: { alignItems: 'center', backgroundColor: '#FFF', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 15, marginRight: 10, borderWidth: 1, borderColor: '#E0E0E0' },
    activeDateBox: { backgroundColor: '#6BBE92', borderColor: '#6BBE92' },
    dateBoxDay: { fontSize: 13, color: '#888' },
    dateBoxDate: { fontSize: 18, fontWeight: 'bold', color: '#333' },
    activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFF', marginTop: 4 },
    // Legend styles
    legendCard: {
        backgroundColor: '#FFF',
        borderRadius: 12,
        padding: 16,
        elevation: 2,
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 }
    },
    legendRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center'
    },
    legendContainer: { flexDirection: 'row', alignItems: 'center' },
    legendItem: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        paddingHorizontal: 8,
        paddingVertical: 4
    },
    legendIndicator: { 
        width: 16, 
        height: 16, 
        borderRadius: 8, 
        marginRight: 8,
        elevation: 1
    },
    indicatorEmpty: { 
        backgroundColor: '#FAFBFA',
        borderWidth: 1.5, 
        borderColor: '#E0E8E0' 
    },
    indicatorBooked: { 
        backgroundColor: '#F5F5F5',
        borderWidth: 1,
        borderColor: '#DADADA'
    },
    indicatorSelected: { 
        backgroundColor: '#6BBE92',
        borderWidth: 1,
        borderColor: '#5AAF82'
    },
    legendText: { 
        fontSize: 14, 
        fontWeight: '500',
        color: '#555' 
    },
    
    // Grid styles
    gridContainer: { 
        backgroundColor: '#FFF', 
        borderRadius: 16, 
        padding: 12,
        elevation: 3, 
        shadowColor: '#000', 
        shadowOpacity: 0.1, 
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 }
    },
    gridScrollView: { 
        flex: 1 
    },
    gridWrapper: { 
        minWidth: '100%' 
    },
    
    // Header styles
    headerRow: { 
        flexDirection: 'row', 
        borderBottomWidth: 2, 
        borderBottomColor: '#F0F4F3', 
        paddingBottom: 8, 
        marginBottom: 8 
    },
    courtHeaderCell: { 
        width: 100, 
        height: 40, 
        justifyContent: 'center', 
        alignItems: 'center',
        backgroundColor: '#F8FAF9',
        borderRadius: 8,
        marginRight: 8
    },
    courtHeaderText: { 
        fontSize: 14, 
        fontWeight: 'bold', 
        color: '#6BBE92' 
    },
    timeHeaderCell: { 
        width: 80, 
        height: 40, 
        justifyContent: 'center', 
        alignItems: 'center',
        backgroundColor: '#F8FAF9',
        borderRadius: 8,
        marginRight: 4
    },
    timeHeaderText: { 
        fontSize: 12, 
        fontWeight: '600', 
        color: '#666' 
    },
    
    // Court row styles
    courtRow: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        marginBottom: 8 
    },
    courtLabelCell: { 
        width: 100, 
        height: 48, 
        justifyContent: 'center', 
        alignItems: 'center',
        marginRight: 8
    },
    courtBadge: { 
        width: 90, 
        height: 36, 
        borderRadius: 18, 
        backgroundColor: '#E8F5E9', 
        justifyContent: 'center', 
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#6BBE92'
    },
    courtBadgeText: { 
        fontSize: 13, 
        fontWeight: 'bold', 
        color: '#6BBE92',
        textAlign: 'center',
        paddingHorizontal: 4
    },
    
    // Time slot styles
    timeSlotCell: { 
        width: 80, 
        height: 48, 
        borderRadius: 12, 
        marginRight: 4,
        justifyContent: 'center', 
        alignItems: 'center',
        borderWidth: 1.5
    },
    slotAvailable: { 
        backgroundColor: '#FAFBFA', 
        borderColor: '#E0E8E0',
        elevation: 1,
        shadowColor: '#6BBE92',
        shadowOpacity: 0.1,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 }
    },
    slotBooked: { 
        backgroundColor: '#F5F5F5', 
        borderColor: '#DADADA' 
    },
    slotSelected: { 
        backgroundColor: '#6BBE92', 
        borderColor: '#5AAF82',
        elevation: 2,
        shadowColor: '#6BBE92',
        shadowOpacity: 0.3,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 }
    },
    
    // Slot content styles
    availableSlotContent: {
        justifyContent: 'center',
        alignItems: 'center'
    },
    selectedSlotContent: {
        justifyContent: 'center',
        alignItems: 'center'
    },
    bookedSlotContent: {
        justifyContent: 'center',
        alignItems: 'center'
    },
    slotPriceText: { 
        fontSize: 12, 
        fontWeight: '600', 
        color: '#6BBE92' 
    },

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