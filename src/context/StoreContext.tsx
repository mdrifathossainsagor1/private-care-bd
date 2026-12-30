import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_COURIER_SETTINGS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  IMAGE_LIBRARY,
} from '../data/defaults';
import { storeApi, type StoreRecordKind } from '../api/storeApi';
import {
  trackAddToCart,
  trackPurchase,
} from '../utils/metaPixel';
import {
  CartItem,
  Coupon,
  CourierSettings,
  CourierProvider,
  CustomerReview,
  DeliveryZone,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentSettings,
  PaymentStatus,
  Product,
  RestockLogEntry,
  ReviewModerationStatus,
  SavedCustomerProfile,
  SiteSettings,
  StoreBackup,
  ToastMessage,
} from '../types';
import {
  calculateCouponDiscount,
  isValidBdPhone,
  isValidTrxId,
  MAX_ADDRESS_TEXT,
  MAX_ORDER_QTY,
  MAX_SHORT_TEXT,
  normalizeBdPhone,
  normalizeCouponCode,
  sanitizeMultilineText,
  sanitizeText,
  sanitizeUrl,
} from '../utils/security';

const STORAGE_KEYS = {
  savedProfile: 'pcb_v1_saved_profile',
  cart: 'pcb_v1_cart',
};

const OLD_HERO_IMG = '/src/assets/images/hero_couple_wellness_1798315156421.jpg';
const OLD_BOX_IMG = '/src/assets/images/discreet_packaging_box_1798315159945.jpg';

