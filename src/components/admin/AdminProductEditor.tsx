import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { ComboItemRef, Product, ProductVariant } from '../../types';
import { formatBDT, sanitizeMultilineText, sanitizeText, sanitizeUrl, toSlug } from '../../utils/security';

interface AdminProductEditorProps {
  initial?: Product | null;
  allProducts?: Product[];
  onSave: (product: Product) => void;
  onCancel: () => void;
  onUploadImage: (file: File) => Promise<string>;
}

export const AdminProductEditor: React.FC<AdminProductEditorProps> = ({
  initial,
  allProducts = [],
  onSave,
  onCancel,
  onUploadImage,
}) => {
  const isNew = !initial;
  const [name, setName] = useState(initial?.name || '');
  const [englishSubtitle, setEnglishSubtitle] = useState(initial?.englishSubtitle || '');
  const [slug, setSlug] = useState(initial?.slug || '');
  const [category, setCategory] = useState(initial?.category || 'ইন্টিমেট কেয়ার');
  const [price, setPrice] = useState(String(initial?.price ?? 1290));
  const [comparePrice, setComparePrice] = useState(String(initial?.comparePrice ?? ''));
  const [stock, setStock] = useState(String(initial?.stock ?? 20));
  const [discreetLabel, setDiscreetLabel] = useState(initial?.discreetLabel || 'Personal Care Item');
  const [shortTag, setShortTag] = useState(initial?.shortTag || '');
  const [shortDescription, setShortDescription] = useState(initial?.shortDescription || '');
  const [image, setImage] = useState(initial?.image ?? '');
  const [active, setActive] = useState(initial?.active ?? true);
  const [featured, setFeatured] = useState(initial?.featured ?? true);
  const [isCombo, setIsCombo] = useState(initial?.isCombo ?? false);
  const [comboItems, setComboItems] = useState<ComboItemRef[]>(initial?.comboItems || []);

  const [heroHeadline, setHeroHeadline] = useState(initial?.heroHeadline || '');
  const [heroSubheadline, setHeroSubheadline] = useState(initial?.heroSubheadline || '');
  const [storyTitle, setStoryTitle] = useState(initial?.storyTitle || '');
  const [storyBody, setStoryBody] = useState(initial?.storyBody || '');
  const [benefitsText, setBenefitsText] = useState(
    initial?.benefits.map((b) => `${b.title} | ${b.description}`).join('\n') || '',
  );
  const [ingredientsText, setIngredientsText] = useState(initial?.ingredients.join('\n') || '');
  const [usageText, setUsageText] = useState(initial?.usageSteps.join('\n') || '');
  const [faqsText, setFaqsText] = useState(
    initial?.faqs.map((f) => `${f.question} | ${f.answer}`).join('\n') || '',
  );
  const [variants, setVariants] = useState<ProductVariant[]>(
    initial?.variants && initial.variants.length > 0
      ? initial.variants
      : [{ id: 'v-default', label: 'স্ট্যান্ডার্ড প্যাক', price: 1290, stock: 20 }],
  );

  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(initial?.seoDescription || '');
  const [error, setError] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState('');

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setImageUploadError('');
    setUploadingImage(true);
    try {
      setImage(await onUploadImage(file));
    } catch (uploadError) {
      setImageUploadError(
        uploadError instanceof Error ? uploadError.message : 'ছবি আপলোড করা যায়নি।',
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleVariantChange = (
    idx: number,
    field: keyof ProductVariant,
    value: string,
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== idx) return v;
        if (field === 'price' || field === 'stock' || field === 'comparePrice') {
          const num = value === '' ? undefined : Math.max(0, Number(value) || 0);
          return { ...v, [field]: num };
        }
        return { ...v, [field]: value };
      }),
    );
  };

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        id: `v-${Date.now().toString(36)}`,
        label: 'নতুন প্যাক',
        price: Math.max(0, Number(price) || 1000),
        stock: 10,
      },
    ]);
  };

  const handleRemoveVariant = (idx: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const comboCandidates = allProducts.filter((p) => p.id !== initial?.id && !p.isCombo);

  const toggleComboProduct = (prod: Product) => {
    setComboItems((prev) => {
      const exists = prev.find((i) => i.productId === prod.id);
      if (exists) return prev.filter((i) => i.productId !== prod.id);
      return [...prev, { productId: prod.id, productName: prod.name, quantity: 1 }];
    });
  };

  const updateComboQty = (productId: string, delta: number) => {
    setComboItems((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.max(1, Math.min(10, i.quantity + delta)) } : i,
      ),
    );
  };

  const comboOriginalValue = comboItems.reduce((sum, ci) => {
    const match = allProducts.find((p) => p.id === ci.productId);
    return sum + (match ? match.price * ci.quantity : 0);
  }, 0);

  const applySuggestedComboPrice = (discountPercent: number) => {
    if (comboOriginalValue <= 0) return;
    const discounted = Math.round((comboOriginalValue * (100 - discountPercent)) / 100);
    setComparePrice(String(comboOriginalValue));
    setPrice(String(discounted));
    setVariants((prev) =>
      prev.map((v, idx) =>
        idx === 0 ? { ...v, price: discounted, comparePrice: comboOriginalValue } : v,
      ),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = sanitizeText(name, 140);
    if (!cleanName) {
      setError('প্রোডাক্টের নাম লিখুন।');
      return;
    }

    const basePrice = Math.max(0, Math.round(Number(price) || 0));
    if (basePrice <= 0) {
      setError('সঠিক মূল্য (৳) লিখুন।');
      return;
    }

    const cleanImage = sanitizeUrl(image);
    const finalSlug = toSlug(slug || englishSubtitle || cleanName) || `item-${Date.now().toString(36)}`;

    const benefits = benefitsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [title, ...rest] = line.split('|');
        return {
          title: sanitizeText(title, 100),
          description: sanitizeText(rest.join('|') || title, 260),
        };
      });

    const ingredients = ingredientsText
      .split('\n')
      .map((l) => sanitizeText(l, 160))
      .filter(Boolean);

    const usageSteps = usageText
      .split('\n')
      .map((l) => sanitizeText(l, 220))
      .filter(Boolean);

    const faqs = faqsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [q, ...rest] = line.split('|');
        return {
          question: sanitizeText(q, 200),
          answer: sanitizeText(rest.join('|'), 500),
        };
      })
      .filter((f) => f.question && f.answer);

    const cleanVariants = variants
      .map((v, idx) => ({
        id: sanitizeText(v.id || `v-${idx}`, 40),
        label: sanitizeText(v.label || 'স্ট্যান্ডার্ড', 80),
        price: Math.max(0, Math.round(Number(v.price) || basePrice)),
        comparePrice:
          v.comparePrice && v.comparePrice > 0 ? Math.round(Number(v.comparePrice)) : undefined,
        stock: Math.max(0, Math.round(Number(v.stock) || 0)),
      }))
      .filter((v) => v.label);

    const saved: Product = {
      id: initial?.id || `pcb-${Date.now().toString(36)}`,
      slug: finalSlug,
      name: cleanName,
      englishSubtitle: sanitizeText(englishSubtitle, 100) || 'Couple Wellness Edition',
      category: sanitizeText(category, 60) || 'ইন্টিমেট কেয়ার',
      price: basePrice,
      comparePrice:
        comparePrice.trim() && Number(comparePrice) > 0
          ? Math.round(Number(comparePrice))
          : undefined,
      stock: Math.max(0, Math.round(Number(stock) || 0)),
      featured,
      active,
      image: cleanImage,
      gallery: Array.from(new Set([cleanImage, ...(initial?.gallery || [])].filter(Boolean))).slice(
        0,
        5,
      ),
      discreetLabel: sanitizeText(discreetLabel, 60) || 'Personal Care Item',
      shortTag: sanitizeText(shortTag, 40) || undefined,
      shortDescription: sanitizeMultilineText(shortDescription, 300) || cleanName,
      heroHeadline: sanitizeText(heroHeadline, 180) || cleanName,
      heroSubheadline:
        sanitizeMultilineText(heroSubheadline, 400) || sanitizeMultilineText(shortDescription, 300),
      storyTitle: sanitizeText(storyTitle, 160) || `কেন ${cleanName} সেরা?`,
      storyBody:
        sanitizeMultilineText(storyBody, 1200) || sanitizeMultilineText(shortDescription, 300),
      benefits:
        benefits.length > 0
          ? benefits
          : [
              {
                title: '১০০% গোপনীয় ডেলিভারি',
                description: 'আনব্র্যান্ডেড বক্সে সম্পূর্ণ নিরাপদে পৌঁছে দেওয়া হয়।',
              },
            ],
      ingredients: ingredients.length > 0 ? ingredients : ['নিরাপদ ও মানসম্মত উপাদান'],
      usageSteps: usageSteps.length > 0 ? usageSteps : ['প্যাকেটের নির্দেশনা অনুসরণ করুন।'],
      variants: cleanVariants,
      reviews: initial?.reviews || [],
      faqs,
      seoTitle: sanitizeText(seoTitle, 120) || `${cleanName} | Private Care BD`,
      seoDescription:
        sanitizeMultilineText(seoDescription, 220) || sanitizeMultilineText(shortDescription, 200),
      isCombo,
      comboItems: isCombo && comboItems.length > 0 ? comboItems : undefined,
      createdAt: initial?.createdAt || new Date().toISOString(),
    };

    onSave(saved);
  };

  const fieldCls =
    'w-full px-3 bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto bg-black/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'নতুন পণ্য যোগ করুন' : 'পণ্য সম্পাদনা'}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl bg-[#181114] rounded-xl border border-[#34252B] shadow-2xl overflow-hidden my-4"
      >
        <div className="px-6 py-4 border-b border-[#34252B] flex items-center justify-between bg-[#150E11]">
          <h2 className="text-base font-semibold text-[#F6EFEF]">
            {isNew ? 'নতুন প্রোডাক্ট ও ল্যান্ডিং পেজ তৈরি' : 'প্রোডাক্ট ও ল্যান্ডিং পেজ সম্পাদনা'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 text-[#9F8A90] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-sm text-[#F6EFEF]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">পণ্যের নাম *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${fieldCls} h-10`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">ইংরেজি সাবটাইটেল</label>
              <input
                type="text"
                value={englishSubtitle}
                onChange={(e) => setEnglishSubtitle(e.target.value)}
                className={`${fieldCls} h-10`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">URL Slug</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="velvet-massage-oil"
                className={`${fieldCls} h-10 font-mono text-xs`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">ক্যাটাগরি</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`${fieldCls} h-10`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">মূল্য (৳) *</label>
              <input
                type="number"
                required
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={`${fieldCls} h-10 font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">পূর্বের মূল্য (৳, ঐচ্ছিক)</label>
              <input
                type="number"
                min={0}
                value={comparePrice}
                onChange={(e) => setComparePrice(e.target.value)}
                className={`${fieldCls} h-10 font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">স্টক পরিমাণ</label>
              <input
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className={`${fieldCls} h-10 font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                গোপনীয় কুরিয়ার লেবেল (বক্সে থাকবে)
              </label>
              <input
                type="text"
                value={discreetLabel}
                onChange={(e) => setDiscreetLabel(e.target.value)}
                placeholder="Gift Item / Personal Care"
                className={`${fieldCls} h-10 font-mono text-xs`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">ছোট ট্যাগ (ঐচ্ছিক)</label>
              <input
                type="text"
                value={shortTag}
                onChange={(e) => setShortTag(e.target.value)}
                placeholder="সর্বাধিক পছন্দের"
                className={`${fieldCls} h-10`}
              />
            </div>
            <div className="flex items-center gap-6 pt-5 text-[#D4C3C7]">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[#8F2644]"
                />
                সক্রিয় (ওয়েবসাইটে দেখাবে)
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="accent-[#8F2644]"
                />
                ফিচার্ড
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#D8B47A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCombo}
                  onChange={(e) => setIsCombo(e.target.checked)}
                  className="accent-[#D8B47A]"
                />
                কম্বো প্যাকেজ
              </label>
            </div>
          </div>

          {/* Combo Builder Section */}
          {isCombo && (
            <div className="p-4 rounded-xl bg-[#120C0E] border border-[#D8B47A]/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#D8B47A]">
                    কম্বো প্যাকেজে অন্তর্ভুক্ত পণ্য নির্বাচন করুন
                  </h3>
                  <p className="text-[11px] text-[#9F8A90]">
                    একাধিক পণ্য একসাথে যোগ করে বিশেষ কম্বো দামে বিক্রি করুন।
                  </p>
                </div>
                {comboOriginalValue > 0 && (
                  <span className="font-mono text-xs text-[#5CC899]">
                    আলাদা মূল্য: {formatBDT(comboOriginalValue)}
                  </span>
                )}
              </div>

              {comboCandidates.length === 0 ? (
                <p className="text-xs text-[#9F8A90]">
                  কম্বো বানানোর জন্য আগে কমপক্ষে ২টি সিঙ্গেল পণ্য যোগ করুন।
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {comboCandidates.map((cand) => {
                    const selected = comboItems.find((i) => i.productId === cand.id);
                    return (
                      <div
                        key={cand.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border text-xs ${
                          selected
                            ? 'bg-[#26171E] border-[#D8B47A]/60'
                            : 'bg-[#181114] border-[#34252B]'
                        }`}
                      >
                        <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={Boolean(selected)}
                            onChange={() => toggleComboProduct(cand)}
                            className="accent-[#D8B47A]"
                          />
                          <span className="truncate font-medium text-[#F6EFEF]">{cand.name}</span>
                          <span className="font-mono text-[#9F8A90] shrink-0">
                            {formatBDT(cand.price)}
                          </span>
                        </label>
                        {selected && (
                          <div className="inline-flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateComboQty(cand.id, -1)}
                              className="w-6 h-6 rounded border border-[#3E2B32] text-[#F6EFEF] cursor-pointer"
                            >
                              -
                            </button>
                            <span className="font-mono w-5 text-center">{selected.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateComboQty(cand.id, 1)}
                              className="w-6 h-6 rounded border border-[#3E2B32] text-[#F6EFEF] cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {comboOriginalValue > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#34252B]">
                  <button
                    type="button"
                    onClick={() => applySuggestedComboPrice(10)}
                    className="h-8 px-3 rounded border border-[#D8B47A]/60 text-[11px] font-semibold text-[#D8B47A] hover:bg-[#D8B47A]/15 cursor-pointer"
                  >
                    ১০% ছাড়ে মূল্য সেট করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => applySuggestedComboPrice(15)}
                    className="h-8 px-3 rounded bg-[#1C5B43] hover:bg-[#247355] text-[11px] font-semibold text-white cursor-pointer"
                  >
                    ১৫% ছাড়ে মূল্য সেট করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => applySuggestedComboPrice(20)}
                    className="h-8 px-3 rounded bg-[#8F2644] hover:bg-[#6F1C34] text-[11px] font-semibold text-white cursor-pointer"
                  >
                    ২০% ছাড়ে মূল্য সেট করুন
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold">প্রধান ছবি দিন</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center justify-center min-h-11 px-3 rounded-md border border-[#5B4650] bg-[#24191E] text-xs text-[#F6EFEF] cursor-pointer hover:border-[#D8B47A] focus-within:ring-2 focus-within:ring-[#D8B47A]">
                গ্যালারি / ফাইল থেকে ছবি বাছুন
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingImage}
                  onChange={(e) => {
                    void handleImageUpload(e.currentTarget.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                  className="sr-only"
                />
              </label>
              <label className="flex items-center justify-center min-h-11 px-3 rounded-md border border-[#5B4650] bg-[#24191E] text-xs text-[#F6EFEF] cursor-pointer hover:border-[#D8B47A] focus-within:ring-2 focus-within:ring-[#D8B47A]">
                ক্যামেরা দিয়ে ছবি তুলুন
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  disabled={uploadingImage}
                  onChange={(e) => {
                    void handleImageUpload(e.currentTarget.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>
            <p className="text-[11px] text-[#9F8A90]">JPG, PNG বা WebP · সর্বোচ্চ ৫ MB</p>
            {uploadingImage && <p className="text-[11px] text-[#D8B47A]">R2-তে আপলোড হচ্ছে…</p>}
            {imageUploadError && <p className="text-[11px] text-[#F28C9A]">{imageUploadError}</p>}
            <input
              type="text"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="/api/media/product-media/... অথবা https://..."
              className={`${fieldCls} h-10 text-xs font-mono`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">সংক্ষিপ্ত বিবরণ (কার্ডের জন্য)</label>
            <textarea
              rows={2}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              className={`${fieldCls} py-2`}
            />
          </div>

          {/* Variants */}
          <div className="space-y-2.5 pt-3 border-t border-[#34252B]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#D8B47A]">প্যাক / ভ্যারিয়েন্ট সমূহ</h3>
              <button
                type="button"
                onClick={handleAddVariant}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#D8B47A] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                ভ্যারিয়েন্ট যোগ
              </button>
            </div>
            {variants.map((v, idx) => (
              <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={v.label}
                  onChange={(e) => handleVariantChange(idx, 'label', e.target.value)}
                  placeholder="লেবেল"
                  className={`${fieldCls} col-span-5 h-9 text-xs`}
                />
                <input
                  type="number"
                  value={v.price}
                  onChange={(e) => handleVariantChange(idx, 'price', e.target.value)}
                  placeholder="মূল্য"
                  className={`${fieldCls} col-span-3 h-9 text-xs font-mono`}
                />
                <input
                  type="number"
                  value={v.stock}
                  onChange={(e) => handleVariantChange(idx, 'stock', e.target.value)}
                  placeholder="স্টক"
                  className={`${fieldCls} col-span-3 h-9 text-xs font-mono`}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveVariant(idx)}
                  disabled={variants.length <= 1}
                  className="col-span-1 p-2 text-[#9F8A90] hover:text-[#F28C9A] disabled:opacity-30 cursor-pointer"
                  aria-label="মুছুন"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Landing Page Content */}
          <div className="space-y-4 pt-3 border-t border-[#34252B]">
            <h3 className="text-xs font-semibold text-[#D8B47A]">ল্যান্ডিং পেজ কনটেন্ট</h3>
            <input
              type="text"
              value={heroHeadline}
              onChange={(e) => setHeroHeadline(e.target.value)}
              placeholder="হিরো হেডলাইন"
              className={`${fieldCls} h-10`}
            />
            <textarea
              rows={2}
              value={heroSubheadline}
              onChange={(e) => setHeroSubheadline(e.target.value)}
              placeholder="হিরো সাব-হেডলাইন"
              className={`${fieldCls} py-2`}
            />
            <input
              type="text"
              value={storyTitle}
              onChange={(e) => setStoryTitle(e.target.value)}
              placeholder="স্টোরি শিরোনাম"
              className={`${fieldCls} h-10`}
            />
            <textarea
              rows={3}
              value={storyBody}
              onChange={(e) => setStoryBody(e.target.value)}
              placeholder="স্টোরি বিস্তারিত বিবরণ"
              className={`${fieldCls} py-2`}
            />
            <div>
              <label className="block text-xs font-medium mb-1 text-[#D4C3C7]">
                সুবিধাসমূহ (প্রতি লাইনে: শিরোনাম | বিবরণ)
              </label>
              <textarea
                rows={3}
                value={benefitsText}
                onChange={(e) => setBenefitsText(e.target.value)}
                className={`${fieldCls} py-2 text-xs`}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1 text-[#D4C3C7]">
                  উপাদান (প্রতি লাইনে ১টি)
                </label>
                <textarea
                  rows={3}
                  value={ingredientsText}
                  onChange={(e) => setIngredientsText(e.target.value)}
                  className={`${fieldCls} py-2 text-xs`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-[#D4C3C7]">
                  ব্যবহারবিধি (প্রতি লাইনে ১টি)
                </label>
                <textarea
                  rows={3}
                  value={usageText}
                  onChange={(e) => setUsageText(e.target.value)}
                  className={`${fieldCls} py-2 text-xs`}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[#D4C3C7]">
                প্রশ্নোত্তর FAQ (প্রতি লাইনে: প্রশ্ন | উত্তর)
              </label>
              <textarea
                rows={3}
                value={faqsText}
                onChange={(e) => setFaqsText(e.target.value)}
                className={`${fieldCls} py-2 text-xs`}
              />
            </div>
          </div>

          {/* SEO */}
          <div className="space-y-3 pt-3 border-t border-[#34252B]">
            <h3 className="text-xs font-semibold text-[#D8B47A]">SEO মেটা তথ্য</h3>
            <input
              type="text"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder="SEO Title"
              className={`${fieldCls} h-10 text-xs`}
            />
            <textarea
              rows={2}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              placeholder="SEO Meta Description"
              className={`${fieldCls} py-2 text-xs`}
            />
          </div>

          {error && (
            <p className="text-xs text-[#F28C9A] bg-[#2B141A] border border-[#5B2532] rounded-md px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-[#150E11] border-t border-[#34252B] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 text-xs font-medium border border-[#3E2B32] rounded-md text-[#D4C3C7] hover:border-[#D8B47A] cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="submit"
            className="h-10 px-6 text-xs font-semibold bg-[#8F2644] hover:bg-[#6F1C34] text-white rounded-md cursor-pointer"
          >
            সংরক্ষণ করুন
          </button>
        </div>
      </form>
    </div>
  );
};
