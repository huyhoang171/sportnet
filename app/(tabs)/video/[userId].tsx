import UserProfileScreen from '@/components/UserProfileScreen';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import * as apivideo from '../../../services/apivideo';
import cacheService from '../../../services/cache.service';

export default function UserProfileVideos() {
  const params = useLocalSearchParams();
  const router = useRouter();
  
  const userId = String(params.userId || params.userId?.toString?.());
  const name = String(params.name || 'Người dùng');
  const avatar = params.avatar ? String(params.avatar) : undefined;

  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showProfile, setShowProfile] = useState(false);

  useEffect(() => {
    const loadUserProfile = async () => {
      setLoading(true);
      try {
        // Get current user for requester ID
        const me = await cacheService.getUserData();
        const requesterId = me?.id != null ? Number(me.id) : undefined;
        
        // Get target user profile
        const targetUid = Number(userId) || undefined;
        const prof = await apivideo.getUserProfile(targetUid ?? userId, requesterId);
        
        if (prof) {
          // Transform to UserProfileScreen format
          const transformedUser = {
            Id: prof.id || Number(userId),
            Fullname: prof.name || name,
            User_name: prof.name || name,
            Avatar: prof.avatar || avatar,
            Story: prof.story || '',
            _count: {
              posts: prof.videos?.length || 0,
              followers: prof.followerCount || 0,
              following: prof.followingCount || 0,
            },
          };
          
          setUserProfile(transformedUser);
          setShowProfile(true);
        } else {
          // Fallback: create user object from route params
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
          setShowProfile(true);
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
        setShowProfile(true);
      } finally {
        setLoading(false);
      }
    };

    loadUserProfile();
  }, [userId, name, avatar]);

  const handleClose = () => {
    setShowProfile(false);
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
      visible={showProfile}
      onClose={handleClose}
      user={userProfile}
      defaultTab="video" // ✅ Mặc định hiển thị tab video
    />
  );
}


