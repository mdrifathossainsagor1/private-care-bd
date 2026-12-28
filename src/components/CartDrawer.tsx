import React, { useEffect, useState } from 'react';
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order, OrderItem } from '../types';
import { formatBDT } from '../utils/security';
import { BundleProgressBar } from './BundleProgressBar';
import { ImageWithFallback } from './ImageWithFallback';
import { OrderForm } from './OrderForm';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    clearCart,
    paymentSettings,
    computeBundleDiscount,
  } = useStore();

  const [step, setStep] = useState<'cart' | 'checkout'>('cart');

  useEffect(() => {
    if (!isCartOpen) {
      setStep('cart');
    }
  }, [isCartOpen]);

  useEffect(() => {
    if (!isCartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCartOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  const orderItems: OrderItem[] = cart.map((item) => ({
    productId: item.productId,
    productName: item.productName,
    discreetLabel: item.discreetLabel,
    variantLabel: item.variantLabel,
    price: item.price,
    quantity: item.quantity,
    image: item.image,
  }));

  const bundleResult = computeBundleDiscount(cart);
  const netSubtotal = Math.max(0, cartSubtotal - bundleResult.discountAmount);
  const remainingForFree =
    paymentSettings.freeDeliveryThreshold > 0
      ? Math.max(0, paymentSettings.freeDeliveryThreshold - netSubtotal)
      : 0;

  const handleOrderSuccess = (_order: Order) => {
    clearCart();
    setIsCartOpen(false);
    setStep('cart');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="শপিং ব্যাগ"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px] transition-opacity"
        onClick={() => setIsCartOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-[#0F0A0C] border-l border-[#34252B] h-full flex flex-col shadow-2xl shadow-black/70">
        {/* Header */}
        <div className="px-5 py-4 bg-[#181114] border-b border-[#34252B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="p-1.5 -ml-1.5 text-[#D4C3C7] hover:text-white cursor-pointer"
                aria-label="ব্যাগে ফিরে যান"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-base font-semibold text-[#F6EFEF]">
              {step === 'cart' ? `আপনার ব্যাগ (${cartCount})` : 'দ্রুত অর্ডার সম্পন্ন করুন'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="p-1.5 text-[#D4C3C7] hover:text-white rounded-md hover:bg-[#22181C] cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-[#6F5860] stroke-[1.3] mb-3" />
              <p className="text-base font-medium text-[#F6EFEF]">আপনার ব্যাগটি খালি</p>
              <p className="text-xs text-[#9F8A90] mt-1 max-w-xs">
                পছন্দের পণ্য যোগ করুন—আগে কোনো অগ্রিম লাগবে না, হাতে পেয়ে দেখে পেমেন্ট করবেন।
              </p>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="mt-6 px-5 py-2.5 text-sm font-medium bg-[#8F2644] text-white rounded-md hover:bg-[#6F1C34] transition-colors cursor-pointer"
              >
                কালেকশন দেখুন
              </button>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-4">
              <BundleProgressBar
                totalUnits={cartCount}
                subtotal={cartSubtotal}
                tier2Pct={paymentSettings.bundle2DiscountPct ?? 10}
                tier3Pct={paymentSettings.bundle3DiscountPct ?? 15}
                compact
              />

              {paymentSettings.freeDeliveryThreshold > 0 && (
                <div className="bg-[#181114] border border-[#34252B] rounded-md px-3.5 py-2.5 text-xs text-[#D4C3C7]">
                  {remainingForFree === 0 ? (
                    <span className="font-semibold text-[#5CC899]">
                      অভিনন্দন! আপনার অর্ডারে সারাদেশে ফ্রি ডেলিভারি প্রযোজ্য।
                    </span>
                  ) : (
                    <span>
                      আরও{' '}
                      <strong className="font-mono tabular-nums text-[#D8B47A]">
                        {formatBDT(remainingForFree)}
                      </strong>{' '}
                      যোগ করলেই সারাদেশে ফ্রি ডেলিভারি।
                    </span>
                  )}
                </div>
              )}

              <ul className="divide-y divide-[#34252B]">
                {cart.map((item) => (
                  <li key={`${item.productId}-${item.variantId}`} className="py-4 flex gap-3.5">
                    <ImageWithFallback
                      src={item.image}
                      alt={item.productName}
                      className="w-20 h-20 rounded-md object-cover bg-[#22181C] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#F6EFEF] leading-snug line-clamp-2">
                          {item.productName}
                        </h3>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId, item.variantId)}
                          className="p-1 text-[#9F8A90] hover:text-[#F28C9A] cursor-pointer shrink-0"
                          aria-label="পণ্য সরান"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#9F8A90] mt-0.5">{item.variantLabel}</p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center border border-[#34252B] bg-[#181114] rounded-md">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.productId, item.variantId, item.quantity - 1)
                            }
                            className="p-1.5 text-[#D4C3C7] hover:text-white cursor-pointer"
                            aria-label="কমান"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums font-medium text-[#F6EFEF]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.productId, item.variantId, item.quantity + 1)
                            }
                            className="p-1.5 text-[#D4C3C7] hover:text-white cursor-pointer"
                            aria-label="বাড়ান"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-mono tabular-nums font-semibold text-[#D8B47A]">
                          {formatBDT(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <OrderForm items={orderItems} onSuccess={handleOrderSuccess} compact />
          )}
        </div>

        {/* Sticky Cart Footer */}
        {cart.length > 0 && step === 'cart' && (
          <div className="p-5 bg-[#181114] border-t border-[#34252B] space-y-3">
            {bundleResult.discountAmount > 0 && (
              <div className="flex items-center justify-between text-xs text-[#5CC899]">
                <span>{bundleResult.tierLabel}</span>
                <span className="font-mono tabular-nums font-semibold">
                  -{formatBDT(bundleResult.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#D4C3C7]">সাবটোটাল</span>
              <span className="font-mono tabular-nums font-semibold text-[#D8B47A]">
                {formatBDT(netSubtotal)}
              </span>
            </div>
            <p className="text-[11px] text-[#5CC899]">
              ক্যাশ অন ডেলিভারি সুবিধা · আগে একটাকাও অগ্রিম নয়
            </p>
            <button
              type="button"
              onClick={() => setStep('checkout')}
              className="w-full h-12 bg-[#8F2644] hover:bg-[#6F1C34] border border-[#B03D5D]/40 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
            >
              অর্ডার সম্পন্ন করুন
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
