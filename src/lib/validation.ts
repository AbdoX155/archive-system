/**
 * Validation constants synced verbatim with firebase-blueprint.json and firestore.rules.
 */
export const SCHEMA_LIMITS = {
  id: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  trackingCode: { min: 8, max: 12, pattern: /^ITQ-[0-9]{4,6}$/ },
  customerName: { min: 2, max: 80 },
  customerEmail: { min: 3, max: 160 },
  customerPhone: { min: 8, max: 20, pattern: /^[0-9+\-\s]{8,20}$/ },
  serviceId: { min: 1, max: 64, pattern: /^[a-zA-Z0-9_-]+$/ },
  serviceTitle: { min: 2, max: 80 },
  district: { min: 2, max: 80 },
  address: { min: 0, max: 240 },
  preferredDate: { max: 20, pattern: /^([0-9]{4}-[0-9]{2}-[0-9]{2})?$/ },
  notes: { min: 0, max: 1000 },
  adminReply: { min: 0, max: 1000 },
  assignedTechnician: { min: 0, max: 80 },
  messageBody: { min: 1, max: 800 },
  price: { min: 0, max: 100000 },
  duration: { min: 15, max: 1440 },
  warranty: { min: 0, max: 365 },
} as const;

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function normalizeArabicDigits(value: string): string {
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  const extendedArabic = '۰۱۲۳۴۵۶۷۸۹';
  return value
    .replace(/[٠-٩]/g, (ch) => String(arabicIndic.indexOf(ch)))
    .replace(/[۰-۹]/g, (ch) => String(extendedArabic.indexOf(ch)));
}

export function generateTrackingCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `ITQ-${num}`;
}

export function generateDocumentId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatCurrencyEGP(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${safe.toLocaleString('en-US')} ج.م`;
}

export function formatDateTimeArabic(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return 'الآن';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString('ar-EG');
  }
}

export function timestampToMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    const fn = (val as { toMillis: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(val);
  }
  return Date.now();
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseFriendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('Quota exceeded')) {
    return 'تم بلوغ الحد اليومي المجاني لقاعدة البيانات. يُعاد التعيين تلقائيًا في اليوم التالي.';
  }
  if (raw.includes('permission') || raw.includes('PERMISSION_DENIED')) {
    return 'لا تملك صلاحية تنفيذ هذه العملية أو انتهت الجلسة. يُرجى التأكد من تسجيل الدخول.';
  }
  if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
    return 'تم إلغاء نافذة تسجيل الدخول قبل إتمامها.';
  }
  if (raw.includes('offline') || raw.includes('network')) {
    return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.';
  }
  return 'حدث خطأ غير متوقع أثناء تنفيذ الطلب. يُرجى المحاولة مرة أخرى.';
}
