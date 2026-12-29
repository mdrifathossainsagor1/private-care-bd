import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  Minus,
  Package,
  Pencil,
  Plus,
  Printer,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { storeApi } from '../api/storeApi';
import {
  CourierProvider,
  CourierSettings,
  Order,
  OrderStatus,
  PaymentSettings,
  PaymentStatus,
  Product,
  SiteSettings,
} from '../types';
import { formatBDT, formatDateTime, safeCsvCell } from '../utils/security';
import { AdminAnalyticsOverview } from '../components/admin/AdminAnalyticsOverview';
import { AdminCouponsTab } from '../components/admin/AdminCouponsTab';
import { AdminCrmTab } from '../components/admin/AdminCrmTab';
import { AdminInvoiceModal } from '../components/admin/AdminInvoiceModal';
import { AdminProductEditor } from '../components/admin/AdminProductEditor';
import { AdminReviewsTab } from '../components/admin/AdminReviewsTab';
import { ImageWithFallback } from '../components/ImageWithFallback';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'reviews'
  | 'crm'
  | 'coupons'
  | 'payments'
  | 'site'
  | 'security';

interface AdminPageProps {
  onNavigate: (hash: string) => void;
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid_cod: 'COD (Due)',
  pending_verification: 'Trx Pending',
  verified: 'Verified',
  rejected: 'Rejected',
};

const COURIER_PROVIDERS: CourierProvider[] = ['Steadfast', 'Pathao', 'RedX', 'Sundarban', 'Other'];

