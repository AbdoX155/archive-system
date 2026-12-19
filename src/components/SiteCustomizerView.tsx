import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Palette,
  RotateCcw,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_IMAGES,
  THEME_PRESETS,
  type GalleryPhoto,
  type SiteCustomization,
} from '../config/siteConfig';
import { DEFAULT_SERVICES } from '../data/services';
import {
  exportCustomizationFile,
  fileToCompressedDataUrl,
  parseCustomizationFile,
  resetSiteCustomization,
  resolveHeroImageUrl,
  resolveServiceImageUrl,
  saveSiteCustomization,
} from '../lib/siteCustomization';
import { SafeImage } from './SafeImage';

interface SiteCustomizerViewProps {
  customization: SiteCustomization;
  onChange: (next: SiteCustomization) => void;
  onBackHome: () => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

type CustomizerTab = 'media' | 'texts' | 'theme';

export function SiteCustomizerView({
  customization,
  onChange,
  onBackHome,
  onNotify,
}: SiteCustomizerViewProps) {
  const [tab, setTab] = useState<CustomizerTab>('media');
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const heroInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const serviceInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const commit = async (next: SiteCustomization, message?: string) => {
    onChange(next);
    try {
      await saveSiteCustomization(next);
      if (message) onNotify(message, 'success');
    } catch {
      onNotify('تعذر حفظ التعديل في المتصفح.', 'error');
    }
  };

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusySlot('logo');
    try {
      const dataUrl = await fileToCompressedDataUrl(file, {
        maxWidth: 400,
        maxHeight: 160,
        preserveAlpha: true,
      });
      await commit({ ...customization, logoDataUrl: dataUrl }, 'تم تحديث شعار الموقع.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر رفع الشعار.', 'error');
    } finally {
      setBusySlot(null);
    }
  };

  const handleUploadHero = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusySlot('hero');
    try {
      const dataUrl = await fileToCompressedDataUrl(file, {
        maxWidth: 1600,
        maxHeight: 1100,
      });
      await commit({ ...customization, heroImage: dataUrl }, 'تم تغيير الصورة الرئيسية للموقع.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    } finally {
      setBusySlot(null);
    }
  };

