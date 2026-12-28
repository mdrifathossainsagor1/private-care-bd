import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Eye,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { IMAGE_LIBRARY } from '../data/defaults';
import { Product } from '../types';
import { formatBDT } from '../utils/security';
import { CoupleQuizSection } from '../components/CoupleQuizSection';
import { DiscreetBox3D } from '../components/DiscreetBox3D';
import { DiscreetFaqSection } from '../components/DiscreetFaqSection';
import { GoldSparkButton } from '../components/GoldSparkButton';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { VerifiedReviewsSection } from '../components/VerifiedReviewsSection';
import { ZeroAdvanceBanner } from '../components/ZeroAdvanceBanner';

interface HomePageProps {
  onNavigate: (hash: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { products, siteSettings, paymentSettings, addToCart } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('সব');

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const hasCombos = useMemo(
    () => activeProducts.some((p) => p.isCombo || (p.comboItems && p.comboItems.length > 0)),
    [activeProducts],
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(activeProducts.map((p) => p.category)));
    return hasCombos ? ['সব', 'কম্বো প্যাক', ...unique] : ['সব', ...unique];
  }, [activeProducts, hasCombos]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'সব') return activeProducts;
    if (selectedCategory === 'কম্বো প্যাক') {
      return activeProducts.filter((p) => p.isCombo || (p.comboItems && p.comboItems.length > 0));
    }
    return activeProducts.filter((p) => p.category === selectedCategory);
  }, [activeProducts, selectedCategory]);

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    const firstVariant = product.variants[0];
    addToCart(
      {
        productId: product.id,
        variantId: firstVariant?.id || 'default',
        variantLabel: firstVariant?.label || 'স্ট্যান্ডার্ড',
        productName: product.name,
        discreetLabel: product.discreetLabel,
        price: firstVariant?.price ?? product.price,
        image: product.image,
        quantity: 1,
        maxStock: firstVariant?.stock ?? product.stock,
      },
      true,
    );
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen bg-[#0F0A0C]">
      {/* 1. Dark Luxury Obsidian Wine Editorial Hero */}
      <section className="relative bg-[#0B0709] text-white overflow-hidden border-b border-[#34252B]">
        <div className="absolute inset-0">
          <ImageWithFallback
            src={siteSettings.heroImage}
            alt={`${siteSettings.brandName} প্রিমিয়াম কাপল ওয়েলনেস কালেকশন`}
            className="w-full h-full object-cover object-top sm:object-center opacity-70"
            loading="eager"
            decoding="sync"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F0A0C] via-[#180E12]/80 to-[#0F0A0C]/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A0C] via-transparent to-transparent" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28 lg:py-32">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-medium text-[#D8B47A] tracking-wide mb-4">
              {siteSettings.heroEyebrow}
            </p>
            <h1 className="font-serif-bn text-[clamp(2.1rem,4.5vw,3.6rem)] font-semibold leading-[1.2] text-[#F6EFEF]">
              {siteSettings.heroHeadline}
            </h1>
            <p className="mt-5 text-sm sm:text-base text-[#D4C3C7] leading-relaxed max-w-xl">
              {siteSettings.heroSubheadline}
            </p>

            {/* Pulsing Zero-Advance Hero Guarantee Banner */}
            <div className="mt-6">
              <ZeroAdvanceBanner
                variant="hero"
                title="১ টাকাও অগ্রিম দেওয়া লাগবে না"
              />
            </div>

            {/* Dominant Primary CTA with Interactive Gold Spark + Quiet Secondary Link */}
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <GoldSparkButton
                onClick={() => scrollToSection('collection')}
                className="h-12 px-7 bg-[#8F2644] hover:bg-[#6F1C34] border border-[#D8B47A]/45 text-white text-sm sm:text-base font-semibold rounded-md transition-all cursor-pointer shadow-lg shadow-[#8F2644]/30"
              >
                <span>{siteSettings.heroPrimaryCta}</span>
                <ArrowRight className="w-4 h-4" />
              </GoldSparkButton>
              <GoldSparkButton
                onClick={() => scrollToSection('couple-quiz')}
                className="h-12 px-5 text-sm font-medium text-[#F6EFEF] border border-[#4B363E] hover:border-[#D8B47A] rounded-md transition-all cursor-pointer"
              >
                কোন পণ্যটি আপনার জন্য সেরা?
              </GoldSparkButton>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Full-Width 4-Column Trust Strip */}
      <section className="bg-[#150E11] border-b border-[#34252B]" aria-label="আমাদের নিশ্চয়তা">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#5CC899] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#F6EFEF]">আগে ১ টাকাও অগ্রিম নয়</h2>
              <p className="text-xs text-[#9F8A90] mt-0.5 leading-relaxed">
                হাতে পেয়ে দেখে তারপর পেমেন্ট
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#D8B47A] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#F6EFEF]">১০০% গোপনীয় প্যাকেজিং</h2>
              <p className="text-xs text-[#9F8A90] mt-0.5 leading-relaxed">
                বাইরে কোনো লোগো বা নাম নেই
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-[#D8B47A] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#F6EFEF]">সারাদেশে এক কুরিয়ার চার্জ</h2>
              <p className="text-xs text-[#9F8A90] mt-0.5 leading-relaxed">
                ৬৪ জেলায় দ্রুত ও সুরক্ষিত হোম ডেলিভারি
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-[#D8B47A] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#F6EFEF]">সিলড অরিজিনাল পণ্য</h2>
              <p className="text-xs text-[#9F8A90] mt-0.5 leading-relaxed">
                স্কিন-ফ্রেন্ডলি ও নিরাপদ উপাদান
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Featured Collection Grid */}
      <section id="collection" className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20 scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
          <div>
            <p className="text-xs font-medium text-[#D8B47A] mb-1.5">এক্সক্লুসিভ কালেকশন</p>
            <h2 className="font-serif-bn text-2xl sm:text-3xl font-semibold text-[#F6EFEF]">
              প্রতিটি রাতকে আরও স্মরণীয় ও প্রশান্তিময় করে তুলুন
            </h2>
            <p className="text-sm text-[#D4C3C7] mt-2 max-w-xl">
              হাজারো দম্পতির বিশ্বস্ত কালেকশন। পছন্দের পণ্যে ক্লিক করে বিস্তারিত জানুন এবং ১ টাকাও অগ্রিম ছাড়াই অর্ডার করুন।
            </p>
          </div>

          {/* Interactive Category Filter Controls */}
          <div className="flex items-center gap-1 p-1 bg-[#181114] border border-[#34252B] rounded-lg overflow-x-auto max-w-full">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#8F2644] text-white'
                    : 'text-[#D4C3C7] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="py-16 text-center border border-[#34252B] bg-[#181114] rounded-xl">
            <p className="text-sm text-[#9F8A90]">এই ক্যাটাগরিতে কোনো পণ্য পাওয়া যায়নি।</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredProducts.map((product) => {
              const discountPct =
                product.comparePrice && product.comparePrice > product.price
                  ? Math.round(
                      ((product.comparePrice - product.price) / product.comparePrice) * 100,
                    )
                  : 0;
              return (
                <article
                  key={product.id}
                  onClick={() => onNavigate(`#/product/${product.slug}`)}
                  className="group bg-[#181114] border border-[#34252B] hover:border-[#D8B47A]/50 rounded-xl overflow-hidden flex flex-col cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/50"
                >
                  <div className="aspect-[4/3] bg-[#22181C] overflow-hidden relative">
                    <ImageWithFallback
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#181114]/65 via-transparent to-transparent" />
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#9F8A90]">
                      <span>{product.category}</span>
                      {product.isCombo && product.comboItems && product.comboItems.length > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#5CC899] font-medium">
                            কম্বো ({product.comboItems.length}টি পণ্য)
                          </span>
                        </>
                      ) : product.shortTag ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#D8B47A] font-medium">{product.shortTag}</span>
                        </>
                      ) : null}
                    </div>

                    <h3 className="mt-2 text-base font-semibold text-[#F6EFEF] group-hover:text-[#D8B47A] transition-colors leading-snug">
                      {product.name}
                    </h3>

                    <p className="mt-1.5 text-xs text-[#D4C3C7] leading-relaxed line-clamp-2 flex-1">
                      {product.shortDescription}
                    </p>

                    <div className="mt-4 pt-4 border-t border-[#34252B] flex items-center justify-between gap-3">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono tabular-nums text-lg font-semibold text-[#D8B47A]">
                          {formatBDT(product.price)}
                        </span>
                        {product.comparePrice && product.comparePrice > product.price && (
                          <span className="font-mono tabular-nums text-xs text-[#7E6A70] line-through">
                            {formatBDT(product.comparePrice)}
                          </span>
                        )}
                        {discountPct > 0 && (
                          <span className="text-[11px] font-medium text-[#5CC899]">
                            -{discountPct}%
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleQuickAdd(e, product)}
                          className="p-2 rounded-md border border-[#3E2B32] text-[#F6EFEF] hover:border-[#D8B47A] hover:text-[#D8B47A] transition-colors cursor-pointer"
                          aria-label={`${product.name} ব্যাগে যোগ করুন`}
                          title="ব্যাগে যোগ করুন"
                        >
                          <ShoppingBag className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigate(`#/product/${product.slug}`);
                          }}
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#8F2644] text-white hover:bg-[#6F1C34] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>অর্ডার</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3.5 Interactive Couple Product Finder Quiz */}
      <CoupleQuizSection onNavigate={onNavigate} />

      {/* 4. Discreet Packaging & Zero-Advance Trust Story */}
      <section
        id="promise"
        className="cv-auto max-w-6xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24 scroll-mt-20 space-y-6"
      >
        <ZeroAdvanceBanner
          variant="inline"
          title="১ টাকাও অগ্রিম দেওয়া লাগবে না — পণ্য হাতে পেয়ে তারপর টাকা দিবেন"
          subtitle={paymentSettings.codPromiseBody}
        />

        <div className="bg-[#181114] border border-[#34252B] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch">
          <div className="aspect-[4/3] lg:aspect-auto bg-[#22181C] overflow-hidden">
            <ImageWithFallback
              src={siteSettings.discreetImage}
              alt="সম্পূর্ণ আনব্র্যান্ডেড ও গোপনীয় ডেলিভারি বক্স হাতে গ্রাহক"
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#5CC899] mb-2">
              আপনার সম্মান ও গোপনীয়তা আমাদের প্রথম অঙ্গীকার
            </p>
            <h2 className="font-serif-bn text-2xl sm:text-3xl font-semibold text-[#F6EFEF] leading-snug">
              গোপনীয়ভাবে বাসায় বুঝে নিন, নিশ্চিন্তে দেখে তারপর পেমেন্ট করুন
            </h2>
            <p className="mt-4 text-sm text-[#D4C3C7] leading-relaxed">
              প্রতিটি পার্সেল সম্পূর্ণ সাধারণ আনব্র্যান্ডেড বক্সে প্যাক করা হয় যাতে পরিবার বা
              কুরিয়ার কেউ ভেতরের তথ্য বুঝতে না পারে।
            </p>

            <div className="mt-7 space-y-4">
              <div className="flex items-start gap-3 pb-4 border-b border-[#34252B]">
                <span className="font-mono tabular-nums text-xs font-semibold text-[#D8B47A] pt-0.5">
                  01.
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#F6EFEF]">
                    একদমই সাধারণ আনব্র্যান্ডেড বক্স
                  </h3>
                  <p className="text-xs text-[#D4C3C7] mt-0.5 leading-relaxed">
                    বক্সের বাইরে Private Care BD বা পণ্যের প্রকৃত নাম লেখা থাকে না—শুধু নিরপেক্ষ
                    “Gift Item” বা “Personal Care” থাকে।
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 pb-4 border-b border-[#34252B]">
                <span className="font-mono tabular-nums text-xs font-semibold text-[#D8B47A] pt-0.5">
                  02.
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#F6EFEF]">
                    পণ্য হাতে পেয়ে দেখে তারপর পেমেন্ট
                  </h3>
                  <p className="text-xs text-[#D4C3C7] mt-0.5 leading-relaxed">
                    কোনো অগ্রিম টাকা পাঠানোর ঝুঁকি নেই। ডেলিভারি ম্যানের সামনেই পার্সেল বুঝে নিয়ে
                    মূল্য পরিশোধ করুন।
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="font-mono tabular-nums text-xs font-semibold text-[#D8B47A] pt-0.5">
                  03.
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#F6EFEF]">
                    গোপন কাস্টমার ডেটা সুরক্ষা
                  </h3>
                  <p className="text-xs text-[#D4C3C7] mt-0.5 leading-relaxed">
                    আপনার ফোন নম্বর ও ঠিকানা কোনো তৃতীয় পক্ষের সাথে শেয়ার করা হয় না।
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive 3D Unboxing Preview */}
        <DiscreetBox3D discreetLabel="Gift Item · Personal Care" />
      </section>

      {/* 4.5 Couple Lifestyle Editorial Spotlight */}
      <section className="cv-auto max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="group bg-[#181114] border border-[#34252B] rounded-2xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] overflow-hidden bg-[#22181C]">
              <ImageWithFallback
                src={IMAGE_LIBRARY.coupleMoments}
                alt="সুখী দম্পতির প্রশান্তিময় মুহূর্ত"
                className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-6">
              <p className="text-xs font-medium text-[#D8B47A]">দম্পতিদের বিশেষ মুহূর্ত</p>
              <h3 className="font-serif-bn text-xl font-semibold text-[#F6EFEF] mt-1">
                আস্থা ও যত্নে গড়ে উঠুক আরও গভীর সম্পর্ক
              </h3>
              <p className="text-xs sm:text-sm text-[#D4C3C7] mt-2 leading-relaxed">
                ব্যস্ত জীবনের মাঝেও নিজেদের জন্য রাখুন একটু শান্ত ও প্রশান্তিময় সময়। আমাদের প্রতিটি
                গিফট বক্স ও ওয়েলনেস পণ্য দম্পতিদের কথা ভেবেই বাছাইকৃত।
              </p>
            </div>
          </div>

          <div className="group bg-[#181114] border border-[#34252B] rounded-2xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] overflow-hidden bg-[#22181C]">
              <ImageWithFallback
                src={IMAGE_LIBRARY.womanWellness}
                alt="প্রাকৃতিক ও নিরাপদ বোটানিক্যাল ওয়েলনেস কেয়ার"
                className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-6">
              <p className="text-xs font-medium text-[#5CC899]">ত্বক-বান্ধব ও নিরাপদ</p>
              <h3 className="font-serif-bn text-xl font-semibold text-[#F6EFEF] mt-1">
                সংবেদনশীল ত্বকের জন্য ১০০% নিরাপদ ও কোমল
              </h3>
              <p className="text-xs sm:text-sm text-[#D4C3C7] mt-2 leading-relaxed">
                প্যারাবেন ও ক্ষতিকর রাসায়নিক মুক্ত প্রাকৃতিক বোটানিক্যাল উপাদান। ব্যবহারের আগে
                নিশ্চিন্ত থাকুন—পণ্য হাতে পেয়ে দেখে তারপর টাকা দিবেন।
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Verified Video & Photo Reviews + Write Review Modal */}
      <VerifiedReviewsSection />

      {/* 6. Discreet FAQ Accordion Section */}
      <DiscreetFaqSection />
    </main>
  );
};
