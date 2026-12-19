import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ImagePlus, X } from 'lucide-react';
import {
  CLIENT_TESTIMONIALS,
  HERO_IMAGE,
  KEY_METRICS,
} from '../data/services';
import type { GalleryPhoto, SiteCustomization } from '../config/siteConfig';
import { resolveHeroImageUrl } from '../lib/siteCustomization';
import {
  CATEGORY_LABELS,
  type RequestType,
  type ServiceCategory,
  type ServiceItem,
} from '../types';
import { formatCurrencyEGP } from '../lib/validation';
import { SafeImage } from './SafeImage';

interface HomeViewProps {
  services: ServiceItem[];
  customization: SiteCustomization;
  onStartRequest: (serviceId?: string, type?: RequestType) => void;
  onGoTrack: () => void;
  onOpenCustomizer: () => void;
}

const FILTER_OPTIONS: { value: 'all' | ServiceCategory; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'ac', label: CATEGORY_LABELS.ac },
  { value: 'plumbing', label: CATEGORY_LABELS.plumbing },
  { value: 'electrical', label: CATEGORY_LABELS.electrical },
  { value: 'appliances', label: CATEGORY_LABELS.appliances },
  { value: 'carpentry', label: CATEGORY_LABELS.carpentry },
  { value: 'painting', label: CATEGORY_LABELS.painting },
];

const WORKFLOW_STEPS = [
  {
    num: '01.',
    title: 'اختيار الخدمة المطلوبة',
    body: 'تصفح التخصصات المتاحة، اطلع على رسوم الكشف المبدئية ومدة الزيارة والضمان قبل إرسال أي طلب.',
  },
  {
    num: '02.',
    title: 'تحديد الحجز أو الاستفسار',
    body: 'أدخل بيانات التواصل والمنطقة والموعد المناسب لزيارة الفني، أو أرسل استفسارًا سريعًا للحصول على تقدير تكلفة.',
  },
  {
    num: '03.',
    title: 'مراجعة وتأكيد الإدارة',
    body: 'يستلم فريق التشغيل الطلب فورًا على لوحة التحكم، يرد عليك بالتأكيد، ويخصص الفني المناسب لموعدك.',
  },
  {
    num: '04.',
    title: 'التنفيذ والمتابعة بالضمان',
    body: 'تتابع حالة طلبك خطوة بخطوة حتى الاكتمال، مع توثيق الردود وفترة الضمان المكتوبة على الخدمة.',
  },
];

