import {
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_PRODUCTS,
  DEFAULT_SITE_SETTINGS,
  IMAGE_LIBRARY,
} from '../../src/data/defaults';
import type {
  Coupon,
  CourierSettings,
  CustomerReview,
  Order,
  PaymentSettings,
  Product,
  RestockLogEntry,
  SiteSettings,
  StoreBackup,
} from '../../src/types';
import {
  calculateCouponDiscount,
  isValidBdPhone,
  isValidTrxId,
  normalizeBdPhone,
  normalizeCouponCode,
  sanitizeMultilineText,
} from '../../src/utils/security';

interface D1Result<T> {
  results: T[];
}

interface D1Statement {
  bind(...values: (string | number | null)[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(query: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown[]>;
}

interface R2Object {
  body: ReadableStream;
  httpMetadata?: { contentType?: string; cacheControl?: string };
  httpEtag: string;
}

interface R2ListedObject {
  key: string;
}

interface R2ListResult {
  objects: R2ListedObject[];
  truncated: boolean;
  cursor?: string;
}

interface R2Bucket {
  get(key: string): Promise<R2Object | null>;
  put(
    key: string,
    value: ArrayBuffer,
    options: { httpMetadata: { contentType: string; cacheControl: string } },
  ): Promise<unknown>;
  delete(key: string): Promise<void>;
  list(options: { prefix: string; limit: number; cursor?: string }): Promise<R2ListResult>;
}

interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  SESSION_SECRET: string;
  ADMIN_SETUP_TOKEN?: string;
  META_CAPI_ACCESS_TOKEN?: string;
  META_PIXEL_ID?: string;
  META_GRAPH_API_VERSION?: string;
  META_TEST_EVENT_CODE?: string;
  TURNSTILE_SECRET_KEY?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

type PagesFunction<E> = (context: PagesContext & { env: E }) => Promise<Response>;

type RecordKind =
  | 'products'
  | 'orders'
  | 'coupons'
  | 'reviews'
  | 'restockLogs'
  | 'paymentSettings'
  | 'siteSettings'
  | 'system'
  | 'courierSettings';

interface RecordRow {
  kind: RecordKind;
  id: string;
  payload: string;
}

interface AdminAuthRow {
  salt: string;
  password_hash: string;
  failed_attempts: number;
  locked_until: number | null;
}

const SESSION_COOKIE = 'pcb_admin_session';
const SESSION_LIFETIME_SECONDS = 12 * 60 * 60;
const MEDIA_KEY_PATTERN = /^product-media\/[a-zA-Z0-9._-]{1,180}$/;
const ALLOWED_RECORD_KINDS: RecordKind[] = [
  'products',
  'orders',
  'coupons',
  'reviews',
  'restockLogs',
  'paymentSettings',
  'siteSettings',
];

function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}

function error(message: string, status = 400): Response {
  return json({ error: message }, status);
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function verifyTurnstile(
  request: Request,
  env: Env,
  token: unknown,
): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) return true;
  if (typeof token !== 'string' || !token) return false;
  try {
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET_KEY);
    form.append('response', token);
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) form.append('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized + '='.repeat((4 - (normalized.length % 4)) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string'
    ? value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLength)
    : '';
}

