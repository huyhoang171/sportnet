import { Ionicons as Icon } from '@expo/vector-icons';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { Link, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet, Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { cacheService } from '@/services/cache.service';
import { 
  getSportFieldReviews, 
  createSportFieldReview, 
  getSportFieldAverageRating,
  hasUserReviewedSportField,
  SportFieldReviewData,
  CreateReviewData
} from '@/services/api.service';
import { API_BASE_URL } from '../../services/api.service';
import { getOwnerPhoneByFieldId } from '../../services/api';


// --- PHẦN 1: KHÔI PHỤC DỮ LIỆU MẪU CHO CÁC TAB ---
const AMENITIES: { name: string; icon: React.ComponentProps<typeof Icon>['name'] }[] = [
  { name: 'Bãi đỗ xe', icon: 'car-sport-outline' },
  { name: 'Phòng tắm', icon: 'water-outline' },
  { name: 'Quán nước', icon: 'cafe-outline' },
  { name: 'Cửa hàng dụng cụ', icon: 'cart-outline' },
  { name: 'Điều hòa', icon: 'snow-outline' },
  { name: 'WiFi miễn phí', icon: 'wifi-outline' },
];

const PHOTOS = [
  'https://images.unsplash.com/photo-1560007236-39a8afd14d3a?q=80&w=2070&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1579952363873-27f3bade974d?q=80&w=1998&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1551952237-954a01c67568?q=80&w=2070&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1596328492210-3d_f49b1efc8?q=80&w=1974&auto=format&fit=crop',
];

// Write Review Modal Component
const WriteReviewModal = ({ 
  visible, 
  onClose, 
  onSubmit, 
  loading 
}: { 
  visible: boolean; 
  onClose: () => void; 
  onSubmit: (rating: number, comment: string) => void;
  loading: boolean;
}) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const handleSubmit = () => {
    if (rating > 0) {
      onSubmit(rating, comment.trim());
    }
  };

  const resetForm = () => {
    setRating(5);
    setComment('');
  };

  useEffect(() => {
    if (!visible) {
      resetForm();
    }
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="formSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
        <View style={{ flex: 1 }}>
          {/* Header */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 16,
            backgroundColor: 'white',
            borderBottomWidth: 1,
            borderBottomColor: '#e0e0e0'
          }}>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: '#6BBE92', fontSize: 16 }}>Hủy</Text>
            </TouchableOpacity>
            <Text style={{ fontSize: 18, fontWeight: 'bold' }}>Viết đánh giá</Text>
            <TouchableOpacity onPress={handleSubmit} disabled={loading}>
              <Text style={{ 
                color: loading ? '#ccc' : '#6BBE92', 
                fontSize: 16, 
                fontWeight: 'bold' 
              }}>
                {loading ? 'Đang gửi...' : 'Gửi'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Content */}
          <ScrollView style={{ flex: 1, padding: 16 }}>
            <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 16, color: '#333' }}>
                Đánh giá của bạn
              </Text>
              
              {/* Rating Stars */}
              <View style={{ alignItems: 'center', marginBottom: 24 }}>
                <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity key={star} onPress={() => setRating(star)}>
                      <Icon
                        name={star <= rating ? 'star' : 'star-outline'}
                        size={32}
                        color={star <= rating ? '#FFD700' : '#ddd'}
                        style={{ marginHorizontal: 4 }}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={{ color: '#666' }}>
                  {rating === 1 ? 'Rất tệ' : 
                   rating === 2 ? 'Tệ' :
                   rating === 3 ? 'Bình thường' :
                   rating === 4 ? 'Tốt' : 'Rất tốt'}
                </Text>
              </View>

              {/* Comment Input */}
              <Text style={{ fontSize: 14, fontWeight: '600', marginBottom: 8, color: '#333' }}>
                Chia sẻ trải nghiệm của bạn (tùy chọn)
              </Text>
              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: '#e0e0e0',
                  borderRadius: 8,
                  padding: 12,
                  height: 120,
                  textAlignVertical: 'top',
                  fontSize: 14
                }}
                placeholder="Viết đánh giá chi tiết về sân thể thao..."
                placeholderTextColor="#999"
                value={comment}
                onChangeText={setComment}
                multiline
                maxLength={500}
              />
              <Text style={{ textAlign: 'right', color: '#999', fontSize: 12, marginTop: 4 }}>
                {comment.length}/500
              </Text>
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

