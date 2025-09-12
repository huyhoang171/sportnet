import { Ionicons as Icon } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import axios from 'axios';
import { Link } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {  getOwnerPhoneByFieldId } from '../../../services/api';
import {
  ActivityIndicator,
  FlatList,
  ImageBackground,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getSportFields } from '../../../services/api';

// Map of local images per sport for card backgrounds. Requires are static for Metro.
const SPORT_IMAGES = {
  tennis: [
    require('../../../assets/images/tennis/san1.jpg'),
    require('../../../assets/images/tennis/san2.jpg'),
    require('../../../assets/images/tennis/san3.jpg'),
    require('../../../assets/images/tennis/san4.jpg'),
  ],
  badminton: [
    require('../../../assets/images/badminton/san1.jpg'),
    require('../../../assets/images/badminton/san2.jpg'),
    require('../../../assets/images/badminton/san3.jpg'),
    require('../../../assets/images/badminton/san4.jpg'),
  ],
  football: [
    require('../../../assets/images/football/san1.jpg'),
    require('../../../assets/images/football/san2.jpg'),
    require('../../../assets/images/football/san3.jpg'),
    require('../../../assets/images/football/san4.jpg'),
  ],
  pickleball: [
    require('../../../assets/images/Pickleball/san1.jpg'),
    require('../../../assets/images/Pickleball/san2.jpg'),
    require('../../../assets/images/Pickleball/san3.jpg'),
    require('../../../assets/images/Pickleball/san4.jpg'),
  ],
  booking: [
    require('../../../assets/images/booking/1.jpg'),
    require('../../../assets/images/booking/2.jpg'),
    require('../../../assets/images/booking/3.jpg'),
    require('../../../assets/images/booking/4.jpg'),
  ],
};

// --- BƯỚC 1: KHÔI PHỤC LẠI DATA CỨNG CHO CÁC BỘ LỌC CHƯA CÓ API ---
// Trong thực tế, các danh sách này cũng nên được lấy từ API
const LOCATIONS: { [key: string]: string[] } = {
  'Hà Nội': ['Tất cả', 'Ba Đình', 'Cầu Giấy',  'Hai Bà Trưng', 'Hoàn Kiếm', 'Đống Đa'],
  'Đà Nẵng': ['Tất cả', 'Hải Châu', 'Thanh Khê', 'Ngũ Hành Sơn', 'Sơn Trà', 'Liên Chiểu', 'Cẩm Lệ'],
  'TP. Hồ Chí Minh': ['Tất cả', 'Quận 1','Quận 7' ,'TP. Thủ Đức','Tân Bình', 'Bình Thạnh',  'Quận 10', 'Gò Vấp'],
  'Bình Dương': ['Tất cả', 'Thủ Dầu Một', 'Dĩ An', 'Thuận An', 'Tân Uyên', 'Bến Cát'],
  'Đồng Nai': ['Tất cả', 'Biên Hòa', 'Long Thành', 'Nhơn Trạch', 'Trảng Bom', 'Xuân Lộc'],
  'Khánh Hòa': ['Tất cả', 'Nha Trang', 'Cam Ranh', 'Ninh Hòa', 'Vạn Ninh', 'Diên Khánh'],
  'Bà Rịa - Vũng Tàu': ['Tất cả', 'Vũng Tàu', 'Bà Rịa', 'Phú Mỹ', 'Côn Đảo', 'Long Điền'],
  'Cần Thơ': ['Tất cả', 'Ninh Kiều', 'Bình Thủy', 'Cái Răng', 'Ô Môn', 'Thốt Nốt'],
  'Hải Phòng': ['Tất cả', 'Hồng Bàng', 'Ngô Quyền', 'Lê Chân', 'Hải An', 'Kiến An'],
  'Quảng Ninh': ['Tất cả', 'Hạ Long', 'Móng Cái', 'Cẩm Phả', 'Uông Bí', 'Đông Triều']
};
const SPORTS = ['Tất cả', 'Pickleball', 'Bóng đá', 'Cầu lông', 'Tennis'];
const TIME_OPTIONS = ['6h-12h', '13h-17h', '18h-24h'];


