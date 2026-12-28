import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  Check,
  ChevronDown,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { IMAGE_LIBRARY } from '../data/defaults';
import { Order, OrderItem, Product } from '../types';
import { formatBDT } from '../utils/security';
import { DiscreetBox3D } from '../components/DiscreetBox3D';
import { BundleProgressBar } from '../components/BundleProgressBar';
import { GoldSparkButton } from '../components/GoldSparkButton';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { OrderForm } from '../components/OrderForm';
import { ZeroAdvanceBanner } from '../components/ZeroAdvanceBanner';

interface ProductLandingPageProps {
  product: Product;
  onNavigate: (hash: string) => void;
}

export const ProductLandingPage: React.FC<ProductLandingPageProps> = ({
  product,
  onNavigate,
}) => {
  const {
    products,
    siteSettings,
    paymentSettings,
    addToCart,
    computeBundleDiscount,
    reviews,
    showToast,
  } = useStore();
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0]?.id || 'default',
  );
  const [quantity, setQuantity] = useState(1);
  const [selectedComboIds, setSelectedComboIds] = useState<string[]>([]);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const gallery = useMemo(() => {
    const imgs = product.gallery && product.gallery.length > 0 ? product.gallery : [product.image];
    return Array.from(new Set(imgs.filter(Boolean)));
  }, [product]);

  const productReviews = useMemo(() => {
    const adminMatched = reviews
      .filter((r) => r.status === 'approved' && r.productName === product.name)
      .map((r) => ({
        id: r.id,
        name: r.coupleName,
        city: r.city,
        rating: r.rating,
        comment: r.comment,
        date: new Date(r.createdAt).toLocaleDateString('bn-BD', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
      }));
    return [...adminMatched, ...product.reviews];
  }, [reviews, product.name, product.reviews]);

  const avgRating = useMemo(() => {
    if (productReviews.length === 0) return '0';
    const sum = productReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / productReviews.length).toFixed(1);
  }, [productReviews]);

  const activeVariant = useMemo(() => {
    return (
      product.variants.find((v) => v.id === selectedVariantId) ||
      product.variants[0] || {
        id: 'default',
        label: 'স্ট্যান্ডার্ড প্যাক',
        price: product.price,
        comparePrice: product.comparePrice,
        stock: product.stock,
      }
    );
  }, [product, selectedVariantId]);

  const discountPct =
    activeVariant.comparePrice && activeVariant.comparePrice > activeVariant.price
      ? Math.round(
          ((activeVariant.comparePrice - activeVariant.price) / activeVariant.comparePrice) * 100,
        )
      : 0;

  const companionProducts = useMemo(() => {
    return products
      .filter((p) => p.active && p.stock > 0 && p.id !== product.id && !p.isCombo)
      .slice(0, 3);
  }, [products, product.id]);

  const toggleComboCompanion = (id: string) => {
    setSelectedComboIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const comboOrderItems: OrderItem[] = useMemo(() => {
    const baseItem: OrderItem = {
      productId: product.id,
      productName: product.name,
      discreetLabel: product.discreetLabel,
      variantLabel: activeVariant.label,
      price: activeVariant.price,
      quantity,
      image: product.image,
    };
    const extras: OrderItem[] = selectedComboIds
      .map((id) => companionProducts.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p))
      .map((p) => {
        const v = p.variants[0];
        return {
          productId: p.id,
          productName: p.name,
          discreetLabel: p.discreetLabel,
          variantLabel: v?.label || 'স্ট্যান্ডার্ড',
          price: v?.price ?? p.price,
          quantity: 1,
          image: p.image,
        };
      });
    return [baseItem, ...extras];
  }, [product, activeVariant, quantity, selectedComboIds, companionProducts]);

  const orderItems = comboOrderItems;
  const comboRawSubtotal = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const bundleResult = computeBundleDiscount(orderItems);
  const comboNetTotal = Math.max(0, comboRawSubtotal - bundleResult.discountAmount);

  const scrollToOrder = () => {
    const el = document.getElementById('express-order');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAddToBag = () => {
    addToCart(
      {
        productId: product.id,
        variantId: activeVariant.id,
        variantLabel: activeVariant.label,
        productName: product.name,
        discreetLabel: product.discreetLabel,
        price: activeVariant.price,
        image: product.image,
        quantity,
        maxStock: activeVariant.stock || product.stock,
      },
      true,
    );
  };

  const handleAddComboToBag = () => {
    selectedComboIds.forEach((id) => {
      const p = companionProducts.find((item) => item.id === id);
      if (!p) return;
      const v = p.variants[0];
      addToCart(
        {
          productId: p.id,
          variantId: v?.id || 'default',
          variantLabel: v?.label || 'স্ট্যান্ডার্ড',
          productName: p.name,
          discreetLabel: p.discreetLabel,
          price: v?.price ?? p.price,
          image: p.image,
          quantity: 1,
          maxStock: v?.stock ?? p.stock,
        },
        false,
      );
    });
    addToCart(
      {
        productId: product.id,
        variantId: activeVariant.id,
        variantLabel: activeVariant.label,
        productName: product.name,
        discreetLabel: product.discreetLabel,
        price: activeVariant.price,
        image: product.image,
        quantity,
        maxStock: activeVariant.stock || product.stock,
      },
      true,
    );
    showToast(
      `কম্বো প্যাকেজ ব্যাগে যোগ হয়েছে (${orderItems.reduce((s, i) => s + i.quantity, 0)}টি পণ্য)`,
    );
  };

  const handleOrderComplete = (_order: Order) => {
    setQuantity(1);
    setSelectedComboIds([]);
  };

  return (
    <main className="min-h-screen bg-[#0F0A0C] pb-20 md:pb-0">
      {/* Breadcrumb Bar */}
      <div className="bg-[#150E11] border-b border-[#34252B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-11 flex items-center justify-between gap-4 text-xs text-[#9F8A90]">
          <button
            type="button"
            onClick={() => onNavigate('#/')}
            className="inline-flex items-center gap-1.5 text-[#D4C3C7] hover:text-[#D8B47A] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>সব কালেকশনে ফিরুন</span>
          </button>
          <span className="truncate hidden sm:inline">
            {siteSettings.brandName} · {product.category}
          </span>
        </div>
      </div>

      {/* Section 1: Landing-Page Style Hero Split */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Sticky Editorial Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
            <div className="aspect-[4/3] bg-[#22181C] rounded-2xl overflow-hidden border border-[#34252B]">
              <ImageWithFallback
                src={gallery[selectedImage] || product.image}
                alt={product.name}
                className="w-full h-full object-cover"
                loading="eager"
                decoding="sync"
                fetchPriority="high"
              />
            </div>
            {gallery.length > 1 && (
              <div className="grid grid-cols-4 gap-2.5">
                {gallery.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`aspect-[4/3] rounded-lg overflow-hidden border transition-all cursor-pointer ${
                      selectedImage === idx
                        ? 'border-[#D8B47A] ring-1 ring-[#D8B47A]'
                        : 'border-[#34252B] opacity-70 hover:opacity-100'
                    }`}
                    aria-label={`ছবি ${idx + 1}`}
                  >
                    <ImageWithFallback
                      src={img}
                      alt={`${product.name} ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase & Persuasion Module */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9F8A90]">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#D8B47A] font-medium">{product.englishSubtitle}</span>
                {product.stock > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#5CC899] font-medium">স্টকে আছে</span>
                  </>
                )}
              </div>

              <h1 className="mt-2.5 font-serif-bn text-[clamp(1.75rem,3.3vw,2.6rem)] font-semibold leading-[1.22] text-[#F6EFEF]">
                {product.heroHeadline}
              </h1>

              <p className="mt-3 text-sm sm:text-base text-[#D4C3C7] leading-relaxed">
                {product.heroSubheadline}
              </p>

              {productReviews.length > 0 && (
                <div className="mt-4 flex items-center gap-2 text-xs text-[#D4C3C7]">
                  <div className="flex items-center gap-0.5 text-[#D8B47A]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <span className="font-semibold text-[#F6EFEF]">{avgRating}</span>
                  <span>({productReviews.length} যাচাইকৃত দম্পতির মতামত)</span>
                </div>
              )}
            </div>

            {/* Included Combo Items Box (if this product is an Admin-created Combo Pack) */}
            {product.isCombo && product.comboItems && product.comboItems.length > 0 && (
              <div className="bg-[#181114] border border-[#2C5242] rounded-xl p-4 space-y-2">
                <p className="text-xs font-semibold text-[#5CC899]">
                  এই কম্বো প্যাকেজে যা যা থাকছে ({product.comboItems.length}টি পণ্য)
                </p>
                <ul className="space-y-1.5 text-xs text-[#D4C3C7]">
                  {product.comboItems.map((ci) => (
                    <li key={`${ci.productId}-${ci.productName}`} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#5CC899] shrink-0" />
                      <span>
                        {ci.productName}{' '}
                        <span className="font-mono text-[#D8B47A]">× {ci.quantity}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Dynamic Bundle Discount Progress Bar */}
            <BundleProgressBar
              totalUnits={bundleResult.totalUnits}
              subtotal={comboRawSubtotal}
              tier2Pct={paymentSettings.bundle2DiscountPct ?? 10}
              tier3Pct={paymentSettings.bundle3DiscountPct ?? 15}
              onQuickSetQty={(target) => {
                const extraCount = selectedComboIds.length;
                setQuantity(Math.max(1, target - extraCount));
              }}
            />

            {/* Price & Savings */}
            <div className="p-4 sm:p-5 bg-[#181114] border border-[#34252B] rounded-xl flex items-center justify-between gap-4 flex-wrap">
              <div>
                <p className="text-xs text-[#9F8A90]">{product.name}</p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-mono tabular-nums text-3xl font-semibold text-[#D8B47A]">
                    {formatBDT(activeVariant.price)}
                  </span>
                  {activeVariant.comparePrice &&
                    activeVariant.comparePrice > activeVariant.price && (
                      <span className="font-mono tabular-nums text-sm text-[#7E6A70] line-through">
                        {formatBDT(activeVariant.comparePrice)}
                      </span>
                    )}
                </div>
              </div>
              {discountPct > 0 && (
                <span className="text-xs font-semibold text-[#5CC899]">
                  সাশ্রয় {discountPct}% (
                  {formatBDT((activeVariant.comparePrice || 0) - activeVariant.price)})
                </span>
              )}
            </div>

            {/* Variant Selector */}
            {product.variants.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#F6EFEF] mb-2">প্যাক নির্বাচন করুন</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        activeVariant.id === variant.id
                          ? 'border-[#D8B47A] bg-[#26171E]'
                          : 'border-[#34252B] bg-[#181114] hover:border-[#D8B47A]/50'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#F6EFEF]">{variant.label}</p>
                      <p className="font-mono tabular-nums text-xs text-[#D8B47A] mt-0.5">
                        {formatBDT(variant.price)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Dual Action */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="inline-flex items-center justify-between border border-[#34252B] bg-[#181114] rounded-md h-12 px-2 sm:w-32 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 text-[#D4C3C7] hover:text-white cursor-pointer"
                  aria-label="পরিমাণ কমান"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#F6EFEF]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(20, activeVariant.stock || 20, q + 1))
                  }
                  className="p-2 text-[#D4C3C7] hover:text-white cursor-pointer"
                  aria-label="পরিমাণ বাড়ান"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <GoldSparkButton
                onClick={scrollToOrder}
                className="flex-1 h-12 px-6 bg-[#8F2644] hover:bg-[#6F1C34] border border-[#D8B47A]/40 text-white text-sm sm:text-base font-semibold rounded-md transition-all cursor-pointer shadow-lg shadow-[#8F2644]/25"
              >
                <span>ক্যাশ অন ডেলিভারিতে অর্ডার করুন</span>
                <ArrowDown className="w-4 h-4" />
              </GoldSparkButton>

              <button
                type="button"
                onClick={handleAddToBag}
                className="h-12 px-4 border border-[#3E2B32] bg-[#181114] hover:border-[#D8B47A] text-[#F6EFEF] text-sm font-medium rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-2 shrink-0"
                title="ব্যাগে যোগ করুন"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="sm:hidden">ব্যাগে যোগ করুন</span>
              </button>
            </div>

            {/* Zero-Advance Reassurance */}
            <ZeroAdvanceBanner
              variant="compact"
              title="১ টাকাও অগ্রিম দেওয়া লাগবে না — পণ্য হাতে পেয়ে তারপর টাকা দিবেন"
              subtitle="প্রোডাক্ট হাতে পেয়ে প্যাকেট ও সিল দেখে তারপর ডেলিভারি ম্যানের কাছে মূল্য পরিশোধ করবেন। কোনো অগ্রিম চার্জের ঝুঁকি নেই।"
            />

            <div className="grid grid-cols-2 gap-3 text-xs text-[#D4C3C7]">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#D8B47A] shrink-0" />
                <span>আনব্র্যান্ডেড গোপনীয় প্যাক</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#D8B47A] shrink-0" />
                <span>
                  {paymentSettings.freeDeliveryThreshold > 0
                    ? `${formatBDT(paymentSettings.freeDeliveryThreshold)}+ অর্ডারে ফ্রি ডেলিভারি`
                    : 'সারাদেশে এক কুরিয়ার চার্জ'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 1.5: Build Your Own Couple Combo (Frequently Bought Together) */}
      {companionProducts.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
          <div className="bg-[#181114] border border-[#34252B] rounded-2xl p-5 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
              <div>
                <p className="text-xs font-medium text-[#D8B47A] mb-1">কাস্টম কম্বো অফার</p>
                <h2 className="font-serif-bn text-xl sm:text-2xl font-semibold text-[#F6EFEF]">
                  একসাথে কম্বো করে নিন, অতিরিক্ত ছাড় পান
                </h2>
                <p className="text-xs sm:text-sm text-[#D4C3C7] mt-1">
                  নিচের যেকোনো পণ্য সিলেক্ট করলে একই গোপনীয় বক্সে আসবে এবং স্বয়ংক্রিয়ভাবে{' '}
                  {paymentSettings.bundle2DiscountPct ?? 10}%–{paymentSettings.bundle3DiscountPct ?? 15}%
                  বান্ডেল ছাড় যুক্ত হবে।
                </p>
              </div>
              {bundleResult.discountAmount > 0 && (
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs text-[#5CC899] font-semibold">
                    {bundleResult.tierLabel} চালু হয়েছে
                  </p>
                  <p className="font-mono tabular-nums text-sm font-bold text-[#5CC899]">
                    মোট সাশ্রয় {formatBDT(bundleResult.discountAmount)}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {companionProducts.map((comp) => {
                const checked = selectedComboIds.includes(comp.id);
                const compPrice = comp.variants[0]?.price ?? comp.price;
                return (
                  <label
                    key={comp.id}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#26171E] border-[#D8B47A]'
                        : 'bg-[#120C0E] border-[#34252B] hover:border-[#D8B47A]/45'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleComboCompanion(comp.id)}
                      className="accent-[#D8B47A] w-4 h-4 shrink-0"
                    />
                    <ImageWithFallback
                      src={comp.image}
                      alt={comp.name}
                      className="w-14 h-14 rounded-md object-cover bg-[#22181C] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-semibold text-[#F6EFEF] line-clamp-1">
                        {comp.name}
                      </p>
                      <p className="text-[11px] text-[#9F8A90] mt-0.5">{comp.category}</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-[#D8B47A] mt-1">
                        +{formatBDT(compPrice)}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-[#34252B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#9F8A90]">
                  মোট নির্বাচিত: {bundleResult.totalUnits}টি পণ্য
                </p>
                <div className="flex items-baseline gap-2.5 mt-0.5">
                  <span className="font-mono tabular-nums text-xl font-bold text-[#D8B47A]">
                    {formatBDT(comboNetTotal)}
                  </span>
                  {bundleResult.discountAmount > 0 && (
                    <span className="font-mono tabular-nums text-xs text-[#9F8A90] line-through">
                      {formatBDT(comboRawSubtotal)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleAddComboToBag}
                  className="h-10 px-4 border border-[#D8B47A] text-[#D8B47A] hover:bg-[#D8B47A]/15 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  কম্বো ব্যাগে যোগ করুন
                </button>
                <GoldSparkButton
                  onClick={scrollToOrder}
                  className="h-10 px-5 bg-[#8F2644] hover:bg-[#6F1C34] border border-[#D8B47A]/40 text-white text-xs font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap"
                >
                  এই কম্বো অর্ডার করুন (অগ্রিম ৳০)
                </GoldSparkButton>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 2: Editorial Story & Numbered Benefits */}
      <section className="bg-[#150E11] border-y border-[#34252B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-[#D8B47A] mb-1.5">কেন এটি বিশেষ</p>
            <h2 className="font-serif-bn text-2xl sm:text-3xl font-semibold text-[#F6EFEF] leading-snug">
              {product.storyTitle}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#D4C3C7] leading-relaxed">
              {product.storyBody}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
            {product.benefits.map((benefit, idx) => (
              <div
                key={benefit.title}
                className="flex items-start gap-4 pt-5 border-t border-[#34252B]"
              >
                <span className="font-mono tabular-nums text-sm font-semibold text-[#D8B47A] shrink-0 pt-0.5">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#F6EFEF]">{benefit.title}</h3>
                  <p className="mt-1.5 text-sm text-[#D4C3C7] leading-relaxed">
                    {benefit.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl overflow-hidden border border-[#34252B] bg-[#181114] aspect-[4/3]">
              <ImageWithFallback
                src={IMAGE_LIBRARY.coupleMoments}
                alt="দম্পতিদের প্রশান্তিময় ও নিরাপদ মুহূর্ত"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="rounded-2xl overflow-hidden border border-[#34252B] bg-[#181114] aspect-[4/3]">
              <ImageWithFallback
                src={IMAGE_LIBRARY.womanWellness}
                alt="প্রাকৃতিক ও কোমল স্কিন-ফ্রেন্ডলি ব্যবহারবিধি"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Ingredients & Usage Ritual */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-[#181114] border border-[#34252B] rounded-2xl p-6 sm:p-8">
            <p className="text-xs font-medium text-[#D8B47A] mb-1.5">উপাদান ও যা থাকবে</p>
            <h2 className="font-serif-bn text-xl sm:text-2xl font-semibold text-[#F6EFEF] mb-5">
              সুরক্ষিত ও মানসম্মত উপাদান
            </h2>
            <ul className="space-y-3 text-sm text-[#D4C3C7]">
              {product.ingredients.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#5CC899] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#221117] border border-[#492532] text-[#F2EEEC] rounded-2xl p-6 sm:p-8">
            <p className="text-xs font-medium text-[#D8B47A] mb-1.5">ব্যবহারবিধি</p>
            <h2 className="font-serif-bn text-xl sm:text-2xl font-semibold text-white mb-5">
              সেরা অভিজ্ঞতার সহজ ধাপ
            </h2>
            <ol className="space-y-4 text-sm text-[#E5D5DA]">
              {product.usageSteps.map((step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#D8B47A] pt-0.5">
                    0{idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Section 4: Interactive 3D Discreet Parcel Preview */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20">
        <DiscreetBox3D discreetLabel={product.discreetLabel} />
      </section>

      {/* Section 5: Reviews & Product FAQ */}
      {(productReviews.length > 0 || product.faqs.length > 0) && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {productReviews.length > 0 && (
              <div className="lg:col-span-5 space-y-4">
                <h2 className="font-serif-bn text-2xl font-semibold text-[#F6EFEF]">
                  দম্পতিদের মতামত
                </h2>
                {productReviews.map((rev) => (
                  <blockquote
                    key={rev.id}
                    className="bg-[#181114] border border-[#34252B] rounded-xl p-5"
                  >
                    <div className="flex items-center gap-0.5 text-[#D8B47A] mb-2">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="text-sm text-[#F6EFEF] leading-relaxed">“{rev.comment}”</p>
                    <footer className="mt-3 text-xs text-[#9F8A90]">
                      <span className="font-semibold text-[#D4C3C7]">{rev.name}</span> · {rev.city} ·{' '}
                      {rev.date}
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}

            {product.faqs.length > 0 && (
              <div className={productReviews.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}>
                <h2 className="font-serif-bn text-2xl font-semibold text-[#F6EFEF] mb-4">
                  পণ্য সম্পর্কিত প্রশ্নোত্তর
                </h2>
                <div className="divide-y divide-[#34252B] border-y border-[#34252B]">
                  {product.faqs.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={faq.question}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                        >
                          <span className="text-sm sm:text-base font-semibold text-[#F6EFEF]">
                            {faq.question}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#9F8A90] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180 text-[#D8B47A]' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <p className="pb-4 pr-6 text-sm text-[#D4C3C7] leading-relaxed">
                            {faq.answer}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Section 6: Embedded Express Order Form */}
      <section
        id="express-order"
        className="bg-[#150E11] border-t border-[#34252B] py-16 sm:py-20 scroll-mt-16"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="max-w-3xl mx-auto mb-8">
            <ZeroAdvanceBanner
              variant="inline"
              title="১ টাকাও অগ্রিম দেওয়া লাগবে না — পণ্য হাতে পেয়ে তারপর টাকা দিবেন"
              subtitle="নিচের ফর্মটি পূরণ করে নিশ্চিন্তে অর্ডার করুন। ডেলিভারির সময় পণ্য দেখে মূল্য পরিশোধ করবেন—অথবা চাইলে কুপন কোড ব্যবহার করে বিশেষ ছাড় নিন।"
            />
          </div>

          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="font-serif-bn text-2xl sm:text-4xl font-semibold text-[#F6EFEF]">
              মাত্র ৩০ সেকেন্ডে অর্ডার কনফার্ম করুন
            </h2>
            <p className="text-sm text-[#D4C3C7] mt-2">
              আগে একটাকাও অগ্রিম নয়—পণ্য হাতে পেয়ে দেখে তারপর ডেলিভারি ম্যানকে টাকা দিবেন।
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Selected Item(s) Summary */}
            <div className="lg:col-span-5 bg-[#181114] border border-[#34252B] rounded-xl p-5 space-y-4">
              <div className="space-y-3">
                {orderItems.map((oi) => (
                  <div key={`${oi.productId}-${oi.variantLabel}`} className="flex gap-3.5">
                    <ImageWithFallback
                      src={oi.image}
                      alt={oi.productName}
                      className="w-16 h-16 rounded-md object-cover shrink-0 bg-[#22181C]"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#F6EFEF] leading-snug">
                        {oi.productName}
                      </h3>
                      <p className="text-xs text-[#9F8A90] mt-0.5">{oi.variantLabel}</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-[#D8B47A] mt-1">
                        {formatBDT(oi.price)} × {oi.quantity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {bundleResult.discountAmount > 0 && (
                <div className="pt-3 border-t border-[#34252B] flex items-center justify-between text-xs text-[#5CC899] font-semibold">
                  <span>{bundleResult.tierLabel}</span>
                  <span className="font-mono tabular-nums">
                    -{formatBDT(bundleResult.discountAmount)}
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-[#34252B] flex items-center justify-between text-xs text-[#D4C3C7]">
                <span>পার্সেল লেবেল (গোপনীয়)</span>
                <span className="font-mono text-[#F6EFEF]">{product.discreetLabel}</span>
              </div>

              <div className="pt-3 border-t border-[#34252B] space-y-2 text-xs text-[#D4C3C7]">
                <p className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#5CC899] shrink-0" />
                  কোনো অগ্রিম চার্জ ছাড়াই অর্ডার গ্রহণ করা হয়
                </p>
                <p className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#5CC899] shrink-0" />
                  পণ্য হাতে পেয়ে সিল দেখে পেমেন্ট করার সুযোগ
                </p>
                <p className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#5CC899] shrink-0" />
                  চাইলে বিকাশ বা নগদ TrxID দিয়েও পেমেন্ট করতে পারবেন
                </p>
              </div>
            </div>

            {/* Express Order Form */}
            <div className="lg:col-span-7 bg-[#181114] border border-[#34252B] rounded-xl p-5 sm:p-7">
              <OrderForm items={orderItems} onSuccess={handleOrderComplete} />
            </div>
          </div>
        </div>
      </section>

      {/* Compact Mobile Sticky Bottom Order Bar (<= 60px) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#150E11]/95 backdrop-blur-md border-t border-[#34252B] px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <p className="font-mono tabular-nums text-base font-semibold text-[#D8B47A] leading-tight">
            {formatBDT(comboNetTotal)}
          </p>
          <p className="text-[11px] text-[#5CC899] leading-tight">
            {bundleResult.discountPct > 0
              ? `বান্ডেল -${bundleResult.discountPct}% · অগ্রিম ৳০`
              : 'অগ্রিম ৳০ · COD'}
          </p>
        </div>
        <button
          type="button"
          onClick={scrollToOrder}
          className="h-10 px-5 bg-[#8F2644] text-white text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap"
        >
          অর্ডার করুন
        </button>
      </div>
    </main>
  );
};
