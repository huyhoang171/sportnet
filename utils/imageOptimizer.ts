import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';

// ✅ Cấu hình tối ưu hóa ảnh
export const IMAGE_OPTIMIZATION_CONFIG = {
  // Kích thước tối ưu
  THUMBNAIL_WIDTH: 400, // Thumbnail cho hiển thị nhanh  
  PREVIEW_WIDTH: 600,   // Preview trong app
  UPLOAD_WIDTH: 800,    // Upload lên server (tối ưu bandwidth)
  MAX_WIDTH: 1200,      // Kích thước tối đa

  // Chất lượng nén
  THUMBNAIL_QUALITY: 0.6, // Thumbnail chất lượng thấp
  PREVIEW_QUALITY: 0.7,   // Preview chất lượng trung bình  
  UPLOAD_QUALITY: 0.6,    // Upload chất lượng tối ưu
  HIGH_QUALITY: 0.85,     // Chất lượng cao khi cần

  // Giới hạn kích thước file
  MAX_FILE_SIZE_MB: 2,    // Tối đa 2MB mỗi ảnh
  MAX_TOTAL_SIZE_MB: 10,  // Tối đa 10MB tổng cộng
};

export interface OptimizedImage {
  thumbnail: string;    // URI ảnh thumbnail (hiển thị nhanh)
  preview: string;      // URI ảnh preview (hiển thị trong app)
  upload: string;       // URI ảnh upload (gửi lên server)
  original: string;     // URI ảnh gốc
  width: number;
  height: number;
  fileSizeKB: number;   // Kích thước file sau khi tối ưu
}

/**
 * Tối ưu hóa ảnh cho nhiều mục đích sử dụng
 */
export const optimizeImageForMultipleUse = async (
  originalUri: string,
  options?: {
    thumbnailWidth?: number;
    previewWidth?: number;
    uploadWidth?: number;
    thumbnailQuality?: number;
    previewQuality?: number;
    uploadQuality?: number;
  }
): Promise<OptimizedImage> => {
  const config = {
    thumbnailWidth: options?.thumbnailWidth || IMAGE_OPTIMIZATION_CONFIG.THUMBNAIL_WIDTH,
    previewWidth: options?.previewWidth || IMAGE_OPTIMIZATION_CONFIG.PREVIEW_WIDTH,
    uploadWidth: options?.uploadWidth || IMAGE_OPTIMIZATION_CONFIG.UPLOAD_WIDTH,
    thumbnailQuality: options?.thumbnailQuality || IMAGE_OPTIMIZATION_CONFIG.THUMBNAIL_QUALITY,
    previewQuality: options?.previewQuality || IMAGE_OPTIMIZATION_CONFIG.PREVIEW_QUALITY,
    uploadQuality: options?.uploadQuality || IMAGE_OPTIMIZATION_CONFIG.UPLOAD_QUALITY,
  };

  try {
    // Tạo thumbnail (hiển thị nhanh)
    const thumbnailResult = await ImageManipulator.manipulateAsync(
      originalUri,
      [{ resize: { width: config.thumbnailWidth } }],
      {
        compress: config.thumbnailQuality,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: false,
      }
    );

    // Tạo preview (hiển thị trong app)
    const previewResult = await ImageManipulator.manipulateAsync(
      originalUri,
      [{ resize: { width: config.previewWidth } }],
      {
        compress: config.previewQuality,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: false,
      }
    );

    // Tạo ảnh upload (gửi lên server) - tối ưu nhất
    const uploadResult = await ImageManipulator.manipulateAsync(
      originalUri,
      [{ resize: { width: config.uploadWidth } }],
      {
        compress: config.uploadQuality,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: false,
      }
    );

    // Tính kích thước file sau khi tối ưu
    const uploadFileInfo = await FileSystem.getInfoAsync(uploadResult.uri);
    const fileSizeKB = (uploadFileInfo.exists && 'size' in uploadFileInfo) 
      ? Math.round(uploadFileInfo.size / 1024) 
      : 0;

    console.log(`Image optimized: ${fileSizeKB}KB (${config.uploadWidth}x${uploadResult.height})`);

    return {
      thumbnail: thumbnailResult.uri,
      preview: previewResult.uri,
      upload: uploadResult.uri,
      original: originalUri,
      width: uploadResult.width,
      height: uploadResult.height,
      fileSizeKB,
    };
  } catch (error) {
    console.error('Error optimizing image:', error);
    // Fallback về ảnh gốc nếu tối ưu thất bại
    return {
      thumbnail: originalUri,
      preview: originalUri,
      upload: originalUri,
      original: originalUri,
      width: 0,
      height: 0,
      fileSizeKB: 0,
    };
  }
};

