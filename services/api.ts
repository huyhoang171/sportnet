import axios from 'axios';

// --- CẤU HÌNH QUAN TRỌNG ---

// THAY ĐỔI ĐỊA CHỈ NÀY CHO PHÙ HỢP VỚI MÁY CỦA BẠN
// 1. Nếu chạy giả lập Android trên cùng máy: Dùng 'http://10.0.2.2:3000'
// 2. Nếu chạy giả lập iOS trên cùng máy: Dùng 'http://localhost:3000'
// 3. Nếu chạy trên điện thoại thật (cùng mạng WiFi): Dùng địa chỉ IP của máy tính
//    Ví dụ: 'http://192.168.1.61:3000'
const API_URL = 'http://192.168.1.61:3000'; // <-- GIỮ NGUYÊN HOẶC THAY ĐỔI THEO HƯỚNG DẪN TRÊN

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- CÁC HÀM GỌI API ---

/**
 * Lấy danh sách TẤT CẢ các khu sân để hiển thị ở màn hình booking chính.
 * Trả về một mảng các SportField.
 */
export const getSportFields = () => {
  // SỬA ĐỔI CHÍNH: Gọi API endpoint thật sự
  return apiClient.get('/sport-fields'); 
};

/**
 * Lấy lịch trống của một khu sân cụ thể trong một ngày.
 * @param sportFieldId ID của khu sân (ví dụ: 1 cho "Nana Pickleball")
 * @param date Chuỗi ngày tháng theo định dạng "YYYY-MM-DD"
 * @returns Mảng các slot đã bị đặt.
 */
export const getAvailability = (sportFieldId: number, date: string) => {
  return apiClient.get(`/booking/availability?sportFieldId=${sportFieldId}&date=${date}`);
};

/**
 * Tạo một lượt đặt sân mới.
 * @param data Dữ liệu booking từ frontend
 * @returns Thông tin booking đã được tạo thành công.
 */
export const createBooking = (data: { userId: number; slots: { courtId: number; startTime: string }[] }) => {
  // Endpoint này đã đúng từ trước
  return apiClient.post('/booking', data);
};


// --- CÁC API KHÁC BẠN CÓ THỂ CẦN SAU NÀY ---

/**
 * Lấy lịch sử đặt sân của một người dùng.
 * @param userId ID của người dùng
 */
export const getBookingHistory = (userId: number) => {
    return apiClient.get(`/booking/history/${userId}`);
};


// LƯU Ý: Đã xóa MOCK_SPORT_FIELDS vì không cần thiết nữa.