async function hashSha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function sendMetaCapiEvent(
  env: Env,
  request: Request,
  eventName: string,
  eventId: string,
  customData: Record<string, unknown> = {},
  userData: Record<string, unknown> = {},
  eventSourceUrl?: string,
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const token = env.META_CAPI_ACCESS_TOKEN;
  if (!token) return { ok: false, error: 'META_CAPI_ACCESS_TOKEN missing' };
  const pixelId = env.META_PIXEL_ID || '1054002800372435';
  const version = env.META_GRAPH_API_VERSION || 'v21.0';
  const normalizedPhone =
    typeof userData.phone === 'string'
      ? userData.phone.replace(/[^\d]/g, '')
      : '';
  const hashedPhone = normalizedPhone ? await hashSha256(normalizedPhone) : undefined;
  const externalId =
    typeof userData.external_id === 'string'
      ? await hashSha256(userData.external_id)
      : undefined;
  const forwardedFor = request.headers.get('x-forwarded-for');
  const clientIp =
    request.headers.get('cf-connecting-ip') ||
    forwardedFor?.split(',')[0]?.trim() ||
    undefined;
  const event: Record<string, unknown> = {
    event_name: eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: 'website',
    event_source_url:
      eventSourceUrl ||
      request.headers.get('referer') ||
      `https://${request.headers.get('host') || 'private-care-bd.pages.dev'}/`,
    user_data: {
      ...(hashedPhone ? { ph: [hashedPhone] } : {}),
      ...(externalId ? { external_id: [externalId] } : {}),
      ...(clientIp ? { client_ip_address: clientIp } : {}),
      client_user_agent: request.headers.get('user-agent') || '',
    },
    custom_data: customData,
  };
  const testEventCode = env.META_TEST_EVENT_CODE;
  const body = {
    data: [event],
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };
  try {
    const response = await fetch(
      `https://graph.facebook.com/${version}/${pixelId}/events?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    if (!response.ok) {
      const text = await response.text();
      console.error('Meta CAPI failed', response.status, text);
      return { ok: false, status: response.status, error: text };
    }
    return { ok: true, status: response.status };
  } catch (error) {
    console.error('Meta CAPI request failed', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Meta CAPI request failed',
    };
  }
}

function createOrderId(): string {
  const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  return `PCB-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}

function safeCookie(request: Request, value: string, maxAge: number): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function originAllowed(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function sessionKey(env: Env): Promise<CryptoKey> {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    throw new Error('SESSION_SECRET must be configured with at least 32 characters.');
  }
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function createSession(env: Env): Promise<string> {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_LIFETIME_SECONDS;
  const payload = String(expiresAt);
  const signature = await crypto.subtle.sign(
    'HMAC',
    await sessionKey(env),
    new TextEncoder().encode(payload),
  );
  return `${payload}.${encodeBase64Url(new Uint8Array(signature))}`;
}

async function hasAdminSession(request: Request, env: Env): Promise<boolean> {
  const cookie = request.headers.get('Cookie') || '';
  const token = cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  if (!token) return false;

  const [expiresAt, encodedSignature, extra] = token.split('.');
  if (!expiresAt || !encodedSignature || extra || Number(expiresAt) <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  try {
    return await crypto.subtle.verify(
      'HMAC',
      await sessionKey(env),
      decodeBase64Url(encodedSignature),
      new TextEncoder().encode(expiresAt),
    );
  } catch {
    return false;
  }
}

async function requireAdmin(request: Request, env: Env): Promise<Response | null> {
  if (!(await hasAdminSession(request, env))) return error('অ্যাডমিন লগইন প্রয়োজন।', 401);
  return null;
}

async function getRecord<T>(db: D1Database, kind: RecordKind, id: string): Promise<T | null> {
  const row = await db
    .prepare('SELECT payload FROM store_records WHERE kind = ? AND id = ?')
    .bind(kind, id)
    .first<{ payload: string }>();
  return row ? (JSON.parse(row.payload) as T) : null;
}

function putRecord(db: D1Database, kind: RecordKind, id: string, value: unknown): D1Statement {
  return db
    .prepare(
      'INSERT INTO store_records (kind, id, payload, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(kind, id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at',
    )
    .bind(kind, id, JSON.stringify(value), new Date().toISOString());
}

function collectMediaKeys(value: unknown, origin: string): Set<string> {
  const keys = new Set<string>();
  const visit = (item: unknown) => {
    if (typeof item === 'string') {
      const key = mediaKeyFromUrl(item, origin);
      if (key) keys.add(key);
    } else if (Array.isArray(item)) {
      item.forEach(visit);
    } else if (item && typeof item === 'object') {
      Object.values(item).forEach(visit);
    }
  };
  visit(value);
  return keys;
}

function mediaKeyFromUrl(value: unknown, origin: string): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || !url.pathname.startsWith('/api/media/')) return null;
    const key = decodeURIComponent(url.pathname.slice('/api/media/'.length));
    return MEDIA_KEY_PATTERN.test(key) && !key.includes('..') ? key : null;
  } catch {
    return null;
  }
}

function clearOrderImageReferences(
  value: unknown,
  keys: Set<string>,
  origin: string,
): { value: unknown; changed: boolean } {
  if (Array.isArray(value)) {
    let changed = false;
    const items = value.map((item) => {
      const result = clearOrderImageReferences(item, keys, origin);
      changed ||= result.changed;
      return result.value;
    });
    return { value: changed ? items : value, changed };
  }
  if (!value || typeof value !== 'object') return { value, changed: false };

  let changed = false;
  const cleaned = Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      if (key === 'image' && keys.has(mediaKeyFromUrl(item, origin) || '')) {
        changed = true;
        return [key, ''];
      }
      const result = clearOrderImageReferences(item, keys, origin);
      changed ||= result.changed;
      return [key, result.value];
    }),
  );
  return { value: changed ? cleaned : value, changed };
}

async function collectStoredMediaKeys(db: D1Database, origin: string): Promise<Set<string>> {
  const rows = await db
    .prepare('SELECT payload FROM store_records')
    .all<{ payload: string }>();
  const keys = new Set<string>();
  for (const row of rows.results) {
    for (const key of collectMediaKeys(JSON.parse(row.payload), origin)) keys.add(key);
  }
  return keys;
}

async function deleteUnreferencedMedia(
  db: D1Database,
  media: R2Bucket,
  candidates: Set<string>,
  origin: string,
): Promise<void> {
  if (candidates.size === 0) return;
  const rows = await db
    .prepare("SELECT kind, payload FROM store_records WHERE kind != 'orders'")
    .all<{ kind: RecordKind; payload: string }>();
  const referenced = new Set<string>();
  for (const row of rows.results) {
    for (const key of collectMediaKeys(JSON.parse(row.payload), origin)) referenced.add(key);
  }
  for (const key of collectMediaKeys(IMAGE_LIBRARY, origin)) referenced.add(key);
  const unused = new Set([...candidates].filter((key) => !referenced.has(key)));
  if (unused.size === 0) return;

  const orderRows = await db
    .prepare("SELECT id, payload FROM store_records WHERE kind = 'orders'")
    .all<{ id: string; payload: string }>();
  const updates: D1Statement[] = [];
  for (const row of orderRows.results) {
    const result = clearOrderImageReferences(JSON.parse(row.payload), unused, origin);
    if (result.changed) updates.push(putRecord(db, 'orders', row.id, result.value));
  }
  for (let index = 0; index < updates.length; index += 50) {
    await db.batch(updates.slice(index, index + 50));
  }
  for (const key of unused) await media.delete(key);
}

async function ensureSeeded(db: D1Database): Promise<void> {
  const seeded = await db
    .prepare("SELECT id FROM store_records WHERE kind = 'system' AND id = 'seeded'")
    .first<{ id: string }>();
  if (seeded) return;

  const statements = [
    ...DEFAULT_PRODUCTS.map((product) => putRecord(db, 'products', product.id, product)),
    putRecord(db, 'paymentSettings', 'global', DEFAULT_PAYMENT_SETTINGS),
    putRecord(db, 'siteSettings', 'global', DEFAULT_SITE_SETTINGS),
    putRecord(db, 'system', 'seeded', { seededAt: new Date().toISOString() }),
  ];
  await db.batch(statements);
}

async function listRecords<T>(db: D1Database, kind: RecordKind): Promise<T[]> {
  const result = await db
    .prepare('SELECT payload FROM store_records WHERE kind = ? ORDER BY updated_at DESC')
    .bind(kind)
    .all<{ payload: string }>();
  return result.results.map((row) => JSON.parse(row.payload) as T);
}

