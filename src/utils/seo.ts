import { Product, SiteSettings } from '../types';

function setMetaTag(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setJsonLd(id: string, data: Record<string, unknown> | null) {
  const existing = document.getElementById(id);
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    document.head.appendChild(script);
  }
  // Safe assignment via textContent (never innerHTML)
  script.textContent = JSON.stringify(data);
}

function setCanonical(url: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = url;
}

export function applyHomeSeo(site: SiteSettings) {
  const title = site.seoTitle || `${site.brandName} – দম্পতিদের প্রিমিয়াম গোপনীয় ওয়েলনেস শপ`;
  const description = site.seoDescription;
  const canonicalBase = site.siteUrl?.trim() || `${window.location.origin}${window.location.pathname}`;

  document.title = title;
  setMetaTag('meta[name="description"]', 'name', 'description', description);
  setMetaTag('meta[name="keywords"]', 'name', 'keywords', site.seoKeywords);
  setMetaTag('meta[name="robots"]', 'name', 'robots', 'index, follow, max-image-preview:large');
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalBase);
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setCanonical(canonicalBase);

  setJsonLd('ld-page-schema', {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: site.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  });
}

export function applyProductSeo(product: Product, site: SiteSettings) {
  const title = product.seoTitle || `${product.name} | ${site.brandName}`;
  const description = product.seoDescription || product.shortDescription;
  const baseUrl = site.siteUrl?.trim() || `${window.location.origin}${window.location.pathname}`;
  const pageUrl = `${baseUrl}#/product/${product.slug}`;

  document.title = title;
  setMetaTag('meta[name="description"]', 'name', 'description', description);
  setMetaTag('meta[name="robots"]', 'name', 'robots', 'index, follow, max-image-preview:large');
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', pageUrl);
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setCanonical(pageUrl);

  const avgRating =
    product.reviews.length > 0
      ? Number(
          (
            product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length
          ).toFixed(1),
        )
      : 4.9;

  setJsonLd('ld-page-schema', {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: product.name,
        description: product.heroSubheadline || product.shortDescription,
        sku: product.id,
        brand: {
          '@type': 'Brand',
          name: site.brandName,
        },
        offers: {
          '@type': 'Offer',
          url: pageUrl,
          priceCurrency: 'BDT',
          price: String(product.price),
          availability:
            product.stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          seller: {
            '@type': 'Organization',
            name: site.brandName,
          },
        },
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: String(avgRating),
          reviewCount: String(Math.max(product.reviews.length, 1)),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: site.brandName, item: baseUrl },
          { '@type': 'ListItem', position: 2, name: product.name, item: pageUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: product.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
    ],
  });
}

export function applyTrackSeo(site: SiteSettings) {
  const title = `অর্ডার ট্র্যাক করুন | ${site.brandName}`;
  document.title = title;
  setMetaTag('meta[name="robots"]', 'name', 'robots', 'noindex, follow');
  setJsonLd('ld-page-schema', null);
}

export function applyAdminSeo() {
  document.title = 'Dashboard';
  setMetaTag('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow');
  setJsonLd('ld-page-schema', null);
}
