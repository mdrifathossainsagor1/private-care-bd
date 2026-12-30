import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { trackInitiateCheckout } from '../utils/metaPixel';

interface HeaderProps {
  onNavigate: (hash: string) => void;
  onScrollToSection: (sectionId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onNavigate, onScrollToSection }) => {
  const { siteSettings, cartCount, cartSubtotal, cart, setIsCartOpen } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);

  const showAnnouncement =
    siteSettings.announcementEnabled &&
    !announcementDismissed &&
    Boolean(siteSettings.announcementText.trim());

  const handleSectionClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    onScrollToSection(sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0F0A0C]/92 backdrop-blur-md border-b border-[#34252B]">
      {showAnnouncement && (
        <div className="bg-[#221117] border-b border-[#3B212A] text-[#F6EFEF] text-[11px] sm:text-xs px-4 py-1.5 flex items-center justify-center relative">
          <p className="truncate pr-6 text-center font-normal tracking-wide text-[#F3E6E9]">
            {siteSettings.announcementText}
          </p>
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            aria-label="নোটিশ বন্ধ করুন"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#D4C3C7]/70 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate('#/');
          }}
          className="shrink-0 cursor-pointer"
        >
          <img
            src="/private-care-bd-logo.webp"
            alt={siteSettings.brandName}
            className="h-10 sm:h-12 w-auto max-w-[220px] object-contain"
          />
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="প্রধান নেভিগেশন"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#D4C3C7]"
        >
          <button
            type="button"
            onClick={() => handleSectionClick('collection')}
            className="hover:text-[#F6EFEF] hover:underline underline-offset-4 decoration-[#D8B47A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            কালেকশন
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('couple-quiz')}
            className="hover:text-[#F6EFEF] hover:underline underline-offset-4 decoration-[#D8B47A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            পছন্দ কুইজ
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('faq')}
            className="hover:text-[#F6EFEF] hover:underline underline-offset-4 decoration-[#D8B47A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            প্রশ্নোত্তর
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate('#/track');
            }}
            className="hover:text-[#F6EFEF] hover:underline underline-offset-4 decoration-[#D8B47A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            অর্ডার ট্র্যাক
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              trackInitiateCheckout(
                cartSubtotal,
                cart.map((item) => item.productId),
                cartCount,
              );
              setIsCartOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium bg-[#8F2644] text-white hover:bg-[#6F1C34] border border-[#A83758]/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="শপিং ব্যাগ খুলুন"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>ব্যাগ</span>
            <span className="tabular-nums font-mono text-xs opacity-95">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#F6EFEF] hover:bg-[#22181C] rounded-md transition-colors cursor-pointer"
            aria-label="মেনু"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#181114] border-t border-[#34252B] px-4 py-3 flex flex-col divide-y divide-[#34252B]/70">
          <button
            type="button"
            onClick={() => handleSectionClick('collection')}
            className="py-3 text-left text-sm font-medium text-[#F6EFEF]"
          >
            কালেকশন
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('couple-quiz')}
            className="py-3 text-left text-sm font-medium text-[#F6EFEF]"
          >
            কাপল পছন্দ কুইজ
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('faq')}
            className="py-3 text-left text-sm font-medium text-[#F6EFEF]"
          >
            প্রশ্নোত্তর
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate('#/track');
            }}
            className="py-3 text-left text-sm font-medium text-[#F6EFEF]"
          >
            অর্ডার ট্র্যাক করুন
          </button>
        </div>
      )}
    </header>
  );
};