/**
 * Tối ưu hóa ảnh đơn giản chỉ cho upload
 */
export const optimizeImageForUpload = async (
  originalUri: string,
  maxWidth: number = IMAGE_OPTIMIZATION_CONFIG.UPLOAD_WIDTH,
  quality: number = IMAGE_OPTIMIZATION_CONFIG.UPLOAD_QUALITY
): Promise<{ uri: string; width: number; height: number; fileSizeKB: number }> => {
  try {
    const result = await ImageManipulator.manipulateAsync(
      originalUri,
      [{ resize: { width: maxWidth } }],
      {
        compress: quality,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: false,
      }
    );

    const fileInfo = await FileSystem.getInfoAsync(result.uri);
    const fileSizeKB = (fileInfo.exists && 'size' in fileInfo) 
      ? Math.round(fileInfo.size / 1024) 
      : 0;

    return {
      uri: result.uri,
      width: result.width,
      height: result.height,
      fileSizeKB,
    };
  } catch (error) {
    console.error('Error optimizing image for upload:', error);
    return {
      uri: originalUri,
      width: 0,
      height: 0,
      fileSizeKB: 0,
    };
  }
};

/**
 * Kiểm tra kích thước file và tối ưu nếu cần
 */
export const validateAndOptimizeImage = async (
  uri: string,
  maxSizeMB: number = IMAGE_OPTIMIZATION_CONFIG.MAX_FILE_SIZE_MB
): Promise<{ uri: string; fileSizeKB: number; wasOptimized: boolean }> => {
  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    const fileSizeKB = (fileInfo.exists && 'size' in fileInfo) 
      ? Math.round(fileInfo.size / 1024) 
      : 0;
    const maxSizeKB = maxSizeMB * 1024;

    if (fileSizeKB <= maxSizeKB) {
      return {
        uri,
        fileSizeKB,
        wasOptimized: false,
      };
    }

    // File quá lớn, cần tối ưu
    console.log(`File too large (${fileSizeKB}KB), optimizing...`);
    
    // Tính toán quality cần thiết
    const targetQuality = Math.max(0.3, (maxSizeKB / fileSizeKB) * 0.8);
    
    const optimized = await optimizeImageForUpload(uri, IMAGE_OPTIMIZATION_CONFIG.UPLOAD_WIDTH, targetQuality);
    
    return {
      uri: optimized.uri,
      fileSizeKB: optimized.fileSizeKB,
      wasOptimized: true,
    };
  } catch (error) {
    console.error('Error validating image:', error);
    return {
      uri,
      fileSizeKB: 0,
      wasOptimized: false,
    };
  }
};

/**
 * Tối ưu hóa nhiều ảnh song song
 */
export const optimizeMultipleImages = async (
  imageUris: string[],
  options?: {
    maxWidth?: number;
    quality?: number;
    maxSizeMB?: number;
  }
): Promise<{ uri: string; originalUri: string; fileSizeKB: number; wasOptimized: boolean }[]> => {
  const config = {
    maxWidth: options?.maxWidth || IMAGE_OPTIMIZATION_CONFIG.UPLOAD_WIDTH,
    quality: options?.quality || IMAGE_OPTIMIZATION_CONFIG.UPLOAD_QUALITY,
    maxSizeMB: options?.maxSizeMB || IMAGE_OPTIMIZATION_CONFIG.MAX_FILE_SIZE_MB,
  };

  const promises = imageUris.map(async (uri) => {
    const optimized = await validateAndOptimizeImage(uri, config.maxSizeMB);
    return {
      uri: optimized.uri,
      originalUri: uri,
      fileSizeKB: optimized.fileSizeKB,
      wasOptimized: optimized.wasOptimized,
    };
  });

  return Promise.all(promises);
};
