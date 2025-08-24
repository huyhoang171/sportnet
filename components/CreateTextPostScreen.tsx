import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
    Alert,
    Image,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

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

export default function CreateTextPostScreen({ 
  onClose, 
  onPublish 
}: CreateTextPostScreenProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [location, setLocation] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedImages, setSelectedImages] = useState<string[]>([
    'https://images.unsplash.com/photo-1574629810360-7efbbe195018?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80',
    'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80'
  ]);

  const topicOptions = [
    { id: 'find-friends', label: 'Tìm bạn', icon: 'people-outline' },
    { id: 'tournament', label: 'Giải đấu', icon: 'trophy-outline' },
    { id: 'recruitment', label: 'Tuyển thành viên', icon: 'person-add-outline' }
  ];

  const predefinedTags = [
    'Bóng đá', 'Basketball', 'Tennis', 'Cầu lông',
    'Pickleball', 'Bóng chuyền', 'Bóng bàn'
  ];

  const sampleImages = [
    'https://images.unsplash.com/photo-1574629810360-7efbbe195018?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80',
    'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80',
    'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80',
    'https://images.unsplash.com/photo-1593786481097-1c9b1e6b6a6c?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&q=80'
  ];

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter(t => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const toggleImage = (image: string) => {
    if (selectedImages.includes(image)) {
      setSelectedImages(selectedImages.filter(img => img !== image));
    } else {
      setSelectedImages([...selectedImages, image]);
    }
  };

  const handlePublish = () => {
    if (!title.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tiêu đề bài viết');
      return;
    }

    onPublish({
      title: title.trim(),
      content: content.trim(),
      location: location.trim(),
      isPublic,
      tags: selectedTags,
      images: selectedImages,
      topic: selectedTopic
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#4CAF50" barStyle="light-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tạo bài viết</Text>
        <View style={styles.placeholder} />
      </View>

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
          <View style={styles.imageGrid}>
            {sampleImages.map((image, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.imageItem,
                  selectedImages.includes(image) && styles.selectedImage
                ]}
                onPress={() => toggleImage(image)}
              >
                <Image source={{ uri: image }} style={styles.image} />
                {selectedImages.includes(image) && (
                  <View style={styles.selectedOverlay}>
                    <Ionicons name="checkmark-circle" size={24} color="white" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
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
            onPress={() => setIsPublic(true)}
          >
            <View style={styles.privacyContent}>
              <Text style={styles.privacyTitle}>Công khai</Text>
              <Text style={styles.privacyDescription}>Mọi người có thể xem</Text>
            </View>
            <View style={[styles.radio, isPublic && styles.radioSelected]} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.privacyOption}
            onPress={() => setIsPublic(false)}
          >
            <View style={styles.privacyContent}>
              <Text style={styles.privacyTitle}>Bạn bè</Text>
              <Text style={styles.privacyDescription}>Chỉ bạn bè có thể xem</Text>
            </View>
            <View style={[styles.radio, !isPublic && styles.radioSelected]} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.privacyOption}>
            <View style={styles.privacyContent}>
              <Text style={styles.privacyTitle}>Riêng tư</Text>
              <Text style={styles.privacyDescription}>Chỉ mình tôi có thể xem</Text>
            </View>
            <View style={styles.radio} />
          </TouchableOpacity>
        </View>

        {/* Spacer for button */}
        <View style={styles.spacer} />
      </ScrollView>

      {/* Publish Button */}
      <View style={styles.publishContainer}>
        <TouchableOpacity style={styles.publishButton} onPress={handlePublish}>
          <Text style={styles.publishButtonText}>Đăng</Text>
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
    backgroundColor: '#4CAF50',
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
    backgroundColor: '#4CAF50',
    borderRadius: 25,
    paddingVertical: 16,
    alignItems: 'center',
  },
  publishButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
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
});
