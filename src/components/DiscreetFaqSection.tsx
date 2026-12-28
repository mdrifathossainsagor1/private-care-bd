import React, { useMemo, useState } from 'react';
import { ChevronDown, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FaqCategory, ProductFaq } from '../types';

type FaqFilter = 'all' | 'wellness' | 'packaging' | 'cod';

const FILTER_TABS: { id: FaqFilter; label: string }[] = [
  { id: 'all', label: 'সব প্রশ্ন' },
  { id: 'cod', label: 'ক্যাশ অন ডেলিভারি ও নিরাপত্তা' },
  { id: 'packaging', label: 'গোপনীয় প্যাকেজিং' },
  { id: 'wellness', label: 'দম্পতি ওয়েলনেস' },
];

const CURATED_EXTRA_FAQS: ProductFaq[] = [
  {
    category: 'cod',
    question: 'ডেলিভারির সময় পণ্য পছন্দ না হলে বা সিল নষ্ট থাকলে কী করব?',
    answer:
      'কোনো ঝুঁকি নেই। ডেলিভারি ম্যানের সামনেই বাইরের সিল ও প্যাকেজ যাচাই করতে পারবেন। কোনো সমস্যা থাকলে তাৎক্ষণিকভাবে আমাদের হেল্পলাইনে কল করলে ফ্রি রিপ্লেসমেন্ট বা রিটার্ন সুবিধা পাবেন।',
  },
  {
    category: 'packaging',
    question: 'কুরিয়ার ডেলিভারি ম্যান কি বুঝতে পারবে ভেতরে কী আছে?',
    answer:
      'না, আমাদের কুরিয়ার স্লিপেও কোনো পণ্যের ছবি, ব্র্যান্ড নাম বা সংবেদনশীল বিবরণ প্রিন্ট করা হয় না। ডেলিভারি ম্যান সাধারণ একটি গিফট পার্সেল হিসেবেই আপনার হাতে পৌঁছে দেবেন।',
  },
  {
    category: 'packaging',
    question: 'আমার নাম, ফোন নম্বর ও ঠিকানা কি সম্পূর্ণ গোপন থাকবে?',
    answer:
      'হ্যাঁ। আপনার কোনো ব্যক্তিগত তথ্য তৃতীয় পক্ষের সাথে শেয়ার করা হয় না। ডেলিভারির সময় কল করে শুধু নিরপেক্ষভাবে পার্সেল রিসিভ করার বিষয়টি নিশ্চিত করা হয়।',
  },
  {
    category: 'wellness',
    question: 'কোন পণ্য বা কম্বো আমাদের জন্য ভালো হবে কীভাবে বুঝব?',
    answer:
      'আপনি হোমপেজের কুইজ সেকশন থেকে সহজেই উপযুক্ত পণ্য খুঁজে নিতে পারেন অথবা WhatsApp-এ গোপনীয়ভাবে মেসেজ করলে আমাদের প্রতিনিধি আপনার প্রয়োজন অনুযায়ী সাজেশন দেবেন।',
  },
  {
    category: 'wellness',
    question: 'একসাথে ২টি বা তার বেশি পণ্য কম্বো করে নিলে কি অতিরিক্ত ছাড় পাওয়া যায়?',
    answer:
      'হ্যাঁ! একসাথে ২টি পণ্য বা পরিমাণ নিলে স্বয়ংক্রিয়ভাবে ১০% বান্ডেল ছাড় এবং ৩টি বা তার বেশি নিলে ১৫% পর্যন্ত সর্বোচ্চ অতিরিক্ত ছাড় পাবেন—আলাদা কুপন কোড ছাড়াই।',
  },
];

function inferCategory(faq: ProductFaq): Exclude<FaqCategory, 'general'> {
  if (faq.category === 'wellness' || faq.category === 'packaging' || faq.category === 'cod') {
    return faq.category;
  }
  const text = `${faq.question} ${faq.answer}`.toLowerCase();
  if (
    text.includes('প্যাকেট') ||
    text.includes('বক্স') ||
    text.includes('গোপন') ||
    text.includes('নাম') ||
    text.includes('কুরিয়ার') ||
    text.includes('ডেলিভারি পেতে')
  ) {
    return 'packaging';
  }
  if (
    text.includes('অগ্রিম') ||
    text.includes('বিকাশ') ||
    text.includes('নগদ') ||
    text.includes('পেমেন্ট') ||
    text.includes('ক্যাশ') ||
    text.includes('টাকা')
  ) {
    return 'cod';
  }
  return 'wellness';
}

const CATEGORY_LABEL: Record<Exclude<FaqCategory, 'general'>, string> = {
  cod: 'ক্যাশ অন ডেলিভারি',
  packaging: 'গোপনীয় প্যাকেজিং',
  wellness: 'দম্পতি ওয়েলনেস',
};

