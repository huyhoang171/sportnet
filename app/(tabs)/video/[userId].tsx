import UserProfileScreen from '@/components/UserProfileScreen';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import * as apivideo from '../../../services/apivideo';
import { getUserProfileSimple } from '../../../services/api.service';
import cacheService from '../../../services/cache.service';

export default function UserProfileVideos() {
  const params = useLocalSearchParams();
  const router = useRouter();
  
  const userId = String(params.userId || params.userId?.toString?.());
  const name = String(params.name || 'Người dùng');
  const avatar = params.avatar ? String(params.avatar) : undefined;

  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    const loadUserProfile = async () => {
      setLoading(true);
      try {
        // Get current user for requester ID
        const me = await cacheService.getUserData();
        const requesterId = me?.id != null ? Number(me.id) : undefined;
        
        const targetUid = Number(userId);
        
        // ✅ Use getUserProfileSimple to get complete post count (image + video)
        const profileResponse = await getUserProfileSimple(targetUid);
        
        if (profileResponse.success && profileResponse.data) {
          const profileData = profileResponse.data;
          
          // Transform to UserProfileScreen format
          const transformedUser = {
            Id: profileData.Id || targetUid,
            Fullname: profileData.Fullname || name,
            User_name: profileData.User_name || name,
            Avatar: profileData.Avatar || avatar,
            Story: profileData.Story || '',
            _count: {
              posts: profileData._count?.posts || 0, // ✅ Now includes both image and video posts
              followers: profileData._count?.followers || 0,
              following: profileData._count?.following || 0,
            },
          };
          
          console.log('📊 [VideoUserProfile] Complete user profile:', transformedUser);
          setUserProfile(transformedUser);
        } else {
          // Fallback: create user object from route params
          const fallbackUser = {
            Id: targetUid,
            Fullname: name,
            User_name: name,
            Avatar: avatar,
            Story: '',
            _count: {
              posts: 0,
              followers: 0,
              following: 0,
            },
          };
          
          setUserProfile(fallbackUser);
        }
      } catch (error) {
        console.error('Error loading user profile:', error);
        
        // Show fallback profile even on error
        const fallbackUser = {
          Id: Number(userId),
          Fullname: name,
          User_name: name,
          Avatar: avatar,
          Story: '',
          _count: {
            posts: 0,
            followers: 0,
            following: 0,
          },
        };
        
        setUserProfile(fallbackUser);
      } finally {
        setLoading(false);
      }
    };

    loadUserProfile();
  }, [userId, name, avatar]);

  const handleClose = () => {
    router.push('/(tabs)/video');
  };

  if (loading || !userProfile) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f4f7f5' }}>
        <ActivityIndicator size="large" color="#6bbe92" />
      </View>
    );
  }

  return (
    <UserProfileScreen
      visible={true}
      onClose={handleClose}
      user={userProfile}
      defaultTab="video" // ✅ Mặc định hiển thị tab video
    />
  );
}


