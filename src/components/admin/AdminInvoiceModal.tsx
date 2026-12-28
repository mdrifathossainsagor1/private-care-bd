import React, { useMemo, useState } from 'react';
import { Download, FileText, Printer, ShieldCheck, Truck, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Order } from '../../types';
import { formatBDT, formatDateTime } from '../../utils/security';

interface AdminInvoiceModalProps {
  order: Order;
  onClose: () => void;
}

type PrintFormat = 'thermal' | 'dispatch';
type ThermalWidth = '80mm' | '58mm';

const WEIGHT_PRESETS = ['0.3 kg', '0.5 kg', '0.8 kg', '1.0 kg', '1.5 kg'];

export const AdminInvoiceModal: React.FC<AdminInvoiceModalProps> = ({ order, onClose }) => {
  const { siteSettings, showToast } = useStore();
  const [format, setFormat] = useState<PrintFormat>('thermal');
  const [thermalWidth, setThermalWidth] = useState<ThermalWidth>('80mm');
  const [parcelWeight, setParcelWeight] = useState<string>('0.5 kg');
  const [discreetMode, setDiscreetMode] = useState<boolean>(true);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const trackingCode = order.courierTrackingId || order.id;

  const barcodeBars = useMemo(() => {
    const bars: { x: number; w: number }[] = [];
    let x = 0;
    const seed = `${order.id}-${trackingCode}`;
    for (let i = 0; i < 48 && x < 240; i++) {
      const code = seed.charCodeAt(i % seed.length);
      const w = (code % 3) + 1.5;
      bars.push({ x, w });
      x += w + ((code + i) % 2) + 2;
    }
    return bars;
  }, [order.id, trackingCode]);

  const handlePrint = () => {
    window.setTimeout(() => window.print(), 80);
  };

  const handleDownloadPdf = async () => {
    setGeneratingPdf(true);
    const { downloadOrderSlipPdf } = await import('../../utils/orderSlipPdf');
    const ok = await downloadOrderSlipPdf(order, siteSettings);
    setGeneratingPdf(false);
    if (ok) {
      showToast(`অর্ডার স্লিপ PDF ডাউনলোড হয়েছে (${order.id})`);
    } else {
      showToast('PDF তৈরি করা যায়নি, প্রিন্ট অপশন ব্যবহার করুন', 'error');
    }
  };

  const previewWidthClass =
    format === 'thermal'
      ? thermalWidth === '58mm'
        ? 'max-w-[260px]'
        : 'max-w-[340px]'
      : 'max-w-[500px]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="থার্মাল ইনভয়েস ও ডিসপ্যাচ স্লিপ জেনারেটর"
    >
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-[2px] print:hidden"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-4xl bg-[#181114] border border-[#34252B] rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 print:block print:bg-white print:border-0 print:shadow-none">
        {/* Controls Sidebar (Hidden in print) */}
        <div className="lg:col-span-5 p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-[#34252B] space-y-5 print:hidden">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#F6EFEF]">
                থার্মাল ইনভয়েস ও ডিসপ্যাচ স্লিপ
              </h2>
              <p className="text-xs text-[#9F8A90] mt-0.5 font-mono">{order.id}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#9F8A90] hover:text-white cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Print Format Switch */}
          <div>
            <p className="text-xs font-semibold text-[#D4C3C7] mb-2">স্লিপের ধরন</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFormat('thermal')}
                className={`h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  format === 'thermal'
                    ? 'bg-[#8F2644] border-[#B03D5D] text-white'
                    : 'bg-[#120C0E] border-[#34252B] text-[#D4C3C7] hover:border-[#D8B47A]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                থার্মাল ইনভয়েস
              </button>
              <button
                type="button"
                onClick={() => setFormat('dispatch')}
                className={`h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  format === 'dispatch'
                    ? 'bg-[#8F2644] border-[#B03D5D] text-white'
                    : 'bg-[#120C0E] border-[#34252B] text-[#D4C3C7] hover:border-[#D8B47A]'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                ডিসপ্যাচ স্লিপ
              </button>
            </div>
          </div>

          {/* Thermal Paper Width */}
          {format === 'thermal' && (
            <div>
              <p className="text-xs font-semibold text-[#D4C3C7] mb-2">প্রিন্টার পেপার সাইজ</p>
              <div className="grid grid-cols-2 gap-2">
                {(['80mm', '58mm'] as ThermalWidth[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setThermalWidth(w)}
                    className={`h-9 rounded-md border text-xs font-mono font-semibold cursor-pointer ${
                      thermalWidth === w
                        ? 'bg-[#26171E] border-[#D8B47A] text-[#D8B47A]'
                        : 'bg-[#120C0E] border-[#34252B] text-[#9F8A90]'
                    }`}
                  >
                    {w} Thermal
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Parcel Weight */}
          <div>
            <label className="block text-xs font-semibold text-[#D4C3C7] mb-2">
              কুরিয়ার পার্সেলের ওজন (Weight)
            </label>
            <input
              type="text"
              value={parcelWeight}
              onChange={(e) => setParcelWeight(e.target.value)}
              placeholder="যেমন: 0.5 kg"
              className="w-full h-10 px-3 text-xs font-mono bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] focus:outline-none focus:border-[#D8B47A]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {WEIGHT_PRESETS.map((wt) => (
                <button
                  key={wt}
                  type="button"
                  onClick={() => setParcelWeight(wt)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                    parcelWeight === wt
                      ? 'border-[#D8B47A] text-[#D8B47A] bg-[#26171E]'
                      : 'border-[#34252B] text-[#9F8A90] hover:text-white'
                  }`}
                >
                  {wt}
                </button>
              ))}
            </div>
          </div>

          {/* Discreet Toggle */}
          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#12201A] border border-[#284E3F] cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={discreetMode}
              onChange={(e) => setDiscreetMode(e.target.checked)}
              className="mt-0.5 accent-[#5CC899]"
            />
            <div>
              <span className="font-semibold text-[#BFE9D5] inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#5CC899]" />
                গোপনীয় লেবেল মোড (সুপারিশকৃত)
              </span>
              <p className="text-[11px] text-[#9CC9B4] mt-0.5">
                চালু থাকলে ব্র্যান্ডের নাম ও আসল পণ্যের বদলে নিরপেক্ষ “Gift Item / Personal Care” দেখাবে।
              </p>
            </div>
          </label>

          {/* Actions */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handlePrint}
              className="w-full h-11 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-xs sm:text-sm font-semibold rounded-md cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>
                {format === 'thermal'
                  ? `থার্মাল ইনভয়েস প্রিন্ট (${thermalWidth})`
                  : 'ডিসপ্যাচ স্লিপ প্রিন্ট'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={generatingPdf}
              className="w-full h-10 border border-[#D8B47A] text-[#D8B47A] hover:bg-[#D8B47A]/15 text-xs font-semibold rounded-md cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>{generatingPdf ? 'PDF তৈরি হচ্ছে...' : 'কাস্টমার অর্ডার স্লিপ (PDF)'}</span>
            </button>
          </div>
        </div>

        {/* Live White Paper Preview & Printable Target */}
        <div className="lg:col-span-7 p-5 sm:p-6 bg-[#0F0A0C] flex items-center justify-center overflow-auto max-h-[82vh] print:p-0 print:bg-white print:max-h-none">
          <div
            id="printable-packing-slip"
            className={`w-full ${previewWidthClass} bg-white text-black p-5 rounded-md shadow-xl font-sans print:rounded-none print:shadow-none print:max-w-none`}
          >
            {format === 'thermal' ? (
              /* Thermal Receipt Layout (80mm / 58mm) */
              <div className="text-[11px] leading-snug">
                <div className="text-center border-b border-dashed border-black pb-2.5 mb-2.5">
                  <p className="font-bold text-sm tracking-tight">
                    {discreetMode ? 'PC Fulfillment Hub' : siteSettings.brandName}
                  </p>
                  <p className="text-[10px]">
                    {discreetMode ? 'Discreet Parcel Invoice' : 'Premium Couple Wellness'}
                  </p>
                  <p className="font-mono text-[10px] mt-1">{formatDateTime(order.createdAt)}</p>
                </div>

                <div className="space-y-0.5 border-b border-dashed border-black pb-2.5 mb-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-bold">ORDER:</span>
                    <span className="font-mono font-bold">{order.id}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>COURIER:</span>
                    <span className="font-semibold uppercase">
                      {order.courierProvider || 'STANDARD'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>WEIGHT:</span>
                    <span className="font-mono font-semibold">{parcelWeight || '0.5 kg'}</span>
                  </div>
                  {order.courierTrackingId && (
                    <div className="flex justify-between gap-2">
                      <span>TRACK:</span>
                      <span className="font-mono">{order.courierTrackingId}</span>
                    </div>
                  )}
                </div>

                <div className="border-b border-dashed border-black pb-2.5 mb-2.5 space-y-0.5">
                  <p className="font-bold">TO: {order.customerName}</p>
                  <p className="font-mono">{order.customerPhone}</p>
                  <p>
                    {order.customerAddress}, {order.district}
                  </p>
                </div>

                <div className="border-b border-dashed border-black pb-2 mb-2">
                  <div className="flex justify-between font-bold border-b border-black/30 pb-1 mb-1">
                    <span>ITEM</span>
                    <span>AMOUNT</span>
                  </div>
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2 py-0.5">
                      <span className="min-w-0 truncate">
                        {item.quantity}x {discreetMode ? item.discreetLabel : item.productName}
                      </span>
                      <span className="font-mono shrink-0">
                        {formatBDT(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-0.5 text-[11px]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatBDT(order.subtotal)}</span>
                  </div>
                  {order.bundleDiscountAmount && order.bundleDiscountAmount > 0 ? (
                    <div className="flex justify-between">
                      <span>Bundle Discount</span>
                      <span className="font-mono">-{formatBDT(order.bundleDiscountAmount)}</span>
                    </div>
                  ) : null}
                  {order.discountAmount && order.discountAmount > 0 ? (
                    <div className="flex justify-between">
                      <span>Coupon ({order.couponCode})</span>
                      <span className="font-mono">-{formatBDT(order.discountAmount)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span>Courier</span>
                    <span className="font-mono">
                      {order.deliveryCharge === 0 ? 'FREE' : formatBDT(order.deliveryCharge)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-xs border-t border-black pt-1.5 mt-1.5">
                    <span>{order.paymentMethod === 'cod' ? 'COD DUE' : 'TOTAL PAID'}</span>
                    <span className="font-mono">{formatBDT(order.total)}</span>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-dashed border-black text-center">
                  <svg
                    viewBox="0 0 240 34"
                    className="w-full h-8 mx-auto"
                    aria-label="Barcode"
                  >
                    {barcodeBars.map((b, i) => (
                      <rect key={i} x={b.x} y={0} width={b.w} height={34} fill="#000000" />
                    ))}
                  </svg>
                  <p className="font-mono text-[10px] tracking-widest mt-1">{trackingCode}</p>
                  <p className="text-[9px] mt-1.5">
                    Track: ID {order.id} · Phone: {order.customerPhone}
                  </p>
                  <p className="text-[9px] font-semibold mt-0.5">
                    Sealed · No Logo · Discreet Parcel
                  </p>
                </div>
              </div>
            ) : (
              /* A5 / A6 Courier Dispatch Slip Layout */
              <div className="border-2 border-black p-4 text-xs">
                <div className="flex items-start justify-between border-b-2 border-black pb-3 mb-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-bold">
                      {discreetMode ? 'DISCREET COURIER DISPATCH SLIP' : siteSettings.brandName}
                    </p>
                    <h3 className="text-xl font-bold font-mono mt-0.5">{order.id}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold uppercase">
                      {order.courierProvider || 'STANDARD'}
                    </p>
                    <p className="font-mono text-[11px] font-semibold">
                      WT: {parcelWeight || '0.5 kg'}
                    </p>
                    {order.courierTrackingId && (
                      <p className="text-[10px] font-mono">{order.courierTrackingId}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pb-3 mb-3 border-b border-black">
                  <div>
                    <p className="text-[10px] uppercase font-bold">Recipient</p>
                    <p className="text-sm font-bold">{order.customerName}</p>
                    <p className="font-mono font-semibold">{order.customerPhone}</p>
                    <p className="mt-1 leading-snug">{order.customerAddress}</p>
                    <p className="font-bold mt-0.5">{order.district}</p>
                  </div>
                  <div className="border-l border-black pl-3 flex flex-col justify-between">
                    <div>
                      <p className="text-[10px] uppercase font-bold">Parcel Info</p>
                      <p className="mt-1">
                        Sender:{' '}
                        <strong>
                          {discreetMode ? 'PC Fulfillment' : siteSettings.brandName}
                        </strong>
                      </p>
                      <p>Items: {order.items.reduce((s, i) => s + i.quantity, 0)} pcs</p>
                      <p className="mt-1 text-[11px]">
                        Contents:{' '}
                        <strong>
                          {order.items
                            .map((i) =>
                              `${i.quantity}x ${discreetMode ? i.discreetLabel : i.productName}`,
                            )
                            .join(', ')}
                        </strong>
                      </p>
                    </div>
                    <div className="mt-2 pt-2 border-t border-dashed border-black">
                      <p className="text-[10px] uppercase font-bold">Collection</p>
                      <p className="text-base font-bold font-mono">
                        {order.paymentMethod === 'cod'
                          ? `COD: ${formatBDT(order.total)}`
                          : `PAID (${order.paymentMethod.toUpperCase()})`}
                      </p>
                    </div>
                  </div>
                </div>

                <svg viewBox="0 0 240 40" className="w-full h-10 mx-auto" aria-label="Barcode">
                  {barcodeBars.map((b, i) => (
                    <rect key={i} x={b.x} y={0} width={b.w} height={40} fill="#000000" />
                  ))}
                </svg>
                <p className="text-center font-mono text-[11px] tracking-widest mt-1">
                  {trackingCode}
                </p>

                <div className="mt-3 pt-2 border-t border-black flex items-center justify-between text-[10px]">
                  <span>HANDLING: Sealed · Keep Dry · Discreet</span>
                  <span>Receiver Sign: ____________</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
