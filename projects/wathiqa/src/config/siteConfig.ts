/**
 * ============================================================================
 * ملف الإعدادات السريعة لنظام «وثيقة» (للتعديل السهل داخل Visual Studio Code)
 * ============================================================================
 * يمكنك تعديل النصوص الافتراضية هنا مباشرة، أو الأسهل:
 * افتح النظام في المتصفح → اضغط «تخصيص النظام والصور» من القائمة الجانبية
 * وعدّل الصور والشعار والنصوص والألوان بدون كتابة أي كود.
 *
 * جميع الصور الافتراضية موجودة داخل المجلد: public/images/
 * لاستبدال أي صورة من داخل VS Code، استبدل الملف بنفس الاسم:
 *   - 01-main-banner.jpg ← الصورة الترحيبية الرئيسية (وتظهر أعلى الأرشيف عند تفعيلها)
 *   - 02-upload-side.jpg ← الصورة الجانبية في صفحة «رفع مستند»
 */

export type ThemePresetId = 'emerald' | 'navy' | 'slate' | 'olive' | 'indigo';

export interface ThemePreset {
  id: ThemePresetId;
  label: string;
  swatchClass: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'emerald', label: 'أخضر زمردي (الافتراضي)', swatchClass: 'bg-[#0d4a3e]' },
  { id: 'navy', label: 'كحلي مؤسسي', swatchClass: 'bg-[#0f2942]' },
  { id: 'slate', label: 'رمادي داكن', swatchClass: 'bg-[#1e293b]' },
  { id: 'olive', label: 'زيتوني هادئ', swatchClass: 'bg-[#3f4f28]' },
  { id: 'indigo', label: 'نيلي رسمي', swatchClass: 'bg-[#312e81]' },
];

export const DEFAULT_IMAGES = {
  mainBanner: './images/01-main-banner.jpg',
  uploadSide: './images/02-upload-side.jpg',
};

export interface GalleryPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  createdAt: number;
}

export interface WathiqaCustomization {
  theme: ThemePresetId;
  brandName: string;
  brandSubtitle: string;
  companyName: string;
  logoDataUrl: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  /** '' = الافتراضية، 'HIDDEN' = مخفية، data:... = صورة مخصصة */
  mainBannerImage: string;
  /** إظهار البانر دائمًا أعلى سجل المستندات حتى بعد رفع الملفات */
  showBannerAboveDocs: boolean;
  /** '' = الافتراضية، 'HIDDEN' = مخفية، data:... = صورة مخصصة */
  uploadSideImage: string;
  galleryTitle: string;
  gallery: GalleryPhoto[];
}

export const DEFAULT_WATHIQA_CUSTOMIZATION: WathiqaCustomization = {
  theme: 'emerald',
  brandName: 'وثيقة',
  brandSubtitle: 'الأرشفة الإلكترونية',
  companyName: '',
  logoDataUrl: '',
  welcomeTitle: 'الأرشيف الإلكتروني جاهز للبدء',
  welcomeSubtitle:
    'ارفع الفواتير والعقود والمراسلات الرسمية بصيغة PDF أو صور، وصنّفها بالتاريخ والقسم واسم العميل مع تتبع كامل للإصدارات والصلاحيات.',
  mainBannerImage: '',
  showBannerAboveDocs: false,
  uploadSideImage: '',
  galleryTitle: 'معرض صور المكتب',
  gallery: [],
};
