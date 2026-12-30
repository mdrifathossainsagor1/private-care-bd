import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Package,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order, OrderStatus } from '../types';
import {
  formatBDT,
  formatDateTime,
  isValidBdPhone,
  normalizeBdPhone,
} from '../utils/security';
import { TurnstileWidget } from '../components/TurnstileWidget';

interface TrackOrderPageProps {
  onNavigate: (hash: string) => void;
}

const STATUS_META: Record<OrderStatus, { label: string; desc: string; icon: React.ReactNode }> = {
  pending: {
    label: 'অপেক্ষমাণ (Pending)',
    desc: 'আমাদের প্রতিনিধি শীঘ্রই কল করে অর্ডারটি নিশ্চিত করবেন।',
    icon: <Clock className="w-5 h-5 text-[#D8B47A]" />,
  },
  confirmed: {
    label: 'নিশ্চিত হয়েছে (Confirmed)',
    desc: 'আপনার পার্সেলটি সম্পূর্ণ গোপনীয় বক্সে প্রস্তুত করা হচ্ছে।',
    icon: <Package className="w-5 h-5 text-[#E88CA6]" />,
  },
  shipped: {
    label: 'ডেলিভারির পথে (Shipped)',
    desc: 'পার্সেলটি কুরিয়ারে পাঠানো হয়েছে। শীঘ্রই আপনার ঠিকানায় পৌঁছাবে।',
    icon: <Truck className="w-5 h-5 text-[#5CC899]" />,
  },
  delivered: {
    label: 'সম্পন্ন হয়েছে (Delivered)',
    desc: 'পার্সেলটি সফলভাবে ডেলিভারি করা হয়েছে। আমাদের সাথে থাকার জন্য ধন্যবাদ।',
    icon: <CheckCircle2 className="w-5 h-5 text-[#5CC899]" />,
  },
  cancelled: {
    label: 'বাতিল হয়েছে (Cancelled)',
    desc: 'এই অর্ডারটি বাতিল করা হয়েছে। প্রয়োজনে আমাদের সাপোর্টে যোগাযোগ করুন।',
    icon: <XCircle className="w-5 h-5 text-[#F28C9A]" />,
  },
};

const PIPELINE_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'pending', label: 'গৃহীত' },
  { status: 'confirmed', label: 'প্যাকিং' },
  { status: 'shipped', label: 'কুরিয়ারে' },
  { status: 'delivered', label: 'ডেলিভার্ড' },
];

