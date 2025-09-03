import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  TouchableOpacity,
  ImageBackground,
  FlatList,
  Modal,
  StatusBar,
  ScrollView,
} from 'react-native';
import { Ionicons as Icon } from '@expo/vector-icons';
import { Link } from 'expo-router'; // QUAN TRỌNG: Import Link để điều hướng

// --- Dữ liệu mẫu ---
const LOCATIONS: { [key: string]: string[] } = {
  'Hà Nội': ['Ba Đình', 'Cầu Giấy', 'Hoàn Kiếm', 'Đống Đa', 'Hai Bà Trưng'],
  'Đà Nẵng': ['Hải Châu', 'Thanh Khê', 'Ngũ Hành Sơn', 'Sơn Trà', 'Liên Chiểu'],
  'TP. Hồ Chí Minh': ['Quận 1', 'Quận 3', 'Quận 7', 'TP. Thủ Đức', 'Bình Thạnh'],
};
const CITIES = Object.keys(LOCATIONS);
const SPORTS = ['Pickleball', 'Bóng đá', 'Cầu lông', 'Tennis'];
const TIME_SLOTS = {
    'Sáng': '6h - 12h',
    'Chiều': '12h - 18h',
    'Tối': '18h - 22h'
};
const TIME_SLOT_KEYS = Object.keys(TIME_SLOTS);

const VENUE_DATA = [
  { id: '1', name: 'Nana Pickleball', address: '01 Phan Tứ, Bắc Mỹ An, Ngũ Hành Sơn, Đà Nẵng', rating: 4.8, price: '120-180k/giờ', image: 'https://media.istockphoto.com/id/983979694/vi/anh/%C4%91%C6%B0%E1%BB%9Dng-g%C3%B3c-c%E1%BB%A7a-s%C3%A2n-t%E1%BA%ADp-b%C3%B3ng-%C4%91%C3%A1-trong-nh%C3%A0.jpg?s=1024x1024&w=is&k=20&c=_DPnU-yE6ZBIx59JOKU6b-6LvIU5uyhWN_TapqEAWxU=', sport: 'Pickleball', city: 'Đà Nẵng', district: 'Ngũ Hành Sơn', open: '05:00 - 22:30', phone: '0935087817', distance: '590.0m'},
  { id: '2', name: 'Sân bóng đá Mỹ Đình 2', address: '150 Lê Quang Đạo, Cầu Giấy, Hà Nội', rating: 4.7, price: '500-800k/giờ', image: 'https://images.unsplash.com/photo-1551952237-954a01c67568?q=80&w=2070&auto=format=fit=crop', sport: 'Bóng đá', city: 'Hà Nội', district: 'Cầu Giấy', open: '06:00 - 23:00', phone: '0912345678', distance: '1.2km'},
  { id: '3', name: 'CLB Tennis Tao Đàn', address: '01 Huyền Trân Công Chúa, Bến Thành, Quận 1, TP.HCM', rating: 4.9, price: '250-400k/giờ', image: 'https://images.unsplash.com/photo-1559427958-00a469a45695?q=80&w=1974&auto=format=fit=crop', sport: 'Tennis', city: 'TP. Hồ Chí Minh', district: 'Quận 1', open: '05:30 - 22:00', phone: '0987654321', distance: '2.1km'},
  { id: '4', name: 'Sân cầu lông Tuyên Sơn', address: '02 Phan Đăng Lưu, Hải Châu, Đà Nẵng', rating: 4.6, price: '100-150k/giờ', image: 'https://images.unsplash.com/photo-1521587524332-9cff536aa66d?q=80&w=2070&auto=format=fit=crop', sport: 'Cầu lông', city: 'Đà Nẵng', district: 'Hải Châu', open: '06:00 - 21:00', phone: '0905112233', distance: '3.5km'},
  { id: '5', name: 'Khu thể thao Celadon City', address: '88 N1, Sơn Kỳ, Tân Phú, TP.HCM', rating: 4.8, price: '300-450k/giờ', image: 'https://images.unsplash.com/photo-1596328492210-3d5f49b1efc8?q=80&w=1974&auto=format=fit=crop', sport: 'Tennis', city: 'TP. Hồ Chí Minh', district: 'Tân Phú', open: '05:00 - 22:00', phone: '0939888999', distance: '8.2km'},
  { id: '6', name: 'Sân bóng An Dương', address: '12 ngõ 76 An Dương, Ba Đình, Hà Nội', rating: 4.5, price: '400-600k/giờ', image: 'https://images.unsplash.com/photo-1599335345980-dd22868285c5?q=80&w=2070&auto=format=fit=crop', sport: 'Bóng đá', city: 'Hà Nội', district: 'Ba Đình', open: '07:00 - 22:00', phone: '0977123456', distance: '4.7km'},
  { id: '7', name: 'CLB Pickleball Thủ Đức', address: '200 Võ Văn Ngân, Bình Thọ, TP. Thủ Đức, TP.HCM', rating: 4.9, price: '150-220k/giờ', image: 'https://plus.unsplash.com/premium_photo-1681390234898-4c8f5a60aed1?q=80&w=2071&auto=format=fit=crop', sport: 'Pickleball', city: 'TP. Hồ Chí Minh', district: 'TP. Thủ Đức', open: '06:00 - 22:00', phone: '0909555666', distance: '6.8km'},
  { id: '8', name: 'Sân cầu lông Bách Khoa', address: '17 Tạ Quang Bửu, Hai Bà Trưng, Hà Nội', rating: 4.7, price: '120-180k/giờ', image: 'https://images.unsplash.com/photo-1594499456244-a9b739626453?q=80&w=1974&auto=format=fit=crop', sport: 'Cầu lông', city: 'Hà Nội', district: 'Hai Bà Trưng', open: '05:30 - 21:30', phone: '0988777666', distance: '2.5km'},
  { id: '9', name: 'Sân bóng đá Chuyên Việt', address: '220/66 Xô Viết Nghệ Tĩnh, Bình Thạnh, TP.HCM', rating: 4.6, price: '450-700k/giờ', image: 'https://images.unsplash.com/photo-1526233139288-53c5c510c5a2?q=80&w=2070&auto=format=fit=crop', sport: 'Bóng đá', city: 'TP. Hồ Chí Minh', district: 'Bình Thạnh', open: '06:00 - 23:00', phone: '0944333222', distance: '5.1km'},
  { id: '10', name: 'Sân Tennis Sơn Trà', address: '99 Ngô Quyền, An Hải Bắc, Sơn Trà, Đà Nẵng', rating: 4.8, price: '200-350k/giờ', image: 'https://images.unsplash.com/photo-1574287482996-03c081e59b62?q=80&w=2070&auto=format=fit=crop', sport: 'Tennis', city: 'Đà Nẵng', district: 'Sơn Trà', open: '05:00 - 22:00', phone: '0905888777', distance: '1.8km'},
];

