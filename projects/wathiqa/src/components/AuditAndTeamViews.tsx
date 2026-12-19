import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Download,
  FileText,
  HardDrive,
  Lock,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AUDIT_ACTION_LABELS,
  CATEGORY_LABELS,
  DEPARTMENTS,
  ROLE_LABELS,
  type ArchiveDocument,
  type AuditAction,
  type AuditLogEntry,
  type DocCategory,
  type UserRole,
  type WorkspaceUser,
} from '../types';
import { saveUser } from '../lib/archiveDb';
import { formatBytes, formatDateTimeArabic, generateId } from '../lib/helpers';

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

function triggerCsvDownload(filename: string, headers: string[], rows: string[][]): void {
  const lines = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* =========================================================================
 * 1. AUDIT LOG VIEW
 * ========================================================================= */
const AUDIT_ACTIONS = Object.keys(AUDIT_ACTION_LABELS) as AuditAction[];

export function AuditLogView({
  logs,
  visibleDocIds,
  activeUser,
  onToast,
}: {
  logs: AuditLogEntry[];
  visibleDocIds: Set<string>;
  activeUser: WorkspaceUser;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}) {
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<AuditAction | 'all'>('all');

  const scopedLogs = useMemo(() => {
    if (activeUser.role === 'admin') return logs;
    return logs.filter(
      (entry) => visibleDocIds.has(entry.documentId) || entry.actorId === activeUser.id,
    );
  }, [logs, visibleDocIds, activeUser]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedLogs.filter((entry) => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) return false;
      if (!q) return true;
      return (
        entry.documentRef.toLowerCase().includes(q) ||
        entry.documentTitle.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q)
      );
    });
  }, [scopedLogs, query, actionFilter]);

  const handleExport = () => {
    if (filtered.length === 0) {
      onToast('لا توجد سجلات لتصديرها.', 'info');
      return;
    }
    triggerCsvDownload(
      'wathiqa_audit_log.csv',
      ['التاريخ والوقت', 'الإجراء', 'الرمز المرجعي', 'المستند', 'المستخدم', 'الدور', 'التفاصيل'],
      filtered.map((e) => [
        formatDateTimeArabic(e.createdAt),
        AUDIT_ACTION_LABELS[e.action],
        e.documentRef,
        e.documentTitle,
        e.actorName,
        ROLE_LABELS[e.actorRole].label,
        e.detail,
      ]),
    );
    onToast(`تم تصدير ${filtered.length} سجل تدقيق بصيغة CSV.`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">سجل التتبع والتدقيق</h2>
          <p className="text-sm text-slate-600 mt-1">
            {activeUser.role === 'admin'
              ? 'متابعة كاملة لجميع عمليات الرفع والمعاينة والتنزيل والتعديل وتحديث الصلاحيات.'
              : 'تظهر العمليات المرتبطة بالمستندات المتاحة لك أو التي قمت بتنفيذها فقط.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>تصدير السجل CSV</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالرمز المرجعي أو عنوان المستند أو اسم الموظف..."
            className="w-full pr-9 pl-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0d4a3e]"
          />
        </div>
        <select
          aria-label="تصفية حسب نوع الإجراء"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value as AuditAction | 'all')}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 sm:w-52"
        >
          <option value="all">جميع الإجراءات</option>
          {AUDIT_ACTIONS.map((act) => (
            <option key={act} value={act}>
              {AUDIT_ACTION_LABELS[act]}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            لا توجد عمليات مطابقة لمعايير البحث الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">الإجراء</th>
                  <th className="py-3 px-4">المستند</th>
                  <th className="py-3 px-4 whitespace-nowrap">المستخدم</th>
                  <th className="py-3 px-4">التفاصيل</th>
                  <th className="py-3 px-4 whitespace-nowrap">الوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          entry.action === 'delete'
                            ? 'text-red-700'
                            : entry.action === 'permission'
                              ? 'text-amber-700'
                              : entry.action === 'upload' || entry.action === 'new_version'
                                ? 'text-emerald-700'
                                : 'text-slate-700'
                        }`}
                      >
                        {AUDIT_ACTION_LABELS[entry.action]}
                      </span>
                    </td>
                    <td className="py-3 px-4 min-w-[180px]">
                      <p className="text-xs font-semibold text-slate-900">{entry.documentTitle}</p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500">
                        {entry.documentRef}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="text-xs font-medium text-slate-900">{entry.actorName}</p>
                      <p className="text-[11px] text-slate-500">
                        {ROLE_LABELS[entry.actorRole].label}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-md">{entry.detail}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTimeArabic(entry.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================================
 * 2. TEAM & PERMISSIONS VIEW
 * ========================================================================= */
const ROLES: UserRole[] = ['admin', 'editor', 'viewer'];

export function TeamPermissionsView({
  users,
  activeUser,
  onSwitchUser,
  onUsersChanged,
  onToast,
}: {
  users: WorkspaceUser[];
  activeUser: WorkspaceUser;
  onSwitchUser: (userId: string) => void;
  onUsersChanged: (nextUsers: WorkspaceUser[]) => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [role, setRole] = useState<UserRole>('viewer');
  const [saving, setSaving] = useState(false);

  const isAdmin = activeUser.role === 'admin';

  const handleRoleChange = async (member: WorkspaceUser, nextRole: UserRole) => {
    if (!isAdmin) return;
    if (member.id === activeUser.id && nextRole !== 'admin') {
      onToast('لا يمكنك تخفيض صلاحية الحساب النشط الذي تستخدمه حاليًا.', 'error');
      return;
    }
    const updated: WorkspaceUser = { ...member, role: nextRole };
    await saveUser(updated);
    onUsersChanged(users.map((u) => (u.id === updated.id ? updated : u)));
    onToast(`تم تحديث دور ${member.name} إلى «${ROLE_LABELS[nextRole].label}».`, 'success');
  };

  const handleToggleActive = async (member: WorkspaceUser) => {
    if (!isAdmin) return;
    if (member.id === activeUser.id) {
      onToast('لا يمكنك تعطيل الحساب النشط حاليًا.', 'error');
      return;
    }
    const updated: WorkspaceUser = { ...member, isActive: !member.isActive };
    await saveUser(updated);
    onUsersChanged(users.map((u) => (u.id === updated.id ? updated : u)));
    onToast(
      updated.isActive ? `تم تفعيل حساب ${member.name}.` : `تم إيقاف حساب ${member.name}.`,
      'info',
    );
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (name.trim().length < 2 || !email.trim().includes('@')) {
      onToast('يرجى إدخال اسم العضو وبريده الإلكتروني بشكل صحيح.', 'error');
      return;
    }
    setSaving(true);
    try {
      const newUser: WorkspaceUser = {
        id: generateId('usr'),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        department,
        role,
        isActive: true,
        createdAt: Date.now(),
      };
      await saveUser(newUser);
      onUsersChanged([...users, newUser]);
      setName('');
      setEmail('');
      setRole('viewer');
      onToast(`تمت إضافة ${newUser.name} إلى فريق العمل.`, 'success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">الفريق والصلاحيات</h2>
        <p className="text-sm text-slate-600 mt-1">
          بدّل بين حسابات الفريق بضغطة واحدة لتجربة صلاحيات المشاهدة والتعديل والمستندات المقيدة
          مباشرة، أو أضف أعضاء جدد من حساب مدير النظام.
        </p>
      </div>

      {/* Role summary strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {ROLES.map((r) => (
          <div key={r} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-sm font-bold text-[#0d4a3e] font-display">{ROLE_LABELS[r].label}</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{ROLE_LABELS[r].desc}</p>
          </div>
        ))}
      </div>

      {/* Quick account switcher cards */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-bold text-slate-900">
          التبديل السريع بين الحسابات
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {users
            .filter((u) => u.isActive)
            .map((member) => {
              const isCurrent = member.id === activeUser.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onSwitchUser(member.id)}
                  className={`text-right p-4 rounded-xl border transition-colors ${
                    isCurrent
                      ? 'border-[#0d4a3e] bg-emerald-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-[#0d4a3e]">
                      {ROLE_LABELS[member.role].label}
                    </span>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                        <Check className="w-3.5 h-3.5" />
                        <span>نشط</span>
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-slate-900 truncate">{member.name}</p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">{member.department}</p>
                </button>
              );
            })}
        </div>
      </section>

      {/* Members management table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-900">
            قائمة الأعضاء ({users.length})
          </h3>
          {!isAdmin && (
            <span className="text-xs text-slate-500">تعديل الأدوار متاح لمدير النظام فقط</span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">الاسم</th>
                <th className="py-3 px-4">البريد الإلكتروني</th>
                <th className="py-3 px-4">القسم</th>
                <th className="py-3 px-4">الدور</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                    {member.name}
                    {member.id === activeUser.id && (
                      <span className="text-xs font-normal text-slate-500 mr-1.5">(أنت)</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono text-slate-600" dir="ltr">
                    {member.email}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                    {member.department}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {isAdmin ? (
                      <select
                        aria-label={`دور ${member.name}`}
                        value={member.role}
                        disabled={member.id === activeUser.id}
                        onChange={(e) => handleRoleChange(member, e.target.value as UserRole)}
                        className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r].label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs font-medium text-slate-800">
                        {ROLE_LABELS[member.role].label}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {isAdmin && member.id !== activeUser.id ? (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(member)}
                        className={`text-xs font-semibold hover:underline ${
                          member.isActive ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {member.isActive ? 'نشط (إيقاف)' : 'موقوف (تفعيل)'}
                      </button>
                    ) : (
                      <span
                        className={`text-xs font-semibold ${
                          member.isActive ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {member.isActive ? 'نشط' : 'موقوف'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add new member form (admin only) */}
      {isAdmin && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <UserPlus className="w-4 h-4 text-[#0d4a3e]" />
            <h3 className="font-display text-base font-bold text-slate-900">إضافة عضو جديد</h3>
          </div>
          <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="الاسم الكامل"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0d4a3e]"
            />
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.eg"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0d4a3e]"
            />
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r].label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0d4a3e] rounded-lg hover:bg-[#115e4f] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {saving ? 'جارٍ الإضافة...' : 'إضافة العضو'}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

/* =========================================================================
 * 3. ANALYTICS VIEW (SVG horizontal bars — zero inline styles)
 * ========================================================================= */
function RtlSvgBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.max(value > 0 ? 4 : 0, Math.round((value / max) * 100)) : 0;
  return (
    <svg
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="w-full h-2 rounded-sm overflow-hidden"
    >
      <rect x="0" y="0" width="100" height="8" className="fill-slate-100" />
      <rect x={100 - pct} y="0" width={pct} height="8" className="fill-[#0d4a3e]" />
    </svg>
  );
}

