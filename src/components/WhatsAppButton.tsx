import React, { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface WhatsAppButtonProps {
  currentProductName?: string;
  currentProductPrice?: number;
  liftForMobileBar?: boolean;
}

export const WhatsAppButton: React.FC<WhatsAppButtonProps> = ({
  currentProductName,
  currentProductPrice,
  liftForMobileBar = false,
}) => {
  const { siteSettings } = useStore();
  const [open, setOpen] = useState(false);

  const rawNumber = (siteSettings.whatsappNumber || siteSettings.supportPhone || '').replace(
    /[^\d]/g,
    '',
  );
  const waNumber = rawNumber.startsWith('01') ? `88${rawNumber}` : rawNumber || '8801700000000';

  const defaultMsg = currentProductName
    ? `হ্যালো Private Care BD, আমি "${currentProductName}" (${
        currentProductPrice ? `৳${currentProductPrice}` : ''
      }) সম্পর্কে গোপনীয় পরামর্শ ও অর্ডার করতে চাই।`
    : 'হ্যালো Private Care BD, আমি কাপল ওয়েলনেস পণ্য সম্পর্কে গোপনীয় পরামর্শ ও সরাসরি অর্ডার করতে চাই।';

  const consultUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(defaultMsg)}`;
  const quickOrderUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    currentProductName
      ? `দ্রুত অর্ডার (ক্যাশ অন ডেলিভারি - অগ্রিম ৳০): ${currentProductName}`
      : 'হ্যালো, আমি ক্যাশ অন ডেলিভারিতে (অগ্রিম ৳০) দ্রুত অর্ডার করতে চাই।',
  )}`;

  return (
    <div
      className={`fixed right-4 z-40 flex flex-col items-end gap-2.5 ${
        liftForMobileBar ? 'bottom-20 md:bottom-6' : 'bottom-5 md:bottom-6'
      }`}
    >
      {open && (
        <div className="w-72 bg-[#181114] border border-[#34252B] rounded-2xl shadow-2xl shadow-black/60 overflow-hidden text-left">
          <div className="bg-[#126B46] text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold">গোপনীয় WhatsApp সহায়তা</p>
              <p className="text-[11px] text-[#D2F0E2]">{siteSettings.supportHours}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 text-white/80 hover:text-white cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 space-y-2.5 text-xs">
            <p className="text-[#D4C3C7] leading-relaxed">
              দম্পতিদের যেকোনো পরামর্শ বা সরাসরি অর্ডারের জন্য নিচে ক্লিক করুন। আপনার পরিচয় সম্পূর্ণ
              গোপন থাকবে।
            </p>
            <a
              href={quickOrderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center py-2.5 px-3 rounded-md bg-[#126B46] hover:bg-[#0E5739] text-white font-semibold transition-colors"
            >
              সরাসরি WhatsApp অর্ডার (অগ্রিম ৳০)
            </a>
            <a
              href={consultUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center py-2.5 px-3 rounded-md border border-[#2C5A46] text-[#BFE9D5] hover:bg-[#12201A] font-medium transition-colors"
            >
              গোপনীয় পরামর্শ নিন
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="WhatsApp সরাসরি পরামর্শ ও অর্ডার"
        className="group h-12 px-4 rounded-full bg-[#126B46] hover:bg-[#0E5739] text-white shadow-lg shadow-[#126B46]/30 flex items-center gap-2 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
      >
        <MessageCircle className="w-5 h-5 shrink-0" />
        <span className="text-xs font-semibold whitespace-nowrap hidden sm:inline">
          WhatsApp অর্ডার
        </span>
      </button>
    </div>
  );
};