const mapSteadfastStatus = (status: string): OrderStatus | null => {
  const normalized = status.toLowerCase().replace(/[_-]+/g, ' ').trim();
  if (/delivered|partial delivered/.test(normalized)) return 'delivered';
  if (/cancelled|canceled|returned|return/.test(normalized)) return 'cancelled';
  if (
    /in transit|on the way|shipped|picked|assigned|warehouse|out for delivery|received/.test(
      normalized,
    )
  ) {
    return 'shipped';
  }
  if (/pending|booked|accepted|approved|processing|created|confirmed/.test(normalized)) {
    return 'confirmed';
  }
  return null;
};

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigate }) => {
  const {
    products,
    orders,
    reviews,
    restockLogs,
    paymentSettings,
    siteSettings,
    adminSetupRequired,
    isAdminAuthenticated,
    setupAdminPasscode,
    loginAdmin,
    logoutAdmin,
    changeAdminPasscode,
    uploadMedia,
    saveProduct,
    deleteProduct,
    duplicateProduct,
    toggleProductField,
    restockProduct,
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
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [authInput, setAuthInput] = useState('');
  const [authConfirm, setAuthConfirm] = useState('');
  const [authSetupToken, setAuthSetupToken] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [siteImageUploading, setSiteImageUploading] = useState<'heroImage' | 'discreetImage' | null>(
    null,
  );

  // Orders filters & modal
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [courierDraft, setCourierDraft] = useState<CourierProvider>('Steadfast');
  const [trackingDraft, setTrackingDraft] = useState('');
  const [courierActionMessage, setCourierActionMessage] = useState('');
  const [courierRate, setCourierRate] = useState<number | null>(null);
  const [courierVerification, setCourierVerification] = useState('');
  const [courierRawResult, setCourierRawResult] = useState('');
  const [courierSuccessResult, setCourierSuccessResult] = useState('');
  const [courierStatusButtonText, setCourierStatusButtonText] =
    useState('Tracking status');
  const [courierSuccessByOrder, setCourierSuccessByOrder] = useState<
    Record<string, string>
  >({});
  const [printOrder, setPrintOrder] = useState<Order | null>(null);

  // Product editor
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Settings drafts
  const [paymentDraft, setPaymentDraft] = useState<PaymentSettings>(paymentSettings);
  const [courierSettingsDraft, setCourierSettingsDraft] =
    useState<CourierSettings>(courierSettings);
  const [siteDraft, setSiteDraft] = useState<SiteSettings>(siteSettings);
  useEffect(() => {
    setCourierSettingsDraft(courierSettings);
  }, [courierSettings]);
  const [faqsDraft, setFaqsDraft] = useState(
    siteSettings.faqs.map((f) => `${f.question} | ${f.answer}`).join('\n'),
  );

  // Security passcode change
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [secMsg, setSecMsg] = useState('');
  const [secErr, setSecErr] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const uploadSiteImage = async (
    field: 'heroImage' | 'discreetImage',
    file: File | undefined,
  ) => {
    if (!file) return;
    setSiteImageUploading(field);
    try {
      const url = await uploadMedia(file);
      setSiteDraft((prev) => ({ ...prev, [field]: url }));
      showToast('ছবি R2-তে আপলোড হয়েছে');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'ছবি আপলোড করা যায়নি।',
        'error',
      );
    } finally {
      setSiteImageUploading(null);
    }
  };

  const uploadProductImage = async (file: File) => {
    return uploadMedia(file);
  };

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId],
  );

  const handleSteadfastCreate = async () => {
    if (!selectedOrder) return;
    await createSteadfastParcelForOrder(selectedOrder.id);
  };

  const createSteadfastParcelForOrder = async (orderId: string) => {
    try {
      const result = await storeApi.createSteadfastParcel(orderId);
      if (!result.ok || !result.trackingCode) throw new Error(result.error || 'ট্র্যাকিং কোড পাওয়া যায়নি।');
      updateOrderCourier(orderId, 'Steadfast', result.trackingCode);
      setTrackingDraft(result.trackingCode);
      setCourierDraft('Steadfast');
      setCourierActionMessage(`Steadfast parcel তৈরি হয়েছে: ${result.trackingCode}`);
      showToast('Steadfast parcel তৈরি হয়ে ট্র্যাকিং কোড সংরক্ষিত হয়েছে');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Steadfast parcel তৈরি ব্যর্থ।', 'error');
    }
  };

  const handleSteadfastStatus = async () => {
    const code =
      selectedOrder?.courierTrackingId?.trim() || trackingDraft.trim();
    if (!code) {
      showToast('প্রথমে ট্র্যাকিং কোড দিন।', 'error');
      return;
    }
    try {
      const result = await storeApi.getSteadfastStatus(code);
      setCourierRawResult(result.raw ? JSON.stringify(result.raw) : '');
      setCourierStatusButtonText(
        result.status ? `Tracking: ${result.status}` : 'Tracking status',
      );
      if (selectedOrder && result.status) {
        const nextStatus = mapSteadfastStatus(result.status);
        updateOrderCourierStatus(
          selectedOrder.id,
          result.status,
          nextStatus || undefined,
        );
      }
      setCourierActionMessage(
        result.status
          ? `Steadfast status: ${result.status}`
          : `Status পাওয়া যায়নি। Raw: ${result.raw ? JSON.stringify(result.raw) : 'empty'}`,
      );
      showToast(result.status ? `Steadfast status: ${result.status}` : 'Status পাওয়া যায়নি।');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Steadfast status আনতে ব্যর্থ।', 'error');
    }
  };

  const handleSteadfastStatusForOrder = async (order: Order) => {
    const code = order.courierTrackingId?.trim();
    if (!code) {
      showToast('এই অর্ডারে এখনও Steadfast tracking code নেই।', 'error');
      return;
    }
    try {
      const result = await storeApi.getSteadfastStatus(code);
      if (!result.status) {
        showToast('Steadfast status পাওয়া যায়নি।', 'error');
        return;
      }
      const nextStatus = mapSteadfastStatus(result.status);
      updateOrderCourierStatus(
        order.id,
        result.status,
        nextStatus && nextStatus !== order.orderStatus ? nextStatus : undefined,
      );
      showToast(`Steadfast status: ${result.status}`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Steadfast status আনতে ব্যর্থ।',
        'error',
      );
    }
  };

  useEffect(() => {
    const steadfastOrders = orders.filter(
      (order) =>
        order.courierProvider === 'Steadfast' && Boolean(order.courierTrackingId),
    );
    if (steadfastOrders.length === 0) return;
    let cancelled = false;
    const syncAllStatuses = async () => {
      for (const order of steadfastOrders) {
        try {
          const result = await storeApi.getSteadfastStatus(order.courierTrackingId!);
          if (cancelled) return;
          const nextStatus = mapSteadfastStatus(result.status || '');
          if (result.status) {
            updateOrderCourierStatus(
              order.id,
              result.status,
              nextStatus && nextStatus !== order.orderStatus ? nextStatus : undefined,
            );
          }
        } catch {
          // Automatic polling should not interrupt the admin panel.
        }
      }
    };
    void syncAllStatuses();
    const timer = window.setInterval(() => void syncAllStatuses(), 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [orders, updateOrderCourierStatus]);

  const handleSteadfastRate = async () => {
    if (!selectedOrder) return;
    try {
      const result = await storeApi.getSteadfastRate(
        selectedOrder.district,
        selectedOrder.customerAddress,
      );
      setCourierRawResult(result.raw ? JSON.stringify(result.raw) : '');
      setCourierRate(result.deliveryCharge ?? null);
      setCourierActionMessage(
        result.deliveryCharge !== undefined
          ? `Steadfast delivery rate: ${formatBDT(result.deliveryCharge)}`
          : 'Steadfast delivery rate পাওয়া যায়নি।',
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Steadfast delivery rate আনতে ব্যর্থ।', 'error');
    }
  };

  const handleSteadfastRateForOrder = async (order: Order) => {
    try {
      const result = await storeApi.getSteadfastRate(order.district, order.customerAddress);
      setCourierRate(result.deliveryCharge ?? null);
      setCourierRawResult(result.raw ? JSON.stringify(result.raw) : '');
      setCourierActionMessage(
        result.deliveryCharge !== undefined
          ? `Steadfast delivery rate: ${formatBDT(result.deliveryCharge)}`
          : `Delivery rate পাওয়া যায়নি। Raw: ${result.raw ? JSON.stringify(result.raw) : 'empty'}`,
      );
      showToast(
        result.deliveryCharge !== undefined
          ? `Steadfast delivery rate: ${formatBDT(result.deliveryCharge)}`
          : 'Delivery rate পাওয়া যায়নি।',
        result.deliveryCharge !== undefined ? 'success' : 'error',
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Steadfast delivery rate আনতে ব্যর্থ।',
        'error',
      );
    }
  };

  const handleSteadfastFraudForOrder = async (order: Order) => {
    try {
      const result = await storeApi.getSteadfastFraudScore(order.customerPhone);
      const delivery = result.deliveryRatio;
      const cancellation = result.cancellationRatio;
      const deliveredCount = result.deliveredCount;
      const cancelledCount = result.cancelledCount;
      const lifetimeFinished =
        typeof deliveredCount === 'number' && typeof cancelledCount === 'number'
          ? deliveredCount + cancelledCount
          : null;
      const message =
        delivery === null || delivery === undefined
          ? `Delivery success unknown${lifetimeFinished !== null ? ` · Lifetime finished ${lifetimeFinished}` : ''}${result.volumeBand ? ` · ${result.volumeBand}` : ''}`
          : `Delivery success ${delivery}% · Cancellation ${cancellation ?? 'unknown'}%${lifetimeFinished !== null ? ` · Lifetime finished ${lifetimeFinished}` : ''}${typeof deliveredCount === 'number' ? ` · Delivered ${deliveredCount}` : ''}${typeof cancelledCount === 'number' ? ` · Cancelled ${cancelledCount}` : ''}${result.volumeBand ? ` · ${result.volumeBand}` : ''}`;
      setCourierSuccessResult(message);
      setCourierSuccessByOrder((prev) => ({
        ...prev,
        [order.id]: delivery === null || delivery === undefined
          ? 'Delivery success unknown'
          : `Delivery success ${delivery}%${lifetimeFinished !== null ? ` · Lifetime ${lifetimeFinished}` : ''}`,
      }));
      setCourierRawResult(result.raw ? JSON.stringify(result.raw) : '');
      showToast(message, delivery === null || delivery === undefined ? 'error' : 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setCourierSuccessByOrder((prev) => ({
        ...prev,
        [order.id]: message.includes('429')
          ? 'Delivery success rate limited'
          : 'Delivery success error',
      }));
      showToast(
        error instanceof Error ? error.message : 'Delivery success check ব্যর্থ।',
        'error',
      );
    }
  };

  const handleVerifyCourierSettings = async () => {
    try {
      const result = await storeApi.getCourierSettingsVerification();
      setCourierVerification(
        `Saved: enabled=${result.enabled}, API key=${result.hasApiKey ? 'yes' : 'no'}, secret key=${result.hasSecretKey ? 'yes' : 'no'}, weight=${result.defaultWeight}`,
      );
      showToast(
        result.hasApiKey && result.hasSecretKey
          ? 'D1-এ API key ও secret key সংরক্ষিত আছে'
          : 'D1-এ API key/secret key পাওয়া যায়নি',
        result.hasApiKey && result.hasSecretKey ? 'success' : 'error',
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Saved key verify ব্যর্থ।', 'error');
    }
  };

  const openOrderModal = (o: Order) => {
    setSelectedOrderId(o.id);
    setNoteDraft(o.adminNote || '');
    setCourierDraft(o.courierProvider || 'Steadfast');
    setTrackingDraft(o.courierTrackingId || '');
    setCourierStatusButtonText('Tracking status');
  };

  const pendingReviewsCount = useMemo(
    () => reviews.filter((r) => r.status === 'pending').length,
    [reviews],
  );

  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const pendingCod = orders.filter(
      (o) => o.paymentMethod === 'cod' && (o.orderStatus === 'pending' || o.orderStatus === 'confirmed'),
    ).length;
    const pendingTrx = orders.filter((o) => o.paymentStatus === 'pending_verification').length;
    const deliveredRevenue = orders
      .filter((o) => o.orderStatus === 'delivered')
      .reduce((sum, o) => sum + o.total, 0);
    const totalVolume = orders
      .filter((o) => o.orderStatus !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
    return { totalOrders, pendingCod, pendingTrx, deliveredRevenue, totalVolume };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all') {
        if (orderStatusFilter === 'trx_pending') {
          if (o.paymentStatus !== 'pending_verification') return false;
        } else if (o.orderStatus !== orderStatusFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        (o.trxId || '').toLowerCase().includes(q) ||
        (o.courierTrackingId || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const inputCls =
    'w-full px-3 bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A]';

  // First-time Setup or Login Screen
  if (!isAdminAuthenticated) {
    const needsSetup = adminSetupRequired;

    const handleAuthSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError('');
      setAuthBusy(true);
      if (needsSetup) {
        if (authInput.trim() !== authConfirm.trim()) {
          setAuthError('দুটি পাসকোড এক হয়নি।');
          setAuthBusy(false);
          return;
        }
        const res = await setupAdminPasscode(authInput, authSetupToken);
        if (!res.ok) setAuthError(res.error || 'ত্রুটি হয়েছে।');
      } else {
        const res = await loginAdmin(authInput);
        if (!res.ok) setAuthError(res.error || 'ভুল পাসকোড।');
      }
      setAuthBusy(false);
      setAuthInput('');
      setAuthConfirm('');
      setAuthSetupToken('');
    };

    return (
      <div className="min-h-screen bg-[#0B0709] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#181114] rounded-2xl border border-[#34252B] p-7 sm:p-8 shadow-2xl">
          <img
            src="/private-care-bd-logo.webp"
            alt={siteSettings.brandName}
            className="h-14 w-auto max-w-[240px] object-contain mb-5"
          />
          <div className="flex items-center gap-2.5 text-[#D8B47A] mb-4">
            <Lock className="w-5 h-5" />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider">
              Secure Access
            </span>
          </div>
          <h1 className="font-serif-bn text-2xl font-semibold text-[#F6EFEF]">
            {needsSetup ? 'অ্যাডমিন পাসকোড সেট করুন' : 'অ্যাডমিন লগইন'}
          </h1>
          <p className="text-xs text-[#D4C3C7] mt-1.5 leading-relaxed">
            {needsSetup
              ? 'প্রথমবার ব্যবহারের জন্য অন্তত ৬ অক্ষরের একটি গোপন পাসকোড তৈরি করুন। পাসকোডটি সার্ভারে salted PBKDF2 হ্যাশ হিসেবে থাকবে।'
              : 'Private Care BD অর্ডার ও স্টোর কন্ট্রোল প্যানেলে প্রবেশ করতে আপনার পাসকোড দিন।'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
                {needsSetup ? 'নতুন পাসকোড' : 'পাসকোড'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoFocus
                value={authInput}
                onChange={(e) => setAuthInput(e.target.value)}
                placeholder="••••••"
                className={`${inputCls} h-11 text-sm`}
              />
            </div>
            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
                  পাসকোড নিশ্চিত করুন
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authConfirm}
                  onChange={(e) => setAuthConfirm(e.target.value)}
                  placeholder="••••••"
                  className={`${inputCls} h-11 text-sm`}
                />
              </div>
            )}
            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
                  একবারের সেটআপ টোকেন
                </label>
                <input
                  type="password"
                  required
                  minLength={16}
                  value={authSetupToken}
                  onChange={(e) => setAuthSetupToken(e.target.value)}
                  placeholder="Cloudflare secret ADMIN_SETUP_TOKEN"
                  className={`${inputCls} h-11 text-sm`}
                />
                <p className="mt-1.5 text-[11px] text-[#9F8A90]">
                  প্রথম অ্যাডমিন সেটআপের জন্য Cloudflare secret-এ রাখা টোকেনটি লাগবে।
                </p>
              </div>
            )}

            {authError && (
              <p className="text-xs text-[#F28C9A] bg-[#2B141A] border border-[#5B2532] rounded-md px-3 py-2">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full h-11 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
            >
              {needsSetup ? 'পাসকোড সেট ও প্রবেশ করুন' : 'প্রবেশ করুন'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => onNavigate('#/')}
            className="mt-5 w-full text-center text-xs text-[#9F8A90] hover:text-[#F6EFEF] cursor-pointer"
          >
            স্টোরফ্রন্টে ফিরে যান
          </button>
        </div>
      </div>
    );
  }

  const handleExportCsv = () => {
    const header = [
      'Order ID',
      'Date',
      'Customer',
      'Phone',
      'District',
      'Address',
      'Courier',
      'Tracking ID',
      'Payment Method',
      'Sender',
      'TrxID',
      'Payment Status',
      'Order Status',
      'Subtotal',
      'Coupon',
      'Discount',
      'Delivery',
      'Total',
    ];
    const rows = orders.map((o) =>
      [
        o.id,
        o.createdAt,
        o.customerName,
        o.customerPhone,
        o.district,
        o.customerAddress,
        o.courierProvider || '',
        o.courierTrackingId || '',
        o.paymentMethod,
        o.senderNumber || '',
        o.trxId || '',
        o.paymentStatus,
        o.orderStatus,
        o.subtotal,
        o.couponCode || '',
        o.discountAmount || 0,
        o.deliveryCharge,
        o.total,
      ]
        .map(safeCsvCell)
        .join(','),
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `private-care-bd-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ফাইল ডাউনলোড হয়েছে');
  };

  const handleExportJson = () => {
    const data = exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `private-care-bd-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ব্যাকআপ JSON ডাউনলোড হয়েছে');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await importBackup(String(reader.result || ''));
      if (!res.ok) showToast(res.error || 'রিস্টোর ব্যর্থ হয়েছে', 'error');
    };
    reader.onerror = () => showToast('ব্যাকআপ ফাইলটি পড়া যায়নি।', 'error');
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePrintSlip = (order: Order) => {
    setPrintOrder(order);
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'ওভারভিউ', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'orders',
      label: 'অর্ডার সমূহ',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: stats.pendingTrx + orders.filter((o) => o.orderStatus === 'pending').length,
    },
    { id: 'products', label: 'পণ্য ও ইনভেন্টরি', icon: <Package className="w-4 h-4" /> },
    {
      id: 'reviews',
      label: 'রিভিউ মডারেশন',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: pendingReviewsCount,
    },
    { id: 'crm', label: 'গ্রাহক CRM', icon: <Users className="w-4 h-4" /> },
    { id: 'coupons', label: 'কুপন ও ডিসকাউন্ট', icon: <Tag className="w-4 h-4" /> },
    { id: 'payments', label: 'পেমেন্ট ও ডেলিভারি', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'site', label: 'ওয়েবসাইট ও SEO', icon: <Settings className="w-4 h-4" /> },
    { id: 'security', label: 'নিরাপত্তা', icon: <Shield className="w-4 h-4" /> },
  ];

  const handleSwitchTab = (next: AdminTab) => {
    setTab(next);
    if (next === 'payments') setPaymentDraft(paymentSettings);
    if (next === 'payments') setCourierSettingsDraft(courierSettings);
    if (next === 'site') {
      setSiteDraft(siteSettings);
      setFaqsDraft(siteSettings.faqs.map((f) => `${f.question} | ${f.answer}`).join('\n'));
    }
  };

  return (
    <div className="min-h-screen bg-[#0F0A0C] text-[#F6EFEF] flex flex-col lg:flex-row">
      {/* Dark Obsidian Sidebar */}
      <aside className="lg:w-64 bg-[#0B0709] border-b lg:border-b-0 lg:border-r border-[#34252B] text-[#F2EEEC] flex flex-col shrink-0">
        <div className="px-5 py-4 border-b border-[#34252B] flex items-center justify-between">
          <div>
            <img
              src="/private-care-bd-logo.webp"
              alt={siteSettings.brandName}
              className="h-10 w-auto max-w-[180px] object-contain"
            />
            <p className="text-[11px] text-[#D8B47A]">Control Panel</p>
          </div>
          <button
            type="button"
            onClick={logoutAdmin}
            className="lg:hidden p-2 text-[#D4C3C7] hover:text-white cursor-pointer"
            aria-label="লগআউট"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <nav className="p-2.5 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSwitchTab(item.id)}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#8F2644] text-white'
                  : 'text-[#D4C3C7] hover:bg-[#1E1518] hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge && item.badge > 0 ? (
                <span className="font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-black/30 text-[#D8B47A]">
                  {item.badge}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="hidden lg:block p-4 border-t border-[#34252B] space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('#/')}
            className="w-full flex items-center justify-center gap-2 h-9 text-xs font-medium bg-[#181114] border border-[#34252B] hover:border-[#D8B47A] text-[#F6EFEF] rounded-md cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>ওয়েবসাইট দেখুন</span>
          </button>
          <button
            type="button"
            onClick={logoutAdmin}
            className="w-full flex items-center justify-center gap-2 h-9 text-xs font-medium text-[#9F8A90] hover:text-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>লক / লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        <div className="mb-5 px-4 py-2.5 rounded-lg bg-[#1F1711] border border-[#4D3B22] text-xs text-[#E5C996]">
          পণ্য, অর্ডার ও সেটিংস Cloudflare D1-এ এবং আপলোড করা ছবি R2-তে সংরক্ষিত হয়। নিয়মিত
          ব্যাকআপ নিতে <strong>ওয়েবসাইট ও SEO</strong> থেকে JSON ডাউনলোড করে রাখুন।
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-semibold text-[#F6EFEF]">ড্যাশবোর্ড ওভারভিউ</h1>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setCreatingProduct(true);
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন পণ্য</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'মোট অর্ডার', value: String(stats.totalOrders), sub: 'সকল স্ট্যাটাস' },
                {
                  label: 'অ্যাক্টিভ COD অর্ডার',
                  value: String(stats.pendingCod),
                  sub: 'Pending / Confirmed',
                },
                {
                  label: 'bKash/Nagad যাচাই বাকি',
                  value: String(stats.pendingTrx),
                  sub: 'TrxID চেক করুন',
                },
                {
                  label: 'মোট অর্ডার ভলিউম',
                  value: formatBDT(stats.totalVolume),
                  sub: `ডেলিভার্ড: ${formatBDT(stats.deliveredRevenue)}`,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-[#181114] border border-[#34252B] rounded-xl p-4 sm:p-5"
                >
                  <p className="text-xs text-[#9F8A90]">{kpi.label}</p>
                  <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#D8B47A]">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-[11px] text-[#9F8A90]">{kpi.sub}</p>
                </div>
              ))}
            </div>

            {/* Revenue Chart, Best Sellers & Low-Stock Alerts */}
            <AdminAnalyticsOverview
              orders={orders}
              products={products}
              onRestock={restockProduct}
            />

            {/* Recent Orders */}
            <div className="bg-[#181114] border border-[#34252B] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#34252B] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F6EFEF]">সাম্প্রতিক অর্ডার</h2>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-medium text-[#D8B47A] hover:underline cursor-pointer"
                >
                  সব দেখুন
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#22181C] text-[#B8A6AC] border-b border-[#34252B]">
                    <tr>
                      <th className="py-3 px-4 font-medium">অর্ডার আইডি</th>
                      <th className="py-3 px-4 font-medium">গ্রাহক</th>
                      <th className="py-3 px-4 font-medium">পেমেন্ট</th>
                      <th className="py-3 px-4 font-medium">মোট</th>
                      <th className="py-3 px-4 font-medium">স্ট্যাটাস</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#291D22]">
                    {orders.slice(0, 6).map((o) => (
                      <tr
                        key={o.id}
                        onClick={() => {
                          openOrderModal(o);
                          setTab('orders');
                        }}
                        className="hover:bg-[#22181C]/70 cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#F6EFEF]">
                          {o.id}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#F6EFEF]">{o.customerName}</div>
                          <div className="font-mono text-[11px] text-[#9F8A90] tabular-nums">
                            {o.customerPhone}
                          </div>
                        </td>
                        <td className="py-3 px-4 uppercase font-mono text-[#D4C3C7]">
                          {o.paymentMethod} · {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#5CC899]">
                          {formatBDT(o.total)}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#D8B47A]">
                          {ORDER_STATUS_LABELS[o.orderStatus]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-semibold text-[#F6EFEF]">
                অর্ডার ম্যানেজমেন্ট ({filteredOrders.length})
              </h1>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-[#181114] border border-[#3E2B32] rounded-md text-xs font-medium text-[#F6EFEF] hover:border-[#D8B47A] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV এক্সপোর্ট</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9F8A90] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="অর্ডার আইডি, নাম, ফোন, TrxID বা ট্র্যাকিং কোড খুঁজুন..."
                  className={`${inputCls} h-10 pl-9 text-xs`}
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="h-10 px-3 text-xs bg-[#181114] border border-[#34252B] rounded-md text-[#F6EFEF]"
              >
                <option value="all" className="bg-[#181114]">
                  সকল অর্ডার
                </option>
                <option value="trx_pending" className="bg-[#181114]">
                  TrxID যাচাই বাকি
                </option>
                <option value="pending" className="bg-[#181114]">
                  Pending
                </option>
                <option value="confirmed" className="bg-[#181114]">
                  Confirmed
                </option>
                <option value="shipped" className="bg-[#181114]">
                  Shipped
                </option>
                <option value="delivered" className="bg-[#181114]">
                  Delivered
                </option>
                <option value="cancelled" className="bg-[#181114]">
                  Cancelled
                </option>
              </select>
            </div>

            <div className="bg-[#181114] border border-[#34252B] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#22181C] text-[#B8A6AC] border-b border-[#34252B]">
                    <tr>
                      <th className="py-3 px-4 font-medium">ID / তারিখ</th>
                      <th className="py-3 px-4 font-medium">গ্রাহক ও কুরিয়ার</th>
                      <th className="py-3 px-4 font-medium">পেমেন্ট / TrxID</th>
                      <th className="py-3 px-4 font-medium">বিল</th>
                      <th className="py-3 px-4 font-medium">স্ট্যাটাস</th>
                      <th className="py-3 px-4 font-medium text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#291D22]">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-[#9F8A90]">
                          কোনো অর্ডার পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-[#22181C]/60">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-mono tabular-nums font-semibold text-[#F6EFEF]">
                              {o.id}
                            </div>
                            <div className="text-[11px] text-[#9F8A90]">
                              {formatDateTime(o.createdAt)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#F6EFEF]">{o.customerName}</div>
                            <div className="font-mono text-[11px] text-[#9F8A90] tabular-nums">
                              {o.customerPhone} · {o.district}
                            </div>
                            {o.courierTrackingId && (
                              <div className="text-[10px] font-mono text-[#D8B47A] mt-0.5">
                                {o.courierProvider || 'Courier'}: {o.courierTrackingId}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="uppercase font-mono font-semibold text-[#F6EFEF]">
                              {o.paymentMethod}
                            </div>
                            {o.trxId ? (
                              <div className="font-mono text-[11px] text-[#D8B47A]">
                                {o.trxId}
                              </div>
                            ) : (
                              <div className="text-[11px] text-[#5CC899]">অগ্রিম ৳০</div>
                            )}
                            <div className="text-[11px] text-[#9F8A90]">
                              {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#F6EFEF] whitespace-nowrap">
                            <div>{formatBDT(o.total)}</div>
                            {o.couponCode && o.discountAmount ? (
                              <div className="text-[10px] font-normal text-[#5CC899]">
                                {o.couponCode} (-{formatBDT(o.discountAmount)})
                              </div>
                            ) : null}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={o.orderStatus}
                              onChange={(e) =>
                                updateOrderStatus(o.id, e.target.value as OrderStatus)
                              }
                              className="h-8 px-2 text-xs bg-[#120C0E] border border-[#34252B] rounded text-[#F6EFEF]"
                            >
                              {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
                                <option key={k} value={k} className="bg-[#181114]">
                                  {label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {o.courierProvider !== 'Steadfast' || !o.courierTrackingId ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void createSteadfastParcelForOrder(o.id);
                                }}
                                className="px-2.5 py-1.5 mr-1 text-xs font-semibold text-white bg-[#8F2644] hover:bg-[#6F1C34] rounded cursor-pointer"
                              >
                                Steadfast পাঠান
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSteadfastFraudForOrder(o);
                              }}
                              className="px-2.5 py-1.5 mr-1 text-xs font-semibold border border-[#5CC899] text-[#318565] rounded cursor-pointer"
                            >
                              {courierSuccessByOrder[o.id] || 'Delivery success'}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSteadfastStatusForOrder(o);
                              }}
                              className="px-2.5 py-1.5 mr-1 text-xs font-semibold border border-[#D8B47A] text-[#D8B47A] rounded cursor-pointer"
                            >
                              {o.courierStatus
                                ? `Tracking: ${o.courierStatus}`
                                : 'Tracking status'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openOrderModal(o)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#D8B47A] hover:bg-[#2A1D21] rounded cursor-pointer"
                            >
                              বিস্তারিত
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrintSlip(o)}
                              className="p-1.5 text-[#D4C3C7] hover:text-white cursor-pointer"
                              title="গোপনীয় কুরিয়ার স্লিপ প্রিন্ট"
                            >
                              <Printer className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS & INVENTORY */}
        {tab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-semibold text-[#F6EFEF]">
                পণ্য, ল্যান্ডিং পেজ ও ইনভেন্টরি ({products.length})
              </h1>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setCreatingProduct(true);
                }}
                className="inline-flex items-center gap-1.5 h-10 px-4 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন পণ্য যোগ করুন</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="bg-[#181114] border border-[#34252B] rounded-xl p-4 flex gap-4"
                >
                  <ImageWithFallback
                    src={product.image}
                    alt={product.name}
                    className="w-24 h-24 rounded-md object-contain shrink-0 bg-[#22181C]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#F6EFEF] truncate">
                        {product.name}
                      </h3>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#D8B47A] shrink-0">
                        {formatBDT(product.price)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9F8A90] mt-0.5 truncate">
                      {product.category} · লেবেল: {product.discreetLabel}
                    </p>

                    {/* Quick Inventory Restock Controls */}
                    <div className="mt-2.5 flex items-center gap-2 text-xs">
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          product.stock <= 10
                            ? 'text-[#F28C9A]'
                            : product.stock <= 18
                              ? 'text-[#F2BA85]'
                              : 'text-[#5CC899]'
                        }`}
                      >
                        স্টক: {product.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => restockProduct(product.id, -1, 'দ্রুত সমন্বয় (-1)')}
                        className="w-6 h-6 rounded border border-[#3E2B32] text-[#D4C3C7] hover:text-white flex items-center justify-center cursor-pointer"
                        title="স্টক ১ কমান"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => restockProduct(product.id, 10, 'দ্রুত রিস্টক (+10)')}
                        className="h-6 px-2 rounded bg-[#1C5B43] hover:bg-[#237052] text-white font-mono text-[10px] font-semibold cursor-pointer"
                        title="স্টক ১০ বাড়ান"
                      >
                        +10
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleProductField(product.id, 'active')}
                        className={`px-2.5 py-1 text-[11px] rounded border cursor-pointer ${
                          product.active
                            ? 'bg-[#12201A] border-[#284E3F] text-[#5CC899]'
                            : 'bg-[#22181C] border-[#34252B] text-[#9F8A90]'
                        }`}
                      >
                        {product.active ? 'সক্রিয়' : 'লুকানো'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCreatingProduct(false);
                          setEditingProduct(product);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-[#3E2B32] text-[#F6EFEF] rounded hover:border-[#D8B47A] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        সম্পাদনা
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateProduct(product.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-[#3E2B32] text-[#F6EFEF] rounded hover:border-[#D8B47A] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        কপি
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProduct(product.id)}
                        className="p-1 text-[#9F8A90] hover:text-[#F28C9A] cursor-pointer"
                        title="মুছে ফেলুন"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Restock Log Table */}
            <div className="bg-[#181114] border border-[#34252B] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#34252B]">
                <h2 className="text-sm font-semibold text-[#F6EFEF]">
                  রিস্টক ও স্টক পরিবর্তনের লগ
                </h2>
              </div>
              {restockLogs.length === 0 ? (
                <p className="p-6 text-xs text-[#9F8A90]">এখনো কোনো রিস্টক লগ নেই।</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#22181C] text-[#B8A6AC] border-b border-[#34252B]">
                      <tr>
                        <th className="py-2.5 px-4 font-medium">সময়</th>
                        <th className="py-2.5 px-4 font-medium">পণ্য</th>
                        <th className="py-2.5 px-4 font-medium">পরিবর্তন</th>
                        <th className="py-2.5 px-4 font-medium">নতুন স্টক</th>
                        <th className="py-2.5 px-4 font-medium">নোট</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#291D22]">
                      {restockLogs.slice(0, 15).map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-[#9F8A90] whitespace-nowrap">
                            {formatDateTime(log.timestamp)}
                          </td>
                          <td className="py-2.5 px-4 text-[#F6EFEF] font-medium">
                            {log.productName}
                          </td>
                          <td
                            className={`py-2.5 px-4 font-mono font-semibold ${
                              log.change >= 0 ? 'text-[#5CC899]' : 'text-[#F28C9A]'
                            }`}
                          >
                            {log.change >= 0 ? `+${log.change}` : log.change}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[#D8B47A]">{log.newStock}</td>
                          <td className="py-2.5 px-4 text-[#D4C3C7]">{log.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* REVIEWS MODERATION */}
        {tab === 'reviews' && <AdminReviewsTab />}

        {/* CUSTOMER CRM */}
        {tab === 'crm' && <AdminCrmTab />}

        {/* COUPONS */}
        {tab === 'coupons' && <AdminCouponsTab />}

        {/* PAYMENTS & DELIVERY */}
        {tab === 'payments' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePaymentSettings(paymentDraft);
            }}
            className="max-w-3xl space-y-6"
          >
            <h1 className="text-xl font-semibold text-[#F6EFEF]">পেমেন্ট ও ডেলিভারি সেটিংস</h1>

            <div className="bg-[#181114] border border-[#34252B] rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#F6EFEF]">
                    ক্যাশ অন ডেলিভারি (প্রধান)
                  </h2>
                  <p className="text-xs text-[#9F8A90]">আগে একটাকাও অগ্রিম ছাড়া অর্ডার গ্রহণ</p>
                </div>
                <input
                  type="checkbox"
                  checked={paymentDraft.codEnabled}
                  onChange={(e) =>
                    setPaymentDraft({ ...paymentDraft, codEnabled: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#5CC899]"
                />
              </div>
              <input
                type="text"
                value={paymentDraft.codPromiseTitle}
                onChange={(e) =>
                  setPaymentDraft({ ...paymentDraft, codPromiseTitle: e.target.value })
                }
                placeholder="COD শিরোনাম"
                className={`${inputCls} h-10 text-sm`}
              />
              <textarea
                rows={2}
                value={paymentDraft.codPromiseBody}
                onChange={(e) =>
                  setPaymentDraft({ ...paymentDraft, codPromiseBody: e.target.value })
                }
                className={`${inputCls} py-2 text-sm`}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#181114] border border-[#34252B] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#E24B84]">বিকাশ (bKash)</h2>
                  <input
                    type="checkbox"
                    checked={paymentDraft.bkashEnabled}
                    onChange={(e) =>
                      setPaymentDraft({ ...paymentDraft, bkashEnabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#E24B84]"
                  />
                </div>
                <input
                  type="text"
                  value={paymentDraft.bkashNumber}
                  onChange={(e) =>
                    setPaymentDraft({ ...paymentDraft, bkashNumber: e.target.value })
                  }
                  placeholder="01XXXXXXXXX"
                  className={`${inputCls} h-10 font-mono text-sm`}
                />
                <select
                  value={paymentDraft.bkashAccountType}
                  onChange={(e) =>
                    setPaymentDraft({
                      ...paymentDraft,
                      bkashAccountType: e.target.value as PaymentSettings['bkashAccountType'],
                    })
                  }
                  className={`${inputCls} h-10 text-xs`}
                >
                  <option value="Personal" className="bg-[#181114]">
                    Personal
                  </option>
                  <option value="Merchant" className="bg-[#181114]">
                    Merchant
                  </option>
                  <option value="Agent" className="bg-[#181114]">
                    Agent
                  </option>
                </select>
              </div>

              <div className="bg-[#181114] border border-[#34252B] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#F07A35]">নগদ (Nagad)</h2>
                  <input
                    type="checkbox"
                    checked={paymentDraft.nagadEnabled}
                    onChange={(e) =>
                      setPaymentDraft({ ...paymentDraft, nagadEnabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#F07A35]"
                  />
                </div>
                <input
                  type="text"
                  value={paymentDraft.nagadNumber}
                  onChange={(e) =>
                    setPaymentDraft({ ...paymentDraft, nagadNumber: e.target.value })
                  }
                  placeholder="01XXXXXXXXX"
                  className={`${inputCls} h-10 font-mono text-sm`}
                />
                <select
                  value={paymentDraft.nagadAccountType}
                  onChange={(e) =>
                    setPaymentDraft({
                      ...paymentDraft,
                      nagadAccountType: e.target.value as PaymentSettings['nagadAccountType'],
                    })
                  }
                  className={`${inputCls} h-10 text-xs`}
                >
                  <option value="Personal" className="bg-[#181114]">
                    Personal
                  </option>
                  <option value="Merchant" className="bg-[#181114]">
                    Merchant
                  </option>
                  <option value="Agent" className="bg-[#181114]">
                    Agent
                  </option>
                </select>
              </div>
            </div>

            <div className="bg-[#181114] border border-[#34252B] rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">কুরিয়ার চার্জ (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={paymentDraft.courierCharge}
                  onChange={(e) =>
                    setPaymentDraft({
                      ...paymentDraft,
                      courierCharge: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className={`${inputCls} h-10 font-mono text-sm`}
                />
              </div>

              <div className="bg-[#181114] border border-[#34252B] rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold">Steadfast Courier API</h2>
                  <p className="text-xs text-[#9F8A90] mt-1">
                    API key ও secret key server-side D1 record-এ সংরক্ষিত হবে। Browser-এ key প্রকাশ হবে না।
                    Current official API host Packzy merchant dashboard-এর key ব্যবহার করবে।
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={courierSettingsDraft.enabled}
                    onChange={(e) =>
                      setCourierSettingsDraft({
                        ...courierSettingsDraft,
                        enabled: e.target.checked,
                      })
                    }
                  />
                  Steadfast integration চালু করুন
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="password"
                    value={courierSettingsDraft.apiKey}
                    onChange={(e) =>
                      setCourierSettingsDraft({ ...courierSettingsDraft, apiKey: e.target.value })
                    }
                    placeholder="Steadfast API Key"
                    className={`${inputCls} h-10 font-mono text-xs`}
                  />
                  <input
                    type="password"
                    value={courierSettingsDraft.secretKey}
                    onChange={(e) =>
                      setCourierSettingsDraft({ ...courierSettingsDraft, secretKey: e.target.value })
                    }
                    placeholder="Steadfast Secret Key"
                    className={`${inputCls} h-10 font-mono text-xs`}
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await saveCourierSettings(courierSettingsDraft);
                      setCourierSettingsDraft(courierSettingsDraft);
                    } catch (error) {
                      showToast(
                        error instanceof Error
                          ? error.message
                          : 'Steadfast API সেটিংস সংরক্ষণ ব্যর্থ।',
                        'error',
                      );
                    }
                  }}
                  className="h-10 px-5 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-xs font-semibold rounded-md cursor-pointer"
                >
                  Steadfast API সংরক্ষণ করুন
                </button>
                <button
                  type="button"
                  onClick={handleVerifyCourierSettings}
                  className="h-10 px-5 border border-[#D8B47A] text-[#D8B47A] text-xs font-semibold rounded-md cursor-pointer"
                >
                  Saved key verify
                </button>
                {courierVerification && (
                  <p className="text-xs text-[#5CC899] font-mono">{courierVerification}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ফ্রি ডেলিভারি সীমা (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={paymentDraft.freeDeliveryThreshold}
                  onChange={(e) =>
                    setPaymentDraft({
                      ...paymentDraft,
                      freeDeliveryThreshold: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className={`${inputCls} h-10 font-mono text-sm`}
                />
              </div>
            </div>

            <button
              type="submit"
              className="h-11 px-7 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-sm font-semibold rounded-md cursor-pointer"
            >
              পেমেন্ট সেটিংস সংরক্ষণ করুন
            </button>
          </form>
        )}

        {/* STOREFRONT & SEO */}
        {tab === 'site' && (
          <div className="max-w-3xl space-y-6">
            <h1 className="text-xl font-semibold text-[#F6EFEF]">
              ওয়েবসাইট, কনটেন্ট ও SEO / GEO নিয়ন্ত্রণ
            </h1>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsedFaqs = faqsDraft
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean)
                  .map((line) => {
                    const [question, ...rest] = line.split('|');
                    return {
                      question: question.trim(),
                      answer: rest.join('|').trim(),
                    };
                  })
                  .filter((f) => f.question && f.answer);
                saveSiteSettings({ ...siteDraft, faqs: parsedFaqs });
              }}
              className="bg-[#181114] border border-[#34252B] rounded-xl p-6 space-y-4 text-sm"
            >
              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={siteDraft.announcementEnabled}
                  onChange={(e) =>
                    setSiteDraft({ ...siteDraft, announcementEnabled: e.target.checked })
                  }
                  className="accent-[#8F2644]"
                />
                উপরের নোটিশ বার চালু রাখুন
              </label>
              <input
                type="text"
                value={siteDraft.announcementText}
                onChange={(e) => setSiteDraft({ ...siteDraft, announcementText: e.target.value })}
                className={`${inputCls} h-10 text-xs`}
              />

              <div className="pt-3 border-t border-[#34252B] space-y-3">
                <h2 className="text-xs font-semibold text-[#D8B47A]">হিরো সেকশন</h2>
                <input
                  type="text"
                  value={siteDraft.heroHeadline}
                  onChange={(e) => setSiteDraft({ ...siteDraft, heroHeadline: e.target.value })}
                  placeholder="হিরো হেডলাইন"
                  className={`${inputCls} h-10`}
                />
                <textarea
                  rows={2}
                  value={siteDraft.heroSubheadline}
                  onChange={(e) => setSiteDraft({ ...siteDraft, heroSubheadline: e.target.value })}
                  placeholder="হিরো সাব-হেডলাইন"
                  className={`${inputCls} py-2`}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([
                    ['heroImage', 'হিরো ছবি'],
                    ['discreetImage', 'ডিসক্রিট প্যাকেজিং ছবি'],
                  ] as const).map(([field, label]) => (
                    <label key={field} className="block text-xs font-medium text-[#D4C3C7]">
                      {label} · R2 upload
                      <input
                        type="file"
                        accept="image/*,.heic,.heif,.tif,.tiff,.bmp,.gif,.avif,.svg,.ico,.jxl"
                        disabled={siteImageUploading !== null}
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0];
                          void uploadSiteImage(field, file);
                          e.currentTarget.value = '';
                        }}
                        className="mt-1.5 block w-full text-xs text-[#D4C3C7] file:mr-3 file:rounded file:border-0 file:bg-[#34252B] file:px-3 file:py-2 file:text-xs file:text-white"
                      />
                      {siteImageUploading === field && (
                        <span className="mt-1 block text-[11px] text-[#D8B47A]">আপলোড হচ্ছে…</span>
                      )}
                      <span className="mt-1 block truncate font-mono text-[10px] text-[#9F8A90]">
                        {siteDraft[field]}
                      </span>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={siteDraft.supportPhone}
                    onChange={(e) => setSiteDraft({ ...siteDraft, supportPhone: e.target.value })}
                    placeholder="সাপোর্ট ফোন"
                    className={`${inputCls} h-10 font-mono text-xs`}
                  />
                </div>
                <input
                  type="text"
                  value={siteDraft.locationText}
                  onChange={(e) => setSiteDraft({ ...siteDraft, locationText: e.target.value })}
                  placeholder="লোকেশন (GEO SEO)"
                  className={`${inputCls} h-10 text-xs`}
                />
              </div>

              <div className="pt-3 border-t border-[#34252B] space-y-3">
                <h2 className="text-xs font-semibold text-[#D8B47A]">SEO / AEO / GEO মেটা তথ্য</h2>
                <input
                  type="text"
                  value={siteDraft.seoTitle}
                  onChange={(e) => setSiteDraft({ ...siteDraft, seoTitle: e.target.value })}
                  placeholder="SEO Title"
                  className={`${inputCls} h-10 text-xs`}
                />
                <textarea
                  rows={2}
                  value={siteDraft.seoDescription}
                  onChange={(e) => setSiteDraft({ ...siteDraft, seoDescription: e.target.value })}
                  placeholder="SEO Meta Description"
                  className={`${inputCls} py-2 text-xs`}
                />
                <input
                  type="text"
                  value={siteDraft.seoKeywords}
                  onChange={(e) => setSiteDraft({ ...siteDraft, seoKeywords: e.target.value })}
                  placeholder="SEO Keywords (কমা দিয়ে আলাদা)"
                  className={`${inputCls} h-10 text-xs`}
                />
                <input
                  type="text"
                  value={siteDraft.siteUrl}
                  onChange={(e) => setSiteDraft({ ...siteDraft, siteUrl: e.target.value })}
                  placeholder="ক্যানোনিকাল ওয়েবসাইট URL (যেমন: https://privatecarebd.com)"
                  className={`${inputCls} h-10 font-mono text-xs`}
                />
                <div>
                  <label className="block text-xs font-medium mb-1 text-[#D4C3C7]">
                    হোমপেজ FAQ (প্রতি লাইনে: প্রশ্ন | উত্তর)
                  </label>
                  <textarea
                    rows={5}
                    value={faqsDraft}
                    onChange={(e) => setFaqsDraft(e.target.value)}
                    className={`${inputCls} py-2 text-xs`}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="h-11 px-6 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-sm font-semibold rounded-md cursor-pointer"
              >
                ওয়েবসাইট সেটিংস সংরক্ষণ করুন
              </button>
            </form>

            {/* Backup & Restore */}
            <div className="bg-[#181114] border border-[#34252B] rounded-xl p-6 space-y-4">
              <h2 className="text-sm font-semibold text-[#F6EFEF]">ডেটা ব্যাকআপ ও রিস্টোর</h2>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-2 h-10 px-4 text-xs font-medium border border-[#3E2B32] text-[#F6EFEF] rounded-md hover:border-[#D8B47A] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>JSON ব্যাকআপ ডাউনলোড</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 h-10 px-4 text-xs font-medium border border-[#3E2B32] text-[#F6EFEF] rounded-md hover:border-[#D8B47A] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>ব্যাকআপ রিস্টোর করুন</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        )}

        {/* SECURITY */}
        {tab === 'security' && (
          <div className="max-w-lg space-y-6">
            <h1 className="text-xl font-semibold text-[#F6EFEF]">নিরাপত্তা ও পাসকোড</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSecErr('');
                setSecMsg('');
                if (newPass !== confirmPass) {
                  setSecErr('নতুন পাসকোড দুটি মেলেনি।');
                  return;
                }
                const res = await changeAdminPasscode(curPass, newPass);
                if (!res.ok) {
                  setSecErr(res.error || 'পরিবর্তন ব্যর্থ হয়েছে।');
                  return;
                }
                setSecMsg('পাসকোড সফলভাবে পরিবর্তন হয়েছে।');
                setCurPass('');
                setNewPass('');
                setConfirmPass('');
              }}
              className="bg-[#181114] border border-[#34252B] rounded-xl p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">বর্তমান পাসকোড</label>
                <input
                  type="password"
                  required
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  className={`${inputCls} h-10 text-sm`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  নতুন পাসকোড (কমপক্ষে ৬ অক্ষর)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className={`${inputCls} h-10 text-sm`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">নতুন পাসকোড নিশ্চিত করুন</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className={`${inputCls} h-10 text-sm`}
                />
              </div>
              {secErr && <p className="text-xs text-[#F28C9A]">{secErr}</p>}
              {secMsg && <p className="text-xs text-[#5CC899] font-medium">{secMsg}</p>}
              <button
                type="submit"
                className="h-10 px-5 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                পাসকোড আপডেট করুন
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Order Detail Modal with Courier Tracking ID Assignment */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-[#181114] rounded-xl border border-[#34252B] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-[#34252B] flex items-center justify-between bg-[#150E11]">
              <div>
                <p className="font-mono text-sm font-semibold text-[#D8B47A]">{selectedOrder.id}</p>
                <p className="text-[11px] text-[#9F8A90]">
                  {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="p-1.5 text-[#9F8A90] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 bg-[#120C0E] border border-[#34252B] rounded-lg space-y-1">
                  <p className="font-semibold text-[#F6EFEF]">{selectedOrder.customerName}</p>
                  <p className="font-mono tabular-nums text-[#D4C3C7]">
                    {selectedOrder.customerPhone}
                  </p>
                  <p className="text-[#D4C3C7]">{selectedOrder.customerAddress}</p>
                  <p className="text-[#9F8A90]">{selectedOrder.district}</p>
                  {selectedOrder.customerNote && (
                    <p className="pt-1 text-[#D8B47A]">নোট: {selectedOrder.customerNote}</p>
                  )}
                </div>

                <div className="p-3.5 bg-[#120C0E] border border-[#34252B] rounded-lg space-y-2">
                  <p className="font-semibold uppercase font-mono text-[#F6EFEF]">
                    পেমেন্ট: {selectedOrder.paymentMethod}
                  </p>
                  {selectedOrder.trxId && (
                    <>
                      <p className="text-[#D4C3C7]">
                        Sender:{' '}
                        <span className="font-mono tabular-nums">{selectedOrder.senderNumber}</span>
                      </p>
                      <p className="text-[#D4C3C7]">
                        TrxID:{' '}
                        <span className="font-mono font-semibold text-[#D8B47A]">
                          {selectedOrder.trxId}
                        </span>
                      </p>
                    </>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => updateOrderPaymentStatus(selectedOrder.id, 'verified')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
                        selectedOrder.paymentStatus === 'verified'
                          ? 'bg-[#1C5B43] text-white border-[#1C5B43]'
                          : 'bg-[#181114] border-[#34252B] text-[#D4C3C7] hover:border-[#5CC899]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => updateOrderPaymentStatus(selectedOrder.id, 'rejected')}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        selectedOrder.paymentStatus === 'rejected'
                          ? 'bg-[#8C1D2E] text-white border-[#8C1D2E]'
                          : 'bg-[#181114] border-[#34252B] text-[#D4C3C7] hover:border-[#F28C9A]'
                      }`}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>

              {/* Steadfast / Pathao Courier Tracking Assignment */}
              <div className="p-3.5 bg-[#120C0E] border border-[#34252B] rounded-lg space-y-2.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#D8B47A]">
                  <Truck className="w-3.5 h-3.5" />
                  <span>কুরিয়ার ও ট্র্যাকিং আইডি (Steadfast / Pathao)</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={handleSteadfastCreate} className="h-9 px-3.5 bg-[#8F2644] text-white font-semibold rounded-md cursor-pointer">
                    Steadfast parcel তৈরি
                  </button>
                  <button type="button" onClick={handleSteadfastStatus} className="h-9 px-3.5 border border-[#D8B47A] text-[#D8B47A] rounded-md cursor-pointer">
                    {selectedOrder?.courierStatus
                      ? `Tracking: ${selectedOrder.courierStatus}`
                      : 'Tracking status'}
                  </button>
                  <button type="button" onClick={() => selectedOrder && handleSteadfastFraudForOrder(selectedOrder)} className="h-9 px-3.5 border border-[#D8B47A] text-[#D8B47A] rounded-md cursor-pointer">
                    Delivery success
                  </button>
                </div>
                {courierActionMessage && <p className="text-[#5CC899]">{courierActionMessage}</p>}
                {courierRate !== null && <p className="font-mono text-[#D8B47A]">Rate: {formatBDT(courierRate)}</p>}
                {courierSuccessResult && (
                  <p className="font-semibold text-[#318565]">{courierSuccessResult}</p>
                )}
                {courierRawResult && (
                  <details className="text-[10px] text-[#9F8A90]">
                    <summary className="cursor-pointer">Raw API response</summary>
                    <pre className="mt-2 whitespace-pre-wrap break-all">{courierRawResult}</pre>
                  </details>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={courierDraft}
                    onChange={(e) => setCourierDraft(e.target.value as CourierProvider)}
                    className="h-9 px-2.5 bg-[#181114] border border-[#34252B] rounded-md text-[#F6EFEF]"
                  >
                    {COURIER_PROVIDERS.map((p) => (
                      <option key={p} value={p} className="bg-[#181114]">
                        {p}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={trackingDraft}
                    onChange={(e) => setTrackingDraft(e.target.value.toUpperCase())}
                    placeholder="যেমন: STF-904812"
                    className="flex-1 h-9 px-3 font-mono uppercase bg-[#181114] border border-[#34252B] rounded-md text-[#F6EFEF]"
                  />
                  <button
                    type="button"
                    onClick={() => updateOrderCourier(selectedOrder.id, courierDraft, trackingDraft)}
                    className="h-9 px-3.5 bg-[#8F2644] hover:bg-[#6F1C34] text-white font-semibold rounded-md cursor-pointer shrink-0"
                  >
                    সংরক্ষণ
                  </button>
                </div>
              </div>

              <div className="border border-[#34252B] rounded-lg divide-y divide-[#291D22]">
                {selectedOrder.items.map((item, i) => (
                  <div key={i} className="p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#F6EFEF]">{item.productName}</p>
                      <p className="text-[#9F8A90]">
                        {item.variantLabel} · লেবেল: {item.discreetLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(null)}
                      className="w-full h-10 border border-[#D8B47A] text-[#D8B47A] font-semibold rounded-md cursor-pointer"
                    >
                      বন্ধ করুন
                    </button>
                    <span className="font-mono tabular-nums whitespace-nowrap text-[#D4C3C7]">
                      {item.quantity} × {formatBDT(item.price)}
                    </span>
                  </div>
                ))}
                {selectedOrder.couponCode && selectedOrder.discountAmount ? (
                  <div className="p-3 bg-[#12201A] flex justify-between text-[#5CC899]">
                    <span>কুপন ছাড় ({selectedOrder.couponCode})</span>
                    <span className="font-mono tabular-nums">
                      -{formatBDT(selectedOrder.discountAmount)}
                    </span>
                  </div>
                ) : null}
                <div className="p-3 bg-[#150E11] flex justify-between font-semibold">
                  <span className="text-[#F6EFEF]">
                    মোট (কুরিয়ার {formatBDT(selectedOrder.deliveryCharge)} সহ)
                  </span>
                  <span className="font-mono tabular-nums text-[#D8B47A]">
                    {formatBDT(selectedOrder.total)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#F6EFEF]">অ্যাডমিন নোট</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="যেমন: কল করে কনফার্ম করা হয়েছে..."
                    className={`${inputCls} flex-1 h-9`}
                  />
                  <button
                    type="button"
                    onClick={() => updateOrderAdminNote(selectedOrder.id, noteDraft)}
                    className="h-9 px-3.5 bg-[#2A1D21] border border-[#3E2B32] text-[#F6EFEF] rounded-md cursor-pointer hover:border-[#D8B47A]"
                  >
                    সেভ
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#34252B]">
                <button
                  type="button"
                  onClick={() => {
                    deleteOrder(selectedOrder.id);
                    setSelectedOrderId(null);
                  }}
                  className="inline-flex items-center gap-1 text-[#F28C9A] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  অর্ডার মুছুন
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintSlip(selectedOrder)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 bg-[#8F2644] hover:bg-[#6F1C34] text-white rounded-md font-medium cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  কুরিয়ার স্লিপ প্রিন্ট
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Product Editor Modal */}
      {(creatingProduct || editingProduct) && (
        <AdminProductEditor
          initial={editingProduct}
          onUploadImage={uploadProductImage}
          onSave={(product) => {
            saveProduct(product);
            setCreatingProduct(false);
            setEditingProduct(null);
          }}
          onCancel={() => {
            setCreatingProduct(false);
            setEditingProduct(null);
          }}
        />
      )}

      {/* Discreet Thermal Invoice & Courier Dispatch Slip Generator */}
      {printOrder && (
        <AdminInvoiceModal order={printOrder} onClose={() => setPrintOrder(null)} />
      )}
    </div>
  );
};
