import React, { useMemo, useState } from 'react';
import { Camera, CheckCircle2, Play, Star, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CustomerReview } from '../types';
import { ImageWithFallback } from './ImageWithFallback';

type ReviewFilter = 'all' | '5' | '4' | 'video' | 'photo';

function formatRelativeDate(iso: string): string {
  const diffDays = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'আজ';
  if (diffDays === 1) return '১ দিন আগে';
  if (diffDays < 30) return `${diffDays} দিন আগে`;
  const months = Math.max(1, Math.floor(diffDays / 30));
  return `${months} মাস আগে`;
}

export const VerifiedReviewsSection: React.FC = () => {
  const { reviews } = useStore();
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [activeReview, setActiveReview] = useState<CustomerReview | null>(null);

  const approvedReviews = useMemo(
    () => reviews.filter((r) => r.status === 'approved'),
    [reviews],
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return approvedReviews;
    if (filter === '5') return approvedReviews.filter((r) => r.rating === 5);
    if (filter === '4') return approvedReviews.filter((r) => r.rating === 4);
    return approvedReviews.filter((r) => r.mediaType === filter);
  }, [approvedReviews, filter]);

  // Hide the public reviews section completely until Admin adds approved reviews
  if (approvedReviews.length === 0) {
    return null;
  }

  const filterTabs: { id: ReviewFilter; label: string }[] = [
    { id: 'all', label: 'সব রিভিউ' },
    { id: '5', label: '৫ স্টার' },
    { id: '4', label: '৪ স্টার' },
    { id: 'video', label: 'ভিডিও রিভিউ' },
    { id: 'photo', label: 'ফটো রিভিউ' },
  ];

  return (
    <section id="reviews" className="max-w-6xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24 scroll-mt-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-9">
        <div>
          <p className="text-xs font-medium text-[#D8B47A] mb-1.5">যাচাইকৃত গ্রাহকদের মতামত</p>
          <h2 className="font-serif-bn text-2xl sm:text-3xl font-semibold text-[#F6EFEF]">
            দম্পতিদের রিভিউ ও অভিজ্ঞতা
          </h2>
          <p className="text-sm text-[#D4C3C7] mt-1.5">
            গোপনীয়তা রক্ষা করে প্রকৃত ক্রেতাদের সন্তুষ্টির অভিজ্ঞতা ও রিভিউ।
          </p>
        </div>

        {/* Filter Tabs (No public write/submit button — Admin-only) */}
        <div className="flex items-center gap-1 p-1 bg-[#181114] border border-[#34252B] rounded-lg overflow-x-auto max-w-full">
          {filterTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === t.id
                  ? 'bg-[#8F2644] text-white'
                  : 'text-[#D4C3C7] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#181114] border border-[#34252B] rounded-xl p-10 text-center text-sm text-[#9F8A90]">
          এই ফিল্টারে কোনো রিভিউ পাওয়া যায়নি।
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((rev) => (
            <article
              key={rev.id}
              onClick={() => (rev.thumbnail ? setActiveReview(rev) : undefined)}
              className={`group bg-[#181114] border border-[#34252B] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D8B47A]/45 hover:shadow-xl hover:shadow-black/40 ${
                rev.thumbnail ? 'cursor-pointer' : ''
              }`}
            >
              {rev.thumbnail && (
                <div className="aspect-[4/3] relative bg-[#22181C] overflow-hidden">
                  <ImageWithFallback
                    src={rev.thumbnail}
                    alt={`${rev.coupleName} রিভিউ`}
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />

                  {rev.mediaType === 'video' ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-[#181114]/90 border border-[#D8B47A]/60 text-[#D8B47A] flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-110">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  ) : (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded bg-black/70 text-[#F6EFEF] text-[10px]">
                      <Camera className="w-3 h-3" />
                      ফটো
                    </span>
                  )}

                  {rev.duration && (
                    <span className="absolute bottom-3 right-3 font-mono text-[11px] text-white bg-black/70 px-2 py-0.5 rounded tabular-nums">
                      {rev.duration}
                    </span>
                  )}
                  <span className="absolute bottom-3 left-3 text-[11px] text-[#F6EFEF] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#5CC899]" />
                    যাচাইকৃত ক্রেতা
                  </span>
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div
                    className="flex items-center gap-0.5 text-[#D8B47A]"
                    aria-label={`${rev.rating} স্টার`}
                  >
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3.5 h-3.5 ${
                          idx < rev.rating ? 'fill-current' : 'text-[#4A3840]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#9F8A90]">
                    {formatRelativeDate(rev.createdAt)}
                  </span>
                </div>

                {!rev.thumbnail && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#5CC899] mb-2">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    যাচাইকৃত ক্রেতা
                  </span>
                )}

                <p className="text-sm text-[#F6EFEF] leading-relaxed flex-1">“{rev.comment}”</p>

                <div className="mt-4 pt-3 border-t border-[#34252B] text-xs text-[#9F8A90]">
                  <span className="font-semibold text-[#F6EFEF]">{rev.coupleName}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{rev.city}</span>
                  <p className="text-[11px] text-[#D8B47A] mt-0.5 truncate">{rev.productName}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Review Lightbox Modal */}
      {activeReview && activeReview.thumbnail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveReview(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#181114] rounded-2xl overflow-hidden shadow-2xl border border-[#34252B]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[16/10] bg-[#0F0A0C] relative">
              <ImageWithFallback
                src={activeReview.thumbnail}
                alt={activeReview.coupleName}
                className="w-full h-full object-cover object-top"
              />
              {activeReview.mediaType === 'video' && (
                <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center text-white text-center px-6">
                  <div className="w-14 h-14 rounded-full bg-[#181114]/95 border border-[#D8B47A] text-[#D8B47A] flex items-center justify-center mb-3 shadow-xl">
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  </div>
                  <p className="text-xs bg-black/65 px-3 py-1.5 rounded-md">
                    গ্রাহকের গোপনীয়তার স্বার্থে ভিডিও ক্লিপটি অডিও-মুক্ত হাইলাইট হিসেবে প্রদর্শিত
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveReview(null)}
                className="absolute top-3 right-3 p-2 rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-base font-semibold text-[#F6EFEF]">
                    {activeReview.coupleName}
                  </h3>
                  <p className="text-xs text-[#9F8A90]">
                    {activeReview.city} · {activeReview.productName}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 text-[#D8B47A]">
                  {Array.from({ length: activeReview.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-current" />
                  ))}
                </div>
              </div>
              <p className="mt-4 text-sm text-[#F6EFEF] leading-relaxed">
                “{activeReview.comment}”
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
