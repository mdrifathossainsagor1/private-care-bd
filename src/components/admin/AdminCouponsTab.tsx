import React, { useState } from 'react';
import { Copy, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Coupon, CouponType } from '../../types';
import { formatBDT, isValidCouponCode, normalizeCouponCode, sanitizeText } from '../../utils/security';

export const AdminCouponsTab: React.FC = () => {
  const { coupons, saveCoupon, deleteCoupon, toggleCouponActive, showToast } = useStore();
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [code, setCode] = useState('');
  const [type, setType] = useState<CouponType>('percentage');
  const [value, setValue] = useState('10');
  const [minOrder, setMinOrder] = useState('1000');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setType('percentage');
    setValue('10');
    setMinOrder('0');
    setMaxDiscount('');
    setUsageLimit('');
    setExpiresAt('');
    setDescription('');
    setActive(true);
    setError('');
    setShowForm(true);
  };

  const openEdit = (coupon: Coupon) => {
    setEditing(coupon);
    setCode(coupon.code);
    setType(coupon.type);
    setValue(String(coupon.value));
    setMinOrder(String(coupon.minOrder));
    setMaxDiscount(coupon.maxDiscount ? String(coupon.maxDiscount) : '');
    setUsageLimit(coupon.usageLimit ? String(coupon.usageLimit) : '');
    setExpiresAt(coupon.expiresAt || '');
    setDescription(coupon.description || '');
    setActive(coupon.active);
    setError('');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanCode = normalizeCouponCode(code);
    if (!isValidCouponCode(cleanCode)) {
      setError('সঠিক কুপন কোড লিখুন (৩–২৪ অক্ষর, শুধু ইংরেজি অক্ষর/সংখ্যা)।');
      return;
    }

    const duplicate = coupons.find(
      (c) => c.code.toUpperCase() === cleanCode && c.id !== editing?.id,
    );
    if (duplicate) {
      setError(`"${cleanCode}" কোডটি ইতিমধ্যেই আছে। অন্য একটি কোড দিন।`);
      return;
    }

    const numVal = Math.max(1, Math.round(Number(value) || 0));
    if (type === 'percentage' && numVal > 90) {
      setError('শতাংশ ছাড় সর্বোচ্চ ৯০% হতে পারে।');
      return;
    }

    const saved: Coupon = {
      id: editing?.id || `cpn-${Date.now().toString(36)}`,
      code: cleanCode,
      type,
      value: numVal,
      minOrder: Math.max(0, Math.round(Number(minOrder) || 0)),
      maxDiscount: maxDiscount.trim() ? Math.max(1, Math.round(Number(maxDiscount) || 0)) : undefined,
      usageLimit: usageLimit.trim() ? Math.max(1, Math.round(Number(usageLimit) || 0)) : undefined,
      expiresAt: expiresAt.trim() || undefined,
      usedCount: editing?.usedCount ?? 0,
      active,
      description: sanitizeText(description, 160) || undefined,
      createdAt: editing?.createdAt || new Date().toISOString(),
    };

    saveCoupon(saved);
    setShowForm(false);
    setEditing(null);
  };

  const handleCopy = async (couponCode: string) => {
    try {
      await navigator.clipboard.writeText(couponCode);
      showToast(`কুপন "${couponCode}" কপি হয়েছে`);
    } catch {
      showToast('কপি করা যায়নি', 'error');
    }
  };

  const inputClass =
    'w-full h-10 px-3 bg-[#120C0E] border border-[#34252B] rounded-md text-[#F6EFEF] placeholder:text-[#7E6A70] focus:outline-none focus:border-[#D8B47A]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#F6EFEF]">
            কুপন ও ডিসকাউন্ট কোড ({coupons.length})
          </h1>
          <p className="text-xs text-[#9F8A90] mt-0.5">
            গ্রাহকরা চেকআউট ড্রয়ার এবং প্রোডাক্ট ল্যান্ডিং পেজের অর্ডার ফর্মে কোড প্রয়োগ করতে পারবেন।
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 h-10 px-4 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-xs font-semibold rounded-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন কুপন তৈরি</span>
        </button>
      </div>

      {coupons.length === 0 ? (
        <div className="bg-[#181114] border border-[#34252B] rounded-xl py-12 text-center">
          <Tag className="w-8 h-8 text-[#6F5860] mx-auto mb-2" />
          <p className="text-sm text-[#9F8A90]">কোনো কুপন কোড তৈরি করা হয়নি।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {coupons.map((coupon) => {
            const isExpired =
              coupon.expiresAt &&
              !Number.isNaN(new Date(`${coupon.expiresAt}T23:59:59`).getTime()) &&
              Date.now() > new Date(`${coupon.expiresAt}T23:59:59`).getTime();

            return (
              <div
                key={coupon.id}
                className="bg-[#181114] border border-[#34252B] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-[#D8B47A] tracking-wide">
                        {coupon.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(coupon.code)}
                        className="p-1 text-[#9F8A90] hover:text-white cursor-pointer"
                        title="কোড কপি করুন"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-[#D4C3C7] mt-1">
                      {coupon.type === 'percentage'
                        ? `${coupon.value}% ছাড়${
                            coupon.maxDiscount ? ` (সর্বোচ্চ ${formatBDT(coupon.maxDiscount)})` : ''
                          }`
                        : `সরাসরি ${formatBDT(coupon.value)} ছাড়`}
                    </p>
                    {coupon.description && (
                      <p className="text-[11px] text-[#9F8A90] mt-1">{coupon.description}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleCouponActive(coupon.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded border shrink-0 cursor-pointer ${
                      coupon.active && !isExpired
                        ? 'bg-[#12201A] border-[#284E3F] text-[#5CC899]'
                        : 'bg-[#22181C] border-[#34252B] text-[#9F8A90]'
                    }`}
                  >
                    {isExpired ? 'মেয়াদোত্তীর্ণ' : coupon.active ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                  </button>
                </div>

                <div className="pt-3 border-t border-[#34252B] flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#9F8A90]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
                    <span>ন্যূনতম: {formatBDT(coupon.minOrder)}</span>
                    <span>
                      ব্যবহৃত: {coupon.usedCount}
                      {coupon.usageLimit ? `/${coupon.usageLimit}` : ''}
                    </span>
                    {coupon.expiresAt && <span>মেয়াদ: {coupon.expiresAt}</span>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(coupon)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#3E2B32] rounded text-[#F6EFEF] hover:border-[#D8B47A] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      এডিট
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCoupon(coupon.id)}
                      className="p-1.5 text-[#9F8A90] hover:text-[#F28C9A] cursor-pointer"
                      aria-label="কুপন মুছুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Coupon Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg bg-[#181114] rounded-xl border border-[#34252B] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#34252B] bg-[#150E11] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F6EFEF]">
                {editing ? 'কুপন সম্পাদনা' : 'নতুন কুপন কোড তৈরি'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-[#9F8A90] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-[#F6EFEF]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold mb-1">কুপন কোড *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(normalizeCouponCode(e.target.value))}
                    placeholder="যেমন: EID15"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">ছাড়ের ধরন</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as CouponType)}
                    className={inputClass}
                  >
                    <option value="percentage" className="bg-[#181114]">
                      শতাংশ (%)
                    </option>
                    <option value="fixed" className="bg-[#181114]">
                      নির্দিষ্ট টাকা (৳)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    ছাড়ের পরিমাণ ({type === 'percentage' ? '%' : '৳'}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={type === 'percentage' ? 90 : undefined}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">ন্যূনতম অর্ডার (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={minOrder}
                    onChange={(e) => setMinOrder(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">সর্বোচ্চ ছাড় (৳, ঐচ্ছিক)</label>
                  <input
                    type="number"
                    min={0}
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(e.target.value)}
                    placeholder="যেমন: 500"
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">সর্বোচ্চ ব্যবহার সীমা</label>
                  <input
                    type="number"
                    min={1}
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    placeholder="সীমাহীন"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
                <div>
                  <label className="block font-semibold mb-1">মেয়াদ শেষের তারিখ (ঐচ্ছিক)</label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <label className="inline-flex items-center gap-2 font-medium pt-4 cursor-pointer text-[#D4C3C7]">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="w-4 h-4 accent-[#8F2644]"
                  />
                  কুপনটি সক্রিয় রাখুন
                </label>
              </div>

              <div>
                <label className="block font-semibold mb-1">সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="যেমন: ঈদ স্পেশাল ১৫% ছাড়"
                  className={inputClass}
                />
              </div>

              {error && (
                <p className="text-[#F28C9A] bg-[#2B141A] border border-[#5B2532] rounded-md px-3 py-2">
                  {error}
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[#150E11] border-t border-[#34252B] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="h-9 px-4 text-xs font-medium border border-[#3E2B32] text-[#D4C3C7] rounded-md hover:border-[#D8B47A] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="h-9 px-5 text-xs font-semibold bg-[#8F2644] hover:bg-[#6F1C34] text-white rounded-md cursor-pointer"
              >
                সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
