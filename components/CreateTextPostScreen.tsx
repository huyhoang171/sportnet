import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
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
import { ensureImageDownloaded, needsICloudDownload } from '../utils/iCloudImageHandler';
import { OptimizedImage, optimizeImageForMultipleUse } from '../utils/imageOptimizer';

// ✅ 4. Component con tối ưu để render device image với expo-image
const DeviceImageItem = memo(({
  image,
  isSelected,
  onToggle,
  onRemove,
  iCloudProgress
}: {
  image: DeviceImage;
  isSelected: boolean;
  onToggle: () => void;
  onRemove: () => void;
  iCloudProgress?: number;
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
      {image.isLoading || (iCloudProgress !== undefined && iCloudProgress < 100) ? (
        <View style={styles.imageLoadingContainer}>
          <ActivityIndicator size="small" color="#4CAF50" />
          <Text style={styles.loadingText}>
            {iCloudProgress !== undefined && iCloudProgress < 100
              ? `Tải từ iCloud: ${iCloudProgress.toFixed(0)}%`
              : 'Đang xử lý...'
            }
          </Text>
        </View>
      ) : (
        <Image
          source={{ uri: image.optimized?.thumbnail || image.uri }}
          style={styles.image}
          contentFit="cover"
          transition={200}
          placeholder={{ uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==' }}
          recyclingKey={image.id}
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
  optimized?: OptimizedImage;
  isLoading?: boolean;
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
  const MAX_IMAGES = 10;
  const MAX_DEVICE_IMAGES = 5;
  const THUMBNAIL_WIDTH = 500;
  const THUMBNAIL_QUALITY = 0.7;
  const PREVIEW_QUALITY = 0.3;
  const UPLOAD_WIDTH = 800;
  const UPLOAD_QUALITY = 0.6;

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [location, setLocation] = useState('');
  const [privacyMode, setPrivacyMode] = useState<'public' | 'friends' | 'private'>('public');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [provinces, setProvinces] = useState<any[]>([]);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [deviceImages, setDeviceImages] = useState<DeviceImage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [iCloudProgress, setICloudProgress] = useState<{ [imageId: string]: number }>({});

  useEffect(() => {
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

  useEffect(() => {
    loadProvinces();
  }, []);

  const loadProvinces = async () => {
    if (provinces.length > 0) return;

    setLoadingProvinces(true);
    try {
      const response = await fetch('https://provinces.open-api.vn/api/p/');
      const data = await response.json();

      if (data && Array.isArray(data)) {
        const formattedProvinces = data.map((province: any) => ({
          code: province.code,
          name: cleanProvinceName(province.name),
          originalName: province.name,
        }));
        setProvinces(formattedProvinces);
      }
    } catch (error) {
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

  const cleanProvinceName = (name: string): string => {
    return name
      .replace(/^Thành phố\s+/i, '')
      .replace(/^Tỉnh\s+/i, '')
      .trim();
  };

  const toggleLocationSelection = (location: string) => {
    setSelectedLocations([location]); // Luôn chỉ giữ 1 tỉnh được chọn
  };

  const optimizeImageWithProgress = useCallback(async (uri: string, imageId: string): Promise<OptimizedImage> => {
    try {
      console.log(`Optimizing image ${imageId}...`);
      
      // ✅ Cấu hình khác nhau cho ảnh chụp từ camera vs ảnh từ thư viện
      const isCamera = imageId.startsWith('camera_');
      
      const optimizeConfig = {
        thumbnailWidth: isCamera ? 800 : THUMBNAIL_WIDTH, // Camera ảnh dùng size lớn hơn
        uploadWidth: isCamera ? 1200 : UPLOAD_WIDTH,      // Camera ảnh có thể to hơn
        thumbnailQuality: isCamera ? 0.8 : THUMBNAIL_QUALITY, // Chất lượng cao hơn cho camera
        uploadQuality: isCamera ? 0.7 : UPLOAD_QUALITY,        // Chất lượng cao hơn cho camera
      };

      const optimized = await optimizeImageForMultipleUse(uri, optimizeConfig);

      console.log(`Image ${imageId} optimized:`, {
        isCamera,
        originalSize: 'unknown',
        optimizedSize: `${optimized.fileSizeKB}KB`,
        dimensions: `${optimized.width}x${optimized.height}`
      });

      return optimized;
    } catch (error) {
      console.error(`Error optimizing image ${imageId}:`, error);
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
    { id: 'find-friends', label: 'Tìm đồng đội', icon: 'people-outline' },
    { id: 'tournament', label: 'Giải đấu', icon: 'trophy-outline' },
    { id: 'recruitment', label: 'Tuyển thành viên', icon: 'person-add-outline' },
    { id: 'moment', label: 'Khoảnh khắc', icon: 'images-outline' }
  ];

  const predefinedTags = [
    'Bóng đá', 'Basketball', 'Tennis', 'Cầu lông',
    'Pickleball', 'Bóng chuyền', 'Bóng bàn'
  ];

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

  const memoizedDeviceImages = useMemo(() => deviceImages, [deviceImages]);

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

  const pickImageFromDevice = useCallback(async () => {
    if (deviceImages.length >= MAX_DEVICE_IMAGES) {
      Alert.alert('Giới hạn ảnh', `Bạn chỉ có thể chọn tối đa ${MAX_DEVICE_IMAGES} ảnh từ thiết bị`);
      return;
    }

    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    setIsProcessingImages(true);

    try {
      const remainingSlots = MAX_DEVICE_IMAGES - deviceImages.length;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        allowsMultipleSelection: true,
        quality: 0.2,
        selectionLimit: remainingSlots,
        allowsEditing: false,
        exif: false,
      });

      if (!result.canceled && result.assets) {
        console.log('📷 Selected images from device:', result.assets.length);
        
        // ✅ Tạo temp images với trạng thái loading
        const tempImages: DeviceImage[] = result.assets.map((asset, index) => ({
          id: `device_${Date.now()}_${index}`,
          uri: asset.uri,
          type: 'device',
          isLoading: true,
        }));

        setDeviceImages(prev => [...prev, ...tempImages]);
        const newImageIds = tempImages.map(img => img.id);
        setSelectedImages(prev => [...prev, ...newImageIds]);

        // ✅ Xử lý từng ảnh với iCloud download và optimization
        const processedImages = await Promise.all(
          tempImages.map(async (img, index) => {
            try {
              console.log(`🔄 Processing image ${index + 1}/${tempImages.length}: ${img.id}`);
              
              // ✅ Kiểm tra và tải ảnh từ iCloud nếu cần
              let finalUri = img.uri;
              if (needsICloudDownload(img.uri)) {
                console.log(`☁️ Image needs iCloud download: ${img.id}`);
                
                // ✅ Cập nhật progress cho từng ảnh
                setICloudProgress(prev => ({ ...prev, [img.id]: 0 }));
                
                finalUri = await ensureImageDownloaded(img.uri, (progress) => {
                  const progressPercent = progress * 100;
                  console.log(`📥 iCloud download progress for ${img.id}: ${progressPercent.toFixed(1)}%`);
                  setICloudProgress(prev => ({ ...prev, [img.id]: progressPercent }));
                });
                
                console.log(`✅ iCloud download completed for ${img.id}: ${finalUri}`);
                // ✅ Xóa progress sau khi hoàn thành
                setICloudProgress(prev => {
                  const newProgress = { ...prev };
                  delete newProgress[img.id];
                  return newProgress;
                });
              }

              // ✅ Optimize ảnh đã được tải về
              const optimized = await optimizeImageWithProgress(finalUri, img.id);
              
              return {
                ...img,
                uri: finalUri, // ✅ Cập nhật URI sau khi tải từ iCloud
                optimized,
                isLoading: false,
              };
            } catch (error) {
              console.error(`❌ Error processing image ${img.id}:`, error);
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

        // ✅ Cập nhật state với ảnh đã xử lý
        setDeviceImages(prev =>
          prev.map(img => {
            const processed = processedImages.find(p => p.id === img.id);
            return processed || img;
          })
        );

        console.log('🎉 All images processed successfully');
      }
    } catch (error) {
      console.error('❌ Error picking images:', error);
      Alert.alert('Lỗi', 'Không thể chọn ảnh từ thiết bị');
    } finally {
      setIsProcessingImages(false);
    }
  }, [deviceImages.length, MAX_IMAGES, optimizeImageWithProgress]);

  const takePhoto = async () => {
    if (deviceImages.length >= MAX_DEVICE_IMAGES) {
      Alert.alert('Giới hạn ảnh', `Bạn chỉ có thể chọn tối đa ${MAX_DEVICE_IMAGES} ảnh từ thiết bị`);
      return;
    }

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Lỗi', 'Cần cấp quyền truy cập camera để sử dụng tính năng này!');
      return;
    }

    setIsProcessingImages(true);
    
    try {
      const result = await ImagePicker.launchCameraAsync({
        // ✅ Giảm quality để tránh ảnh quá lớn
        quality: 0.7, // Tăng từ 0.2 lên 0.7 để có chất lượng tốt hơn nhưng không quá lớn
        allowsEditing: false, // ✅ Tắt edit để tránh conflict
        aspect: [4, 3], // ✅ Thay đổi aspect ratio để phù hợp hơn
        exif: false, // ✅ Tắt EXIF để giảm dung lượng
        // ✅ Thêm các option tối ưu cho iOS
        mediaTypes: 'images',
        base64: false,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        console.log('📷 Camera photo taken:', {
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
          fileSize: asset.fileSize,
          mimeType: asset.mimeType
        });

        // ✅ Tạo temp image với loading state
        const tempImage: DeviceImage = {
          id: `camera_${Date.now()}`,
          uri: asset.uri,
          type: 'device',
          isLoading: true
        };

        setDeviceImages(prev => [...prev, tempImage]);
        setSelectedImages(prev => [...prev, tempImage.id]);

        try {
          // ✅ Optimize ảnh chụp từ camera
          console.log(`🔄 Optimizing camera photo: ${tempImage.id}`);
          const optimized = await optimizeImageWithProgress(asset.uri, tempImage.id);
          
          // ✅ Cập nhật ảnh đã optimize
          setDeviceImages(prev =>
            prev.map(img => 
              img.id === tempImage.id 
                ? { ...img, optimized, isLoading: false }
                : img
            )
          );

          console.log('✅ Camera photo optimized successfully');
        } catch (optimizeError) {
          console.error('❌ Error optimizing camera photo:', optimizeError);
          // ✅ Fallback: sử dụng ảnh gốc nếu optimize thất bại
          setDeviceImages(prev =>
            prev.map(img => 
              img.id === tempImage.id 
                ? { 
                    ...img, 
                    isLoading: false,
                    optimized: {
                      thumbnail: asset.uri,
                      preview: asset.uri,
                      upload: asset.uri,
                      original: asset.uri,
                      width: asset.width || 0,
                      height: asset.height || 0,
                      fileSizeKB: Math.round((asset.fileSize || 0) / 1024),
                    }
                  }
                : img
            )
          );
        }
      }
    } catch (error) {
      console.error('❌ Error taking photo:', error);
      Alert.alert('Lỗi', 'Không thể chụp ảnh');
    } finally {
      setIsProcessingImages(false);
    }
  };

  const uploadImagesInBackground = async (postId: number) => {
    try {
      console.log('🚀 Starting background image upload for post:', postId);

      const deviceImageUris: string[] = [];
      const sampleImagePaths: string[] = [];

      selectedImages.forEach(imageId => {
        const deviceImage = deviceImages.find(img => img.id === imageId);
        if (deviceImage) {
          // ✅ Sử dụng URI đã được xử lý iCloud (từ optimized hoặc uri đã cập nhật)
          const finalUri = deviceImage.optimized?.upload || deviceImage.uri;
          deviceImageUris.push(finalUri);
          console.log(`📷 Using device image: ${deviceImage.optimized?.fileSizeKB || 'unknown'}KB - URI: ${finalUri.substring(0, 50)}...`);
        } else {
          const sampleImage = sampleImages.find(img => img.id === imageId);
          if (sampleImage) {
            sampleImagePaths.push(sampleImage.path);
            console.log(`🖼️ Adding sample image: ${sampleImage.path}`);
          }
        }
      });

      console.log('📊 Upload summary:', {
        deviceImages: deviceImageUris.length,
        sampleImages: sampleImagePaths.length,
        totalSelected: selectedImages.length
      });

      const uploadPromises = [];

      if (deviceImageUris.length > 0) {
        console.log('📤 Uploading device images:', deviceImageUris.length);
        uploadPromises.push(
          uploadPostImages(postId, deviceImageUris).then(result => {
            console.log('✅ Device images upload completed:', result);
            return result;
          }).catch(error => {
            console.error('❌ Device images upload failed:', error);
            throw error;
          })
        );
      }

      if (sampleImagePaths.length > 0) {
        console.log('📤 Uploading sample images:', sampleImagePaths.length);
        uploadPromises.push(
          uploadSampleImagesToPost(postId, sampleImagePaths).then(result => {
            console.log('✅ Sample images upload completed:', result);
            return result;
          }).catch(error => {
            console.error('❌ Sample images upload failed:', error);
            throw error;
          })
        );
      }

      if (uploadPromises.length > 0) {
        const results = await Promise.all(uploadPromises);
        console.log('🎉 All background image uploads completed successfully:', results);
      } else {
        console.log('ℹ️ No images to upload');
      }
    } catch (error) {
      console.error('💥 Background image upload failed:', error);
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
      const postData = {
        userId: userData.id,
        type: selectedImages.length > 0 ? 'image' : 'text',
        title: title.trim(),
        content: content.trim() || title.trim(),
        mode: privacyMode,
        address: selectedLocations.join(', '), // Sử dụng selectedLocations thay vì location
        sports: selectedTags.length > 0 ? selectedTags[0] : undefined,
        topic: selectedTopic
      };

      console.log('Creating post with data:', postData);
      const response = await createPost(postData);

      if (response.success) {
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
                location: selectedLocations.join(', '),
                isPublic: privacyMode === 'public',
                tags: selectedTags,
                images: imagePaths,
                topic: selectedTopic
              });
            }
          }
        ]);

        if (selectedImages.length > 0 && response.data?.Id) {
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

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="image-outline" size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>Thêm hình ảnh</Text>
          </View>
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
          {deviceImages.length > 0 && (
            <View style={styles.deviceImagesSection}>
              <View style={styles.imageHeaderContainer}>
                <Text style={styles.subSectionTitle}>
                  Ảnh từ thiết bị ({deviceImages.length}/{MAX_IMAGES})
                </Text>
                {(isProcessingImages || Object.keys(iCloudProgress).length > 0) && (
                  <View style={styles.processingIndicator}>
                    <ActivityIndicator size="small" color="#4CAF50" />
                    <Text style={styles.processingText}>
                      {Object.keys(iCloudProgress).length > 0 
                        ? `Đang tải ${Object.keys(iCloudProgress).length} ảnh từ iCloud...`
                        : 'Đang tải và xử lý ảnh...'
                      }
                    </Text>
                  </View>
                )}
              </View>
              <View style={styles.imageGrid}>
                {memoizedDeviceImages.map((item) => (
                  <DeviceImageItem
                    key={item.id}
                    image={item}
                    isSelected={selectedImages.includes(item.id)}
                    onToggle={() => toggleImage(item.id)}
                    onRemove={() => removeDeviceImage(item.id)}
                    iCloudProgress={iCloudProgress[item.id]}
                  />
                ))}
              </View>
            </View>
          )}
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

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="location-outline" size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>Vị trí</Text>
          </View>
          <View style={styles.dropdownContainer}>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setShowLocationDropdown(!showLocationDropdown)}
            >
              <Text style={styles.dropdownButtonText}>
                {selectedLocations.length === 0
                  ? 'Chọn tỉnh thành'
                  : selectedLocations[0]}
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
                  style={{ maxHeight: 200 }}
                  showsVerticalScrollIndicator={true}
                  nestedScrollEnabled={true}
                >
                  {loadingProvinces ? (
                    <View style={styles.imageLoadingContainer}>
                      <ActivityIndicator size="small" color="#4CAF50" />
                      <Text style={styles.loadingText}>Đang tải tỉnh thành...</Text>
                    </View>
                  ) : provinces.length > 0 ? (
                    provinces.map((province, index) => (
                      <TouchableOpacity
                        key={`${province.code || index}`}
                        style={[
                          styles.dropdownItem,
                          selectedLocations.includes(province.name) && styles.selectedDropdownItem
                        ]}
                        onPress={() => toggleLocationSelection(province.name)}
                      >
                        <Text style={[
                          styles.dropdownItemText,
                          selectedLocations.includes(province.name) && styles.selectedDropdownItemText
                        ]}>
                          {province.name}
                        </Text>
                        {selectedLocations.includes(province.name) && (
                          <Ionicons name="checkmark" size={16} color="#8A2BE2" />
                        )}
                      </TouchableOpacity>
                    ))
                  ) : (
                    <Text style={styles.dropdownItemText}>Không có dữ liệu tỉnh thành</Text>
                  )}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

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

        <View style={styles.spacer} />
      </ScrollView>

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
});