// --- Component Modal không đổi ---
type SelectionModalProps = {
  visible: boolean; title: string; options: string[]; onSelect: (option: string) => void; onClose: () => void;
};
const SelectionModal = ({ visible, title, options, onSelect, onClose }: SelectionModalProps) => (
  <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
    <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={onClose}>
      <View style={styles.modalContent}><Text style={styles.modalTitle}>{title}</Text>{options.map((option) => (<TouchableOpacity key={option} style={styles.modalOption} onPress={() => onSelect(option)}><Text style={styles.modalOptionText}>{option}</Text></TouchableOpacity>))}</View>
    </TouchableOpacity>
  </Modal>
);

// --- Type và Component VenueCard không đổi ---
type VenueItem = {
  id: number; name: string; address: string; rating: number; image: string; city: string;
  // Giả sử API trả về thêm các trường này để lọc
  district?: string;
  sport?: string;
  courts: { name: string; weekdayPrice: number; weekendPrice: number }[];
};
// --- Cập nhật VenueCard ---
const VenueCard = ({ item }: { item: VenueItem }) => {
  const [ownerPhone, setOwnerPhone] = useState<string | null>(null);

 useEffect(() => {
    const fetchOwnerPhone = async () => {
      try {
        // Sử dụng hàm đã được cấu hình sẵn trong api.service.ts
        const phone = await getOwnerPhoneByFieldId(item.id);
        setOwnerPhone(phone); // Cập nhật state với SĐT (hoặc null)
      } catch (error) {
        console.error(`Lỗi khi lấy SĐT cho sân ${item.id}:`, error);
      }
    };

    fetchOwnerPhone();
  }, [item.id]);


  // Tính toán dải giá từ sân đầu tiên để hiển thị
  const priceRange = item.courts.length > 0
    ? `${(item.courts[0].weekdayPrice / 1000).toFixed(0)}-${(item.courts[0].weekendPrice / 1000).toFixed(0)}k/giờ`
    : 'Liên hệ';
  
  // Lấy giá chi tiết để truyền đi
  const weekdayPrice = item.courts.length > 0 ? item.courts[0].weekdayPrice : 0;
  const weekendPrice = item.courts.length > 0 ? item.courts[0].weekendPrice : 0;

 if (!item || !item.id) {
    // Trả về null hoặc một component loading nhỏ nếu item không hợp lệ
    // để tránh làm crash toàn bộ danh sách
    return null;
  }

  // Determine sport key from item.sport or item.name (simple keyword match)
  const sportKey = useMemo(() => {
    const name = (item.sport || item.name || '').toString().toLowerCase();
    if (name.includes('tennis')) return 'tennis';
    if (name.includes('badminton') || name.includes('cầu lông')) return 'badminton';
    if (name.includes('football') || name.includes('bóng đá') || name.includes('sân')) return 'football';
    if (name.includes('pickle') || name.includes('pickleball')) return 'pickleball';
    return 'booking';
  }, [item.sport, item.name]);

  // Pick a random local image for the card background
  const cardImageSource = useMemo(() => {
    const list = (SPORT_IMAGES as any)[sportKey] || SPORT_IMAGES.booking;
    const idx = Math.floor(Math.random() * list.length);
    return list[idx];
  }, [sportKey]);

  return (
    <Link
      href={{
        pathname: '/venue/[id]',
        // Chuyển đổi sang string một cách an toàn
        params: { 
          id: String(item.id),
          name: item.name || 'Không có tên',
          address: item.address || 'Không có địa chỉ',
          image: item.image || '',
          city: item.city || 'Không rõ',
          // Kiểm tra rating trước khi toString()
          rating: String(item.rating || 0), 

          priceRange,
          weekdayPrice: String(weekdayPrice),
          weekendPrice: String(weekendPrice),
          courts: JSON.stringify(item.courts), // Chuyển mảng courts thành chuỗi JSON
          
          distance: '1.2km', 
          open: '05:00 - 23:00',
          phone: ownerPhone || 'Không có thông tin',
        }
      }}
      asChild
    >
      <TouchableOpacity style={styles.cardContainer}>
        <ImageBackground source={cardImageSource || { uri: item.image }} style={styles.cardImage} imageStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
            <View style={styles.cardTagContainer}><View style={styles.cardTag}><Text style={styles.cardTagText}>{item.city}</Text></View></View>
            {/* Chỉ hiển thị rating nếu nó tồn tại và lớn hơn 0 */}
            {item.rating && item.rating > 0 && (
              <View style={styles.cardRating}>
                <Icon name="star" size={16} color="#FFD700" />
                <Text style={styles.cardRatingText}>{item.rating}</Text>
              </View>
            )}
        </ImageBackground>
        
        <View style={styles.cardDetails}>
          <View style={styles.cardTitleRow}>
            <View style={styles.cardLogo}><Text style={styles.cardLogoText}>{item.name.substring(0,2).toUpperCase()}</Text></View>
            <View style={{flex: 1}}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardAddress} numberOfLines={2}><Icon name="location-sharp" size={13} color="#666" />{item.address}</Text>
            </View>
          </View>
          
          <View style={styles.cardInfoGrid}>
            <View style={{flex: 1, justifyContent: 'space-between'}}>
              {/* Có thể thêm các thông tin này vào API sau */}
              <View style={styles.cardHoursPhone}><Icon name="time-outline" size={16} color="#555" /><Text style={styles.cardDetailText}>05:00 - 22:30</Text></View>
              <View style={styles.cardHoursPhone}><Icon name="call-outline" size={16} color="#555" /><Text style={styles.cardDetailText}>{ownerPhone || 'Không có thông tin'}</Text></View>
              {item.sport && <View style={styles.sportTag}><Text style={styles.sportTagText}>{item.sport}</Text></View>}
            </View>
            <View style={{alignItems: 'flex-end', justifyContent: 'space-between'}}>
              <View><Text style={styles.priceLabel}>Giá từ</Text><Text style={styles.priceText}>{priceRange}</Text></View>
              <View style={styles.bookingButton}>
                <Icon name="calendar-outline" size={18} color="#fff" />
                <Text style={styles.bookingButtonText}>ĐẶT LỊCH</Text>
              </View>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Link>
  );
};

