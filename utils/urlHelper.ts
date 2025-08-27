// URL Helper utilities for handling backend URL changes
const CURRENT_BASE_URL = 'http://10.10.30.197:3000'; // ✅ Sync with api.service.ts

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
                return `${CURRENT_BASE_URL}${pathMatch[0]}`;
            }
        }
        return imagePath;
    }
    
    // If relative path, prepend current base URL
    return `${CURRENT_BASE_URL}${imagePath}`;
};

export const getAvatarUrl = (avatarPath: string | null | undefined): string => {
    return getImageUrl(avatarPath);
};

export const getPostImageUrl = (imagePath: string | null | undefined): string => {
    return getImageUrl(imagePath);
};