type SelectionModalProps = {
  visible: boolean; title: string; options: string[]; onSelect: (option: string) => void; onClose: () => void;
};

const SelectionModal = ({ visible, title, options, onSelect, onClose }: SelectionModalProps) => (
  <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
    <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={onClose}>
      <View style={styles.modalContent}>
        <Text style={styles.modalTitle}>{title}</Text>
        {options.map((option) => (
          <TouchableOpacity key={option} style={styles.modalOption} onPress={() => onSelect(option)}>
            <Text style={styles.modalOptionText}>{option}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </TouchableOpacity>
  </Modal>
);

type VenueItem = {
  id: string;
  name: string;
  address: string;
  rating: number;
  price: string;
  image: string;
  sport: string;
  city: string;
  district: string;
  open: string;
  phone: string;
  distance: string;
};

const VenueCard = ({ item }: { item: VenueItem }) => {
  return (
    // SỬA ĐỔI CHÍNH: Bọc thẻ sân bằng <Link> để tạo liên kết
    // - href: Đường dẫn tới màn hình chi tiết, ví dụ: /venue/1
    // - params: Gửi toàn bộ dữ liệu của "item" sang màn hình chi tiết
    // - asChild: Giúp Link sử dụng TouchableOpacity làm component tương tác
    <Link
      href={{
        // pathname: Chỉ định route bạn muốn đến.
        // Quan trọng: Bắt đầu bằng dấu / và không chứa (tabs)
        pathname: `/venue/${item.id}`,
        
        // params: Gửi toàn bộ dữ liệu của `item` sang màn hình tiếp theo.
        // Màn hình [id].tsx sẽ nhận được dữ liệu này qua `useLocalSearchParams()`.
        params: { ...item }
      }}
      asChild
    >
      <TouchableOpacity style={styles.cardContainer}>
        <ImageBackground source={{ uri: item.image }} style={styles.cardImage} imageStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
            <View style={styles.cardTagContainer}>
              <View style={styles.cardTag}><Text style={styles.cardTagText}>{item.city}</Text></View>
            </View>
            <View style={styles.cardRating}>
              <Icon name="star" size={16} color="#FFD700" />
              <Text style={styles.cardRatingText}>{item.rating}</Text>
            </View>
        </ImageBackground>
        
        <View style={styles.cardDetails}>
          <View style={styles.cardTitleRow}>
            <View style={styles.cardLogo}><Text style={styles.cardLogoText}>{item.name.substring(0,2).toUpperCase()}</Text></View>
            <View style={{flex: 1}}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardAddress} numberOfLines={2}>
                  <Icon name="location-sharp" size={13} color="#666" />
                  ({item.distance}) {item.address}
                </Text>
            </View>
          </View>
          
          <View style={styles.cardInfoGrid}>
            <View style={{flex: 1, justifyContent: 'space-between'}}>
              <View style={styles.cardHoursPhone}>
                  <Icon name="time-outline" size={16} color="#555" /><Text style={styles.cardDetailText}>{item.open}</Text>
              </View>
              <View style={styles.cardHoursPhone}>
                <Icon name="call-outline" size={16} color="#555" /><Text style={styles.cardDetailText}>{item.phone}</Text>
              </View>
              <View style={styles.sportTag}><Text style={styles.sportTagText}>{item.sport}</Text></View>
            </View>
            <View style={{alignItems: 'flex-end', justifyContent: 'space-between'}}>
              <View>
                <Text style={styles.priceLabel}>Giá từ</Text>
                <Text style={styles.priceText}>{item.price}</Text>
              </View>
              <TouchableOpacity style={styles.bookingButton}>
                <Icon name="calendar-outline" size={18} color="#fff" />
                <Text style={styles.bookingButtonText}>ĐẶT LỊCH</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Link>
  );
};

export default function BookingScreen() {
  const [filters, setFilters] = useState<{city: string; district: string | null; sport: string; timeSlot: string;}>({
    city: 'Đà Nẵng', district: null, sport: 'Pickleball', timeSlot: 'Hôm nay',
  });
  const [modalVisible, setModalVisible] = useState<null | 'city' | 'district' | 'sport' | 'time'>(null);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prevFilters => {
      const newFilters = { ...prevFilters, [key]: value };
      if (key === 'city') newFilters.district = null;
      return newFilters;
    });
    setModalVisible(null);
  };
  
  const filteredData = useMemo(() => {
    return VENUE_DATA.filter(item => {
        const cityMatch = !filters.city || item.city === filters.city;
        const districtMatch = !filters.district || item.district === filters.district;
        const sportMatch = !filters.sport || item.sport === filters.sport;
        return cityMatch && districtMatch && sportMatch;
    });
  }, [filters]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      <SelectionModal visible={modalVisible === 'city'} title="Chọn Tỉnh/Thành phố" options={CITIES} onSelect={(value) => handleFilterChange('city', value)} onClose={() => setModalVisible(null)} />
      <SelectionModal visible={modalVisible === 'district'} title="Chọn Quận/Huyện" options={filters.city ? LOCATIONS[filters.city] : []} onSelect={(value) => handleFilterChange('district', value)} onClose={() => setModalVisible(null)} />
      <SelectionModal visible={modalVisible === 'sport'} title="Chọn Môn thể thao" options={SPORTS} onSelect={(value) => handleFilterChange('sport', value)} onClose={() => setModalVisible(null)} />
      <SelectionModal visible={modalVisible === 'time'} title="Chọn Khung giờ" options={TIME_SLOT_KEYS.map(k => `${k} (${TIME_SLOTS[k as keyof typeof TIME_SLOTS]})`)} onSelect={(value) => handleFilterChange('timeSlot', value.split(' ')[0])} onClose={() => setModalVisible(null)} />

      <View style={styles.header}><Text style={styles.headerTitle}>Đặt sân</Text><Icon name="location-outline" size={24} color="#FFF" /></View>

      <ScrollView showsVerticalScrollIndicator={false}>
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
                    <TouchableOpacity style={styles.filterInput} onPress={() => setModalVisible('district')} disabled={!filters.city}>
                        <Icon name="map-outline" size={20} color={!filters.city ? '#ccc' : '#888'} />
                        <Text style={[styles.filterInputText, !filters.city && {color: '#ccc'}]}>{filters.district || 'Quận/Huyện'}</Text>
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
                        <Text style={styles.filterInputText}>{filters.timeSlot}</Text>
                    </TouchableOpacity>
                  </View>
              </View>

              <View style={styles.buttonRow}>
                <TouchableOpacity style={styles.searchButton}><Icon name="search" size={20} color="#FFF" /><Text style={styles.searchButtonText}>Tìm kiếm</Text></TouchableOpacity>
                <TouchableOpacity style={styles.resetButton}><Icon name="refresh-outline" size={24} color="#555" /></TouchableOpacity>
              </View>
          </View>

          <View style={styles.resultsHeader}>
              <Text style={styles.resultsText}>Tìm thấy {filteredData.length} sân phù hợp</Text>
              <View style={styles.resultsLocation}><Icon name="location-sharp" size={16} color="#555" /><Text style={styles.resultsLocationText}>{filters.city}</Text></View>
          </View>
          
          <FlatList data={filteredData} renderItem={({ item }) => <VenueCard item={item} />} keyExtractor={item => item.id} contentContainerStyle={styles.listContainer} scrollEnabled={false} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F3' },
  header: {
    backgroundColor: '#6BBE92',
    paddingHorizontal: 20,
    paddingBottom: 30,
    paddingTop: 50,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#FFF' },
  filterCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    margin: 15,
    marginTop: -20, 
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
    marginTop: -35,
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