export function AnalyticsView({
  documents,
  users,
}: {
  documents: ArchiveDocument[];
  users: WorkspaceUser[];
}) {
  const stats = useMemo(() => {
    let totalBytes = 0;
    let pdfCount = 0;
    let imageCount = 0;
    let restrictedCount = 0;
    let totalVersions = 0;

    const byCategory = new Map<DocCategory, number>();
    const byDepartment = new Map<string, number>();

    for (const doc of documents) {
      totalVersions += doc.versions.length;
      for (const v of doc.versions) {
        totalBytes += v.fileSize;
      }
      if (doc.fileType === 'application/pdf') pdfCount++;
      else if (doc.fileType.startsWith('image/')) imageCount++;
      if (doc.visibility === 'restricted' || doc.visibility === 'private') restrictedCount++;

      byCategory.set(doc.category, (byCategory.get(doc.category) ?? 0) + 1);
      byDepartment.set(doc.department, (byDepartment.get(doc.department) ?? 0) + 1);
    }

    const categoryRows = (Object.keys(CATEGORY_LABELS) as DocCategory[])
      .map((cat) => ({ label: CATEGORY_LABELS[cat], count: byCategory.get(cat) ?? 0 }))
      .sort((a, b) => b.count - a.count);

    const departmentRows = DEPARTMENTS.map((dept) => ({
      label: dept,
      count: byDepartment.get(dept) ?? 0,
    })).sort((a, b) => b.count - a.count);

    return {
      totalBytes,
      pdfCount,
      imageCount,
      restrictedCount,
      totalVersions,
      categoryRows,
      maxCat: Math.max(1, ...categoryRows.map((r) => r.count)),
      departmentRows,
      maxDept: Math.max(1, ...departmentRows.map((r) => r.count)),
    };
  }, [documents]);

  const activeUsersCount = users.filter((u) => u.isActive).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">التقارير وإحصائيات الأرشيف</h2>
        <p className="text-sm text-slate-600 mt-1">
          ملخص فوري لحجم المستندات المتاحة لك وتوزيعها حسب التصنيف والقسم ومستوى السرية.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">إجمالي المستندات</span>
            <FileText className="w-4 h-4" />
          </div>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {documents.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            بإجمالي {stats.totalVersions} إصدار محفوظ
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">المساحة المستخدمة</span>
            <HardDrive className="w-4 h-4" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums" dir="ltr">
            {formatBytes(stats.totalBytes)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {stats.pdfCount} PDF · {stats.imageCount} صورة
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">مقيدة أو خاصة</span>
            <Lock className="w-4 h-4" />
          </div>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats.restrictedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">محمية بصلاحيات وصول مخصصة</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">أعضاء الفريق النشطون</span>
            <Users className="w-4 h-4" />
          </div>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {activeUsersCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-[#0d4a3e]" />
            <span>من أصل {users.length} حساب مسجل</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-bold text-slate-900 mb-4">
            توزيع المستندات حسب التصنيف
          </h3>
          <div className="space-y-3.5">
            {stats.categoryRows.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{row.label}</span>
                  <span className="font-mono tabular-nums text-slate-600">{row.count}</span>
                </div>
                <RtlSvgBar value={row.count} max={stats.maxCat} />
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-bold text-slate-900 mb-4">
            توزيع المستندات حسب القسم
          </h3>
          <div className="space-y-3.5">
            {stats.departmentRows.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{row.label}</span>
                  <span className="font-mono tabular-nums text-slate-600">{row.count}</span>
                </div>
                <RtlSvgBar value={row.count} max={stats.maxDept} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
