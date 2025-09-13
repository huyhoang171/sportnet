export type VideoItem = {
  id: string;
  user: {
    name: string;
    // require(...) trả về number cho ảnh bundler
    avatar: any;
    verified: boolean;
    // optional uploader id for follow API
    id?: number | string;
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

// export const mockVideos: VideoItem[] = [
//   {
//     id: '1',
//     user: {
//       name: 'Cristiano Ronaldo',
//       avatar: require('../../../assets/images/ronaldo.jpg'),
//       verified: true,
//     },
//     description: 'Món nợ phải trả',
//     // thêm hashtag
//     hashtag: '#football #revenge',
//     likes: '12.5K',
//     comments: '1.2K',
//     shares: '500',
//   videoUrl: require("../../../assets/videos/Ronaldo’s Revenge.mp4"),
//   thumbnail: require('../../../assets/images/ronaldo.jpg'),
//   },
//   {
//     id: '2',
//     user: {
//       name: 'Paul Pogba',
//       avatar: require('../../../assets/images/pogba.jpg'),
//       verified: true,
//     },
//     description: 'Tôi mến anh ấy ',
//     hashtag: '#highlight #love #football',
//     likes: '8.9K',
//     comments: '856',
//     shares: '234',
//   videoUrl: require('../../../assets/videos/Pogba Might Hate Maguire.mp4'),
//   thumbnail: require('../../../assets/images/ronaldo.jpg'),
//   },
//   {
//     id: '3',
//     user: {
//       name: 'Neymar Jr',
//       avatar: require('../../../assets/images/neymar.jpg'),
//       verified: true,
//     },
//     description: 'Vài đường cơ bản ',
//     hashtag: '#football #skills',
//     likes: '15.7K',
//     comments: '2.1K',
//     shares: '890',
//     videoUrl: require('../../../assets/videos/Prime Neymar Skills.mp4'),
//     thumbnail:require('../../../assets/images/ronaldo.jpg') ,
//   },
// ];

// Default export to silence Next.js route warning (no UI component here)
export default null;

// Thêm định nghĩa comment và mockComments
export type CommentItem = {
  id: string;
  // mới: videoId để biết comment thuộc video nào
  videoId: string;
  user: {
    name: string;
    avatar: any;
    verified: boolean;
  };
  content: string;
  likes?: string;
  timeAgo?: string;
  // replies giữ nguyên nhưng mẫu phản hồi nhanh (quick-reply) đã bị loại bỏ ở UI
  replies?: CommentItem[];
};

// export const mockComments: CommentItem[] = [
//   {
//     id: 'c1',
//     videoId: '1',
//     user: {
//       name: 'Fan A',
//       avatar: require('../../../assets/images/ronaldo.jpg'),
//       verified: false,
//     },
//     content: 'Tuyệt vời! Không thể tin được màn trình diễn này.',
//     likes: '1.2K',
//     timeAgo: '2h',
//   },
//   {
//     id: 'c2',
//     videoId: '1',
//     user: {
//       name: 'Fan B',
//       avatar: require('../../../assets/images/pogba.jpg'),
//       verified: false,
//     },
//     content: 'Đỉnh cao kỹ thuật!',
//     likes: '850',
//     timeAgo: '3h',
//     replies: [
//       {
//         id: 'c2r1',
//         videoId: '1',
//         user: {
//           name: 'Moderator',
//           avatar: require('../../../assets/images/neymar.jpg'),
//           verified: true,
//         },
//         content: 'Cảm ơn bạn đã chia sẻ!',
//         likes: '120',
//         timeAgo: '2h',
//       },
//     ],
//   },
//   {
//     id: 'c3',
//     videoId: '1',
//     user: {
//       name: 'Fan C',
//       avatar: require('../../../assets/images/neymar.jpg'),
//       verified: false,
//     },
//     content: 'Ai biết link highlight không?',
//     likes: '90',
//     timeAgo: '1d',
//   },
//   {
//     id: 'c4',
//     videoId: '1',
//     user: {
//       name: 'Fan B',
//       avatar: require('../../../assets/images/pogba.jpg'),
//       verified: false,
//     },
//     content: 'Trả thù ngọt ngào!',
//     likes: '1.2K',
//     timeAgo: '2h',
//   },
//   {
//     id: 'c5',
//     videoId: '1',
//     user: {
//       name: 'Fan B',
//       avatar: require('../../../assets/images/pogba.jpg'),
//       verified: false,
//     },
//     content: 'Trả thù ngọt ngào!',
//     likes: '1.2K',
//     timeAgo: '2h',
//   },
//   {
//     id: 'c6',
//     videoId: '1',
//     user: {
//       name: 'Fan B',
//       avatar: require('../../../assets/images/pogba.jpg'),
//       verified: false,
//     },
//     content: 'Trả thù ngọt ngào!',
//     likes: '1.2K',
//     timeAgo: '2h',
//   },
//   {
//     id: 'c7',
//     videoId: '1',
//     user: {
//       name: 'Fan B',
//       avatar: require('../../../assets/images/pogba.jpg'),
//       verified: false,
//     },
//     content: 'Trả thù ngọt ngào!',
//     likes: '1.2K',
//     timeAgo: '2h',
//   },
//   {
//     id: 'c8',
//     videoId: '1',
//     user: {
//       name: 'Fan B',
//       avatar: require('../../../assets/images/pogba.jpg'),
//       verified: false,
//     },
//     content: 'Trả thù ngọt ngào!',
//     likes: '1.2K',
//     timeAgo: '2h',
//   },
// ];