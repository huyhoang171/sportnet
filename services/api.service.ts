
import axios from 'axios';
import { Asset } from 'expo-asset'; // ✅ Import expo-asset để xử lý assets
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { cacheService } from './cache.service';

export const API_BASE_URL = 'http://192.168.1.3:3000'; // For Android emulator
// const API_BASE_URL = 'http://localhost:3000'; // For iOS simulator
// For physical device (replace with your computer's IP)

// ✅ Helper function để debug image info
export const logImageInfo = (imageUri: string, index: number) => {
  const isCamera = imageUri.includes('ImagePicker') || imageUri.includes('Camera') || 
                  imageUri.includes('tmp') || imageUri.includes('cache') ||
                  imageUri.includes('temp');
  
  let fileType = 'unknown';
  if (imageUri.startsWith('file://')) fileType = 'file';
  else if (imageUri.startsWith('content://')) fileType = 'content';
  else if (imageUri.startsWith('ph://')) fileType = 'photos';
  
  let format = 'jpeg';
  const lowerUri = imageUri.toLowerCase();
  if (lowerUri.includes('.png')) format = 'png';
  else if (lowerUri.includes('.heic')) format = 'heic';
  else if (lowerUri.includes('.heif')) format = 'heif';
  else if (lowerUri.includes('.webp')) format = 'webp';
  
  console.log(`📱 Image ${index + 1} Info:`, {
    isCamera,
    fileType,
    format,
    uriPrefix: imageUri.substring(0, 50) + '...',
    length: imageUri.length
  });
  
  return { isCamera, fileType, format };
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // ✅ Tăng timeout lên 30s cho upload ảnh lớn
  maxContentLength: 50 * 1024 * 1024, // ✅ Cho phép upload file tối đa 50MB
  maxBodyLength: 50 * 1024 * 1024, // ✅ Cho phép body request tối đa 50MB
  headers: {
    'ngrok-skip-browser-warning': 'true', // ✅ Skip ngrok warning page
    'Content-Type': 'application/json',
  }
});

