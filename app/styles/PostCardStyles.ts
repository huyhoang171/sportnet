import { StyleSheet, Platform } from "react-native";
export const styles = StyleSheet.create({
  postCard: {
    backgroundColor: 'white',
    ...Platform.select({
      ios: {
        borderRadius: 12,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        borderRadius: 12,
        marginBottom: 12,
        elevation: 4, // tăng nhẹ độ nổi để nhìn rõ bóng hơn
        shadowColor: '#000', // chỉ dùng để đảm bảo đồng bộ
        marginHorizontal: -6,
      },
    }),
  },

  postImage: {
    width: '100%',
    height: 200,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  imageContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  imageCountOverlay: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  imageCountText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  viewDetailButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  viewDetailText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },
  postContent: {
    padding: 16,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingRight: 4, // Thêm padding để tránh tràn
  },
  postUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8, // Đảm bảo khoảng cách với phần bên phải
    minWidth: 0, // Cho phép flex item shrink
  },
  userNameContainer: {
    flex: 1,
    minWidth: 0, // Cho phép text truncate
  },
  smallAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    overflow: 'hidden',
    flexShrink: 0, // Avatar không được co lại
  },
  smallAvatarText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  defaultAvatarContainer: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  postUserName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  postTime: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  postTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    lineHeight: 22,
  },
  postTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
    gap: 8,
  },
  tag: {
    backgroundColor: '#e8f5e8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tagText: {
    fontSize: 10,
    color: '#4CAF50',
    fontWeight: '500',
  },
  // Môn thể thao tag
  sportTag: {
    backgroundColor: '#FFEBEE',
    borderWidth: 1,
    borderColor: '#FF5722',
  },
  sportTagText: {
    color: '#FF5722',
  },
  // Topic tag  
  topicTag: {
    backgroundColor: '#E3F2FD',
    borderWidth: 1,
    borderColor: '#2196F3',
  },
  topicTagText: {
    color: '#2196F3',
  },
  // Location tag
  locationTag: {
    backgroundColor: '#F3E5F5',
    borderWidth: 1,
    borderColor: '#9C27B0',
  },
  locationTagText: {
    color: '#9C27B0',
  },
  postStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 14,
    color: '#666',
  },
  saveButton: {
    padding: 4,
  },
  // Grid Layout Styles
  twoImageGrid: {
    flexDirection: 'row',
    gap: 2,
    borderRadius: 12,
    overflow: 'hidden',
  },
  halfImageContainer: {
    flex: 1,
  },
  halfImage: {
    width: '100%',
    height: 120,
  },
  threeImageGrid: {
    flexDirection: 'row',
    gap: 2,
    height: 120,
    borderRadius: 12,
    overflow: 'hidden',
  },
  mainImageContainer: {
    flex: 2,
  },
  mainImage: {
    width: '100%',
    height: '100%',
  },
  sideImagesContainer: {
    flex: 1,
    gap: 2,
  },
  sideImageContainer: {
    flex: 1,
  },
  sideImage: {
    width: '100%',
    height: '100%',
  },
  fourImageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
  },
  quarterImageContainer: {
    width: '49.5%',
    height: '49.5%',
    position: 'relative',
  },
  quarterImage: {
    width: '100%',
    height: '100%',
  },
  moreImagesOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moreImagesText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
