import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  ImageOff,
  ImagePlus,
  Lock,
  Palette,
  RotateCcw,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  THEME_PRESETS,
  type GalleryPhoto,
  type WathiqaCustomization,
} from '../config/siteConfig';
import {
  exportCustomizationFile,
  fileToCompressedDataUrl,
  parseCustomizationFile,
  resetWathiqaCustomization,
  resolveMainBannerUrl,
  resolveUploadSideUrl,
  saveWathiqaCustomization,
} from '../lib/siteCustomization';
import type { WorkspaceUser } from '../types';

interface SiteCustomizerViewProps {
  customization: WathiqaCustomization;
  activeUser: WorkspaceUser;
  hasAdminAccount: boolean;
  onChange: (next: WathiqaCustomization) => void;
  onSwitchToAdmin: () => void;
  onBackDocs: () => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

type CustomizerTab = 'media' | 'texts' | 'theme';

const MAX_GALLERY_PHOTOS = 30;

export function SiteCustomizerView({
  customization,
  activeUser,
  hasAdminAccount,
  onChange,
  onSwitchToAdmin,
  onBackDocs,
  onToast,
}: SiteCustomizerViewProps) {
  const [tab, setTab] = useState<CustomizerTab>('media');
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const uploadSideInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  if (activeUser.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center mt-8">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900 mb-2">
          تخصيص النظام والصور متاح لمدير النظام
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          الحساب النشط حاليًا ({activeUser.name}) ليس مدير نظام. بدّل الحساب إلى مدير النظام بضغطة
          واحدة لتتمكن من تغيير الصور والشعار والألوان.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {hasAdminAccount && (
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover whitespace-nowrap shrink-0"
            >
              التبديل إلى حساب مدير النظام
            </button>
          )}
          <button
            type="button"
            onClick={onBackDocs}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            العودة إلى المستندات
          </button>
        </div>
      </div>
    );
  }

  const commit = async (next: WathiqaCustomization, message?: string) => {
    onChange(next);
    try {
      await saveWathiqaCustomization(next);
      if (message) onToast(message, 'success');
    } catch {
      onToast('تعذر حفظ التعديل داخل المتصفح.', 'error');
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
      await commit({ ...customization, logoDataUrl: dataUrl }, 'تم تحديث شعار النظام.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر رفع الشعار.', 'error');
    } finally {
      setBusySlot(null);
    }
  };

  const handleUploadBanner = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusySlot('banner');
    try {
      const dataUrl = await fileToCompressedDataUrl(file, {
        maxWidth: 1600,
        maxHeight: 900,
      });
      await commit(
        { ...customization, mainBannerImage: dataUrl },
        'تم تغيير الصورة الترحيبية الرئيسية.',
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    } finally {
      setBusySlot(null);
    }
  };

  const handleUploadSide = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusySlot('uploadSide');
    try {
      const dataUrl = await fileToCompressedDataUrl(file, {
        maxWidth: 1200,
        maxHeight: 900,
      });
      await commit(
        { ...customization, uploadSideImage: dataUrl },
        'تم تغيير الصورة الجانبية لصفحة الرفع.',
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    } finally {
      setBusySlot(null);
    }
  };

  const handleAddGalleryPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = MAX_GALLERY_PHOTOS - customization.gallery.length;
    if (remaining <= 0) {
      onToast(`وصل المعرض للحد الأقصى (${MAX_GALLERY_PHOTOS} صورة).`, 'info');
      return;
    }

    setBusySlot('gallery');
    const added: GalleryPhoto[] = [];
    for (const file of files.slice(0, remaining)) {
      try {
        const dataUrl = await fileToCompressedDataUrl(file, {
          maxWidth: 1400,
          maxHeight: 1000,
        });
        added.push({
          id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          caption: '',
          createdAt: Date.now(),
        });
      } catch {
        // Skip invalid files silently and report count below
      }
    }
    setBusySlot(null);

    if (added.length === 0) {
      onToast('تعذر إضافة الصور المختارة. استخدم صيغ PNG أو JPG أو WEBP.', 'error');
      return;
    }