api.interceptors.request.use(
  (config) => {
    console.log('📤 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      baseURL: config.baseURL,
      fullURL: `${config.baseURL}${config.url}`,
      data: config.data,
      params: config.params
    });
    return config;
  },
  (error) => {
    console.error('📤 API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor để log tất cả responses
api.interceptors.response.use(
  (response) => {
    console.log('📥 API Response:', {
      status: response.status,
      statusText: response.statusText,
      url: response.config.url,
      data: response.data
    });
    return response;
  },
  (error) => {
    console.error('📥 API Response Error:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      url: error?.config?.url,
      message: error?.message,
      data: error?.response?.data
    });
    return Promise.reject(error);
  }
);

export interface LoginResponse {
  success: boolean;
  message: string;
  username?: string;
  email?: string;
  userid?: number;
  fullname?: string;
  role?: string; 
  story?:string;
  avatar?: string;
  phone?: string;
  qr_payment?: string;
  firstlogin?: boolean;
}

export const checkLogin = async (username: string, password: string): Promise<LoginResponse> => {
  const response = await api.post('/auth/login', { username, password });
  const data: LoginResponse = response.data;
  console.log('Login response data:', data);
  console.log('User ID from login:', data.userid);
  console.log('User ID type:', typeof data.userid);
  // Ensure avatar/qr_payment are absolute URLs (prefix API_BASE_URL only when needed)
  const withBase = (u?: string): string => {
    if (!u) return '';
    if (u.startsWith('http://') || u.startsWith('https://')) return u;
    const base = API_BASE_URL.replace(/\/$/, '');
    const path = u.startsWith('/') ? u : `/${u}`;
    return base + path;
  };
  data.avatar = withBase(data.avatar);
  data.qr_payment = withBase(data.qr_payment);
  if (data.success) {
    const userDataToSave = {
      id: data.userid,
      username: data.username || '',
      email: data.email || '',
      fullname: data.fullname || '',
      role: data.role || '',
      avatar: data.avatar || '',
      story: data.story || '',
      phone: data.phone || '',
      qrPayment: data.qr_payment || '',
      firstlogin: data.firstlogin || false,
      isLoggedIn: true,
    };
  }
  return data;
};

export const changePasswordFirstLogin = async (userId: number, oldPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post(`/auth/change-password`, { userId, oldPassword, newPassword });
  return response.data;
};

export const registerUser = async (data: { username: string; email: string;role:string;phone : string}): Promise<{ success: boolean; message: string }> => {
  const response = await api.post('/auth/register', data);
  return response.data;
};

export const forgotPassword = async (email: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post('/auth/forgot-password', { email });
  return response.data;
};

export const updateFullname = async (userId: number, fullName: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post(`/profile/update-fullname`, { userId, fullName });
  return response.data;
};

export const updatePassword = async (userId: number, oldPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post(`/profile/update-password`, { userId,oldPassword, newPassword });
  return response.data;
};

export const updateStory = async (userId: number, story: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post(`/profile/update-story`, { userId,story });
  return response.data;
};

export const updatePhone = async (userId: number, phone: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.post(`/profile/update-phone`, { userId, phone });
  return response.data;
};

export const uploadAvatar = async (userId: number, avatarUri: string): Promise<{ success: boolean; message: string; avatarUrl?: string }> => {
  const formData = new FormData();
  formData.append('userId', String(userId));
  const fileName = avatarUri.split('/').pop() || `avatar_${Date.now()}.jpg`;
  const fileType = fileName.endsWith('.png') ? 'image/png' : 'image/jpeg';
  formData.append('file', {
    uri: avatarUri,
    name: fileName,
    type: fileType,
  } as any);
  const res = await fetch(`${API_BASE_URL}/profile/upload-avatar`, {
    method: 'POST',
    headers: {
      'Content-Type': 'multipart/form-data',
      'Accept': 'application/json',
    },
    body: formData,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || 'Upload avatar failed');
  }
  return await res.json();
};

// Upload QR Payment image and persist to user's QR_Payment via backend
export const uploadQrPayment = async (
  userId: number,
  qrImageUri: string
): Promise<{ success: boolean; message: string; qrUrl?: string }> => {
  const formData = new FormData();
  formData.append('userId', String(userId));
  const fileName = qrImageUri.split('/').pop() || `qr_${Date.now()}.jpg`;
  const fileType = fileName.endsWith('.png') ? 'image/png' : 'image/jpeg';
  formData.append('file', {
    uri: qrImageUri,
    name: fileName,
    type: fileType,
  } as any);

  const res = await fetch(`${API_BASE_URL}/profile/upload-qr-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/form-data' },
    body: formData as any,
  });
  const data = await res.json();
  return data;
};

// VietQR settings (OWNER only)
export interface VietqrSettings {
  Id: number;
  vietqr_bank_code?: string | null;
  vietqr_account_number?: string | null;
  vietqr_account_name?: string | null;
  vietqr_is_enabled?: boolean | null;
  vietqr_addinfo_prefix?: string | null;
  vietqr_template?: string | null;
  QR_Payment?: string | null;
}

export const getVietqrSettings = async (userId: number): Promise<VietqrSettings | null> => {
  try {
    const res = await api.get('/profile/vietqr/settings', { params: { userId } });
    const data = res.data;
    if (data?.success && data?.data) return data.data as VietqrSettings;
    return null;
  } catch (e) {
    console.error('Failed to get VietQR settings:', e);
    return null;
  }
};

export const updateVietqrSettings = async (
  userId: number,
  payload: {
    vietqr_bank_code?: string;
    vietqr_account_number?: string;
    vietqr_account_name?: string;
    vietqr_is_enabled?: boolean;
    vietqr_addinfo_prefix?: string;
  }
): Promise<{ success: boolean; message?: string }> => {
  try {
    const res = await api.post('/profile/vietqr/update', { userId, ...payload });
    return res.data;
  } catch (e: any) {
    console.error('Failed to update VietQR settings:', e?.response?.data || e?.message || e);
    return { success: false, message: e?.response?.data?.message || 'Update failed' };
  }
};

export interface CreatePostDto {
  userId: number;
  type: string;
  title: string;
  content: string;
  mode: string;
  address?: string;
  sports?: string;
  topic?: string;
  video?: string;
  imageUrls?: string[];
}

export interface UploadImagesDto {
  postId: number;
  imageUrls: string[];
}

export const createPost = async (postData: CreatePostDto): Promise<{ success: boolean; message: string; data?: any }> => {
  const response = await api.post('/post/create', postData);
  return response.data;
};

// Alternative upload method using base64 encoding with compression
export const uploadPostImagesBase64 = async (postId: number, imageUris: string[]): Promise<{ success: boolean; message: string; data?: any }> => {
  let hasDeviceImages = false;
  
  // ✅ Kiểm tra xem có ảnh từ thiết bị không (bao gồm cả ph:// cho iOS)
  for (const imageUri of imageUris) {
    if (imageUri.startsWith('file://') || imageUri.startsWith('content://') || imageUri.startsWith('ph://')) {
      hasDeviceImages = true;
      break;
    }
  }
  
  if (!hasDeviceImages) {
    console.log('No device images to upload, only sample images selected');
    return {
      success: true,
      message: 'No device images to upload',
      data: []
    };
  }
  
  try {
    const imageData = [];
    
    // ✅ Xử lý song song thay vì tuần tự để tăng tốc (bao gồm cả ph:// cho iOS)
    const imagePromises = imageUris
      .filter(imageUri => imageUri.startsWith('file://') || imageUri.startsWith('content://') || imageUri.startsWith('ph://'))
      .map(async (imageUri, index) => {
        console.log(`Converting image ${index + 1} to base64...`);
        
        try {
          // ✅ Đọc thông tin file trước để kiểm tra kích thước
          const fileInfo = await FileSystem.getInfoAsync(imageUri);
          console.log(`Image ${index + 1} file info:`, fileInfo);
          
          // Convert image to base64
          const base64 = await FileSystem.readAsStringAsync(imageUri, {
            encoding: 'base64',
          });
          
          // ✅ Kiểm tra xem có phải ảnh chụp từ camera không
          const isCamera = imageUri.includes('ImagePicker') || imageUri.includes('Camera') || 
                          imageUri.includes('tmp') || imageUri.includes('cache') ||
                          imageUri.includes('temp');
          
          const timestamp = Date.now();
          const randomString = Math.random().toString(36).substring(7);
          
          // ✅ Xác định mime type từ URI
          let mimeType = 'image/jpeg';
          let fileExtension = 'jpg';
          const lowerUri = imageUri.toLowerCase();
          
          if (lowerUri.includes('.png')) {
            mimeType = 'image/png';
            fileExtension = 'png';
          } else if (lowerUri.includes('.heic') || lowerUri.includes('.heif')) {
            mimeType = 'image/heic';
            fileExtension = 'heic';
          } else if (lowerUri.includes('.webp')) {
            mimeType = 'image/webp';
            fileExtension = 'webp';
          }
          
          const fileName = isCamera 
            ? `camera_${postId}_${timestamp}_${randomString}_${index + 1}.${fileExtension}`
            : `device_image_${postId}_${timestamp}_${randomString}_${index + 1}.${fileExtension}`;
          
          const imageObj = {
            fileName,
            base64Data: base64,
            mimeType,
            isCamera
          };
          
          // ✅ Log kích thước sau khi nén
          const fileSizeKB = Math.round(base64.length * 0.75 / 1024); // Estimate actual file size
          console.log(`📷 Converted image ${index + 1}:`, { 
            fileName, 
            sizeKB: fileSizeKB, 
            mimeType,
            isCamera 
          });
          
          return imageObj;
        } catch (error) {
          console.error(`Error processing image ${index + 1}:`, error);
          throw error;
        }
      });
    
    // Đợi tất cả ảnh được convert song song
    const convertedImages = await Promise.all(imagePromises);
    imageData.push(...convertedImages);
    
    console.log('Uploading optimized base64 images...');
    
    const response = await api.post(`/post/upload-images-base64/${postId}`, {
      images: imageData
    }, {
      timeout: 60000, // ✅ Timeout riêng cho upload ảnh (60s)
      maxContentLength: 100 * 1024 * 1024, // ✅ 100MB cho multiple images
    });
    
    console.log('Upload successful:', response.data);
    return response.data;
  } catch (error: any) {
    console.error('Upload error:', error);
    if (error.response) {
      console.error('Server error response:', error.response.data);
      throw new Error(error.response.data?.message || 'Upload failed');
    }
    throw new Error(error.message || 'Upload failed');
  }
};

export const uploadPostImages = async (postId: number, imageUris: string[]): Promise<{ success: boolean; message: string; data?: any }> => {
  let hasDeviceImages = false;
  
  // ✅ Kiểm tra xem có ảnh từ thiết bị không (bao gồm cả ph:// cho iOS)
  for (const imageUri of imageUris) {
    if (imageUri.startsWith('file://') || imageUri.startsWith('content://') || imageUri.startsWith('ph://')) {
      hasDeviceImages = true;
      break;
    }
  }
  
  // Kiểm tra xem có file nào để upload không
  if (!hasDeviceImages) {
    console.log('No device images to upload, only sample images selected');
    return {
      success: true,
      message: 'No device images to upload',
      data: []
    };
  }

  try {
    console.log('🚀 Uploading device images using fetch...');
    
    const formData = new FormData();
    
    for (let i = 0; i < imageUris.length; i++) {
      const imageUri = imageUris[i];
      
      // ✅ Xử lý tất cả loại URI từ thiết bị (bao gồm cả ph:// cho iOS)
      if (imageUri.startsWith('file://') || imageUri.startsWith('content://') || imageUri.startsWith('ph://')) {
        // ✅ Log thông tin ảnh và lấy metadata
        const imageInfo = logImageInfo(imageUri, i);
        
        // ✅ Tạo tên file dựa trên source và thời gian
        const timestamp = Date.now();
        const randomString = Math.random().toString(36).substring(7);
        
        // ✅ Xác định file type từ format
        let fileType = 'image/jpeg';
        if (imageInfo.format === 'png') {
          fileType = 'image/png';
        } else if (imageInfo.format === 'heic' || imageInfo.format === 'heif') {
          fileType = 'image/heic';
        } else if (imageInfo.format === 'webp') {
          fileType = 'image/webp';
        }
        
        const fileName = imageInfo.isCamera 
          ? `camera_${postId}_${timestamp}_${randomString}_${i + 1}.${imageInfo.format}`
          : `device_image_${postId}_${timestamp}_${randomString}_${i + 1}.${imageInfo.format}`;
        
        formData.append('images', {
          uri: imageUri,
          name: fileName,
          type: fileType,
        } as any);
        
        // ✅ Log thông tin chi tiết
        console.log(`📷 Added image ${i + 1}:`, { 
          uri: imageUri.substring(0, 80) + '...', 
          fileName, 
          type: fileType,
          isCamera: imageInfo.isCamera 
        });
      }
    }
    
    console.log('Sending request to server...');
    
    // ✅ Thêm timeout và cải thiện error handling
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 180000); // 3 minutes timeout
    
    try {
      const res = await fetch(`${API_BASE_URL}/post/upload-images/${postId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
          'Accept': 'application/json',
        },
        body: formData,
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      const responseText = await res.text();
      console.log('📥 Server response:', responseText);
      
      if (!res.ok) {
        console.error('❌ Upload failed with status:', res.status, res.statusText);
        console.error('❌ Response body:', responseText);
        
        // ✅ Cung cấp thông báo lỗi cụ thể hơn
        let errorMessage = 'Upload images failed';
        if (res.status === 413) {
          errorMessage = 'Ảnh quá lớn để upload (vượt quá giới hạn server)';
        } else if (res.status === 400) {
          errorMessage = responseText || 'Dữ liệu ảnh không hợp lệ';
        } else if (res.status === 500) {
          errorMessage = 'Lỗi server khi xử lý ảnh';
        } else if (res.status >= 400 && res.status < 500) {
          errorMessage = 'Yêu cầu không hợp lệ - kiểm tra định dạng ảnh';
        }
        
        throw new Error(errorMessage);
      }
      
      const result = JSON.parse(responseText);
      console.log('✅ Upload successful:', result);
      return result;
      
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      if (fetchError.name === 'AbortError') {
        throw new Error('Upload timeout - ảnh có thể quá lớn hoặc mạng chậm');
      }
      throw fetchError;
    }
    
  } catch (error: any) {
    console.error('💥 Upload error:', error);
    
    // ✅ Cung cấp thông báo lỗi cụ thể hơn cho từng trường hợp
    let errorMessage = 'Upload failed';
    if (error.message?.includes('timeout')) {
      errorMessage = 'Upload bị timeout - ảnh quá lớn hoặc mạng chậm';
    } else if (error.message?.includes('Network')) {
      errorMessage = 'Lỗi mạng khi upload ảnh';
    } else if (error.message?.includes('413') || error.message?.includes('quá lớn')) {
      errorMessage = 'Ảnh quá lớn để upload - hãy chọn ảnh có dung lượng nhỏ hơn';
    } else if (error.message?.includes('Failed to fetch')) {
      errorMessage = 'Không thể kết nối tới server - kiểm tra kết nối mạng';
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    throw new Error(errorMessage);
  }
};

// Legacy single image upload (backward compatibility)
export const uploadPostImage = async (postId: number, imageUri: string): Promise<{ success: boolean; message: string; imageUrl?: string }> => {
  return uploadPostImages(postId, [imageUri]);
};

export const addImagesToPost = async (uploadImagesDto: UploadImagesDto): Promise<{ success: boolean; message: string; data?: any }> => {
  const response = await api.post('/post/add-images', uploadImagesDto);
  return response.data;
};

// ✅ New function to upload sample images to server
export const uploadSampleImagesToPost = async (postId: number, sampleImagePaths: string[]): Promise<{ success: boolean; message: string; data?: any }> => {
  try {
    if (sampleImagePaths.length === 0) {
      return {
        success: true,
        message: 'No sample images to upload',
        data: []
      };
    }

    console.log('Converting sample images to base64 for upload:', sampleImagePaths);
    
    // ✅ Mapping sample images to their require modules
    const sampleImageModules: { [key: string]: any } = {
      'bongban.jpg': require('../assets/images/bongban.jpg'),
      'bongda.jpg': require('../assets/images/bongda.jpg'), 
      'bongchuyen.jpg': require('../assets/images/bongchuyen.jpg'),
      'bongro.jpg': require('../assets/images/bongro.jpg'),
      'caulong.jpg': require('../assets/images/caulong.jpg'),
      'bongro2.jpg': require('../assets/images/bongro2.jpg'),
      'tennis.jpg': require('../assets/images/tennis.jpg'),
      'pickleball.jpg': require('../assets/images/pickleball.jpg'),
    };
    
    // Convert sample images to base64
    const sampleImagesData = [];
    
    for (let i = 0; i < sampleImagePaths.length; i++) {
      const imagePath = sampleImagePaths[i];
      
      try {
        const fileName = imagePath.split('/').pop();
        
        if (!fileName || !sampleImageModules[fileName]) {
          throw new Error(`Unknown sample image: ${fileName}`);
        }
        
        // Load asset và get local URI
        const asset = Asset.fromModule(sampleImageModules[fileName]);
        await asset.downloadAsync();
        
        if (!asset.localUri) {
          throw new Error(`Failed to load asset: ${fileName}`);
        }
        
        // Đọc ảnh từ localUri và convert thành base64 using expo-image-manipulator
        const manipulatedSampleImage = await ImageManipulator.manipulateAsync(
          asset.localUri,
          [{ resize: { width: 1024 } }], // Resize to reduce file size
          { 
            compress: 0.8, // Compress to 80% quality
            format: ImageManipulator.SaveFormat.JPEG,
            base64: true // Get base64 directly
          }
        );
        
        const base64 = manipulatedSampleImage.base64;
        if (!base64) {
          throw new Error(`Failed to convert sample image to base64: ${fileName}`);
        }
        
        // Tạo tên file mã hóa để tránh trùng lặp
        const timestamp = Date.now();
        const randomString = Math.random().toString(36).substring(7);
        const encodedFileName = `sample_${postId}_${timestamp}_${randomString}_${fileName}`;
        
        sampleImagesData.push({
          fileName: encodedFileName,
          base64Data: base64,
          mimeType: 'image/jpeg'
        });
        
        console.log(`Sample image ${i + 1} converted successfully:`, { 
          originalPath: imagePath, 
          fileName: fileName,
          encodedFileName,
          sizeKB: Math.round(base64.length * 0.75 / 1024)
        });
      } catch (error: any) {
        console.error(`Error processing sample image ${i + 1}:`, error);
        throw new Error(`Failed to process sample image: ${imagePath} - ${error.message}`);
      }
    }
    
    if (sampleImagesData.length === 0) {
      throw new Error('No sample images were successfully processed');
    }
    
    console.log(`🚀 Uploading ${sampleImagesData.length} sample images to server...`);
    
    // ✅ Upload sample images qua base64 endpoint với fetch
    const res = await fetch(`${API_BASE_URL}/post/upload-sample-images-base64/${postId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        images: sampleImagesData
      }),
    });
    
    const responseText = await res.text();
    console.log('Sample images server response:', responseText);
    
    if (!res.ok) {
      console.error('Sample images upload failed with status:', res.status, res.statusText);
      throw new Error(responseText || 'Upload sample images failed');
    }
    
    const result = JSON.parse(responseText);
    console.log('Sample images upload successful:', result);
    return result;
  } catch (error: any) {
    console.error('Sample images upload error:', error);
    throw new Error(error.message || 'Upload sample images failed');
  }
};

export const removeImageFromPost = async (imageId: number): Promise<{ success: boolean; message: string }> => {
  const response = await api.delete(`/post/image/${imageId}`);
  return response.data;
};

export const getAllPosts = async (): Promise<{ success: boolean; data?: any[] }> => {
  const response = await api.get('/post/all');
  const data = response.data;
  
  // Process URLs for avatars and post images
  if (data.success && data.data && Array.isArray(data.data)) {
    // ✅ Filter only posts with Type "image", exclude "video" posts
    const imagePosts = data.data.filter((post: any) => {
      const postType = post.Type?.toLowerCase();
      console.log('🔍 [getAllPosts] Checking post type:', {
        id: post.Id,
        title: post.Title,
        type: post.Type,
        filtered: postType === 'image'
      });
      return postType === 'image' || postType === 'text'; 
    });
    
    console.log(`📋 [getAllPosts] Filtered ${imagePosts.length} image posts from ${data.data.length} total posts`);
    
    data.data = imagePosts.map((post: any) => ({
      ...post,
      // Fix avatar URL
      account: post.account ? {
        ...post.account,
        Avatar: post.account.Avatar ? `${API_BASE_URL}${post.account.Avatar}` : null
      } : null,
      // Process multiple images
      images: post.images && Array.isArray(post.images) ? 
        post.images.map((image: any) => ({
          ...image,
          Url: image.Url ? `${API_BASE_URL}${image.Url}` : null
        })) : [],
      // Keep legacy Image field for backward compatibility
      Image: post.images && post.images.length > 0 ? 
        `${API_BASE_URL}${post.images[0].Url}` : 
        (post.Image ? `${API_BASE_URL}${post.Image}` : null)
    }));
  }
  
  return data;
};
export const getAllPostForUserProfile = async (): Promise<{ success: boolean; data?: any[] }> => {
  const response = await api.get('/post/all');
  const data = response.data;
  
  // Process URLs for avatars and post images
  if (data.success && data.data && Array.isArray(data.data)) {
    // ✅ Include ALL posts (both "image" and "video" types)
    console.log(`📋 [getAllPostForUserProfile] Processing ${data.data.length} total posts (including videos)`);
    
    data.data = data.data.map((post: any) => ({
      ...post,
      // Fix avatar URL
      account: post.account ? {
        ...post.account,
        Avatar: post.account.Avatar ? `${API_BASE_URL}${post.account.Avatar}` : null
      } : null,
      // Process multiple images
      images: post.images && Array.isArray(post.images) ? 
        post.images.map((image: any) => ({
          ...image,
          Url: image.Url ? `${API_BASE_URL}${image.Url}` : null
        })) : [],
      // Keep legacy Image field for backward compatibility
      Image: post.images && post.images.length > 0 ? 
        `${API_BASE_URL}${post.images[0].Url}` : 
        (post.Image ? `${API_BASE_URL}${post.Image}` : null),
      // ✅ Process video URL for video posts
      videoUrl: (post.videoUrl ?? post.Video ?? post.Video_url ?? post.video_url ?? post.VideoUrl) ? 
        ((post.videoUrl ?? post.Video ?? post.Video_url ?? post.video_url ?? post.VideoUrl).startsWith('http') ? 
          (post.videoUrl ?? post.Video ?? post.Video_url ?? post.video_url ?? post.VideoUrl) : 
          `${API_BASE_URL}${(post.videoUrl ?? post.Video ?? post.Video_url ?? post.video_url ?? post.VideoUrl)}`) : 
        undefined,
    }));
  }
  
  return data;
};
// ✅ Filter Posts API
export interface FilterPostsDto {
  sports?: string[];
  topics?: string[];
  locations?: string[];
  limit?: number;
  offset?: number;
}

export const filterPosts = async (filterCriteria: FilterPostsDto): Promise<{ success: boolean; data?: any[]; total?: number; hasMore?: boolean }> => {
  const response = await api.post('/post/filter', filterCriteria);
  const data = response.data;
  
  // Process URLs for avatars and post images (same as getAllPosts)
  if (data.success && data.data && Array.isArray(data.data)) {
    // ✅ Filter only posts with Type "image" or "text", exclude "video" posts
    const imagePosts = data.data.filter((post: any) => {
      const postType = post.Type?.toLowerCase();
      console.log('🔍 [filterPosts] Checking post type:', {
        id: post.Id,
        title: post.Title,
        type: post.Type,
        filtered: postType === 'image' || postType === 'text'
      });
      return postType === 'image' || postType === 'text';
    });
    
  console.log(`📋 [filterPosts] Filtered ${imagePosts.length} image/text posts from ${data.data.length} filtered posts`);
    
    data.data = imagePosts.map((post: any) => ({
      ...post,
      // Fix avatar URL
      account: post.account ? {
        ...post.account,
        Avatar: post.account.Avatar ? `${API_BASE_URL}${post.account.Avatar}` : null
      } : null,
      // Process multiple images
      images: post.images && Array.isArray(post.images) ? 
        post.images.map((image: any) => ({
          ...image,
          Url: image.Url ? `${API_BASE_URL}${image.Url}` : null
        })) : [],
      // Keep legacy Image field for backward compatibility
      Image: post.images && post.images.length > 0 ? 
        `${API_BASE_URL}${post.images[0].Url}` : 
        (post.Image ? `${API_BASE_URL}${post.Image}` : null)
    }));
    
    // Update total count to reflect filtered image posts
    data.total = imagePosts.length;
  }
  
  return data;
};

export const getPostById = async (id: number): Promise<{ success: boolean; data?: any }> => {
  const response = await api.get(`/post/${id}`);
  const data = response.data;
  
  // Process URLs for avatars and post images
  if (data.success && data.data) {
    data.data = {
      ...data.data,
      // Fix avatar URL
      account: data.data.account ? {
        ...data.data.account,
        Avatar: data.data.account.Avatar ? `${API_BASE_URL}${data.data.account.Avatar}` : null
      } : null,
      // ✅ Process video URL
      videoUrl: (data.data.videoUrl ?? data.data.Video ?? data.data.Video_url ?? data.data.video_url ?? data.data.VideoUrl) ? 
        ((data.data.videoUrl ?? data.data.Video ?? data.data.Video_url ?? data.data.video_url ?? data.data.VideoUrl).startsWith('http') ? (data.data.videoUrl ?? data.data.Video ?? data.data.Video_url ?? data.data.video_url ?? data.data.VideoUrl) : `${API_BASE_URL}${(data.data.videoUrl ?? data.data.Video ?? data.data.Video_url ?? data.data.video_url ?? data.data.VideoUrl)}`) : undefined,
      Video_url: (data.data.Video_url ?? data.data.Video ?? data.data.video_url ?? data.data.videoUrl ?? data.data.VideoUrl) ? 
        ((data.data.Video_url ?? data.data.Video ?? data.data.video_url ?? data.data.videoUrl ?? data.data.VideoUrl).startsWith('http') ? (data.data.Video_url ?? data.data.Video ?? data.data.video_url ?? data.data.videoUrl ?? data.data.VideoUrl) : `${API_BASE_URL}${(data.data.Video_url ?? data.data.Video ?? data.data.video_url ?? data.data.videoUrl ?? data.data.VideoUrl)}`) : undefined,
      video_url: (data.data.video_url ?? data.data.Video ?? data.data.Video_url ?? data.data.videoUrl ?? data.data.VideoUrl) ? 
        ((data.data.video_url ?? data.data.Video ?? data.data.Video_url ?? data.data.videoUrl ?? data.data.VideoUrl).startsWith('http') ? (data.data.video_url ?? data.data.Video ?? data.data.Video_url ?? data.data.videoUrl ?? data.data.VideoUrl) : `${API_BASE_URL}${(data.data.video_url ?? data.data.Video ?? data.data.Video_url ?? data.data.videoUrl ?? data.data.VideoUrl)}`) : undefined,
      VideoUrl: (data.data.VideoUrl ?? data.data.Video ?? data.data.video_url ?? data.data.videoUrl ?? data.data.Video_url) ? 
        ((data.data.VideoUrl ?? data.data.Video ?? data.data.video_url ?? data.data.videoUrl ?? data.data.Video_url).startsWith('http') ? (data.data.VideoUrl ?? data.data.Video ?? data.data.video_url ?? data.data.videoUrl ?? data.data.Video_url) : `${API_BASE_URL}${(data.data.VideoUrl ?? data.data.Video ?? data.data.video_url ?? data.data.videoUrl ?? data.data.Video_url)}`) : undefined,
      // Process multiple images
      images: data.data.images && Array.isArray(data.data.images) ? 
        data.data.images.map((image: any) => ({
          ...image,
          Url: image.Url ? `${API_BASE_URL}${image.Url}` : null
        })) : [],
      // Process comments with avatars
      comments: data.data.comments && Array.isArray(data.data.comments) ?
        data.data.comments.map((comment: any) => ({
          ...comment,
          account: comment.account ? {
            ...comment.account,
            Avatar: comment.account.Avatar ? `${API_BASE_URL}${comment.account.Avatar}` : null
          } : null
        })) : []
    };
  }
  
  return data;
};

export const getPostsByUserId = async (userId: number): Promise<{ success: boolean; data?: any[] }> => {
  const response = await api.get(`/post/user/${userId}`);
  const data = response.data;
  
  // Process URLs for avatars and post images
  if (data.success && data.data && Array.isArray(data.data)) {
    // ✅ Filter only posts with Type "image", exclude "video" posts
    const imagePosts = data.data.filter((post: any) => {
      const postType = post.Type?.toLowerCase();
      console.log('🔍 [getPostsByUserId] Checking post type:', {
        id: post.Id,
        title: post.Title,
        type: post.Type,
        filtered: postType === 'image'
      });
      return postType === 'image' || postType === 'text';
    });
    
    console.log(`📋 [getPostsByUserId] Filtered ${imagePosts.length} image posts from ${data.data.length} user posts`);
    
    data.data = imagePosts.map((post: any) => ({
      ...post,
      // Fix avatar URL
      account: post.account ? {
        ...post.account,
        Avatar: post.account.Avatar ? `${API_BASE_URL}${post.account.Avatar}` : null
      } : null,
      // Process multiple images
      images: post.images && Array.isArray(post.images) ? 
        post.images.map((image: any) => ({
          ...image,
          Url: image.Url ? `${API_BASE_URL}${image.Url}` : null
        })) : []
    }));
  }
  
  return data;
};

export const updatePost = async (id: number, postData: Partial<CreatePostDto>): Promise<{ success: boolean; message: string; data?: any }> => {
  const response = await api.put(`/post/${id}`, postData);
  return response.data;
};

export const deletePost = async (id: number): Promise<{ success: boolean; message: string }> => {
  const response = await api.delete(`/post/${id}`);
  return response.data;
};

export const likePost = async (postId: number, userId: number): Promise<{ success: boolean; message: string; data?: any }> => {
  const response = await api.post(`/post/${postId}/like/${userId}`);
  return response.data;
};

export const unlikePost = async (postId: number, userId: number): Promise<{ success: boolean; message: string; data?: any }> => {
  const response = await api.delete(`/post/${postId}/like/${userId}`);
  return response.data;
};

export const getPostLikes = async (postId: number): Promise<{ success: boolean; data?: any[] }> => {
  const response = await api.get(`/post/${postId}/likes`);
  return response.data;
};

export const checkUserLikedPost = async (postId: number, userId: number): Promise<{ success: boolean; data?: { hasLiked: boolean } }> => {
  const response = await api.get(`/post/${postId}/like-status/${userId}`);
  return response.data;
};

// Comment APIs
export interface CreateCommentDto {
  postId: number;
  userId: number;
  content: string;
  parentId?: number;
}

export interface UpdateCommentDto {
  content?: string;
}

export interface CommentResponse {
  Id: number;
  Post_id: number;
  Id_account: number;
  Content: string;
  CreateAt: string;
  Parent_id?: number;
  Like_count: number;
  account: {
    Id: number;
    Fullname: string;
    User_name: string;
    Avatar?: string;
  };
  post?: {
    Id: number;
    Title: string;
  };
  replies?: CommentResponse[];
  likes?: {
    Id: number;
    User_id: number;
    Comment_id: number;
    account: {
      Id: number;
      Fullname: string;
      User_name: string;
      Avatar?: string;
    };
  }[];
}

export const createComment = async (commentData: CreateCommentDto): Promise<{ success: boolean; message: string; data?: CommentResponse }> => {
  console.log('API: Creating comment with data:', commentData);
  console.log('API: Request URL:', `${API_BASE_URL}/comment/create`);
  try {
    const response = await api.post('/comment/create', commentData);
    console.log('API: Create comment response:', response.data);
    
    // Backend bây giờ trả về { success, message, data } format
    return response.data;
  } catch (error: any) {
    console.error('API: Create comment error:', error);
    console.error('API: Error details:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      url: error?.config?.url,
      method: error?.config?.method
    });
    throw error;
  }
};

export const replyToComment = async (commentData: CreateCommentDto): Promise<{ success: boolean; message: string; data?: CommentResponse }> => {
  if (!commentData.parentId) {
    throw new Error('Parent ID is required for replies');
  }
  console.log('API: Creating reply with data:', commentData);
  console.log('API: Request URL:', `${API_BASE_URL}/comment/create`);
  try {
    // Sử dụng cùng endpoint create với parentId
    const response = await api.post('/comment/create', commentData);
    console.log('API: Reply comment response:', response.data);
    
    // Backend bây giờ trả về { success, message, data } format
    return response.data;
  } catch (error: any) {
    console.error('API: Reply comment error:', error);
    console.error('API: Error details:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      url: error?.config?.url,
      method: error?.config?.method
    });
    throw error;
  }
};

export const getCommentsByPostId = async (postId: number): Promise<{ success: boolean; data?: CommentResponse[] }> => {
  console.log('API: Getting comments for post ID:', postId);
  console.log('API: Request URL:', `${API_BASE_URL}/comment/post/${postId}`);
  try {
    const response = await api.get(`/comment/post/${postId}`);
    console.log('API: Get comments response:', response.data);
    
    const data = response.data;
    
    // Process avatar URLs in comments
    if (data.success && data.data && Array.isArray(data.data)) {
      data.data = data.data.map((comment: any) => ({
        ...comment,
        account: comment.account ? {
          ...comment.account,
          Avatar: comment.account.Avatar ? `${API_BASE_URL}${comment.account.Avatar}` : null
        } : null,
        // Process replies with avatar URLs
        replies: comment.replies && Array.isArray(comment.replies) ?
          comment.replies.map((reply: any) => ({
            ...reply,
            account: reply.account ? {
              ...reply.account,
              Avatar: reply.account.Avatar ? `${API_BASE_URL}${reply.account.Avatar}` : null
            } : null
          })) : []
      }));
    }
    
    return data;
  } catch (error: any) {
    console.error('API: Get comments error:', error);
    console.error('API: Error details:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      url: error?.config?.url,
      method: error?.config?.method
    });
    throw error;
  }
};

export const getCommentById = async (id: number): Promise<{ success: boolean; data?: CommentResponse }> => {
  console.log('API: Getting comment by ID:', id);
  console.log('API: Request URL:', `${API_BASE_URL}/comment/${id}`);
  try {
    const response = await api.get(`/comment/${id}`);
    console.log('API: Get comment response:', response.data);
    
    const data = response.data;
    
    // Process avatar URLs
    if (data.success && data.data) {
      data.data = {
        ...data.data,
        account: data.data.account ? {
          ...data.data.account,
          Avatar: data.data.account.Avatar ? `${API_BASE_URL}${data.data.account.Avatar}` : null
        } : null
      };
    }
    
    return data;
  } catch (error: any) {
    console.error('API: Get comment error:', error);
    console.error('API: Error details:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      url: error?.config?.url,
      method: error?.config?.method
    });
    throw error;
  }
};

export const updateComment = async (id: number, commentData: UpdateCommentDto): Promise<{ success: boolean; message: string; data?: CommentResponse }> => {
  console.log('API: Updating comment with ID:', id, 'Data:', commentData);
  console.log('API: Request URL:', `${API_BASE_URL}/comment/${id}`);
  try {
    const response = await api.put(`/comment/${id}`, commentData);
    console.log('API: Update comment response:', response.data);
    
    return response.data;
  } catch (error: any) {
    console.error('API: Update comment error:', error);
    console.error('API: Error details:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      url: error?.config?.url,
      method: error?.config?.method
    });
    throw error;
  }
};

export const deleteComment = async (id: number): Promise<{ success: boolean; message: string }> => {
  console.log('API: Deleting comment with ID:', id);
  console.log('API: Request URL:', `${API_BASE_URL}/comment/${id}`);
  try {
    const response = await api.delete(`/comment/${id}`);
    console.log('API: Delete comment response:', response.data);
    
    return response.data;
  } catch (error: any) {
    console.error('API: Delete comment error:', error);
    console.error('API: Error details:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      url: error?.config?.url,
      method: error?.config?.method
    });
    throw error;
  }
};

export const likeComment = async (commentId: number, userId: number): Promise<{ success: boolean; message: string; data?: CommentResponse }> => {
  console.log('API: Liking comment with ID:', commentId, 'User ID:', userId);
  console.log('API: Request URL:', `${API_BASE_URL}/comment/${commentId}/like/${userId}`);
  try {
    const response = await api.post(`/comment/${commentId}/like/${userId}`);
    console.log('API: Like comment response:', response.data);
    
    return response.data;
  } catch (error: any) {
    console.error('API: Like comment error:', error);
    console.error('API: Error details:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      url: error?.config?.url,
      method: error?.config?.method
    });
    throw error;
  }
};

export const unlikeComment = async (commentId: number, userId: number): Promise<{ success: boolean; message: string; data?: CommentResponse }> => {
  console.log('API: Unliking comment with ID:', commentId, 'User ID:', userId);
  console.log('API: Request URL:', `${API_BASE_URL}/comment/${commentId}/like/${userId}`);
  try {
    const response = await api.delete(`/comment/${commentId}/like/${userId}`);
    console.log('API: Unlike comment response:', response.data);
    
    return response.data;
  } catch (error: any) {
    console.error('API: Unlike comment error:', error);
    console.error('API: Error details:', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      url: error?.config?.url,
      method: error?.config?.method
    });
    throw error;
  }
};

export const getCommentLikes = async (commentId: number): Promise<{ success: boolean; data?: any[] }> => {
  const response = await api.get(`/comment/${commentId}/likes`);
  return response.data;
};

export const checkUserLikedComment = async (commentId: number, userId: number): Promise<{ success: boolean; data?: { hasLiked: boolean } }> => {
  const response = await api.get(`/comment/${commentId}/like-status/${userId}`);
  return response.data;
};

export const getRepliesByCommentId = async (commentId: number): Promise<{ success: boolean; data?: CommentResponse[] }> => {
  console.log('API: Getting replies for comment ID:', commentId);
  try {
    const response = await api.get(`/comment/${commentId}/replies`);
    console.log('API: Get replies response:', response.data);
    
    const data = response.data;
    
    // Process avatar URLs in replies
    if (data.success && data.data && Array.isArray(data.data)) {
      data.data = data.data.map((reply: any) => ({
        ...reply,
        account: reply.account ? {
          ...reply.account,
          Avatar: reply.account.Avatar ? `${API_BASE_URL}${reply.account.Avatar}` : null
        } : null
      }));
    }
    
    return data;
  } catch (error: any) {
    console.error('API: Get replies error:', error);
    throw error;
  }
};

// ✅ Social connections functions for share modal
export const getFollowers = async (userId?: string): Promise<any[]> => {
  try {
    console.log('📡 API: Getting followers for user:', userId);
    
    const currentUser = await cacheService.getCurrentUser();
    if (!currentUser || !currentUser.id) {
      throw new Error('No current user found or user ID missing');
    }

    const targetUserId = userId || currentUser.id.toString();
    console.log('📡 API: Using targetUserId:', targetUserId);
    
    const response = await api.get(`/profile/followers/${targetUserId}`);
    
    const data = response.data;
    console.log('✅ API: Followers retrieved:', data);
    
    // Transform avatars to full URLs
    if (data && Array.isArray(data)) {
      return data.map((user: any) => ({
        ...user,
        Avatar: user.Avatar ? `${API_BASE_URL}${user.Avatar}` : null
      }));
    }
    
    return data || [];
  } catch (error: any) {
    console.error('❌ API: Get followers error:', error);
    throw error;
  }
};

export const getFollowing = async (userId?: string | number): Promise<any[]> => {
  try {
    console.log('📡 API: Getting following for user:', userId);
    
    let targetUserId: string;
    
    // Handle different input types (string, number, or undefined)
    if (userId !== undefined) {
      targetUserId = String(userId);
    } else {
      // Get current user if no userId provided
      const currentUser = await cacheService.getCurrentUser();
      if (!currentUser || !currentUser.id) {
        throw new Error('No current user found or user ID missing');
      }
      targetUserId = currentUser.id.toString();
    }
    
    console.log('📡 API: Using targetUserId:', targetUserId);
    
    // Use profile endpoint for general following, chat endpoint for chat-specific following
    const isNumberUserId = typeof userId === 'number';
    const endpoint = isNumberUserId ? '/chat/following' : `/profile/following/${targetUserId}`;
    const requestConfig = isNumberUserId ? { params: { userId: Number(targetUserId) } } : {};
    
    const response = await api.get(endpoint, requestConfig);
    
    const data = response.data;
    console.log('✅ API: Following retrieved:', data);
    
    // Transform avatars to full URLs
    if (data && Array.isArray(data)) {
      return data.map((user: any) => ({
        ...user,
        Avatar: user.Avatar ? `${API_BASE_URL}${user.Avatar}` : null
      }));
    }
    
    return data || [];
  } catch (error: any) {
    console.error('❌ API: Get following error:', error);
    throw error;
  }
};

export const sharePostToUsers = async (postId: string, userIds: number[], message?: string): Promise<any> => {
  try {
    console.log('📡 API: Sharing post to users:', { postId, userIds, message });
    
    const response = await api.post('/post/share', {
      postId,
      userIds,
      message
    });
    
    const data = response.data;
    console.log('✅ API: Post shared successfully:', data);
    
    return data;
  } catch (error: any) {
    console.error('❌ API: Share post error:', error);
    throw error;
  }
};

// ✅ Follow/Unfollow APIs
export const followUser = async (followerId: number, followingId: number): Promise<any> => {
  try {
    console.log('📡 API: Following user:', { followerId, followingId });
    
    const response = await api.post('/profile/follow', {
      followerId,
      followingId
    });
    
    const data = response.data;
    console.log('✅ API: User followed successfully:', data);
    
    return data;
  } catch (error: any) {
    console.error('❌ API: Follow user error:', error);
    throw error;
  }
};

export const unfollowUser = async (followerId: number, followingId: number): Promise<any> => {
  try {
    console.log('📡 API: Unfollowing user:', { followerId, followingId });
    
    const response = await api.post('/profile/unfollow', {
      followerId,
      followingId
    });
    
    const data = response.data;
    console.log('✅ API: User unfollowed successfully:', data);
    
    return data;
  } catch (error: any) {
    console.error('❌ API: Unfollow user error:', error);
    throw error;
  }
};

export const checkFollowStatus = async (followerId: number, followingId: number): Promise<any> => {
  try {
    console.log('📡 API: Checking follow status:', { followerId, followingId });
    
    const response = await api.get(`/profile/check-follow/${followerId}/${followingId}`);
    
    const data = response.data;
    console.log('✅ API: Follow status checked:', data);
    
    return data;
  } catch (error: any) {
    console.error('❌ API: Check follow status error:', error);
    throw error;
  }
};

export interface ChatMessage {
  id: number;
  content: string;
  senderId: number;
  receiverId: number;
  createdAt: string;
  status?: boolean;
  sender?: { Id: number; Fullname: string; Avatar?: string };
  receiver?: { Id: number; Fullname: string; Avatar?: string };
  // ✅ Add shared post support
  sharedPostId?: number;
  sharedPost?: {
    id: number;
    title: string;
    image?: string;
    images?: Array<{ Id: number; Url: string; Order: number }>;
    author: string;
    avatar?: string;
    timeAgo: string;
    videoUrl?: string; // ✅ Add videoUrl
    postType?: 'post' | 'video'; // ✅ Add postType
  };
}

export interface FollowingItem {
  Id: number;
  Fullname: string;
  Avatar?: string;
}

export interface UserInfo {
  Id: number;
  Fullname: string;
  Avatar?: string;
}

export interface UserFollow{
  numberfollower : number ;
  numberfollowing : number;
}
// Normalize server message shapes to ChatMessage
export function normalizeRawMessage(raw: any): ChatMessage {
  const id = Number(raw.Id ?? raw.id ?? raw.Id_message ?? 0);
  const senderId = Number(raw.Sender_id ?? raw.senderId ?? raw.sender?.Id ?? raw.sender?.id ?? 0);
  const receiverId = Number(raw.Receiver_id ?? raw.receiverId ?? raw.receiver?.Id ?? raw.receiver?.id ?? 0);
  const content = raw.Content ?? raw.content ?? raw.Message ?? '';
  const createdAt = raw.CreateAt ?? raw.createdAt ?? raw.Create_at ?? raw.CreateAt ?? '';
  const sender = raw.sender ? { Id: Number(raw.sender.Id ?? raw.sender.id ?? raw.senderId ?? 0), Fullname: raw.sender.Fullname ?? raw.sender.fullname ?? raw.sender.FullName ?? '', Avatar: raw.sender.Avatar ? API_BASE_URL + raw.sender.Avatar : (raw.sender.avatar ? API_BASE_URL + raw.sender.avatar : '') } : undefined;
  const receiver = raw.receiver ? { Id: Number(raw.receiver.Id ?? raw.receiver.id ?? raw.receiverId ?? 0), Fullname: raw.receiver.Fullname ?? raw.receiver.fullname ?? raw.receiver.FullName ?? '', Avatar: raw.receiver.Avatar ? API_BASE_URL + raw.receiver.Avatar : (raw.receiver.avatar ? API_BASE_URL + raw.receiver.avatar : '') } : undefined;
  return {
    id,
    content,
    senderId,
    receiverId,
    createdAt: String(createdAt),
    status: raw.Status ?? raw.status ?? undefined,
    sender,
    receiver,
    // ✅ Handle shared post data
    sharedPostId: raw.shared_post_id ?? raw.sharedPostId ?? raw.SharedPostId ?? undefined,
    sharedPost: raw.shared_post ?? raw.sharedPost ?? raw.SharedPost ? (() => {
      const sharedPostRaw = raw.shared_post ?? raw.sharedPost ?? raw.SharedPost;
      
      console.log('🔍 Raw shared post data:', sharedPostRaw);
      console.log('🔍 Type of shared post data:', typeof sharedPostRaw);
      
      // ✅ Helper: ensure a URL uses the current API_BASE_URL
      // If the stored value is a full URL (possibly with old host), replace its origin
      // with the current `API_BASE_URL`. If it's a relative path, prefix it with
      // `API_BASE_URL`. Returns full URL string.
      const resolveToApiBase = (url?: string | null): string | undefined => {
        if (!url) return undefined;
        try {
          const normalizedBase = API_BASE_URL.replace(/\/$/, '');
          // full absolute URL -> replace origin with current API_BASE_URL
          if (url.startsWith('http://') || url.startsWith('https://')) {
            const parsed = new URL(url);
            const path = parsed.pathname + parsed.search + parsed.hash;
            return normalizedBase + path;
          }
          // already a path starting with / -> just prefix
          if (url.startsWith('/')) return normalizedBase + url;
          // no leading slash -> add one
          return normalizedBase + '/' + url;
    } catch (e) {
          // fallback: if something unexpected, try a simple replace of host
          try {
            const match = url.match(/https?:\/\/[^\/]+(.*)$/);
            const path = match ? match[1] : url;
      return API_BASE_URL.replace(/\/$/, '') + path;
          } catch (e2) {
      return undefined;
          }
        }
      };
      
      // ✅ Parse shared post data if it's a string
      let parsedSharedPost = sharedPostRaw;
      if (typeof sharedPostRaw === 'string') {
        try {
          parsedSharedPost = JSON.parse(sharedPostRaw);
          console.log('✅ Parsed JSON shared post:', parsedSharedPost);
        } catch (e) {
          console.warn('❌ Failed to parse shared post JSON:', e);
          parsedSharedPost = sharedPostRaw;
        }
      }
      
      // Determine normalized post type (video vs post)
      const normalizedPostType = parsedSharedPost.postType ?? ((parsedSharedPost.videoUrl || parsedSharedPost.Video || parsedSharedPost.Video_url || parsedSharedPost.video_url || parsedSharedPost.VideoUrl) ? 'video' : 'post');

      // If this is a shared video, force the image to the fixed pause thumbnail path
      const FIXED_VIDEO_PAUSE_PATH = '/uploads/const/pause.jpg';
      let imageCandidate = parsedSharedPost.image ?? parsedSharedPost.Image ?? null;
      if (normalizedPostType === 'video') {
        imageCandidate = FIXED_VIDEO_PAUSE_PATH;
      }

      const result = {
        id: parsedSharedPost.id ?? parsedSharedPost.Id ?? 0,
        title: parsedSharedPost.title ?? parsedSharedPost.Title ?? '',
        // ensure image fields are re-based to current API_BASE_URL
        image: resolveToApiBase(imageCandidate),
        images: Array.isArray(parsedSharedPost.images ?? parsedSharedPost.Images) ? (parsedSharedPost.images ?? parsedSharedPost.Images).map((img: any) => ({
          ...img,
          Url: typeof img.Url === 'string' ? resolveToApiBase(img.Url) : img.Url
        })) : [],
        author: parsedSharedPost.author ?? parsedSharedPost.Title ?? parsedSharedPost.account?.Fullname ?? parsedSharedPost.account?.User_name ?? 'Unknown',
        avatar: resolveToApiBase(parsedSharedPost.avatar ?? parsedSharedPost.Avatar ?? parsedSharedPost.account?.Avatar ?? null),
        timeAgo: parsedSharedPost.timeAgo ?? parsedSharedPost.TimeAgo ?? 'Vừa xong',
        // Support several possible server field names used by video APIs.
        videoUrl: (() => {
          const raw = parsedSharedPost.videoUrl ?? parsedSharedPost.Video ?? parsedSharedPost.Video_url ?? parsedSharedPost.video_url ?? parsedSharedPost.VideoUrl ?? '';
          const conv = resolveToApiBase(raw as string);
          return conv && conv.length > 0 ? conv : undefined;
        })(),
        postType: normalizedPostType
      };
      
      console.log('🚀 Final normalized shared post:', result);
      return result;
    })() : undefined,
    ...(raw.tempId ?? raw.TempId ?? raw.temp_id ? { tempId: raw.tempId ?? raw.TempId ?? raw.temp_id } : {}),
  };
}

export const getChatHistory = async (userId: number): Promise<ChatMessage[]> => {
  const response = await api.get(`/chat/history`, { params: { userId } });
  const raw = response.data as any[];
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeRawMessage);
};

export const updateMessageStatus = async (userId: number, otherId: number): Promise<boolean> => {
  try {
    const response = await api.post(`/chat/updateStatus`, { userId, otherId });
    // Server trả true/false hoặc { success: true }
    const data = response.data;
    if (data === true) return true;
    if (data && typeof data === 'object' && ('success' in data)) return !!(data as any).success;
    return false;
  } catch (error) {
    console.error('Failed to call updateMessageStatus:', error);
    return false;
  }
};

export const getUserInfo = async (userId: number): Promise<UserInfo | null> => {
  try {
    const response = await api.get(`/chat/user-info`, { params: { userId } });
    response.data.Avatar = API_BASE_URL + response.data.Avatar;
    return response.data as UserInfo;
  } catch (error) {
    console.error('Failed to get user info:', error);
    return null;
  }
};

export const getConversation = async (userId: number, otherId: number): Promise<ChatMessage[]> => {
  try {
    const response = await api.get(`/chat/conversation`, { 
      params: { userId, otherId } 
    });
  const raw = response.data as any[];
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeRawMessage);
  } catch (error) {
    console.error('Failed to get conversation:', error);
    return [];
  }
};

export const sendMessage = async (senderId: number, receiverId: number, content: string): Promise<ChatMessage | null> => {
  try {
    const response = await api.post('/chat/send-message', {
      senderId,
      receiverId,
      content
    });
  const raw = response.data;
  if (!raw) return null;
  return normalizeRawMessage(raw);
  } catch (error) {
    console.error('Failed to send message:', error);
    return null;
  }
};
export const getfriends = async (userId : number): Promise<UserInfo[] | null> => {
  try {
    // Fallback to current user if invalid userId provided
    if (!Number.isInteger(userId) || userId <= 0) {
      try {
        // Optional: try to derive from cache
        const currentUser = await cacheService.getCurrentUser?.();
        if (currentUser?.id) {
          userId = Number(currentUser.id);
        } else {
          return [];
        }
      } catch {
        return [];
      }
    }

    const response = await api.get('/chat/friends', { params: { userId } });
    const data = response.data;
    
    console.log('🔍 [getfriends] Raw API response:', data);

    // Expecting array of users { Id, Fullname, Avatar }
    const list = Array.isArray(data)
      ? data
      : (data && Array.isArray(data.data) ? data.data : []);
    
    console.log('🔍 [getfriends] Processed list:', list);

    const friends: UserInfo[] = list.map((user: any) => ({
      Id: Number(user.Id ?? user.id ?? 0),
      Fullname: user.Fullname ?? user.fullname ?? user.User_name ?? user.username ?? user.UserName ?? '',
      Avatar: user.Avatar
        ? (String(user.Avatar).startsWith('http')
            ? String(user.Avatar)
            : API_BASE_URL + String(user.Avatar))
        : undefined,
    }));
    
    console.log('✅ [getfriends] Final mapped friends:', friends);

    return friends;
  } catch (error) {
    console.error('Failed to get friends:', error);
    return null;
  }
};
// ✅ New function to share post via chat
export const sharePostViaChat = async (
  senderId: number, 
  receiverId: number, 
  postId: number, 
  message?: string,
  postType?: 'post' | 'video' // ✅ Thêm param để phân biệt type
): Promise<ChatMessage | null> => {
  try {
    console.log('📤 Sharing post via chat:', { senderId, receiverId, postId, message, postType });
    
    const response = await api.post('/chat/share-post', {
      senderId,
      receiverId,
      postId,
      postType: postType || 'post', // ✅ Gửi type lên server
      message: message || (postType === 'video' ? `đã chia sẻ một video` : `đã chia sẻ một bài viết`)
    });
    
    const raw = response.data;
    if (!raw) return null;
    return normalizeRawMessage(raw);
  } catch (error) {
    console.error('Failed to share post via chat:', error);
    return null;
  }
};

export const getnumberfollow = async (userId: number): Promise<UserFollow> => {
  try {
    console.log('📡 [getnumberfollow] Getting follow stats for userId:', userId);
    const response = await api.get(`/profile/getnumberfollow`, { params: { userId } });
    
    console.log('📊 [getnumberfollow] Raw response:', response.data);
    
    const result = response.data as UserFollow || { numberfollower: 0, numberfollowing: 0 } as UserFollow;
    console.log('📊 [getnumberfollow] Processed result:', result);
    
    return result;

  } catch (error) {
    console.error('❌ [getnumberfollow] Failed to get following count:', error);
    return { numberfollower: 0, numberfollowing: 0 } as UserFollow;
  }
};

// ✅ New Chat APIs for improved conversation management
export interface ConversationSummary {
  partnerId: number;
  partner: {
    Id: number;
    Fullname: string;
    Avatar?: string;
  };
  lastMessage: {
    content: string;
    createdAt: string;
    senderId: number;
  };
  hasUnread: boolean;
  lastActivity: string;
}

export interface UnreadConversationsResponse {
  success: boolean;
  data?: {
    hasUnread: boolean;
    conversationCount: number;
  };
}

// Get count of unread conversations (not total unread messages)
export const getUnreadConversationsCount = async (userId: number): Promise<UnreadConversationsResponse> => {
  try {
    console.log('📡 [getUnreadConversationsCount] Getting unread conversations for userId:', userId);
    const response = await api.get('/chat/unread-conversations-count', { params: { userId } });
    
    console.log('📊 [getUnreadConversationsCount] Response:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ [getUnreadConversationsCount] Failed:', error);
    return { success: false, data: { hasUnread: false, conversationCount: 0 } };
  }
};

// Mark a specific conversation as read
export const markConversationAsRead = async (userId: number, partnerId: number): Promise<{ success: boolean; message?: string }> => {
  try {
    console.log('📡 [markConversationAsRead] Marking conversation as read:', { userId, partnerId });
    const response = await api.post('/chat/mark-conversation-read', { userId, partnerId });
    
    console.log('✅ [markConversationAsRead] Success:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ [markConversationAsRead] Failed:', error);
    return { success: false, message: 'Failed to mark conversation as read' };
  }
};

// Get conversations summary with unread status
export const getConversationsSummary = async (userId: number): Promise<{ success: boolean; data?: ConversationSummary[] }> => {
  try {
    console.log('📡 [getConversationsSummary] Getting conversations summary for userId:', userId);
    const response = await api.get('/chat/get-conversations-summary', { params: { userId } });
    
    console.log('🔍 [getConversationsSummary] Raw response:', response.data);
    const data = response.data;
    
    // Process avatar URLs
    if (data.success && data.data && Array.isArray(data.data)) {
      data.data = data.data.map((conv: any) => ({
        ...conv,
        partner: conv.partner ? {
          ...conv.partner,
          Avatar: conv.partner.Avatar && !conv.partner.Avatar.startsWith('http') 
            ? `${API_BASE_URL}${conv.partner.Avatar}` 
            : conv.partner.Avatar
        } : conv.partner
      }));
    }
    
    console.log('📊 [getConversationsSummary] Processed response:', data);
    return data;
  } catch (error) {
    console.error('❌ [getConversationsSummary] Failed:', error);
    return { success: false, data: [] };
  }
};

// ✅ Notification APIs
export interface NotificationItem {
  Id: number;
  User_id: number;
  Actor_id?: number;
  Title: string;
  Is_read: boolean;
  CreateAt: string;
  actor?: {
    Id: number;
    Fullname: string;
    User_name: string;
    Avatar?: string;
  };
}

export const getUserNotifications = async (userId: number): Promise<{ success: boolean; data?: NotificationItem[] }> => {
  try {
    const response = await api.get(`/notification/user/${userId}`);
    const data = response.data;
    
    // Process avatar URLs if present
    if (data.success && data.data && Array.isArray(data.data)) {
      data.data = data.data.map((notification: NotificationItem) => {
        if (notification.actor?.Avatar && !notification.actor.Avatar.startsWith('http')) {
          notification.actor.Avatar = API_BASE_URL + notification.actor.Avatar;
        }
        return notification;
      });
    }
    
    return data;
  } catch (error) {
    console.error('Failed to get notifications:', error);
    return { success: false, data: [] };
  }
};

// ✅ Get user profile with full statistics - Alternative approach
export const getUserProfileSimple = async (userId: number): Promise<{ success: boolean; data?: any }> => {
  try {
    console.log('📡 [getUserProfileSimple] Getting user profile for userId:', userId);
    
    // Get follow statistics
    const followStats = await getnumberfollow(userId);
    console.log('📊 [getUserProfileSimple] Follow stats:', followStats);
    
    // Get user's posts count
    const postsResponse = await getAllPostForUserProfile();
    let postsCount = 0;
    let userBasicInfo = null;
    
    if (postsResponse.success && postsResponse.data) {
      const userPosts = postsResponse.data.filter((post: any) => post.User_id === userId);
      postsCount = userPosts.length;
      
      // Get user basic info from first post's account
      if (userPosts.length > 0 && userPosts[0].account) {
        userBasicInfo = userPosts[0].account;
      }
      
      console.log('📝 [getUserProfileSimple] User posts:', userPosts.length, 'out of', postsResponse.data.length, 'total posts');
      console.log('👤 [getUserProfileSimple] User basic info from posts:', userBasicInfo);
    }
    
    // If we don't have user basic info from posts, create a minimal one
    if (!userBasicInfo) {
      userBasicInfo = {
        Id: userId,
        User_name: `User_${userId}`,
        Fullname: `User ${userId}`,
        Avatar: null,
      };
    }
    
    // Combine all information
    const fullUserProfile = {
      ...userBasicInfo,
      _count: {
        posts: postsCount,
        followers: followStats.numberfollower || 0,
        following: followStats.numberfollowing || 0,
      }
    };
    
    console.log('✅ [getUserProfileSimple] Full user profile:', fullUserProfile);
    
    return {
      success: true,
      data: fullUserProfile
    };
  } catch (error) {
    console.error('❌ [getUserProfileSimple] Failed to get user profile:', error);
    return { success: false };
  }
};

// ✅ Get user profile with full statistics
export const getUserProfile = async (userId: number): Promise<{ success: boolean; data?: any }> => {
  try {
    console.log('📡 [getUserProfile] Getting full user profile for userId:', userId);
    
    // Get user basic info from search API (which has user account info)
    const searchResponse = await api.get('/search/users', { 
      params: { query: '' } // Empty query to get all users, then filter
    });
    
    console.log('📡 [getUserProfile] Search response:', searchResponse.data);
    
    if (!searchResponse.data.success) {
      throw new Error('Failed to get user info from search');
    }
    
    // Find the user by ID
    const user = searchResponse.data.data.find((u: any) => u.Id === userId);
    console.log('👤 [getUserProfile] Found user:', user);
    
    if (!user) {
      throw new Error('User not found');
    }
    
    // Get follow statistics
    console.log('📊 [getUserProfile] Getting follow stats...');
    const followStats = await getnumberfollow(userId);
    console.log('📊 [getUserProfile] Follow stats:', followStats);
    
    // Get user's posts count
    console.log('📝 [getUserProfile] Getting posts count...');
    const postsResponse = await getAllPosts();
    let postsCount = 0;
    if (postsResponse.success && postsResponse.data) {
      const userPosts = postsResponse.data.filter((post: any) => post.User_id === userId);
      postsCount = userPosts.length;
      console.log('📝 [getUserProfile] User posts:', userPosts.length, 'out of', postsResponse.data.length, 'total posts');
    }
    
    // Combine all information
    const fullUserProfile = {
      ...user,
      _count: {
        posts: postsCount,
        followers: followStats.numberfollower || 0,
        following: followStats.numberfollowing || 0,
      }
    };
    
    console.log('✅ [getUserProfile] Full user profile:', fullUserProfile);
    
    return {
      success: true,
      data: fullUserProfile
    };
  } catch (error) {
    console.error('❌ [getUserProfile] Failed to get user profile:', error);
    return { success: false };
  }
};

export const getUnreadNotificationCount = async (userId: number): Promise<{ success: boolean; data?: { count: number } }> => {
  try {
    const response = await api.get(`/notification/user/${userId}/unread-count`);
    return response.data;
  } catch (error) {
    console.error('Failed to get unread count:', error);
    return { success: false, data: { count: 0 } };
  }
};

export const markNotificationAsRead = async (notificationId: number, userId: number): Promise<{ success: boolean; message: string }> => {
  try {
    const response = await api.put(`/notification/${notificationId}/read/${userId}`);
    return response.data;
  } catch (error) {
    console.error('Failed to mark notification as read:', error);
    return { success: false, message: 'Failed to mark as read' };
  }
};

export const markAllNotificationsAsRead = async (userId: number): Promise<{ success: boolean; message: string }> => {
  try {
    const response = await api.put(`/notification/user/${userId}/read-all`);
    return response.data;
  } catch (error) {
    console.error('Failed to mark all notifications as read:', error);
    return { success: false, message: 'Failed to mark all as read' };
  }
};

// ===== SEARCH API =====
export interface SearchResult {
  posts: any[];
  users: any[];
  userPosts?: any[]; // Bài viết từ những user được tìm thấy
  total: {
    posts: number;
    users: number;
  };
}

export const searchAll = async (query: string, postLimit: number = 10, userLimit: number = 10): Promise<SearchResult> => {
  try {
    const response = await api.get('/search/all', {
      params: {
        q: query,
        postLimit,
        userLimit,
      },
    });
    
    const result = response.data;
    
    // Xử lý URLs cho avatar và ảnh post
    let posts = result.success ? result.data.posts : [];
    let users = result.success ? result.data.users : [];
    let userPosts = result.success ? result.data.userPosts : [];
    
    // ✅ Filter only posts with Type "image", exclude "video" posts
    posts = posts.filter((post: any) => {
      const postType = post.Type?.toLowerCase();
      console.log('🔍 [searchAll] Checking post type:', {
        id: post.Id,
        title: post.Title,
        type: post.Type,
        filtered: postType === 'image'
      });
      return postType === 'image' || postType === 'text';
    });
    
    // ✅ Filter userPosts as well
    userPosts = userPosts.filter((post: any) => {
      const postType = post.Type?.toLowerCase();
      return postType === 'image' || postType === 'text';
    });
    
    console.log(`📋 [searchAll] Filtered ${posts.length} image posts from search results`);
    console.log(`📋 [searchAll] Filtered ${userPosts.length} image user posts from search results`);
    
    // Xử lý posts từ search
    posts = posts.map((post: any) => ({
      ...post,
      account: post.account ? {
        ...post.account,
        Avatar: post.account.Avatar ? `${API_BASE_URL}${post.account.Avatar}` : null
      } : null,
      images: post.images && Array.isArray(post.images) ? 
        post.images.map((image: any) => ({
          ...image,
          Url: image.Url ? `${API_BASE_URL}${image.Url}` : null
        })) : []
    }));
    
    // Xử lý users từ search
    users = users.map((user: any) => ({
      ...user,
      Avatar: user.Avatar ? `${API_BASE_URL}${user.Avatar}` : null
    }));
    
    // Xử lý bài viết từ những user được tìm thấy
    userPosts = userPosts.map((post: any) => ({
      ...post,
      account: post.account ? {
        ...post.account,
        Avatar: post.account.Avatar ? `${API_BASE_URL}${post.account.Avatar}` : null
      } : null,
      images: post.images && Array.isArray(post.images) ? 
        post.images.map((image: any) => ({
          ...image,
          Url: image.Url ? `${API_BASE_URL}${image.Url}` : null
        })) : []
    }));
    
    return {
      posts: posts,
      users: users,
      userPosts: userPosts, // Bài viết từ những user được tìm thấy
      total: {
        posts: posts.length,
        users: users.length,
      }
    };
  } catch (error) {
    console.error('Failed to search all:', error);
    throw error;
  }
};

export const searchPosts = async (query: string, limit: number = 20): Promise<any[]> => {
  try {
    const response = await api.get('/search/posts', {
      params: {
        q: query,
        limit,
      },
    });
    
    const result = response.data;
    if (result.success && result.data && Array.isArray(result.data)) {
      // ✅ Filter only posts with Type "image", exclude "video" posts
      const imagePosts = result.data.filter((post: any) => {
        const postType = post.Type?.toLowerCase();
        console.log('🔍 [searchPosts] Checking post type:', {
          id: post.Id,
          title: post.Title,
          type: post.Type,
          filtered: postType === 'image'
        });
        return postType === 'image' || postType === 'text'; 
      });
      
      console.log(`📋 [searchPosts] Filtered ${imagePosts.length} image posts from ${result.data.length} search results`);
      return imagePosts;
    }
    return [];
  } catch (error) {
    console.error('Failed to search posts:', error);
    return [];
  }
};

export const searchUsers = async (query: string, limit: number = 20): Promise<any[]> => {
  try {
    const response = await api.get('/search/users', {
      params: {
        q: query,
        limit,
      },
    });
    
    const result = response.data;
    return result.success ? result.data : [];
  } catch (error) {
    console.error('Failed to search users:', error);
    return [];
  }
};

// Get list of blocked users
export const getBlockedUsers = async (userId: number): Promise<number[]> => {
  try {
    console.log('🚫 [API] Getting blocked users for userId:', userId);
    const response = await api.get(`/video/blocked/${userId}`);
    
    console.log('🚫 [API] getBlockedUsers response:', response.data);
    
    if (response.data && response.data.success && response.data.data) {
      const blockedIds = response.data.data;
      console.log('✅ [API] Found blocked users:', blockedIds);
      return Array.isArray(blockedIds) ? blockedIds : [];
    }
    
    return [];
  } catch (error: any) {
    console.error('❌ [API] getBlockedUsers error:', error);
    console.error('❌ [API] Error details:', {
      message: error?.message,
      status: error?.response?.status,
      data: error?.response?.data
    });
    return [];
  }
};

// ===== BOOKING API =====
export interface BookingSummary {
  id: number;
  date: string; // formatted VN datetime string
  totalPrice: number;
  status: string; // payment status (server-defined)
  fieldName: string | null;
}

export interface BookingSlotItem {
  date: string; // formatted VN date
  startTime: string; // formatted VN time
  endTime: string; // formatted VN time
  courtName?: string | null; // optional court/court name per slot
}

export interface BookingDetail {
  status: string;
  bookingId: number;
  fieldName: string | null;
  fieldAddress: string | null;
  ownerEmail: string | null;
  bookedBy?: string | null;
  bookedEmail?: string | null;
  bookedPhone ?: string | null;
  note?: string | null;
  paymentProof?: string | null;
  slots: BookingSlotItem[];
  totalHours: number;
  totalPrice: number;
}

// Get list of bookings (summary) for a user
export const getBookingsByUser = async (userId: number): Promise<BookingSummary[]> => {
  try {
    const response = await api.get('/profile/bookings', { params: { userId } });
    const raw = Array.isArray(response.data)
      ? response.data
      : (response.data?.data ?? []);

    const list: BookingSummary[] = raw.map((b: any) => ({
      id: Number(b.id ?? b.Id ?? 0),
      date: String(b.date ?? b.Date ?? ''),
      totalPrice: Number(b.totalPrice ?? b.TotalPrice ?? 0),
      status: String(b.status ?? b.Status ?? ''),
      fieldName: (b.fieldName ?? b.FieldName ?? null) as string | null,
    }));
    return list;
  } catch (error) {
    console.error('❌ [API] getBookingsByUser error:', error);
    return [];
  }
};

// ===== OWNER MANAGEMENT API =====
export interface OwnerField {
  id: number;
  name: string;
  address?: string | null;
}

export interface OwnerBookingSummary {
  id: number;
  date: string; // formatted
  status: string;
  totalPrice: number;
  fieldName?: string | null;
}

export const getOwnerFields = async (ownerId: number): Promise<OwnerField[]> => {
  try {
    const res = await api.get('/owner/fields', { params: { ownerId } });
    const raw = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
    return raw.map((f: any) => ({
      id: Number(f.id ?? f.Id ?? 0),
      name: String(f.name ?? f.Name ?? ''),
      address: (f.address ?? f.Address ?? null) as string | null,
    }));
  } catch (e) {
    console.error('❌ [API] getOwnerFields error:', e);
    return [];
  }
};

export const getOwnerBookings = async (ownerId: number): Promise<OwnerBookingSummary[]> => {
  try {
    const res = await api.get('/owner/bookings', { params: { ownerId } });
    const raw = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
    return raw.map((b: any) => ({
      id: Number(b.id ?? b.Id ?? b.bookingId ?? b.BookingId ?? 0),
      // Try multiple common variants for date/time fields
      date: String(
        b.date ?? b.Date ?? b.bookingDate ?? b.BookingDate ??
        b.dateText ?? b.DateText ?? b.datetime ?? b.DateTime ??
        b.createdAt ?? b.CreateAt ?? b.createAt ?? b.created_at ?? ''
      ),
      status: String(b.status ?? b.Status ?? b.paymentStatus ?? b.PaymentStatus ?? ''),
      totalPrice: Number(
        b.totalPrice ?? b.TotalPrice ?? b.total_price ?? b.Total_price ??
        b.amount ?? b.Amount ?? b.total ?? b.Total ?? 0
      ),
      // Field name may come nested via field or court.field
      fieldName: (() => {
        const direct = (
          b.fieldName ?? b.FieldName ??
          b.field?.name ?? b.Field?.Name ??
          b.court?.field?.name ?? b.Court?.Field?.Name ??
          null
        );
        if (direct) return String(direct);
        // Fallback: some APIs return fieldName inside the first slot
        const s0 = (Array.isArray(b.slots) ? b.slots[0] : (Array.isArray(b.Slots) ? b.Slots[0] : undefined)) as any;
        if (s0) {
          const nested = (
            s0.fieldName ?? s0.FieldName ??
            s0.field?.name ?? s0.Field?.Name ??
            s0.court?.field?.name ?? s0.Court?.Field?.Name ??
            null
          );
          return nested ? String(nested) : null;
        }
        return null;
      })() as string | null,
    }));
  } catch (e) {
    console.error('❌ [API] getOwnerBookings error:', e);
    return [];
  }
};

export interface OwnerCourt {
  id: number;
  name: string;
  code?: string | null;
  fieldId: number;
  fieldName?: string | null;
}

// Owner Fields CRUD
export const createOwnerField = async (ownerId: number, payload: { name: string; address?: string }): Promise<OwnerField | null> => {
  try {
    const res = await api.post('/owner/fields', { ownerId, ...payload });
    const d = res.data?.data ?? res.data;
    return d ? { id: Number(d.id ?? d.Id ?? 0), name: String(d.name ?? d.Name ?? ''), address: (d.address ?? d.Address ?? null) } : null;
  } catch (e) {
    console.error('❌ [API] createOwnerField error:', e);
    return null;
  }
};

export const updateOwnerField = async (fieldId: number, payload: { name?: string; address?: string }): Promise<boolean> => {
  try {
    const res = await api.put(`/owner/fields/${fieldId}`, payload);
    return !!(res.data?.success ?? true);
  } catch (e) {
    console.error('❌ [API] updateOwnerField error:', e);
    return false;
  }
};

export const deleteOwnerField = async (fieldId: number): Promise<boolean> => {
  try {
    const res = await api.delete(`/owner/fields/${fieldId}`);
    return !!(res.data?.success ?? true);
  } catch (e) {
    console.error('❌ [API] deleteOwnerField error:', e);
    return false;
  }
};

// Owner Courts CRUD
export const getOwnerCourts = async (ownerId: number, fieldId?: number): Promise<OwnerCourt[]> => {
  try {
    const res = await api.get('/owner/courts', { params: { ownerId, fieldId } });
    const raw = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
    return raw.map((c: any) => ({
      id: Number(c.id ?? c.Id ?? 0),
      name: String(c.name ?? c.Name ?? ''),
      code: (c.code ?? c.Code ?? null) as string | null,
      fieldId: Number(c.fieldId ?? c.FieldId ?? c.field_id ?? 0),
      fieldName: (c.fieldName ?? c.FieldName ?? c.field?.name ?? null) as string | null,
    }));
  } catch (e) {
    console.error('❌ [API] getOwnerCourts error:', e);
    return [];
  }
};

export const createOwnerCourt = async (payload: { ownerId: number; fieldId: number; name: string; code?: string }): Promise<OwnerCourt | null> => {
  try {
    const res = await api.post('/owner/courts', payload);
    const d = res.data?.data ?? res.data;
    return d ? {
      id: Number(d.id ?? d.Id ?? 0),
      name: String(d.name ?? d.Name ?? ''),
      code: (d.code ?? d.Code ?? null),
      fieldId: Number(d.fieldId ?? d.FieldId ?? d.field_id ?? 0),
      fieldName: (d.fieldName ?? d.FieldName ?? d.field?.name ?? null),
    } : null;
  } catch (e) {
    console.error('❌ [API] createOwnerCourt error:', e);
    return null;
  }
};

export const updateOwnerCourt = async (courtId: number, payload: { name?: string; code?: string; fieldId?: number }): Promise<boolean> => {
  try {
    const res = await api.put(`/owner/courts/${courtId}`, payload);
    return !!(res.data?.success ?? true);
  } catch (e) {
    console.error('❌ [API] updateOwnerCourt error:', e);
    return false;
  }
};

export const deleteOwnerCourt = async (courtId: number): Promise<boolean> => {
  try {
    const res = await api.delete(`/owner/courts/${courtId}`);
    return !!(res.data?.success ?? true);
  } catch (e) {
    console.error('❌ [API] deleteOwnerCourt error:', e);
    return false;
  }
};

// Owner Booking updates
export const updateOwnerBookingStatus = async (
  bookingId: number,
  status: string,
  ownerId?: number
): Promise<boolean> => {
  try {
    const mapped = (() => {
      const up = (status || '').toUpperCase();
      if (up === 'PENDING' || up === 'PENDING') return 'PENDING';
      if (up === 'CONFIRMED') return 'CONFIRMED';
      if (up === 'REJECTED' || up === 'REJECTED') return 'REJECTED';
      return status;
    })();
    const body: any = { status: mapped };
    if (typeof ownerId === 'number' && Number.isFinite(ownerId)) body.ownerId = ownerId;
  const res = await api.patch(
      `/owner/bookings/${bookingId}/status`,
      body,
      ownerId ? { params: { ownerId } } : undefined as any
    );
  // If HTTP status is 2xx, consider it success
  if (res.status >= 200 && res.status < 300) return true;
    // Accept boolean, { success: true }, or an updated booking object
    const data = res.data;
    if (data === true) return true;
    if (data && typeof data === 'object') {
      // booking update commonly returns updated entity with id/status
      const hasId = 'id' in data || 'Id' in data;
      const hasStatus = 'status' in data || 'Status' in data;
      if (hasId || hasStatus) return true;
      if ('success' in data) return !!data.success;
    }
    return false;
  } catch (e) {
    console.error('❌ [API] updateOwnerBookingStatus error:', e);
    return false;
  }
};


function pad2(n: number): string { return n < 10 ? `0${n}` : String(n); }

/**
 * Normalize an incoming time value (various possible formats) to 'HH:mm' in VN timezone (UTC+7),
 * without depending on device timezone. If the value already looks like 'HH:mm', it's returned.
 */
function normalizeTimeVN(value: any): string {
  const s = String(value ?? '').trim();
  if (!s) return '';
  // 1) Already 'HH:mm' or 'HH:mm:ss'
  const mPlain = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (mPlain) return `${pad2(Number(mPlain[1]))}:${mPlain[2]}`;

  // 2) ISO (with or without timezone): prefer literal HH:mm extraction to avoid offset jumps
  const mIso = s.match(/T(\d{2}):(\d{2})/);
  if (mIso) return `${mIso[1]}:${mIso[2]}`;

  // 3) ISO with timezone (Z or ±hh:mm) fallback to UTC+7 conversion
  if (/[Zz]|[+-]\d{2}:\d{2}$/.test(s)) {
    const t = Date.parse(s);
    if (!isNaN(t)) {
      // Shift to Vietnam time (UTC+7)
      const d = new Date(t + 7 * 60 * 60 * 1000);
      return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
    }
  }

  // 4) Fallback: extract any HH:mm fragment
  const mAny = s.match(/(\d{1,2}):(\d{2})/);
  if (mAny) return `${pad2(Number(mAny[1]))}:${mAny[2]}`;
  return s;
}

/**
 * Derive 'YYYY-MM-DD' date in VN timezone from a start time string. Falls back to provided default.
 */
function deriveDateFromStartVN(start: any, fallback?: any): string {
  const s = String(start ?? '').trim();
  if (!s) return String(fallback ?? '');
  // ISO with timezone
  if (/[Zz]|[+-]\d{2}:\d{2}$/.test(s)) {
    const t = Date.parse(s);
    if (!isNaN(t)) {
      // Shift to Vietnam time (UTC+7)
      const d = new Date(t + 7 * 60 * 60 * 1000);
      return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    }
  }
  // ISO without timezone: take the date part literally
  const mIso = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (mIso) return mIso[1];
  // Fallback to provided value
  return String(fallback ?? '');
}

// --- Timezone utilities for Vietnam (UTC+7) ---
/**
 * Parse a server-provided datetime string into an absolute Date, assuming the logical timezone
 * should be Vietnam (UTC+7) when the input is ambiguous or incorrectly tagged as UTC.
 *
 * Heuristics handled:
 * - If the string has no timezone, interpret it as local time in VN and convert to UTC.
 * - If the string ends with 'Z' or '+00:00' but results in a near-future time (< 12h),
 *   assume it was mistakenly labeled UTC instead of VN local and shift back by 7h.
 */
export function parseToVNDate(input?: any): Date | null {
  const s = String(input ?? '').trim();
  if (!s) return null;

  // 1) If ISO without TZ (e.g., 'YYYY-MM-DDTHH:mm:ss' or 'YYYY-MM-DD HH:mm:ss') => treat as VN local
  const mLocal = s.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (mLocal && !/[Zz]|[+-]\d{2}:?\d{2}$/.test(s)) {
    const y = Number(mLocal[1]);
    const mo = Number(mLocal[2]);
    const d = Number(mLocal[3]);
    const h = Number(mLocal[4]);
    const mi = Number(mLocal[5]);
    const se = Number(mLocal[6] ?? 0);
    // Convert VN local -> UTC by subtracting 7 hours on the UTC builder
    const millis = Date.UTC(y, mo - 1, d, h - 7, mi, se);
    return new Date(millis);
  }

  // 2) Otherwise, try native Date parsing
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;

  // 3) If tagged as UTC (Z or +00:00) but falls slightly in the future, shift back 7h
  const isUtcTagged = /[Zz]|[+-]00:?00$/.test(s);
  const futureMs = d.getTime() - Date.now();
  if (isUtcTagged && futureMs > 0 && futureMs < 12 * 60 * 60 * 1000) {
    return new Date(d.getTime() - 7 * 60 * 60 * 1000);
  }

  return d;
}

/**
 * Format a time-ago string in Vietnamese relative to now, using Vietnam timezone heuristics.
 */
export function formatTimeAgoVi(dateString?: string): string {
  try {
    const d = parseToVNDate(dateString) || new Date();
    const now = new Date();
    let diffMs = now.getTime() - d.getTime();
    // If still slightly negative due to drift, clamp to zero
    if (diffMs < 0 && diffMs > -5 * 60 * 1000) diffMs = 0;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays > 0) return `${diffDays} ngày trước`;
    if (diffHours > 0) return `${diffHours} giờ trước`;
    if (diffMins > 0) return `${diffMins} phút trước`;
    return 'Vừa xong';
  } catch {
    return '';
  }
}

// Get detailed booking info for an owner by bookingId
export const getOwnerBookingDetail = async (
  bookingId: number,
  ownerId?: number
): Promise<BookingDetail | null> => {
  try {
    const response = await api.get(`/owner/bookings/${bookingId}`, ownerId ? { params: { ownerId } } : undefined as any);
    const d = response.data?.data ?? response.data;
    if (!d) return null;

    const toAbs = (u?: string | null): string | null => {
      if (!u) return null;
      const s = String(u);
      if (s.startsWith('http://') || s.startsWith('https://')) return s;
      const base = API_BASE_URL.replace(/\/$/, '');
      const path = s.startsWith('/') ? s : `/${s}`;
      return base + path;
    };

    const normalized: BookingDetail = {
      status: String(d.status ?? d.Status ?? ''),
      bookingId: Number(d.bookingId ?? d.Id ?? d.id ?? bookingId),
      fieldName: (
        d.fieldName ?? d.FieldName ?? d.field?.name ?? d.Field?.Name ?? d.sportfield?.name ?? d.sportField?.name ?? d.SportField?.Name ?? null
      ) as string | null,
      fieldAddress: (
        d.fieldAddress ?? d.FieldAddress ?? d.field?.address ?? d.Field?.Address ?? d.sportfield?.address ?? d.sportField?.address ?? d.SportField?.Address ?? null
      ) as string | null,
      ownerEmail: (
        d.ownerEmail ?? d.OwnerEmail ?? d.owner?.email ?? d.Owner?.Email ?? d.contactEmail ?? d.ContactEmail ?? null
      ) as string | null,
      note: (
        d.note ?? d.Note ?? d.notes ?? d.Notes ?? d.bookingNote ?? d.BookingNote ?? d.description ?? d.Description ?? null
      ) as string | null,
      paymentProof: toAbs(
        (d.paymentProof ?? d.PaymentProof ?? d.payment_proof ?? d.Payment_proof ?? null) as string | null
      ),
      // Try common variants for the person who booked (name)
      bookedBy: (
        d.bookedBy ?? d.BookedBy ??
        d.bookerName ?? d.BookerName ??
        d.customerName ?? d.CustomerName ?? d.customer_name ?? d.Customer_name ??
        d.userFullname ?? d.user_fullname ??
        d.Fullname ?? d.fullname ??
        d.user?.Fullname ?? d.user?.User_name ?? d.user_name ?? d.username ??
        d.account?.Fullname ?? d.Account?.Fullname ?? d.account?.User_name ??
        d.customer?.Fullname ?? d.customer?.Name ?? d.customer?.User_name ??
        null
      ) as string | null,
      // Try common variants for the person who booked (email)
      bookedEmail: (
        d.bookedEmail ?? d.BookedEmail ??
        d.bookerEmail ?? d.BookerEmail ??
        d.customerEmail ?? d.CustomerEmail ??
        d.Email ?? d.email ??
        d.user?.Email ?? d.account?.Email ?? d.customer?.Email ??
        null
      ) as string | null,
      bookedPhone: (
        d.bookedPhone ?? d.BookedPhone ??
        d.bookerPhone ?? d.BookerPhone ??
        d.customerPhone ?? d.CustomerPhone ??
        d.Phone ?? d.phone ??
        d.user?.Phone ?? d.account?.Phone ?? d.customer?.Phone ??
        null
      ) as string | null,
      slots: Array.isArray(d.slots ?? d.Slots ?? d.details ?? d.bookingDetails)
        ? (d.slots ?? d.Slots ?? d.details ?? d.bookingDetails).map((s: any) => ({
            date: String(
              s.date ?? s.Date ??
              deriveDateFromStartVN(s.startTime ?? s.StartTime, d.date ?? d.Date ?? '')
            ),
            startTime: normalizeTimeVN(s.startTime ?? s.StartTime ?? s.start_time ?? ''),
            endTime: normalizeTimeVN(s.endTime ?? s.EndTime ?? s.end_time ?? ''),
            courtName: (s.courtName ?? s.CourtName ?? s.court_name ?? (s.court ? s.court.name : undefined) ?? null) as string | null,
          }))
        : [],
      totalHours: Number(d.totalHours ?? d.TotalHours ?? d.total_hours ?? 0),
      totalPrice: Number(d.totalPrice ?? d.TotalPrice ?? d.amount ?? d.total ?? 0),
    };
    return normalized;
  } catch (e) {
    console.error('❌ [API] getOwnerBookingDetail error:', e);
    return null;
  }
};

// Get detailed booking info for a user and bookingId
export const getBookingDetailByUser = async (
  userId: number,
  bookingId: number
): Promise<BookingDetail | null> => {
  try {
    const response = await api.get('/profile/booking-detail', {
      params: { userId, bookingId },
    });

    const d = response.data?.data ?? response.data;
    if (!d) return null;

    const toAbs = (u?: string | null): string | null => {
      if (!u) return null;
      const s = String(u);
      if (s.startsWith('http://') || s.startsWith('https://')) return s;
      const base = API_BASE_URL.replace(/\/$/, '');
      const path = s.startsWith('/') ? s : `/${s}`;
      return base + path;
    };

    const normalized: BookingDetail = {
      status: String(d.status ?? d.Status ?? ''),
      bookingId: Number(d.bookingId ?? d.Id ?? d.id ?? 0),
      fieldName: (d.fieldName ?? d.FieldName ?? null) as string | null,
      fieldAddress: (d.fieldAddress ?? d.FieldAddress ?? null) as string | null,
      ownerEmail: (d.ownerEmail ?? d.OwnerEmail ?? null) as string | null,
      note: (
        d.note ?? d.Note ?? d.notes ?? d.Notes ?? d.bookingNote ?? d.BookingNote ?? d.description ?? d.Description ?? null
      ) as string | null,
      paymentProof: toAbs(
        (d.paymentProof ?? d.PaymentProof ?? d.payment_proof ?? d.Payment_proof ?? null) as string | null
      ),
      slots: Array.isArray(d.slots)
        ? d.slots.map((s: any) => ({
            date: String(s.date ?? s.Date ?? deriveDateFromStartVN(s.startTime ?? s.StartTime, d.date ?? d.Date ?? '')),
            startTime: normalizeTimeVN(s.startTime ?? s.StartTime ?? ''),
            endTime: normalizeTimeVN(s.endTime ?? s.EndTime ?? ''),
            courtName: (s.courtName ?? s.CourtName ?? s.court_name ?? (s.court ? s.court.name : undefined) ?? null) as string | null,
          }))
        : [],
      totalHours: Number(d.totalHours ?? d.TotalHours ?? 0),
      totalPrice: Number(d.totalPrice ?? d.TotalPrice ?? 0),
    };
    return normalized;
  } catch (error) {
    console.error('❌ [API] getBookingDetailByUser error:', error);
    return null;
  }
};

// ===== SPORT FIELD REVIEW FUNCTIONS =====

export interface SportFieldReviewData {
  id: number;
  userId: number;
  sportFieldId: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  user: {
    id: number;
    fullname: string;
    avatar: string | null;
  };
}

export interface CreateReviewData {
  userId: number;
  sportFieldId: number;
  rating: number;
  comment?: string;
}

// Get reviews for a sport field
export const getSportFieldReviews = async (sportFieldId: number): Promise<SportFieldReviewData[]> => {
  try {
    console.log('🔍 [API] Getting reviews for sport field:', sportFieldId);
    const response = await api.get(`/sport-fields/${sportFieldId}/reviews`);
    
    if (response.data?.success && Array.isArray(response.data.data)) {
      return response.data.data.map((review: any) => ({
        id: Number(review.id || review.Id || 0),
        userId: Number(review.userId || review.UserId || review.user_id || 0),
        sportFieldId: Number(review.sportFieldId || review.SportFieldId || review.sport_field_id || 0),
        rating: Number(review.rating || review.Rating || 0),
        comment: review.comment || review.Comment || null,
        createdAt: review.createdAt || review.CreatedAt || review.created_at || new Date().toISOString(),
        user: {
          id: Number(review.user?.id || review.User?.Id || review.user_id || 0),
          fullname: review.user?.fullname || review.User?.Fullname || review.user_name || 'Người dùng',
          avatar: review.user?.avatar || review.User?.Avatar || null,
        }
      }));
    }
    
    return [];
  } catch (error) {
    console.error('❌ [API] getSportFieldReviews error:', error);
    return [];
  }
};

// Create a new review
export const createSportFieldReview = async (reviewData: CreateReviewData): Promise<{ success: boolean; message?: string }> => {
  try {
    console.log('📝 [API] Creating sport field review:', reviewData);
    const response = await api.post('/sport-fields/reviews', reviewData);
    
    if (response.data?.success) {
      return { success: true, message: response.data.message };
    }
    
    return { success: false, message: response.data?.message || 'Không thể tạo đánh giá' };
  } catch (error: any) {
    console.error('❌ [API] createSportFieldReview error:', error);
    return { 
      success: false, 
      message: error.response?.data?.message || 'Lỗi khi tạo đánh giá' 
    };
  }
};

// Get average rating for a sport field
export const getSportFieldAverageRating = async (sportFieldId: number): Promise<{ averageRating: number; totalReviews: number }> => {
  try {
    console.log('📊 [API] Getting average rating for sport field:', sportFieldId);
    const response = await api.get(`/sport-fields/${sportFieldId}/rating`);
    
    if (response.data?.success) {
      return {
        averageRating: Number(response.data.data?.averageRating || 0),
        totalReviews: Number(response.data.data?.totalReviews || 0),
      };
    }
    
    return { averageRating: 0, totalReviews: 0 };
  } catch (error) {
    console.error('❌ [API] getSportFieldAverageRating error:', error);
    return { averageRating: 0, totalReviews: 0 };
  }
};

// Check if user has already reviewed a sport field
export const hasUserReviewedSportField = async (userId: number, sportFieldId: number): Promise<boolean> => {
  try {
    console.log('🔍 [API] Checking if user has reviewed sport field:', { userId, sportFieldId });
    const response = await api.get(`/sport-fields/${sportFieldId}/reviews/check/${userId}`);
    
    return response.data?.success && response.data?.data?.hasReviewed === true;
  } catch (error) {
    console.error('❌ [API] hasUserReviewedSportField error:', error);
    return false;
  }
};

