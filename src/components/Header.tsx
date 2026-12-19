import { useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { SiteCustomization } from '../config/siteConfig';
import type { AppView } from '../types';

interface HeaderProps {
  currentView: AppView;
  customization: SiteCustomization;
  onNavigate: (view: AppView, sectionId?: string) => void;
}

export function Header({ currentView, customization, onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = useMemo(() => {
    const items: { label: string; view: AppView; sectionId?: string }[] = [
      { label: 'الخدمات', view: 'home', sectionId: 'services' },
    ];
    if (customization.showGallery && customization.gallery.length > 0) {
      items.push({ label: 'معرض الأعمال', view: 'home', sectionId: 'gallery' });
    }
    items.push(
      { label: 'حجز خدمة', view: 'book' },
      { label: 'تتبع طلبك', view: 'track' },
      { label: 'لوحة الإدارة', view: 'admin' },
    );
    return items;
  }, [customization.showGallery, customization.gallery.length]);

  const handleLinkClick = (view: AppView, sectionId?: string) => {
    setMenuOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark (with optional custom logo) */}
        <button
          type="button"
          onClick={() => handleLinkClick('home')}
          className="inline-flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 rounded"
        >
          {customization.logoDataUrl && (
            <img
              src={customization.logoDataUrl}
              alt={customization.brandName}
              className="h-10 w-10 object-contain mix-blend-multiply shrink-0"
            />
          )}
          <span>{customization.brandName}</span>
        </button>

        {/* Zone 2: Concise single-line text navigation links (4–5 max) */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {navItems.map((item) => {
            const isActive = item.view === currentView && !item.sectionId;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleLinkClick(item.view, item.sectionId)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 rounded ${
                  isActive
                    ? 'text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-brand"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action (plus mobile menu trigger) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('book')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            احجز الآن
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={menuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4">
          <nav className="flex flex-col gap-1" aria-label="قائمة الجوال">
            {navItems.map((item) => {
              const isActive = item.view === currentView && !item.sectionId;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleLinkClick(item.view, item.sectionId)}
                  className={`w-full text-right px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-100 text-slate-900 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleLinkClick('book')}
              className="mt-3 w-full py-3 px-4 text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors"
            >
              احجز الآن
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
