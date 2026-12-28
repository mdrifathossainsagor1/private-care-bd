import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Lock, Plus, Sparkles, Tag, Trash2, Truck, X } from 'lucide-react';
import { BD_DISTRICTS } from '../data/defaults';
import { useStore } from '../context/StoreContext';
import { Order, OrderItem, PaymentMethod } from '../types';
import { formatBDT, normalizeCouponCode } from '../utils/security';
import { ImageWithFallback } from './ImageWithFallback';
import { ZeroAdvanceBanner } from './ZeroAdvanceBanner';

interface OrderFormProps {
  items: OrderItem[];
  onSuccess?: (order: Order) => void;
  compact?: boolean;
  submitLabel?: string;
}

export const OrderForm: React.FC<OrderFormProps> = ({
  items,
  onSuccess,
  compact = false,
  submitLabel,
}) => {
  const {
    products,
    paymentSettings,
    savedProfile,
    clearSavedCustomerProfile,
    computeDeliveryCharge,
    computeBundleDiscount,
    validateCoupon,
    placeOrder,
    showToast,
  } = useStore();

  const [customerName, setCustomerName] = useState(savedProfile?.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(savedProfile?.customerPhone || '');
  const [district, setDistrict] = useState(savedProfile?.district || 'ঢাকা');
  const [customerAddress, setCustomerAddress] = useState(savedProfile?.customerAddress || '');
  const [customerNote, setCustomerNote] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [addBump, setAddBump] = useState(false);

  const defaultMethod: PaymentMethod = paymentSettings.codEnabled
    ? 'cod'
    : paymentSettings.bkashEnabled
      ? 'bkash'
      : 'nagad';
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultMethod);
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponError, setCouponError] = useState('');
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync saved profile if user opens checkout later with stored profile
  useEffect(() => {
    if (savedProfile && !customerName && !customerPhone && !customerAddress) {
      setCustomerName(savedProfile.customerName);
      setCustomerPhone(savedProfile.customerPhone);
      setDistrict(savedProfile.district || 'ঢাকা');
      setCustomerAddress(savedProfile.customerAddress);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedProfile]);

  // Sync payment method if toggled in admin
  useEffect(() => {
    if (paymentMethod === 'cod' && !paymentSettings.codEnabled) {
      setPaymentMethod(paymentSettings.bkashEnabled ? 'bkash' : 'nagad');
    } else if (paymentMethod === 'bkash' && !paymentSettings.bkashEnabled) {
      setPaymentMethod(paymentSettings.codEnabled ? 'cod' : 'nagad');
    } else if (paymentMethod === 'nagad' && !paymentSettings.nagadEnabled) {
      setPaymentMethod(paymentSettings.codEnabled ? 'cod' : 'bkash');
    }
  }, [paymentSettings, paymentMethod]);

  // Pick a genuine catalog order-bump product not already in the current order
  const bumpProduct = useMemo(() => {
    const existingIds = new Set(items.map((i) => i.productId));
    const candidates = products
      .filter((p) => p.active && p.stock > 0 && !existingIds.has(p.id))
      .sort((a, b) => a.price - b.price);
    return candidates[0] || null;
  }, [products, items]);

  const effectiveItems: OrderItem[] = useMemo(() => {
    if (!addBump || !bumpProduct) return items;
    const defaultVariant = bumpProduct.variants[0];
    const bumpItem: OrderItem = {
      productId: bumpProduct.id,
      productName: bumpProduct.name,
      discreetLabel: bumpProduct.discreetLabel,
      variantLabel: defaultVariant?.label || 'স্ট্যান্ডার্ড',
      price: defaultVariant?.price ?? bumpProduct.price,
      quantity: 1,
      image: bumpProduct.image,
    };
    return [...items, bumpItem];
  }, [items, addBump, bumpProduct]);

  const subtotal = effectiveItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const bundleResult = computeBundleDiscount(effectiveItems);
  const bundleDiscountAmount = bundleResult.discountAmount;
  const afterBundleSubtotal = Math.max(0, subtotal - bundleDiscountAmount);
  const activeCouponCheck = appliedCouponCode
    ? validateCoupon(appliedCouponCode, afterBundleSubtotal)
    : null;
  const discountAmount = activeCouponCheck?.ok ? activeCouponCheck.discountAmount || 0 : 0;
  const discountedSubtotal = Math.max(0, afterBundleSubtotal - discountAmount);
  const deliveryCharge = computeDeliveryCharge(discountedSubtotal);
  const total = discountedSubtotal + deliveryCharge;
  const qualifiesFreeDelivery =
    paymentSettings.freeDeliveryThreshold > 0 &&
    discountedSubtotal >= paymentSettings.freeDeliveryThreshold;

  // Clear applied coupon if cart changes make it invalid
  useEffect(() => {
    if (appliedCouponCode && activeCouponCheck && !activeCouponCheck.ok) {
      setAppliedCouponCode(null);
      setCouponError(activeCouponCheck.error || '');
    }
  }, [appliedCouponCode, activeCouponCheck]);

  const handleApplyCoupon = () => {
    setCouponError('');
    const check = validateCoupon(couponInput, afterBundleSubtotal);
    if (!check.ok || !check.coupon) {
      setCouponError(check.error || 'কুপন কোডটি সঠিক নয়।');
      return;
    }
    setAppliedCouponCode(check.coupon.code);
    setCouponInput('');
    showToast(`কুপন ${check.coupon.code} প্রয়োগ হয়েছে (-${formatBDT(check.discountAmount || 0)})`);
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode(null);
    setCouponError('');
  };

  const handleClearSavedProfile = () => {
    clearSavedCustomerProfile();
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setDistrict('ঢাকা');
  };

  const handleCopyNumber = async (num: string, label: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedField(label);
      showToast(`${label} নম্বর কপি হয়েছে`);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      showToast('নম্বর কপি করা যায়নি, অনুগ্রহ করে হাতে লিখুন', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const res = await placeOrder({
      customerName,
      customerPhone,
      customerAddress,
      district,
      deliveryZone: 'standard',
      customerNote,
      items: effectiveItems,
      paymentMethod,
      senderNumber: paymentMethod === 'cod' ? undefined : senderNumber,
      trxId: paymentMethod === 'cod' ? undefined : trxId,
      couponCode: appliedCouponCode || undefined,
      saveAddress,
    });

    setSubmitting(false);
    if (!res.ok || !res.order) {
      setError(res.error || 'অর্ডার সম্পন্ন করা যায়নি।');
      return;
    }

    if (!saveAddress) {
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
    }
    setCustomerNote('');
    setSenderNumber('');
    setTrxId('');
    setAddBump(false);
    setAppliedCouponCode(null);
    setCouponInput('');
    setCouponError('');
    if (onSuccess) onSuccess(res.order);
  };

  const bumpPrice = bumpProduct
    ? bumpProduct.variants[0]?.price ?? bumpProduct.price
    : 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* Prominent Zero-Advance Trust Banner with Hover & Pulsing Halo */}
      {paymentSettings.codEnabled && (
        <ZeroAdvanceBanner
          variant="compact"
          title="১ টাকাও অগ্রিম দেওয়া লাগবে না"
          subtitle="পণ্য হাতে পেয়ে সিল ও প্যাকেট দেখে তারপর টাকা দিবেন। ১০০% গোপনীয় ডেলিভারি।"
        />
      )}

      {/* Saved Address Indicator */}
      {savedProfile && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#22181C] border border-[#34252B] text-xs">
          <span className="text-[#D4C3C7]">
            সেভ করা ঠিকানা অটো-ফিল হয়েছে ({savedProfile.customerPhone})
          </span>
          <button
            type="button"
            onClick={handleClearSavedProfile}
            className="inline-flex items-center gap-1 text-[#F28C9A] hover:text-white cursor-pointer shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            মুছুন
          </button>
        </div>
      )}

      {/* Customer Name & Phone */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
            আপনার পূর্ণ নাম <span className="text-[#F28C9A]">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={120}
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="যেমন: তানভীর আহমেদ"
            className="w-full h-11 px-3.5 text-sm bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A] focus:ring-2 focus:ring-[#D8B47A]/20 transition-colors"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
            মোবাইল নম্বর (১১ সংখ্যা) <span className="text-[#F28C9A]">*</span>
          </label>
          <input
            type="tel"
            required
            maxLength={16}
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full h-11 px-3.5 text-sm font-mono tabular-nums bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A] focus:ring-2 focus:ring-[#D8B47A]/20 transition-colors"
          />
        </div>
      </div>

      {/* District & Single Flat Courier Charge */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
            জেলা নির্বাচন করুন
          </label>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="w-full h-11 px-3 text-sm bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] focus:outline-none focus:border-[#D8B47A] focus:ring-2 focus:ring-[#D8B47A]/20 transition-colors"
          >
            {BD_DISTRICTS.map((d) => (
              <option key={d} value={d} className="bg-[#181114] text-[#F6EFEF]">
                {d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
            কুরিয়ার চার্জ (সারাদেশে একই রেট)
          </label>
          <div className="h-11 px-3.5 rounded-md border border-[#34252B] bg-[#161013] flex items-center justify-between text-xs">
            <span className="text-[#D4C3C7]">হোম ডেলিভারি কুরিয়ার চার্জ</span>
            <span className="font-mono tabular-nums font-semibold text-[#5CC899]">
              {qualifiesFreeDelivery ? 'ফ্রি' : formatBDT(paymentSettings.courierCharge)}
            </span>
          </div>
        </div>
      </div>

      {/* Full Address */}
      <div>
        <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
          সম্পূর্ণ ঠিকানা (বাসা, রোড, এলাকা) <span className="text-[#F28C9A]">*</span>
        </label>
        <textarea
          required
          rows={compact ? 2 : 3}
          maxLength={320}
          value={customerAddress}
          onChange={(e) => setCustomerAddress(e.target.value)}
          placeholder="যেমন: বাসা ১৪, রোড ৬, সেক্টর ৩, উত্তরা, ঢাকা"
          className="w-full px-3.5 py-2.5 text-sm bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A] focus:ring-2 focus:ring-[#D8B47A]/20 transition-colors resize-none"
        />
      </div>

      <label className="flex items-center gap-2 text-xs text-[#D4C3C7] cursor-pointer select-none">
        <input
          type="checkbox"
          checked={saveAddress}
          onChange={(e) => setSaveAddress(e.target.checked)}
          className="accent-[#8F2644] w-4 h-4 rounded"
        />
        <span>পরবর্তী দ্রুত রি-অর্ডারের জন্য আমার এই ঠিকানা এই ব্রাউজারে সেভ রাখুন</span>
      </label>

      {!compact && (
        <div>
          <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
            অতিরিক্ত নির্দেশনা (ঐচ্ছিক)
          </label>
          <input
            type="text"
            maxLength={250}
            value={customerNote}
            onChange={(e) => setCustomerNote(e.target.value)}
            placeholder="যেমন: কল করে নিচে ডাকবেন / গিফট উইশ কার্ডে লিখুন..."
            className="w-full h-11 px-3.5 text-sm bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A] focus:ring-2 focus:ring-[#D8B47A]/20 transition-colors"
          />
        </div>
      )}

      {/* Order Bump Upsell Add-on */}
      {bumpProduct && (
        <label
          className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
            addBump
              ? 'bg-[#26161C] border-[#D8B47A]'
              : 'bg-[#161013] border-[#34252B] hover:border-[#D8B47A]/55'
          }`}
        >
          <input
            type="checkbox"
            checked={addBump}
            onChange={(e) => setAddBump(e.target.checked)}
            className="mt-1 accent-[#D8B47A] w-4 h-4 shrink-0"
          />
          <ImageWithFallback
            src={bumpProduct.image}
            alt={bumpProduct.name}
            className="w-14 h-14 rounded-md object-cover bg-[#22181C] shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D8B47A]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>দম্পতিদের পছন্দের অ্যাড-অন যোগ করুন</span>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#F6EFEF] mt-0.5 line-clamp-1">
              {bumpProduct.name}
            </p>
            <div className="mt-1 flex items-center gap-2 text-xs">
              <span className="font-mono tabular-nums font-bold text-[#D8B47A]">
                +{formatBDT(bumpPrice)}
              </span>
              {bumpProduct.comparePrice && bumpProduct.comparePrice > bumpPrice && (
                <span className="font-mono tabular-nums line-through text-[#9F8A90]">
                  {formatBDT(bumpProduct.comparePrice)}
                </span>
              )}
              <span className="text-[11px] text-[#9F8A90] inline-flex items-center gap-0.5">
                <Plus className="w-3 h-3" />
                একই বক্সে আসবে
              </span>
            </div>
          </div>
        </label>
      )}

      {/* Payment Method Selection */}
      <div className="space-y-3 pt-1">
        <p className="text-xs font-semibold text-[#F6EFEF]">পেমেন্ট পদ্ধতি নির্বাচন করুন</p>

        <div className="space-y-2.5">
          {paymentSettings.codEnabled && (
            <label
              className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                paymentMethod === 'cod'
                  ? 'border-[#5CC899]/70 bg-[#12201A]'
                  : 'border-[#34252B] bg-[#161013] hover:border-[#5CC899]/35'
              }`}
            >
              <input
                type="radio"
                name={`payment-${compact ? 'drawer' : 'page'}`}
                value="cod"
                checked={paymentMethod === 'cod'}
                onChange={() => setPaymentMethod('cod')}
                className="mt-1 accent-[#5CC899]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[#F6EFEF]">
                    ক্যাশ অন ডেলিভারি (প্রস্তাবিত)
                  </span>
                  <span className="text-xs font-semibold text-[#5CC899]">অগ্রিম ৳০</span>
                </div>
                <p className="text-xs text-[#D4C3C7] mt-0.5 leading-relaxed">
                  আগে একটাকাও অগ্রিম দিতে হবে না। পণ্য হাতে পেয়ে দেখে তারপর পেমেন্ট করবেন।
                </p>
              </div>
            </label>
          )}

          {paymentSettings.bkashEnabled && (
            <label
              className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                paymentMethod === 'bkash'
                  ? 'border-[#E24B84]/75 bg-[#2A131E]'
                  : 'border-[#34252B] bg-[#161013] hover:border-[#E24B84]/40'
              }`}
            >
              <input
                type="radio"
                name={`payment-${compact ? 'drawer' : 'page'}`}
                value="bkash"
                checked={paymentMethod === 'bkash'}
                onChange={() => setPaymentMethod('bkash')}
                className="mt-1 accent-[#E24B84]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F6EFEF]">
                    বিকাশ পেমেন্ট (bKash · TrxID)
                  </span>
                  <span className="text-xs text-[#9F8A90]">
                    {paymentSettings.bkashAccountType}
                  </span>
                </div>
                <p className="text-xs text-[#D4C3C7] mt-0.5">
                  Send Money / Payment করে Transaction ID সাবমিট করুন।
                </p>
              </div>
            </label>
          )}

          {paymentSettings.nagadEnabled && (
            <label
              className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                paymentMethod === 'nagad'
                  ? 'border-[#F07A35]/75 bg-[#29170F]'
                  : 'border-[#34252B] bg-[#161013] hover:border-[#F07A35]/40'
              }`}
            >
              <input
                type="radio"
                name={`payment-${compact ? 'drawer' : 'page'}`}
                value="nagad"
                checked={paymentMethod === 'nagad'}
                onChange={() => setPaymentMethod('nagad')}
                className="mt-1 accent-[#F07A35]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F6EFEF]">
                    নগদ পেমেন্ট (Nagad · TrxID)
                  </span>
                  <span className="text-xs text-[#9F8A90]">
                    {paymentSettings.nagadAccountType}
                  </span>
                </div>
                <p className="text-xs text-[#D4C3C7] mt-0.5">
                  Send Money / Payment করে Transaction ID সাবমিট করুন।
                </p>
              </div>
            </label>
          )}
        </div>

        {/* bKash / Nagad Instructions & TrxID Inputs */}
        {(paymentMethod === 'bkash' || paymentMethod === 'nagad') && (
          <div className="p-4 rounded-lg bg-[#161013] border border-[#34252B] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#34252B]">
              <div className="text-xs text-[#D4C3C7]">
                <p className="font-semibold text-[#F6EFEF]">
                  {paymentMethod === 'bkash' ? 'বিকাশ' : 'নগদ'}{' '}
                  {paymentMethod === 'bkash'
                    ? paymentSettings.bkashAccountType
                    : paymentSettings.nagadAccountType}{' '}
                  নম্বর
                </p>
                <p className="mt-0.5">
                  মোট প্রদেয়:{' '}
                  <strong className="font-mono tabular-nums text-[#D8B47A]">
                    {formatBDT(total)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopyNumber(
                    paymentMethod === 'bkash'
                      ? paymentSettings.bkashNumber
                      : paymentSettings.nagadNumber,
                    paymentMethod === 'bkash' ? 'বিকাশ' : 'নগদ',
                  )
                }
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-mono font-semibold bg-[#22181C] border border-[#3E2B32] rounded-md text-[#F6EFEF] hover:border-[#D8B47A] transition-colors cursor-pointer tabular-nums"
              >
                <span>
                  {paymentMethod === 'bkash'
                    ? paymentSettings.bkashNumber
                    : paymentSettings.nagadNumber}
                </span>
                {copiedField ? (
                  <Check className="w-3.5 h-3.5 text-[#5CC899]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#9F8A90]" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#F6EFEF] mb-1">
                  যে নম্বর থেকে পাঠিয়েছেন <span className="text-[#F28C9A]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  maxLength={16}
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] focus:outline-none focus:border-[#D8B47A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F6EFEF] mb-1">
                  Transaction ID (TrxID) <span className="text-[#F28C9A]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                  placeholder="যেমন: BKS9X4M2P7"
                  className="w-full h-10 px-3 text-sm font-mono uppercase bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] focus:outline-none focus:border-[#D8B47A]"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Coupon / Discount Code Section */}
      <div className="pt-3 border-t border-[#34252B] space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F6EFEF]">
          <Tag className="w-3.5 h-3.5 text-[#D8B47A]" />
          <span>কুপন বা ডিসকাউন্ট কোড (ঐচ্ছিক)</span>
        </div>

        {appliedCouponCode && discountAmount > 0 ? (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-[#12201A] border border-[#284E3F] text-xs">
            <div className="min-w-0">
              <span className="font-mono font-semibold text-[#5CC899]">{appliedCouponCode}</span>
              <span className="text-[#BFE9D5] ml-2">
                প্রয়োগ হয়েছে (-{formatBDT(discountAmount)})
              </span>
            </div>
            <button
              type="button"
              onClick={handleRemoveCoupon}
              className="p-1 text-[#D4C3C7] hover:text-[#F28C9A] cursor-pointer shrink-0"
              aria-label="কুপন সরান"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => {
                setCouponInput(normalizeCouponCode(e.target.value));
                if (couponError) setCouponError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyCoupon();
                }
              }}
              placeholder="যেমন: WELCOME10"
              className="flex-1 h-10 px-3 text-xs font-mono uppercase bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A]"
            />
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="h-10 px-4 text-xs font-semibold border border-[#D8B47A] text-[#D8B47A] bg-transparent hover:bg-[#D8B47A]/15 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              প্রয়োগ করুন
            </button>
          </div>
        )}

        {couponError && (
          <p className="text-[11px] font-medium text-[#F28C9A]">{couponError}</p>
        )}
      </div>

      {/* Price Summary */}
      <div className="pt-3 border-t border-[#34252B] space-y-2 text-sm">
        <div className="flex items-center justify-between text-[#D4C3C7]">
          <span>
            সাবটোটাল ({effectiveItems.reduce((s, i) => s + i.quantity, 0)}টি পণ্য)
          </span>
          <span className="font-mono tabular-nums">{formatBDT(subtotal)}</span>
        </div>
        {bundleDiscountAmount > 0 && (
          <div className="flex items-center justify-between text-[#5CC899]">
            <span>{bundleResult.tierLabel}</span>
            <span className="font-mono tabular-nums font-medium">
              -{formatBDT(bundleDiscountAmount)}
            </span>
          </div>
        )}
        {discountAmount > 0 && appliedCouponCode && (
          <div className="flex items-center justify-between text-[#5CC899]">
            <span>ডিসকাউন্ট ({appliedCouponCode})</span>
            <span className="font-mono tabular-nums font-medium">
              -{formatBDT(discountAmount)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between text-[#D4C3C7]">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-[#9F8A90]" />
            কুরিয়ার চার্জ
          </span>
          <span className="font-mono tabular-nums">
            {deliveryCharge === 0 ? (
              <span className="text-[#5CC899] font-semibold">ফ্রি</span>
            ) : (
              formatBDT(deliveryCharge)
            )}
          </span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-[#34252B] text-base font-semibold text-[#F6EFEF]">
          <span>মোট প্রদেয়</span>
          <span className="font-mono tabular-nums text-[#D8B47A]">{formatBDT(total)}</span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="text-xs font-medium text-[#F28C9A] bg-[#2B141A] border border-[#5B2532] rounded-md px-3.5 py-2.5"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || effectiveItems.length === 0}
        className="w-full h-12 px-5 bg-[#8F2644] hover:bg-[#6F1C34] border border-[#B03D5D]/40 disabled:opacity-50 text-white text-sm sm:text-base font-semibold rounded-md transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-[#8F2644]/25"
      >
        <span>
          {submitLabel ||
            (paymentMethod === 'cod'
              ? `অর্ডার কনফার্ম করুন — অগ্রিম ৳০ (${formatBDT(total)})`
              : `পেমেন্ট তথ্যসহ অর্ডার কনফার্ম করুন (${formatBDT(total)})`)}
        </span>
      </button>

      <p className="text-[11px] text-[#9F8A90] text-center flex items-center justify-center gap-1.5">
        <Lock className="w-3 h-3 shrink-0" />
        আপনার তথ্য সম্পূর্ণ গোপন রাখা হয় এবং শুধুমাত্র ডেলিভারির কাজে ব্যবহৃত হয়।
      </p>
    </form>
  );
};
