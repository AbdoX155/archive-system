import {
  DEFAULT_IMAGES,
  DEFAULT_SITE_CUSTOMIZATION,
  THEME_PRESETS,
  type GalleryPhoto,
  type SiteCustomization,
  type ThemePresetId,
} from '../config/siteConfig';

const DB_NAME = 'itqan_customization_db';
const DB_VERSION = 1;
const STORE_NAME = 'settings';
const RECORD_KEY = 'site_customization_v1';
const THEME_CACHE_KEY = 'itqan_theme_preset_v1';

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const VALID_THEMES = new Set<ThemePresetId>(THEME_PRESETS.map((t) => t.id));

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('تعذر فتح مخزن التخصيص المحلي.'));
  });
}

function isSafeImageValue(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (val === '' || val === 'HIDDEN') return true;
  return (
    val.startsWith('data:image/png;base64,') ||
    val.startsWith('data:image/jpeg;base64,') ||
    val.startsWith('data:image/webp;base64,') ||
    val.startsWith('/assets/') ||
    val.startsWith('/src/assets/images/') ||
    val.startsWith('./images/') ||
    val.startsWith('/images/')
  );
}

function normalizeOverrideImage(val: unknown): string {
  if (!isSafeImageValue(val)) return '';
  if (val.startsWith('./images/') || val.startsWith('/images/')) return '';
  return val;
}

function sanitizeCustomization(raw: unknown): SiteCustomization {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SITE_CUSTOMIZATION };
  const obj = raw as Record<string, unknown>;
  const pickStr = (key: keyof SiteCustomization, maxLen: number): string => {
    const v = obj[key];
    if (typeof v !== 'string') return String(DEFAULT_SITE_CUSTOMIZATION[key]);
    return v.slice(0, maxLen);
  };

  const themeRaw = obj.theme as ThemePresetId;
  const theme: ThemePresetId = VALID_THEMES.has(themeRaw) ? themeRaw : 'navy';

  const serviceImages: Record<string, string> = {};
  if (obj.serviceImages && typeof obj.serviceImages === 'object') {
    for (const [k, v] of Object.entries(obj.serviceImages as Record<string, unknown>)) {
      if (isSafeImageValue(v) && k.length <= 64) {
        const normalized = normalizeOverrideImage(v);
        if (normalized) serviceImages[k] = normalized;
      }
    }
  }

  const gallery: GalleryPhoto[] = [];
  if (Array.isArray(obj.gallery)) {
    for (const item of obj.gallery.slice(0, 30)) {
      if (!item || typeof item !== 'object') continue;
      const g = item as Record<string, unknown>;
      if (typeof g.id === 'string' && isSafeImageValue(g.dataUrl) && g.dataUrl !== '' && g.dataUrl !== 'HIDDEN') {
        gallery.push({
          id: g.id.slice(0, 64),
          dataUrl: g.dataUrl,
          caption: typeof g.caption === 'string' ? g.caption.slice(0, 120) : '',
          createdAt: typeof g.createdAt === 'number' ? g.createdAt : Date.now(),
        });
      }
    }
  }

  return {
    theme,
    brandName: pickStr('brandName', 50) || DEFAULT_SITE_CUSTOMIZATION.brandName,
    logoDataUrl:
      obj.logoDataUrl === 'HIDDEN'
        ? ''
        : isSafeImageValue(obj.logoDataUrl) && obj.logoDataUrl
          ? obj.logoDataUrl
          : DEFAULT_IMAGES.logo,
    heroLocation: pickStr('heroLocation', 120),
    heroTitle: pickStr('heroTitle', 160),
    heroSubtitle: pickStr('heroSubtitle', 400),
    heroImage: normalizeOverrideImage(obj.heroImage),
    serviceImages,
    galleryTitle: pickStr('galleryTitle', 100),
    gallerySubtitle: pickStr('gallerySubtitle', 240),
    showGallery: typeof obj.showGallery === 'boolean' ? obj.showGallery : true,
    gallery,
    ctaTitle: pickStr('ctaTitle', 140),
    ctaSubtitle: pickStr('ctaSubtitle', 300),
    footerDescription: pickStr('footerDescription', 360),
    contactAddress: pickStr('contactAddress', 140),
    contactHours: pickStr('contactHours', 120),
    contactPhone: pickStr('contactPhone', 40),
    contactEmail: pickStr('contactEmail', 120),
  };
}

