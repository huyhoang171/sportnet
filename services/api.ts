import axios from 'axios';
import { API_BASE_URL } from './api.service';
// --- CẤU HÌNH QUAN TRỌNG ---

// THAY ĐỔI ĐỊA CHỈ NÀY CHO PHÙ HỢP VỚI MÁY CỦA BẠN
// 1. Nếu chạy giả lập Android trên cùng máy: Dùng 'http://10.0.2.2:3000'
// 2. Nếu chạy giả lập iOS trên cùng máy: Dùng 'http://localhost:3000'
// 3. Nếu chạy trên điện thoại thật (cùng mạng WiFi): Dùng địa chỉ IP của máy tính
//    Ví dụ: 'http://192.168.1.61:3000'

const apiClient = axios.create({
  baseURL: API_BASE_URL,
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

// --- BOOKING QR PAYMENT LOOKUP APIS ---
// Helper to convert possibly-relative URL to absolute using API_BASE_URL
const toAbsoluteUrl = (u?: string | null): string | null => {
  if (!u || typeof u !== 'string') return null;
  const trimmedBase = API_BASE_URL.replace(/\/$/, '');
  if (u.startsWith('http://') || u.startsWith('https://')) return u;
  const path = u.startsWith('/') ? u : `/${u}`;
  return `${trimmedBase}${path}`;
};

// Try to extract a QR URL from various server shapes
const extractQrUrl = (data: any): string | null => {
  if (!data) return null;
  // common shapes: { success, qrUrl }, { data: { qrUrl } }, { qr_payment }, string
  const candidate =
    data.qrUrl ??
    data.qrurl ??
    data.qr_payment ??
    data.qr ??
    data?.data?.qrUrl ??
    data?.data?.qr_payment ??
    (typeof data === 'string' ? data : null);
  return toAbsoluteUrl(candidate ?? null);
};

export const getOwnerQrPayment = async (ownerId: number): Promise<string | null> => {
  try {
    const res = await apiClient.get('/booking/qr-payment', { params: { ownerId } });
    return extractQrUrl(res.data);
  } catch (e) {
    return null;
  }
};

export const getQrByField = async (fieldId: number): Promise<string | null> => {
  try {
    const res = await apiClient.get(`/booking/qr-by-field/${fieldId}`);
    return extractQrUrl(res.data);
  } catch (e) {
    return null;
  }
};

export const getQrByCourt = async (courtId: number): Promise<string | null> => {
  try {
    const res = await apiClient.get(`/booking/qr-by-court/${courtId}`);
    return extractQrUrl(res.data);
  } catch (e) {
    return null;
  }
};

/**
 * @deprecated Use createBookingWithProof for payments screen. This function does not handle file uploads.
 */
export const createBooking = (data: { userId: number; slots: { courtId: number; startTime: string }[] }) => {
  return apiClient.post('/booking', data);
};

/**
 * Tạo một lượt đặt sân mới KÈM THEO MINH CHỨNG THANH TOÁN.
 * @param bookingData Dữ liệu đặt sân (userId, slots)
 * @param paymentProofUri URI của tệp ảnh minh chứng
 * @returns Thông tin booking đã được tạo thành công.
 */
export const createBookingWithProof = (
  bookingData: { userId: number; slots: { courtId: number; startTime: string }[]; note?: string },
  paymentProofUri: string,
) => {
  const formData = new FormData();

  // 1. Thêm dữ liệu đặt sân vào FormData dưới dạng chuỗi JSON
  // Backend sẽ cần parse chuỗi này
  formData.append('createBookingDto', JSON.stringify(bookingData));

  // 2. Thêm tệp ảnh vào FormData
  const uriParts = paymentProofUri.split('/');
  const fileName = uriParts[uriParts.length - 1];
  
  const file = {
    uri: paymentProofUri,
    name: fileName,
    type: `image/${fileName.split('.').pop()}`,
  };

  // TypeScript có thể không nhận diện đúng kiểu của `file` trong append
  // nên chúng ta ép kiểu nó thành `any`
  formData.append('file', file as any);

  // 3. Gửi request với header 'multipart/form-data'
  return apiClient.post('/booking', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};


// --- CÁC API KHÁC BẠN CÓ THỂ CẦN SAU NÀY ---

/**
 * Lấy lịch sử đặt sân của một người dùng.
 * @param userId ID của người dùng
 */
export const getBookingHistory = (userId: number) => {
    return apiClient.get(`/booking/history/${userId}`);
};

// LƯU Ý: Đã xóa các hàm upload không cần thiết và MOCK_SPORT_FIELDS.