export const TrackOrderPage: React.FC<TrackOrderPageProps> = ({ onNavigate }) => {
  const { trackOrder, siteSettings, showToast } = useStore();
  const [orderId, setOrderId] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<Order | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [searching, setSearching] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnstileToken) {
      showToast('অনুগ্রহ করে নিরাপত্তা যাচাই সম্পন্ন হওয়া পর্যন্ত অপেক্ষা করুন।', 'error');
      return;
    }
    setSearching(true);
    try {
      const normalizedPhone = normalizeBdPhone(customerPhone);
      if (!isValidBdPhone(normalizedPhone)) {
        setResult(null);
        setSearched(false);
        showToast('সঠিক ১১ সংখ্যার অর্ডার মোবাইল নম্বর দিন।', 'error');
        return;
      }
      const found = await trackOrder(orderId, normalizedPhone, turnstileToken);
      setResult(found);
      setSearched(true);
    } catch (error) {
      setResult(null);
      setSearched(false);
      showToast(
        error instanceof Error ? error.message : 'অর্ডার খুঁজে পাওয়া যায়নি।',
        'error',
      );
    } finally {
      setSearching(false);
      setTurnstileToken(null);
      setTurnstileResetKey((key) => key + 1);
    }
  };

  const handleCopyTracking = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedTracking(true);
      showToast('কুরিয়ার ট্র্যাকিং আইডি কপি হয়েছে');
      window.setTimeout(() => setCopiedTracking(false), 1800);
    } catch {
      showToast('কপি করা যায়নি', 'error');
    }
  };

  const handleDownloadPdf = async () => {
    if (!result) return;
    setDownloadingPdf(true);
    const { downloadOrderSlipPdf } = await import('../utils/orderSlipPdf');
    const ok = await downloadOrderSlipPdf(result, siteSettings);
    setDownloadingPdf(false);
    if (ok) {
      showToast('অর্ডার স্লিপ PDF ডাউনলোড হয়েছে');
    } else {
      showToast('PDF ডাউনলোড করা যায়নি', 'error');
    }
  };

  const activeStepIdx = result
    ? result.orderStatus === 'cancelled'
      ? -1
      : PIPELINE_STEPS.findIndex((s) => s.status === result.orderStatus)
    : -1;

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16 min-h-[70vh]">
      <button
        type="button"
        onClick={() => onNavigate('#/')}
        className="inline-flex items-center gap-1.5 text-xs text-[#D4C3C7] hover:text-[#D8B47A] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>হোমপেজে ফিরে যান</span>
      </button>

      <h1 className="font-serif-bn text-2xl sm:text-3xl font-semibold text-[#F6EFEF]">
        আপনার অর্ডার লাইভ ট্র্যাক করুন
      </h1>
      <p className="mt-2 text-sm text-[#D4C3C7]">
        আপনার অর্ডারের তথ্য সুরক্ষিত রাখতে অর্ডার আইডি ও অর্ডারের সময় ব্যবহৃত পুরো মোবাইল নম্বর দিন।
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 bg-[#181114] border border-[#34252B] rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
              অর্ডার আইডি
            </label>
            <input
              type="text"
              required
              maxLength={24}
              value={orderId}
              onChange={(e) => setOrderId(e.target.value.toUpperCase())}
              placeholder="যেমন: PCB-MY64T67V-AB12CD34"
              className="w-full h-11 px-3.5 text-sm font-mono uppercase bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#F6EFEF] mb-1.5">
              অর্ডারের মোবাইল নম্বর
            </label>
            <input
              type="tel"
              required
              maxLength={15}
              value={customerPhone}
              onChange={(e) =>
                setCustomerPhone(e.target.value.replace(/[^\d]/g, '').slice(0, 15))
              }
              placeholder="যেমন: 01712345678"
              className="w-full h-11 px-3.5 text-sm font-mono tabular-nums bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A]"
            />
          </div>
        </div>

        <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileResetKey} />

        <button
          type="submit"
          disabled={searching || !turnstileToken}
          className="w-full h-11 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Search className="w-4 h-4" />
          <span>{searching ? 'খোঁজা হচ্ছে…' : 'অর্ডার খুঁজুন'}</span>
        </button>
      </form>

      {searched && !result && (
        <div className="mt-6 bg-[#2B141A] border border-[#5B2532] rounded-xl p-5 text-sm text-[#F28C9A]">
          এই অর্ডার আইডি ও মোবাইল নম্বরের সাথে কোনো অর্ডার মেলেনি। অনুগ্রহ করে তথ্য আবার যাচাই
          করুন।
        </div>
      )}

      {result && (
        <div className="mt-6 bg-[#181114] border border-[#34252B] rounded-xl p-6 space-y-6">
          <div className="flex items-start gap-3 pb-4 border-b border-[#34252B]">
            {STATUS_META[result.orderStatus].icon}
            <div className="flex-1 min-w-0">
              <p className="font-mono text-xs text-[#9F8A90] tabular-nums">{result.id}</p>
              <h2 className="text-base font-semibold text-[#F6EFEF] mt-0.5">
                {STATUS_META[result.orderStatus].label}
              </h2>
              <p className="text-xs text-[#D4C3C7] mt-1">
                {STATUS_META[result.orderStatus].desc}
              </p>
            </div>
          </div>

          {/* Live 4-Step Progress Pipeline */}
          {activeStepIdx >= 0 && (
            <div className="grid grid-cols-4 gap-2">
              {PIPELINE_STEPS.map((step, idx) => {
                const done = idx <= activeStepIdx;
                return (
                  <div key={step.status} className="text-center">
                    <div
                      className={`h-1.5 rounded-full mb-2 transition-colors ${
                        done ? 'bg-[#5CC899]' : 'bg-[#34252B]'
                      }`}
                    />
                    <p
                      className={`text-[11px] font-medium ${
                        done ? 'text-[#BFE9D5]' : 'text-[#7E6A70]'
                      }`}
                    >
                      {step.label}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Courier Provider & Copyable Tracking ID */}
          {(result.courierProvider || result.courierTrackingId) && (
            <div className="p-4 rounded-lg bg-[#120C0E] border border-[#34252B] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-[#9F8A90]">কুরিয়ার পার্টনার</p>
                <p className="text-sm font-semibold text-[#F6EFEF]">
                  {result.courierProvider || 'কুরিয়ার সার্ভিস'}
                </p>
              </div>
              {result.courierTrackingId && (
                <button
                  type="button"
                  onClick={() => handleCopyTracking(result.courierTrackingId!)}
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-mono font-semibold bg-[#22181C] border border-[#3E2B32] rounded-md text-[#D8B47A] hover:border-[#D8B47A] cursor-pointer"
                >
                  <span>{result.courierTrackingId}</span>
                  {copiedTracking ? (
                    <Check className="w-3.5 h-3.5 text-[#5CC899]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#9F8A90]" />
                  )}
                </button>
              )}
            </div>
          )}

          {/* Chronological Live Timeline */}
          {result.timeline && result.timeline.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#D8B47A]">অর্ডার আপডেট টাইমলাইন</p>
              <ol className="relative border-l border-[#34252B] ml-2 space-y-4">
                {[...result.timeline].reverse().map((ev, i) => (
                  <li key={`${ev.timestamp}-${i}`} className="ml-4">
                    <span
                      className={`absolute -left-1.5 mt-1 w-3 h-3 rounded-full border-2 border-[#181114] ${
                        i === 0 ? 'bg-[#5CC899]' : 'bg-[#6F5860]'
                      }`}
                    />
                    <p className="text-xs font-medium text-[#F6EFEF]">{ev.label}</p>
                    <p className="text-[11px] text-[#9F8A90] font-mono tabular-nums mt-0.5">
                      {formatDateTime(ev.timestamp)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <dl className="space-y-2.5 text-sm pt-4 border-t border-[#34252B]">
            <div className="flex justify-between gap-4">
              <dt className="text-[#9F8A90]">অর্ডারের সময়</dt>
              <dd className="text-[#F6EFEF]">{formatDateTime(result.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#9F8A90]">পেমেন্ট মাধ্যম</dt>
              <dd className="text-[#F6EFEF] font-medium">
                {result.paymentMethod === 'cod'
                  ? 'ক্যাশ অন ডেলিভারি (অগ্রিম ৳০)'
                  : `${result.paymentMethod === 'bkash' ? 'বিকাশ' : 'নগদ'} (${
                      result.paymentStatus === 'verified'
                        ? 'যাচাইকৃত'
                        : result.paymentStatus === 'rejected'
                          ? 'পুনরায় যাচাই প্রয়োজন'
                          : 'যাচাই চলছে'
                    })`}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#9F8A90]">ডেলিভারি এলাকা</dt>
              <dd className="text-[#F6EFEF]">{result.district}</dd>
            </div>
            <div className="flex justify-between gap-4 pt-2 border-t border-[#34252B] font-semibold">
              <dt className="text-[#F6EFEF]">মোট বিল</dt>
              <dd className="font-mono tabular-nums text-[#D8B47A]">{formatBDT(result.total)}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="w-full h-11 px-4 border border-[#D8B47A] text-[#D8B47A] hover:bg-[#D8B47A]/15 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>
              {downloadingPdf ? 'PDF তৈরি হচ্ছে...' : 'অর্ডার স্লিপ ও ট্র্যাকিং গাইড (PDF)'}
            </span>
          </button>
        </div>
      )}
    </main>
  );
};
