export interface ProductVariant {
  id: string;
  label: string;
  price: number;
  comparePrice?: number;
  stock: number;
}

export type FaqCategory = 'wellness' | 'packaging' | 'cod' | 'general';

export interface ProductFaq {
  question: string;
  answer: string;
  category?: FaqCategory;
}

export interface ComboItemRef {
  productId: string;
  productName: string;
  quantity: number;
}

export interface ProductReview {
  id: string;
  name: string;
  city: string;
  rating: number;
  comment: string;
  date: string;
}

export interface ProductBenefit {
  title: string;
  description: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  englishSubtitle: string;
  category: string;
  price: number;
  comparePrice?: number;
  stock: number;
  featured: boolean;
  active: boolean;
  image: string;
  gallery: string[];
  discreetLabel: string;
  shortTag?: string;
  shortDescription: string;
  heroHeadline: string;
  heroSubheadline: string;
  storyTitle: string;
  storyBody: string;
  benefits: ProductBenefit[];
  ingredients: string[];
  usageSteps: string[];
  variants: ProductVariant[];
  reviews: ProductReview[];
  faqs: ProductFaq[];
  seoTitle: string;
  seoDescription: string;
  isCombo?: boolean;
  comboItems?: ComboItemRef[];
  createdAt: string;
}

export type PaymentMethod = 'cod' | 'bkash' | 'nagad';
export type PaymentStatus = 'unpaid_cod' | 'pending_verification' | 'verified' | 'rejected';
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
export type DeliveryZone = 'standard';
export type CourierProvider = 'Steadfast' | 'Pathao' | 'RedX' | 'Sundarban' | 'Other';

export interface OrderTimelineEvent {
  status: OrderStatus;
  label: string;
  timestamp: string;
  note?: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  discreetLabel: string;
  variantLabel: string;
  price: number;
  quantity: number;
  image: string;
}

export interface Order {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  district: string;
  deliveryZone: DeliveryZone;
  customerNote?: string;
  items: OrderItem[];
  subtotal: number;
  bundleDiscountAmount?: number;
  bundleTierLabel?: string;
  discountAmount?: number;
  couponCode?: string;
  deliveryCharge: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  senderNumber?: string;
  trxId?: string;
  orderStatus: OrderStatus;
  courierProvider?: CourierProvider;
  courierTrackingId?: string;
  timeline?: OrderTimelineEvent[];
  adminNote?: string;
  updatedAt: string;
}

export interface PaymentSettings {
  codEnabled: boolean;
  bkashEnabled: boolean;
  bkashNumber: string;
  bkashAccountType: 'Personal' | 'Merchant' | 'Agent';
  nagadEnabled: boolean;
  nagadNumber: string;
  nagadAccountType: 'Personal' | 'Merchant' | 'Agent';
  courierCharge: number;
  freeDeliveryThreshold: number;
  bundle2DiscountPct?: number;
  bundle3DiscountPct?: number;
  codPromiseTitle: string;
  codPromiseBody: string;
}

export interface SiteSettings {
  brandName: string;
  announcementEnabled: boolean;
  announcementText: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroPrimaryCta: string;
  heroImage: string;
  discreetImage: string;
  supportPhone: string;
  whatsappNumber?: string;
  supportHours: string;
  locationText: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  siteUrl: string;
  faqs: ProductFaq[];
}

export interface CartItem {
  productId: string;
  variantId: string;
  variantLabel: string;
  productName: string;
  discreetLabel: string;
  price: number;
  image: string;
  quantity: number;
  maxStock: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type CouponType = 'percentage' | 'fixed';

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  minOrder: number;
  maxDiscount?: number;
  expiresAt?: string;
  usageLimit?: number;
  usedCount: number;
  active: boolean;
  description?: string;
  createdAt: string;
}

export type ReviewModerationStatus = 'pending' | 'approved' | 'hidden';

export interface CustomerReview {
  id: string;
  coupleName: string;
  city: string;
  productName: string;
  rating: number;
  comment: string;
  mediaType: 'text' | 'photo' | 'video';
  duration?: string;
  thumbnail?: string;
  status: ReviewModerationStatus;
  createdAt: string;
}

export interface RestockLogEntry {
  id: string;
  productId: string;
  productName: string;
  change: number;
  previousStock: number;
  newStock: number;
  note?: string;
  timestamp: string;
}

export interface SavedCustomerProfile {
  customerName: string;
  customerPhone: string;
  district: string;
  customerAddress: string;
}

export interface StoreBackup {
  version: number;
  exportedAt: string;
  products: Product[];
  orders: Order[];
  coupons?: Coupon[];
  reviews?: CustomerReview[];
  restockLogs?: RestockLogEntry[];
  paymentSettings: PaymentSettings;
  siteSettings: SiteSettings;
}