export function applyThemeToDocument(theme: ThemePresetId): void {
  if (theme === 'navy') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
  try {
    localStorage.setItem(THEME_CACHE_KEY, theme);
  } catch {
    // Ignore storage quota errors
  }
}

export function applyCachedThemeEarly(): void {
  try {
    const cached = localStorage.getItem(THEME_CACHE_KEY) as ThemePresetId | null;
    if (cached && VALID_THEMES.has(cached)) {
      applyThemeToDocument(cached);
    }
  } catch {
    // Ignore
  }
}

export async function loadSiteCustomization(): Promise<SiteCustomization> {
  try {
    const db = await openDb();
    return await new Promise<SiteCustomization>((resolve) => {
      const tx = db.transaction([STORE_NAME], 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(sanitizeCustomization(req.result));
      };
      req.onerror = () => {
        db.close();
        resolve({ ...DEFAULT_SITE_CUSTOMIZATION });
      };
    });
  } catch {
    return { ...DEFAULT_SITE_CUSTOMIZATION };
  }
}

export async function saveSiteCustomization(next: SiteCustomization): Promise<void> {
  const clean = sanitizeCustomization(next);
  applyThemeToDocument(clean.theme);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_NAME], 'readwrite');
    tx.objectStore(STORE_NAME).put(clean, RECORD_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('تعذر حفظ إعدادات التخصيص.'));
    };
  });
}

export async function resetSiteCustomization(): Promise<SiteCustomization> {
  const fresh: SiteCustomization = {
    ...DEFAULT_SITE_CUSTOMIZATION,
    serviceImages: {},
    gallery: [],
  };
  await saveSiteCustomization(fresh);
  return fresh;
}

export function resolveHeroImageUrl(custom: SiteCustomization): string | null {
  if (custom.heroImage === 'HIDDEN') return null;
  if (custom.heroImage) return custom.heroImage;
  return DEFAULT_IMAGES.hero;
}

export function resolveServiceImageUrl(
  serviceId: string,
  custom: SiteCustomization,
  fallback?: string,
): string | undefined {
  const override = custom.serviceImages[serviceId];
  if (override === 'HIDDEN') return undefined;
  if (override) return override;
  const defaultPath = DEFAULT_IMAGES.services[serviceId] ?? fallback;
  return defaultPath || undefined;
}

export function fileToCompressedDataUrl(
  file: File,
  options: { maxWidth: number; maxHeight: number; preserveAlpha?: boolean } = {
    maxWidth: 1400,
    maxHeight: 1000,
  },
): Promise<string> {
  return new Promise((resolve, reject) => {
    const hasAllowedMime = file.type ? ALLOWED_IMAGE_MIME.has(file.type) : false;
    const hasAllowedExt = /\.(png|jpe?g|webp|gif)$/i.test(file.name);
    if (file.type === 'image/svg+xml' || (!hasAllowedMime && !(file.type === '' && hasAllowedExt))) {
      reject(new Error('يرجى اختيار صورة بصيغة PNG أو JPG أو WEBP أو GIF فقط.'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error('حجم الصورة كبير جدًا (الحد الأقصى 15 ميجابايت).'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      const ratio = Math.min(options.maxWidth / width, options.maxHeight / height, 1);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('تعذر معالجة الصورة في المتصفح.'));
        return;
      }

      const keepPng =
        Boolean(options.preserveAlpha) &&
        (file.type === 'image/png' || file.type === 'image/webp');
      if (!keepPng) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);

      try {
        const dataUrl = keepPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.86);
        resolve(dataUrl);
      } catch {
        reject(new Error('تعذر تحويل الصورة للحفظ.'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('تعذر قراءة ملف الصورة. تأكد من سلامة الملف.'));
    };
    img.src = objectUrl;
  });
}

export function exportCustomizationFile(custom: SiteCustomization): void {
  const payload = JSON.stringify({ app: 'itqan', version: 1, data: custom }, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `itqan-customization-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseCustomizationFile(file: File): Promise<SiteCustomization> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || parsed.app !== 'itqan' || !parsed.data) {
    throw new Error('هذا الملف ليس نسخة تخصيص صالحة لموقع «إتقان».');
  }
  return sanitizeCustomization(parsed.data);
}