async function getAdminState(db: D1Database): Promise<StoreBackup> {
  const [products, orders, coupons, reviews, restockLogs, paymentSettings, siteSettings, courierSettings] =
    await Promise.all([
      listRecords<Product>(db, 'products'),
      listRecords<Order>(db, 'orders'),
      listRecords<Coupon>(db, 'coupons'),
      listRecords<CustomerReview>(db, 'reviews'),
      listRecords<RestockLogEntry>(db, 'restockLogs'),
      getRecord<PaymentSettings>(db, 'paymentSettings', 'global'),
      getRecord<SiteSettings>(db, 'siteSettings', 'global'),
      getRecord<CourierSettings>(db, 'courierSettings', 'global'),
    ]);
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    products,
    orders: [...orders].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
    coupons,
    reviews,
    restockLogs,
    paymentSettings: paymentSettings || DEFAULT_PAYMENT_SETTINGS,
    siteSettings: siteSettings || DEFAULT_SITE_SETTINGS,
    courierSettings: courierSettings || {
      enabled: false,
      apiKey: '',
      secretKey: '',
      defaultWeight: 1,
    },
  };
}

function findValue(raw: unknown, keys: string[]): unknown {
  if (!raw || typeof raw !== 'object') return undefined;
  const record = raw as Record<string, unknown>;
  for (const key of keys) {
    if (record[key] !== undefined) return record[key];
  }
  for (const value of Object.values(record)) {
    const nested = findValue(value, keys);
    if (nested !== undefined) return nested;
  }
  return undefined;
}

