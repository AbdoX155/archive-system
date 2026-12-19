import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { BookingView } from './components/BookingView';
import { TrackView } from './components/TrackView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { SiteCustomizerView } from './components/SiteCustomizerView';
import { PresentationCoachView } from './components/PresentationCoachView';
import { ToastContainer } from './components/ToastContainer';
import { DEFAULT_SERVICES } from './data/services';
import {
  DEFAULT_SITE_CUSTOMIZATION,
  type SiteCustomization,
} from './config/siteConfig';
import {
  applyCachedThemeEarly,
  applyThemeToDocument,
  loadSiteCustomization,
  resolveServiceImageUrl,
} from './lib/siteCustomization';
import { fetchActiveServices } from './services/firestoreService';
import type { AppView, RequestType, ServiceItem, ToastMessage } from './types';

applyCachedThemeEarly();

const APP_BASE = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

function getInitialView(): AppView {
  if (typeof window === 'undefined') return 'home';
  const rawPath = window.location.pathname.replace(/\/+$/, '');
  const relativePath =
    APP_BASE && rawPath.startsWith(APP_BASE)
      ? rawPath.slice(APP_BASE.length) || '/'
      : rawPath || '/';
  const hash = window.location.hash;
  if (relativePath === '/coach' || hash === '#coach') return 'coach';
  if (relativePath === '/customize' || hash === '#customize') return 'customize';
  return 'home';
}

function AppShell() {
  const [view, setView] = useState<AppView>(getInitialView);
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [customization, setCustomization] = useState<SiteCustomization>(
    DEFAULT_SITE_CUSTOMIZATION,
  );
  const [bookingPreset, setBookingPreset] = useState<{
    serviceId?: string;
    type: RequestType;
  }>({ type: 'booking' });
  const [trackedRequestId, setTrackedRequestId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshServices = useCallback(async () => {
    const active = await fetchActiveServices();
    setServices(active);
  }, []);

  useEffect(() => {
    void refreshServices();
  }, [refreshServices]);

  useEffect(() => {
    let active = true;
    void loadSiteCustomization().then((loaded) => {
      if (!active) return;
      setCustomization(loaded);
      applyThemeToDocument(loaded.theme);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!customization.logoDataUrl || typeof document === 'undefined') return;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = customization.logoDataUrl;
  }, [customization.logoDataUrl]);

  const displayServices = useMemo(
    () =>
      services.map((s) => ({
        ...s,
        imageUrl: resolveServiceImageUrl(s.id, customization, s.imageUrl),
      })),
    [services, customization],
  );

  const handleCustomizationChange = useCallback((next: SiteCustomization) => {
    setCustomization(next);
    applyThemeToDocument(next.theme);
  }, []);

  const navigate = useCallback((nextView: AppView, sectionId?: string) => {
    setView(nextView);
    if (typeof window !== 'undefined') {
      const targetUrl = APP_BASE
        ? nextView === 'coach'
          ? `${APP_BASE}/#coach`
          : nextView === 'customize'
            ? `${APP_BASE}/#customize`
            : `${APP_BASE}/`
        : nextView === 'coach'
          ? '/coach'
          : nextView === 'customize'
            ? '/customize'
            : '/';
      if (`${window.location.pathname}${window.location.hash}` !== targetUrl) {
        window.history.replaceState(null, '', targetUrl);
      }
    }
    if (nextView === 'home' && sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleStartRequest = useCallback(
    (serviceId?: string, type: RequestType = 'booking') => {
      setBookingPreset({ serviceId, type });
      navigate('book');
    },
    [navigate],
  );

  const handleSuccessTrack = useCallback(
    (requestId: string) => {
      setTrackedRequestId(requestId);
      navigate('track');
    },
    [navigate],
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {view !== 'admin' && (
        <Header
          currentView={view}
          customization={customization}
          onNavigate={navigate}
        />
      )}

      {view === 'home' && (
        <HomeView
          services={displayServices}
          customization={customization}
          onStartRequest={handleStartRequest}
          onGoTrack={() => navigate('track')}
          onOpenCustomizer={() => navigate('customize')}
        />
      )}

      {view === 'book' && (
        <BookingView
          services={displayServices}
          initialServiceId={bookingPreset.serviceId}
          initialType={bookingPreset.type}
          onSuccessTrack={handleSuccessTrack}
          onNotify={notify}
        />
      )}

      {view === 'track' && (
        <TrackView
          initialRequestId={trackedRequestId}
          onGoBook={() => handleStartRequest(undefined, 'booking')}
          onNotify={notify}
        />
      )}

      {view === 'customize' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-6 lg:px-10 py-10">
          <div className="mb-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1">
                وضع التخصيص المرئي المحلي (بدون الحاجة لتسجيل الدخول)
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                تخصيص صور ونصوص ومظهر الموقع
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                تُحفظ التعديلات مباشرة داخل هذا المتصفح. لإدارة طلبات العملاء وحجوزاتهم انتقل إلى لوحة الإدارة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
            >
              معاينة الصفحة الرئيسية
            </button>
          </div>
          <SiteCustomizerView
            customization={customization}
            onChange={handleCustomizationChange}
            onBackHome={() => navigate('home')}
            onNotify={notify}
          />
        </main>
      )}

      {view === 'coach' && (
        <PresentationCoachView
          onBackHome={() => navigate('home')}
          onNotify={notify}
        />
      )}

      {view === 'admin' && (
        <AdminDashboardView
          customization={customization}
          onCustomizationChange={handleCustomizationChange}
          onOpenLocalCustomizer={() => navigate('customize')}
          onOpenCoach={() => navigate('coach')}
          onBackHome={() => navigate('home')}
          onGoTrack={() => navigate('track')}
          onServicesChanged={() => void refreshServices()}
          onNotify={notify}
        />
      )}

      {view !== 'admin' && <Footer customization={customization} onNavigate={navigate} />}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