  const handleUploadServiceImage = async (serviceId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusySlot(serviceId);
    try {
      const dataUrl = await fileToCompressedDataUrl(file, {
        maxWidth: 1200,
        maxHeight: 900,
      });
      await commit(
        {
          ...customization,
          serviceImages: { ...customization.serviceImages, [serviceId]: dataUrl },
        },
        'تم تحديث صورة الخدمة بنجاح.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    } finally {
      setBusySlot(null);
    }
  };

  const handleAddGalleryPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = Math.max(0, 30 - customization.gallery.length);
    if (remaining === 0) {
      onNotify('وصلت للحد الأقصى (30 صورة في المعرض). احذف صورة أولاً للإضافة.', 'info');
      return;
    }

    setBusySlot('gallery');
    const added: GalleryPhoto[] = [];
    try {
      for (const file of files.slice(0, remaining)) {
        const dataUrl = await fileToCompressedDataUrl(file, {
          maxWidth: 1280,
          maxHeight: 960,
        });
        added.push({
          id: `gal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          dataUrl,
          caption: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80),
          createdAt: Date.now(),
        });
      }
      if (added.length > 0) {
        await commit(
          {
            ...customization,
            showGallery: true,
            gallery: [...added, ...customization.gallery],
          },
          `تمت إضافة ${added.length} صورة إلى معرض الأعمال.`,
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر رفع بعض الصور.', 'error');
    } finally {
      setBusySlot(null);
    }
  };

  const handleUpdateCaption = (id: string, caption: string) => {
    const nextGallery = customization.gallery.map((g) => (g.id === id ? { ...g, caption } : g));
    onChange({ ...customization, gallery: nextGallery });
  };

  const handleSaveCaptionBlur = async () => {
    await commit(customization);
  };

  const handleMoveGallery = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= customization.gallery.length) return;
    const nextGallery = [...customization.gallery];
    const [item] = nextGallery.splice(index, 1);
    nextGallery.splice(target, 0, item);
    await commit({ ...customization, gallery: nextGallery });
  };

  const handleDeleteGallery = async (id: string) => {
    await commit(
      { ...customization, gallery: customization.gallery.filter((g) => g.id !== id) },
      'تم حذف الصورة من المعرض.',
    );
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = await parseCustomizationFile(file);
      await commit(imported, 'تم استيراد التعديلات والصور بنجاح.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ملف التخصيص غير صالح.', 'error');
    }
  };

  const handleResetAll = async () => {
    const fresh = await resetSiteCustomization();
    onChange(fresh);
    setConfirmReset(false);
    onNotify('تمت استعادة الصور والنصوص والألوان الافتراضية للموقع.', 'info');
  };

  const updateText = (field: keyof SiteCustomization, value: string) => {
    onChange({ ...customization, [field]: value });
  };

  const heroPreview = resolveHeroImageUrl(customization);
  const heroIsHidden = customization.heroImage === 'HIDDEN';
  const heroIsCustom = Boolean(customization.heroImage && customization.heroImage !== 'HIDDEN');

  return (
    <div className="space-y-6">
      {/* Intro & Live Preview Action */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            تخصيص الموقع والصور (لوحة التعديل المرئي)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
            أضف صورك، غيّر أو احذف أي صورة، وعدّل النصوص والألوان مباشرة — كل تعديل يظهر فورًا في
            الموقع ويُحفظ تلقائيًا داخل متصفحك.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
        >
          <Eye className="w-4 h-4" />
          <span>معاينة الموقع الآن</span>
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full w-fit">
        {(
          [
            { id: 'media', label: 'الصور ومعرض الأعمال', icon: ImagePlus },
            { id: 'texts', label: 'النصوص وبيانات التواصل', icon: Type },
            { id: 'theme', label: 'الألوان وحفظ نسخة', icon: Palette },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MEDIA & IMAGES */}
      {tab === 'media' && (
        <div className="space-y-6">
          {/* Logo + Hero */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Hero Image Card */}
            <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    1. الصورة الرئيسية للموقع
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    تظهر في: أعلى الصفحة الرئيسية · الملف في VS Code:{' '}
                    <span className="font-mono text-slate-700" dir="ltr">
                      public/images/01-hero-main.jpg
                    </span>
                  </p>
                </div>
                <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                  الأفضل: أفقية 16:9
                </span>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-100 aspect-[16/9] max-h-72 overflow-hidden flex items-center justify-center">
                {heroPreview ? (
                  <SafeImage
                    src={heroPreview}
                    alt="الصورة الرئيسية الحالية"
                    fallbackTitle="الصورة الرئيسية"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-6 text-slate-500">
                    <EyeOff className="w-6 h-6 mx-auto mb-2" />
                    <p className="text-xs font-medium">
                      تم إخفاء الصورة الرئيسية — سيظهر القسم العلوي كنص منسّق فقط.
                    </p>
                  </div>
                )}
              </div>

              <input
                ref={heroInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleUploadHero}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busySlot === 'hero'}
                  onClick={() => heroInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{busySlot === 'hero' ? 'جاري الرفع...' : 'تغيير الصورة من جهازك'}</span>
                </button>
                {!heroIsHidden && (
                  <button
                    type="button"
                    onClick={() =>
                      void commit(
                        { ...customization, heroImage: 'HIDDEN' },
                        'تم إخفاء الصورة الرئيسية.',
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>إزالة الصورة</span>
                  </button>
                )}
                {(heroIsCustom || heroIsHidden) && (
                  <button
                    type="button"
                    onClick={() =>
                      void commit(
                        { ...customization, heroImage: '' },
                        'تمت استعادة الصورة الرئيسية الأصلية.',
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>استعادة الأصلية</span>
                  </button>
                )}
              </div>
            </section>

            {/* Logo Card */}
            <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  2. شعار الموقع (Logo)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  يظهر في: الشريط العلوي والتذييل بجوار اسم الموقع (اختياري).
                </p>

                <div className="mt-4 h-36 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center p-4">
                  {customization.logoDataUrl ? (
                    <img
                      src={customization.logoDataUrl}
                      alt="شعار الموقع"
                      className="max-h-24 max-w-full object-contain"
                    />
                  ) : (
                    <p className="font-display text-2xl font-bold text-slate-400">
                      {customization.brandName}
                    </p>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  الأفضل صورة PNG بخلفية شفافة. في حال عدم الرفع يُعرض اسم الموقع النصي فقط.
                </p>
              </div>

              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadLogo}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busySlot === 'logo'}
                  onClick={() => logoInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{busySlot === 'logo' ? 'جاري الرفع...' : 'رفع شعار'}</span>
                </button>
                {customization.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      void commit({ ...customization, logoDataUrl: '' }, 'تم حذف الشعار.')
                    }
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                )}
              </div>
            </section>
          </div>

          {/* 6 Service Images */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                3. صور الخدمات (الـ 6 بطاقات في الصفحة الرئيسية)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                يمكنك إضافة صورة لأي خدمة (بما فيها النجارة والنقاشة) أو حذف صورتها لتظهر كبطاقة نصية
                نظيفة.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {DEFAULT_SERVICES.map((svc) => {
                const resolved = resolveServiceImageUrl(svc.id, customization, svc.imageUrl);
                const override = customization.serviceImages[svc.id];
                const defaultPath = DEFAULT_IMAGES.services[svc.id] ?? '';
                const hasDefault = Boolean(defaultPath);
                const isModified = Boolean(override);

                return (
                  <div
                    key={svc.id}
                    className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 flex flex-col"
                  >
                    <div className="aspect-[16/10] bg-slate-100 overflow-hidden flex items-center justify-center">
                      {resolved ? (
                        <SafeImage
                          src={resolved}
                          alt={svc.title}
                          fallbackTitle={svc.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs text-slate-500 px-3 text-center">
                          بدون صورة (بطاقة نصية)
                        </span>
                      )}
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {svc.code}. {svc.title}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {hasDefault ? (
                            <span className="font-mono" dir="ltr">
                              public/{defaultPath.replace('./', '')}
                            </span>
                          ) : (
                            'لا توجد صورة افتراضية — ارفع صورتك'
                          )}
                        </p>
                      </div>
                      <input
                        ref={(el) => {
                          serviceInputRefs.current[svc.id] = el;
                        }}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => void handleUploadServiceImage(svc.id, e)}
                        className="hidden"
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busySlot === svc.id}
                          onClick={() => serviceInputRefs.current[svc.id]?.click()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-brand rounded-md hover:bg-brand-hover disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Upload className="w-3 h-3" />
                          <span>
                            {busySlot === svc.id ? 'رفع...' : resolved ? 'تغيير' : 'إضافة صورة'}
                          </span>
                        </button>
                        {resolved && (
                          <button
                            type="button"
                            onClick={() =>
                              void commit(
                                {
                                  ...customization,
                                  serviceImages: {
                                    ...customization.serviceImages,
                                    [svc.id]: hasDefault ? 'HIDDEN' : '',
                                  },
                                },
                                `تمت إزالة صورة «${svc.title}».`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-red-700 border border-red-200 bg-white rounded-md hover:bg-red-50 whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>إزالة</span>
                          </button>
                        )}
                        {isModified && hasDefault && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextMap = { ...customization.serviceImages };
                              delete nextMap[svc.id];
                              void commit(
                                { ...customization, serviceImages: nextMap },
                                `تمت استعادة صورة «${svc.title}» الأصلية.`,
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-600 border border-slate-200 bg-white rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>الأصلية</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Photo Gallery Manager */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  4. معرض الأعمال والصور الإضافية ({customization.gallery.length} / 30)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  تظهر في: قسم «معرض أعمالنا» أسفل دليل الخدمات في الصفحة الرئيسية (يمكنك رفع عدة صور
                  معًا).
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customization.showGallery}
                    onChange={(e) =>
                      void commit({ ...customization, showGallery: e.target.checked })
                    }
                    className="w-4 h-4 accent-brand"
                  />
                  <span>إظهار القسم</span>
                </label>
                <input
                  ref={galleryInputRef}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAddGalleryPhotos}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={busySlot === 'gallery'}
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{busySlot === 'gallery' ? 'جاري الإضافة...' : 'إضافة صور للمعرض'}</span>
                </button>
              </div>
            </div>

            {customization.gallery.length === 0 ? (
              <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center bg-slate-50/70">
                <ImagePlus className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-800">لم تُضف صورًا في المعرض بعد</p>
                <p className="text-xs text-slate-500 mt-1">
                  اضغط «إضافة صور للمعرض» لاختيار صورة أو أكثر من جهازك (يظل القسم مخفيًا في الصفحة
                  الرئيسية طالما هو فارغ).
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {customization.gallery.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption || `صورة ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3 space-y-2.5">
                      <input
                        type="text"
                        value={photo.caption}
                        maxLength={120}
                        onChange={(e) => handleUpdateCaption(photo.id, e.target.value)}
                        onBlur={() => void handleSaveCaptionBlur()}
                        placeholder="وصف قصير للصورة (اختياري)..."
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-brand"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void handleMoveGallery(idx, -1)}
                            aria-label="تحريك لليمين"
                            className="p-1.5 text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === customization.gallery.length - 1}
                            onClick={() => void handleMoveGallery(idx, 1)}
                            aria-label="تحريك لليسار"
                            className="p-1.5 text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteGallery(photo.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: TEXTS & CONTACT */}
      {tab === 'texts' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                تعديل النصوص وبيانات التواصل
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                بعد التعديل اضغط «حفظ النصوص» لتثبيتها في الموقع.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void commit(customization, 'تم حفظ جميع النصوص بنجاح.')}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Check className="w-4 h-4" />
              <span>حفظ النصوص</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                اسم الموقع / العلامة
              </label>
              <input
                type="text"
                maxLength={50}
                value={customization.brandName}
                onChange={(e) => updateText('brandName', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                سطر المناطق أعلى العنوان الرئيسي
              </label>
              <input
                type="text"
                maxLength={120}
                value={customization.heroLocation}
                onChange={(e) => updateText('heroLocation', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                العنوان الرئيسي الكبير (أعلى الصفحة)
              </label>
              <input
                type="text"
                maxLength={160}
                value={customization.heroTitle}
                onChange={(e) => updateText('heroTitle', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                النص التعريفي أسفل العنوان
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={customization.heroSubtitle}
                onChange={(e) => updateText('heroSubtitle', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                عنوان قسم معرض الأعمال
              </label>
              <input
                type="text"
                maxLength={100}
                value={customization.galleryTitle}
                onChange={(e) => updateText('galleryTitle', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                وصف قسم معرض الأعمال
              </label>
              <input
                type="text"
                maxLength={240}
                value={customization.gallerySubtitle}
                onChange={(e) => updateText('gallerySubtitle', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                رقم الهاتف
              </label>
              <input
                type="text"
                dir="ltr"
                maxLength={40}
                value={customization.contactPhone}
                onChange={(e) => updateText('contactPhone', e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg text-right focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                dir="ltr"
                maxLength={120}
                value={customization.contactEmail}
                onChange={(e) => updateText('contactEmail', e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg text-right focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                العنوان / نطاق التغطية
              </label>
              <input
                type="text"
                maxLength={140}
                value={customization.contactAddress}
                onChange={(e) => updateText('contactAddress', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ساعات العمل
              </label>
              <input
                type="text"
                maxLength={120}
                value={customization.contactHours}
                onChange={(e) => updateText('contactHours', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                وصف الموقع في التذييل (أسفل الصفحة)
              </label>
              <textarea
                rows={2}
                maxLength={360}
                value={customization.footerDescription}
                onChange={(e) => updateText('footerDescription', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: THEME & BACKUP */}
      {tab === 'theme' && (
        <div className="space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                اللون الأساسي للموقع
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                اختر اللون المناسب لهويتك — يتغير لون الأزرار والشريط الجانبي فورًا.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {THEME_PRESETS.map((preset) => {
                const active = customization.theme === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      void commit(
                        { ...customization, theme: preset.id },
                        `تم تغيير اللون إلى «${preset.label}».`,
                      )
                    }
                    className={`flex items-center gap-3 p-3 rounded-xl border text-right transition-colors ${
                      active
                        ? 'border-brand bg-brand-soft'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-lg shrink-0 ${preset.swatchClass}`} />
                    <span className="text-xs font-semibold text-slate-900 leading-snug">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                حفظ ونقل تعديلاتك (JSON)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                بما أن الصور والتعديلات تُحفظ داخل متصفحك الحالي، يمكنك تصديرها في ملف واحد واستيرادها
                على أي جهاز أو متصفح آخر أثناء المناقشة.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  exportCustomizationFile(customization);
                  onNotify('تم تنزيل ملف التعديلات والصور.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير التعديلات والصور</span>
              </button>

              <input
                ref={importInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>استيراد ملف تعديلات</span>
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استعادة كل الإعدادات الأصلية</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleResetAll()}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 whitespace-nowrap shrink-0"
                  >
                    تأكيد الاستعادة
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
