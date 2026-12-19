import type { SiteCustomization } from '../config/siteConfig';
import type { AppView } from '../types';

interface FooterProps {
  customization: SiteCustomization;
  onNavigate: (view: AppView, sectionId?: string) => void;
}

export function Footer({ customization, onNavigate }: FooterProps) {
  return (
    <footer className="no-print bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-slate-200">
          <div className="md:col-span-5">
            <div className="inline-flex items-center gap-2.5 mb-3">
              {customization.logoDataUrl && (
                <img
                  src={customization.logoDataUrl}
                  alt={customization.brandName}
                  className="h-10 w-10 object-contain mix-blend-multiply shrink-0"
                />
              )}
              <p className="font-display text-2xl font-bold text-slate-900">
                {customization.brandName}
              </p>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
              {customization.footerDescription}
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="text-sm font-semibold text-slate-900 mb-3">روابط سريعة</p>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home', 'services')}
                  className="hover:text-slate-900 transition-colors"
                >
                  دليل الخدمات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('book')}
                  className="hover:text-slate-900 transition-colors"
                >
                  حجز موعد أو استفسار
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="hover:text-slate-900 transition-colors"
                >
                  متابعة حالة الطلب
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="hover:text-slate-900 transition-colors"
                >
                  لوحة تحكم الإدارة
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('customize')}
                  className="hover:text-slate-900 transition-colors"
                >
                  تخصيص الصور والمظهر
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('coach')}
                  className="hover:text-slate-900 transition-colors"
                >
                  مدرب الإلقاء الصوتي
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-sm font-semibold text-slate-900 mb-3">التواصل وساعات العمل</p>
            <div className="space-y-2 text-sm text-slate-600">
              <p>{customization.contactAddress}</p>
              <p>{customization.contactHours}</p>
              <p dir="ltr" className="text-right font-mono text-slate-700 tabular-nums">
                {customization.contactPhone}
              </p>
              <p className="text-slate-500">{customization.contactEmail}</p>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {customization.brandName}. جميع الحقوق محفوظة.
          </p>
          <p>{customization.contactAddress}</p>
        </div>
      </div>
    </footer>
  );
}
