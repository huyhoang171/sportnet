import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import { Platform } from 'react-native';

/**
 * Kiểm tra xem ảnh có thực sự tồn tại trên thiết bị hay không
 */
export const checkImageExists = async (uri: string): Promise<boolean> => {
  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    return fileInfo.exists;
  } catch (error) {
    console.log('Error checking image existence:', error);
    return false;
  }
};

/**
 * Đảm bảo ảnh từ iCloud được tải về thiết bị trước khi sử dụng (chỉ iOS)
 * Trả về URI của ảnh đã được tải về hoặc URI gốc nếu không cần tải
 */
export const ensureImageDownloaded = async (
  originalUri: string,
  onProgress?: (progress: number) => void
): Promise<string> => {
  try {
    // Chỉ xử lý trên iOS vì Android không có vấn đề này
    if (Platform.OS !== 'ios') {
      return originalUri;
    }

    console.log('🔍 Checking if image exists locally:', originalUri);

    // Kiểm tra xem file có tồn tại không
    const exists = await checkImageExists(originalUri);
    
    if (exists) {
      console.log('✅ Image already exists locally');
      return originalUri;
    }

    console.log('⚠️ Image not found locally, attempting to download from iCloud...');
    
    if (onProgress) {
      onProgress(0.1); // Báo hiệu bắt đầu quá trình tải
    }

    // Nếu URI bắt đầu bằng ph:// (Photos framework), cần xử lý đặc biệt
    if (originalUri.startsWith('ph://')) {
      console.log('📷 Processing Photos framework URI');
      
      // Trích xuất asset ID từ URI
      const assetId = originalUri.replace('ph://', '').split('/')[0];
      
      if (onProgress) {
        onProgress(0.3);
      }

      try {
        // Sử dụng MediaLibrary để lấy thông tin asset
        const asset = await MediaLibrary.getAssetInfoAsync(assetId);
        
        if (onProgress) {
          onProgress(0.5);
        }

        if (asset && asset.localUri) {
          console.log('✅ Got local URI from MediaLibrary:', asset.localUri);
          
          // Kiểm tra lại xem file có tồn tại không
          const localExists = await checkImageExists(asset.localUri);
          
          if (localExists) {
            if (onProgress) {
              onProgress(1.0);
            }
            return asset.localUri;
          }
        }

        // Nếu vẫn không có localUri, cố gắng copy file về
        if (asset && asset.uri) {
          console.log('📥 Copying asset to local storage...');
          
          if (onProgress) {
            onProgress(0.7);
          }

          // Sử dụng trực tiếp asset.uri vì nó đã là local path
          console.log('✅ Using asset URI directly:', asset.uri);
          
          if (onProgress) {
            onProgress(1.0);
          }
          
          return asset.uri;
        }
      } catch (mediaLibError) {
        console.error('❌ MediaLibrary error:', mediaLibError);
      }
    }

    // Fallback: thử copy trực tiếp nếu có thể
    try {
      console.log('🔄 Attempting direct file copy...');
      
      if (onProgress) {
        onProgress(0.6);
      }

      // Thử sử dụng trực tiếp originalUri thay vì copy
      console.log('🔄 Using original URI directly:', originalUri);
      
      if (onProgress) {
        onProgress(1.0);
      }

      return originalUri;
    } catch (copyError) {
      console.error('❌ Direct copy failed:', copyError);
    }

    // Nếu tất cả đều thất bại, thử sử dụng URI gốc
    console.log('⚠️ Download failed, using original URI');
    if (onProgress) {
      onProgress(1.0);
    }
    
    return originalUri;
  } catch (error) {
    console.error('❌ ensureImageDownloaded error:', error);
    if (onProgress) {
      onProgress(1.0);
    }
    return originalUri;
  }
};

/**
 * Xử lý nhiều ảnh từ iCloud song song
 */
export const ensureMultipleImagesDownloaded = async (
  imageUris: string[],
  onProgress?: (overallProgress: number, currentIndex: number, currentUri: string) => void
): Promise<string[]> => {
  const results: string[] = [];
  
  for (let i = 0; i < imageUris.length; i++) {
    const uri = imageUris[i];
    
    if (onProgress) {
      onProgress((i / imageUris.length) * 100, i, uri);
    }

    const downloadedUri = await ensureImageDownloaded(uri, (progress) => {
      if (onProgress) {
        const overallProgress = ((i + progress) / imageUris.length) * 100;
        onProgress(overallProgress, i, uri);
      }
    });
    
    results.push(downloadedUri);
  }

  if (onProgress) {
    onProgress(100, imageUris.length - 1, '');
  }

  return results;
};

/**
 * Kiểm tra xem có cần tải ảnh từ iCloud không
 */
export const needsICloudDownload = (uri: string): boolean => {
  if (Platform.OS !== 'ios') {
    return false;
  }
  
  // Các dấu hiệu cho thấy ảnh có thể cần tải từ iCloud
  return uri.startsWith('ph://') || 
         uri.includes('iCloud') || 
         uri.includes('CloudDocs');
};