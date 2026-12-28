import { Order, SiteSettings } from '../types';
import { formatBDT, formatDateTime } from './security';

/**
 * Pure zero-dependency PDF 1.4 binary builder wrapping a single high-DPI JPEG page.
 * Renders crisp Bengali Unicode ligatures via the browser's loaded font stack on Canvas
 * with zero heavy third-party PDF libraries (keeps initial bundle ultra-fast).
 */
function buildSingleImagePdfBlob(jpegBytes: Uint8Array, pageW: number, pageH: number): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // 1: Catalog
  offsets.push(bytePos);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets.push(bytePos);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  offsets.push(bytePos);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 ${pageW} ${pageH}] /Contents 5 0 R >>\nendobj\n`,
  );

  // 4: Image XObject (DCTDecode JPEG)
  offsets.push(bytePos);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pageW} /Height ${pageH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Content stream placing image full page
  const content = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(bytePos);
  pushStr(`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);

  // xref
  const xrefPos = bytePos;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`,
  );

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function downloadOrderSlipPdf(
  order: Order,
  siteSettings: SiteSettings,
): Promise<boolean> {
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 1200)),
      ]);
    }

    const W = 1240; // ~A4 portrait width at crisp resolution
    const H = 1754;
    const M = 76;
    const CW = W - M * 2;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const sans = '"Hind Siliguri", "Plus Jakarta Sans", sans-serif';
    const mono = '"JetBrains Mono", ui-monospace, monospace';

    // Crisp printable white paper canvas
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Top Wine Luxury Header Band
    ctx.fillStyle = '#181114';
    ctx.fillRect(0, 0, W, 178);
    ctx.fillStyle = '#D8B47A';
    ctx.fillRect(0, 174, W, 4);

    ctx.fillStyle = '#F6EFEF';
    ctx.font = `700 44px ${sans}`;
    ctx.fillText(siteSettings.brandName || 'Private Care BD', M, 78);

    ctx.fillStyle = '#D8B47A';
    ctx.font = `500 22px ${sans}`;
    ctx.fillText('অর্ডার কনফার্মেশন স্লিপ ও ট্র্যাকিং গাইড · ১০০% গোপনীয় ডেলিভারি', M, 120);

    ctx.fillStyle = '#C9B8BD';
    ctx.font = `400 18px ${sans}`;
    ctx.fillText('পার্সেলের বাইরে কোনো ব্র্যান্ড নাম বা পণ্যের পরিচয় উল্লেখ থাকে না।', M, 152);

    // Order ID Badge on Right of Header
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9F8A90';
    ctx.font = `500 18px ${sans}`;
    ctx.fillText('অর্ডার আইডি (সংরক্ষণ করুন)', W - M, 68);
    ctx.fillStyle = '#D8B47A';
    ctx.font = `700 38px ${mono}`;
    ctx.fillText(order.id, W - M, 118);
    ctx.fillStyle = '#5CC899';
    ctx.font = `600 18px ${sans}`;
    ctx.fillText(formatDateTime(order.createdAt), W - M, 152);
    ctx.textAlign = 'left';

    let y = 232;

    // Customer & Delivery Info Card
    ctx.fillStyle = '#F9F6F4';
    ctx.fillRect(M, y, CW, 210);
    ctx.strokeStyle = '#E2D8D5';
    ctx.lineWidth = 2;
    ctx.strokeRect(M, y, CW, 210);

    const col2 = M + CW / 2 + 24;
    ctx.fillStyle = '#6F1C34';
    ctx.font = `700 20px ${sans}`;
    ctx.fillText('গ্রাহক ও ডেলিভারি তথ্য', M + 26, y + 38);
    ctx.fillText('পেমেন্ট ও কুরিয়ার সারসংক্ষেপ', col2, y + 38);

    ctx.fillStyle = '#1E1618';
    ctx.font = `600 22px ${sans}`;
    ctx.fillText(order.customerName, M + 26, y + 78);
    ctx.font = `500 20px ${mono}`;
    ctx.fillText(`ফোন: ${order.customerPhone}`, M + 26, y + 112);

    ctx.font = `400 19px ${sans}`;
    const addrLines = wrapLines(ctx, `${order.customerAddress}, ${order.district}`, CW / 2 - 48);
    addrLines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(ln, M + 26, y + 148 + idx * 28);
    });

    const payText =
      order.paymentMethod === 'cod'
        ? 'ক্যাশ অন ডেলিভারি (অগ্রিম ৳০)'
        : `${order.paymentMethod === 'bkash' ? 'বিকাশ' : 'নগদ'} (TrxID: ${order.trxId || 'N/A'})`;
    ctx.font = `600 21px ${sans}`;
    ctx.fillText(payText, col2, y + 78);
    ctx.fillStyle = order.paymentMethod === 'cod' ? '#1C5B43' : '#6F1C34';
    ctx.font = `600 19px ${sans}`;
    ctx.fillText(
      order.paymentMethod === 'cod'
        ? 'পণ্য হাতে পেয়ে সিল দেখে টাকা পরিশোধ করবেন'
        : 'পেমেন্ট তথ্য যাচাই শেষে পার্সেল পাঠানো হবে',
      col2,
      y + 114,
    );
    ctx.fillStyle = '#4A3F42';
    ctx.font = `500 19px ${sans}`;
    ctx.fillText(
      `কুরিয়ার: ${order.courierProvider || 'Steadfast / Pathao'}${
        order.courierTrackingId ? ` · কোড: ${order.courierTrackingId}` : ' (প্রস্তুত হচ্ছে)'
      }`,
      col2,
      y + 150,
    );

    y += 250;

    // Itemized Table Header
    ctx.fillStyle = '#181114';
    ctx.fillRect(M, y, CW, 48);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 20px ${sans}`;
    ctx.fillText('পণ্যের বিবরণ', M + 22, y + 32);
    ctx.textAlign = 'center';
    ctx.fillText('পরিমাণ', M + CW - 290, y + 32);
    ctx.textAlign = 'right';
    ctx.fillText('একক মূল্য', M + CW - 150, y + 32);
    ctx.fillText('মোট', W - M - 22, y + 32);
    ctx.textAlign = 'left';
    y += 48;

    const visibleItems = order.items.slice(0, 7);
    visibleItems.forEach((item, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#FAF8F7';
      ctx.fillRect(M, y, CW, 68);
      ctx.strokeStyle = '#E8DFDC';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(M, y + 68);
      ctx.lineTo(W - M, y + 68);
      ctx.stroke();

      ctx.fillStyle = '#1A1315';
      ctx.font = `600 20px ${sans}`;
      ctx.fillText(item.productName.slice(0, 42), M + 22, y + 30);
      ctx.fillStyle = '#6B5D61';
      ctx.font = `400 17px ${sans}`;
      ctx.fillText(`${item.variantLabel} · গোপনীয় লেবেল: ${item.discreetLabel}`, M + 22, y + 56);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#1A1315';
      ctx.font = `600 20px ${mono}`;
      ctx.fillText(String(item.quantity), M + CW - 290, y + 41);

      ctx.textAlign = 'right';
      ctx.fillText(formatBDT(item.price), M + CW - 150, y + 41);
      ctx.fillStyle = '#6F1C34';
      ctx.fillText(formatBDT(item.price * item.quantity), W - M - 22, y + 41);
      ctx.textAlign = 'left';
      y += 68;
    });

    y += 28;

    // Totals Block (Right aligned)
    const totX = W - M - 470;
    const drawTotalRow = (label: string, val: string, color = '#2A2124', bold = false) => {
      ctx.fillStyle = color;
      ctx.font = `${bold ? '700' : '500'} ${bold ? 25 : 20}px ${sans}`;
      ctx.fillText(label, totX, y);
      ctx.textAlign = 'right';
      ctx.font = `${bold ? '700' : '600'} ${bold ? 27 : 21}px ${mono}`;
      ctx.fillText(val, W - M - 12, y);
      ctx.textAlign = 'left';
      y += bold ? 42 : 34;
    };

    drawTotalRow('সাবটোটাল', formatBDT(order.subtotal));
    if (order.bundleDiscountAmount && order.bundleDiscountAmount > 0) {
      drawTotalRow(
        order.bundleTierLabel || 'বান্ডেল ছাড়',
        `-${formatBDT(order.bundleDiscountAmount)}`,
        '#1C5B43',
      );
    }
    if (order.discountAmount && order.discountAmount > 0) {
      drawTotalRow(
        `কুপন ছাড় (${order.couponCode || ''})`,
        `-${formatBDT(order.discountAmount)}`,
        '#1C5B43',
      );
    }
    drawTotalRow(
      'কুরিয়ার চার্জ',
      order.deliveryCharge === 0 ? 'ফ্রি' : formatBDT(order.deliveryCharge),
      order.deliveryCharge === 0 ? '#1C5B43' : '#2A2124',
    );

    ctx.strokeStyle = '#181114';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(totX, y - 16);
    ctx.lineTo(W - M, y - 16);
    ctx.stroke();
    y += 14;

    drawTotalRow('মোট প্রদেয় বিল', formatBDT(order.total), '#6F1C34', true);
    drawTotalRow(
      order.paymentMethod === 'cod' ? 'ডেলিভারির সময় পরিশোধযোগ্য' : 'ইতিমধ্যে পরিশোধের তথ্য প্রদত্ত',
      order.paymentMethod === 'cod' ? formatBDT(order.total) : '৳০ বকেয়া (যাচাই সাপেক্ষে)',
      '#1C5B43',
      false,
    );

    y += 30;

    // Step-by-Step Tracking Guide Box
    const customerPhone = order.customerPhone;
    const guideH = 340;
    ctx.fillStyle = '#181114';
    ctx.fillRect(M, y, CW, guideH);
    ctx.strokeStyle = '#D8B47A';
    ctx.lineWidth = 3;
    ctx.strokeRect(M, y, CW, guideH);

    ctx.fillStyle = '#D8B47A';
    ctx.font = `700 26px ${sans}`;
    ctx.fillText('কীভাবে আপনার অর্ডার লাইভ ট্র্যাক করবেন? (সহজ ৫টি ধাপ)', M + 32, y + 52);

    const steps = [
      `১. আমাদের ওয়েবসাইটে যান এবং মেনু থেকে "অর্ডার ট্র্যাক" অপশনে ক্লিক করুন (লিংক: ${
        siteSettings.siteUrl ? `${siteSettings.siteUrl}/#/track` : '/#/track'
      })।`,
      `২. "অর্ডার আইডি" ঘরে লিখুন:  ${order.id}`,
      `৩. "অর্ডারের মোবাইল নম্বর" ঘরে লিখুন:  ${customerPhone}`,
      `৪. "অর্ডার খুঁজুন" বাটনে ক্লিক করলেই প্যাকিং, কুরিয়ার নাম, ট্র্যাকিং কোড ও ডেলিভারির লাইভ আপডেট দেখতে পারবেন।`,
      `৫. যেকোনো গোপনীয় সহায়তা বা পরিবর্তনের জন্য আপনার অর্ডার আইডি (${order.id}) জানিয়ে কল / WhatsApp করুন।`,
    ];

    ctx.fillStyle = '#F6EFEF';
    ctx.font = `500 21px ${sans}`;
    let sy = y + 104;
    steps.forEach((step) => {
      const wrapped = wrapLines(ctx, step, CW - 64);
      wrapped.forEach((ln) => {
        ctx.fillText(ln, M + 32, sy);
        sy += 30;
      });
      sy += 12;
    });

    y += guideH + 38;

    // Barcode Visual + Discreet Assurance
    ctx.fillStyle = '#FFFFFF';
    const bx = M + CW / 2 - 220;
    ctx.fillRect(bx, y, 440, 56);
    ctx.fillStyle = '#181114';
    const seed = order.id + customerPhone;
    let cx = bx + 12;
    for (let i = 0; i < 64 && cx < bx + 428; i++) {
      const code = seed.charCodeAt(i % seed.length);
      const barW = (code % 3) + 2;
      const gapW = ((code + i) % 3) + 2;
      ctx.fillRect(cx, y + 6, barW, 44);
      cx += barW + gapW;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E1618';
    ctx.font = `600 20px ${mono}`;
    ctx.fillText(order.courierTrackingId || order.id, W / 2, y + 84);

    // Footer
    ctx.strokeStyle = '#E2D8D5';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M, H - 108);
    ctx.lineTo(W - M, H - 108);
    ctx.stroke();

    ctx.fillStyle = '#4E4145';
    ctx.font = `500 19px ${sans}`;
    ctx.fillText(
      `সাপোর্ট: ${siteSettings.supportPhone} · সময়: ${siteSettings.supportHours}`,
      W / 2,
      H - 68,
    );
    ctx.fillStyle = '#7E6A70';
    ctx.font = `400 17px ${sans}`;
    ctx.fillText(
      'Private Care BD · আপনার সম্মান ও গোপনীয়তা আমাদের প্রথম অঙ্গীকার · ধন্যবাদ!',
      W / 2,
      H - 36,
    );

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );
    if (!blob) return false;
    const jpegBytes = new Uint8Array(await blob.arrayBuffer());
    const pdfBlob = buildSingleImagePdfBlob(jpegBytes, W, H);

    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PrivateCareBD-Order-${order.id}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    return false;
  }
}
