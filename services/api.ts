import axios from 'axios';
import type { VietqrSettings } from './api.service';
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

// --- OWNER LOOKUP HELPERS (best-effort, backend may vary) ---
// Try to resolve ownerId by fieldId using common endpoints. Gracefully fallback to null.
export const getOwnerIdByField = async (fieldId: number): Promise<number | null> => {
  try {
    // Prefer a dedicated endpoint if backend provides one
    const res = await apiClient.get(`/booking/owner-by-field/${fieldId}`);
    const d = res.data;
    const ownerId = d?.ownerId ?? d?.OwnerId ?? d?.data?.ownerId ?? d?.data?.OwnerId;
    return typeof ownerId === 'number' ? ownerId : (ownerId ? Number(ownerId) : null);
  } catch {
    try {
      // Alternative: some backends expose sport-field detail including owner
      // Try multiple common patterns
      const endpoints = [
        `/sport-fields/${fieldId}`,
        `/sport-field/${fieldId}`,
        `/booking/field/${fieldId}`
      ];
      for (const ep of endpoints) {
        try {
          const res2 = await apiClient.get(ep);
          const d2 = res2.data?.data ?? res2.data;
          const oid = d2?.ownerId ?? d2?.OwnerId ?? d2?.owner_id ?? d2?.Owner_id ?? d2?.Id_owner ?? d2?.Id_account;
          if (oid != null && oid !== undefined && String(oid).trim() !== '') {
            return typeof oid === 'number' ? oid : Number(oid);
          }
        } catch {
          // try next
        }
      }
      return null;
    } catch {
      return null;
    }
  }
};

export const getOwnerIdByCourt = async (courtId: number): Promise<number | null> => {
  try {
    const res = await apiClient.get(`/booking/owner-by-court/${courtId}`);
    const d = res.data;
    const ownerId = d?.ownerId ?? d?.OwnerId ?? d?.data?.ownerId ?? d?.data?.OwnerId;
    return typeof ownerId === 'number' ? ownerId : (ownerId ? Number(ownerId) : null);
  } catch {
    try {
      const endpoints = [
        `/courts/${courtId}`,
        `/court/${courtId}`
      ];
      for (const ep of endpoints) {
        try {
          const res2 = await apiClient.get(ep);
          const d2 = res2.data?.data ?? res2.data;
          // try nested field ownership too
          const oid = d2?.ownerId ?? d2?.OwnerId ?? d2?.owner_id ?? d2?.Owner_id ?? d2?.field?.ownerId ?? d2?.Field?.OwnerId;
          if (oid != null && oid !== undefined && String(oid).trim() !== '') {
            return typeof oid === 'number' ? oid : Number(oid);
          }
        } catch {
          // try next
        }
      }
      return null;
    } catch {
      return null;
    }
  }
};

// --- VIETQR BUILDERS ---
// Build a VietQR image URL (hosted by img.vietqr.io). Template defaults to compact2.
export const buildVietQrImageUrl = (opts: {
  bankCode: string;
  accountNumber: string;
  accountName?: string;
  amount?: number; // VND
  addInfo?: string;
  template?: 'compact' | 'compact2' | 'medium' | 'qronly';
}): string => {
  const { bankCode, accountNumber } = opts;
  const template = opts.template || 'compact2';
  const base = `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNumber)}-${template}.jpg`;
  const q: string[] = [];
  if (typeof opts.amount === 'number' && isFinite(opts.amount) && opts.amount > 0) q.push(`amount=${Math.round(opts.amount)}`);
  if (opts.addInfo) q.push(`addInfo=${encodeURIComponent(opts.addInfo)}`);
  if (opts.accountName) q.push(`accountName=${encodeURIComponent(opts.accountName)}`);
  return q.length ? `${base}?${q.join('&')}` : base;
};

// Build a human-friendly quick link to open a VietQR page (not required but nice to have)
export const buildVietQrQuickLink = (opts: {
  bankCode: string;
  accountNumber: string;
  amount?: number;
  addInfo?: string;
  accountName?: string;
}): string => {
  // Many providers exist; use a generic public viewer link pattern
  const base = `https://vietqr.co/${encodeURIComponent(opts.bankCode)}/${encodeURIComponent(opts.accountNumber)}`;
  const q: string[] = [];
  if (typeof opts.amount === 'number' && isFinite(opts.amount) && opts.amount > 0) q.push(`amount=${Math.round(opts.amount)}`);
  if (opts.addInfo) q.push(`addInfo=${encodeURIComponent(opts.addInfo)}`);
  if (opts.accountName) q.push(`accountName=${encodeURIComponent(opts.accountName)}`);
  return q.length ? `${base}?${q.join('&')}` : base;
};

// Convenience: from settings + payment context, compute VietQR URLs
export const buildVietQrFromSettings = (
  settings: VietqrSettings,
  amount: number,
  addInfo?: string
): { imageUrl: string; quickLink: string } | null => {
  const anyS = settings as any;
  const bank = anyS.vietqr_bank_code || anyS.bank_code || anyS.bankCode || '';
  const acct = anyS.vietqr_account_number || anyS.account_number || anyS.accountNumber || '';
  const name = anyS.vietqr_account_name || anyS.account_name || anyS.accountName || undefined;
  if (!bank || !acct) return null;
  const imageUrl = buildVietQrImageUrl({ bankCode: bank, accountNumber: acct, accountName: name, amount, addInfo, template: ((anyS.vietqr_template || anyS.template) as any) || 'compact2' });
  const quickLink = buildVietQrQuickLink({ bankCode: bank, accountNumber: acct, amount, addInfo, accountName: name });
  return { imageUrl, quickLink };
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

export const getOwnerPhoneByFieldId = async (sportFieldId: number): Promise<string | null> => {
  try {
    const response = await apiClient.get(`/sport-fields/${sportFieldId}/owner-phone`);
    // Dựa vào controller của bạn, API trả về { success: true, phone: "..." }
    if (response.data && response.data.success) {
      return response.data.phone;
    }
    return null;
  } catch (error) {
    console.error('Lỗi khi lấy SĐT chủ sân:', error);
    return null;
  }
};