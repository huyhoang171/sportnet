import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

interface CreatePostScreenProps {
  onClose: () => void;
  onCreateTextPost: () => void;
  onCreateVideoPost: () => void;
}

export default function CreatePostScreen({ 
  onClose, 
  onCreateTextPost, 
  onCreateVideoPost 
}: CreatePostScreenProps) {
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

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.questionText}>Bạn muốn tạo gì?</Text>
        
        {/* Text Post Option */}
        <TouchableOpacity style={styles.optionCard} onPress={onCreateTextPost}>
          <View style={styles.iconContainer}>
            <Ionicons name="document-text" size={32} color="#4CAF50" />
          </View>
          <View style={styles.optionContent}>
            <Text style={styles.optionTitle}>Bài viết thường</Text>
            <Text style={styles.optionDescription}>
              Chia sẻ hoạt động, cảm xúc, chia sẻ với cộng đồng
            </Text>
          </View>
        </TouchableOpacity>

        {/* Video Post Option */}
        <TouchableOpacity style={styles.optionCard} onPress={onCreateVideoPost}>
          <View style={[styles.iconContainer, styles.videoIcon]}>
            <Ionicons name="videocam" size={32} color="white" />
          </View>
          <View style={styles.optionContent}>
            <Text style={styles.optionTitle}>Video/Reels</Text>
            <Text style={styles.optionDescription}>
              Tạo video ngắn để chia sẻ kỹ năng và hoạt động thể thao
            </Text>
          </View>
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
    width: 40, // Same width as back button for centering
  },
  content: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  questionText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 40,
  },
  optionCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: '#e8f5e8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  videoIcon: {
    backgroundColor: '#9C27B0', // Purple background for video
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 6,
  },
  optionDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
});
