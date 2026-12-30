import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { StoreProvider, useStore } from './context/StoreContext';
import { HomePage } from './pages/HomePage';
import { applyAdminSeo, applyHomeSeo, applyProductSeo, applyTrackSeo } from './utils/seo';
import { trackPageView, trackViewContent } from './utils/metaPixel';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const ProductLandingPage = lazy(() =>
  import('./pages/ProductLandingPage').then((m) => ({ default: m.ProductLandingPage })),
);
const TrackOrderPage = lazy(() =>
  import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })),
);
const OrderConfirmationModal = lazy(() =>
  import('./components/OrderConfirmationModal').then((m) => ({
    default: m.OrderConfirmationModal,
  })),
);

const RouteFallback: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center bg-[#0F0A0C] text-[#F6EFEF]">
    <p>loading......</p>
  </div>
);

type RouteState =
  | { view: 'home' }
  | { view: 'product'; slug: string }
  | { view: 'track' }
  | { view: 'admin' };

function parseHash(rawHash: string): RouteState {
  const cleaned = rawHash.replace(/^#/, '').trim() || '/';
  if (cleaned === '/admin' || cleaned.startsWith('/admin/')) {
    return { view: 'admin' };
  }
  if (cleaned === '/track' || cleaned.startsWith('/track/')) {
    return { view: 'track' };
  }
  if (cleaned.startsWith('/product/')) {
    const slug = cleaned.replace('/product/', '').split('?')[0].split('/')[0];
    if (slug) return { view: 'product', slug };
  }
  return { view: 'home' };
}

const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-xs w-full pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto bg-[#22181C] border border-[#34252B] text-[#F6EFEF] text-xs px-4 py-3 rounded-lg shadow-2xl shadow-black/50 flex items-center gap-2.5"
        >
          {toast.type === 'error' ? (
            <XCircle className="w-4 h-4 text-[#F28C9A] shrink-0" />
          ) : toast.type === 'info' ? (
            <Info className="w-4 h-4 text-[#D8B47A] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#5CC899] shrink-0" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-[#D4C3C7]/70 hover:text-white cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

const AppShell: React.FC = () => {
  const { products, siteSettings, recentOrder, isLoading, loadError } = useStore();
  const [route, setRoute] = useState<RouteState>(() => parseHash(window.location.hash));

  const navigate = useCallback((hash: string) => {
    const normalized = hash.startsWith('#') ? hash : `#${hash}`;
    if (window.location.hash !== normalized) {
      window.location.hash = normalized;
    } else {
      setRoute(parseHash(normalized));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      if (route.view !== 'home') {
        window.location.hash = '#/';
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 120);
        return;
      }
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    },
    [route.view],
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const activeProduct = useMemo(() => {
    if (route.view !== 'product') return null;
    return products.find((p) => p.slug === route.slug && p.active) || null;
  }, [route, products]);

  // Dynamic SEO, AEO, GEO & JSON-LD Schema per route
  useEffect(() => {
    if (route.view === 'admin') {
      applyAdminSeo();
    } else if (route.view === 'track') {
      applyTrackSeo(siteSettings);
    } else if (route.view === 'product' && activeProduct) {
      applyProductSeo(activeProduct, siteSettings);
    } else {
      applyHomeSeo(siteSettings);
    }
  }, [route, activeProduct, siteSettings]);

  useEffect(() => {
    trackPageView();
  }, [route.view, route.view === 'product' ? route.slug : '']);

  useEffect(() => {
    if (route.view === 'product' && activeProduct) {
      trackViewContent({
        id: activeProduct.id,
        name: activeProduct.name,
        price: activeProduct.price,
        category: activeProduct.category,
      });
    }
  }, [route.view, activeProduct]);

  if (isLoading || loadError) {
    if (isLoading) {
      return (
        <main className="min-h-screen bg-[#0F0A0C] text-[#F6EFEF] flex items-center justify-center">
          <p>loading......</p>
        </main>
      );
    }

    return (
      <main className="min-h-screen bg-[#0F0A0C] text-[#F6EFEF] flex items-center justify-center px-5">
        <div className="max-w-lg text-center">
          <h1 className="text-lg font-semibold text-[#F28C9A]">স্টোর ডেটা লোড করা যায়নি</h1>
          <p className="mt-2 text-sm text-[#D4C3C7]">{loadError}</p>
          <p className="mt-3 text-xs text-[#9F8A90]">
            Cloudflare Pages Functions, D1 migration এবং local development নির্দেশনা README-তে
            দেখুন।
          </p>
        </div>
      </main>
    );
  }

  // Hidden Admin View — Completely isolated & lazily loaded
  if (route.view === 'admin') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <AdminPage onNavigate={navigate} />
        <ToastContainer />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0F0A0C] text-[#F6EFEF]">
      <Header onNavigate={navigate} onScrollToSection={scrollToSection} />

      <div className="flex-1">
        {route.view === 'track' ? (
          <Suspense fallback={<RouteFallback />}>
            <TrackOrderPage onNavigate={navigate} />
          </Suspense>
        ) : route.view === 'product' && activeProduct ? (
          <Suspense fallback={<RouteFallback />}>
            <ProductLandingPage product={activeProduct} onNavigate={navigate} />
          </Suspense>
        ) : route.view === 'product' && !activeProduct ? (
          <main className="max-w-xl mx-auto px-4 py-24 text-center">
            <h1 className="font-serif-bn text-2xl font-semibold text-[#F6EFEF]">
              পণ্যটি পাওয়া যায়নি
            </h1>
            <p className="mt-2 text-sm text-[#D4C3C7]">
              আপনি যে পণ্যটি খুঁজছেন সেটি হয়তো সরিয়ে নেওয়া হয়েছে।
            </p>
            <button
              type="button"
              onClick={() => navigate('#/')}
              className="mt-6 h-11 px-6 bg-[#8F2644] hover:bg-[#6F1C34] text-white text-sm font-semibold rounded-md cursor-pointer transition-colors"
            >
              সব কালেকশন দেখুন
            </button>
          </main>
        ) : (
          <HomePage onNavigate={navigate} />
        )}
      </div>

      <Footer onNavigate={navigate} onScrollToSection={scrollToSection} />
      <CartDrawer />
      {recentOrder && (
        <Suspense fallback={null}>
          <OrderConfirmationModal onNavigate={navigate} />
        </Suspense>
      )}
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