export const DiscreetFaqSection: React.FC = () => {
  const { siteSettings } = useStore();
  const [activeFilter, setActiveFilter] = useState<FaqFilter>('all');
  const [openKey, setOpenKey] = useState<string | null>(null);

  const mergedFaqs = useMemo(() => {
    const base = siteSettings.faqs.map((f) => ({
      ...f,
      resolvedCategory: inferCategory(f),
    }));
    const existingQuestions = new Set(base.map((f) => f.question.trim()));
    const extras = CURATED_EXTRA_FAQS.filter(
      (f) => !existingQuestions.has(f.question.trim()),
    ).map((f) => ({
      ...f,
      resolvedCategory: inferCategory(f),
    }));
    return [...base, ...extras];
  }, [siteSettings.faqs]);

  const filteredFaqs = useMemo(() => {
    if (activeFilter === 'all') return mergedFaqs;
    return mergedFaqs.filter((f) => f.resolvedCategory === activeFilter);
  }, [mergedFaqs, activeFilter]);

  const currentOpenKey =
    openKey !== null && filteredFaqs.some((f) => f.question === openKey)
      ? openKey
      : filteredFaqs[0]?.question || null;

  return (
    <section
      id="faq"
      className="max-w-5xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24 scroll-mt-20"
      aria-labelledby="discreet-faq-heading"
    >
      <div className="text-center max-w-2xl mx-auto mb-8">
        <p className="text-xs font-medium text-[#D8B47A] mb-1.5">গোপনীয় প্রশ্নোত্তর</p>
        <h2
          id="discreet-faq-heading"
          className="font-serif-bn text-2xl sm:text-3xl font-semibold text-[#F6EFEF]"
        >
          অর্ডার করার আগে আপনার প্রতিটি প্রশ্নের পরিষ্কার উত্তর
        </h2>
        <p className="mt-2.5 text-sm text-[#D4C3C7] leading-relaxed">
          দম্পতিদের ওয়েলনেস, শতভাগ গোপনীয় প্যাকেজিং ও অগ্রিম ০ টাকায় ক্যাশ অন ডেলিভারির নিরাপত্তা নিয়ে
          সাধারণ জিজ্ঞাসাসমূহ।
        </p>
      </div>

      {/* Interactive Reassurance Highlights Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7">
        <button
          type="button"
          onClick={() => setActiveFilter('cod')}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
            activeFilter === 'cod'
              ? 'bg-[#12201A] border-[#5CC899]/60'
              : 'bg-[#181114] border-[#34252B] hover:border-[#5CC899]/40'
          }`}
        >
          <ShieldCheck className="w-5 h-5 text-[#5CC899] mb-2" />
          <h3 className="text-sm font-semibold text-[#F6EFEF]">অগ্রিম ৳০ নিরাপত্তা</h3>
          <p className="text-xs text-[#9F8A90] mt-1">পণ্য হাতে পেয়ে সিল দেখে তারপর মূল্য পরিশোধ</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('packaging')}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
            activeFilter === 'packaging'
              ? 'bg-[#26171E] border-[#D8B47A]/60'
              : 'bg-[#181114] border-[#34252B] hover:border-[#D8B47A]/40'
          }`}
        >
          <Lock className="w-5 h-5 text-[#D8B47A] mb-2" />
          <h3 className="text-sm font-semibold text-[#F6EFEF]">১০০% আনব্র্যান্ডেড বক্স</h3>
          <p className="text-xs text-[#9F8A90] mt-1">বাইরে ব্র্যান্ড বা পণ্যের কোনো পরিচয় থাকে না</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('wellness')}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
            activeFilter === 'wellness'
              ? 'bg-[#26171E] border-[#D8B47A]/60'
              : 'bg-[#181114] border-[#34252B] hover:border-[#D8B47A]/40'
          }`}
        >
          <Sparkles className="w-5 h-5 text-[#D8B47A] mb-2" />
          <h3 className="text-sm font-semibold text-[#F6EFEF]">স্কিন-ফ্রেন্ডলি ও নিরাপদ</h3>
          <p className="text-xs text-[#9F8A90] mt-1">প্যারাবেন-মুক্ত ও দম্পতিদের জন্য বাছাইকৃত পণ্য</p>
        </button>
      </div>

      {/* Interactive Category Filter Bar */}
      <div
        className="flex items-center gap-1 p-1 bg-[#181114] border border-[#34252B] rounded-lg overflow-x-auto max-w-full mb-6"
        role="tablist"
        aria-label="প্রশ্নোত্তরের ধরন"
      >
        {FILTER_TABS.map((tab) => {
          const isActive = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#8F2644] text-white'
                  : 'text-[#D4C3C7] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Smooth Accordion List */}
      <div className="bg-[#181114] border border-[#34252B] rounded-2xl divide-y divide-[#34252B] overflow-hidden">
        {filteredFaqs.map((faq, idx) => {
          const isOpen = currentOpenKey === faq.question;
          const panelId = `faq-panel-${idx}`;
          return (
            <div key={faq.question} className={isOpen ? 'bg-[#1D1418]' : ''}>
              <button
                type="button"
                onClick={() => setOpenKey(isOpen ? '' : faq.question)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                className="w-full px-5 sm:px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#D8B47A] mb-1">
                    {CATEGORY_LABEL[faq.resolvedCategory]}
                  </p>
                  <span className="text-sm sm:text-base font-semibold text-[#F6EFEF] group-hover:text-[#D8B47A] transition-colors">
                    {faq.question}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#9F8A90] shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#D8B47A]' : ''
                  }`}
                />
              </button>
              <div id={panelId} className="faq-accordion-content" data-open={isOpen}>
                <div className="faq-accordion-inner">
                  <div className="px-5 sm:px-6 pb-5 pr-10 text-sm text-[#D4C3C7] leading-relaxed">
                    {faq.answer}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
