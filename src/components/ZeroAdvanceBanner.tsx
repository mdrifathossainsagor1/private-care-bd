import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface ZeroAdvanceBannerProps {
  variant?: 'hero' | 'inline' | 'compact';
  title?: string;
  subtitle?: string;
}

const GoldParticles: React.FC<{ density?: 'sm' | 'md' | 'lg' }> = ({ density = 'md' }) => {
  const particles =
    density === 'sm'
      ? [
          { className: 'top-2 right-5 w-1 h-1 bg-[#E7C98F] gold-particle-1' },
          { className: 'bottom-2.5 right-14 w-1.5 h-1.5 bg-[#D8B47A]/80 gold-particle-2' },
          { className: 'top-3 left-1/2 w-1 h-1 bg-[#F3DCA9] gold-particle-3' },
        ]
      : density === 'lg'
        ? [
            { className: 'top-3 left-16 w-1.5 h-1.5 bg-[#F3DCA9] gold-particle-1' },
            { className: 'bottom-3 left-1/3 w-1 h-1 bg-[#D8B47A] gold-particle-2' },
            { className: 'top-4 right-1/3 w-1 h-1 bg-[#E7C98F] gold-particle-3' },
            { className: 'bottom-4 right-20 w-1.5 h-1.5 bg-[#F3DCA9]/90 gold-particle-1' },
            { className: 'top-2.5 right-8 w-1 h-1 bg-[#D8B47A] gold-particle-2' },
          ]
        : [
            { className: 'top-2.5 left-12 w-1 h-1 bg-[#F3DCA9] gold-particle-1' },
            { className: 'bottom-2.5 right-10 w-1.5 h-1.5 bg-[#D8B47A]/85 gold-particle-2' },
            { className: 'top-3 right-24 w-1 h-1 bg-[#E7C98F] gold-particle-3' },
          ];

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="gold-sheen-layer" />
      {particles.map((p, idx) => (
        <span
          key={idx}
          className={`absolute rounded-full shadow-[0_0_8px_rgba(216,180,122,0.8)] ${p.className}`}
        />
      ))}
    </div>
  );
};

export const ZeroAdvanceBanner: React.FC<ZeroAdvanceBannerProps> = ({
  variant = 'inline',
  title = '১ টাকাও অগ্রিম দেওয়া লাগবে না',
  subtitle = 'পণ্য হাতে পেয়ে সিল ও প্যাকেজিং ভালোভাবে দেখে তারপর ডেলিভারি ম্যানের কাছে টাকা দিবেন।',
}) => {
  if (variant === 'hero') {
    return (
      <div className="banner-entrance group relative overflow-hidden inline-flex items-center gap-3.5 px-4 py-3 rounded-xl bg-[#181114]/85 hover:bg-[#22181C]/95 backdrop-blur-md border border-[#D8B47A]/35 hover:border-[#D8B47A]/65 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/45">
        <GoldParticles density="md" />
        <div className="relative z-10 trust-badge-pulse trust-badge-pulse-dark w-9 h-9 rounded-full bg-[#1C5B43] text-[#D8F3E5] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ring-1 ring-[#D8B47A]/35">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="relative z-10 text-left">
          <p className="text-sm font-semibold text-[#F6EFEF] leading-snug">{title}</p>
          <p className="text-[11px] sm:text-xs text-[#D4C3C7] leading-snug">
            পণ্য হাতে পেয়ে তারপর টাকা দিবেন · ১০০% গোপনীয় ডেলিভারি
          </p>
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="banner-entrance group relative overflow-hidden bg-gradient-to-r from-[#12201A] via-[#15241E] to-[#1A1612] border border-[#2C5242] hover:border-[#D8B47A]/55 rounded-lg px-4 py-3.5 flex items-start gap-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/35">
        <GoldParticles density="sm" />
        <div className="relative z-10 trust-badge-pulse trust-badge-pulse-dark w-8 h-8 rounded-full bg-[#1C5B43] text-[#E6F8EE] flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-300 group-hover:scale-105 ring-1 ring-[#D8B47A]/30">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div className="relative z-10 text-sm">
          <p className="font-semibold text-[#E8F5ED]">{title}</p>
          <p className="text-xs text-[#A5CEBB] mt-0.5 leading-relaxed">{subtitle}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="banner-entrance group relative overflow-hidden bg-gradient-to-r from-[#12201A] via-[#172821] to-[#1E1712] border border-[#2C5242] hover:border-[#D8B47A]/60 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/40">
      <GoldParticles density="lg" />
      <div className="relative z-10 trust-badge-pulse trust-badge-pulse-dark w-12 h-12 rounded-full bg-[#1C5B43] text-[#E6F8EE] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ring-1 ring-[#D8B47A]/40">
        <ShieldCheck className="w-6 h-6" />
      </div>
      <div className="relative z-10 flex-1 min-w-0">
        <p className="text-base sm:text-lg font-semibold text-[#F1E8D6] leading-snug">{title}</p>
        <p className="text-xs sm:text-sm text-[#B2D3C3] mt-1 leading-relaxed">{subtitle}</p>
      </div>
      <div className="relative z-10 shrink-0 self-start sm:self-center text-left sm:text-right">
        <span className="font-mono tabular-nums text-lg font-bold text-[#D8B47A] block leading-none">
          ৳০ অগ্রিম
        </span>
        <span className="text-[11px] text-[#A5CEBB] mt-1 block">ক্যাশ অন ডেলিভারি</span>
      </div>
    </div>
  );
};
