type MetaEventName =
  | 'PageView'
  | 'ViewContent'
  | 'AddToCart'
  | 'InitiateCheckout'
  | 'Purchase';

type MetaCustomData = Record<string, unknown>;

function createEventId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function fbqTrack(
  eventName: MetaEventName,
  eventId: string,
  customData?: MetaCustomData,
): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  window.fbq('track', eventName, customData || {}, { eventID: eventId });
}

async function sendServerEvent(
  eventName: MetaEventName,
  eventId: string,
  customData?: MetaCustomData,
): Promise<void> {
  try {
    await fetch('/api/meta/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        eventName,
        eventId,
        customData,
        eventSourceUrl: window.location.href,
      }),
    });
  } catch {
    // Pixel tracking must never block checkout or navigation.
  }
}

export function trackMetaEvent(
  eventName: MetaEventName,
  customData?: MetaCustomData,
  eventId = createEventId(eventName.toLowerCase()),
): string {
  fbqTrack(eventName, eventId, customData);
  void sendServerEvent(eventName, eventId, customData);
  return eventId;
}

export function trackPageView(): string {
  return trackMetaEvent('PageView');
}

export function trackViewContent(product: {
  id: string;
  name: string;
  price: number;
  category?: string;
}): string {
  return trackMetaEvent('ViewContent', {
    content_ids: [product.id],
    content_name: product.name,
    content_type: 'product',
    content_category: product.category,
    value: product.price,
    currency: 'BDT',
  });
}

export function trackAddToCart(item: {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
}): string {
  return trackMetaEvent('AddToCart', {
    content_ids: [item.productId],
    content_name: item.productName,
    content_type: 'product',
    value: item.price * item.quantity,
    currency: 'BDT',
    num_items: item.quantity,
  });
}

export function trackInitiateCheckout(
  value: number,
  contentIds: string[],
  numItems: number,
): string {
  return trackMetaEvent('InitiateCheckout', {
    content_ids: contentIds,
    content_type: 'product',
    value,
    currency: 'BDT',
    num_items: numItems,
  });
}

export function trackPurchase(order: {
  id: string;
  total: number;
  items: { productId: string; productName: string; price: number; quantity: number }[];
}): string {
  const eventId = order.id;
  trackMetaEvent(
    'Purchase',
    {
      content_ids: order.items.map((item) => item.productId),
      content_name: order.items.map((item) => item.productName).join(', '),
      content_type: 'product',
      contents: order.items.map((item) => ({
        id: item.productId,
        quantity: item.quantity,
        item_price: item.price,
      })),
      value: order.total,
      currency: 'BDT',
      num_items: order.items.reduce((sum, item) => sum + item.quantity, 0),
    },
    eventId,
  );
  return eventId;
}

declare global {
  interface Window {
    fbq?: (
      type: 'init' | 'track',
      name: string,
      data?: MetaCustomData,
      options?: { eventID?: string },
    ) => void;
  }
}