export function HomeView({
  services,
  customization,
  onStartRequest,
  onGoTrack,
  onOpenCustomizer,
}: HomeViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ServiceCategory>('all');
  const [lightboxPhoto, setLightboxPhoto] = useState<GalleryPhoto | null>(null);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPhoto]);

  const filteredServices = useMemo(() => {
    if (selectedCategory === 'all') return services;
    return services.filter((s) => s.category === selectedCategory);
  }, [services, selectedCategory]);

  const isAsymmetricAll = selectedCategory === 'all' && filteredServices.length >= 6;
  const heroImageUrl = resolveHeroImageUrl(customization);
  const showGallerySection = customization.showGallery && customization.gallery.length > 0;

  return (
    <main className="bg-slate-50">
      {/* 1. Hero Section — Asymmetric 2-column split + full-width metric strip */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div
              className={`${
                heroImageUrl ? 'lg:col-span-5' : 'lg:col-span-12 max-w-3xl'
              } flex flex-col justify-between py-1 lg:py-2`}
            >
              <div>
                <p className="text-xs font-medium text-slate-500 mb-5">
                  {customization.heroLocation}
                </p>
                <h1 className="font-display text-[clamp(2.25rem,3.6vw,3.35rem)] font-bold text-slate-900 leading-[1.18] tracking-tight text-balance mb-6">
                  {customization.heroTitle}
                </h1>
                <p className="text-base text-slate-600 leading-relaxed max-w-[52ch]">
                  {customization.heroSubtitle}
                </p>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-6">
                <button
                  type="button"
                  onClick={() => onStartRequest(undefined, 'booking')}
                  className="inline-flex items-center justify-center px-7 py-3.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  احجز خدمة الآن
                </button>
                <button
                  type="button"
                  onClick={onGoTrack}
                  className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>تتبع حالة طلبك</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </div>

            {heroImageUrl && (
              <div className="lg:col-span-7">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[430px]">
                  <SafeImage
                    src={heroImageUrl}
                    alt={HERO_IMAGE.alt}
                    fallbackTitle={customization.brandName}
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Full-width 4-column quantitative proof strip */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
            {KEY_METRICS.map((metric) => (
              <div key={metric.label}>
                <p className="font-display text-2xl sm:text-[1.75rem] font-bold text-slate-900 tabular-nums">
                  {metric.value}
                </p>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-snug">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2b. Optional Custom Photo Gallery */}
      {showGallerySection && (
        <section
          id="gallery"
          className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 pb-16 lg:pb-24"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="max-w-xl">
              <p className="text-xs font-medium text-slate-500 mb-2">صور مضافة من لوحة التخصيص</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                {customization.galleryTitle || 'معرض الأعمال'}
              </h2>
              {customization.gallerySubtitle && (
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {customization.gallerySubtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenCustomizer}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
              <span>إدارة الصور</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {customization.gallery.map((photo) => (
              <figure
                key={photo.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  className="block w-full aspect-[4/3] bg-slate-100 overflow-hidden text-right focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <img
                    src={photo.dataUrl}
                    alt={photo.caption || 'صورة من معرض الأعمال'}
                    className="w-full h-full object-cover object-center"
                  />
                </button>
                {photo.caption && (
                  <figcaption className="px-4 py-3 text-xs sm:text-sm text-slate-700 leading-snug border-t border-slate-100">
                    {photo.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* 2. Services Catalog — Interactive segmented filter + asymmetric bento grid */}
      <section id="services" className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-16 lg:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-slate-500 mb-2">دليل الخدمات والأسعار</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              تخصصات صيانة واضحة بأسعار كشف معلنة
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="تصفية الخدمات حسب التخصص"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = selectedCategory === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(opt.value)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredServices.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <p className="text-sm text-slate-600">
              لا توجد خدمات مفعلة ضمن هذا القسم حاليًا.
            </p>
          </div>
        ) : !isAsymmetricAll ? (
          <div className="grid grid-cols-1 gap-6">
            {filteredServices.map((service) => (
              <article
                key={service.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
              >
                {service.imageUrl && (
                  <div className="lg:col-span-5 bg-slate-100 aspect-[4/3] lg:aspect-auto">
                    <SafeImage
                      src={service.imageUrl}
                      alt={service.imageAlt || service.title}
                      fallbackTitle={service.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div
                  className={`${
                    service.imageUrl ? 'lg:col-span-7' : 'lg:col-span-12'
                  } p-6 sm:p-8 flex flex-col justify-between gap-6`}
                >
                  <div>
                    <p className="text-xs text-slate-500 mb-3 tabular-nums">
                      {service.code} · {service.categoryLabel} · {service.durationMinutes} دقيقة · ضمان {service.warrantyDays} يومًا
                    </p>
                    <h3 className="font-display text-2xl font-bold text-slate-900 mb-3">
                      {service.title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-5 max-w-2xl">
                      {service.summary}
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700">
                      {service.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-xs text-slate-500 block">يبدأ الكشف من</span>
                      <span className="font-display text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrencyEGP(service.startingPrice)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onStartRequest(service.id, 'inquiry')}
                        className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        استفسار سريع
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartRequest(service.id, 'booking')}
                        className="px-5 py-2.5 text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
                      >
                        احجز الخدمة
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
            {filteredServices.map((service, index) => {
              const hasPhoto = Boolean(service.imageUrl);
              const isDarkTypo = !hasPhoto && index === 5;
              const colSpan =
                index === 0 || index === 3
                  ? 'lg:col-span-7'
                  : index === 1 || index === 2
                    ? 'lg:col-span-5'
                    : 'lg:col-span-6';

              if (hasPhoto) {
                return (
                  <article
                    key={service.id}
                    className={`${colSpan} bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors duration-150`}
                  >
                    <div
                      className={`bg-slate-100 overflow-hidden ${
                        index === 0 || index === 3 ? 'aspect-[16/9]' : 'aspect-[4/3]'
                      }`}
                    >
                      <SafeImage
                        src={service.imageUrl}
                        alt={service.imageAlt || service.title}
                        fallbackTitle={service.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col justify-between gap-6">
                      <div>
                        <p className="text-xs text-slate-500 mb-2 tabular-nums">
                          {service.code} · {service.categoryLabel} · ضمان {service.warrantyDays} يومًا
                        </p>
                        <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                          {service.title}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {service.summary}
                        </p>
                      </div>

                      <div className="pt-5 border-t border-slate-100 flex items-center justify-between gap-4">
                        <div className="tabular-nums">
                          <span className="text-xs text-slate-500">ابتداءً من </span>
                          <span className="text-base font-bold text-slate-900">
                            {formatCurrencyEGP(service.startingPrice)}
                          </span>
                          <span className="text-xs text-slate-400"> · {service.durationMinutes} د</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onStartRequest(service.id, 'inquiry')}
                            className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                          >
                            استفسار
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartRequest(service.id, 'booking')}
                            className="px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
                          >
                            احجز الآن
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              }

              // Architectural typographic cards for slots 5 & 6
              return (
                <article
                  key={service.id}
                  className={`${colSpan} rounded-xl border p-6 sm:p-8 flex flex-col justify-between gap-8 transition-colors duration-150 ${
                    isDarkTypo
                      ? 'bg-brand border-brand text-white'
                      : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-6">
                      <span
                        className={`text-xs tabular-nums ${
                          isDarkTypo ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {service.categoryLabel} · {service.durationMinutes} دقيقة · ضمان {service.warrantyDays} يومًا
                      </span>
                      <span
                        className={`font-mono text-lg font-medium tabular-nums ${
                          isDarkTypo ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {service.code}
                      </span>
                    </div>

                    <h3 className="font-display text-2xl font-bold mb-3">
                      {service.title}
                    </h3>
                    <p
                      className={`text-sm leading-relaxed mb-6 ${
                        isDarkTypo ? 'text-slate-200' : 'text-slate-600'
                      }`}
                    >
                      {service.summary}
                    </p>

                    <ul
                      className={`space-y-2.5 text-sm ${
                        isDarkTypo ? 'text-slate-100' : 'text-slate-700'
                      }`}
                    >
                      {service.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              isDarkTypo ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className={`pt-6 border-t flex items-center justify-between gap-4 ${
                      isDarkTypo ? 'border-white/15' : 'border-slate-200'
                    }`}
                  >
                    <div className="tabular-nums">
                      <span
                        className={`text-xs block ${
                          isDarkTypo ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        تبدأ المعاينة من
                      </span>
                      <span className="font-display text-xl font-bold">
                        {formatCurrencyEGP(service.startingPrice)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onStartRequest(service.id, 'inquiry')}
                        className={`text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          isDarkTypo
                            ? 'text-slate-200 hover:text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        استفسار
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartRequest(service.id, 'booking')}
                        className={`px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          isDarkTypo
                            ? 'bg-white text-slate-900 hover:bg-slate-100'
                            : 'bg-brand text-white hover:bg-brand-hover'
                        }`}
                      >
                        احجز الآن
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Workflow & Adjacent Client Proof */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-16 lg:py-24">
          <div className="max-w-xl mb-12">
            <p className="text-xs font-medium text-slate-500 mb-2">آلية العمل</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              أربع خطوات واضحة من الطلب حتى إتمام الخدمة
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="pt-5 border-t border-slate-200">
                <p className="font-mono text-sm font-medium text-slate-500 mb-3 tabular-nums">
                  {step.num}
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900 mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>

          {/* Adjacent attributable testimonials */}
          <div className="mt-16 pt-14 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-2 gap-10">
            {CLIENT_TESTIMONIALS.map((t) => (
              <figure key={t.name} className="flex flex-col justify-between gap-6">
                <blockquote className="text-base text-slate-800 leading-relaxed">
                  «{t.quote}»
                </blockquote>
                <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div>
                    <span className="font-semibold text-slate-900">{t.name}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{t.role}</span>
                  </div>
                  <span className="font-medium text-slate-700">{t.outcome}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Closing Conversion Band */}
      <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-16 lg:py-20">
        <div className="bg-brand text-white rounded-2xl px-6 py-12 sm:px-10 lg:px-16 lg:py-16 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance mb-3">
              {customization.ctaTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              {customization.ctaSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <button
              type="button"
              onClick={() => onStartRequest(undefined, 'booking')}
              className="px-7 py-3.5 text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              ابدأ طلبك الآن
            </button>
            <button
              type="button"
              onClick={() => onStartRequest(undefined, 'inquiry')}
              className="text-sm font-medium text-slate-200 hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              إرسال استفسار فقط
            </button>
          </div>
        </div>
      </section>

      {/* In-app Lightbox for Gallery Photos */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="عرض الصورة بالحجم الكامل"
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-white rounded-xl overflow-hidden shadow-xl"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="إغلاق المعاينة"
              className="absolute top-3 left-3 z-10 inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-900/80 text-white hover:bg-slate-900 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.caption || 'صورة من معرض الأعمال'}
              className="w-full max-h-[75vh] object-contain bg-slate-950"
            />
            {lightboxPhoto.caption && (
              <p className="px-5 py-3.5 text-sm text-slate-800 border-t border-slate-200">
                {lightboxPhoto.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
