// URL Helper utilities for handling backend URL changes
import { API_BASE_URL } from '@/services/api.service';

export const getImageUrl = (imagePath: string | null | undefined): string => {
    if (!imagePath) {
        return 'https://i.pravatar.cc/150?img=1'; // Default avatar
    }
    
    // If already a full URL, check if it's old ngrok URL and convert
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
        // Convert old ngrok URLs to new localhost
        if (imagePath.includes('ngrok-free.app') || imagePath.includes('ngrok.app')) {
            // Extract the path part and use new base URL
            const pathMatch = imagePath.match(/\/uploads\/.*$/);
            if (pathMatch) {
                return `${API_BASE_URL}${pathMatch[0]}`;
            }
        }
        return imagePath;
    }
    
    // If relative path, prepend current base URL
    return `${API_BASE_URL}${imagePath}`;
};

export const getAvatarUrl = (avatarPath: string | null | undefined): string => {
    return getImageUrl(avatarPath);
};

export const getPostImageUrl = (imagePath: string | null | undefined): string => {
    return getImageUrl(imagePath);
};
