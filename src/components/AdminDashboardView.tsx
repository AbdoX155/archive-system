import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  Database,
  Download,
  Inbox,
  LogOut,
  Mic,
  Palette,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  deleteRequestByAdmin,
  fetchAllServicesForAdmin,
  saveServiceCatalogBatch,
  seedDemoRequestsByAdmin,
  subscribeAllRequestsAdmin,
  updateRequestByAdmin,
} from '../services/firestoreService';
import { TECHNICIANS_LIST } from '../data/services';
import {
  CATEGORY_LABELS,
  SLOT_LABELS,
  STATUS_META,
  type RequestStatus,
  type ServiceCategory,
  type ServiceItem,
  type ServiceRequestRecord,
} from '../types';
import {
  formatCurrencyEGP,
  formatDateTimeArabic,
  parseFriendlyError,
  SCHEMA_LIMITS,
} from '../lib/validation';
import type { SiteCustomization } from '../config/siteConfig';
import { StatusLabel } from './StatusLabel';
import { RequestMessagesPanel } from './RequestMessagesPanel';
import { SiteCustomizerView } from './SiteCustomizerView';

interface AdminDashboardViewProps {
  customization: SiteCustomization;
  onCustomizationChange: (next: SiteCustomization) => void;
  onOpenLocalCustomizer: () => void;
  onOpenCoach: () => void;
  onBackHome: () => void;
  onGoTrack: () => void;
  onServicesChanged: () => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

type AdminSection = 'requests' | 'services' | 'analytics' | 'customize';

const ALL_STATUSES: RequestStatus[] = [
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
];

const QUICK_REPLIES = [
  {
    label: 'تأكيد الموعد',
    text: 'تم تأكيد طلبك بنجاح في الموعد المحدد. سيتواصل معك الفني المخصص قبل الوصول بـ 30 دقيقة.',
  },
  {
    label: 'تقدير استفسار',
    text: 'شكرًا لتواصلك معنا. التكلفة التقديرية موضحة في تفاصيل الطلب، ويمكنك تحديد اليوم المناسب لتأكيد زيارة المعاينة.',
  },
  {
    label: 'اكتمال الخدمة',
    text: 'تم إتمام الخدمة بنجاح وتفعيل الضمان المقرر. يسعدنا خدمتك مرة أخرى في أي وقت.',
  },
];

export function AdminDashboardView({
  customization,
  onCustomizationChange,
  onOpenLocalCustomizer,
  onOpenCoach,
  onBackHome,
  onGoTrack,
  onServicesChanged,
  onNotify,
}: AdminDashboardViewProps) {
  const { user, authReady, isAdmin, signingIn, signInWithGoogle, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>('requests');

  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'booking' | 'inquiry'>('all');

  // Detail form state
  const [draftStatus, setDraftStatus] = useState<RequestStatus>('pending');
  const [draftTech, setDraftTech] = useState('');
  const [draftPrice, setDraftPrice] = useState('0');
  const [draftReply, setDraftReply] = useState('');
  const [savingReply, setSavingReply] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Services management state
  const [adminServices, setAdminServices] = useState<ServiceItem[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [savingServiceId, setSavingServiceId] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setLoadingRequests(false);
      return;
    }
    setLoadingRequests(true);
    const unsub = subscribeAllRequestsAdmin(
      (rows) => {
        setRequests(rows);
        setLoadingRequests(false);
      },
      (err) => {
        setLoadingRequests(false);
        onNotify(parseFriendlyError(err), 'error');
      },
    );
    return unsub;
  }, [authReady, user, isAdmin, onNotify]);

