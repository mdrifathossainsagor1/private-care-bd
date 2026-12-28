import React, { useState } from 'react';
import { ArrowRight, RotateCcw, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBDT } from '../utils/security';
import { ImageWithFallback } from './ImageWithFallback';

interface CoupleQuizSectionProps {
  onNavigate: (hash: string) => void;
}

const QUESTIONS = [
  {
    id: 'goal',
    question: 'আপনারা আজ কেমন অভিজ্ঞতা খুঁজছেন?',
    options: [
      { value: 'relax', label: 'ক্লান্তি দূর করে প্রশান্তিময় ম্যাসাজ' },
      { value: 'gift', label: 'বিবাহবার্ষিকী বা সারপ্রাইজ গিফট বক্স' },
      { value: 'comfort', label: 'নিরাপদ ও জেন্টল কমফোর্ট কেয়ার' },
      { value: 'ambiance', label: 'ঘরের জন্য রোমান্টিক সুবাস ও আলো' },
    ],
  },
  {
    id: 'occasion',
    question: 'কখন এটি ব্যবহার করার পরিকল্পনা করছেন?',
    options: [
      { value: 'daily', label: 'নিয়মিত একসাথে সুন্দর সন্ধ্যার জন্য' },
      { value: 'special', label: 'বিশেষ রাত বা অ্যানিভার্সারি সারপ্রাইজ' },
      { value: 'travel', label: 'হানিমুন বা ভ্রমণে নিয়ে যাওয়ার জন্য' },
    ],
  },
  {
    id: 'budget',
    question: 'আপনাদের পছন্দের বাজেট কেমন?',
    options: [
      { value: 'starter', label: '৳১,৫০০ এর নিচে' },
      { value: 'mid', label: '৳১,৫০০ – ৳৩,০০০' },
      { value: 'bundle', label: '৳৩,০০০+ (ফ্রি ডেলিভারি বান্ডেল)' },
    ],
  },
];

export const CoupleQuizSection: React.FC<CoupleQuizSectionProps> = ({ onNavigate }) => {
  const { products, addToCart } = useStore();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const activeProducts = products.filter((p) => p.active);

  const choose = (qId: string, value: string) => {
    const next = { ...answers, [qId]: value };
    setAnswers(next);
    setStep((s) => s + 1);
  };

  const getRecommendedSlug = () => {
    if (answers.budget === 'bundle') return 'evening-calm-couple-bundle';
    if (answers.occasion === 'travel') return 'discreet-travel-essentials-kit';
    if (answers.goal === 'gift' || answers.occasion === 'special')
      return 'signature-couple-gift-box';
    if (answers.goal === 'comfort') return 'pure-balance-intimate-serum';
    if (answers.goal === 'ambiance') return 'warm-jasmine-massage-candle';
    return 'velvet-touch-massage-oil';
  };

  const isDone = step >= QUESTIONS.length;
  const recommended =
    activeProducts.find((p) => p.slug === getRecommendedSlug()) || activeProducts[0];

  const reset = () => {
    setAnswers({});
    setStep(0);
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24">
      <div className="bg-[#181114] border border-[#34252B] rounded-2xl p-6 sm:p-10 overflow-hidden">
        <div className="max-w-2xl mb-7">
          <p className="text-xs font-medium text-[#D8B47A] mb-1.5">
            ব্যক্তিগত পরামর্শ · মাত্র ৩০ সেকেন্ড
          </p>
          <h2 className="font-serif-bn text-2xl sm:text-3xl font-semibold text-[#F6EFEF]">
            কোন পণ্যটি আপনাদের জন্য সবচেয়ে মানানসই?
          </h2>
          <p className="text-sm text-[#D4C3C7] mt-1.5">
            তিনটি সহজ প্রশ্নের উত্তর দিন, আমরা আপনাদের পছন্দের সাথে মিলিয়ে সেরা সেটটি সাজিয়ে দেব।
          </p>
        </div>

        {!isDone ? (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              {QUESTIONS.map((q, idx) => (
                <div
                  key={q.id}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    idx <= step ? 'bg-[#8F2644]' : 'bg-[#34252B]'
                  }`}
                />
              ))}
            </div>

            <div>
              <p className="text-xs text-[#9F8A90] font-mono tabular-nums mb-1">
                প্রশ্ন {step + 1} / {QUESTIONS.length}
              </p>
              <h3 className="text-base sm:text-lg font-semibold text-[#F6EFEF]">
                {QUESTIONS[step].question}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUESTIONS[step].options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => choose(QUESTIONS[step].id, opt.value)}
                  className="text-left px-4 py-3.5 rounded-xl bg-[#22181C] border border-[#3A2930] hover:border-[#D8B47A] hover:bg-[#2A1C22] text-sm text-[#F6EFEF] transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <span>{opt.label}</span>
                  <ArrowRight className="w-4 h-4 text-[#D8B47A] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ) : recommended ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center bg-[#22181C] border border-[#3A2930] rounded-xl p-5 sm:p-6">
            <div className="md:col-span-5 aspect-[4/3] rounded-lg overflow-hidden bg-[#140D10]">
              <ImageWithFallback
                src={recommended.image}
                alt={recommended.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-7 space-y-3">
              <p className="text-xs font-medium text-[#5CC899]">আপনাদের জন্য সেরা ম্যাচ</p>
              <h3 className="font-serif-bn text-xl sm:text-2xl font-semibold text-[#F6EFEF]">
                {recommended.name}
              </h3>
              <p className="text-sm text-[#D4C3C7] leading-relaxed">
                {recommended.shortDescription}
              </p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#D8B47A]">
                {formatBDT(recommended.price)}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate(`#/product/${recommended.slug}`)}
                  className="h-11 px-5 bg-[#8F2644] hover:bg-[#A62D50] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <span>বিস্তারিত ও অর্ডার</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    addToCart(
                      {
                        productId: recommended.id,
                        variantId: recommended.variants[0]?.id || 'default',
                        variantLabel: recommended.variants[0]?.label || 'স্ট্যান্ডার্ড',
                        productName: recommended.name,
                        discreetLabel: recommended.discreetLabel,
                        price: recommended.variants[0]?.price ?? recommended.price,
                        image: recommended.image,
                        quantity: 1,
                        maxStock: recommended.variants[0]?.stock ?? recommended.stock,
                      },
                      true,
                    )
                  }
                  className="h-11 px-4 border border-[#4D3840] hover:border-[#D8B47A] text-[#F6EFEF] text-sm font-medium rounded-md transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>ব্যাগে যোগ</span>
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center gap-1.5 text-xs text-[#9F8A90] hover:text-[#F6EFEF] cursor-pointer px-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>আবার দেখুন</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};
