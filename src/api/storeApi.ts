import {
  Coupon,
  CourierSettings,
  CustomerReview,
  Order,
  PaymentSettings,
  Product,
  RestockLogEntry,
  SiteSettings,
  StoreBackup,
} from '../types';
import { compressImageToWebp } from '../utils/imageCompression';

export interface PublicStoreData {
  products: Product[];
  coupons: Coupon[];
  reviews: CustomerReview[];
  paymentSettings: PaymentSettings;
  siteSettings: SiteSettings;
}

export interface AdminSession {
  authenticated: boolean;
  initialized: boolean;
}

export interface CourierActionResult {
  ok: boolean;
  trackingCode?: string;
  status?: string;
  deliveryCharge?: number;
  raw?: unknown;
  error?: string;
  deliveryRatio?: number | null;
  cancellationRatio?: number | null;
  volumeBand?: string;
  deliveredCount?: number | null;
  cancelledCount?: number | null;
}

export interface CourierSettingsVerification {
  enabled: boolean;
  hasApiKey: boolean;
  hasSecretKey: boolean;
  defaultWeight: number;
}

export type StoreRecordKind =
  | 'products'
  | 'orders'
  | 'coupons'
  | 'reviews'
  | 'restockLogs'
  | 'paymentSettings'
  | 'siteSettings'
  | 'courierSettings';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...init.headers,
    },
  });
  if (!response.ok) {
    let message = `সার্ভার অনুরোধটি গ্রহণ করেনি (${response.status})।`;
    try {
      const text = await response.text();
      if (text.trim()) {
        try {
          const body = JSON.parse(text) as { error?: string };
          message = body.error || text.trim();
        } catch {
          message = text.trim();
        }
      }
    } catch {
      // Keep the HTTP status message when the server did not return a body.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const storeApi = {
  getPublicStore: () => request<PublicStoreData>('/api/public/store'),
  getAdminSession: () => request<AdminSession>('/api/admin/session'),
  getAdminState: () => request<AdminStoreState>('/api/admin/state'),
  saveCourierSettings: (settings: CourierSettings) =>
    request<CourierSettings>('/api/admin/courier/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  getCourierSettingsVerification: () =>
    request<CourierSettingsVerification>('/api/admin/courier/settings'),
  createSteadfastParcel: (orderId: string) =>
    request<CourierActionResult>('/api/admin/courier/create', {
      method: 'POST',
      body: JSON.stringify({ orderId }),
    }),
  getSteadfastStatus: (trackingCode: string) =>
    request<CourierActionResult>(
      `/api/admin/courier/status/${encodeURIComponent(trackingCode)}`,
    ),
  getSteadfastRate: (district: string, area: string) =>
    request<CourierActionResult>('/api/admin/courier/rate', {
      method: 'POST',
      body: JSON.stringify({ district, area }),
    }),
  getSteadfastFraudScore: (phone: string) =>
    request<CourierActionResult>(
      `/api/admin/courier/fraud/${encodeURIComponent(phone)}`,
    ),
  setupAdmin: (passcode: string, setupToken: string) =>
    request<{ authenticated: boolean }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode, setupToken }),
    }),
  loginAdmin: (passcode: string) =>
    request<{ authenticated: boolean }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  logoutAdmin: () =>
    request<{ authenticated: boolean }>('/api/admin/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  changeAdminPasscode: (current: string, next: string) =>
    request<{ ok: boolean }>('/api/admin/passcode', {
      method: 'PATCH',
      body: JSON.stringify({ current, next }),
    }),
  saveRecord: (kind: StoreRecordKind, id: string, value: unknown) =>
    request<{ ok: boolean }>(
      `/api/admin/records/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(value) },
    ),
  deleteRecord: (kind: StoreRecordKind, id: string) =>
    request<{ ok: boolean }>(
      `/api/admin/records/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
  saveBackup: (backup: Partial<StoreBackup>) =>
    request<{ ok: boolean }>('/api/admin/backup', {
      method: 'PUT',
      body: JSON.stringify(backup),
    }),
  placeOrder: (payload: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    district: string;
    customerNote?: string;
    items: { productId: string; variantLabel: string; quantity: number }[];
    paymentMethod: 'cod' | 'bkash' | 'nagad';
    senderNumber?: string;
    trxId?: string;
    couponCode?: string;
        turnstileToken?: string;
  }) =>
    request<{ order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  trackOrder: (orderId: string, customerPhone: string, turnstileToken?: string) =>
    request<{ order: Order | null }>('/api/orders/track', {
      method: 'POST',
      body: JSON.stringify({ orderId, customerPhone, turnstileToken }),
    }),
  uploadMedia: async (file: File) => {
    const compressedFile = await compressImageToWebp(file);
    const form = new FormData();
    form.set('file', compressedFile);
    return request<{ url: string }>('/api/admin/media', {
      method: 'POST',
      body: form,
    });
  },
};

export type AdminStoreState = {
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  reviews: CustomerReview[];
  restockLogs: RestockLogEntry[];
  paymentSettings: PaymentSettings;
  siteSettings: SiteSettings;
  courierSettings: CourierSettings;
};
