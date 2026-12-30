import React, { useRef, useState } from 'react';
import { Eye, Lock, PackageOpen, RotateCw } from 'lucide-react';

interface DiscreetBox3DProps {
  discreetLabel?: string;
}

export const DiscreetBox3D: React.FC<DiscreetBox3DProps> = ({
  discreetLabel = 'Personal Care · Gift Item',
}) => {
  const [rotX, setRotX] = useState(-18);
  const [rotY, setRotY] = useState(-28);
  const [isOpen, setIsOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const startPos = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    startPos.current = { x: e.clientX, y: e.clientY, rx: rotX, ry: rotY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !startPos.current) return;
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;
    setRotY(startPos.current.ry + dx * 0.55);
    setRotX(Math.max(-65, Math.min(20, startPos.current.rx - dy * 0.45)));
  };

  const handlePointerUp = () => {
    setDragging(false);
    startPos.current = null;
  };

  const focusLabel = () => {
    setIsOpen(false);
    setRotX(-62);
    setRotY(0);
  };

  const resetView = () => {
    setRotX(-18);
    setRotY(-28);
  };

  const W = 210;
  const H = 128;
  const D = 152;

  return (
    <div className="bg-[#181114] border border-[#34252B] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xl shadow-black/40">
      {/* Interactive 3D Stage */}
      <div className="lg:col-span-7 bg-[radial-gradient(circle_at_50%_42%,#FFFDFC_0%,#F8E8DF_38%,#EBCFC7_72%,#D7B7AE_100%)] min-h-[340px] sm:min-h-[390px] flex flex-col items-center justify-between p-5 sm:p-7 select-none relative overflow-hidden border-b lg:border-b-0 lg:border-r border-[#34252B]">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-35 bg-[linear-gradient(rgba(92,54,44,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(92,54,44,.08)_1px,transparent_1px)] bg-[size:28px_28px]"
        />
        <div
          aria-hidden="true"
          className="absolute w-72 h-72 rounded-full border border-[#8F2644]/10 -top-28 -right-24"
        />
        <div
          aria-hidden="true"
          className="absolute w-56 h-56 rounded-full border border-[#8F2644]/10 -bottom-32 -left-20"
        />

        <div className="w-full flex items-center justify-between text-xs text-[#3D2925] relative z-10">
          <span className="inline-flex items-center gap-1.5 font-semibold bg-white/65 border border-[#8F2644]/15 rounded-full px-3 py-1.5 shadow-sm">
            <RotateCw className="w-3.5 h-3.5 text-[#8F2644]" />
            ঘুরিয়ে দেখতে ড্র্যাগ করুন
          </span>
          <span className="font-mono text-[11px] text-[#5A403A] bg-white/55 border border-[#8F2644]/10 rounded-full px-2.5 py-1">
            3D Preview
          </span>
        </div>

        {/* 3D Scene */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`flex-1 w-full flex items-center justify-center touch-none relative z-10 ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ perspective: '980px' }}
          aria-label="ইন্টারেক্টিভ ৩ডি গোপনীয় বক্স প্রিভিউ"
        >
          <div
            className="relative"
            style={{
              width: `${W}px`,
              height: `${H}px`,
              transformStyle: 'preserve-3d',
              transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
              transition: dragging ? 'none' : 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {/* Inner Burgundy Velvet Box nestled inside */}
            <div
              className="absolute inset-x-4 bottom-2 flex items-center justify-center rounded-sm shadow-inner"
              style={{
                height: '86px',
                transform: 'translateZ(0px) translateY(0px)',
                transformStyle: 'preserve-3d',
              }}
            >
              <div
                className="w-full h-full flex items-center justify-center text-center px-3 border border-[#D8B47A]/70 rounded-sm"
                style={{
                  background: 'linear-gradient(135deg, #8F2644 0%, #4A1222 100%)',
                  transform: `translateY(${isOpen ? '-62px' : '8px'}) translateZ(0px)`,
                  transition: 'transform 550ms cubic-bezier(0.16, 1, 0.3, 1) 120ms',
                  boxShadow: isOpen ? '0 14px 30px rgba(0,0,0,0.55)' : 'none',
                }}
              >
                <div>
                  <p className="font-display text-base font-semibold text-[#F4E3C2] leading-tight">
                    Private Care BD
                  </p>
                  <p className="text-[9px] text-[#E5C996] tracking-wider mt-0.5 uppercase">
                    Sealed Gift Box
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Face */}
            <div
              className="absolute bg-[#8A6E50]"
              style={{
                width: `${W}px`,
                height: `${D}px`,
                left: 0,
                top: `${H - D / 2}px`,
                transform: `rotateX(90deg) translateZ(${0}px)`,
                boxShadow: '0 28px 50px rgba(0,0,0,0.65)',
              }}
            />

            {/* Front Face (Plain Unbranded Kraft) */}
            <div
              className="absolute border border-[#9E8264] flex items-center justify-center"
              style={{
                width: `${W}px`,
                height: `${H}px`,
                transform: `translateZ(${D / 2}px)`,
                background: 'linear-gradient(160deg, #C9B090 0%, #B49876 100%)',
              }}
            >
              <div className="w-7 h-full bg-[#B09370]/65 border-x border-[#937757]/40" />
            </div>

            {/* Back Face */}
            <div
              className="absolute border border-[#8E7354]"
              style={{
                width: `${W}px`,
                height: `${H}px`,
                transform: `rotateY(180deg) translateZ(${D / 2}px)`,
                background: 'linear-gradient(160deg, #B99D7B 0%, #A48664 100%)',
              }}
            />

            {/* Right Face */}
            <div
              className="absolute border border-[#8E7354] flex flex-col justify-end p-3"
              style={{
                width: `${D}px`,
                height: `${H}px`,
                left: `${(W - D) / 2}px`,
                transform: `rotateY(90deg) translateZ(${W / 2}px)`,
                background: 'linear-gradient(160deg, #B49876 0%, #9E805E 100%)',
              }}
            >
              <span className="text-[9px] text-[#4C3B28] tracking-wider uppercase opacity-75">
                Fragile · Handle With Care
              </span>
            </div>

            {/* Left Face */}
            <div
              className="absolute border border-[#8E7354]"
              style={{
                width: `${D}px`,
                height: `${H}px`,
                left: `${(W - D) / 2}px`,
                transform: `rotateY(-90deg) translateZ(${W / 2}px)`,
                background: 'linear-gradient(160deg, #BD9F7E 0%, #A88A68 100%)',
              }}
            />

            {/* Top Lid Flap */}
            <div
              className="absolute border border-[#9E8264] flex items-center justify-center p-3"
              style={{
                width: `${W}px`,
                height: `${D}px`,
                left: 0,
                top: `${-D}px`,
                transformOrigin: 'center bottom',
                transform: `translateZ(76px) rotateX(${isOpen ? 205 : 90}deg)`,
                transition: 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1)',
                background: 'linear-gradient(145deg, #D4BA99 0%, #C2A581 100%)',
                backfaceVisibility: 'visible',
              }}
            >
              {/* Neutral Discreet Courier Sticker */}
              <div className="w-[144px] bg-white/95 border border-[#C9C1B8] rounded-[2px] p-2.5 shadow-sm text-left">
                <div className="flex items-center justify-between border-b border-[#DED6CE] pb-1 mb-1">
                  <span className="text-[8px] font-mono font-bold text-[#1B1416] uppercase">
                    Parcel Slip
                  </span>
                  <span className="text-[7px] font-mono text-[#1C5B43] font-semibold">COD</span>
                </div>
                <p className="text-[8px] text-[#5B4D52] leading-tight">
                  Contents:{' '}
                  <strong className="text-[#1B1416] font-mono">{discreetLabel}</strong>
                </p>
                <p className="text-[7px] text-[#78686E] mt-1 font-mono">
                  No brand logo · Sealed
                </p>
                <div className="mt-1.5 h-3 w-full bg-[repeating-linear-gradient(90deg,#1B1416_0,#1B1416_1px,transparent_1px,transparent_3px)] opacity-75" />
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Controls */}
        <div className="w-full flex flex-wrap items-center justify-center gap-2 pt-2 relative z-10">
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold bg-[#8F2644] hover:bg-[#6F1C34] text-white rounded-full transition-all cursor-pointer shadow-lg shadow-[#8F2644]/25"
          >
            <PackageOpen className="w-3.5 h-3.5" />
            <span>{isOpen ? 'বক্স বন্ধ করুন' : 'বক্স খুলে দেখুন'}</span>
          </button>
          <button
            type="button"
            onClick={focusLabel}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-white/80 border border-[#8F2644]/20 hover:border-[#8F2644]/50 text-[#4A2926] rounded-full transition-colors cursor-pointer shadow-sm"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>লেবেল দেখুন</span>
          </button>
          <button
            type="button"
            onClick={resetView}
            className="h-9 px-3 text-xs font-semibold bg-white/80 border border-[#8F2644]/20 hover:border-[#8F2644]/50 text-[#4A2926] rounded-full transition-colors cursor-pointer shadow-sm"
          >
            রিসেট
          </button>
        </div>
      </div>

      {/* Explainer Panel */}
      <div className="lg:col-span-5 p-7 sm:p-9 flex flex-col justify-center bg-[linear-gradient(145deg,#FFFDFC_0%,#F8E9E2_55%,#EED7CF_100%)]">
        <p className="text-xs font-medium text-[#347A5C] mb-1.5 inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" />
          ইন্টারেক্টিভ আনবক্সিং প্রিভিউ
        </p>
        <h3 className="font-serif-bn text-2xl font-semibold text-[#3D2925] leading-snug">
          হাতে পাওয়ার আগেই দেখে নিন গোপনীয় বক্সটি কেমন হবে
        </h3>
        <p className="mt-3 text-sm text-[#5A403A] leading-relaxed">
          ডেলিভারি ম্যান বা পরিবারের কেউ বাইরে থেকে বক্সটি দেখলেও কোনোভাবেই বুঝতে পারবে না ভেতরে
          কী আছে। শুধুমাত্র আপনিই বক্স খোলার পর ভেতরে প্রিমিয়াম ভেলভেট প্যাকটি দেখতে পাবেন।
        </p>

        <div className="mt-6 space-y-3 text-xs text-[#5A403A] border-t border-[#8F2644]/15 pt-5">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[#755950]">বাইরের বক্স</span>
            <span className="font-semibold text-[#3D2925] text-right">
              সম্পূর্ণ সাধারণ ম্যাট কার্টন
            </span>
          </div>
          <div className="flex items-start justify-between gap-3">
            <span className="text-[#755950]">কুরিয়ার লেবেলে লেখা</span>
            <span className="font-mono font-semibold text-[#8F2644] text-right">
              {discreetLabel}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3">
            <span className="text-[#755950]">শপের নাম / লোগো</span>
            <span className="font-semibold text-[#347A5C] text-right">বাইরে থাকবে না</span>
          </div>
        </div>
      </div>
    </div>
  );
};