  const loadServices = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingServices(true);
    try {
      const items = await fetchAllServicesForAdmin();
      setAdminServices(items);
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setLoadingServices(false);
    }
  }, [isAdmin, onNotify]);

  useEffect(() => {
    if (section === 'services' && isAdmin) {
      void loadServices();
    }
  }, [section, isAdmin, loadServices]);

  const filteredRequests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== 'all' && req.status !== statusFilter) return false;
      if (typeFilter !== 'all' && req.requestType !== typeFilter) return false;
      if (!q) return true;
      return (
        req.trackingCode.toLowerCase().includes(q) ||
        req.customerName.toLowerCase().includes(q) ||
        req.customerPhone.toLowerCase().includes(q) ||
        req.serviceTitle.toLowerCase().includes(q) ||
        req.district.toLowerCase().includes(q)
      );
    });
  }, [requests, searchTerm, statusFilter, typeFilter]);

  const selectedRequest = useMemo(() => {
    if (!selectedId) return null;
    return requests.find((r) => r.id === selectedId) ?? null;
  }, [requests, selectedId]);

  useEffect(() => {
    if (!selectedRequest) return;
    setDraftStatus(selectedRequest.status);
    setDraftTech(selectedRequest.assignedTechnician);
    setDraftPrice(String(selectedRequest.estimatedPrice));
    setDraftReply(selectedRequest.adminReply);
    setConfirmDelete(false);
  }, [selectedRequest?.id, selectedRequest?.updatedAtMs]);

  const metrics = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === 'pending').length;
    const active = requests.filter(
      (r) => r.status === 'confirmed' || r.status === 'in_progress',
    ).length;
    const completed = requests.filter((r) => r.status === 'completed').length;
    const cancelled = requests.filter((r) => r.status === 'cancelled').length;
    const bookings = requests.filter((r) => r.requestType === 'booking').length;
    const inquiries = requests.filter((r) => r.requestType === 'inquiry').length;
    const revenueEstimate = requests
      .filter((r) => r.status !== 'cancelled')
      .reduce((sum, r) => sum + (Number(r.estimatedPrice) || 0), 0);

    const byCategory = (Object.keys(CATEGORY_LABELS) as ServiceCategory[]).map((cat) => {
      const count = requests.filter((r) => r.category === cat).length;
      return {
        category: cat,
        label: CATEGORY_LABELS[cat],
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    });

    return {
      total,
      pending,
      active,
      completed,
      cancelled,
      bookings,
      inquiries,
      revenueEstimate,
      byCategory,
    };
  }, [requests]);

  const handleSaveAdminUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || !user || savingReply) return;
    const parsedPrice = Math.max(0, Math.min(SCHEMA_LIMITS.price.max, Number(draftPrice) || 0));
    setSavingReply(true);
    try {
      await updateRequestByAdmin(selectedRequest.id, user.uid, {
        status: draftStatus,
        adminReply: draftReply,
        assignedTechnician: draftTech,
        estimatedPrice: parsedPrice,
      });
      onNotify(`تم حفظ التحديث وإرسال الرد للطلب ${selectedRequest.trackingCode}.`, 'success');
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setSavingReply(false);
    }
  };

  const handleDeleteRequest = async () => {
    if (!selectedRequest || deleting) return;
    setDeleting(true);
    try {
      await deleteRequestByAdmin(selectedRequest.id);
      setSelectedId(null);
      setConfirmDelete(false);
      onNotify('تم حذف الطلب نهائيًا.', 'info');
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      const count = await seedDemoRequestsByAdmin(user.uid);
      onNotify(`تمت إضافة ${count} طلبات تجريبية متنوعة لعرضها في لوحة التحكم.`, 'success');
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleExportCsv = () => {
    if (requests.length === 0) {
      onNotify('لا توجد طلبات لتصديرها حاليًا.', 'info');
      return;
    }
    const headers = [
      'رمز الطلب',
      'النوع',
      'الحالة',
      'الخدمة',
      'اسم العميل',
      'الهاتف',
      'المنطقة',
      'الموعد',
      'التكلفة التقديرية (ج.م)',
      'الفني المخصص',
      'رد الإدارة',
    ];
    const escape = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = requests.map((r) => [
      r.trackingCode,
      r.requestType === 'booking' ? 'حجز زيارة' : 'استفسار',
      STATUS_META[r.status]?.label ?? r.status,
      r.serviceTitle,
      r.customerName,
      r.customerPhone,
      r.district,
      r.preferredDate || '-',
      String(r.estimatedPrice),
      r.assignedTechnician || '-',
      r.adminReply || '-',
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `itqan-requests-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('تم تصدير جدول الطلبات بصيغة CSV.', 'success');
  };

  const handleServiceFieldChange = (
    id: string,
    field: 'startingPrice' | 'durationMinutes' | 'warrantyDays' | 'isActive',
    value: number | boolean,
  ) => {
    setAdminServices((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  };

  const handleSaveService = async (service: ServiceItem) => {
    setSavingServiceId(service.id);
    try {
      await saveServiceCatalogBatch(adminServices);
      onServicesChanged();
      onNotify(`تم تحديث بيانات خدمة «${service.title}».`, 'success');
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setSavingServiceId(null);
    }
  };

  // --- Auth & RBAC Gates ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">جاري التحقق من صلاحيات الإدارة...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center">
          <p className="text-xs font-medium text-slate-500 mb-2">إتقان · بوابة التشغيل</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-3">
            تسجيل دخول الإدارة
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-7">
            استخدم حساب الإدارة المعتمد عبر Google لإدارة حجوزات العملاء، تغيير حالات الطلبات،
            وإرسال الردود الرسمية.
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={async () => {
              try {
                await signInWithGoogle();
              } catch (err) {
                onNotify(parseFriendlyError(err), 'error');
              }
            }}
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors mb-3"
          >
            {signingIn ? 'جاري تسجيل الدخول...' : 'الدخول بحساب Google'}
          </button>
          <button
            type="button"
            onClick={onOpenLocalCustomizer}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors mb-2.5"
          >
            <Palette className="w-4 h-4" />
            <span>تخصيص الصور والمظهر (بدون تسجيل دخول)</span>
          </button>
          <button
            type="button"
            onClick={onOpenCoach}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors mb-4"
          >
            <Mic className="w-4 h-4" />
            <span>مدرب الإلقاء الصوتي للعرض</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            العودة إلى الموقع التعريفي
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center">
          <p className="text-xs font-medium text-slate-500 mb-2">صلاحية مقيدة</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-3">
            هذا الحساب غير مخوّل للإدارة
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-2">
            أنت مسجل الدخول حاليًا بالبريد الإلكتروني:
          </p>
          <p dir="ltr" className="font-mono text-xs text-slate-800 mb-6">
            {user.email}
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onGoTrack}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover"
            >
              عرض طلباتي كعميل
            </button>
            <button
              type="button"
              onClick={onOpenLocalCustomizer}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Palette className="w-4 h-4" />
              <span>تخصيص الصور والمظهر (معاينة محلية)</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
              }}
              className="w-full py-2.5 px-4 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              تبديل الحساب
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="mt-1 text-xs text-slate-500 hover:text-slate-900"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sectionLabel =
    section === 'requests'
      ? 'الطلبات والاستفسارات'
      : section === 'services'
        ? 'الخدمات والأسعار'
        : section === 'analytics'
          ? 'التقارير والتوزيع'
          : 'تخصيص الموقع والصور';

  return (
    <div className="no-print min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar Workspace Navigation (240px on desktop) */}
      <aside className="w-full lg:w-60 shrink-0 bg-brand text-white flex flex-col justify-between">
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-white/10">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight whitespace-nowrap truncate"
            >
              {customization.logoDataUrl && (
                <img
                  src={customization.logoDataUrl}
                  alt={customization.brandName}
                  className="h-8 w-8 rounded-md bg-white p-0.5 object-contain shrink-0"
                />
              )}
              <span>{customization.brandName}</span>
            </button>
            <span className="text-xs text-slate-300 shrink-0">الإدارة</span>
          </div>

          <nav
            aria-label="أقسام لوحة التحكم"
            className="p-3 flex lg:flex-col gap-1 overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => setSection('requests')}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                section === 'requests'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Inbox className="w-4 h-4" />
                <span>الطلبات</span>
              </span>
              {metrics.pending > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    section === 'requests' ? 'text-slate-600' : 'text-slate-300'
                  }`}
                >
                  {metrics.pending}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSection('services')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                section === 'services'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>الخدمات والأسعار</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('analytics')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                section === 'analytics'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>الإحصائيات</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('customize')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                section === 'customize'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>تخصيص الموقع والصور</span>
            </button>
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={onOpenCoach}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 rounded-lg transition-colors"
          >
            <Mic className="w-4 h-4" />
            <span>مدرب الإلقاء الصوتي</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 rounded-lg transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للموقع</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
          <p dir="ltr" className="pt-3 px-3 text-[11px] text-slate-400 truncate">
            {user.email}
          </p>
        </div>
      </aside>

      {/* Main Dashboard Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Contextual Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-5 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
            <span className="hidden sm:inline">لوحة الإدارة</span>
            <span className="hidden sm:inline" aria-hidden="true">/</span>
            <span className="font-semibold text-slate-900 truncate">{sectionLabel}</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تصدير CSV</span>
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDemo()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'جاري الإضافة...' : 'إضافة بيانات تجريبية'}</span>
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="lg:hidden px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              الموقع
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-[1400px] w-full">
          {section === 'requests' && (
            <div className="space-y-6">
              {/* KPI Strip (single flat container with hairline dividers) */}
              <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200">
                <div className="p-5">
                  <p className="text-xs text-slate-500 mb-1">إجمالي الطلبات</p>
                  <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {metrics.total}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-500 mb-1">بانتظار المراجعة</p>
                  <p className="font-display text-2xl font-bold text-amber-700 tabular-nums">
                    {metrics.pending}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-500 mb-1">مؤكد وجاري التنفيذ</p>
                  <p className="font-display text-2xl font-bold text-blue-700 tabular-nums">
                    {metrics.active}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-500 mb-1">طلبات مكتملة</p>
                  <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums">
                    {metrics.completed}
                  </p>
                </div>
              </div>

              {/* Filter & Search Toolbar */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => setStatusFilter('all')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                        statusFilter === 'all'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      الكل
                    </button>
                    {ALL_STATUSES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                          statusFilter === st
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {STATUS_META[st].label}
                      </button>
                    ))}
                  </div>

                  <select
                    aria-label="تصفية حسب نوع الطلب"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as 'all' | 'booking' | 'inquiry')}
                    className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
                  >
                    <option value="all">جميع الأنواع</option>
                    <option value="booking">حجوزات فقط</option>
                    <option value="inquiry">استفسارات فقط</option>
                  </select>
                </div>

                <div className="relative w-full xl:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="بحث بالرمز، الاسم، الهاتف، المنطقة..."
                    className="w-full h-9 pr-9 pl-3 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              {/* Split Table + Detail Inspector */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div
                  className={`${
                    selectedRequest ? 'xl:col-span-7' : 'xl:col-span-12'
                  } bg-white border border-slate-200 rounded-xl overflow-hidden`}
                >
                  {loadingRequests ? (
                    <div className="p-6 space-y-3">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="h-11 bg-slate-100 rounded animate-pulse" />
                      ))}
                    </div>
                  ) : requests.length === 0 ? (
                    <div className="p-12 text-center">
                      <h2 className="font-display text-lg font-bold text-slate-900 mb-2">
                        لا توجد طلبات مسجلة حتى الآن
                      </h2>
                      <p className="text-sm text-slate-600 mb-6 max-w-md mx-auto">
                        ستظهر جميع الحجوزات والاستفسارات هنا لحظيًا فور إرسالها، أو يمكنك إضافة
                        6 طلبات تجريبية لتجربة اللوحة قبل المناقشة.
                      </p>
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={() => void handleSeedDemo()}
                        className="px-5 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60"
                      >
                        إضافة 6 طلبات تجريبية
                      </button>
                    </div>
                  ) : filteredRequests.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-600">
                      لا توجد نتائج مطابقة لمعايير البحث أو التصفية.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                            <th className="py-3 px-4 font-medium whitespace-nowrap">الرمز</th>
                            <th className="py-3 px-4 font-medium whitespace-nowrap">العميل</th>
                            <th className="py-3 px-4 font-medium whitespace-nowrap">الخدمة</th>
                            <th className="py-3 px-4 font-medium whitespace-nowrap">النوع</th>
                            <th className="py-3 px-4 font-medium whitespace-nowrap">الحالة</th>
                            <th className="py-3 px-4 font-medium whitespace-nowrap text-left">
                              التقدير
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredRequests.map((req) => {
                            const active = selectedRequest?.id === req.id;
                            return (
                              <tr
                                key={req.id}
                                onClick={() => setSelectedId(req.id)}
                                className={`cursor-pointer transition-colors ${
                                  active ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                                  <span dir="ltr">{req.trackingCode}</span>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <p className="font-medium text-slate-900">{req.customerName}</p>
                                  <p className="text-xs text-slate-500">{req.district}</p>
                                </td>
                                <td className="py-3 px-4 text-slate-700 max-w-[200px] truncate">
                                  {req.serviceTitle}
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                                  {req.requestType === 'booking' ? 'حجز زيارة' : 'استفسار'}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <StatusLabel status={req.status} />
                                </td>
                                <td className="py-3 px-4 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap text-left">
                                  {formatCurrencyEGP(req.estimatedPrice)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Selected Request Reply & Status Editor */}
                {selectedRequest && (
                  <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                    <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <p className="text-xs text-slate-500 mb-1 tabular-nums">
                          <span dir="ltr" className="font-mono text-slate-700">
                            {selectedRequest.trackingCode}
                          </span>
                          <span className="mx-1.5">·</span>
                          <span>
                            {selectedRequest.requestType === 'booking' ? 'حجز زيارة' : 'استفسار'}
                          </span>
                        </p>
                        <h2 className="font-display text-lg font-bold text-slate-900">
                          {selectedRequest.serviceTitle}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        aria-label="إغلاق التفاصيل"
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                      <div>
                        <dt className="text-slate-500 mb-0.5">العميل</dt>
                        <dd className="font-semibold text-slate-900 text-sm">
                          {selectedRequest.customerName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 mb-0.5">رقم الهاتف</dt>
                        <dd dir="ltr" className="text-right font-mono text-slate-800 tabular-nums">
                          {selectedRequest.customerPhone}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 mb-0.5">المنطقة</dt>
                        <dd className="text-slate-800">{selectedRequest.district}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 mb-0.5">تاريخ الإرسال</dt>
                        <dd className="text-slate-800 tabular-nums">
                          {formatDateTimeArabic(selectedRequest.createdAtMs)}
                        </dd>
                      </div>
                      {selectedRequest.requestType === 'booking' && (
                        <>
                          <div className="col-span-2">
                            <dt className="text-slate-500 mb-0.5">الموعد المطلوب</dt>
                            <dd className="text-slate-900 tabular-nums">
                              {selectedRequest.preferredDate} ·{' '}
                              {SLOT_LABELS[selectedRequest.preferredSlot]}
                            </dd>
                          </div>
                          <div className="col-span-2">
                            <dt className="text-slate-500 mb-0.5">العنوان</dt>
                            <dd className="text-slate-900">{selectedRequest.address}</dd>
                          </div>
                        </>
                      )}
                      {selectedRequest.notes && (
                        <div className="col-span-2 pt-2 border-t border-slate-100">
                          <dt className="text-slate-500 mb-1">رسالة / وصف العميل</dt>
                          <dd className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                            {selectedRequest.notes}
                          </dd>
                        </div>
                      )}
                    </dl>

                    <form
                      onSubmit={handleSaveAdminUpdate}
                      className="pt-4 border-t border-slate-200 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            حالة الطلب
                          </label>
                          <select
                            value={draftStatus}
                            onChange={(e) => setDraftStatus(e.target.value as RequestStatus)}
                            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                          >
                            {ALL_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {STATUS_META[st].label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            التكلفة التقديرية (ج.م)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={SCHEMA_LIMITS.price.max}
                            value={draftPrice}
                            onChange={(e) => setDraftPrice(e.target.value)}
                            className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          الفني المخصص
                        </label>
                        <select
                          value={draftTech}
                          onChange={(e) => setDraftTech(e.target.value)}
                          className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                        >
                          <option value="">لم يتم التعيين بعد</option>
                          {TECHNICIANS_LIST.map((tech) => (
                            <option key={tech} value={tech}>
                              {tech}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-xs font-medium text-slate-700">
                            الرد الرسمي للعميل
                          </label>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {draftReply.length} / {SCHEMA_LIMITS.adminReply.max}
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={draftReply}
                          onChange={(e) => setDraftReply(e.target.value)}
                          maxLength={SCHEMA_LIMITS.adminReply.max}
                          placeholder="اكتب رد الإدارة الذي سيظهر للعميل في صفحة تتبع الطلب..."
                          className="w-full p-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700 resize-y"
                        />
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className="text-[11px] text-slate-500">ردود جاهزة:</span>
                          {QUICK_REPLIES.map((qr) => (
                            <button
                              key={qr.label}
                              type="button"
                              onClick={() => setDraftReply(qr.text)}
                              className="text-[11px] font-medium text-blue-700 hover:underline underline-offset-2"
                            >
                              {qr.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <button
                          type="submit"
                          disabled={savingReply}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors"
                        >
                          <Check className="w-4 h-4" />
                          <span>{savingReply ? 'جاري الحفظ...' : 'حفظ التحديث والرد'}</span>
                        </button>

                        {confirmDelete ? (
                          <div className="flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => void handleDeleteRequest()}
                              className="px-3 py-1.5 font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-60"
                            >
                              {deleting ? 'حذف...' : 'تأكيد الحذف'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(false)}
                              className="text-slate-600 hover:text-slate-900"
                            >
                              تراجع
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(true)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>
                    </form>

                    <RequestMessagesPanel
                      requestId={selectedRequest.id}
                      currentUserId={user.uid}
                      currentUserName="إدارة إتقان"
                      senderRole="admin"
                      onNotify={onNotify}
                    />
                  </section>
                )}
              </div>
            </div>
          )}

          {section === 'services' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
                    إدارة دليل الخدمات والأسعار
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    عدّل رسوم الكشف المبدئية أو مدة الزيارة أو الضمان أو حالة التفعيل؛ تنعكس
                    التغييرات مباشرة في الموقع التعريفي ونموذج الحجز.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('customize')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>تعديل صور الخدمات</span>
                </button>
              </div>

              {loadingServices ? (
                <div className="p-6 space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-14 bg-slate-100 rounded animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <th className="py-3 px-4 font-medium">الخدمة</th>
                        <th className="py-3 px-4 font-medium">رسوم الكشف (ج.م)</th>
                        <th className="py-3 px-4 font-medium">المدة (دقيقة)</th>
                        <th className="py-3 px-4 font-medium">الضمان (يوم)</th>
                        <th className="py-3 px-4 font-medium">الحالة</th>
                        <th className="py-3 px-4 font-medium text-left">إجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adminServices.map((svc) => (
                        <tr key={svc.id}>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-slate-900">{svc.title}</p>
                            <p className="text-xs text-slate-500">{svc.categoryLabel}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <input
                              type="number"
                              min={0}
                              max={100000}
                              value={svc.startingPrice}
                              onChange={(e) =>
                                handleServiceFieldChange(
                                  svc.id,
                                  'startingPrice',
                                  Number(e.target.value),
                                )
                              }
                              className="w-24 h-9 px-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <input
                              type="number"
                              min={15}
                              max={1440}
                              value={svc.durationMinutes}
                              onChange={(e) =>
                                handleServiceFieldChange(
                                  svc.id,
                                  'durationMinutes',
                                  Number(e.target.value),
                                )
                              }
                              className="w-20 h-9 px-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <input
                              type="number"
                              min={0}
                              max={365}
                              value={svc.warrantyDays}
                              onChange={(e) =>
                                handleServiceFieldChange(
                                  svc.id,
                                  'warrantyDays',
                                  Number(e.target.value),
                                )
                              }
                              className="w-20 h-9 px-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={svc.isActive}
                                onChange={(e) =>
                                  handleServiceFieldChange(svc.id, 'isActive', e.target.checked)
                                }
                                className="w-4 h-4 accent-brand"
                              />
                              <span>{svc.isActive ? 'مفعّلة' : 'موقوفة'}</span>
                            </label>
                          </td>
                          <td className="py-3.5 px-4 text-left">
                            <button
                              type="button"
                              disabled={savingServiceId === svc.id}
                              onClick={() => void handleSaveService(svc)}
                              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60"
                            >
                              {savingServiceId === svc.id ? 'حفظ...' : 'حفظ'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {section === 'analytics' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200">
                <div className="p-6">
                  <p className="text-xs text-slate-500 mb-1">القيمة التقديرية للطلبات النشطة والمكتملة</p>
                  <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {formatCurrencyEGP(metrics.revenueEstimate)}
                  </p>
                </div>
                <div className="p-6">
                  <p className="text-xs text-slate-500 mb-1">حجوزات الزيارة</p>
                  <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {metrics.bookings}
                  </p>
                </div>
                <div className="p-6">
                  <p className="text-xs text-slate-500 mb-1">الاستفسارات العامة</p>
                  <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {metrics.inquiries}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
                  توزيع الطلبات حسب التخصص
                </h2>
                <p className="text-xs text-slate-500 mb-6">
                  يعرض عدد الطلبات الواردة ونسبتها من الإجمالي الفعلي المسجل في قاعدة البيانات.
                </p>

                <div className="space-y-4">
                  {metrics.byCategory.map((row) => (
                    <div key={row.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-slate-800">{row.label}</span>
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {row.count} طلب ({row.pct}%)
                        </span>
                      </div>
                      <svg
                        className="w-full h-2 block"
                        viewBox="0 0 100 8"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <rect x="0" y="0" width="100" height="8" rx="4" className="fill-slate-100" />
                        <rect
                          x={100 - row.pct}
                          y="0"
                          width={row.pct}
                          height="8"
                          rx="4"
                          className="fill-brand transition-all duration-300"
                        />
                      </svg>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'customize' && (
            <SiteCustomizerView
              customization={customization}
              onChange={onCustomizationChange}
              onBackHome={onBackHome}
              onNotify={onNotify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
