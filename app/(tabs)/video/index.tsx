import { useColorScheme } from '@/hooks/useColorScheme';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useVideoLogic } from './useVideoLogic';

// Mock data cho video
const mockVideos = [
  {
    id: '1',
    user: {
      name: 'Nguyễn Văn A',
      avatar: 'https://via.placeholder.com/50x50',
      verified: true,
    },
    description: 'Kỹ thuật đá bóng cơ bản #football #soccer #tutorial',
    likes: '12.5K',
    comments: '1.2K',
    shares: '500',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    thumbnail: 'https://via.placeholder.com/400x600',
  },
  {
    id: '2',
    user: {
      name: 'Trần Thị B',
      avatar: 'https://via.placeholder.com/50x50',
      verified: false,
    },
    description: 'Highlight trận đấu hôm qua! 🔥⚽ #highlight #football',
    likes: '8.9K',
    comments: '856',
    shares: '234',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    thumbnail: 'https://via.placeholder.com/400x600',
  },
  {
    id: '3',
    user: {
      name: 'Lê Văn C',
      avatar: 'https://via.placeholder.com/50x50',
      verified: true,
    },
    description: 'Hướng dẫn sút penalty chuẩn xác #penalty #football #training',
    likes: '15.7K',
    comments: '2.1K',
    shares: '890',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    thumbnail: 'https://via.placeholder.com/400x600',
  },
];

export default function VideoScreen() {
  const colorScheme = useColorScheme();
  const {
    currentVideo,
    currentVideoIndex,
    isLiked,
    isFollowing,
    isPlaying,
    translateY,
    panResponder,
    webViewRef,
    toggleLike,
    toggleFollow,
    togglePlayPause,
    handleUploadPress,
    getVideoHTML,
    onWebViewMessage,
  } = useVideoLogic();

  if (!currentVideo) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Không có video nào</Text>
      </View>
    );
  }

  const videoHTML = getVideoHTML(currentVideo);

  const renderVideoPlayer = () => (
    <View style={styles.videoContainer}>
      <WebView
        key={`video-${currentVideoIndex}`}
        ref={webViewRef}
        source={{ html: videoHTML }}
        style={styles.videoPlayer}
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onMessage={onWebViewMessage}
        onError={(e) => { console.warn('WebView error: ', e.nativeEvent); }}
      />
    </View>
  );

  const renderUserInfo = () => (
    <View style={styles.userInfoContainer}>
      <View style={styles.userRow}>
        <Image
          source={
            typeof currentVideo.user.avatar === 'string'
              ? { uri: currentVideo.user.avatar }
              : currentVideo.user.avatar
          }
          style={styles.userAvatar}
        />
        <View style={styles.userDetails}>
          <View style={styles.userNameRow}>
            <Text style={styles.userName}>{currentVideo.user.name}</Text>
            {currentVideo.user.verified && (
              <Ionicons name="checkmark-circle" size={16} color="#1DA1F2" />
            )}
          </View>
          <TouchableOpacity
            style={[styles.followButton, isFollowing && styles.followingButton]}
            onPress={toggleFollow}
          >
            <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>
              {isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.descriptionContainer}>
        <Text style={styles.description}>{currentVideo.description}</Text>

        {/* hiển thị hashtag màu xanh */}
        {currentVideo.hashtag ? (
          <Text style={styles.hashtagText}>{currentVideo.hashtag}</Text>
        ) : null}
      </View>
    </View>
  );

  const renderActionButtons = () => (
    <View style={styles.actionButtonsContainer}>
      <TouchableOpacity style={styles.actionButton} onPress={toggleLike} activeOpacity={0.8}>
         <View style={[styles.iconCircle, isLiked && styles.iconCircleActive]}>
           <Ionicons
             name={isLiked ? "heart" : "heart-outline"}
             size={26}
             color={isLiked ? "#FF3040" : "white"}
           />
         </View>
         <Text style={styles.actionButtonText}>{currentVideo.likes}</Text>
       </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={() => { console.log('Comment tapped'); }}>
        <View style={styles.iconCircle}>
          <Ionicons name="chatbubble-outline" size={26} color="white" />
        </View>
        <Text style={styles.actionButtonText}>{currentVideo.comments}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={() => { console.log('Share tapped'); }}>
        <View style={styles.iconCircle}>
          <Ionicons name="share-outline" size={24} color="white" />
        </View>
        <Text style={styles.actionButtonText}>{currentVideo.shares}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionButton} onPress={() => { console.log('More tapped'); }}>
        <View style={styles.iconCircle}>
          <Ionicons name="ellipsis-vertical" size={20} color="white" />
        </View>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <Animated.View
        style={[styles.videoWrapper, { transform: [{ translateY }] }]}
        {...panResponder.panHandlers}
      >
        {renderVideoPlayer()}

        <View style={styles.contentOverlay} pointerEvents="box-none">
          <View style={styles.contentContainer}>
            {renderUserInfo()}
            {renderActionButtons()}
          </View>
        </View>

        <TouchableOpacity style={styles.uploadButton} onPress={handleUploadPress} activeOpacity={0.85}>
          <View style={styles.uploadInner}>
            <Ionicons name="add" size={32} color="white" />
          </View>
        </TouchableOpacity>

        <View style={styles.topNavigation}>
          <View style={styles.topNavBlur}>
            <View style={styles.topNavContent}>
              <Text style={styles.topNavTitle}>Video</Text>
              <TouchableOpacity style={styles.searchButton}>
                <Ionicons name="search" size={24} color="white" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  videoWrapper: {
    flex: 1,
    backgroundColor: 'black',
  },
  videoContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: 'black',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
    backgroundColor: 'black',
  },
  contentOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 40,
  },
  userInfoContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingLeft: 20,
    paddingBottom: 20,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  userAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 15,
  },
  userDetails: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  userName: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginRight: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  followButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  followingButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  followButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  followingButtonText: {
    color: 'white',
  },
  descriptionContainer: {
    marginBottom: 20,
  },
  description: {
    color: 'white',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  actionButtonsContainer: {
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingRight: 20,
    paddingBottom: 20,
  },
  actionButton: {
    alignItems: 'center',
    marginBottom: 18,
    borderRadius: 28,
    overflow: 'hidden',
  },
   iconCircle: {
     width: 56,
     height: 56,
     borderRadius: 28,
     backgroundColor: 'rgba(255,255,255,0.08)',
     justifyContent: 'center',
     alignItems: 'center',
     overflow: 'hidden',
     ...Platform.select({
       ios: {
         shadowColor: '#000',
         shadowOffset: { width: 0, height: 2 },
         shadowOpacity: 0.25,
         shadowRadius: 3,
       },
       android: {
         elevation: 0,
       },
     }),
   },
   iconCircleActive: {
     backgroundColor: 'rgba(255,48,64,0.16)',
   },
  actionButtonText: {
    color: 'white',
    fontSize: 12,
    marginTop: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  topNavigation: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  topNavBlur: {
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  topNavContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 15,
  },
  topNavTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  searchButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'white',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 100,
  },
  uploadButton: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  uploadInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  hashtagText: {
    color: '#1E90FF', // màu xanh
    marginTop: 6,
    fontWeight: '600',
    fontSize: 13,
  },
});