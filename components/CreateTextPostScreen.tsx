import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import { Image } from 'expo-image'; // ✅ Sử dụng expo-image cho hiệu suất tốt hơn
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { createPost, uploadPostImages, uploadSampleImagesToPost } from '../services/api.service';
import { cacheService } from '../services/cache.service';
import { OptimizedImage, optimizeImageForMultipleUse } from '../utils/imageOptimizer'; // ✅ Import image optimizer

// ✅ 4. Component con tối ưu để render device image với expo-image
const DeviceImageItem = memo(({ 
  image, 
  isSelected, 
  onToggle, 
  onRemove 
}: {
  image: DeviceImage;
  isSelected: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) => {
  return (
    <TouchableOpacity
      style={[
        styles.imageItem,
        isSelected && styles.selectedImage
      ]}
      onPress={onToggle}
      activeOpacity={0.8}
    >
      {image.isLoading ? (
        <View style={styles.imageLoadingContainer}>
          <ActivityIndicator size="small" color="#4CAF50" />
          <Text style={styles.loadingText}>Đang xử lý...</Text>
        </View>
      ) : (
        <Image 
          source={{ uri: image.optimized?.thumbnail || image.uri }} 
          style={styles.image}
          contentFit="cover"
          transition={200} // ✅ Smooth transition
          placeholder={{ uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==' }}
          recyclingKey={image.id} // ✅ Để recycle memory hiệu quả
        />
      )}
      
      {isSelected && (
        <View style={styles.selectedOverlay}>
          <Ionicons name="checkmark-circle" size={24} color="white" />
        </View>
      )}
      
      <TouchableOpacity
        style={styles.removeImageButton}
        onPress={onRemove}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Ionicons name="close-circle" size={20} color="#ff4444" />
      </TouchableOpacity>
    </TouchableOpacity>
  );
});

interface CreateTextPostScreenProps {
  onClose: () => void;
  onPublish: (postData: {
    title: string;
    content: string;
    location: string;
    isPublic: boolean;
    tags: string[];
    images: string[];
    topic: string;
  }) => void;
}

interface DeviceImage {
  id: string;
  uri: string;
  type: 'device';
  optimized?: OptimizedImage; // ✅ Sử dụng OptimizedImage thay vì các field riêng lẻ
  isLoading?: boolean; // ✅ Loading state
}

interface SampleImage {
  id: string;
  source: any;
  path: string;
  type: 'sample';
}

export default function CreateTextPostScreen({ 
  onClose, 
  onPublish 
}: CreateTextPostScreenProps) {
  // ✅ Constants cho tối ưu hóa
  const MAX_IMAGES = 5; // Giới hạn số ảnh
  const THUMBNAIL_WIDTH = 500; // Chiều rộng thumbnail
  const THUMBNAIL_QUALITY = 0.7; // Chất lượng thumbnail
  const PREVIEW_QUALITY = 0.3; // Chất lượng preview
  const UPLOAD_WIDTH = 800; // Chiều rộng tối ưu cho upload (giảm từ 1080)
  const UPLOAD_QUALITY = 0.6; // Chất lượng upload tối ưu (giảm từ 0.8)

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [location, setLocation] = useState('');
  const [privacyMode, setPrivacyMode] = useState<'public' | 'friends' | 'private'>('public');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [deviceImages, setDeviceImages] = useState<DeviceImage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [isProcessingImages, setIsProcessingImages] = useState(false); // ✅ Loading state cho image processing

  useEffect(() => {
    // Lấy thông tin user từ cache
    const loadUserData = async () => {
      try {
        const user = await cacheService.getUserData();
        setUserData(user);
      } catch (error) {
        console.error('Error loading user data:', error);
      }
    };
    loadUserData();
  }, []);

  // ✅ 1. Function tối ưu hóa ảnh sử dụng utility mới
  const optimizeImageWithProgress = useCallback(async (uri: string, imageId: string): Promise<OptimizedImage> => {
    try {
      console.log(`Optimizing image ${imageId}...`);
      const optimized = await optimizeImageForMultipleUse(uri, {
        thumbnailWidth: THUMBNAIL_WIDTH,
        uploadWidth: UPLOAD_WIDTH,
        thumbnailQuality: THUMBNAIL_QUALITY,
        uploadQuality: UPLOAD_QUALITY,
      });
      
      console.log(`Image ${imageId} optimized:`, {
        originalSize: 'unknown',
        optimizedSize: `${optimized.fileSizeKB}KB`,
        dimensions: `${optimized.width}x${optimized.height}`
      });
      
      return optimized;
    } catch (error) {
      console.error(`Error optimizing image ${imageId}:`, error);
      // Fallback to basic optimization
      return {
        thumbnail: uri,
        preview: uri,
        upload: uri,
        original: uri,
        width: 0,
        height: 0,
        fileSizeKB: 0,
      };
    }
  }, [THUMBNAIL_WIDTH, THUMBNAIL_QUALITY, UPLOAD_WIDTH, UPLOAD_QUALITY]);

  // ✅ Memoize sample images để tránh tính toán lại
  const sampleImages = useMemo(() => [
    { 
      id: 'bongban',
      source: require('../assets/images/bongban.jpg'),
      path: 'bongban.jpg',
      type: 'sample' as const
    },
    { 
      id: 'bongda',
      source: require('../assets/images/bongda.jpg'),
      path: 'bongda.jpg',
      type: 'sample' as const
    },
    { 
      id: 'bongchuyen',
      source: require('../assets/images/bongchuyen.jpg'),
      path: 'bongchuyen.jpg',
      type: 'sample' as const
    },
    { 
      id: 'bongro',
      source: require('../assets/images/bongro.jpg'),
      path: 'bongro.jpg',
      type: 'sample' as const
    },
    { 
      id: 'caulong',
      source: require('../assets/images/caulong.jpg'),
      path: 'caulong.jpg',
      type: 'sample' as const
    },
    { 
      id: 'bongro2',
      source: require('../assets/images/bongro2.jpg'),
      path: 'bongro2.jpg',
      type: 'sample' as const
    },
    { 
      id: 'tennis',
      source: require('../assets/images/tennis.jpg'),
      path: 'tennis.jpg',
      type: 'sample' as const
    },
    { 
      id: 'pickleball',
      source: require('../assets/images/pickleball.jpg'),
      path: 'pickleball.jpg',
      type: 'sample' as const
    }
  ], []);

  const topicOptions = [
    { id: 'find-friends', label: 'Tìm bạn', icon: 'people-outline' },
    { id: 'tournament', label: 'Giải đấu', icon: 'trophy-outline' },
    { id: 'recruitment', label: 'Tuyển thành viên', icon: 'person-add-outline' }
  ];

  const predefinedTags = [
    'Bóng đá', 'Basketball', 'Tennis', 'Cầu lông',
    'Pickleball', 'Bóng chuyền', 'Bóng bàn'
  ];

  // ✅ Optimized toggle functions với useCallback
  const toggleTag = useCallback((tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) 
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  }, []);

  const toggleImage = useCallback((imageId: string) => {
    setSelectedImages(prev => 
      prev.includes(imageId) 
        ? prev.filter(img => img !== imageId)
        : [...prev, imageId]
    );
  }, []);

  const removeDeviceImage = useCallback((imageId: string) => {
    setDeviceImages(prev => prev.filter(img => img.id !== imageId));
    setSelectedImages(prev => prev.filter(id => id !== imageId));
  }, []);

  // ✅ 5. Memoize deviceImages để tránh re-render không cần thiết
  const memoizedDeviceImages = useMemo(() => deviceImages, [deviceImages]);
  
  // ✅ Memoize selected images count
  const selectedDeviceImagesCount = useMemo(() => 
    deviceImages.filter(img => selectedImages.includes(img.id)).length, 
    [deviceImages, selectedImages]
  );

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Lỗi', 'Cần cấp quyền truy cập thư viện ảnh để sử dụng tính năng này!');
      return false;
    }
    return true;
  };

  // Đảm bảo URI là file:// (copy content:// sang cache nếu cần)
  const ensureFileUri = useCallback(async (uri: string): Promise<string> => {
    try {
      if (uri.startsWith('file://')) return uri;
      // Copy vào cache để có file:// path
      const FS = FileSystem as unknown as { cacheDirectory?: string; documentDirectory?: string };
      const cacheDir = FS.cacheDirectory || FS.documentDirectory || '';
      const out = `${cacheDir}img_${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
      await FileSystem.copyAsync({ from: uri, to: out });
      return out;
    } catch (e) {
      console.warn('ensureFileUri failed, fallback to original uri', e);
      return uri;
    }
  }, []);

  // ✅ 2. Function chọn ảnh với resize và nén tự động
  const pickImageFromDevice = useCallback(async () => {
    // Kiểm tra giới hạn số ảnh trước khi chọn
    if (deviceImages.length >= MAX_IMAGES) {
      Alert.alert('Giới hạn ảnh', `Bạn chỉ có thể chọn tối đa ${MAX_IMAGES} ảnh`);
      return;
    }

    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    setIsProcessingImages(true); // ✅ Hiển thị loading state

    try {
      const remainingSlots = MAX_IMAGES - deviceImages.length;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.2, // ✅ Giảm chất lượng picker xuống 0.2 để tăng tốc
        selectionLimit: remainingSlots, // Giới hạn theo slots còn lại
        allowsEditing: false,
        exif: false, // Không cần metadata
      });

      if (!result.canceled && result.assets) {
        // ✅ Tạo images với loading state trước
        const tempImages: DeviceImage[] = result.assets.map((asset, index) => ({
          id: `device_${Date.now()}_${index}`,
          uri: asset.uri,
          type: 'device',
          isLoading: true, // Đánh dấu đang xử lý
        }));

        // ✅ Hiển thị ngay với loading state
        setDeviceImages(prev => [...prev, ...tempImages]);
        const newImageIds = tempImages.map(img => img.id);
        setSelectedImages(prev => [...prev, ...newImageIds]);

        // ✅ Xử lý resize và nén trong background song song
        const processedImages = await Promise.all(
          tempImages.map(async (img) => {
            try {
              const optimized = await optimizeImageWithProgress(img.uri, img.id);
              return {
                ...img,
                optimized,
                isLoading: false,
              };
            } catch (error) {
              console.warn('Error processing image:', error);
              return {
                ...img,
                optimized: {
                  thumbnail: img.uri,
                  preview: img.uri,
                  upload: img.uri,
                  original: img.uri,
                  width: 0,
                  height: 0,
                  fileSizeKB: 0,
                },
                isLoading: false,
              };
            }
          })
        );

        // ✅ Update với ảnh đã xử lý
        setDeviceImages(prev => 
          prev.map(img => {
            const processed = processedImages.find(p => p.id === img.id);
            return processed || img;
          })
        );
      }
    } catch (error) {
      console.error('Error picking images:', error);
      Alert.alert('Lỗi', 'Không thể chọn ảnh từ thiết bị');
    } finally {
      setIsProcessingImages(false);
    }
  }, [deviceImages.length, MAX_IMAGES, optimizeImageWithProgress]);

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Lỗi', 'Cần cấp quyền truy cập camera để sử dụng tính năng này!');
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.2, // ✅ Giảm từ 0.3 xuống 0.2 để tăng tốc và giảm dung lượng
        allowsEditing: true,
        aspect: [1, 1],
      });

      if (!result.canceled && result.assets?.[0]) {
        const newImage: DeviceImage = {
          id: `camera_${Date.now()}`,
          uri: result.assets[0].uri,
          type: 'device'
        };

        setDeviceImages(prev => [...prev, newImage]);
        setSelectedImages(prev => [...prev, newImage.id]);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Lỗi', 'Không thể chụp ảnh');
    }
  };

  // ✅ Hàm upload ảnh trong background để không block UI
  const uploadImagesInBackground = async (postId: number) => {
    try {
      console.log('Starting background image upload for post:', postId);
      
      // Phân tách ảnh từ thiết bị và ảnh mẫu
      const deviceImageUris: string[] = [];
      const sampleImagePaths: string[] = [];
      
      for (const imageId of selectedImages) {
        const deviceImage = deviceImages.find(img => img.id === imageId);
        if (deviceImage) {
          // ✅ Đảm bảo luôn có file:// URI từ optimized; nếu chưa có thì tối ưu ngay trước khi upload
          try {
            let optimizedUri = deviceImage.optimized?.upload;
            if (!optimizedUri) {
              const optimizedNow = await optimizeImageForMultipleUse(deviceImage.uri, {
                thumbnailWidth: THUMBNAIL_WIDTH,
                uploadWidth: UPLOAD_WIDTH,
                thumbnailQuality: THUMBNAIL_QUALITY,
                uploadQuality: UPLOAD_QUALITY,
              });
              optimizedUri = optimizedNow.upload;
            }
            const finalUri = await ensureFileUri(optimizedUri || deviceImage.uri);
            deviceImageUris.push(finalUri);
            console.log('Queued device image for upload:', finalUri);
          } catch (e) {
            console.warn('Failed to optimize before upload, fallback to original URI', e);
            const finalUri = await ensureFileUri(deviceImage.uri);
            deviceImageUris.push(finalUri);
          }
        } else {
          const sampleImage = sampleImages.find(img => img.id === imageId);
          if (sampleImage) {
            // ✅ THAY ĐỔI: Lưu đường dẫn assets để upload lên server
            sampleImagePaths.push(`assets/images/${sampleImage.path}`);
          }
        }
      }
      
      // ✅ Upload song song thay vì tuần tự
      const uploadPromises = [];
      
      // Upload ảnh từ thiết bị (multipart/form-data để tránh payload JSON lớn)
      if (deviceImageUris.length > 0) {
        console.log('Uploading device images (multipart) in background:', deviceImageUris);
        uploadPromises.push(uploadPostImages(postId, deviceImageUris));
      }
      
      // ✅ THAY ĐỔI: Upload ảnh mẫu lên server thay vì chỉ lưu đường dẫn
      if (sampleImagePaths.length > 0) {
        console.log('Uploading sample images to server in background:', sampleImagePaths);
        uploadPromises.push(uploadSampleImagesToPost(postId, sampleImagePaths));
      }
      
      // Đợi tất cả upload hoàn thành
      if (uploadPromises.length > 0) {
        await Promise.all(uploadPromises);
        console.log('Background image upload completed successfully');
      }
    } catch (error) {
      console.warn('Background image upload failed:', error);
      // Không hiển thị error cho user vì đã đăng bài thành công
    }
  };

  const handlePublish = async () => {
    if (!title.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tiêu đề bài viết');
      return;
    }

    if (!userData?.id) {
      Alert.alert('Lỗi', 'Không tìm thấy thông tin người dùng');
      return;
    }

    setIsLoading(true);
    try {
      // Tạo bài viết
      const postData = {
        userId: userData.id,
        type: selectedImages.length > 0 ? 'image' : 'text',
        title: title.trim(),
        content: content.trim() || title.trim(),
        mode: privacyMode,
        address: location.trim(),
        sports: selectedTags.length > 0 ? selectedTags[0] : undefined,
        topic: selectedTopic
      };

      console.log('Creating post with data:', postData);
      const response = await createPost(postData);

      if (response.success) {
        // ✅ TĂNG TỐC: Hiển thị thông báo thành công ngay lập tức
        // Upload ảnh sẽ chạy ngầm
        Alert.alert('Thành công', 'Đăng bài viết thành công!', [
          {
            text: 'OK',
            onPress: () => {
              const imagePaths = selectedImages.map(imageId => {
                const deviceImage = deviceImages.find(img => img.id === imageId);
                if (deviceImage) {
                  return deviceImage.uri;
                }
                const sampleImage = sampleImages.find(img => img.id === imageId);
                return sampleImage ? sampleImage.path : imageId;
              });
              
              onPublish({
                title: title.trim(),
                content: content.trim(),
                location: location.trim(),
                isPublic: privacyMode === 'public',
                tags: selectedTags,
                images: imagePaths,
                topic: selectedTopic
              });
            }
          }
        ]);

        // ✅ Upload ảnh trong background (không blocking UI)
        if (selectedImages.length > 0 && response.data?.Id) {
          // Không await - chạy background
          uploadImagesInBackground(response.data.Id);
        }
      } else {
        Alert.alert('Lỗi', response.message || 'Không thể đăng bài viết');
      }
    } catch (error: any) {
      console.error('Error creating post:', error);
      Alert.alert('Lỗi', error.message || 'Có lỗi xảy ra khi đăng bài viết');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="transparent" translucent barStyle="light-content" />
      
      {/* Header */}
      <LinearGradient
        colors={["#6bbe92", "#7ed08f"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tạo bài viết</Text>
        <View style={styles.placeholder} />
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Title Input */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="document-text-outline" size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>Tiêu đề bài viết</Text>
          </View>
          <TextInput
            style={styles.titleInput}
            placeholder="Nhập tiêu đề bài viết của bạn..."
            value={title}
            onChangeText={setTitle}
            multiline
          />
        </View>

        {/* Content Input */}
        <View style={styles.section}>
          <Text style={styles.TitleContent}>Nội dung bài viết</Text>
          <TextInput
            style={styles.contentInput}
            placeholder="Bạn đang nghĩ gì?"
            value={content}
            onChangeText={setContent}
            multiline
            numberOfLines={4}
          />
        </View>

        {/* Topic Selection */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="checkmark-circle-outline" size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>Chủ đề bài viết của bạn</Text>
          </View>
          <View style={styles.topicContainer}>
            {topicOptions.map((topic) => (
              <TouchableOpacity
                key={topic.id}
                style={[
                  styles.topicOption,
                  selectedTopic === topic.id && styles.selectedTopicOption
                ]}
                onPress={() => setSelectedTopic(topic.id)}
              >
                <Ionicons 
                  name={topic.icon as any} 
                  size={24} 
                  color={selectedTopic === topic.id ? "white" : "#4CAF50"} 
                />
                <Text style={[
                  styles.topicText,
                  selectedTopic === topic.id && styles.selectedTopicText
                ]}>
                  {topic.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Image Selection */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="image-outline" size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>Thêm hình ảnh</Text>
          </View>
          
          {/* Image Source Options */}
          <View style={styles.imageSourceContainer}>
            <TouchableOpacity style={styles.imageSourceButton} onPress={pickImageFromDevice}>
              <Ionicons name="images-outline" size={24} color="#4CAF50" />
              <Text style={styles.imageSourceText}>Chọn từ thiết bị</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.imageSourceButton} onPress={takePhoto}>
              <Ionicons name="camera-outline" size={24} color="#4CAF50" />
              <Text style={styles.imageSourceText}>Chụp ảnh</Text>
            </TouchableOpacity>
          </View>

          {/* Device Images */}
          {deviceImages.length > 0 && (
            <View style={styles.deviceImagesSection}>
              <View style={styles.imageHeaderContainer}>
                <Text style={styles.subSectionTitle}>
                  Ảnh từ thiết bị ({deviceImages.length}/{MAX_IMAGES})
                </Text>
                {isProcessingImages && (
                  <View style={styles.processingIndicator}>
                    <ActivityIndicator size="small" color="#4CAF50" />
                    <Text style={styles.processingText}>Đang xử lý...</Text>
                  </View>
                )}
              </View>
              
              {/* ✅ 3. Thay FlatList bằng View + map để tránh nested VirtualizedList */}
              <View style={styles.imageGrid}>
                {memoizedDeviceImages.map((item) => (
                  <DeviceImageItem
                    key={item.id}
                    image={item}
                    isSelected={selectedImages.includes(item.id)}
                    onToggle={() => toggleImage(item.id)}
                    onRemove={() => removeDeviceImage(item.id)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Sample Images */}
          <View style={styles.sampleImagesSection}>
            <Text style={styles.subSectionTitle}>Ảnh mẫu</Text>
            <View style={styles.imageGrid}>
              {sampleImages.map((image, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.imageItem,
                    selectedImages.includes(image.id) && styles.selectedImage
                  ]}
                  onPress={() => toggleImage(image.id)}
                >
                  <Image source={image.source} style={styles.image} />
                  {selectedImages.includes(image.id) && (
                    <View style={styles.selectedOverlay}>
                      <Ionicons name="checkmark-circle" size={24} color="white" />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Location */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="location-outline" size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>Vị trí</Text>
          </View>
          <TextInput
            style={styles.locationInput}
            placeholder="Thêm vị trí..."
            value={location}
            onChangeText={setLocation}
          />
        </View>

        {/* Tags */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.hashSymbol}>#</Text>
            <Text style={styles.sectionTitle}>Môn thể thao & Tags</Text>
          </View>
          <View style={styles.tagsContainer}>
            {predefinedTags.map((tag, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.tag,
                  selectedTags.includes(tag) && styles.selectedTag
                ]}
                onPress={() => toggleTag(tag)}
              >
                <Text style={[
                  styles.tagText,
                  selectedTags.includes(tag) && styles.selectedTagText
                ]}>
                  {tag}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Privacy Settings */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="people-outline" size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>Quyền riêng tư</Text>
          </View>
          
          <TouchableOpacity 
            style={styles.privacyOption}
            onPress={() => setPrivacyMode('public')}
          >
            <View style={styles.privacyContent}>
              <Text style={styles.privacyTitle}>Công khai</Text>
              <Text style={styles.privacyDescription}>Mọi người có thể xem</Text>
            </View>
            <View style={[styles.radio, privacyMode === 'public' && styles.radioSelected]} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.privacyOption}
            onPress={() => setPrivacyMode('friends')}
          >
            <View style={styles.privacyContent}>
              <Text style={styles.privacyTitle}>Bạn bè</Text>
              <Text style={styles.privacyDescription}>Chỉ bạn bè có thể xem</Text>
            </View>
            <View style={[styles.radio, privacyMode === 'friends' && styles.radioSelected]} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.privacyOption}
            onPress={() => setPrivacyMode('private')}
          >
            <View style={styles.privacyContent}>
              <Text style={styles.privacyTitle}>Riêng tư</Text>
              <Text style={styles.privacyDescription}>Chỉ mình tôi có thể xem</Text>
            </View>
            <View style={[styles.radio, privacyMode === 'private' && styles.radioSelected]} />
          </TouchableOpacity>
        </View>

        {/* Spacer for button */}
        <View style={styles.spacer} />
      </ScrollView>

      {/* Publish Button */}
      <View style={styles.publishContainer}>
        <TouchableOpacity onPress={handlePublish} disabled={isLoading} activeOpacity={0.8}>
          <LinearGradient
            colors={["#6bbe92", "#7ed08f"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.publishButton, isLoading && styles.publishButtonDisabled]}
          >
            <Text style={styles.publishButtonText}>
              {isLoading ? 'Đang đăng...' : 'Đăng'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 8,
  },
  hashSymbol: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  titleInput: {
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    textAlignVertical: 'top',
    minHeight: 50,
  },
  contentInput: {
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    textAlignVertical: 'top',
    minHeight: 100,
  },
  locationInput: {
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  imageItem: {
    width: '48%',
    height: 120,
    borderRadius: 8,
    position: 'relative',
  },
  selectedImage: {
    borderWidth: 3,
    borderColor: '#4CAF50',
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  selectedOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#4CAF50',
    borderRadius: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  selectedTag: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  tagText: {
    fontSize: 14,
    color: '#666',
  },
  selectedTagText: {
    color: 'white',
  },
  privacyOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  privacyContent: {
    flex: 1,
  },
  privacyTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  privacyDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  radioSelected: {
    borderColor: '#4CAF50',
    backgroundColor: '#4CAF50',
  },
  spacer: {
    height: 80,
  },
  publishContainer: {
    padding: 16,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  publishButton: {
    borderRadius: 25,
    paddingVertical: 16,
    alignItems: 'center',
  },
  publishButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
  publishButtonDisabled: {
    opacity: 0.6,
  },
  TitleContent: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  topicDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  topicContainer: {
    gap: 12,
  },
  topicOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 12,
    padding: 13,
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  selectedTopicOption: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  topicText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginLeft: 12,
  },
  selectedTopicText: {
    color: 'white',
  },
  imageSourceContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  imageSourceButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: '#4CAF50',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  imageSourceText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4CAF50',
    marginLeft: 8,
  },
  deviceImagesSection: {
    marginBottom: 16,
  },
  sampleImagesSection: {
    marginTop: 8,
  },
  subSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 12,
  },
  removeImageButton: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: 'white',
    borderRadius: 10,
  },
  // ✅ Styles cho loading states và tối ưu hóa
  imageLoadingContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  imageHeaderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  processingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  processingText: {
    fontSize: 12,
    color: '#4CAF50',
    marginLeft: 4,
  },
  // flatListRow: { // ✅ Removed vì không còn dùng FlatList
  //   justifyContent: 'space-between',
  //   paddingHorizontal: 4,
  // },
});