const STATUS_TIMELINE_LABELS: Record<OrderStatus, string> = {
  pending: 'অর্ডার গৃহীত হয়েছে',
  confirmed: 'অর্ডার নিশ্চিত ও গোপনীয় প্যাকিং শুরু',
  shipped: 'কুরিয়ারে হস্তান্তর করা হয়েছে',
  delivered: 'সফলভাবে ডেলিভারি সম্পন্ন',
  cancelled: 'অর্ডার বাতিল করা হয়েছে',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export interface PlaceOrderPayload {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  district: string;
  deliveryZone: DeliveryZone;
  customerNote?: string;
  items: OrderItem[];
  paymentMethod: PaymentMethod;
  senderNumber?: string;
  trxId?: string;
  couponCode?: string;
  turnstileToken?: string;
  saveAddress?: boolean;
}

interface PlaceOrderResult {
  ok: boolean;
  error?: string;
  order?: Order;
}

export interface CouponValidationResult {
  ok: boolean;
  error?: string;
  coupon?: Coupon;
  discountAmount?: number;
}

interface StoreContextValue {
  isLoading: boolean;
  loadError: string;
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  reviews: CustomerReview[];
  restockLogs: RestockLogEntry[];
  savedProfile: SavedCustomerProfile | null;
  paymentSettings: PaymentSettings;
  siteSettings: SiteSettings;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  recentOrder: Order | null;
  setRecentOrder: (order: Order | null) => void;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  uploadMedia: (file: File) => Promise<string>;
  // Cart
  addToCart: (item: CartItem, openDrawer?: boolean) => void;
  updateCartQty: (productId: string, variantId: string, quantity: number) => void;
  removeFromCart: (productId: string, variantId: string) => void;
  clearCart: () => void;
  // Profile
  saveCustomerProfile: (profile: SavedCustomerProfile) => void;
  clearSavedCustomerProfile: () => void;
  // Delivery & Coupon
  computeDeliveryCharge: (subtotal: number, items?: OrderItem[]) => number;
  validateCoupon: (code: string, subtotal: number) => CouponValidationResult;
  // Orders & Reviews
  placeOrder: (payload: PlaceOrderPayload) => Promise<PlaceOrderResult>;
  trackOrder: (
    orderId: string,
    customerPhone: string,
    turnstileToken?: string,
  ) => Promise<Order | null>;
  // Admin auth
  adminSetupRequired: boolean;
  isAdminAuthenticated: boolean;
  setupAdminPasscode: (
    passcode: string,
    setupToken: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  loginAdmin: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => void;
  changeAdminPasscode: (current: string, next: string) => Promise<{ ok: boolean; error?: string }>;
  // Admin CRUD
  saveProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  duplicateProduct: (id: string) => void;
  toggleProductField: (id: string, field: 'active' | 'featured') => void;
  restockProduct: (id: string, delta: number, note?: string) => void;
  saveCoupon: (coupon: Coupon) => void;
  deleteCoupon: (id: string) => void;
  toggleCouponActive: (id: string) => void;
  addAdminReview: (data: {
    coupleName: string;
    city: string;
    productName: string;
    rating: number;
    comment: string;
    mediaType: 'text' | 'photo' | 'video';
    thumbnail?: string;
    duration?: string;
    status?: ReviewModerationStatus;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateReviewStatus: (id: string, status: ReviewModerationStatus) => void;
  deleteCustomerReview: (id: string) => void;
  updateOrderStatus: (id: string, orderStatus: OrderStatus) => void;
  updateOrderCourier: (id: string, provider: CourierProvider, trackingId: string) => void;
  updateOrderCourierStatus: (
    id: string,
    courierStatus: string,
    orderStatus?: OrderStatus,
    silentError?: boolean,
  ) => void;
  updateOrderPaymentStatus: (id: string, paymentStatus: PaymentStatus) => void;
  updateOrderAdminNote: (id: string, adminNote: string) => void;
  deleteOrder: (id: string) => void;
  savePaymentSettings: (settings: PaymentSettings) => void;
  saveSiteSettings: (settings: SiteSettings) => void;
  courierSettings: CourierSettings;
  saveCourierSettings: (settings: CourierSettings) => Promise<void>;
  exportBackup: () => StoreBackup;
  importBackup: (json: string) => Promise<{ ok: boolean; error?: string }>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [restockLogs, setRestockLogs] = useState<RestockLogEntry[]>([]);
  const [savedProfile, setSavedProfile] = useState<SavedCustomerProfile | null>(() =>
    readStorage<SavedCustomerProfile | null>(STORAGE_KEYS.savedProfile, null),
  );
  const [paymentSettings, setPaymentSettings] =
    useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [courierSettings, setCourierSettings] = useState<CourierSettings>(
    DEFAULT_COURIER_SETTINGS,
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, []),
  );
  const [adminSetupRequired, setAdminSetupRequired] = useState(true);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [recentOrder, setRecentOrder] = useState<Order | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    let cancelled = false;
    const loadStore = async () => {
      try {
        const publicState = await storeApi.getPublicStore();
        if (cancelled) return;
        setProducts(publicState.products);
        setCoupons(publicState.coupons);
        setReviews(publicState.reviews);
        setPaymentSettings(publicState.paymentSettings);
        setSiteSettings({
          ...DEFAULT_SITE_SETTINGS,
          ...publicState.siteSettings,
          heroImage:
            publicState.siteSettings.heroImage === OLD_HERO_IMG
              ? IMAGE_LIBRARY.hero
              : publicState.siteSettings.heroImage,
          discreetImage:
            publicState.siteSettings.discreetImage === OLD_BOX_IMG
              ? IMAGE_LIBRARY.discreetBox
              : publicState.siteSettings.discreetImage,
        });

        const session = await storeApi.getAdminSession();
        if (cancelled) return;
        setAdminSetupRequired(!session.initialized);
        setIsAdminAuthenticated(session.authenticated);
        if (session.authenticated) {
          const adminState = await storeApi.getAdminState();
          if (cancelled) return;
          setProducts(adminState.products);
          setOrders(adminState.orders);
          setCoupons(adminState.coupons);
          setReviews(adminState.reviews);
          setRestockLogs(adminState.restockLogs);
          setPaymentSettings(adminState.paymentSettings);
          setSiteSettings(adminState.siteSettings);
          setCourierSettings(adminState.courierSettings || DEFAULT_COURIER_SETTINGS);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error ? error.message : 'Cloudflare API থেকে ডেটা লোড করা যায়নি।',
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadStore();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (savedProfile) {
      writeStorage(STORAGE_KEYS.savedProfile, savedProfile);
    } else {
      try {
        localStorage.removeItem(STORAGE_KEYS.savedProfile);
      } catch {
        // ignore
      }
    }
  }, [savedProfile]);
  useEffect(() => {
    writeStorage(STORAGE_KEYS.cart, cart);
  }, [cart]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
      window.setTimeout(() => dismissToast(id), 3200);
    },
    [dismissToast],
  );

  const persistRecord = useCallback(
    async (
      kind: StoreRecordKind,
      id: string,
      value: unknown,
      successMessage?: string,
      silentError = false,
    ) => {
      try {
        await storeApi.saveRecord(kind, id, value);
        if (successMessage) showToast(successMessage);
      } catch (error) {
        if (!silentError) {
          showToast(
            error instanceof Error ? error.message : 'Cloudflare database-এ সংরক্ষণ করা যায়নি।',
            'error',
          );
        }
      }
    },
    [showToast],
  );

  const deleteRemoteRecord = useCallback(
    async (kind: StoreRecordKind, id: string, successMessage?: string) => {
      try {
        await storeApi.deleteRecord(kind, id);
        if (successMessage) showToast(successMessage, 'info');
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : 'Cloudflare database থেকে মুছতে ব্যর্থ।',
          'error',
        );
      }
    },
    [showToast],
  );

  const loadAdminState = useCallback(async () => {
    const state = await storeApi.getAdminState();
    setProducts(state.products);
    setOrders(state.orders);
    setCoupons(state.coupons);
    setReviews(state.reviews);
    setRestockLogs(state.restockLogs);
    setPaymentSettings(state.paymentSettings);
    setSiteSettings(state.siteSettings);
    setCourierSettings(state.courierSettings || DEFAULT_COURIER_SETTINGS);
  }, []);

  const uploadMedia = useCallback(async (file: File) => {
    const { url } = await storeApi.uploadMedia(file);
    return url;
  }, []);

  const addToCart = useCallback(
    (incoming: CartItem, openDrawer = true) => {
      const safeQty = Math.max(
        1,
        Math.min(incoming.quantity, MAX_ORDER_QTY, incoming.maxStock || MAX_ORDER_QTY),
      );
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) => item.productId === incoming.productId && item.variantId === incoming.variantId,
        );
        if (idx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(
            updated[idx].quantity + safeQty,
            MAX_ORDER_QTY,
            incoming.maxStock || MAX_ORDER_QTY,
          );
          updated[idx] = { ...updated[idx], quantity: nextQty, price: incoming.price };
          return updated;
        }
        return [...prev, { ...incoming, quantity: safeQty }];
      });
      trackAddToCart({
        productId: incoming.productId,
        productName: incoming.productName,
        price: incoming.price,
        quantity: safeQty,
      });
      showToast('পণ্যটি ব্যাগে যোগ করা হয়েছে');
      if (openDrawer) setIsCartOpen(true);
    },
    [showToast],
  );

  const updateCartQty = useCallback((productId: string, variantId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => !(i.productId === productId && i.variantId === variantId));
      }
      return prev.map((i) =>
        i.productId === productId && i.variantId === variantId
          ? { ...i, quantity: Math.min(quantity, MAX_ORDER_QTY, i.maxStock || MAX_ORDER_QTY) }
          : i,
      );
    });
  }, []);

  const removeFromCart = useCallback((productId: string, variantId: string) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantId === variantId)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const saveCustomerProfile = useCallback((profile: SavedCustomerProfile) => {
    setSavedProfile({
      customerName: sanitizeText(profile.customerName, MAX_SHORT_TEXT),
      customerPhone: normalizeBdPhone(profile.customerPhone),
      district: sanitizeText(profile.district, 60),
      customerAddress: sanitizeMultilineText(profile.customerAddress, MAX_ADDRESS_TEXT),
    });
  }, []);

  const clearSavedCustomerProfile = useCallback(() => {
    setSavedProfile(null);
    showToast('সেভ করা ঠিকানা মুছে ফেলা হয়েছে', 'info');
  }, [showToast]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const computeDeliveryCharge = useCallback(
    (subtotal: number, items?: OrderItem[]) => {
      if (
        items?.some((item) =>
          products.some((product) => product.id === item.productId && product.freeDelivery),
        )
      ) {
        return 0;
      }
      if (
        paymentSettings.freeDeliveryThreshold > 0 &&
        subtotal >= paymentSettings.freeDeliveryThreshold
      ) {
        return 0;
      }
      return paymentSettings.courierCharge;
    },
    [paymentSettings, products],
  );

  const validateCoupon = useCallback(
    (rawCode: string, subtotal: number): CouponValidationResult => {
      const code = normalizeCouponCode(rawCode);
      if (!code) return { ok: false, error: 'একটি কুপন কোড লিখুন।' };
      const coupon = coupons.find((c) => c.code.toUpperCase() === code);
      if (!coupon) return { ok: false, error: 'কুপন কোডটি সঠিক নয়।' };
      if (!coupon.active) return { ok: false, error: 'এই কুপন কোডটি বর্তমানে নিষ্ক্রিয় আছে।' };
      if (coupon.expiresAt) {
        const exp = new Date(`${coupon.expiresAt}T23:59:59`);
        if (!Number.isNaN(exp.getTime()) && Date.now() > exp.getTime()) {
          return { ok: false, error: 'এই কুপন কোডটির মেয়াদ শেষ হয়ে গেছে।' };
        }
      }
      if (coupon.usageLimit && coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
        return { ok: false, error: 'এই কুপন কোডের ব্যবহারের সীমা শেষ হয়ে গেছে।' };
      }
      if (subtotal < coupon.minOrder) {
        return {
          ok: false,
          error: `এই কুপনটি ব্যবহার করতে ন্যূনতম ৳${coupon.minOrder.toLocaleString('en-US')} টাকার অর্ডার প্রয়োজন।`,
        };
      }
      const discountAmount = calculateCouponDiscount(
        subtotal,
        coupon.type,
        coupon.value,
        coupon.maxDiscount,
      );
      return { ok: true, coupon, discountAmount };
    },
    [coupons],
  );

  const placeOrder = useCallback(
    async (payload: PlaceOrderPayload): Promise<PlaceOrderResult> => {
      const customerName = sanitizeText(payload.customerName, MAX_SHORT_TEXT);
      const customerPhone = normalizeBdPhone(payload.customerPhone);
      const customerAddress = sanitizeMultilineText(payload.customerAddress, MAX_ADDRESS_TEXT);
      const district = sanitizeText(payload.district, 60);
      const customerNote = sanitizeMultilineText(payload.customerNote || '', 300);

      if (customerName.length < 2) {
        return { ok: false, error: 'অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।' };
      }
      if (!isValidBdPhone(customerPhone)) {
        return { ok: false, error: 'সঠিক ১১ সংখ্যার বাংলাদেশী মোবাইল নম্বর দিন (01XXXXXXXXX)।' };
      }
      if (customerAddress.length < 6) {
        return { ok: false, error: 'অনুগ্রহ করে সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।' };
      }
      if (!payload.items || payload.items.length === 0) {
        return { ok: false, error: 'অর্ডার করার জন্য অন্তত একটি পণ্য নির্বাচন করুন।' };
      }

      if (payload.paymentMethod === 'cod' && !paymentSettings.codEnabled) {
        return { ok: false, error: 'এই মুহূর্তে ক্যাশ অন ডেলিভারি সাময়িকভাবে বন্ধ আছে।' };
      }
      if (payload.paymentMethod === 'bkash' && !paymentSettings.bkashEnabled) {
        return { ok: false, error: 'বিকাশ পেমেন্ট সাময়িকভাবে বন্ধ আছে।' };
      }
      if (payload.paymentMethod === 'nagad' && !paymentSettings.nagadEnabled) {
        return { ok: false, error: 'নগদ পেমেন্ট সাময়িকভাবে বন্ধ আছে।' };
      }

      let senderNumber: string | undefined;
      let trxId: string | undefined;
      if (payload.paymentMethod === 'bkash' || payload.paymentMethod === 'nagad') {
        const cleanedSender = normalizeBdPhone(payload.senderNumber || '');
        const cleanedTrx = sanitizeText(payload.trxId || '', 28).toUpperCase();
        if (!isValidBdPhone(cleanedSender)) {
          return {
            ok: false,
            error: `যে ${payload.paymentMethod === 'bkash' ? 'বিকাশ' : 'নগদ'} নম্বর থেকে পেমেন্ট করেছেন তার সঠিক ১১ সংখ্যা দিন।`,
          };
        }
        if (!isValidTrxId(cleanedTrx)) {
          return { ok: false, error: 'সঠিক Transaction ID (TrxID) লিখুন।' };
        }
        senderNumber = cleanedSender;
        trxId = cleanedTrx;
      }

      const verifiedItems: OrderItem[] = [];
      for (const rawItem of payload.items) {
        const catalogProduct = products.find((p) => p.id === rawItem.productId);
        if (!catalogProduct) continue;
        const qty = Math.max(1, Math.min(rawItem.quantity, MAX_ORDER_QTY));
        const variant = catalogProduct.variants.find((v) => v.label === rawItem.variantLabel);
        verifiedItems.push({
          productId: catalogProduct.id,
          productName: catalogProduct.name,
          discreetLabel: catalogProduct.discreetLabel,
          variantLabel: variant?.label || rawItem.variantLabel,
          price: variant?.price ?? catalogProduct.price,
          quantity: qty,
          image: catalogProduct.image,
        });
      }

      if (verifiedItems.length === 0) {
        return { ok: false, error: 'নির্বাচিত পণ্যটি পাওয়া যায়নি।' };
      }

      try {
        const { order } = await storeApi.placeOrder({
          customerName,
          customerPhone,
          customerAddress,
          district: district || 'বাংলাদেশ',
          customerNote: customerNote || undefined,
          items: verifiedItems.map((item) => ({
            productId: item.productId,
            variantLabel: item.variantLabel,
            quantity: item.quantity,
          })),
          paymentMethod: payload.paymentMethod,
          senderNumber,
          trxId,
          couponCode: payload.couponCode?.trim() || undefined,
          turnstileToken: payload.turnstileToken,
        });
        setOrders((prev) => [order, ...prev]);
        setProducts((prev) =>
          prev.map((product) => {
            const orderedQuantity = order.items
              .filter((item) => item.productId === product.id)
              .reduce((sum, item) => sum + item.quantity, 0);
            return orderedQuantity
              ? { ...product, stock: Math.max(0, product.stock - orderedQuantity) }
              : product;
          }),
        );
        if (order.couponCode) {
          setCoupons((prev) =>
            prev.map((coupon) =>
              coupon.code === order.couponCode
                ? { ...coupon, usedCount: coupon.usedCount + 1 }
                : coupon,
            ),
          );
        }
        if (payload.saveAddress) {
          saveCustomerProfile({
            customerName,
            customerPhone,
            district: district || 'ঢাকা',
            customerAddress,
          });
        }
        setRecentOrder(order);
        trackPurchase({
          id: order.id,
          total: order.total,
          items: order.items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            price: item.price,
            quantity: item.quantity,
          })),
        });
        showToast(`অর্ডার কনফার্ম হয়েছে (${order.id})`);
        return { ok: true, order };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'অর্ডার সম্পন্ন করা যায়নি।',
        };
      }
    },
    [
      products,
      paymentSettings,
      saveCustomerProfile,
      showToast,
    ],
  );

  const trackOrder = useCallback(
    async (
      orderId: string,
      customerPhone: string,
      turnstileToken?: string,
    ): Promise<Order | null> => {
      const cleanedId = sanitizeText(orderId, 24).toUpperCase();
      const cleanedPhone = normalizeBdPhone(customerPhone);
      if (!cleanedId || !isValidBdPhone(cleanedPhone)) return null;
      const response = await storeApi.trackOrder(cleanedId, cleanedPhone, turnstileToken);
      return response.order;
    },
    [],
  );

  const addAdminReview = useCallback(
    async (data: {
      coupleName: string;
      city: string;
      productName: string;
      rating: number;
      comment: string;
      mediaType: 'text' | 'photo' | 'video';
      thumbnail?: string;
      duration?: string;
      status?: ReviewModerationStatus;
    }): Promise<{ ok: boolean; error?: string }> => {
      const coupleName = sanitizeText(data.coupleName, 80);
      const city = sanitizeText(data.city, 60);
      const productName = sanitizeText(data.productName, 120);
      const comment = sanitizeMultilineText(data.comment, 500);
      const rating = Math.max(1, Math.min(5, Math.round(data.rating)));
      const cleanThumb = data.thumbnail ? sanitizeUrl(data.thumbnail) : '';
      const duration = data.duration ? sanitizeText(data.duration, 16) : '';

      if (coupleName.length < 2) {
        return { ok: false, error: 'গ্রাহক বা কাপল নাম লিখুন।' };
      }
      if (comment.length < 5) {
        return { ok: false, error: 'অনুগ্রহ করে রিভিউয়ের বিবরণ লিখুন।' };
      }

      const newRev: CustomerReview = {
        id: `adm-rev-${Date.now().toString(36)}`,
        coupleName,
        city: city || 'বাংলাদেশ',
        productName: productName || 'Private Care BD',
        rating,
        comment,
        mediaType: data.mediaType,
        thumbnail: data.mediaType !== 'text' && cleanThumb ? cleanThumb : undefined,
        duration: data.mediaType === 'video' && duration ? duration : undefined,
        status: data.status || 'approved',
        createdAt: new Date().toISOString(),
      };
      try {
        await storeApi.saveRecord('reviews', newRev.id, newRev);
        setReviews((prev) => [newRev, ...prev]);
        showToast('নতুন রিভিউ অ্যাডমিন থেকে যোগ করা হয়েছে');
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'রিভিউ যোগ করা যায়নি।',
        };
      }
    },
    [showToast],
  );

  const setupAdminPasscode = useCallback(
    async (passcode: string, setupToken: string) => {
      if (passcode.trim().length < 6) {
        return { ok: false, error: 'নিরাপত্তার জন্য অন্তত ৬ অক্ষরের পাসকোড দিন।' };
      }
      try {
        await storeApi.setupAdmin(passcode.trim(), setupToken.trim());
        await loadAdminState();
        setAdminSetupRequired(false);
        setIsAdminAuthenticated(true);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'অ্যাডমিন সেটআপ ব্যর্থ হয়েছে।',
        };
      }
    },
    [loadAdminState],
  );

  const loginAdmin = useCallback(
    async (passcode: string) => {
      try {
        await storeApi.loginAdmin(passcode.trim());
        await loadAdminState();
        setIsAdminAuthenticated(true);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'অ্যাডমিন লগইন ব্যর্থ হয়েছে।',
        };
      }
    },
    [loadAdminState],
  );

  const logoutAdmin = useCallback(() => {
    setIsAdminAuthenticated(false);
    setProducts((prev) => prev.filter((product) => product.active));
    setOrders([]);
    setCoupons((prev) => prev.filter((coupon) => coupon.active));
    setReviews((prev) => prev.filter((review) => review.status === 'approved'));
    setRestockLogs([]);
    void storeApi.logoutAdmin().catch((error: unknown) => {
      showToast(
        error instanceof Error ? error.message : 'অ্যাডমিন সেশন বন্ধ করা যায়নি।',
        'error',
      );
    });
  }, [showToast]);

  const changeAdminPasscode = useCallback(
    async (current: string, next: string) => {
      if (next.trim().length < 6) {
        return { ok: false, error: 'নতুন পাসকোড অন্তত ৬ অক্ষরের হতে হবে।' };
      }
      try {
        await storeApi.changeAdminPasscode(current.trim(), next.trim());
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'পাসকোড পরিবর্তন ব্যর্থ হয়েছে।',
        };
      }
    },
    [],
  );

  const saveProduct = useCallback(
    (product: Product) => {
      setProducts((prev) => {
        const idx = prev.findIndex((p) => p.id === product.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = product;
          return updated;
        }
        return [product, ...prev];
      });
      void persistRecord('products', product.id, product, 'প্রোডাক্ট সংরক্ষিত হয়েছে');
    },
    [persistRecord],
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      void deleteRemoteRecord('products', id, 'প্রোডাক্ট মুছে ফেলা হয়েছে');
    },
    [deleteRemoteRecord],
  );

  const duplicateProduct = useCallback(
    (id: string) => {
      const target = products.find((product) => product.id === id);
      if (!target) return;
      const suffix = Date.now().toString(36).slice(-4);
      const clone: Product = {
        ...target,
        id: `pcb-${suffix}`,
        slug: `${target.slug}-${suffix}`,
        name: `${target.name} (কপি)`,
        createdAt: new Date().toISOString(),
      };
      setProducts((prev) => [clone, ...prev]);
      void persistRecord('products', clone.id, clone, 'প্রোডাক্ট কপি করা হয়েছে');
    },
    [products, persistRecord],
  );

  const toggleProductField = useCallback(
    (id: string, field: 'active' | 'featured') => {
      const product = products.find((item) => item.id === id);
      if (!product) return;
      const updated = { ...product, [field]: !product[field] };
      setProducts((prev) => prev.map((item) => (item.id === id ? updated : item)));
      void persistRecord('products', id, updated);
    },
    [products, persistRecord],
  );

  const restockProduct = useCallback(
    (id: string, delta: number, note?: string) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const previousStock = target.stock;
      const newStock = Math.max(0, previousStock + delta);
      const updatedProduct = { ...target, stock: newStock };
      setProducts((prev) => prev.map((p) => (p.id === id ? updatedProduct : p)));
      void persistRecord('products', id, updatedProduct);
      const entry: RestockLogEntry = {
        id: `log-${Date.now().toString(36)}`,
        productId: id,
        productName: target.name,
        change: newStock - previousStock,
        previousStock,
        newStock,
        note: sanitizeText(note || (delta >= 0 ? 'ম্যানুয়াল রিস্টক' : 'স্টক সমন্বয়'), 120),
        timestamp: new Date().toISOString(),
      };
      setRestockLogs((prev) => [entry, ...prev].slice(0, 50));
      void persistRecord('restockLogs', entry.id, entry, `স্টক আপডেট: ${target.name} (${newStock})`);
    },
    [products, persistRecord],
  );

  const saveCoupon = useCallback(
    (coupon: Coupon) => {
      const normalizedCode = normalizeCouponCode(coupon.code);
      setCoupons((prev) => {
        const idx = prev.findIndex((c) => c.id === coupon.id);
        const nextCoupon: Coupon = { ...coupon, code: normalizedCode };
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = nextCoupon;
          return updated;
        }
        return [nextCoupon, ...prev];
      });
      void persistRecord(
        'coupons',
        coupon.id,
        { ...coupon, code: normalizedCode },
        `কুপন (${normalizedCode}) সংরক্ষিত হয়েছে`,
      );
    },
    [persistRecord],
  );

  const deleteCoupon = useCallback(
    (id: string) => {
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      void deleteRemoteRecord('coupons', id, 'কুপন মুছে ফেলা হয়েছে');
    },
    [deleteRemoteRecord],
  );

  const toggleCouponActive = useCallback(
    (id: string) => {
      const coupon = coupons.find((item) => item.id === id);
      if (!coupon) return;
      const updated = { ...coupon, active: !coupon.active };
      setCoupons((prev) => prev.map((item) => (item.id === id ? updated : item)));
      void persistRecord('coupons', id, updated);
    },
    [coupons, persistRecord],
  );

  const updateReviewStatus = useCallback(
    (id: string, status: ReviewModerationStatus) => {
      const review = reviews.find((item) => item.id === id);
      if (!review) return;
      const updated = { ...review, status };
      setReviews((prev) => prev.map((item) => (item.id === id ? updated : item)));
      void persistRecord(
        'reviews',
        id,
        updated,
        status === 'approved'
          ? 'রিভিউ অনুমোদিত হয়েছে'
          : status === 'hidden'
            ? 'রিভিউ লুকানো হয়েছে'
            : 'রিভিউ অপেক্ষমাণ করা হয়েছে',
      );
    },
    [reviews, persistRecord],
  );

  const deleteCustomerReview = useCallback(
    (id: string) => {
      setReviews((prev) => prev.filter((r) => r.id !== id));
      void deleteRemoteRecord('reviews', id, 'রিভিউ মুছে ফেলা হয়েছে');
    },
    [deleteRemoteRecord],
  );

  const updateOrderStatus = useCallback(
    (id: string, orderStatus: OrderStatus) => {
      const now = new Date().toISOString();
      const order = orders.find((item) => item.id === id);
      if (!order) return;
      const prevTimeline = order.timeline || [
        {
          status: 'pending' as OrderStatus,
          label: STATUS_TIMELINE_LABELS.pending,
          timestamp: order.createdAt,
        },
      ];
      const updated = {
        ...order,
        orderStatus,
        timeline: [
          ...prevTimeline,
          { status: orderStatus, label: STATUS_TIMELINE_LABELS[orderStatus], timestamp: now },
        ],
        updatedAt: now,
      };
      setOrders((prev) => prev.map((item) => (item.id === id ? updated : item)));
      void persistRecord('orders', id, updated, 'অর্ডারের স্ট্যাটাস ও টাইমলাইন আপডেট হয়েছে');
    },
    [orders, persistRecord],
  );

  const updateOrderCourier = useCallback(
    (id: string, provider: CourierProvider, trackingId: string) => {
      const cleanedId = sanitizeText(trackingId, 40).toUpperCase();
      const now = new Date().toISOString();
      const order = orders.find((item) => item.id === id);
      if (!order) return;
      const nextTimeline = cleanedId
        ? [
            ...(order.timeline || []),
            {
              status: order.orderStatus,
              label: `${provider} ট্র্যাকিং কোড যুক্ত: ${cleanedId}`,
              timestamp: now,
            },
          ]
        : order.timeline || [];
      const updated = {
        ...order,
        courierProvider: provider,
        courierTrackingId: cleanedId || undefined,
        timeline: nextTimeline,
        updatedAt: now,
      };
      setOrders((prev) => prev.map((item) => (item.id === id ? updated : item)));
      void persistRecord('orders', id, updated, 'কুরিয়ার ট্র্যাকিং তথ্য সংরক্ষিত হয়েছে');
    },
    [orders, persistRecord],
  );

  const updateOrderCourierStatus = useCallback(
    (
      id: string,
      courierStatus: string,
      orderStatus?: OrderStatus,
      silentError = false,
    ) => {
      const now = new Date().toISOString();
      const order = orders.find((item) => item.id === id);
      if (!order) return;
      const updated = {
        ...order,
        courierStatus,
        ...(orderStatus ? { orderStatus } : {}),
        timeline: [
          ...(order.timeline || []),
          {
            status: orderStatus || order.orderStatus,
            label: `Steadfast status: ${courierStatus}`,
            timestamp: now,
          },
        ],
        updatedAt: now,
      };
      setOrders((prev) => prev.map((item) => (item.id === id ? updated : item)));
      void persistRecord('orders', id, updated, undefined, silentError);
    },
    [orders, persistRecord],
  );

  const updateOrderPaymentStatus = useCallback(
    (id: string, paymentStatus: PaymentStatus) => {
      const order = orders.find((item) => item.id === id);
      if (!order) return;
      const updated = { ...order, paymentStatus, updatedAt: new Date().toISOString() };
      setOrders((prev) => prev.map((item) => (item.id === id ? updated : item)));
      void persistRecord('orders', id, updated, 'পেমেন্ট স্ট্যাটাস আপডেট হয়েছে');
    },
    [orders, persistRecord],
  );

  const updateOrderAdminNote = useCallback(
    (id: string, adminNote: string) => {
      const cleaned = sanitizeMultilineText(adminNote, 400);
      const order = orders.find((item) => item.id === id);
      if (!order) return;
      const updated = { ...order, adminNote: cleaned, updatedAt: new Date().toISOString() };
      setOrders((prev) => prev.map((item) => (item.id === id ? updated : item)));
      void persistRecord('orders', id, updated, 'নোট সংরক্ষিত হয়েছে');
    },
    [orders, persistRecord],
  );

  const deleteOrder = useCallback(
    (id: string) => {
      setOrders((prev) => prev.filter((o) => o.id !== id));
      void deleteRemoteRecord('orders', id, 'অর্ডার মুছে ফেলা হয়েছে');
    },
    [deleteRemoteRecord, showToast],
  );

  const savePaymentSettings = useCallback(
    (settings: PaymentSettings) => {
      setPaymentSettings(settings);
      void persistRecord(
        'paymentSettings',
        'global',
        settings,
        'পেমেন্ট ও কুরিয়ার সেটিংস সংরক্ষিত হয়েছে',
      );
    },
    [persistRecord, showToast],
  );

  const saveSiteSettings = useCallback(
    (settings: SiteSettings) => {
      setSiteSettings(settings);
      void persistRecord('siteSettings', 'global', settings, 'ওয়েবসাইট ও SEO সেটিংস সংরক্ষিত হয়েছে');
    },
    [persistRecord, showToast],
  );

  const saveCourierSettings = useCallback(
    async (settings: CourierSettings) => {
      const saved = await storeApi.saveCourierSettings(settings);
      setCourierSettings(saved);
      showToast('Steadfast API সেটিংস সংরক্ষিত হয়েছে');
    },
    [showToast],
  );

  const exportBackup = useCallback((): StoreBackup => {
    return {
      version: 3,
      exportedAt: new Date().toISOString(),
      products,
      orders,
      coupons,
      reviews,
      restockLogs,
      paymentSettings,
      siteSettings,
    };
  }, [products, orders, coupons, reviews, restockLogs, paymentSettings, siteSettings]);

  const importBackup = useCallback(
    async (json: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const parsed = JSON.parse(json) as Partial<StoreBackup>;
        if (!Array.isArray(parsed.products) || !Array.isArray(parsed.orders)) {
          return { ok: false, error: 'ব্যাকআপ ফাইলটি সঠিক ফরম্যাটে নেই।' };
        }
        const nextState: Partial<StoreBackup> = {
          ...parsed,
          coupons: Array.isArray(parsed.coupons) ? parsed.coupons : coupons,
          reviews: Array.isArray(parsed.reviews) ? parsed.reviews : reviews,
          restockLogs: Array.isArray(parsed.restockLogs) ? parsed.restockLogs : restockLogs,
          paymentSettings: parsed.paymentSettings || paymentSettings,
          siteSettings: parsed.siteSettings || siteSettings,
        };
        await storeApi.saveBackup(nextState);
        setProducts(parsed.products);
        setOrders(parsed.orders);
        setCoupons(nextState.coupons || []);
        setReviews(nextState.reviews || []);
        setRestockLogs(nextState.restockLogs || []);
        setPaymentSettings(nextState.paymentSettings || DEFAULT_PAYMENT_SETTINGS);
        setSiteSettings(nextState.siteSettings || DEFAULT_SITE_SETTINGS);
        showToast('ব্যাকআপ সফলভাবে রিস্টোর হয়েছে');
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'JSON ফাইলটি পড়া বা রিস্টোর করা যায়নি।',
        };
      }
    },
    [coupons, paymentSettings, reviews, restockLogs, showToast, siteSettings],
  );

  return (
    <StoreContext.Provider
      value={{
        isLoading,
        loadError,
        products,
        orders,
        coupons,
        reviews,
        restockLogs,
        savedProfile,
        paymentSettings,
        siteSettings,
        cart,
        cartCount,
        cartSubtotal,
        isCartOpen,
        setIsCartOpen,
        recentOrder,
        setRecentOrder,
        toasts,
        showToast,
        dismissToast,
        uploadMedia,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        saveCustomerProfile,
        clearSavedCustomerProfile,
        computeDeliveryCharge,
        validateCoupon,
        placeOrder,
        trackOrder,
        adminSetupRequired,
        isAdminAuthenticated,
        setupAdminPasscode,
        loginAdmin,
        logoutAdmin,
        changeAdminPasscode,
        saveProduct,
        deleteProduct,
        duplicateProduct,
        toggleProductField,
        restockProduct,
        saveCoupon,
        deleteCoupon,
        toggleCouponActive,
        addAdminReview,
        updateReviewStatus,
        deleteCustomerReview,
        updateOrderStatus,
        updateOrderCourier,
        updateOrderCourierStatus,
        updateOrderPaymentStatus,
        updateOrderAdminNote,
        deleteOrder,
        savePaymentSettings,
        saveSiteSettings,
        courierSettings,
        saveCourierSettings,
        exportBackup,
        importBackup,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