export default function BookingScreen() {
  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  // --- BƯỚC 2: KHÔI PHỤC STATE CHO 4 BỘ LỌC ---
  const [filters, setFilters] = useState<{
    city: string | null;
    district: string | null;
    sport: string | null;
    time: string | null;
  }>({
    city: null, district: null, sport: null, time: 'Hôm nay',
  });
  const [modalVisible, setModalVisible] = useState<null | 'city' | 'district' | 'sport' | 'time'>(null);

  useEffect(() => {
    const fetchVenues = async () => {
      try {
        const response = await getSportFields();
        setVenues(response.data);
      } catch (error) {
        console.error("Lỗi khi lấy danh sách sân:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchVenues();
  }, []);

  const handleFilterChange = (key: 'city' | 'district' | 'sport' | 'time', value: string | null) => {
    setFilters(prevFilters => {
      const newFilters = { ...prevFilters, [key]: value };
      if (key === 'city') {
        newFilters.district = null; // Reset quận/huyện khi đổi thành phố
      }
      return newFilters;
    });
    setModalVisible(null);
  };
  
  // --- BƯỚC 3: CẬP NHẬT LOGIC LỌC ĐẦY ĐỦ ---
  const filteredData = useMemo(() => {
    return venues.filter(item => {
      const cityMatch = !filters.city || filters.city === 'Tất cả' || item.city === filters.city;
      // Lưu ý: Dữ liệu từ API cần có trường `district` và `sport` để các bộ lọc này hoạt động
      const districtMatch = !filters.district || filters.district === 'Tất cả' || item.district === filters.district;
      const sportMatch = !filters.sport || filters.sport === 'Tất cả' || item.sport === filters.sport;
      
      // Khi API cập nhật, bạn chỉ cần trả về: return cityMatch && districtMatch && sportMatch;
      return cityMatch && districtMatch && sportMatch;
    });
  }, [filters, venues]);

  // Lấy danh sách các lựa chọn cho bộ lọc từ dữ liệu động
  const availableCities = useMemo(() => ['Tất cả', ...new Set(venues.map(v => v.city))], [venues]);
  const availableDistricts = filters.city ? LOCATIONS[filters.city] || [] : [];

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6BBE92" />
      </SafeAreaView>
    );
  }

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
        <StatusBar backgroundColor="#6bbe92" barStyle="light-content" />
      </LinearGradient>
      
      <SelectionModal visible={modalVisible === 'city'} title="Chọn Tỉnh/Thành phố" options={availableCities} onSelect={(value) => handleFilterChange('city', value)} onClose={() => setModalVisible(null)} />
      <SelectionModal visible={modalVisible === 'district'} title="Chọn Quận/Huyện" options={availableDistricts} onSelect={(value) => handleFilterChange('district', value)} onClose={() => setModalVisible(null)} />
      <SelectionModal visible={modalVisible === 'sport'} title="Chọn Môn thể thao" options={SPORTS} onSelect={(value) => handleFilterChange('sport', value)} onClose={() => setModalVisible(null)} />
      <SelectionModal visible={modalVisible === 'time'} title="Chọn Ngày" options={TIME_OPTIONS} onSelect={(value) => handleFilterChange('time', value)} onClose={() => setModalVisible(null)} />

      <LinearGradient 
        colors={['#6bbe92', '#7ed08f']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        {/* Logo và tên */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{
            width: 40,
            height: 40,
            borderRadius: 8,
            backgroundColor: 'white',
            justifyContent: 'center',
            alignItems: 'center',
            marginRight: 12,
          }}>
            <Text style={{
              color: '#6bbe92',
              fontSize: 20,
              fontWeight: '700',
            }}>
              SN
            </Text>
          </View>
          <Text style={styles.headerTitle}>ĐẶT SÂN</Text>
        </View>
        
        <Icon name="location-outline" size={24} color="#FFF" />
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false}>
          {/* --- BƯỚC 4: KHÔI PHỤC GIAO DIỆN BỘ LỌC --- */}
          <View style={styles.filterCard}>
              <Text style={styles.filterTitle}>Tìm sân phù hợp</Text>
              <Text style={styles.filterSubtitle}>Khám phá các sân thể thao chất lượng</Text>
              
              <View style={styles.filterRow}>
                  <View style={styles.filterInputWrapper}>
                    <TouchableOpacity style={styles.filterInput} onPress={() => setModalVisible('city')}>
                        <Icon name="location-outline" size={20} color="#888" />
                        <Text style={styles.filterInputText}>{filters.city || 'Tỉnh/Thành phố'}</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.filterInputWrapper}>
                    <TouchableOpacity style={styles.filterInput} onPress={() => setModalVisible('district')} disabled={!filters.city || filters.city === 'Tất cả'}>
                        <Icon name="map-outline" size={20} color={!filters.city || filters.city === 'Tất cả' ? '#ccc' : '#888'} />
                        <Text style={[styles.filterInputText, (!filters.city || filters.city === 'Tất cả') && {color: '#ccc'}]}>{filters.district || 'Quận/Huyện'}</Text>
                    </TouchableOpacity>
                  </View>
              </View>

              <View style={styles.filterRow}>
                  <View style={styles.filterInputWrapper}>
                    <TouchableOpacity style={styles.filterInput} onPress={() => setModalVisible('sport')}>
                        <Icon name="basketball-outline" size={20} color="#888" />
                        <Text style={styles.filterInputText}>{filters.sport || 'Môn thể thao'}</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.filterInputWrapper}>
                    <TouchableOpacity style={styles.filterInput} onPress={() => setModalVisible('time')}>
                        <Icon name="time-outline" size={20} color="#888" />
                        <Text style={styles.filterInputText}>{filters.time || 'Hôm nay'}</Text>
                    </TouchableOpacity>
                  </View>
              </View>

              <View style={styles.buttonRow}>
                <TouchableOpacity style={styles.searchButton}><Icon name="search" size={20} color="#FFF" /><Text style={styles.searchButtonText}>Tìm kiếm</Text></TouchableOpacity>
                <TouchableOpacity style={styles.resetButton} onPress={() => setFilters({city: null, district: null, sport: null, time: 'Hôm nay'})}>
                    <Icon name="refresh-outline" size={24} color="#555" />
                </TouchableOpacity>
              </View>
          </View>

          <View style={styles.resultsHeader}>
              <Text style={styles.resultsText}>Tìm thấy {filteredData.length} sân phù hợp</Text>
              {filters.city && filters.city !== 'Tất cả' && <View style={styles.resultsLocation}><Icon name="location-sharp" size={16} color="#555" /><Text style={styles.resultsLocationText}>{filters.city}</Text></View>}
          </View>
          
          <FlatList data={filteredData} renderItem={({ item }) => <VenueCard item={item} />} keyExtractor={item => item.id.toString()} contentContainerStyle={styles.listContainer} scrollEnabled={false} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F3' },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F0F4F3',
  },
  header: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 14 : 0,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerTitle: { 
    fontSize: 20, 
    fontWeight: '700', 
    color: '#FFF',
    letterSpacing: 1,
  },
  filterCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    margin: 15,
    marginTop: 10, 
    elevation: 5,
    shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10,
  },
  filterTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  filterSubtitle: { fontSize: 14, color: '#888', marginBottom: 15 },
  filterRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, marginHorizontal: -5 },
  filterInputWrapper: { flex: 1, paddingHorizontal: 5 },
  filterInput: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F7F7F7', borderRadius: 12, paddingHorizontal: 12, height: 50, borderWidth: 1, borderColor: '#E8E8E8' },
  filterInputText: { marginLeft: 8, fontSize: 15, color: '#333' },
  buttonRow: { flexDirection: 'row', marginTop: 10 },
  searchButton: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', backgroundColor: '#6BBE92', height: 50, borderRadius: 12 },
  searchButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginLeft: 8 },
  resetButton: { width: 50, height: 50, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F0F4F3', borderRadius: 12, marginLeft: 10, borderWidth: 1, borderColor: '#E8E8E8' },
  resultsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 10, marginTop: 10 },
  resultsText: { fontSize: 14, color: '#555', fontWeight: '500' },
  resultsLocation: { flexDirection: 'row', alignItems: 'center' },
  resultsLocationText: { fontSize: 14, color: '#555', fontWeight: '500', marginLeft: 4 },
  listContainer: { paddingHorizontal: 15 },
  cardContainer: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    marginBottom: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2},
  },
  cardImage: { 
    height: 150,
    justifyContent: 'space-between',
    padding: 12,
  },
  cardRating: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  cardRatingText: { color: '#333', fontWeight: 'bold', marginLeft: 5 },
  cardTagContainer: { position: 'absolute', top: 12, left: 12 },
  cardTag: {
    backgroundColor: 'rgba(107, 190, 146, 0.9)',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  cardTagText: { color: '#FFF', fontWeight: 'bold', fontSize: 12 },
  cardDetails: { 
    padding: 15,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  // Reduce overlap so the venue name/logo won't obscure the background image
  marginTop: -10,
    marginBottom: 15,
  },
  cardLogo: { 
      width: 52, height: 52, borderRadius: 12, backgroundColor: '#FFF',
      justifyContent: 'center', alignItems: 'center', marginRight: 12,
      borderWidth: 1, borderColor: '#eee',
      elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4,
  },
  cardLogoText: {fontSize: 20, fontWeight: 'bold', color: '#6BBE92'},
  cardTitle: { color: '#222', fontSize: 18, fontWeight: 'bold', marginBottom: 2 },
  cardAddress: { color: '#666', fontSize: 13, lineHeight: 18 },
  cardInfoGrid: {
    flexDirection: 'row',
  },
  cardHoursPhone: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 8 
  },
  cardDetailText: { marginLeft: 8, color: '#555', fontSize: 13 },
  sportTag: {
    backgroundColor: '#E8F5E9',
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginTop: 4,
  },
  sportTagText: { color: '#6BBE92', fontWeight: '500' },
  priceLabel: { color: '#888', fontSize: 13, textAlign: 'right' },
  priceText: { color: '#333', fontSize: 18, fontWeight: 'bold', textAlign: 'right' },
  bookingButton: {
    backgroundColor: '#6BBE92',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 48,
    marginTop: 8,
  },
  bookingButtonText: { color: '#FFF', fontWeight: 'bold', marginLeft: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: 'white', borderRadius: 12, padding: 20, width: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
  modalOption: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalOptionText: { fontSize: 16, textAlign: 'center' },
});