// Map of local images per sport. We require a handful of images from each folder
// so we can pick one at random at runtime (dynamic require isn't supported by Metro).
const SPORT_IMAGES = {
  tennis: [
    require('../../assets/images/tennis/san1.jpg'),
    require('../../assets/images/tennis/san2.jpg'),
    require('../../assets/images/tennis/san3.jpg'),
    require('../../assets/images/tennis/san4.jpg'),
  ],
  badminton: [
    require('../../assets/images/badminton/san1.jpg'),
    require('../../assets/images/badminton/san2.jpg'),
    require('../../assets/images/badminton/san3.jpg'),
    require('../../assets/images/badminton/san4.jpg'),
  ],
  football: [
    require('../../assets/images/football/san1.jpg'),
    require('../../assets/images/football/san2.jpg'),
    require('../../assets/images/football/san3.jpg'),
    require('../../assets/images/football/san4.jpg'),
  ],
  pickleball: [
    require('../../assets/images/Pickleball/san1.jpg'),
    require('../../assets/images/Pickleball/san2.jpg'),
    require('../../assets/images/Pickleball/san3.jpg'),
    require('../../assets/images/Pickleball/san4.jpg'),
  ],
  booking: [
    require('../../assets/images/booking/1.jpg'),
    require('../../assets/images/booking/2.jpg'),
    require('../../assets/images/booking/3.jpg'),
    require('../../assets/images/booking/4.jpg'),
  ],
};

// --- PHẦN 1: COMPONENT CHO CÁC TAB ---

// Type cho dữ liệu nhận được, giúp TypeScript không báo lỗi 'any'
type VenueParams = {
  id: string; name: string; address: string; open: string; phone: string;
  image: string; rating: string; distance: string; weekdayPrice: string;
  weekendPrice: string; courts: string; // courts là một chuỗi JSON
};

// Type cho một sân con sau khi đã được parse từ JSON
type CourtItem = {
  name: string;
  weekdayPrice: number;
  weekendPrice: number;
};

const InfoTab = ({ venue, ownerPhone }: { venue: VenueParams; ownerPhone: string | null }) => {
  const [showPriceTable, setShowPriceTable] = useState(false);

  const formatPrice = (price: string) => `${(parseInt(price) / 1000).toFixed(0)}.000đ`;

  return (
    <ScrollView
      style={styles.tabContentContainer}
      contentContainerStyle={{ flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.infoSection}><Icon name="location-outline" size={24} color="#6BBE92" /><View style={styles.infoTextContainer}><Text style={styles.infoLabel}>Địa chỉ</Text><Text style={styles.infoText}>{venue.address}</Text></View></View>
      <View style={styles.infoSection}><Icon name="time-outline" size={24} color="#6BBE92" /><View style={styles.infoTextContainer}><Text style={styles.infoLabel}>Giờ hoạt động</Text><Text style={styles.infoText}>{venue.open} (Hàng ngày)</Text></View></View>
     <View style={styles.infoSection}>
        <Icon name="call-outline" size={24} color="#6BBE92" />
        <View style={styles.infoTextContainer}>
          <Text style={styles.infoLabel}>Liên hệ (Chủ sân)</Text>
          <Text style={styles.infoText}>{ownerPhone || 'Không có'}</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.priceButton} onPress={() => setShowPriceTable(!showPriceTable)}>
        <Text style={styles.priceButtonText}>{showPriceTable ? 'Ẩn bảng giá' : 'Xem bảng giá'}</Text>
      </TouchableOpacity>

      {showPriceTable && (
        <View style={styles.priceTableContainer}>
          <View style={styles.priceTableHeader}><Text style={styles.priceTableHeaderText}>Bảng giá thuê sân</Text></View>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableCell, styles.tableHeaderText]}>Khung giờ</Text>
              <Text style={[styles.tableCell, styles.tableHeaderText]}>Thứ 2-6</Text>
              <Text style={[styles.tableCell, styles.tableHeaderText]}>Thứ 7, CN & Lễ</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={[styles.tableCell, styles.tableCellTime]}>Tất cả các giờ</Text>
              <Text style={styles.tableCell}>{formatPrice(venue.weekdayPrice)}</Text>
              <Text style={styles.tableCell}>{formatPrice(venue.weekendPrice)}</Text>
            </View>
          </View>
        </View>
      )}

      <Text style={styles.sectionTitle}>Tiện ích</Text>
      <View style={styles.amenitiesContainer}>{AMENITIES.map(item => (<View key={item.name} style={styles.amenityItem}><Icon name={item.icon} size={24} color="#6BBE92" /><Text style={styles.amenityText}>{item.name}</Text></View>))}</View>
    </ScrollView>
  );
};

