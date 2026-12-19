import heroMainImage from '../assets/images/hero_home_maintenance_1797465987626.jpg';
import serviceAcImage from '../assets/images/service_ac_cooling_1797465987158.jpg';
import servicePlumbingImage from '../assets/images/service_plumbing_modern_1797465987892.jpg';
import serviceElectricalImage from '../assets/images/service_electrical_panel_1797465988620.jpg';
import serviceAppliancesImage from '../assets/images/service_appliances_care_1797465988192.jpg';
import itqanBrandLogo from '../assets/images/itqan_brand_logo_1797682592517.jpg';

/**
 * ============================================================================
 * ملف الإعدادات السريعة لموقع «إتقان» (للتعديل السهل داخل Visual Studio Code)
 * ============================================================================
 * يمكنك تعديل النصوص أو بيانات التواصل هنا مباشرة، أو الأسهل:
 * افتح الموقع في المتصفح → اضغط «لوحة الإدارة» → «تخصيص الموقع والصور»
 * وعدّل الصور والنصوص والألوان بدون كتابة أي كود.
 *
 * جميع الصور الافتراضية موجودة داخل المجلد: public/images/
 * لاستبدال أي صورة من داخل VS Code، استبدل الملف بنفس الاسم:
 *   - 01-hero-main.jpg          ← الصورة الرئيسية في أعلى الصفحة الرئيسية
 *   - 02-service-ac.jpg         ← صورة خدمة «صيانة وتنظيف التكييفات»
 *   - 03-service-plumbing.jpg   ← صورة خدمة «أعمال السباكة وكشف التسريب»
 *   - 04-service-electrical.jpg ← صورة خدمة «صيانة الكهرباء ولوحات التوزيع»
 *   - 05-service-appliances.jpg ← صورة خدمة «إصلاح الأجهزة المنزلية»
 */

export type ThemePresetId = 'navy' | 'emerald' | 'slate' | 'burgundy' | 'cobalt';

export interface ThemePreset {
  id: ThemePresetId;
  label: string;
  swatchClass: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'navy', label: 'كحلي كلاسيكي (الافتراضي)', swatchClass: 'bg-[#0f2942]' },
  { id: 'emerald', label: 'أخضر زمردي', swatchClass: 'bg-[#0d4a3e]' },
  { id: 'slate', label: 'رمادي داكن', swatchClass: 'bg-[#1e293b]' },
  { id: 'burgundy', label: 'عنابي هادئ', swatchClass: 'bg-[#6b1d2f]' },
  { id: 'cobalt', label: 'أزرق ملكي', swatchClass: 'bg-[#1d4ed8]' },
];

export const DEFAULT_IMAGES = {
  logo: itqanBrandLogo,
  hero: heroMainImage,
  heroAlt: 'فني صيانة معتمد يفحص جهاز تكييف منزلي باستخدام جهاز قياس رقمي داخل شقة حديثة',
  services: {
    'ac-maintenance': serviceAcImage,
    'modern-plumbing': servicePlumbingImage,
    'electrical-systems': serviceElectricalImage,
    'home-appliances': serviceAppliancesImage,
    'carpentry-doors': '',
    'painting-finishing': '',
  } as Record<string, string>,
};

export interface GalleryPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  createdAt: number;
}

export interface SiteCustomization {
  theme: ThemePresetId;
  brandName: string;
  logoDataUrl: string;
  heroLocation: string;
  heroTitle: string;
  heroSubtitle: string;
  /** '' = استخدام الصورة الافتراضية، 'HIDDEN' = إخفاء الصورة، data:... = صورة مخصصة */
  heroImage: string;
  /** خريطة صور الخدمات: '' = الافتراضية، 'HIDDEN' = بدون صورة، data:... = صورة مخصصة */
  serviceImages: Record<string, string>;
  galleryTitle: string;
  gallerySubtitle: string;
  showGallery: boolean;
  gallery: GalleryPhoto[];
  ctaTitle: string;
  ctaSubtitle: string;
  footerDescription: string;
  contactAddress: string;
  contactHours: string;
  contactPhone: string;
  contactEmail: string;
}

export const DEFAULT_SITE_CUSTOMIZATION: SiteCustomization = {
  theme: 'navy',
  brandName: 'إتقان',
  logoDataUrl: itqanBrandLogo,
  heroLocation: 'القطامية · التجمع الخامس · القاهرة الجديدة',
  heroTitle: 'صيانة منزلية منظمة، بحجز واضح ومتابعة مباشرة',
  heroSubtitle:
    'اختر الخدمة المطلوبة، حدد الموعد المناسب أو أرسل استفسارك في أقل من دقيقة، وتابع تأكيد الإدارة واسم الفني المخصص لطلبك دون مكالمات متكررة.',
  heroImage: '',
  serviceImages: {},
  galleryTitle: 'معرض أعمالنا وصور من الموقع',
  gallerySubtitle: 'أضف صورًا حقيقية لفريقك أو أعمال الصيانة أو الشهادات من خلال لوحة التخصيص.',
  showGallery: true,
  gallery: [],
  ctaTitle: 'هل لديك عطل أو استفسار عن تكلفة الصيانة؟',
  ctaSubtitle:
    'أرسل تفاصيل طلبك الآن لتحصل على رمز تتبع فوري ورد رسمي من الإدارة خلال ساعة العمل.',
  footerDescription:
    'بوابة إلكترونية محلية لتنظيم حجوزات واستفسارات الصيانة المنزلية في القطامية والقاهرة الجديدة، بأسعار كشف معلنة ومتابعة فورية مع فريق الإدارة.',
  contactAddress: 'القطامية · التجمع الخامس · القاهرة الجديدة',
  contactHours: 'السبت إلى الخميس · 9:00 صباحًا – 9:00 مساءً',
  contactPhone: '+20 100 450 2890',
  contactEmail: 'support@itqan-services.eg',
};
