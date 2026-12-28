import React from 'react';
import { Check, Gift, Plus } from 'lucide-react';
import { formatBDT } from '../utils/security';

interface BundleProgressBarProps {
  totalUnits: number;
  subtotal: number;
  tier2Pct?: number;
  tier3Pct?: number;
  onQuickSetQty?: (targetQty: number) => void;
  compact?: boolean;
}

export const BundleProgressBar: React.FC<BundleProgressBarProps> = ({
  totalUnits,
  subtotal,
  tier2Pct = 10,
  tier3Pct = 15,
  onQuickSetQty,
  compact = false,
}) => {
  const safeTier2 = Math.max(0, Math.min(50, tier2Pct));
  const safeTier3 = Math.max(safeTier2, Math.min(60, tier3Pct));

  const currentPct = totalUnits >= 3 ? safeTier3 : totalUnits >= 2 ? safeTier2 : 0;
  const savings = Math.round((subtotal * currentPct) / 100);
  const progressWidth = totalUnits <= 0 ? 0 : totalUnits === 1 ? 33 : totalUnits === 2 ? 66 : 100;

  let statusMessage = '';
  if (totalUnits >= 3) {
    statusMessage = `অভিনন্দন! সর্বোচ্চ ${safeTier3}% বান্ডেল ছাড় আনলক হয়েছে (সাশ্রয় ${formatBDT(savings)})`;
  } else if (totalUnits === 2) {
    statusMessage = `${safeTier2}% বান্ডেল ছাড় চালু হয়েছে (-${formatBDT(savings)})! আরও ১টি যোগ করলেই পাবেন ${safeTier3}% ছাড়।`;
  } else {
    statusMessage = `একসাথে ২টি নিলে ${safeTier2}% এবং ৩টি নিলে ${safeTier3}% অতিরিক্ত বান্ডেল ছাড় পাবেন!`;
  }

  return (
    <div
      className={`rounded-xl border transition-colors ${
        totalUnits >= 2
          ? 'bg-[#12201A] border-[#2C5242]'
          : 'bg-[#181114] border-[#34252B]'
      } ${compact ? 'p-3.5' : 'p-4 sm:p-5'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
              totalUnits >= 2
                ? 'bg-[#1C5B43] text-[#E6F8EE]'
                : 'bg-[#2A1B20] text-[#D8B47A]'
            }`}
          >
            {totalUnits >= 2 ? <Check className="w-4 h-4" /> : <Gift className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <p
              className={`text-xs sm:text-sm font-semibold leading-snug ${
                totalUnits >= 2 ? 'text-[#BFE9D5]' : 'text-[#F6EFEF]'
              }`}
            >
              বান্ডেল ও কম্বো সেভিংস মিটার
            </p>
            <p
              className={`text-[11px] sm:text-xs mt-0.5 leading-relaxed ${
                totalUnits >= 2 ? 'text-[#9CC9B4]' : 'text-[#D4C3C7]'
              }`}
            >
              {statusMessage}
            </p>
          </div>
        </div>
        {currentPct > 0 && (
          <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[#5CC899] shrink-0 whitespace-nowrap">
            -{currentPct}%
          </span>
        )}
      </div>

      {/* Progress Track */}
      <div className="mt-3.5">
        <div className="relative h-2 w-full rounded-full bg-[#2A1E22] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              totalUnits >= 3
                ? 'bg-gradient-to-r from-[#D8B47A] via-[#5CC899] to-[#5CC899]'
                : totalUnits === 2
                  ? 'bg-gradient-to-r from-[#8F2644] to-[#D8B47A]'
                  : 'bg-[#8F2644]'
            }`}
            style={{ width: `${progressWidth}%` }}
          />
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
          <div className={totalUnits >= 1 ? 'text-[#F6EFEF] font-medium' : 'text-[#7E6A70]'}>
            <span>১টি</span>
            <span className="block text-[10px] text-[#9F8A90]">রেগুলার দাম</span>
          </div>
          <div
            className={`text-center ${
              totalUnits >= 2 ? 'text-[#D8B47A] font-semibold' : 'text-[#9F8A90]'
            }`}
          >
            <span>২টি কম্বো</span>
            <span className="block text-[10px] font-mono tabular-nums">{safeTier2}% ছাড়</span>
          </div>
          <div
            className={`text-right ${
              totalUnits >= 3 ? 'text-[#5CC899] font-semibold' : 'text-[#9F8A90]'
            }`}
          >
            <span>৩+ প্যাক</span>
            <span className="block text-[10px] font-mono tabular-nums">{safeTier3}% ছাড়</span>
          </div>
        </div>
      </div>

      {/* Quick Bump Actions on Product Detail Page */}
      {onQuickSetQty && totalUnits < 3 && (
        <div className="mt-3.5 pt-3 border-t border-[#34252B]/80 flex flex-wrap gap-2">
          {totalUnits < 2 && (
            <button
              type="button"
              onClick={() => onQuickSetQty(2)}
              className="inline-flex items-center gap-1 h-8 px-3 text-[11px] font-semibold rounded-md border border-[#D8B47A]/60 text-[#D8B47A] hover:bg-[#D8B47A]/15 transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>২টি নিন ({safeTier2}% ছাড়)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onQuickSetQty(3)}
            className="inline-flex items-center gap-1 h-8 px-3 text-[11px] font-semibold rounded-md bg-[#8F2644] hover:bg-[#6F1C34] text-white transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>৩টি নিন ({safeTier3}% ছাড়)</span>
          </button>
        </div>
      )}
    </div>
  );
};
