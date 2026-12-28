import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Printer, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBDT, formatDateTime } from '../utils/security';

interface OrderConfirmationModalProps {
  onNavigate: (hash: string) => void;
}

export const OrderConfirmationModal: React.FC<OrderConfirmationModalProps> = ({
  onNavigate,
}) => {
  const { recentOrder, setRecentOrder, siteSettings, showToast } = useStore();
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  if (!recentOrder) return null;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(recentOrder.id);
      setCopied(true);
      showToast('অর্ডার কোড কপি হয়েছে');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('কপি করা যায়নি', 'error');
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    const { downloadOrderSlipPdf } = await import('../utils/orderSlipPdf');
    const ok = await downloadOrderSlipPdf(recentOrder, siteSettings);
    setDownloadingPdf(false);
    if (ok) {
      showToast('অর্ডার স্লিপ ও ট্র্যাকিং গাইড PDF ডাউনলোড হয়েছে');
    } else {
      showToast('PDF ডাউনলোড করা যায়নি, প্রিন্ট অপশন ব্যবহার করুন', 'error');
    }
  };

  const handlePrintSlip = () => {
    window.setTimeout(() => window.print(), 80);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="অর্ডার নিশ্চিতকরণ"
    >
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-[2px] print:hidden"
        onClick={() => setRecentOrder(null)}
      />
      <div className="relative z-10 w-full max-w-lg bg-[#181114] rounded-xl border border-[#34252B] shadow-2xl shadow-black/70 overflow-hidden my-auto print:hidden">
        <div className="p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="inline-flex items-center gap-2.5">
              <CheckCircle2 className="w-7 h-7 text-[#5CC899] shrink-0" />
              <div>
                <h2 className="text-lg font-semibold text-[#F6EFEF]">
                  আপনার অর্ডারটি গৃহীত হয়েছে!
                </h2>
                <p className="text-xs text-[#9F8A90]">
                  খুব দ্রুত আমাদের প্রতিনিধি কল করে নিশ্চিত করবেন।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRecentOrder(null)}
              className="p-1 text-[#9F8A90] hover:text-white cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-5 p-4 bg-[#120C0E] border border-[#34252B] rounded-lg flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#9F8A90]">অর্ডার আইডি (সংরক্ষণ করুন)</p>
              <p className="font-mono text-lg font-semibold text-[#D8B47A] tabular-nums mt-0.5">
                {recentOrder.id}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#22181C] border border-[#3E2B32] rounded-md text-[#F6EFEF] hover:border-[#D8B47A] cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#5CC899]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'কপি হয়েছে' : 'কপি'}</span>
            </button>
          </div>

          <dl className="mt-4 space-y-2 text-sm border-b border-[#34252B] pb-4">
            <div className="flex justify-between gap-4">
              <dt className="text-[#9F8A90]">গ্রাহকের নাম</dt>
              <dd className="font-medium text-[#F6EFEF] text-right">{recentOrder.customerName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#9F8A90]">মোবাইল নম্বর</dt>
              <dd className="font-mono tabular-nums text-[#F6EFEF]">{recentOrder.customerPhone}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#9F8A90]">পেমেন্ট মাধ্যম</dt>
              <dd className="font-medium text-[#F6EFEF] text-right">
                {recentOrder.paymentMethod === 'cod'
                  ? 'ক্যাশ অন ডেলিভারি (অগ্রিম ৳০)'
                  : recentOrder.paymentMethod === 'bkash'
                    ? `বিকাশ · TrxID: ${recentOrder.trxId}`
                    : `নগদ · TrxID: ${recentOrder.trxId}`}
              </dd>
            </div>
            {recentOrder.bundleDiscountAmount && recentOrder.bundleDiscountAmount > 0 && (
              <div className="flex justify-between gap-4 text-[#5CC899]">
                <dt>{recentOrder.bundleTierLabel || 'বান্ডেল ছাড়'}</dt>
                <dd className="font-mono tabular-nums font-medium">
                  -{formatBDT(recentOrder.bundleDiscountAmount)}
                </dd>
              </div>
            )}
            {recentOrder.discountAmount && recentOrder.discountAmount > 0 && (
              <div className="flex justify-between gap-4 text-[#5CC899]">
                <dt>কুপন ছাড় ({recentOrder.couponCode})</dt>
                <dd className="font-mono tabular-nums font-medium">
                  -{formatBDT(recentOrder.discountAmount)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4 pt-2 border-t border-[#34252B]/70">
              <dt className="font-semibold text-[#F6EFEF]">মোট বিল</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#D8B47A]">
                {formatBDT(recentOrder.total)}
              </dd>
            </div>
          </dl>

          {/* Quick Tracking Instructions */}
          <div className="mt-4 p-3.5 rounded-lg bg-[#120C0E] border border-[#D8B47A]/35 text-xs text-[#D4C3C7] space-y-1 leading-relaxed">
            <p className="font-semibold text-[#D8B47A]">কীভাবে অর্ডার ট্র্যাক করবেন?</p>
            <p>
              উপরের মেনু থেকে <strong>অর্ডার ট্র্যাক</strong> পেজে গিয়ে অর্ডার আইডি{' '}
              <span className="font-mono text-[#F6EFEF]">{recentOrder.id}</span> এবং অর্ডারের সময়
              ব্যবহৃত পুরো মোবাইল নম্বর দিন।
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="h-11 px-4 text-xs sm:text-sm font-semibold bg-[#D8B47A] hover:bg-[#C6A063] text-[#140D10] rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingPdf ? 'PDF তৈরি হচ্ছে...' : 'অর্ডার স্লিপ (PDF)'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintSlip}
              className="h-11 px-4 text-xs sm:text-sm font-medium border border-[#3E2B32] text-[#F6EFEF] rounded-md hover:border-[#D8B47A] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>স্লিপ প্রিন্ট করুন</span>
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs text-[#5CC899]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>১০০% গোপনীয় আনব্র্যান্ডেড বক্সে ডেলিভারি করা হবে।</span>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                setRecentOrder(null);
                onNavigate('#/track');
              }}
              className="flex-1 h-11 px-4 text-sm font-medium border border-[#3E2B32] text-[#F6EFEF] rounded-md hover:border-[#D8B47A] transition-colors cursor-pointer"
            >
              অর্ডার ট্র্যাক করুন
            </button>
            <button
              type="button"
              onClick={() => setRecentOrder(null)}
              className="flex-1 h-11 px-4 text-sm font-semibold bg-[#8F2644] text-white rounded-md hover:bg-[#6F1C34] transition-colors cursor-pointer"
            >
              ঠিক আছে
            </button>
          </div>
        </div>
      </div>

      {/* Printable Customer Order Slip Fallback */}
      <div id="printable-customer-slip" className="hidden print:block p-6 text-black font-sans">
        <div className="max-w-xl mx-auto border-2 border-black p-6 space-y-4">
          <div className="flex items-start justify-between border-b-2 border-black pb-3">
            <div>
              <h1 className="text-xl font-bold">{siteSettings.brandName}</h1>
              <p className="text-xs">অর্ডার কনফার্মেশন স্লিপ ও ট্র্যাকিং গাইড</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-base font-bold">{recentOrder.id}</p>
              <p className="text-[11px]">{formatDateTime(recentOrder.createdAt)}</p>
            </div>
          </div>
          <div className="text-xs space-y-1">
            <p>
              <strong>নাম:</strong> {recentOrder.customerName}
            </p>
            <p>
              <strong>ফোন:</strong> {recentOrder.customerPhone}
            </p>
            <p>
              <strong>ঠিকানা:</strong> {recentOrder.customerAddress}, {recentOrder.district}
            </p>
          </div>
          <table className="w-full text-xs border-t border-b border-black">
            <thead>
              <tr className="border-b border-black text-left">
                <th className="py-1.5">পণ্য</th>
                <th className="py-1.5 text-center">পরিমাণ</th>
                <th className="py-1.5 text-right">মূল্য</th>
              </tr>
            </thead>
            <tbody>
              {recentOrder.items.map((item, i) => (
                <tr key={i} className="border-b border-gray-300">
                  <td className="py-1.5">
                    {item.productName} ({item.variantLabel})
                  </td>
                  <td className="py-1.5 text-center">{item.quantity}</td>
                  <td className="py-1.5 text-right font-mono">
                    {formatBDT(item.price * item.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-xs text-right space-y-1">
            <p>সাবটোটাল: {formatBDT(recentOrder.subtotal)}</p>
            {recentOrder.bundleDiscountAmount ? (
              <p>বান্ডেল ছাড়: -{formatBDT(recentOrder.bundleDiscountAmount)}</p>
            ) : null}
            {recentOrder.discountAmount ? (
              <p>কুপন ছাড় ({recentOrder.couponCode}): -{formatBDT(recentOrder.discountAmount)}</p>
            ) : null}
            <p>কুরিয়ার চার্জ: {recentOrder.deliveryCharge === 0 ? 'ফ্রি' : formatBDT(recentOrder.deliveryCharge)}</p>
            <p className="text-sm font-bold">মোট বিল: {formatBDT(recentOrder.total)}</p>
          </div>
          <div className="border border-black p-3 text-xs space-y-1">
            <p className="font-bold">কীভাবে অর্ডার ট্র্যাক করবেন:</p>
            <p>১. ওয়েবসাইটের “অর্ডার ট্র্যাক” (/#/track) পেজে যান।</p>
            <p>২. অর্ডার আইডি: {recentOrder.id}</p>
            <p>৩. অর্ডারের সময় ব্যবহৃত পুরো মোবাইল নম্বর: {recentOrder.customerPhone}</p>
            <p>৪. “অর্ডার খুঁজুন” বাটনে ক্লিক করে লাইভ স্ট্যাটাস দেখুন।</p>
          </div>
          <p className="text-[11px] text-center">
            সাপোর্ট: {siteSettings.supportPhone} · ১০০% গোপনীয় আনব্র্যান্ডেড ডেলিভারি
          </p>
        </div>
      </div>
    </div>
  );
};
