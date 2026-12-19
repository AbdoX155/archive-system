import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BarChart3,
  Download,
  FileImage,
  FileText,
  FolderOpen,
  History,
  LayoutGrid,
  List,
  Lock,
  Menu,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import archiveHeroImg from './assets/images/archive_hero.jpg';
import {
  CATEGORY_LABELS,
  DEFAULT_USERS,
  DEPARTMENTS,
  ROLE_LABELS,
  STATUS_META,
  VISIBILITY_LABELS,
  type ArchiveDocument,
  type AuditLogEntry,
  type DocCategory,
  type DocStatus,
  type DocumentVersionInfo,
  type ToastMessage,
  type WorkspaceSection,
  type WorkspaceUser,
} from './types';
import {
  getSavedActiveUserId,
  listAuditLogs,
  listDocuments,
  listUsers,
  recordAuditEvent,
  setSavedActiveUserId,
} from './lib/archiveDb';
import {
  canUploadDocuments,
  formatBytes,
  generateId,
  resolveDocumentAccess,
} from './lib/helpers';
import { seedSampleArchive } from './lib/sampleGenerator';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StatusLabel } from './components/StatusLabel';
import { ToastContainer } from './components/ToastContainer';
import { UploadView } from './components/UploadView';
import { DocumentInspector } from './components/DocumentInspector';
import {
  AnalyticsView,
  AuditLogView,
  TeamPermissionsView,
} from './components/AuditAndTeamViews';

type SortOption = 'updated_desc' | 'date_desc' | 'date_asc' | 'title_asc' | 'size_desc';

const CATEGORIES = Object.keys(CATEGORY_LABELS) as DocCategory[];
const STATUSES: DocStatus[] = ['active', 'review', 'archived', 'expired'];

const NAV_ITEMS: { id: WorkspaceSection; label: string; icon: typeof FolderOpen }[] = [
  { id: 'documents', label: 'سجل المستندات', icon: FolderOpen },
  { id: 'upload', label: 'رفع مستند', icon: Upload },
  { id: 'audit', label: 'سجل التتبع', icon: History },
  { id: 'team', label: 'الفريق والصلاحيات', icon: Users },
  { id: 'analytics', label: 'التقارير والإحصائيات', icon: BarChart3 },
];

