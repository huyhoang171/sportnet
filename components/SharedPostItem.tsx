import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getFullUrl } from '../constants/Config'; // ✅ Import from config

interface SharedPostItemProps {
  sharedPost: {
    id: string;
    title: string;
    author: string;
    avatar: string;
    image?: string;
    images?: Array<{ Id: number; Url: string; Order: number }>;
    videoUrl?: string; // ✅ Thêm videoUrl để phân biệt video
    postType?: 'post' | 'video'; // ✅ Thêm postType
  };
  onPress: () => void;
}

const SharedPostItem: React.FC<SharedPostItemProps> = ({ sharedPost, onPress }) => {
  // Debug URLs
  console.log('🔍 SharedPostItem URLs:', {
    image: sharedPost.image,
    avatar: sharedPost.avatar,
    imagesArray: sharedPost.images,
    videoUrl: sharedPost.videoUrl, // ✅ Log video URL
    postType: sharedPost.postType // ✅ Log post type
  });

  // Get the first image from either single image or images array
  const getFirstImage = () => {
    if (sharedPost.image) {
      return getFullUrl(sharedPost.image);
    }
    if (sharedPost.images && sharedPost.images.length > 0) {
      const sortedImages = sharedPost.images.sort((a, b) => a.Order - b.Order);
      return getFullUrl(sortedImages[0].Url);
    }
    return null;
  };

  const firstImage = getFirstImage();

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.9}>
      <View style={styles.urlPreviewCard}>
        {/* Header with link icon */}
        <View style={styles.cardHeader}>
          <View style={styles.linkIconContainer}>
            {/* ✅ Icon khác nhau cho video vs post */}
            <Ionicons 
              name={sharedPost.postType === 'video' ? 'play-outline' : 'link-outline'} 
              size={14} 
              color="#65676B" 
            />
          </View>
          <Text style={styles.linkLabel}>
            {sharedPost.postType === 'video' ? 'Video được chia sẻ' : 'Bài viết được chia sẻ'}
          </Text>
        </View>

        {/* Main content area */}
        <View style={styles.cardContent}>
          {/* Left: Post/Video thumbnail */}
          <View style={styles.thumbnailContainer}>
            {firstImage ? (
              <View style={styles.thumbnailWrapper}>
                <Image 
                  source={{ uri: firstImage }} 
                  style={styles.thumbnail} 
                  resizeMode="cover"
                  onError={(error) => {
                    console.log('❌ Image load error:', error.nativeEvent.error);
                    console.log('❌ Failed image URL:', firstImage);
                  }}
                  onLoad={() => {
                    console.log('✅ Image loaded successfully:', firstImage);
                  }}
                />
                {/* ✅ Play icon overlay for videos */}
                {sharedPost.postType === 'video' && (
                  <View style={styles.playOverlay}>
                    <Ionicons name="play" size={20} color="#fff" />
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.placeholderThumbnail}>
                {/* ✅ Icon khác nhau cho video vs post */}
                <Ionicons 
                  name={sharedPost.postType === 'video' ? 'videocam-outline' : 'image-outline'} 
                  size={24} 
                  color="#BDC3C7" 
                />
              </View>
            )}
            {sharedPost.images && sharedPost.images.length > 1 && (
              <View style={styles.imageCountBadge}>
                <Text style={styles.imageCountText}>+{sharedPost.images.length - 1}</Text>
              </View>
            )}
          </View>

          {/* Right: Post info */}
          <View style={styles.postInfo}>
            <Text style={styles.postTitle} numberOfLines={2}>
              {sharedPost.title}
            </Text>
            
            <View style={styles.authorSection}>
              {sharedPost.avatar ? (
                <Image 
                  source={{ uri: getFullUrl(sharedPost.avatar) }}
                  style={styles.authorAvatar}
                  onError={(error) => {
                    console.log('❌ Avatar load error:', error.nativeEvent.error);
                    console.log('❌ Failed avatar URL:', getFullUrl(sharedPost.avatar));
                  }}
                  onLoad={() => {
                    console.log('✅ Avatar loaded successfully:', getFullUrl(sharedPost.avatar));
                  }}
                />
              ) : (
                <View style={[styles.authorAvatar, styles.avatarFallback]}>
                  <Text style={styles.avatarFallbackText}>
                    {sharedPost.author.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <Text style={styles.authorName} numberOfLines={1}>Bởi {sharedPost.author}</Text>
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.cardFooter}>
          <View style={styles.actionHint}>
            <Ionicons name="eye-outline" size={14} color="#4CAF50" />
            <Text style={styles.actionText}>Nhấn để xem chi tiết</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#4CAF50" />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
    marginHorizontal: 2,
  },
  urlPreviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4E6EA',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F8F9FA',
    borderBottomWidth: 1,
    borderBottomColor: '#E4E6EA',
  },
  linkIconContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E4E6EA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  linkLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#65676B',
  },
  cardContent: {
    flexDirection: 'row',
    padding: 12,
    alignItems: 'flex-start',
  },
  thumbnailContainer: {
    position: 'relative',
    marginRight: 12,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#F0F2F5',
  },
  placeholderThumbnail: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#F0F2F5',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E4E6EA',
    borderStyle: 'dashed',
  },
  thumbnailWrapper: {
    position: 'relative',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
  },
  imageCountBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#4CAF50',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: 'center',
  },
  imageCountText: {
    fontSize: 10,
    fontWeight: '600',
    color: 'white',
  },
  postInfo: {
    flex: 1,
    justifyContent: 'space-between',
    minHeight: 80,
  },
  postTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1D2129',
    lineHeight: 18,
    marginBottom: 8,
  },
  authorSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 'auto',
  },
  authorAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginRight: 6,
    backgroundColor: '#F0F2F5',
  },
  avatarFallback: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
  },
  avatarFallbackText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  authorName: {
    fontSize: 12,
    color: '#65676B',
    fontWeight: '500',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F8F9FA',
    borderTopWidth: 1,
    borderTopColor: '#E4E6EA',
  },
  actionHint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '500',
    marginLeft: 6,
  },
});

export default SharedPostItem;