    await commit(
      { ...customization, gallery: [...customization.gallery, ...added] },
      added.length === 1 ? 'تمت إضافة صورة واحدة إلى المعرض.' : `تمت إضافة ${added.length} صور إلى المعرض.`,
    );
  };

  const handleUpdateCaption = (id: string, caption: string) => {
    const nextGallery = customization.gallery.map((p) => (p.id === id ? { ...p, caption } : p));
    void commit({ ...customization, gallery: nextGallery });
  };

  const handleMovePhoto = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= customization.gallery.length) return;
    const next = [...customization.gallery];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    void commit({ ...customization, gallery: next });
  };

  const handleDeletePhoto = (id: string) => {
    const next = customization.gallery.filter((p) => p.id !== id);
    void commit({ ...customization, gallery: next }, 'تم حذف الصورة من المعرض.');
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await parseCustomizationFile(file);
      await commit(parsed, 'تم استيراد ملف التخصيص بنجاح.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر قراءة ملف النسخة الاحتياطية.', 'error');
    }
  };

  const handleResetAll = async () => {
    const fresh = await resetWathiqaCustomization();
    onChange(fresh);
    setConfirmReset(false);
    onToast('تمت استعادة الصور والنصوص والألوان الافتراضية.', 'info');
  };

  const mainBannerUrl = resolveMainBannerUrl(customization);
  const uploadSideUrl = resolveUploadSideUrl(customization);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            تخصيص صور ونصوص ومظهر النظام
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            بدّل أي صورة أو أضف شعار مكتبك وصور المعرض مباشرة بدون كود. تُحفظ جميع التعديلات محليًا
            في المتصفح.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackDocs}
          className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover whitespace-nowrap shrink-0"
        >
          معاينة سجل المستندات
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="أقسام التخصيص"
        className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'media'}
          onClick={() => setTab('media')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            tab === 'media'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ImagePlus className="w-4 h-4" />
          <span>الصور والمعرض</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'texts'}
          onClick={() => setTab('texts')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            tab === 'texts'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Type className="w-4 h-4" />
          <span>النصوص والهوية</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'theme'}
          onClick={() => setTab('theme')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            tab === 'theme'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>الألوان وحفظ نسخة</span>
        </button>
      </div>

      {/* TAB 1: MEDIA */}
      {tab === 'media' && (
        <div className="space-y-6">
          {/* Logo */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl border border-slate-200 bg-brand flex items-center justify-center overflow-hidden shrink-0 p-2">
                  {customization.logoDataUrl ? (
                    <img
                      src={customization.logoDataUrl}
                      alt="شعار النظام"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <span className="font-display text-lg font-bold text-white">
                      {customization.brandName}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    شعار المكتب أو الشركة (اختياري)
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    تظهر في: أعلى القائمة الجانبية بجانب اسم النظام.
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    يُفضل صورة PNG بخلفية شفافة أو مربع واضح.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadLogo}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={busySlot === 'logo'}
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{busySlot === 'logo' ? 'جارٍ الرفع...' : 'رفع / تغيير'}</span>
                </button>
                {customization.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      void commit({ ...customization, logoDataUrl: '' }, 'تمت إزالة الشعار.')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>إزالة</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Main 2 images */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Main Banner */}
            <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-slate-100 border-b border-slate-200 flex items-center justify-center overflow-hidden">
                {mainBannerUrl ? (
                  <img
                    src={mainBannerUrl}
                    alt="البانر الترحيبي"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center text-slate-400 p-4">
                    <ImageOff className="w-8 h-8 mx-auto mb-1.5" />
                    <p className="text-xs">الصورة مخفية حاليًا</p>
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    الصورة الترحيبية الرئيسية
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    تظهر في: الشاشة الترحيبية وأعلى سجل المستندات.
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    ملف VS Code:{' '}
                    <span dir="ltr" className="font-mono text-slate-700">
                      public/images/01-main-banner.jpg
                    </span>
                  </p>
                  <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customization.showBannerAboveDocs}
                      onChange={(e) =>
                        void commit({
                          ...customization,
                          showBannerAboveDocs: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-brand"
                    />
                    <span>إظهار البانر دائمًا أعلى سجل المستندات حتى بعد رفع الملفات</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleUploadBanner}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={busySlot === 'banner'}
                    onClick={() => bannerInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{busySlot === 'banner' ? 'جارٍ الرفع...' : 'تغيير / رفع'}</span>
                  </button>
                  {customization.mainBannerImage !== 'HIDDEN' && (
                    <button
                      type="button"
                      onClick={() =>
                        void commit(
                          { ...customization, mainBannerImage: 'HIDDEN' },
                          'تم إخفاء الصورة الترحيبية.',
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                    >
                      إزالة
                    </button>
                  )}
                  {customization.mainBannerImage !== '' && (
                    <button
                      type="button"
                      onClick={() =>
                        void commit(
                          { ...customization, mainBannerImage: '' },
                          'تمت استعادة الصورة الترحيبية الأصلية.',
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة الأصلية</span>
                    </button>
                  )}
                </div>
              </div>
            </article>

            {/* Upload Side */}
            <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-slate-100 border-b border-slate-200 flex items-center justify-center overflow-hidden">
                {uploadSideUrl ? (
                  <img
                    src={uploadSideUrl}
                    alt="صورة صفحة رفع المستندات"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center text-slate-400 p-4">
                    <ImageOff className="w-8 h-8 mx-auto mb-1.5" />
                    <p className="text-xs">الصورة مخفية حاليًا</p>
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    الصورة الجانبية لصفحة الرفع
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    تظهر في: صفحة «رفع مستند» أعلى بطاقة إرشادات الأرشفة.
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    ملف VS Code:{' '}
                    <span dir="ltr" className="font-mono text-slate-700">
                      public/images/02-upload-side.jpg
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <input
                    ref={uploadSideInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleUploadSide}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={busySlot === 'uploadSide'}
                    onClick={() => uploadSideInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{busySlot === 'uploadSide' ? 'جارٍ الرفع...' : 'تغيير / رفع'}</span>
                  </button>
                  {customization.uploadSideImage !== 'HIDDEN' && (
                    <button
                      type="button"
                      onClick={() =>
                        void commit(
                          { ...customization, uploadSideImage: 'HIDDEN' },
                          'تم إخفاء صورة صفحة الرفع.',
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                    >
                      إزالة
                    </button>
                  )}
                  {customization.uploadSideImage !== '' && (
                    <button
                      type="button"
                      onClick={() =>
                        void commit(
                          { ...customization, uploadSideImage: '' },
                          'تمت استعادة صورة صفحة الرفع الأصلية.',
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة الأصلية</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          </div>

          {/* Office Gallery */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  معرض صور المكتب ({customization.gallery.length} / {MAX_GALLERY_PHOTOS})
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  تظهر في: أسفل سجل المستندات بمجرد إضافة صورة واحدة على الأقل (يمكنك تحديد عدة صور
                  معًا).
                </p>
              </div>
              <div className="shrink-0">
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>{busySlot === 'gallery' ? 'جارٍ الإضافة...' : 'إضافة صور للمعرض'}</span>
                </button>
              </div>
            </div>

            {customization.gallery.length === 0 ? (
              <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-xs sm:text-sm text-slate-500">
                لم تُضف أي صور بعد. اضغط «إضافة صور للمعرض» لعرض صور مكتبك أو نماذج الأرشيف أو فريق
                العمل.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {customization.gallery.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="border border-slate-200 rounded-xl overflow-hidden flex flex-col bg-slate-50"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.caption || `صورة ${idx + 1}`}
                      className="w-full aspect-[4/3] object-cover bg-slate-200"
                    />
                    <div className="p-3 space-y-2.5 bg-white">
                      <input
                        type="text"
                        value={photo.caption}
                        maxLength={120}
                        onChange={(e) => handleUpdateCaption(photo.id, e.target.value)}
                        placeholder="وصف مختصر للصورة (اختياري)..."
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-brand"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMovePhoto(idx, -1)}
                            aria-label="تقديم الصورة"
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === customization.gallery.length - 1}
                            onClick={() => handleMovePhoto(idx, 1)}
                            aria-label="تأخير الصورة"
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePhoto(photo.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800"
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

      {/* TAB 2: TEXTS */}
      {tab === 'texts' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="w-brand">
                اسم النظام (في القائمة الجانبية والأعلى)
              </label>
              <input
                id="w-brand"
                type="text"
                maxLength={50}
                value={customization.brandName}
                onChange={(e) => void commit({ ...customization, brandName: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="w-sub">
                الوصف القصير أسفل الاسم
              </label>
              <input
                id="w-sub"
                type="text"
                maxLength={60}
                value={customization.brandSubtitle}
                onChange={(e) => void commit({ ...customization, brandSubtitle: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="w-co">
                اسم الشركة أو المكتب (اختياري — يظهر في الشريط العلوي)
              </label>
              <input
                id="w-co"
                type="text"
                maxLength={80}
                value={customization.companyName}
                onChange={(e) => void commit({ ...customization, companyName: e.target.value })}
                placeholder="مثال: مكتب النور للمحاسبة والمراجعة"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="w-wt">
                عنوان الشاشة الترحيبية / البانر
              </label>
              <input
                id="w-wt"
                type="text"
                maxLength={140}
                value={customization.welcomeTitle}
                onChange={(e) => void commit({ ...customization, welcomeTitle: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="w-ws">
                النص الترحيبي أسفل العنوان
              </label>
              <textarea
                id="w-ws"
                rows={3}
                maxLength={360}
                value={customization.welcomeSubtitle}
                onChange={(e) => void commit({ ...customization, welcomeSubtitle: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="w-gt">
                عنوان معرض صور المكتب
              </label>
              <input
                id="w-gt"
                type="text"
                maxLength={100}
                value={customization.galleryTitle}
                onChange={(e) => void commit({ ...customization, galleryTitle: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">تُحفظ النصوص تلقائيًا بمجرد الكتابة.</p>
        </section>
      )}

      {/* TAB 3: THEME & BACKUP */}
      {tab === 'theme' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h3 className="font-display text-base font-bold text-slate-900 mb-1">
              اللون الرئيسي للنظام
            </h3>
            <p className="text-xs text-slate-600 mb-4">
              اختر اللون المناسب لهوية مشروعك؛ يتغير لون القائمة الجانبية والأزرار فورًا.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {THEME_PRESETS.map((preset) => {
                const active = customization.theme === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      void commit(
                        { ...customization, theme: preset.id },
                        `تم تطبيق لون «${preset.label}».`,
                      )
                    }
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-right transition-colors ${
                      active
                        ? 'border-brand bg-brand-soft'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-lg shrink-0 ${preset.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span className="text-xs sm:text-sm font-semibold text-slate-900">
                        {preset.label}
                      </span>
                    </span>
                    {active && <Check className="w-4 h-4 text-brand shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 mb-1">
                حفظ أو نقل التعديلات (ملف JSON)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                لأن الصور والتعديلات تُحفظ داخل المتصفح الحالي، يمكنك تصدير نسخة احتياطية كملف واحد
                واستيرادها على أي جهاز آخر وقت المناقشة.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  exportCustomizationFile(customization);
                  onToast('تم تنزيل ملف التخصيص الاحتياطي.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover"
              >
                <Download className="w-4 h-4" />
                <span>تصدير نسخة احتياطية</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJson}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                <Upload className="w-4 h-4" />
                <span>استيراد نسخة محفوظة</span>
              </button>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                إعادة جميع الصور والنصوص والألوان إلى حالتها الأصلية (لا يحذف المستندات المؤرشفة).
              </p>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleResetAll()}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800"
                  >
                    تأكيد الاستعادة
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    إلغاء
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استعادة الإعدادات الافتراضية</span>
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
