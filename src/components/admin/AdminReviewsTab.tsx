import React, { useMemo, useState } from 'react';
import { Check, EyeOff, Plus, Star, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { CURATED_IMAGE_OPTIONS } from '../../data/defaults';
import { ReviewModerationStatus } from '../../types';
import { formatShortDate } from '../../utils/security';

export const AdminReviewsTab: React.FC = () => {
  const {
    reviews,
    products,
    addAdminReview,
    updateReviewStatus,
    deleteCustomerReview,
    uploadMedia,
  } = useStore();
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'hidden'>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  // Admin review creation form state
  const [coupleName, setCoupleName] = useState('');
  const [city, setCity] = useState('ঢাকা');
  const [productName, setProductName] = useState(products[0]?.name || 'Private Care BD');
  const [rating, setRating] = useState(5);
  const [mediaType, setMediaType] = useState<'text' | 'photo' | 'video'>('text');
  const [thumbnail, setThumbnail] = useState('');
  const [duration, setDuration] = useState('');
  const [status, setStatus] = useState<ReviewModerationStatus>('approved');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState('');
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);

  const filtered = useMemo(() => {
    if (filter === 'all') return reviews;
    return reviews.filter((r) => r.status === filter);
  }, [reviews, filter]);

  const approvedCount = reviews.filter((r) => r.status === 'approved').length;

  const resetForm = () => {
    setCoupleName('');
    setCity('ঢাকা');
    setProductName(products[0]?.name || 'Private Care BD');
    setRating(5);
    setMediaType('text');
    setThumbnail('');
    setDuration('');
    setStatus('approved');
    setComment('');
    setFormError('');
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = await addAdminReview({
      coupleName,
      city,
      productName,
      rating,
      comment,
      mediaType,
      thumbnail: thumbnail.trim() || undefined,
      duration: duration.trim() || undefined,
      status,
    });
    if (!res.ok) {
      setFormError(res.error || 'রিভিউ যোগ করা যায়নি।');
      return;
    }
    resetForm();
    setShowAddModal(false);
  };

  const handleThumbnailUpload = async (file: File | undefined) => {
    if (!file) return;
    setFormError('');
    setUploadingThumbnail(true);
    try {
      setThumbnail(await uploadMedia(file));
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'ছবি আপলোড করা যায়নি।');
    } finally {
      setUploadingThumbnail(false);
    }
  };

  const inputCls =
    'w-full h-10 px-3 text-sm bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#F6EFEF]">
            রিভিউ ম্যানেজমেন্ট ({reviews.length})
          </h1>
          <p className="text-xs text-[#9F8A90] mt-0.5">
            শুধুমাত্র অ্যাডমিন প্যানেল থেকেই নতুন রিভিউ যুক্ত করা যাবে। প্রকাশিত রিভিউ:{' '}
            <span className="font-mono text-[#5CC899]">{approvedCount}</span>টি
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#181114] border border-[#34252B] rounded-lg text-xs">
            {[
              { id: 'all', label: 'সব' },
              { id: 'approved', label: 'প্রকাশিত' },
              { id: 'hidden', label: 'লুকানো' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id as typeof filter)}
                className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                  filter === t.id
                    ? 'bg-[#8F2644] text-white font-medium'
                    : 'text-[#B8A6AC] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 h-10 px-4 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-xs font-semibold rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন রিভিউ যোগ করুন</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#181114] border border-[#34252B] rounded-xl py-12 px-4 text-center space-y-3">
          <p className="text-sm text-[#D4C3C7]">এখনো কোনো রিভিউ যোগ করা হয়নি।</p>
          <p className="text-xs text-[#9F8A90]">
            উপরের “নতুন রিভিউ যোগ করুন” বাটনে ক্লিক করে প্রথম রিভিউ যুক্ত করলে সেটি ওয়েবসাইটে দেখাবে।
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => (
            <div
              key={rev.id}
              className="bg-[#181114] border border-[#34252B] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#F6EFEF]">{rev.coupleName}</span>
                  <span className="text-[#9F8A90]">· {rev.city}</span>
                  <span className="text-[#D8B47A]">· {rev.productName}</span>
                  <span className="text-[#9F8A90]">· {formatShortDate(rev.createdAt)}</span>
                </div>

                <div className="flex items-center gap-0.5 text-[#D8B47A]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < rev.rating ? 'fill-current' : 'text-[#3A2B31]'
                      }`}
                    />
                  ))}
                </div>

                <p className="text-sm text-[#E8DCE0] leading-relaxed">“{rev.comment}”</p>
                <p className="text-[11px] font-mono uppercase text-[#9F8A90]">
                  Status:{' '}
                  <span
                    className={
                      rev.status === 'approved'
                        ? 'text-[#5CC899]'
                        : rev.status === 'pending'
                          ? 'text-[#F2BA85]'
                          : 'text-[#9F8A90]'
                    }
                  >
                    {rev.status === 'approved'
                      ? 'Published'
                      : rev.status === 'hidden'
                        ? 'Hidden'
                        : 'Pending'}
                  </span>{' '}
                  · {rev.mediaType}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {rev.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => updateReviewStatus(rev.id, 'approved')}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded bg-[#1C5B43] hover:bg-[#237052] text-white text-xs font-medium cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    প্রকাশ করুন
                  </button>
                )}
                {rev.status !== 'hidden' && (
                  <button
                    type="button"
                    onClick={() => updateReviewStatus(rev.id, 'hidden')}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded border border-[#3E2C33] text-[#D4C3C7] hover:bg-[#22181C] text-xs cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    লুকান
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteCustomerReview(rev.id)}
                  className="p-2 text-[#9F8A90] hover:text-[#F28C9A] cursor-pointer"
                  aria-label="রিভিউ মুছুন"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Admin Add Review Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="নতুন রিভিউ যোগ করুন"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#181114] border border-[#34252B] rounded-2xl shadow-2xl overflow-hidden my-4"
          >
            <div className="px-5 py-4 border-b border-[#34252B] bg-[#150E11] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F6EFEF]">
                নতুন গ্রাহক রিভিউ যোগ করুন
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-[#9F8A90] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-[#F6EFEF]">
              <div>
                <label className="block font-semibold mb-1.5">সন্তুষ্টির রেটিং</label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRating(num)}
                      className="p-0.5 cursor-pointer"
                      aria-label={`${num} স্টার`}
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          num <= rating ? 'text-[#D8B47A] fill-current' : 'text-[#4A3840]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 font-mono text-[#D8B47A]">{rating}/5</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">গ্রাহক / কাপল নাম *</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={coupleName}
                    onChange={(e) => setCoupleName(e.target.value)}
                    placeholder="যেমন: তানভীর ও নুসরাত"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">শহর / জেলা</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="যেমন: ধানমন্ডি, ঢাকা"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">সংশ্লিষ্ট পণ্য</label>
                  <select
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className={inputCls}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.name} className="bg-[#181114]">
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">রিভিউয়ের ধরন</label>
                  <select
                    value={mediaType}
                    onChange={(e) => setMediaType(e.target.value as 'text' | 'photo' | 'video')}
                    className={inputCls}
                  >
                    <option value="text" className="bg-[#181114]">
                      টেক্সট রিভিউ
                    </option>
                    <option value="photo" className="bg-[#181114]">
                      ফটো রিভিউ
                    </option>
                    <option value="video" className="bg-[#181114]">
                      ভিডিও রিভিউ
                    </option>
                  </select>
                </div>
              </div>

              {mediaType !== 'text' && (
                <div className="space-y-2.5 p-3.5 rounded-lg bg-[#120C0E] border border-[#34252B]">
                  <label className="block font-semibold">ছবি / থাম্বনেইল নির্বাচন বা লিংক</label>
                  <input
                    type="file"
                    accept="image/*,.heic,.heif,.tif,.tiff,.bmp,.gif,.avif,.svg,.ico,.jxl"
                    disabled={uploadingThumbnail}
                    onChange={(e) => {
                      void handleThumbnailUpload(e.currentTarget.files?.[0]);
                      e.currentTarget.value = '';
                    }}
                    className="block w-full text-xs text-[#D4C3C7] file:mr-3 file:rounded file:border-0 file:bg-[#34252B] file:px-3 file:py-2 file:text-xs file:text-white"
                  />
                  {uploadingThumbnail && (
                    <p className="text-[11px] text-[#D8B47A]">R2-তে আপলোড হচ্ছে…</p>
                  )}
                  <div className="grid grid-cols-5 gap-1.5">
                    {CURATED_IMAGE_OPTIONS.slice(0, 5).map((opt) => (
                      <button
                        key={opt.url}
                        type="button"
                        onClick={() => setThumbnail(opt.url)}
                        className={`aspect-[4/3] rounded overflow-hidden border-2 cursor-pointer ${
                          thumbnail === opt.url ? 'border-[#D8B47A]' : 'border-transparent opacity-65'
                        }`}
                        title={opt.label}
                      >
                        <img src={opt.url} alt={opt.label} className="w-full h-full object-contain" />
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={thumbnail}
                    onChange={(e) => setThumbnail(e.target.value)}
                    placeholder="ছবির URL বা উপরে ক্লিক করুন"
                    className={`${inputCls} text-xs font-mono`}
                  />
                  {mediaType === 'video' && (
                    <input
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder="ভিডিও সময়কাল (যেমন: 0:35)"
                      className={`${inputCls} text-xs font-mono`}
                    />
                  )}
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">রিভিউয়ের বিবরণ *</label>
                <textarea
                  required
                  rows={3}
                  maxLength={500}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="গ্রাহকের মতামত এখানে লিখুন..."
                  className="w-full px-3 py-2 text-sm bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A] resize-none"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">প্রকাশের অবস্থা</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ReviewModerationStatus)}
                  className={inputCls}
                >
                  <option value="approved" className="bg-[#181114]">
                    সরাসরি প্রকাশ করুন (Published)
                  </option>
                  <option value="hidden" className="bg-[#181114]">
                    ড্রাফট / লুকিয়ে রাখুন (Hidden)
                  </option>
                </select>
              </div>

              {formError && (
                <p className="text-[#F28C9A] bg-[#2B141A] border border-[#5B2532] rounded-md px-3 py-2">
                  {formError}
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[#150E11] border-t border-[#34252B] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="h-9 px-4 text-xs font-medium border border-[#3E2B32] text-[#D4C3C7] rounded-md hover:border-[#D8B47A] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="h-9 px-5 text-xs font-semibold bg-[#8F2644] hover:bg-[#6F1C34] text-white rounded-md cursor-pointer"
              >
                রিভিউ সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