async function steadfastRequest(
  settings: CourierSettings,
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  if (!settings.enabled || !settings.apiKey || !settings.secretKey) {
    throw new Error('Steadfast API key ও secret key সংরক্ষণ করে integration চালু করুন।');
  }
  const response = await fetch(`https://portal.packzy.com${path}`, {
    ...init,
    headers: {
      'Api-Key': settings.apiKey,
      'Secret-Key': settings.secretKey,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const raw = await response.json().catch(() => null);
  if (response.status === 429) {
    throw new Error('Steadfast API rate limit reached (429). Try again later.');
  }
  if (
    !response.ok ||
    (raw &&
      typeof raw === 'object' &&
      'status' in raw &&
      Number((raw as Record<string, unknown>).status) >= 400)
  ) {
    throw new Error(
      raw && typeof raw === 'object' && 'message' in raw
        ? String(raw.message)
        : `Steadfast API অনুরোধ ব্যর্থ (${response.status})।`,
    );
  }
  return raw;
}

async function steadfastRequestWithFallback(
  settings: CourierSettings,
  paths: string[],
): Promise<unknown> {
  let lastError: unknown;
  for (const path of paths) {
    try {
      return await steadfastRequest(settings, path);
    } catch (error) {
      lastError = error;
      if (!(error instanceof Error) || !error.message.includes('(404)')) throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Steadfast API endpoint পাওয়া যায়নি।');
}

async function getAdminAuth(db: D1Database): Promise<AdminAuthRow | null> {
  return db
    .prepare(
      'SELECT salt, password_hash, failed_attempts, locked_until FROM admin_auth WHERE id = 1',
    )
    .first<AdminAuthRow>();
}

async function hashPassword(
  passcode: string,
  salt: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    key,
    256,
  );
  return new Uint8Array(hash);
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

async function handleSetup(
  request: Request,
  env: Env,
  db: D1Database,
): Promise<Response> {
  if (!env.ADMIN_SETUP_TOKEN) return error('ADMIN_SETUP_TOKEN কনফিগার করা হয়নি।', 503);
  const body = await readJson(request);
  const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
  const setupToken = typeof body?.setupToken === 'string' ? body.setupToken : '';
  if (!passcode || passcode.length < 6 || setupToken.length < 16) {
    return error('কমপক্ষে ৬ অক্ষরের পাসকোড ও বৈধ সেটআপ টোকেন দিন।');
  }
  if (!equalBytes(new TextEncoder().encode(setupToken), new TextEncoder().encode(env.ADMIN_SETUP_TOKEN))) {
    return error('সেটআপ টোকেন সঠিক নয়।', 403);
  }
  if (await getAdminAuth(db)) return error('অ্যাডমিন সেটআপ ইতিমধ্যে সম্পন্ন হয়েছে।', 409);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(passcode, salt);
  await db
    .prepare(
      'INSERT OR IGNORE INTO admin_auth (id, salt, password_hash, failed_attempts, locked_until) VALUES (1, ?, ?, 0, NULL)',
    )
    .bind(encodeBase64Url(salt), encodeBase64Url(hash))
    .run();
  const auth = await getAdminAuth(db);
  if (!auth || !equalBytes(decodeBase64Url(auth.password_hash), hash)) {
    return error('অ্যাডমিন সেটআপ ইতিমধ্যে সম্পন্ন হয়েছে।', 409);
  }
  return json(
    { authenticated: true },
    200,
    { 'Set-Cookie': safeCookie(request, await createSession(env), SESSION_LIFETIME_SECONDS) },
  );
}

async function handleLogin(
  request: Request,
  env: Env,
  db: D1Database,
): Promise<Response> {
  const body = await readJson(request);
  const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
  const auth = await getAdminAuth(db);
  if (!auth) return error('অ্যাডমিন পাসকোড এখনো সেট করা হয়নি।', 409);
  const now = Date.now();
  if (auth.locked_until && auth.locked_until > now) {
    return error('বারবার ভুল চেষ্টার কারণে লগইন সাময়িকভাবে বন্ধ। পরে আবার চেষ্টা করুন।', 429);
  }

  const valid = equalBytes(
    decodeBase64Url(auth.password_hash),
    await hashPassword(passcode, decodeBase64Url(auth.salt)),
  );
  if (!valid) {
    const attempts = auth.failed_attempts + 1;
    await db
      .prepare('UPDATE admin_auth SET failed_attempts = ?, locked_until = ? WHERE id = 1')
      .bind(attempts >= 5 ? 0 : attempts, attempts >= 5 ? now + 60_000 : null)
      .run();
    return error(
      attempts >= 5
        ? '৫ বার ভুল পাসকোড। নিরাপত্তার জন্য ৬০ সেকেন্ড লক করা হয়েছে।'
        : `ভুল পাসকোড। (${5 - attempts} বার বাকি)`,
      401,
    );
  }

  await db.prepare('UPDATE admin_auth SET failed_attempts = 0, locked_until = NULL WHERE id = 1').run();
  return json(
    { authenticated: true },
    200,
    { 'Set-Cookie': safeCookie(request, await createSession(env), SESSION_LIFETIME_SECONDS) },
  );
}

async function createOrder(request: Request, env: Env, db: D1Database): Promise<Response> {
  const body = await readJson(request);
  if (!body) return error('অর্ডারের তথ্য সঠিক নয়।');
  if (!(await verifyTurnstile(request, env, body.turnstileToken))) {
    return error('নিরাপত্তা যাচাই ব্যর্থ হয়েছে। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।', 403);
  }

  const customerName = cleanText(body.customerName, 100);
  const customerPhone = normalizeBdPhone(typeof body.customerPhone === 'string' ? body.customerPhone : '');
  const customerAddress = sanitizeMultilineText(body.customerAddress, 500);
  const district = cleanText(body.district, 60) || 'বাংলাদেশ';
  const customerNote = sanitizeMultilineText(body.customerNote, 300);
  if (customerName.length < 2 || !isValidBdPhone(customerPhone) || customerAddress.length < 6) {
    return error('নাম, সঠিক বাংলাদেশি ফোন নম্বর ও সম্পূর্ণ ঠিকানা দিন।');
  }

  const requestedItems = Array.isArray(body.items) ? body.items : [];
  if (requestedItems.length < 1 || requestedItems.length > 20) {
    return error('অর্ডারে অন্তত একটি পণ্য দিন।');
  }

  const [allProducts, paymentSettings, allCoupons] = await Promise.all([
    listRecords<Product>(db, 'products'),
    getRecord<PaymentSettings>(db, 'paymentSettings', 'global'),
    listRecords<Coupon>(db, 'coupons'),
  ]);
  const settings = paymentSettings || DEFAULT_PAYMENT_SETTINGS;
  const paymentMethod = body.paymentMethod;
  if (
    paymentMethod !== 'cod' &&
    paymentMethod !== 'bkash' &&
    paymentMethod !== 'nagad'
  ) {
    return error('পেমেন্ট পদ্ধতিটি সঠিক নয়।');
  }
  if (
    (paymentMethod === 'cod' && !settings.codEnabled) ||
    (paymentMethod === 'bkash' && !settings.bkashEnabled) ||
    (paymentMethod === 'nagad' && !settings.nagadEnabled)
  ) {
    return error('এই পেমেন্ট পদ্ধতি বর্তমানে বন্ধ আছে।');
  }

  let senderNumber: string | undefined;
  let trxId: string | undefined;
  if (paymentMethod !== 'cod') {
    senderNumber = normalizeBdPhone(typeof body.senderNumber === 'string' ? body.senderNumber : '');
    trxId = cleanText(body.trxId, 28).toUpperCase();
    if (!isValidBdPhone(senderNumber) || !isValidTrxId(trxId)) {
      return error('সঠিক পেমেন্ট নম্বর ও Transaction ID দিন।');
    }
  }

  const verifiedItems: Order['items'] = [];
  const quantities = new Map<string, number>();
  for (const item of requestedItems) {
    if (!item || typeof item !== 'object') return error('পণ্যের তথ্য সঠিক নয়।');
    const productId = cleanText((item as Record<string, unknown>).productId, 64);
    const quantity = Number((item as Record<string, unknown>).quantity);
    const product = allProducts.find((candidate) => candidate.id === productId && candidate.active);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return error('একটি নির্বাচিত পণ্য বা পরিমাণ আর উপলভ্য নেই।', 409);
    }
    const variantLabel = cleanText((item as Record<string, unknown>).variantLabel, 80);
    const variant = product.variants.find((candidate) => candidate.label === variantLabel);
    if (!variant) return error(`${product.name}-এর নির্বাচিত ভ্যারিয়েন্টটি পাওয়া যায়নি।`, 409);
    const currentQuantity = (quantities.get(product.id) || 0) + quantity;
    if (currentQuantity > product.stock) return error(`${product.name} পর্যাপ্ত স্টকে নেই।`, 409);
    quantities.set(product.id, currentQuantity);
    verifiedItems.push({
      productId: product.id,
      productName: product.name,
      discreetLabel: product.discreetLabel,
      variantLabel: variant?.label || variantLabel,
      price: variant?.price ?? product.price,
      quantity,
      image: product.image,
    });
  }

  const subtotal = verifiedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  let appliedCoupon: Coupon | undefined;
  let discountAmount = 0;
  const couponCode = normalizeCouponCode(typeof body.couponCode === 'string' ? body.couponCode : '');
  if (couponCode) {
    appliedCoupon = allCoupons.find(
      (coupon) => coupon.code.toUpperCase() === couponCode && coupon.active,
    );
    if (!appliedCoupon) return error('কুপন কোডটি সঠিক নয় বা সক্রিয় নেই।');
    if (appliedCoupon.expiresAt && Date.now() > new Date(`${appliedCoupon.expiresAt}T23:59:59`).getTime()) {
      return error('এই কুপন কোডটির মেয়াদ শেষ হয়ে গেছে।');
    }
    if (
      appliedCoupon.usageLimit &&
      appliedCoupon.usageLimit > 0 &&
      appliedCoupon.usedCount >= appliedCoupon.usageLimit
    ) {
      return error('এই কুপন কোডের ব্যবহারের সীমা শেষ হয়ে গেছে।');
    }
    if (subtotal < appliedCoupon.minOrder) {
      return error(`এই কুপনটি ব্যবহার করতে ন্যূনতম ৳${appliedCoupon.minOrder} টাকার অর্ডার প্রয়োজন।`);
    }
    discountAmount = calculateCouponDiscount(
      subtotal,
      appliedCoupon.type,
      appliedCoupon.value,
      appliedCoupon.maxDiscount,
    );
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const hasFreeDeliveryProduct = verifiedItems.some((item) =>
    allProducts.some((product) => product.id === item.productId && product.freeDelivery),
  );
  const deliveryCharge =
    hasFreeDeliveryProduct ||
    (settings.freeDeliveryThreshold > 0 && discountedSubtotal >= settings.freeDeliveryThreshold)
      ? 0
      : settings.courierCharge;
  const now = new Date().toISOString();
  const order: Order = {
    id: createOrderId(),
    createdAt: now,
    updatedAt: now,
    customerName,
    customerPhone,
    customerAddress,
    district,
    deliveryZone: 'standard',
    customerNote: customerNote || undefined,
    items: verifiedItems,
    subtotal,
    discountAmount: discountAmount || undefined,
    couponCode: appliedCoupon?.code,
    deliveryCharge,
    total: discountedSubtotal + deliveryCharge,
    paymentMethod,
    paymentStatus: paymentMethod === 'cod' ? 'unpaid_cod' : 'pending_verification',
    senderNumber,
    trxId,
    orderStatus: 'pending',
    timeline: [
      {
        status: 'pending',
        label:
          paymentMethod === 'cod'
            ? 'অর্ডার গৃহীত (অগ্রিম ৳০ ক্যাশ অন ডেলিভারি)'
            : `অর্ডার গৃহীত (${paymentMethod.toUpperCase()} TrxID যাচাই চলছে)`,
        timestamp: now,
      },
    ],
  };

  const transactionMarker = `${now}|${crypto.randomUUID()}`;
  const productUpdates = [...quantities.entries()].map(([productId, quantity]) =>
    db
      .prepare(
        "UPDATE store_records SET payload = json_set(payload, '$.stock', json_extract(payload, '$.stock') - ?), updated_at = ? WHERE kind = 'products' AND id = ? AND json_extract(payload, '$.stock') >= ?",
      )
      .bind(quantity, transactionMarker, productId, quantity),
  );
  const couponUpdate = appliedCoupon
    ? db
        .prepare(
          "UPDATE store_records SET payload = json_set(payload, '$.usedCount', json_extract(payload, '$.usedCount') + 1), updated_at = ? WHERE kind = 'coupons' AND id = ? AND json_extract(payload, '$.active') = 1 AND (json_extract(payload, '$.usageLimit') IS NULL OR json_extract(payload, '$.usageLimit') <= 0 OR json_extract(payload, '$.usedCount') < json_extract(payload, '$.usageLimit'))",
        )
        .bind(transactionMarker, appliedCoupon.id)
    : null;
  const orderInsert = db
    .prepare(
      "INSERT INTO store_records (kind, id, payload, updated_at) SELECT 'orders', ?, ?, ? WHERE (SELECT COUNT(*) FROM store_records WHERE kind = 'products' AND updated_at = ?) = ? AND (SELECT COUNT(*) FROM store_records WHERE kind = 'coupons' AND id = ? AND updated_at = ?) = ?",
    )
    .bind(
      order.id,
      JSON.stringify(order),
      now,
      transactionMarker,
      quantities.size,
      appliedCoupon?.id || '',
      transactionMarker,
      appliedCoupon ? 1 : 0,
    );
  const statements = [
    ...productUpdates,
    ...(couponUpdate ? [couponUpdate] : []),
    orderInsert,
    db
      .prepare(
        "INSERT INTO order_tx_guard (valid) SELECT CASE WHEN (SELECT COUNT(*) FROM store_records WHERE kind = 'orders' AND id = ?) = 1 THEN 1 ELSE 0 END",
      )
      .bind(order.id),
    db.prepare('DELETE FROM order_tx_guard'),
  ];
  try {
    await db.batch(statements);
  } catch (cause) {
    if (cause instanceof Error && cause.message.includes('CHECK constraint failed')) {
      return error('স্টক বা কুপনের অবস্থা বদলে গেছে। অনুগ্রহ করে অর্ডারটি আবার চেষ্টা করুন।', 409);
    }
    throw cause;
  }
  const result = await sendMetaCapiEvent(
    env,
    request,
    'Purchase',
    order.id,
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
    { phone: order.customerPhone, external_id: order.id },
  );
  return json({ order });
}

async function handleBackup(
  request: Request,
  db: D1Database,
  env: Env,
  origin: string,
): Promise<Response> {
  const body = (await readJson(request)) as Partial<StoreBackup> | null;
  if (!body || !Array.isArray(body.products) || !Array.isArray(body.orders)) {
    return error('ব্যাকআপ ফাইলটি সঠিক ফরম্যাটে নেই।');
  }
  const oldMediaKeys = await collectStoredMediaKeys(db, origin);
  const statements: D1Statement[] = [
    db.prepare("DELETE FROM store_records WHERE kind != 'system'"),
    ...body.products.map((item) => putRecord(db, 'products', item.id, item)),
    ...body.orders.map((item) => putRecord(db, 'orders', item.id, item)),
    ...(body.coupons || []).map((item) => putRecord(db, 'coupons', item.id, item)),
    ...(body.reviews || []).map((item) => putRecord(db, 'reviews', item.id, item)),
    ...(body.restockLogs || []).map((item) => putRecord(db, 'restockLogs', item.id, item)),
    ...(body.paymentSettings
      ? [putRecord(db, 'paymentSettings', 'global', body.paymentSettings)]
      : []),
    ...(body.siteSettings ? [putRecord(db, 'siteSettings', 'global', body.siteSettings)] : []),
  ];
  await db.batch(statements);
  await deleteUnreferencedMedia(db, env.MEDIA, oldMediaKeys, origin);
  return json({ ok: true });
}

async function route(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const db = env.DB;
  await ensureSeeded(db);

  if (request.method !== 'GET' && !originAllowed(request)) return error('Cross-origin request blocked.', 403);

  if (pathname === '/api/public/store' && request.method === 'GET') {
    const [products, coupons, reviews, paymentSettings, siteSettings] = await Promise.all([
      listRecords<Product>(db, 'products'),
      listRecords<Coupon>(db, 'coupons'),
      listRecords<CustomerReview>(db, 'reviews'),
      getRecord<PaymentSettings>(db, 'paymentSettings', 'global'),
      getRecord<SiteSettings>(db, 'siteSettings', 'global'),
    ]);
    return json({
      products: products.filter((product) => product.active),
      coupons: coupons.filter((coupon) => coupon.active),
      reviews: reviews.filter((review) => review.status === 'approved'),
      paymentSettings: paymentSettings || DEFAULT_PAYMENT_SETTINGS,
      siteSettings: siteSettings || DEFAULT_SITE_SETTINGS,
    });
  }

  if (pathname === '/api/meta/event' && request.method === 'POST') {
    const body = await readJson(request);
    const eventName = typeof body?.eventName === 'string' ? body.eventName : '';
    const eventId = typeof body?.eventId === 'string' ? body.eventId : '';
    const allowed = ['PageView', 'ViewContent', 'AddToCart', 'InitiateCheckout', 'Purchase'];
    if (!allowed.includes(eventName) || !eventId || eventId.length > 100) {
      return error('Meta event data সঠিক নয়।');
    }
    const customData =
      body?.customData && typeof body.customData === 'object' && !Array.isArray(body.customData)
        ? (body.customData as Record<string, unknown>)
        : {};
    const result = await sendMetaCapiEvent(
      env,
      request,
      eventName,
      eventId,
      customData,
      {},
      typeof body?.eventSourceUrl === 'string' ? body.eventSourceUrl : undefined,
    );
    return json(result);
  }

  if (pathname === '/api/orders' && request.method === 'POST') {
    return createOrder(request, env, db);
  }

  if (pathname === '/api/orders/track' && request.method === 'POST') {
    const body = await readJson(request);
    if (!(await verifyTurnstile(request, env, body?.turnstileToken))) {
      return error('নিরাপত্তা যাচাই ব্যর্থ হয়েছে। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।', 403);
    }
    const orderId = cleanText(body?.orderId, 32).toUpperCase();
    const customerPhone = normalizeBdPhone(
      typeof body?.customerPhone === 'string' ? body.customerPhone : '',
    );
    if (!orderId || !isValidBdPhone(customerPhone)) {
      return error('অর্ডার আইডি ও অর্ডারের সময় ব্যবহৃত পুরো মোবাইল নম্বর দিন।');
    }
    const order = await getRecord<Order>(db, 'orders', orderId);
    if (!order || order.customerPhone !== customerPhone) return json({ order: null });
    return json({ order });
  }

  if (pathname.startsWith('/api/media/') && request.method === 'GET') {
    const key = decodeURIComponent(pathname.slice('/api/media/'.length));
    if (!MEDIA_KEY_PATTERN.test(key) || key.includes('..')) return error('ফাইলটি পাওয়া যায়নি।', 404);
    const object = await env.MEDIA.get(key);
    if (!object) return error('ফাইলটি পাওয়া যায়নি।', 404);
    return new Response(object.body, {
      headers: {
        'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
        'Cache-Control': object.httpMetadata?.cacheControl || 'public, max-age=31536000, immutable',
        ETag: object.httpEtag,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (pathname === '/api/admin/session' && request.method === 'GET') {
    return json({
      authenticated: await hasAdminSession(request, env),
      initialized: Boolean(await getAdminAuth(db)),
    });
  }

  if (pathname === '/api/admin/setup' && request.method === 'POST') {
    return handleSetup(request, env, db);
  }

  if (pathname === '/api/admin/login' && request.method === 'POST') {
    return handleLogin(request, env, db);
  }

  if (pathname === '/api/admin/logout' && request.method === 'POST') {
    return json(
      { authenticated: false },
      200,
      { 'Set-Cookie': safeCookie(request, '', 0) },
    );
  }

  if (pathname === '/api/admin/passcode' && request.method === 'PATCH') {
    const authError = await requireAdmin(request, env);
    if (authError) return authError;
    const body = await readJson(request);
    const current = typeof body?.current === 'string' ? body.current.trim() : '';
    const next = typeof body?.next === 'string' ? body.next.trim() : '';
    if (next.length < 6) return error('নতুন পাসকোড অন্তত ৬ অক্ষরের হতে হবে।');
    const auth = await getAdminAuth(db);
    if (!auth) return error('অ্যাডমিন পাসকোড এখনো সেট করা হয়নি।', 409);
    const valid = equalBytes(
      decodeBase64Url(auth.password_hash),
      await hashPassword(current, decodeBase64Url(auth.salt)),
    );
    if (!valid) return error('বর্তমান পাসকোডটি সঠিক নয়।', 401);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await hashPassword(next, salt);
    await db
      .prepare('UPDATE admin_auth SET salt = ?, password_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = 1')
      .bind(encodeBase64Url(salt), encodeBase64Url(hash))
      .run();
    return json({ ok: true });
  }

  if (pathname.startsWith('/api/admin/')) {
    const authError = await requireAdmin(request, env);
    if (authError) return authError;

    if (pathname === '/api/admin/state' && request.method === 'GET') {
      return json(await getAdminState(db));
    }
    if (pathname === '/api/admin/courier/settings' && request.method === 'PUT') {
      const raw = await request.json() as Partial<CourierSettings>;
      const settings: CourierSettings = {
        enabled: Boolean(raw.enabled),
        apiKey: String(raw.apiKey || '').trim().slice(0, 120),
        secretKey: String(raw.secretKey || '').trim().slice(0, 120),
        defaultWeight: Math.max(0.1, Number(raw.defaultWeight) || 1),
      };
      await putRecord(db, 'courierSettings', 'global', settings).run();
      return json(settings);
    }
    if (pathname === '/api/admin/courier/settings' && request.method === 'GET') {
      const settings = await getRecord<CourierSettings>(db, 'courierSettings', 'global');
      return json({
        enabled: Boolean(settings?.enabled),
        hasApiKey: Boolean(settings?.apiKey),
        hasSecretKey: Boolean(settings?.secretKey),
        defaultWeight: settings?.defaultWeight || 1,
      });
    }
    if (pathname === '/api/admin/courier/create' && request.method === 'POST') {
      const body = await request.json() as { orderId?: string };
      const order = await getRecord<Order>(db, 'orders', cleanText(body.orderId || '', 64));
      const settings = await getRecord<CourierSettings>(db, 'courierSettings', 'global');
      if (!order) return error('অর্ডারটি পাওয়া যায়নি।', 404);
      if (!settings) return error('Steadfast সেটিংস সংরক্ষণ করুন।', 409);
      let raw: unknown;
      try {
        raw = await steadfastRequest(settings, '/api/v1/create_order', {
          method: 'POST',
          body: JSON.stringify({
            invoice: order.id,
            recipient_name: order.customerName,
            recipient_phone: order.customerPhone,
            recipient_address: `${order.customerAddress}, ${order.district}`,
            cod_amount: order.total,
            note: order.customerNote || 'Private Care BD order',
            item_description: order.items.map((item) => item.productName).join(', '),
            item_weight: settings.defaultWeight,
            total_lot: order.items.reduce((sum, item) => sum + item.quantity, 0),
            recipient_district: order.district,
            recipient_area: order.customerAddress,
          }),
        });
      } catch (apiError) {
        return error(
          apiError instanceof Error ? apiError.message : 'Steadfast parcel তৈরি ব্যর্থ।',
          502,
        );
      }
      const trackingCode = String(
        findValue(raw, ['tracking_code', 'trackingCode', 'consignment_id', 'consignmentId']) || '',
      ).trim();
      if (!trackingCode) return error('Steadfast থেকে ট্র্যাকিং কোড পাওয়া যায়নি।', 502);
      await putRecord(db, 'orders', order.id, {
        ...order,
        courierProvider: 'Steadfast',
        courierTrackingId: trackingCode,
        updatedAt: new Date().toISOString(),
      });
      return json({ ok: true, trackingCode, raw });
    }
    const statusMatch = pathname.match(/^\/api\/admin\/courier\/status\/([^/]+)$/);
    if (statusMatch && request.method === 'GET') {
      const settings = await getRecord<CourierSettings>(db, 'courierSettings', 'global');
      if (!settings) return error('Steadfast সেটিংস সংরক্ষণ করুন।', 409);
      const trackingCode = decodeURIComponent(statusMatch[1]);
      let raw: unknown;
      try {
        raw = await steadfastRequestWithFallback(settings, [
          `/api/v1/status_by_trackingcode/${encodeURIComponent(trackingCode)}`,
          `/status_by_trackingcode/${encodeURIComponent(trackingCode)}`,
          `/api/v1/get_status_by_trackingcode/${encodeURIComponent(trackingCode)}`,
          `/api/v1/status_by_trackingcode?tracking_code=${encodeURIComponent(trackingCode)}`,
          `/status_by_trackingcode?tracking_code=${encodeURIComponent(trackingCode)}`,
        ]);
      } catch (apiError) {
        return error(
          apiError instanceof Error ? apiError.message : 'Steadfast status আনতে ব্যর্থ।',
          502,
        );
      }
      const status = String(
        findValue(raw, [
          'delivery_status',
          'consignment_status',
          'current_status',
          'deliveryStatus',
          'status',
        ]) || '',
      );
      return json({ ok: true, status, raw });
    }
    if (pathname === '/api/admin/courier/rate' && request.method === 'POST') {
      const body = await request.json() as { district?: string; area?: string };
      const settings = await getRecord<CourierSettings>(db, 'courierSettings', 'global');
      if (!settings) return error('Steadfast সেটিংস সংরক্ষণ করুন।', 409);
      let raw: unknown;
      try {
        raw = await steadfastRequest(settings, '/api/v1/get_delivery_charge', {
          method: 'POST',
          body: JSON.stringify({
            recipient_district: cleanText(body.district || '', 80),
            recipient_city: cleanText(body.district || '', 80),
            recipient_area: cleanText(body.area || '', 120),
            recipient_zone: cleanText(body.area || '', 120),
            recipient_country: 'Bangladesh',
            item_weight: settings.defaultWeight,
            cod_amount: 0,
          }),
        });
      } catch (apiError) {
        return error(
          apiError instanceof Error ? apiError.message : 'Steadfast delivery rate আনতে ব্যর্থ।',
          502,
        );
      }
      const charge = Number(
        findValue(raw, [
          'delivery_charge',
          'deliveryCharge',
          'charge',
          'delivery_rate',
          'deliveryRate',
          'rate',
        ]),
      );
      return json({ ok: true, deliveryCharge: Number.isFinite(charge) ? charge : undefined, raw });
    }
    const fraudMatch = pathname.match(/^\/api\/admin\/courier\/fraud\/([^/]+)$/);
    if (fraudMatch && request.method === 'GET') {
      const settings = await getRecord<CourierSettings>(db, 'courierSettings', 'global');
      if (!settings) return error('Steadfast সেটিংস সংরক্ষণ করুন।', 409);
      const phone = decodeURIComponent(fraudMatch[1]).replace(/[^\d]/g, '');
      let raw: unknown;
      try {
        raw = await steadfastRequestWithFallback(settings, [
          `/api/v1/fraud_check/score/${encodeURIComponent(phone)}`,
          `/fraud_check/score/${encodeURIComponent(phone)}`,
        ]);
      } catch (apiError) {
        return error(
          apiError instanceof Error ? apiError.message : 'Delivery success check ব্যর্থ।',
          502,
        );
      }
      const deliveryRatio = findValue(raw, ['delivery_ratio']);
      const cancellationRatio = findValue(raw, ['cancellation_ratio']);
      return json({
        ok: true,
        deliveryRatio:
          deliveryRatio === null || deliveryRatio === undefined
            ? deliveryRatio
            : Number(deliveryRatio),
        cancellationRatio:
          cancellationRatio === null || cancellationRatio === undefined
            ? cancellationRatio
            : Number(cancellationRatio),
        volumeBand: String(findValue(raw, ['volume_band']) || ''),
        deliveredCount: findValue(raw, ['delivered_count']) as number | null,
        cancelledCount: findValue(raw, ['cancelled_count']) as number | null,
        raw,
      });
    }
    if (pathname === '/api/admin/backup' && request.method === 'PUT') {
      return handleBackup(request, db, env, new URL(request.url).origin);
    }
    if (pathname === '/api/admin/media' && request.method === 'GET') {
      const keys: string[] = [];
      let cursor: string | undefined;
      do {
        const result = await env.MEDIA.list({
          prefix: 'product-media/',
          limit: 1000,
          ...(cursor ? { cursor } : {}),
        });
        keys.push(...result.objects.map((object) => object.key));
        cursor = result.truncated ? result.cursor : undefined;
      } while (cursor);
      const urls = Array.from(
        new Set(
          keys
            .filter((key) => /\.(?:avif|bmp|gif|heic|heif|ico|jxl|jpeg|jpg|png|svg|tiff?|webp)$/i.test(key))
            .map((key) => `/api/media/${key}`),
        ),
      ).sort();
      return json({ ok: true, urls });
    }
    if (pathname === '/api/admin/media' && request.method === 'POST') {
      const form = await request.formData();
      const file = form.get('file');
      if (!(file instanceof File)) return error('একটি ছবি নির্বাচন করুন।');
      if (file.type !== 'image/webp' || !file.name.toLowerCase().endsWith('.webp')) {
        return error('ছবিটি WebP ফরম্যাটে রূপান্তর করে আপলোড করুন।');
      }
      if (file.size < 1 || file.size > 300 * 1024) {
        return error('WebP ছবির আকার সর্বোচ্চ ৩০০ KB হতে পারবে।');
      }
      const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      const signatureText = String.fromCharCode(...signature);
      if (!signatureText.startsWith('RIFF') || signatureText.slice(8, 12) !== 'WEBP') {
        return error('আপলোড করা ফাইলটি সঠিক WebP ছবি নয়।');
      }
      const key = `product-media/${crypto.randomUUID()}.webp`;
      await env.MEDIA.put(key, await file.arrayBuffer(), {
        httpMetadata: {
          contentType: 'image/webp',
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });
      return json({ url: `/api/media/${key}` }, 201);
    }

    const recordMatch = pathname.match(/^\/api\/admin\/records\/([^/]+)\/([^/]+)$/);
    if (recordMatch) {
      const kind = decodeURIComponent(recordMatch[1]) as RecordKind;
      const id = decodeURIComponent(recordMatch[2]);
      if (!ALLOWED_RECORD_KINDS.includes(kind) || !id || id.length > 100) {
        return error('রেকর্ডের ধরন বা আইডি সঠিক নয়.');
      }
      if (request.method === 'PUT') {
        const raw = await request.text();
        if (raw.length > 1_000_000) return error('রেকর্ডের আকার খুব বড়।', 413);
        let value: unknown;
        try {
          value = JSON.parse(raw);
        } catch {
          return error('রেকর্ডের JSON সঠিক নয়।');
        }
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          return error('রেকর্ডের তথ্য সঠিক নয়।');
        }
        const previousValue = await getRecord<unknown>(db, kind, id);
        const previousMedia = collectMediaKeys(previousValue, new URL(request.url).origin);
        const nextMedia = collectMediaKeys(value, new URL(request.url).origin);
        const removedMedia = new Set(
          [...previousMedia].filter((key) => !nextMedia.has(key)),
        );
        try {
          await db.batch([putRecord(db, kind, id, value)]);
        } catch (dbError) {
          return error(
            dbError instanceof Error
              ? `D1 record save failed: ${dbError.message}`
              : 'D1 record save failed.',
            503,
          );
        }
        try {
          await deleteUnreferencedMedia(db, env.MEDIA, removedMedia, new URL(request.url).origin);
        } catch (cleanupError) {
          return error(
            cleanupError instanceof Error
              ? `D1 media cleanup failed: ${cleanupError.message}`
              : 'D1 media cleanup failed.',
            503,
          );
        }
        return json({ ok: true });
      }
      if (request.method === 'DELETE') {
        const previousValue = await getRecord<unknown>(db, kind, id);
        const previousMedia = collectMediaKeys(previousValue, new URL(request.url).origin);
        await db.prepare('DELETE FROM store_records WHERE kind = ? AND id = ?').bind(kind, id).run();
        await deleteUnreferencedMedia(db, env.MEDIA, previousMedia, new URL(request.url).origin);
        return json({ ok: true });
      }
    }
    return error('API route পাওয়া যায়নি।', 404);
  }

  return error('API route পাওয়া যায়নি।', 404);
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  try {
    return await route(request, env);
  } catch (cause) {
    console.error('Cloudflare API request failed:', cause);
    return error('সার্ভারে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
  }
};
