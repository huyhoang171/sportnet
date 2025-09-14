// Add this FilterModal component to a new file: components/FilterModal.tsx
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { filterPosts, FilterPostsDto, getFollowing } from '../services/api.service';
import { cacheService } from '../services/cache.service';

interface FilterModalProps {
  visible: boolean;
  onClose: () => void;
  onApplyFilter: (filters: FilterOptions, filteredPosts?: any[]) => void;
  blockedUserIds?: number[];
}

export interface FilterOptions {
  sports: string[];
  functions: string[];
  locations: string[];
  audience: string; // 'all' | 'friends' | 'public'
}

const FilterModal: React.FC<FilterModalProps> = ({
  visible,
  onClose,
  onApplyFilter,
  blockedUserIds = [],
}) => {
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [selectedFunctions, setSelectedFunctions] = useState<string[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [selectedAudience, setSelectedAudience] = useState<string>('all'); // 'all' | 'friends' | 'public'
  const [provinces, setProvinces] = useState<any[]>([]);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [applyingFilter, setApplyingFilter] = useState(false);
  
  const slideAnim = useRef(new Animated.Value(Dimensions.get('window').width)).current;

  // ✅ Filter function to remove blocked users' posts
  const filterPostsByBlockedUsers = (posts: any[]): any[] => {
    if (!blockedUserIds || blockedUserIds.length === 0) {
      return posts;
    }
    
    return posts.filter(post => {
      const authorId = post.user?.id || post.User?.id || post.userId || post.User_id;
      const isBlocked = blockedUserIds.includes(authorId);
      
      if (isBlocked) {
        console.log('🚫 [FilterModal] Filtering out post from blocked user:', authorId);
      }
      
      return !isBlocked;
    });
  };

  // ✅ Filter function for audience-based filtering
  const filterPostsByAudience = async (posts: any[], audience: string, currentUserId?: number): Promise<any[]> => {
    if (!posts || posts.length === 0) return [];
    
    console.log('👥 [FilterModal] Filtering posts by audience:', audience, 'User ID:', currentUserId);
    
    if (audience === 'all') {
      // "Mọi người" - Tất cả bài viết trừ các bài viết ở trạng thái Riêng tư (private)
      return posts.filter(post => {
        const postMode = post.Mode?.toLowerCase() || 'public';
        return postMode !== 'private';
      });
    }
    
    if (audience === 'friends') {
      // "Bạn bè" - Những bài viết của những người mà mình follow họ
      if (!currentUserId) {
        console.log('👥 [FilterModal] No current user, returning empty for friends filter');
        return [];
      }
      
      try {
        const followingList = await getFollowing(currentUserId);
        const followingIds = followingList.map((user: any) => user.Id || user.id);
        
        console.log('👥 [FilterModal] Following IDs:', followingIds);
        
        return posts.filter(post => {
          const postAuthorId = post.User_id || post.Id_account || post.account?.Id;
          const isFollowing = followingIds.includes(postAuthorId);
          
          // Also include own posts
          const isOwnPost = postAuthorId === currentUserId;
          
          return isFollowing || isOwnPost;
        });
      } catch (error) {
        console.error('❌ [FilterModal] Error getting following list:', error);
        return [];
      }
    }
    
    // Default: return all posts (same as 'all')
    return posts.filter(post => {
      const postMode = post.Mode?.toLowerCase() || 'public';
      return postMode !== 'private';
    });
  };

  useEffect(() => {
    if (visible) {
      // Slide in from right
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
      
      // Load provinces when modal opens
      loadProvinces();
    } else {
      // Slide out to right
      Animated.timing(slideAnim, {
        toValue: Dimensions.get('window').width,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, slideAnim]);

  // Function to clean province/city names
  const cleanProvinceName = (name: string): string => {
    return name
      .replace(/^Thành phố\s+/i, '') // Remove "Thành phố" at the beginning
      .replace(/^Tỉnh\s+/i, '')      // Remove "Tỉnh" at the beginning
      .trim();
  };

  // Function to load provinces from API
  const loadProvinces = async () => {
    if (provinces.length > 0) return; // Don't reload if already loaded
    
    setLoadingProvinces(true);
    try {
      // Using Vietnam provinces API
      const response = await fetch('https://provinces.open-api.vn/api/p/');
      const data = await response.json();
      
      if (data && Array.isArray(data)) {
        // Transform data to our format and clean names
        const formattedProvinces = data.map((province: any) => ({
          code: province.code,
          name: cleanProvinceName(province.name),
          originalName: province.name, // Keep original for reference
        }));
        setProvinces(formattedProvinces);
      }
    } catch (error) {
      console.error('Error loading provinces:', error);
      // Fallback to default provinces with clean names
      setProvinces([
        { code: '79', name: 'Hồ Chí Minh', originalName: 'Thành phố Hồ Chí Minh' },
        { code: '01', name: 'Hà Nội', originalName: 'Thành phố Hà Nội' },
        { code: '48', name: 'Đà Nẵng', originalName: 'Thành phố Đà Nẵng' },
        { code: '31', name: 'Hải Phòng', originalName: 'Thành phố Hải Phòng' },
        { code: '92', name: 'Cần Thơ', originalName: 'Thành phố Cần Thơ' },
        { code: '46', name: 'Huế', originalName: 'Tỉnh Thừa Thiên Huế' },
      ]);
    } finally {
      setLoadingProvinces(false);
    }
  };

  const sportOptions = [
    'Tất cả', 'Bóng đá', 'Bóng chuyền', 'Cầu lông',
    'Bóng rổ', 'Tennis', 'Bóng bàn', 'Pickleball'
  ];

  const functionOptions = [
  'Tìm đồng đội', 'Giải đấu', 'Tuyển thành viên', 'Khoảnh khắc'
  ];

  const handleSportToggle = (sport: string) => {
    if (sport === 'Tất cả') {
      setSelectedSports(selectedSports.length === sportOptions.length ? [] : [...sportOptions]);
    } else {
      const newSelected = selectedSports.includes(sport)
        ? selectedSports.filter(s => s !== sport)
        : [...selectedSports, sport];
      setSelectedSports(newSelected);
    }
  };

  const handleFunctionToggle = (func: string) => {
    setSelectedFunctions(prev =>
      prev.includes(func)
        ? prev.filter(f => f !== func)
        : [...prev, func]
    );
  };

  const toggleLocationSelection = (location: string) => {
    setSelectedLocations(prev =>
      prev.includes(location)
        ? prev.filter(l => l !== location)
        : [...prev, location]
    );
  };

  const handleApply = async () => {
    try {
      setApplyingFilter(true);
      
      // Map UI labels to backend topic IDs
      const topicLabelToId: Record<string, string> = {
        'Tìm đồng đội': 'find-friends',
        'Giải đấu': 'tournament',
        'Tuyển thành viên': 'recruitment',
        'Khoảnh khắc': 'moment',
      };
      const selectedTopicIds = selectedFunctions
        .map(label => topicLabelToId[label])
        .filter(Boolean);

      // Prepare filter criteria for API with cleaned location names
      const filterCriteria: FilterPostsDto = {
        sports: selectedSports.length > 0 ? selectedSports : undefined,
        topics: selectedTopicIds.length > 0 ? selectedTopicIds : undefined,
        locations: selectedLocations.length > 0 ? selectedLocations : undefined, // Already cleaned names
        limit: 50,
        offset: 0
      };

      console.log('🔍 Applying filter with criteria:', filterCriteria);

      // Call filter API
      const response = await filterPosts(filterCriteria);
      
      if (response.success) {
        console.log('✅ Filter API success:', response.data?.length, 'posts found');
        
        // ✅ Apply blocked user filtering to filter results
        const rawPosts = Array.isArray(response.data) ? response.data : [];
        const filteredByBlockedUsers = filterPostsByBlockedUsers(rawPosts);
        
        console.log('🔍 [FilterModal] Applied block user filtering:', {
          original: rawPosts.length,
          filtered: filteredByBlockedUsers.length,
          blocked: rawPosts.length - filteredByBlockedUsers.length,
        });

        // ✅ Apply audience filtering
        const currentUser = await cacheService.getUserData();
        const currentUserId = currentUser?.id;
        const filteredByAudience = await filterPostsByAudience(filteredByBlockedUsers, selectedAudience, currentUserId);
        
        console.log('🔍 [FilterModal] Applied audience filtering:', {
          audience: selectedAudience,
          beforeAudience: filteredByBlockedUsers.length,
          afterAudience: filteredByAudience.length,
        });
        
        // Pass both filter options and filtered posts to parent
        onApplyFilter({
          sports: selectedSports,
          functions: selectedFunctions,
          locations: selectedLocations,
          audience: selectedAudience,
        }, filteredByAudience);
      } else {
        console.error('❌ Filter API failed');
        // Fallback to just passing filter options
        onApplyFilter({
          sports: selectedSports,
          functions: selectedFunctions,
          locations: selectedLocations,
          audience: selectedAudience,
        });
      }
    } catch (error) {
      console.error('❌ Error applying filter:', error);
      // Fallback to just passing filter options
      onApplyFilter({
        sports: selectedSports,
        functions: selectedFunctions,
        locations: selectedLocations,
        audience: selectedAudience,
      });
    } finally {
      setApplyingFilter(false);
      
      // Slide out animation before closing
      Animated.timing(slideAnim, {
        toValue: Dimensions.get('window').width,
        duration: 250,
        useNativeDriver: true,
      }).start(() => {
        onClose();
      });
    }
  };

  const handleClose = () => {
    // Slide out animation before closing
    Animated.timing(slideAnim, {
      toValue: Dimensions.get('window').width,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  };

  const handleReset = () => {
    setSelectedSports([]);
    setSelectedFunctions([]);
    setSelectedLocations([]);
    setSelectedAudience('all');
  };

  const renderAudienceSection = () => {
    const audienceOptions = [
      { key: 'all', label: 'Mọi người', description: 'Tất cả bài viết công khai' },
      { key: 'friends', label: 'Bạn bè', description: 'Các bài viết từ bạn bè' }
    ];

    return (
      <View style={styles.filterSection}>
        <Text style={styles.sectionTitle}>Đối tượng</Text>
        <View style={styles.audienceContainer}>
          {audienceOptions.map((option) => (
            <TouchableOpacity
              key={option.key}
              style={[
                styles.audienceOption,
                selectedAudience === option.key && styles.selectedAudienceOption
              ]}
              onPress={() => setSelectedAudience(option.key)}
            >
              <View style={styles.audienceOptionContent}>
                <Text style={[
                  styles.audienceOptionLabel,
                  selectedAudience === option.key && styles.selectedAudienceLabel
                ]}>
                  {option.label}
                </Text>
                <Text style={[
                  styles.audienceOptionDescription,
                  selectedAudience === option.key && styles.selectedAudienceDescription
                ]}>
                  {option.description}
                </Text>
              </View>
              {selectedAudience === option.key && (
                <Ionicons name="checkmark-circle" size={20} color="#6bbe92" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  const renderFilterSection = (
    title: string,
    options: string[],
    selected: string[],
    onToggle: (item: string) => void
  ) => {
    // Determine button style based on section title
    const getButtonStyle = () => {
      switch (title) {
        case 'Môn thể thao':
          return styles.sportOptionButton;
        case 'Chủ đề bài viết':
          return styles.functionOptionButton;
        case 'Địa điểm':
          return styles.locationOptionButton;
        default:
          return styles.optionButton;
      }
    };

    const getSelectedStyle = () => {
      switch (title) {
        case 'Môn thể thao':
          return styles.selectedSportOption;
        case 'Chủ đề bài viết':
          return styles.selectedFunctionOption;
        case 'Địa điểm':
          return styles.selectedLocationOption;
        default:
          return styles.selectedOption;
      }
    };

    // Special container style for different sections
    const getContainerStyle = () => {
      if (title === 'Môn thể thao') {
        return styles.sportOptionsContainer;
      } else if (title === 'Chủ đề bài viết') {
        return styles.functionOptionsContainer;
      }
      return styles.optionsContainer;
    };

    // Special item style for different sections
    const getItemStyle = () => {
      if (title === 'Môn thể thao') {
        return styles.sportGridItem;
      } else if (title === 'Chủ đề bài viết') {
        return styles.functionColumnItem;
      }
      return null;
    };

    return (
      <View style={styles.filterSection}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={getContainerStyle()}>
          {options.map((option) => (
            <TouchableOpacity
              key={option}
              style={[
                getButtonStyle(),
                selected.includes(option) && getSelectedStyle(),
                getItemStyle(),
              ]}
              onPress={() => onToggle(option)}
            >
              <Text
                style={[
                  styles.optionText,
                  selected.includes(option) && styles.selectedOptionText,
                ]}
              >
                {option}
              </Text>
              {selected.includes(option) && (
                <Ionicons 
                  name="checkmark" 
                  size={16} 
                  color="#059669" 
                  style={styles.checkIcon}
                />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  const renderLocationSection = () => {
    return (
      <View style={styles.filterSection}>
        <Text style={styles.sectionTitle}>Địa điểm</Text>
        {loadingProvinces ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#8A2BE2" />
            <Text style={styles.loadingText}>Đang tải tỉnh thành...</Text>
          </View>
        ) : (
          <View style={styles.dropdownContainer}>
            <TouchableOpacity 
              style={styles.dropdownButton}
              onPress={() => setShowLocationDropdown(!showLocationDropdown)}
            >
              <Text style={styles.dropdownButtonText}>
                {selectedLocations.length === 0 
                  ? 'Chọn tỉnh thành'
                  : selectedLocations.length === 1
                  ? selectedLocations[0]
                  : selectedLocations.length === 2
                  ? `${selectedLocations[0]}, ${selectedLocations[1]}`
                  : `Đã chọn ${selectedLocations.length} tỉnh`
                }
              </Text>
              <Ionicons 
                name={showLocationDropdown ? "chevron-up" : "chevron-down"} 
                size={20} 
                color="#8A2BE2" 
              />
            </TouchableOpacity>
            
            {showLocationDropdown && (
              <View style={styles.dropdownList}>
                <ScrollView
                  style={{maxHeight: 200}}
                  showsVerticalScrollIndicator={true}
                  nestedScrollEnabled={true}
                >
                  {provinces.map((item, index) => (
                    <TouchableOpacity
                      key={`${item.code || index}`}
                      style={[
                        styles.dropdownItem,
                        selectedLocations.includes(item.name) && styles.selectedDropdownItem
                      ]}
                      onPress={() => toggleLocationSelection(item.name)}
                    >
                      <Text style={[
                        styles.dropdownItemText,
                        selectedLocations.includes(item.name) && styles.selectedDropdownItemText
                      ]}>
                        {item.name}
                      </Text>
                      {selectedLocations.includes(item.name) && (
                        <Ionicons name="checkmark" size={16} color="#8A2BE2" />
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <Animated.View 
          style={[
            styles.modalContainer,
            {
              transform: [{ translateX: slideAnim }]
            }
          ]}
        >
          <SafeAreaView style={styles.container}>
            {/* Header */}
            <LinearGradient
              colors={['#6bbe92', '#7ed08f']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.header}
            >
              <View style={styles.headerContent}>
                <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                  <Ionicons name="close" size={24} color="white" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Lọc</Text>
                <View style={styles.placeholder} />
              </View>
            </LinearGradient>

            <ScrollView style={styles.content}>
              {/* Audience Filter */}
              {renderAudienceSection()}

              {/* Sports Filter */}
              {renderFilterSection('Môn thể thao', sportOptions, selectedSports, handleSportToggle)}

              {/* Function Filter */}
              {renderFilterSection('Chủ đề bài viết', functionOptions, selectedFunctions, handleFunctionToggle)}

              {/* Location Filter */}
              {renderLocationSection()}
            </ScrollView>

            {/* Footer Actions */}
            <View style={styles.footer}>
              <TouchableOpacity
                style={[styles.actionButton, styles.resetButton]}
                onPress={handleReset}
              >
                <Text style={styles.resetButtonText}>Thiết lập lại</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.actionButton, 
                  styles.applyButton,
                  applyingFilter && styles.applyButtonDisabled
                ]}
                onPress={handleApply}
                disabled={applyingFilter}
              >
                {applyingFilter ? (
                  <View style={styles.applyButtonContent}>
                    <ActivityIndicator size="small" color="white" />
                    <Text style={[styles.applyButtonText, { marginLeft: 8 }]}>Đang lọc...</Text>
                  </View>
                ) : (
                  <Text style={styles.applyButtonText}>Áp dụng</Text>
                )}
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  modalContainer: {
    width: Dimensions.get('window').width * 0.85,
    height: '100%',
    backgroundColor: 'transparent',
  },
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 10
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: 'rgba(221, 247, 235, 0.2)',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 0.5,
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  filterSection: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 16,
    letterSpacing: 0.3,
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  // Special grid container for sports section
  sportOptionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  // Special column container for function section
  functionOptionsContainer: {
    flexDirection: 'column',
    gap: 8,
  },
  optionButton: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  // Sport option buttons - Simple white theme like in image
  sportOptionButton: {
    paddingHorizontal: 18,
    paddingVertical: 18,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  // Grid item style for sports buttons
  sportGridItem: {
    width: '48%', // 2 columns with some spacing
    marginBottom: 4,
  },
  // Column item style for function buttons
  functionColumnItem: {
    width: '100%', // Full width for single column
    marginBottom: 4,
  },
  // Function option buttons - Blue theme
  functionOptionButton: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  // Location option buttons - Purple theme
  locationOptionButton: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: '#e9d5ff',
    backgroundColor: '#faf5ff',
    shadowColor: '#8b5cf6',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  selectedOption: {
    backgroundColor: '#6bbe92',
    borderColor: '#6bbe92',
    shadowColor: '#6bbe92',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
    transform: [{ scale: 1.02 }],
  },
  // Selected sport option - Light green background with dark green border
  selectedSportOption: {
    backgroundColor: '#d1fae5', // Light green background
    borderColor: '#059669', // Dark green border
    borderWidth: 2, // Thicker border
    shadowColor: '#059669',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
    transform: [{ scale: 1.02 }],
  },
  // Selected function option - Light green background with dark green border
  selectedFunctionOption: {
    backgroundColor: '#d1fae5', // Light green background
    borderColor: '#059669', // Dark green border
    borderWidth: 2, // Thicker border
    shadowColor: '#059669',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
    transform: [{ scale: 1.02 }],
  },
  // Selected location option - Purple
  selectedLocationOption: {
    backgroundColor: '#8b5cf6',
    borderColor: '#8b5cf6',
    shadowColor: '#8b5cf6',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
    transform: [{ scale: 1.02 }],
  },
  optionText: {
    fontSize: 14,
    color: '#4a5568',
    fontWeight: '500',
    textAlign: 'center',
  },
  selectedOptionText: {
    color: '#059669', // Dark green text on light background
    fontWeight: '600',
  },
  checkIcon: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(5, 150, 105, 0.1)', // Light green background for icon
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Loading styles
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    padding: 20,
    paddingBottom: 24,
    gap: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  actionButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  resetButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e0',
  },
  applyButton: {
    backgroundColor: '#6bbe92',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#6bbe92',
    shadowOpacity: 0.3,
  },
  applyButtonDisabled: {
    backgroundColor: '#a0a0a0',
    shadowOpacity: 0.1,
  },
  applyButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4a5568',
  },
  applyButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 0.3,
  },
  addIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addIconText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
  },
  // Dropdown styles
  dropdownContainer: {
    marginTop: 12,
  },
  dropdownButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#8A2BE2',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#8A2BE2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  dropdownButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333333',
  },
  dropdownList: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  dropdownItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  selectedDropdownItem: {
    backgroundColor: '#f3e8ff',
  },
  dropdownItemText: {
    fontSize: 15,
    color: '#333333',
    fontWeight: '400',
  },
  selectedDropdownItemText: {
    color: '#8A2BE2',
    fontWeight: '600',
  },
  // ✅ Audience section styles
  audienceContainer: {
    marginTop: 5,
  },
  audienceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    marginBottom: 10,
    backgroundColor: 'white',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e1e8ed',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  selectedAudienceOption: {
    borderColor: '#6bbe92',
    backgroundColor: '#f0f9f4',
  },
  audienceOptionContent: {
    flex: 1,
  },
  audienceOptionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  selectedAudienceLabel: {
    color: '#6bbe92',
  },
  audienceOptionDescription: {
    fontSize: 13,
    color: '#666',
    fontWeight: '400',
  },
  selectedAudienceDescription: {
    color: '#6bbe92',
  },
});

export default FilterModal;