const SECTION_TITLES: Record<WorkspaceSection, string> = {
  documents: 'سجل المستندات',
  upload: 'رفع مستند جديد',
  audit: 'سجل التتبع والتدقيق',
  team: 'الفريق والصلاحيات',
  analytics: 'التقارير والإحصائيات',
};

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function WathiqaWorkspace() {
  const [section, setSection] = useState<WorkspaceSection>('documents');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [users, setUsers] = useState<WorkspaceUser[]>(DEFAULT_USERS);
  const [activeUserId, setActiveUserId] = useState<string>(getSavedActiveUserId);
  const [documents, setDocuments] = useState<ArchiveDocument[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Selection & Filters
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<DocCategory | 'all'>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<DocStatus | 'all'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('updated_desc');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const lastViewedKeyRef = useRef<string>('');

  const addToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadWorkspace = useCallback(async () => {
    try {
      const [loadedUsers, loadedDocs, loadedLogs] = await Promise.all([
        listUsers(),
        listDocuments(),
        listAuditLogs(),
      ]);
      setUsers(loadedUsers);
      setDocuments(loadedDocs);
      setAuditLogs(loadedLogs);

      setActiveUserId((prevId) => {
        const match = loadedUsers.find((u) => u.id === prevId && u.isActive);
        if (match) return match.id;
        const fallback = loadedUsers.find((u) => u.isActive) ?? loadedUsers[0];
        if (fallback) setSavedActiveUserId(fallback.id);
        return fallback?.id ?? DEFAULT_USERS[0].id;
      });
    } catch (err) {
      console.error('Failed to initialize workspace:', err);
      addToast('تعذر تحميل بيانات الأرشيف المحلي.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const activeUser = useMemo<WorkspaceUser>(() => {
    return (
      users.find((u) => u.id === activeUserId) ??
      users.find((u) => u.isActive) ??
      DEFAULT_USERS[0]
    );
  }, [users, activeUserId]);

  const visibleDocuments = useMemo(() => {
    return documents.filter((doc) => resolveDocumentAccess(doc, activeUser) !== 'none');
  }, [documents, activeUser]);

  const visibleDocIds = useMemo(
    () => new Set(visibleDocuments.map((d) => d.id)),
    [visibleDocuments],
  );

  const selectedDoc = useMemo(() => {
    if (!selectedDocId) return null;
    const found = visibleDocuments.find((d) => d.id === selectedDocId);
    return found ?? null;
  }, [visibleDocuments, selectedDocId]);

  const handleSwitchUser = (nextUserId: string) => {
    const nextUser = users.find((u) => u.id === nextUserId && u.isActive);
    if (!nextUser || nextUser.id === activeUser.id) return;

    setActiveUserId(nextUser.id);
    setSavedActiveUserId(nextUser.id);

    if (selectedDocId) {
      const target = documents.find((d) => d.id === selectedDocId);
      if (target && resolveDocumentAccess(target, nextUser) === 'none') {
        setSelectedDocId(null);
        addToast(
          `تم التبديل إلى ${nextUser.name} (${ROLE_LABELS[nextUser.role].label}) وإخفاء المستند المفتوح لعدم وجود صلاحية وصول.`,
          'info',
        );
        return;
      }
    }

    addToast(`تم التبديل إلى ${nextUser.name} — ${ROLE_LABELS[nextUser.role].label}.`, 'info');
  };

  const handleSelectDocument = (doc: ArchiveDocument) => {
    setSelectedDocId(doc.id);
    const key = `${activeUser.id}:${doc.id}:${doc.currentVersion}`;
    if (lastViewedKeyRef.current !== key) {
      lastViewedKeyRef.current = key;
      recordAuditEvent(doc, activeUser, 'view', `تمت معاينة المستند (الإصدار v${doc.currentVersion}).`)
        .then((entry) => {
          setAuditLogs((prev) => [entry, ...prev]);
        })
        .catch(() => {
          // Ignore non-critical audit error
        });
    }
  };

  const handleRecordDownload = (doc: ArchiveDocument, versionInfo: DocumentVersionInfo) => {
    recordAuditEvent(
      doc,
      activeUser,
      'download',
      `تم تنزيل ${versionInfo.fileName} (الإصدار v${versionInfo.version}).`,
    )
      .then((entry) => {
        setAuditLogs((prev) => [entry, ...prev]);
      })
      .catch(() => {
        // Ignore
      });
  };

  const handleSeedSamples = async () => {
    if (!canUploadDocuments(activeUser)) {
      addToast('بدّل الحساب إلى مدير النظام أو محرر لإضافة المستندات التجريبية.', 'info');
      return;
    }
    setSeeding(true);
    try {
      const count = await seedSampleArchive(activeUser);
      await loadWorkspace();
      addToast(`تم إنشاء ${count} مستندات عربية تجريبية (PDF وصور) داخل الأرشيف.`, 'success');
    } catch (err) {
      console.error('Seeding failed:', err);
      addToast('تعذر إنشاء المستندات التجريبية.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visibleDocuments.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (departmentFilter !== 'all' && doc.department !== departmentFilter) return false;
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (dateFrom && doc.documentDate < dateFrom) return false;
      if (dateTo && doc.documentDate > dateTo) return false;
      if (!q) return true;
      return (
        doc.refCode.toLowerCase().includes(q) ||
        doc.title.toLowerCase().includes(q) ||
        doc.clientName.toLowerCase().includes(q) ||
        doc.department.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q) ||
        doc.notes.toLowerCase().includes(q) ||
        doc.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      switch (sortBy) {
        case 'date_desc':
          return b.documentDate.localeCompare(a.documentDate);
        case 'date_asc':
          return a.documentDate.localeCompare(b.documentDate);
        case 'title_asc':
          return a.title.localeCompare(b.title, 'ar');
        case 'size_desc':
          return b.fileSize - a.fileSize;
        case 'updated_desc':
        default:
          return b.updatedAt - a.updatedAt;
      }
    });
  }, [
    visibleDocuments,
    searchQuery,
    categoryFilter,
    departmentFilter,
    statusFilter,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    categoryFilter !== 'all' ||
    departmentFilter !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setDepartmentFilter('all');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const kpis = useMemo(() => {
    let activeCount = 0;
    let reviewCount = 0;
    let totalBytes = 0;
    for (const d of visibleDocuments) {
      if (d.status === 'active') activeCount++;
      if (d.status === 'review') reviewCount++;
      for (const v of d.versions) totalBytes += v.fileSize;
    }
    return { total: visibleDocuments.length, activeCount, reviewCount, totalBytes };
  }, [visibleDocuments]);

  const handleExportIndexCsv = () => {
    if (filteredDocuments.length === 0) {
      addToast('لا توجد مستندات لتصديرها حاليًا.', 'info');
      return;
    }
    const headers = [
      'الرمز المرجعي',
      'العنوان',
      'التصنيف',
      'القسم',
      'العميل / الجهة',
      'تاريخ المستند',
      'الحالة',
      'نطاق الوصول',
      'الإصدار',
      'اسم الملف',
      'الحجم',
      'المالك',
    ];
    const rows = filteredDocuments.map((d) => [
      d.refCode,
      d.title,
      CATEGORY_LABELS[d.category],
      d.department,
      d.clientName,
      d.documentDate,
      STATUS_META[d.status].label,
      VISIBILITY_LABELS[d.visibility].label,
      `v${d.currentVersion}`,
      d.fileName,
      formatBytes(d.fileSize),
      d.ownerName,
    ]);
    const csv = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wathiqa_archive_index.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    addToast(`تم تصدير فهرس ${filteredDocuments.length} مستند بصيغة CSV.`, 'success');
  };

  const navigateTo = (next: WorkspaceSection) => {
    setSection(next);
    setMobileNavOpen(false);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0d4a3e] text-white">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <Archive className="w-4 h-4 text-[#f2d28b]" />
          </div>
          <div>
            <p className="font-display text-lg font-extrabold leading-none tracking-tight">وثيقة</p>
            <p className="text-[10px] text-emerald-100/80 mt-0.5">الأرشفة الإلكترونية</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="إغلاق القائمة"
          className="lg:hidden p-1.5 rounded-md text-emerald-100 hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="التنقل الرئيسي" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#0d4a3e] font-semibold'
                  : 'text-emerald-50/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.id === 'documents' && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    active ? 'text-[#0d4a3e]/80' : 'text-emerald-100/70'
                  }`}
                >
                  {visibleDocuments.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Account Switcher */}
      <div className="p-3.5 border-t border-white/10 bg-[#08332b] shrink-0 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-emerald-100/80">
          <span>الحساب النشط</span>
          <span className="text-[#f2d28b] font-semibold">{ROLE_LABELS[activeUser.role].label}</span>
        </div>
        <select
          aria-label="تبديل الحساب النشط"
          value={activeUser.id}
          onChange={(e) => handleSwitchUser(e.target.value)}
          className="w-full px-2.5 py-2 text-xs font-medium rounded-lg bg-white/10 text-white border border-white/15 focus:outline-none focus:border-[#f2d28b]"
        >
          {users
            .filter((u) => u.isActive)
            .map((u) => (
              <option key={u.id} value={u.id} className="text-slate-900 bg-white">
                {u.name} — {ROLE_LABELS[u.role].label}
              </option>
            ))}
        </select>
        <p className="text-[11px] text-emerald-100/70 truncate">{activeUser.department}</p>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="min-h-screen bg-[#f8fafb] text-slate-900 flex">
      {/* Desktop right sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[82vw] h-full shadow-2xl">{SidebarContent}</div>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-slate-950/50"
          />
        </div>
      )}

      {/* Main content shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="فتح القائمة"
              className="lg:hidden p-2 -mr-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">وثيقة</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-bold text-slate-900 truncate">
                {SECTION_TITLES[section]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {section === 'documents' && visibleDocuments.length > 0 && (
              <button
                type="button"
                onClick={handleExportIndexCsv}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير الفهرس CSV</span>
              </button>
            )}
            {section !== 'upload' && canUploadDocuments(activeUser) && (
              <button
                type="button"
                onClick={() => navigateTo('upload')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0d4a3e] rounded-lg hover:bg-[#115e4f] whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>رفع مستند</span>
              </button>
            )}
          </div>
        </header>

        {/* Workspace body */}
        <main className="flex-1 p-4 sm:p-6">
          {loading ? (
            <div className="max-w-md mx-auto mt-16 text-center text-sm text-slate-500">
              جارٍ تحميل الأرشيف الإلكتروني...
            </div>
          ) : section === 'upload' ? (
            <UploadView
              activeUser={activeUser}
              users={users}
              existingCount={documents.length}
              onCreated={(doc, log) => {
                setDocuments((prev) => [doc, ...prev]);
                setAuditLogs((prev) => [log, ...prev]);
                setSelectedDocId(doc.id);
                setSection('documents');
              }}
              onCancel={() => setSection('documents')}
              onToast={addToast}
            />
          ) : section === 'audit' ? (
            <AuditLogView
              logs={auditLogs}
              visibleDocIds={visibleDocIds}
              activeUser={activeUser}
              onToast={addToast}
            />
          ) : section === 'team' ? (
            <TeamPermissionsView
              users={users}
              activeUser={activeUser}
              onSwitchUser={handleSwitchUser}
              onUsersChanged={(nextUsers) => setUsers(nextUsers)}
              onToast={addToast}
            />
          ) : section === 'analytics' ? (
            <AnalyticsView documents={visibleDocuments} users={users} />
          ) : (
            <div className="space-y-5">
              {/* 4-column flat KPI strip */}
              <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
                  <p className="text-xs text-slate-500 font-medium">المستندات المتاحة</p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {kpis.total}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
                  <p className="text-xs text-slate-500 font-medium">سارية ونشطة</p>
                  <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                    {kpis.activeCount}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
                  <p className="text-xs text-slate-500 font-medium">قيد المراجعة</p>
                  <p className="font-display text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                    {kpis.reviewCount}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
                  <p className="text-xs text-slate-500 font-medium">المساحة المستخدمة</p>
                  <p
                    className="font-mono text-2xl font-semibold text-slate-900 mt-1 tabular-nums text-right"
                    dir="ltr"
                  >
                    {formatBytes(kpis.totalBytes)}
                  </p>
                </div>
              </section>

              {visibleDocuments.length === 0 ? (
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden max-w-4xl mx-auto">
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-5 bg-slate-100">
                      <img
                        src={archiveHeroImg}
                        alt="نظام الأرشفة الإلكترونية وثيقة"
                        className="w-full h-full object-cover aspect-[16/9] md:aspect-auto"
                      />
                    </div>
                    <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
                      {documents.length === 0 ? (
                        <>
                          <h2 className="font-display text-2xl font-bold text-slate-900">
                            الأرشيف الإلكتروني جاهز للبدء
                          </h2>
                          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                            ارفع الفواتير والعقود والمراسلات الرسمية بصيغة PDF أو صور، وصنّفها
                            بالتاريخ والقسم واسم العميل مع تتبع كامل للإصدارات والصلاحيات.
                          </p>
                          <div className="mt-6 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              disabled={seeding || !canUploadDocuments(activeUser)}
                              onClick={handleSeedSamples}
                              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#0d4a3e] rounded-lg hover:bg-[#115e4f] disabled:opacity-60 whitespace-nowrap shrink-0"
                            >
                              {seeding ? 'جارٍ تجهيز الملفات...' : 'إضافة 6 مستندات تجريبية'}
                            </button>
                            {canUploadDocuments(activeUser) && (
                              <button
                                type="button"
                                onClick={() => navigateTo('upload')}
                                className="px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                              >
                                رفع أول مستند
                              </button>
                            )}
                          </div>
                          {!canUploadDocuments(activeUser) && (
                            <p className="text-xs text-slate-500 mt-3">
                              بدّل الحساب إلى مدير النظام أو محرر من أسفل القائمة الجانبية لإضافة
                              المستندات.
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <h2 className="font-display text-xl font-bold text-slate-900">
                            لا توجد مستندات مصرّح لك بمشاهدتها حاليًا
                          </h2>
                          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                            جميع المستندات المحفوظة حاليًا مقيدة أو خاصة بأعضاء آخرين. يمكنك طلب
                            صلاحية الوصول من مدير النظام أو التبديل إلى حساب آخر من أسفل القائمة
                            الجانبية.
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </section>
              ) : (
                <>
                  {/* Search & Filter Toolbar */}
                  <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-col md:flex-row gap-3">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="بحث سريع: الرمز المرجعي، العنوان، العميل، القسم، أو الكلمات المفتاحية..."
                          className="w-full pr-9 pl-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                        />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label="ترتيب المستندات"
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as SortOption)}
                          className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800"
                        >
                          <option value="updated_desc">الأحدث تحديثًا</option>
                          <option value="date_desc">تاريخ المستند (الأحدث)</option>
                          <option value="date_asc">تاريخ المستند (الأقدم)</option>
                          <option value="title_asc">العنوان (أ – ي)</option>
                          <option value="size_desc">الأكبر حجمًا</option>
                        </select>
                        <div className="inline-flex border border-slate-300 rounded-lg overflow-hidden bg-white">
                          <button
                            type="button"
                            onClick={() => setViewMode('table')}
                            aria-label="عرض جدولي"
                            className={`p-2 ${
                              viewMode === 'table'
                                ? 'bg-[#0d4a3e] text-white'
                                : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <List className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            aria-label="عرض بطاقات"
                            className={`p-2 ${
                              viewMode === 'grid'
                                ? 'bg-[#0d4a3e] text-white'
                                : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <LayoutGrid className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Category segmented tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => setCategoryFilter('all')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          categoryFilter === 'all'
                            ? 'bg-[#0d4a3e] text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        الكل ({visibleDocuments.length})
                      </button>
                      {CATEGORIES.map((cat) => {
                        const count = visibleDocuments.filter((d) => d.category === cat).length;
                        const active = categoryFilter === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategoryFilter(cat)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-[#0d4a3e] text-white'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {CATEGORY_LABELS[cat]}
                            {count > 0 ? ` (${count})` : ''}
                          </button>
                        );
                      })}
                    </div>

                    {/* Secondary filters */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      <select
                        aria-label="تصفية حسب القسم"
                        value={departmentFilter}
                        onChange={(e) => setDepartmentFilter(e.target.value)}
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-700"
                      >
                        <option value="all">جميع الأقسام</option>
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="تصفية حسب الحالة"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as DocStatus | 'all')}
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-700"
                      >
                        <option value="all">جميع الحالات</option>
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_META[st].label}
                          </option>
                        ))}
                      </select>

                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                        <span>من</span>
                        <input
                          type="date"
                          value={dateFrom}
                          onChange={(e) => setDateFrom(e.target.value)}
                          className="px-2 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white"
                        />
                      </label>

                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                        <span>إلى</span>
                        <input
                          type="date"
                          value={dateTo}
                          onChange={(e) => setDateTo(e.target.value)}
                          className="px-2 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white"
                        />
                      </label>

                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إعادة ضبط</span>
                        </button>
                      )}
                    </div>
                  </section>

                  {/* Split Documents List + Inspector */}
                  <div
                    className={`grid grid-cols-1 gap-5 items-start ${
                      selectedDoc ? 'xl:grid-cols-[minmax(0,1fr)_430px]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      {filteredDocuments.length === 0 ? (
                        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                          <p className="text-sm font-semibold text-slate-800">
                            لا توجد مستندات مطابقة للبحث
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            جرّب تعديل كلمات البحث أو مسح الفلاتر النشطة.
                          </p>
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="mt-4 px-3.5 py-1.5 text-xs font-semibold text-[#0d4a3e] border border-[#0d4a3e]/40 rounded-md hover:bg-emerald-50/70"
                          >
                            عرض جميع المستندات المتاحة
                          </button>
                        </div>
                      ) : viewMode === 'table' ? (
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                          <div className="overflow-x-auto">
                            <table className="w-full text-right text-sm border-collapse">
                              <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                  <th className="py-3 px-4">المستند</th>
                                  <th className="py-3 px-3 whitespace-nowrap">العميل / القسم</th>
                                  <th className="py-3 px-3 whitespace-nowrap">التاريخ</th>
                                  <th className="py-3 px-3 whitespace-nowrap">الحالة</th>
                                  <th className="py-3 px-3 whitespace-nowrap">الوصول</th>
                                  <th className="py-3 px-3 whitespace-nowrap">الملف</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {filteredDocuments.map((doc) => {
                                  const isSelected = selectedDoc?.id === doc.id;
                                  const isPdf = doc.fileType === 'application/pdf';
                                  const VisIcon =
                                    doc.visibility === 'team_view'
                                      ? Users
                                      : doc.visibility === 'restricted'
                                        ? ShieldCheck
                                        : Lock;
                                  return (
                                    <tr
                                      key={doc.id}
                                      onClick={() => handleSelectDocument(doc)}
                                      className={`cursor-pointer transition-colors ${
                                        isSelected ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                                      }`}
                                    >
                                      <td className="py-3 px-4 min-w-[220px]">
                                        <div className="flex items-start gap-2.5">
                                          {isPdf ? (
                                            <FileText className="w-4 h-4 text-[#0d4a3e] mt-0.5 shrink-0" />
                                          ) : (
                                            <FileImage className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                                          )}
                                          <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-900 leading-snug">
                                              {doc.title}
                                            </p>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                              <span className="font-mono tabular-nums">
                                                {doc.refCode}
                                              </span>
                                              {' · '}
                                              {CATEGORY_LABELS[doc.category]}
                                            </p>
                                          </div>
                                        </div>
                                      </td>
                                      <td className="py-3 px-3 min-w-[160px]">
                                        <p className="text-xs font-medium text-slate-800">
                                          {doc.clientName}
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                          {doc.department}
                                        </p>
                                      </td>
                                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                        {doc.documentDate}
                                      </td>
                                      <td className="py-3 px-3 whitespace-nowrap">
                                        <StatusLabel status={doc.status} />
                                      </td>
                                      <td className="py-3 px-3 whitespace-nowrap">
                                        <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                                          <VisIcon className="w-3.5 h-3.5 text-slate-400" />
                                          <span>{VISIBILITY_LABELS[doc.visibility].label}</span>
                                        </span>
                                      </td>
                                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                                        {isPdf ? 'PDF' : 'IMG'} · {formatBytes(doc.fileSize)}
                                        {doc.currentVersion > 1 ? ` · v${doc.currentVersion}` : ''}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {filteredDocuments.map((doc) => {
                            const isSelected = selectedDoc?.id === doc.id;
                            const isPdf = doc.fileType === 'application/pdf';
                            return (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => handleSelectDocument(doc)}
                                className={`text-right p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                                  isSelected
                                    ? 'border-[#0d4a3e] bg-emerald-50/70'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-2">
                                    <span className="font-mono tabular-nums">{doc.refCode}</span>
                                    <StatusLabel status={doc.status} />
                                  </div>
                                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                                    {doc.title}
                                  </h3>
                                  <p className="text-xs text-slate-600 mt-1">{doc.clientName}</p>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {CATEGORY_LABELS[doc.category]} · {doc.department}
                                  </p>
                                </div>
                                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                                  <span>{doc.documentDate}</span>
                                  <span>
                                    {isPdf ? 'PDF' : 'IMAGE'} · {formatBytes(doc.fileSize)}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Single responsive inspector (drawer on mobile/tablet, sticky panel on xl+) */}
                    {selectedDoc && (
                      <div className="fixed inset-0 z-40 flex justify-end xl:sticky xl:inset-x-auto xl:bottom-auto xl:top-20 xl:z-auto xl:block xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
                        <button
                          type="button"
                          aria-label="إغلاق المعاينة"
                          onClick={() => setSelectedDocId(null)}
                          className="flex-1 bg-slate-950/50 xl:hidden"
                        />
                        <div className="w-full max-w-md bg-[#f8fafb] h-full overflow-y-auto p-3 shadow-2xl xl:max-w-none xl:bg-transparent xl:h-auto xl:overflow-visible xl:p-0 xl:shadow-none">
                          <DocumentInspector
                            doc={selectedDoc}
                            activeUser={activeUser}
                            users={users}
                            auditLogs={auditLogs}
                            onClose={() => setSelectedDocId(null)}
                            onUpdated={(updated, log) => {
                              setDocuments((prev) =>
                                prev.map((d) => (d.id === updated.id ? updated : d)),
                              );
                              setAuditLogs((prev) => [log, ...prev]);
                            }}
                            onDeleted={(docId, log) => {
                              setDocuments((prev) => prev.filter((d) => d.id !== docId));
                              setAuditLogs((prev) => [log, ...prev]);
                              setSelectedDocId(null);
                            }}
                            onRecordDownload={handleRecordDownload}
                            onToast={addToast}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WathiqaWorkspace />
    </ErrorBoundary>
  );
}
