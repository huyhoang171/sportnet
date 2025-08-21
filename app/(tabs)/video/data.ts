export type VideoItem = {
  id: string;
  user: {
    name: string;
    // require(...) trả về number cho ảnh bundler
    avatar: any;
    verified: boolean;
  };
  description: string;
  likes: string;
  comments: string;
  shares: string;
  // local video asset (require) => any
  videoUrl: any;
  thumbnail?: string;
  // thêm trường hashtag
  hashtag?: string;
};

export const mockVideos: VideoItem[] = [
  {
    id: '1',
    user: {
      name: 'Cristiano Ronaldo',
      avatar: require('../../../assets/images/ronaldo.jpg'),
      verified: true,
    },
    description: 'Món nợ phải trả',
    // thêm hashtag
    hashtag: '#football #revenge',
    likes: '12.5K',
    comments: '1.2K',
    shares: '500',
    videoUrl: require("../../../assets/videos/Ronaldo’s Revenge.mp4"),
    thumbnail: 'https://via.placeholder.com/400x600',
  },
  {
    id: '2',
    user: {
      name: 'Paul Pogba',
      avatar: require('../../../assets/images/pogba.jpg'),
      verified: true,
    },
    description: 'Tôi mến anh ấy ',
    hashtag: '#highlight #love #football',
    likes: '8.9K',
    comments: '856',
    shares: '234',
    videoUrl: require('../../../assets/videos/Pogba Might Hate Maguire.mp4'),
    thumbnail: 'https://via.placeholder.com/400x600',
  },
  {
    id: '3',
    user: {
      name: 'Neymar Jr',
      avatar: require('../../../assets/images/neymar.jpg'),
      verified: true,
    },
    description: 'Vài đường cơ bản ',
    hashtag: '#football #skills',
    likes: '15.7K',
    comments: '2.1K',
    shares: '890',
    videoUrl: require('../../../assets/videos/Prime Neymar Skills.mp4'),
    thumbnail: 'https://via.placeholder.com/400x600',
  },
];

// Default export to silence Next.js route warning (no UI component here)
export default null;