const LayoutTab = ({ courts }: { courts: CourtItem[] }) => {
  // Cập nhật logic kiểm tra dữ liệu courts
  if (!courts || courts.length === 0) {
    console.warn("Dữ liệu courts không hợp lệ hoặc rỗng.");
  }

  return (
    <ScrollView
      style={styles.tabContentContainer}
      contentContainerStyle={{ flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.sectionTitle}>Sơ đồ mặt bằng</Text>
      <View style={styles.layoutMapContainer}>
        <View style={styles.courtGrid}>
          {courts.map((court, index) => (
            <View key={index} style={styles.courtBox}>
              <Text style={styles.courtBoxText}>{court.name || `Sân ${index + 1}`}</Text>
            </View>
          ))}
        </View>
        <View style={styles.receptionArea}>
          <Icon name="business-outline" size={16} color="#555" />
          <Text style={styles.receptionText}>Khu vực lễ tân</Text>
        </View>
      </View>
      <Text style={styles.sectionTitle}>Danh sách sân</Text>
      <View style={styles.courtListContainer}>
        {courts.map((court, index) => (
          <TouchableOpacity key={index} style={styles.courtTag}>
            <Text style={styles.courtTagText}>{court.name || `Sân ${index + 1}`}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
};


const PhotosTab = () => {
  const venuePhotos = useMemo(() => {
    const photos = [
      require('../../assets/images/booking/1.jpg'),
      require('../../assets/images/booking/2.jpg'),
      require('../../assets/images/booking/3.jpg'),
      require('../../assets/images/booking/4.jpg'),
      require('../../assets/images/booking/5.jpg'),
      require('../../assets/images/booking/6.jpg'),
      require('../../assets/images/booking/7.jpg'),
      require('../../assets/images/booking/8.jpg'),
      require('../../assets/images/booking/9.jpg'),
      require('../../assets/images/booking/10.jpg'),
    ];

    // Select 4 images cyclically for the venue
    return photos.slice(0, 4);
  }, []);

  return (
    <ScrollView
      style={styles.tabContentContainer}
      contentContainerStyle={{ flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.photoGrid}>
        {venuePhotos.map((uri, index) => (
          <View key={index} style={styles.photoWrapper}>
            <ImageBackground source={uri} style={styles.photoItem} imageStyle={{ borderRadius: 8 }}>
              <View style={styles.photoLabel}><Text style={styles.photoLabelText}>Ảnh {index + 1}</Text></View>
            </ImageBackground>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const ReviewsTab = ({ 
  venue, 
  reviews, 
  averageRating, 
  totalReviews, 
  onWriteReview, 
  canWriteReview, 
  loadingReviews 
}: { 
  venue: VenueParams;
  reviews: SportFieldReviewData[];
  averageRating: number;
  totalReviews: number;
  onWriteReview: () => void;
  canWriteReview: boolean;
  loadingReviews: boolean;
}) => {
  
  const formatTimeAgo = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffMinutes = Math.floor(diffMs / (1000 * 60));

      if (diffDays > 30) {
        return date.toLocaleDateString('vi-VN');
      } else if (diffDays > 0) {
        return `${diffDays} ngày trước`;
      } else if (diffHours > 0) {
        return `${diffHours} giờ trước`;
      } else if (diffMinutes > 0) {
        return `${diffMinutes} phút trước`;
      } else {
        return 'Vừa xong';
      }
    } catch {
      return 'Không xác định';
    }
  };

  const getInitials = (fullname: string) => {
    return fullname
      .split(' ')
      .map(word => word.charAt(0))
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  return (
    <ScrollView
      style={styles.tabContentContainer}
      contentContainerStyle={{ flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.reviewSummary}>
        <View>
          <Text style={styles.ratingValue}>{averageRating > 0 ? averageRating.toFixed(1) : 'N/A'}</Text>
          <View style={{ flexDirection: 'row' }}>
            {[...Array(5)].map((_, i) => (
              <Icon
                key={i}
                name={i < Math.round(averageRating) ? 'star' : 'star-outline'}
                size={16}
                color="#FFD700"
              />
            ))}
          </View>
          <Text style={styles.reviewCount}>
            {totalReviews > 0 ? `Từ ${totalReviews} đánh giá` : 'Chưa có đánh giá'}
          </Text>
        </View>
        <TouchableOpacity 
          style={[
            styles.writeReviewButton,
            { opacity: canWriteReview ? 1 : 0.5 }
          ]}
          onPress={onWriteReview}
          disabled={!canWriteReview}
        >
          <Text style={styles.writeReviewButtonText}>
            {canWriteReview ? 'Viết đánh giá' : 'Đã đánh giá'}
          </Text>
        </TouchableOpacity>
      </View>

      {loadingReviews ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#6BBE92" />
          <Text style={{ marginTop: 8, color: '#666' }}>Đang tải đánh giá...</Text>
        </View>
      ) : reviews.length === 0 ? (
        <View style={{ 
          padding: 40, 
          alignItems: 'center',
          backgroundColor: 'white',
          borderRadius: 12,
          marginBottom: 20
        }}>
          <Icon name="star-outline" size={48} color="#ddd" />
          <Text style={{ 
            marginTop: 16, 
            fontSize: 16, 
            color: '#666',
            textAlign: 'center' 
          }}>
            Chưa có đánh giá nào
          </Text>
          <Text style={{ 
            marginTop: 4, 
            fontSize: 14, 
            color: '#999',
            textAlign: 'center' 
          }}>
            Hãy là người đầu tiên đánh giá sân này!
          </Text>
        </View>
      ) : (
        <View style={{ marginBottom: Platform.OS === 'android' ? 35 : 0 }}>
          {reviews.map(review => (
            <View key={review.id} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <View style={styles.reviewAvatar}>
                  {review.user.avatar ? (
                    <Image
                      source={{ uri: `${API_BASE_URL}${review.user.avatar}` }}
                      style={styles.reviewAvatarImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={[styles.reviewAvatarImage, styles.defaultReviewAvatarContainer]}>
                      <Text style={styles.reviewAvatarText}>
                        {getInitials(review.user.fullname)}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.reviewUser}>{review.user.fullname}</Text>
                  <View style={{ flexDirection: 'row' }}>
                    {[...Array(5)].map((_, i) => (
                      <Icon 
                        key={i} 
                        name={i < review.rating ? "star" : "star-outline"} 
                        size={14} 
                        color="#FFD700" 
                      />
                    ))}
                  </View>
                </View>
                <Text style={styles.reviewTime}>{formatTimeAgo(review.createdAt)}</Text>
              </View>
              {review.comment && (
                <Text style={styles.reviewText}>{review.comment}</Text>
              )}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
};
const Tab = createMaterialTopTabNavigator();

export default function VenueDetailScreen() {
  const venueParams = useLocalSearchParams<VenueParams>();
  const router = useRouter();
   const [ownerPhone, setOwnerPhone] = useState<string | null>('Đang tải...');
  // Review states
  const [reviews, setReviews] = useState<SportFieldReviewData[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [canWriteReview, setCanWriteReview] = useState(true);
  const [showWriteReview, setShowWriteReview] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  // Cập nhật logic parse JSON cho courts
  const courts: CourtItem[] = useMemo(() => {
    try {
      return JSON.parse(venueParams.courts || '[]');
    } catch (e) {
      console.error("Lỗi khi parse dữ liệu courts:", e);
      return [];
    }
  }, [venueParams.courts]);

  // Load current user
  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const userData = await cacheService.getUserData();
        const userId = userData?.id || (userData as any)?.userid || (userData as any)?.userId;
        setCurrentUserId(userId ? Number(userId) : null);
      } catch (error) {
        console.error('Error loading current user:', error);
      }
    };
    loadCurrentUser();
  }, []);

  // Load reviews and rating data
  const loadReviewData = useCallback(async () => {
    if (!venueParams.id) return;
    
    setLoadingReviews(true);
    try {
      const sportFieldId = Number(venueParams.id);
      
      // Load reviews and rating in parallel
      const [reviewsData, ratingData] = await Promise.all([
        getSportFieldReviews(sportFieldId),
        getSportFieldAverageRating(sportFieldId)
      ]);

      setReviews(reviewsData);
      setAverageRating(ratingData.averageRating);
      setTotalReviews(ratingData.totalReviews);

      // Check if current user can write review
      if (currentUserId) {
        const hasReviewed = await hasUserReviewedSportField(currentUserId, sportFieldId);
        setCanWriteReview(!hasReviewed);
      }
    } catch (error) {
      console.error('Error loading review data:', error);
    } finally {
      setLoadingReviews(false);
    }
  }, [venueParams.id, currentUserId]);

  // Load review data when component mounts or user changes
  useEffect(() => {
    if (currentUserId !== null) {
      loadReviewData();
    }
  }, [currentUserId, loadReviewData]);

  // Handle write review
  const handleWriteReview = () => {
    if (!currentUserId) {
      Alert.alert('Đăng nhập', 'Bạn cần đăng nhập để viết đánh giá.');
      return;
    }
    setShowWriteReview(true);
  };

  // Handle submit review
  const handleSubmitReview = async (rating: number, comment: string) => {
    if (!currentUserId || !venueParams.id) {
      Alert.alert('Lỗi', 'Không thể gửi đánh giá. Vui lòng thử lại.');
      return;
    }

    setSubmittingReview(true);
    try {
      const reviewData: CreateReviewData = {
        userId: currentUserId,
        sportFieldId: Number(venueParams.id),
        rating,
        comment: comment || undefined
      };

      const result = await createSportFieldReview(reviewData);
      
      if (result.success) {
        setShowWriteReview(false);
        setCanWriteReview(false);
        // Reload review data
        await loadReviewData();
      } else {
        Alert.alert('Lỗi', result.message || 'Không thể gửi đánh giá.');
      }
    } catch (error) {
      console.error('Error submitting review:', error);
      Alert.alert('Lỗi', 'Đã xảy ra lỗi khi gửi đánh giá.');
    } finally {
      setSubmittingReview(false);
    }
  };
  useEffect(() => {
    // Định nghĩa một hàm async bên trong để gọi API
    const fetchOwnerPhone = async () => {
      if (venueParams.id) {
        const phone = await getOwnerPhoneByFieldId(Number(venueParams.id));
        setOwnerPhone(phone); // Cập nhật state với SĐT lấy được
      }
    };

    fetchOwnerPhone(); // Gọi hàm
  }, [venueParams.id]);

  if (!venueParams || !venueParams.id) {
    return <SafeAreaView style={styles.loadingContainer}><ActivityIndicator color="#6BBE92" /></SafeAreaView>;
  }

  // Determine sport from venue name (simple keyword match). Lowercase for comparison.
  const sportKey = useMemo(() => {
    const name = (venueParams.name || '').toLowerCase();
    if (name.includes('tennis')) return 'tennis';
    if (name.includes('badminton') || name.includes('cầu lông')) return 'badminton';
    if (name.includes('football') || name.includes('bóng đá') || name.includes('sân')) return 'football';
    if (name.includes('pickle') || name.includes('pickleball')) return 'pickleball';
    return 'booking';
  }, [venueParams.name]);

  // Pick a random local image for the determined sport. Metro bundler requires static requires,
  // so we prepared SPORT_IMAGES above.
  const headerImageSource = useMemo(() => {
    const list = (SPORT_IMAGES as any)[sportKey] || SPORT_IMAGES.booking;
    const idx = Math.floor(Math.random() * list.length);
    return list[idx];
  }, [sportKey]);

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" />

      <View style={{ flex: 1 }}>
        <ImageBackground source={headerImageSource || { uri: venueParams.image }} style={styles.headerImage}>
          <View style={styles.headerOverlay}>
            <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
              <Icon name="chevron-back" size={28} color="#FFF" />
            </TouchableOpacity>
            <View style={styles.headerInfo}>
              <View style={styles.headerLogo}><Text style={styles.headerLogoText}>{venueParams.name.substring(0, 2).toUpperCase()}</Text></View>
              <View>
                <Text style={styles.headerTitle}>{venueParams.name}</Text>
                <View style={styles.headerRating}><Icon name="star" size={16} color="#FFD700" /><Text style={styles.headerRatingText}>{averageRating > 0 ? averageRating.toFixed(1) : 'N/A'}  •  {venueParams.distance}</Text></View>
              </View>
            </View>
            {/* Sửa lại Link để truyền đúng dữ liệu cho màn hình booking */}
            <Link
              href={{
                pathname: `/booking/[id]`, // Sử dụng đường dẫn hợp lệ theo định nghĩa của expo-router
                params: { ...venueParams } // Truyền các tham số cần thiết
              }}
              asChild
            >
              <TouchableOpacity style={styles.headerBookingButton}>
                <Icon name="calendar-outline" size={18} color="#333" />
                <Text style={styles.headerBookingButtonText}>Đặt lịch</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </ImageBackground>

        <View style={{ flex: 1 }}>
          <Tab.Navigator
            screenOptions={{
              tabBarActiveTintColor: '#6BBE92',
              tabBarInactiveTintColor: '#888',
              tabBarIndicatorStyle: { backgroundColor: '#6BBE92', height: 3 },
              tabBarLabelStyle: { fontSize: 14, fontWeight: 'bold', textTransform: 'none' },
              tabBarStyle: { backgroundColor: '#FFF' },
            }}
          ><Tab.Screen 
              name="Thông tin" 
              children={() => <InfoTab venue={venueParams} ownerPhone={ownerPhone} />} 
            />
            <Tab.Screen name="Sơ đồ" children={() => <LayoutTab courts={courts} />} />
            <Tab.Screen name="Ảnh" component={PhotosTab} />
            <Tab.Screen name="Đánh giá" children={() => (
              <ReviewsTab 
                venue={venueParams}
                reviews={reviews}
                averageRating={averageRating}
                totalReviews={totalReviews}
                onWriteReview={handleWriteReview}
                canWriteReview={canWriteReview}
                loadingReviews={loadingReviews}
              />
            )} />
          </Tab.Navigator>
        </View>
      </View>

      {/* Write Review Modal */}
      <WriteReviewModal
        visible={showWriteReview}
        onClose={() => setShowWriteReview(false)}
        onSubmit={handleSubmitReview}
        loading={submittingReview}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F3' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerImage: { height: 250, justifyContent: 'space-between' },
  headerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', padding: 15, paddingTop: 40 },
  backButton: {
    position: 'absolute',
    left: 15,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        top: 20, // iOS có SafeAreaView nên cần padding thêm  
      },
      android: {
        top: 45, // Android không cần padding thêm
      },
    })
  },

  headerInfo: { flexDirection: 'row', alignItems: 'center', position: 'absolute', bottom: 15, left: 15 },
  headerLogo: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  headerLogoText: { fontSize: 20, fontWeight: 'bold', color: '#6BBE92' },
  headerTitle: { color: '#FFF', fontSize: 22, fontWeight: 'bold', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 5 },
  headerRating: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  headerRatingText: { color: '#FFF', marginLeft: 5, textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 5 },
  headerBookingButton: {
    position: 'absolute',
    ...Platform.select({
      ios: {
        top: 20, // iOS có SafeAreaView nên cần padding thêm  
      },
      android: {
        top: 45, // Android không cần padding thêm
      },
    }),
    right: 15,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 12
  },
  headerBookingButtonText: { fontWeight: 'bold', marginLeft: 5, color: '#333' },
  tabContentContainer: {
    backgroundColor: '#F0F4F3',
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 15 },
  infoSection: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 15, borderRadius: 12, marginBottom: 10 },
  infoTextContainer: { marginLeft: 15, flex: 1 },
  infoLabel: { color: '#888', fontSize: 13 },
  infoText: { color: '#333', fontSize: 15, fontWeight: '500' },
  priceButton: { backgroundColor: '#6BBE92', padding: 15, borderRadius: 12, alignItems: 'center', marginVertical: 10 },
  priceButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  amenitiesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    ...Platform.select({
      android: {
        marginBottom: 30,
      },
    }),
    // Bỏ các style cũ như padding, backgroundColor... vì giờ amenityItem đã có
  },
  amenityItem: {
    width: '48%', // Giữ nguyên width
    backgroundColor: '#FFF',
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
    alignItems: 'center'
  },
  priceTableContainer: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    overflow: 'hidden',
  },
  priceTableHeader: { backgroundColor: '#6BBE92', paddingVertical: 12, paddingHorizontal: 15 },
  priceTableHeaderText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  table: { padding: 15 },
  tableHeader: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E0E0E0', paddingBottom: 10, marginBottom: 10 },
  tableRow: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  tableCell: { flex: 1, fontSize: 14, color: '#333', textAlign: 'center' },
  tableHeaderText: { fontWeight: 'bold' },
  tableCellTime: { textAlign: 'left', color: '#555' },
  amenityText: { marginTop: 8, color: '#333' },
  layoutMapContainer: { backgroundColor: '#E8F5E9', borderRadius: 12, padding: 15, alignItems: 'center', marginBottom: 20 },
  courtGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: 15 },
  courtBox: { width: 100, height: 80, backgroundColor: '#6BBE92', borderRadius: 8, justifyContent: 'center', alignItems: 'center', margin: 5 },
  courtBoxText: { color: '#FFF', fontWeight: 'bold' },
  receptionArea: { flexDirection: 'row', alignItems: 'center' },
  receptionText: { marginLeft: 8, color: '#555' },
  courtListContainer: { flexDirection: 'row', flexWrap: 'wrap' },
  courtTag: { backgroundColor: '#FFF', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 20, marginRight: 10, marginBottom: 10, borderWidth: 1, borderColor: '#ddd' },
  courtTagText: { color: '#555' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', margin: -5 },
  photoWrapper: { width: '50%', padding: 5 },
  photoItem: { height: 150, justifyContent: 'flex-end' },
  photoLabel: { backgroundColor: 'rgba(0,0,0,0.5)', alignSelf: 'flex-start', padding: 5, borderRadius: 5, margin: 5 },
  photoLabelText: { color: '#FFF', fontSize: 12 },
  reviewSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 15,
    borderRadius: 12,
    marginBottom: 20
  },
  ratingValue: { fontSize: 32, fontWeight: 'bold', color: '#333' },
  reviewCount: { color: '#888', marginTop: 4 },
  writeReviewButton: { backgroundColor: '#E8F5E9', padding: 12, borderRadius: 8 },
  writeReviewButtonText: { color: '#6BBE92', fontWeight: 'bold' },
  reviewCard: { backgroundColor: '#FFF', padding: 15, borderRadius: 12, marginBottom: 10 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  reviewAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#6BBE92', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  reviewAvatarImage: { width: 40, height: 40, borderRadius: 20 },
  defaultReviewAvatarContainer: { backgroundColor: '#6BBE92', justifyContent: 'center', alignItems: 'center' },
  reviewAvatarText: { color: '#FFF', fontWeight: 'bold', fontSize: 14 },
  reviewUser: { fontWeight: 'bold', color: '#333' },
  reviewTime: { color: '#888', fontSize: 12 },
  reviewText: { color: '#555', lineHeight: 20 },
});