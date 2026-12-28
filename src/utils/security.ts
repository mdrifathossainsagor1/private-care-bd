/**
 * Security, sanitization, validation, and formatting utilities.
 */

export const MAX_SHORT_TEXT = 120;
export const MAX_LONG_TEXT = 1500;
export const MAX_ADDRESS_TEXT = 320;
export const MAX_ORDER_QTY = 20;

export function sanitizeText(value: unknown, maxLength = MAX_SHORT_TEXT): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMultilineText(value: unknown, maxLength = MAX_LONG_TEXT): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  // Allow app-relative image paths
  if (trimmed.startsWith('/src/') || trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits.slice(2);
  }
  if (digits.startsWith('008801') && digits.length === 15) {
    return digits.slice(4);
  }
  return digits;
}

export function isValidBdPhone(raw: string): boolean {
  const normalized = normalizeBdPhone(raw);
  return /^01[3-9]\d{8}$/.test(normalized);
}

export function isValidTrxId(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase();
  return /^[A-Z0-9]{6,24}$/.test(cleaned);
}

export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

export function isValidCouponCode(raw: string): boolean {
  return /^[A-Z0-9_-]{3,24}$/.test(normalizeCouponCode(raw));
}

export function calculateCouponDiscount(
  subtotal: number,
  type: 'percentage' | 'fixed',
  value: number,
  maxDiscount?: number,
): number {
  const safeSubtotal = Math.max(0, subtotal);
  const safeValue = Math.max(0, Number(value) || 0);
  if (safeSubtotal === 0 || safeValue === 0) return 0;

  let discount = type === 'percentage' ? Math.round((safeSubtotal * Math.min(safeValue, 90)) / 100) : Math.round(safeValue);
  if (maxDiscount && maxDiscount > 0) {
    discount = Math.min(discount, Math.round(maxDiscount));
  }
  return Math.max(0, Math.min(discount, safeSubtotal));
}

export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `৳${safe.toLocaleString('en-US')}`;
}

export function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);
}

export function safeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  // Prevent CSV formula injection
  const needsPrefix = /^[=+\-@\t\r]/.test(str);
  return `"${needsPrefix ? "'" : ''}${str}"`;
}

export function formatShortDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
