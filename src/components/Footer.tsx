import React from 'react';
import { Lock, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface FooterProps {
  onNavigate: (hash: string) => void;
  onScrollToSection: (sectionId: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, onScrollToSection }) => {
  const { siteSettings, paymentSettings } = useStore();
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#0B0709] text-[#F2EEEC] border-t border-[#34252B] mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#34252B]/80">
          <div className="md:col-span-5">
            <img
              src="/private-care-bd-logo.webp"
              alt={siteSettings.brandName}
              className="h-14 w-auto max-w-[260px] object-contain"
            />
            <p className="mt-3 text-sm text-[#D6CCCF] leading-relaxed max-w-md">
              দম্পতিদের জন্য নিরাপদ, প্রিমিয়াম ও ১০০% গোপনীয় ওয়েলনেস শপ। আগে একটাকাও অগ্রিম
              দিতে হবে না—পণ্য হাতে পেয়ে দেখে তারপর নিশ্চিন্তে পেমেন্ট করুন।
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#CFC3C7]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D8B47A]" />
                শূন্য-অগ্রিম ক্যাশ অন ডেলিভারি
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#D8B47A]" />
                আনব্র্যান্ডেড গোপনীয় প্যাক
              </span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold text-white mb-4">দ্রুত লিংক</h3>
            <ul className="space-y-2.5 text-sm text-[#CFC3C7]">
              <li>
                <button
                  type="button"
                  onClick={() => onScrollToSection('collection')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  সব কালেকশন
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onScrollToSection('promise')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  গোপনীয় প্যাকেজিং
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onScrollToSection('faq')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  সাধারণ প্রশ্নোত্তর
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('#/track')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  অর্ডার ট্র্যাক করুন
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-sm font-semibold text-white mb-4">যোগাযোগ ও সেবা এলাকা</h3>
            <ul className="space-y-2.5 text-sm text-[#CFC3C7]">
              <li className="flex items-start gap-2">
                <Phone className="w-4 h-4 mt-0.5 shrink-0 text-[#D8B47A]" />
                <div>
                  <span className="tabular-nums font-mono">{siteSettings.supportPhone}</span>
                  <p className="text-xs text-[#A89A9E] mt-0.5">{siteSettings.supportHours}</p>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[#D8B47A]" />
                <span>{siteSettings.locationText}</span>
              </li>
              <li className="pt-2 text-xs text-[#A89A9E]">
                পেমেন্ট মাধ্যম:{' '}
                {[
                  paymentSettings.codEnabled ? 'ক্যাশ অন ডেলিভারি' : null,
                  paymentSettings.bkashEnabled ? 'বিকাশ' : null,
                  paymentSettings.nagadEnabled ? 'নগদ' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#A89A9E]">
          <p>
            © {year} {siteSettings.brandName}. সর্বস্বত্ব সংরক্ষিত।
          </p>
          <p>শুধুমাত্র প্রাপ্তবয়স্ক ও বিবাহিত দম্পতিদের সুস্থ ও নিরাপদ ওয়েলনেসের জন্য।</p>
        </div>
      </div>
    </footer>
  );
};
