import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  FileImage,
  FileText,
  Lock,
  ShieldCheck,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import documentScanImg from '../assets/images/document_scan.jpg';
import {
  CATEGORY_LABELS,
  DEPARTMENTS,
  MAX_FILE_SIZE_BYTES,
  ROLE_LABELS,
  STATUS_META,
  VISIBILITY_LABELS,
  type AccessLevel,
  type ArchiveDocument,
  type AuditLogEntry,
  type DocCategory,
  type DocStatus,
  type VisibilityMode,
  type WorkspaceUser,
} from '../types';
import { createDocumentWithBlob } from '../lib/archiveDb';
import {
  canUploadDocuments,
  formatBytes,
  generateId,
  generateRefCode,
  getTodayIso,
  inferMimeType,
  isSupportedFile,
} from '../lib/helpers';

interface UploadViewProps {
  activeUser: WorkspaceUser;
  users: WorkspaceUser[];
  existingCount: number;
  onCreated: (doc: ArchiveDocument, log: AuditLogEntry) => void;
  onCancel: () => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as DocCategory[];
const STATUSES: DocStatus[] = ['active', 'review', 'archived', 'expired'];
const VISIBILITIES: VisibilityMode[] = ['team_view', 'restricted', 'private'];

export function UploadView({
  activeUser,
  users,
  existingCount,
  onCreated,
  onCancel,
  onToast,
}: UploadViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocCategory>('invoice');
  const [department, setDepartment] = useState(
    DEPARTMENTS.includes(activeUser.department) ? activeUser.department : DEPARTMENTS[0],
  );
  const [clientName, setClientName] = useState('');
  const [documentDate, setDocumentDate] = useState(getTodayIso());
  const [status, setStatus] = useState<DocStatus>('active');
  const [tagsInput, setTagsInput] = useState('');
  const [notes, setNotes] = useState('');
  const [visibility, setVisibility] = useState<VisibilityMode>('team_view');
  const [permissions, setPermissions] = useState<Record<string, AccessLevel>>({});
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const mime = inferMimeType(selectedFile);
    if (!mime.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const assignableUsers = users.filter((u) => u.id !== activeUser.id && u.role !== 'admin');

  if (!canUploadDocuments(activeUser)) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center mt-8">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900 mb-2">
          صلاحيتك لا تسمح برفع مستندات جديدة
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          الحساب النشط ({activeUser.name} · {ROLE_LABELS[activeUser.role].label}) مخصّص للمشاهدة
          والتنزيل فقط. لرفع ملفات جديدة، يرجى التواصل مع مدير النظام أو التبديل إلى حساب محرر أو
          مدير من أسفل القائمة الجانبية.
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0d4a3e] rounded-lg hover:bg-[#115e4f] whitespace-nowrap shrink-0"
        >
          العودة إلى سجل المستندات
        </button>
      </div>
    );
  }

  const acceptFile = (file: File | undefined) => {
    setErrorMsg('');
    if (!file) return;
    if (!isSupportedFile(file)) {
      setErrorMsg('صيغة الملف غير مدعومة. يرجى اختيار ملف PDF أو صورة (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMsg(
        `حجم الملف يتجاوز الحد الأقصى المسموح (${formatBytes(MAX_FILE_SIZE_BYTES)}).`,
      );
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      const cleaned = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleaned);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    acceptFile(e.target.files?.[0]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedFile) {
      setErrorMsg('يرجى إرفاق ملف PDF أو صورة للمستند أولاً.');
      return;
    }
    if (title.trim().length < 3) {
      setErrorMsg('يرجى إدخال عنوان واضح للمستند (3 أحرف على الأقل).');
      return;
    }
    if (!clientName.trim()) {
      setErrorMsg('يرجى إدخال اسم العميل أو الجهة المعنية بالمستند.');
      return;
    }
    if (!documentDate) {
      setErrorMsg('يرجى تحديد تاريخ المستند.');
      return;
    }

    setSubmitting(true);
    try {
      const now = Date.now();
      const mime = inferMimeType(selectedFile);
      const parsedTags = tagsInput
        .split(/[،,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);

      const cleanPermissions: Record<string, AccessLevel> = {};
      if (visibility !== 'private') {
        for (const u of assignableUsers) {
          const level = permissions[u.id];
          if (level && level !== 'none') {
            cleanPermissions[u.id] = u.role === 'viewer' && level === 'edit' ? 'view' : level;
          }
        }
      }

      const refCode = generateRefCode(existingCount);
      const record: ArchiveDocument = {
        id: generateId('doc'),
        refCode,
        title: title.trim(),
        category,
        department,
        clientName: clientName.trim(),
        documentDate,
        status,
        visibility,
        permissions: cleanPermissions,
        ownerId: activeUser.id,
        ownerName: activeUser.name,
        currentVersion: 1,
        fileName: selectedFile.name,
        fileType: mime,
        fileSize: selectedFile.size,
        versions: [
          {
            version: 1,
            fileName: selectedFile.name,
            fileType: mime,
            fileSize: selectedFile.size,
            uploadedBy: activeUser.name,
            uploadedAt: now,
            note: 'النسخة الأولى المرفوعة في الأرشيف',
          },
        ],
        tags: parsedTags,
        notes: notes.trim(),
        createdAt: now,
        updatedAt: now,
      };

      const log = await createDocumentWithBlob(
        record,
        selectedFile,
        activeUser,
        `تم رفع ${selectedFile.name} (${formatBytes(selectedFile.size)}) — التصنيف: ${CATEGORY_LABELS[category]}.`,
      );

      onToast(`تمت أرشفة المستند بنجاح برمز مرجعي ${refCode}.`, 'success');
      onCreated(record, log);
    } catch (err) {
      console.error('Upload failed:', err);
      setErrorMsg('تعذر حفظ المستند داخل الأرشيف المحلي. يرجى المحاولة مرة أخرى.');
      onToast('فشل حفظ المستند.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fileMime = selectedFile ? inferMimeType(selectedFile) : '';
  const isPdf = fileMime === 'application/pdf';

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h2 className="font-display text-2xl font-bold text-slate-900">رفع وأرشفة مستند جديد</h2>
        <p className="text-sm text-slate-600 mt-1">
          أرفق ملف PDF أو صورة ضوئية، وصنّفه بالتاريخ واسم العميل والقسم، وحدد صلاحية المشاهدة أو
          التعديل قبل الحفظ.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* File Dropzone */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h3 className="font-display text-base font-bold text-slate-900 mb-3">
              1. اختيار الملف الرقمي
            </h3>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />

            {!selectedFile ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-[#0d4a3e] bg-emerald-50/60'
                    : 'border-slate-300 bg-slate-50/70 hover:border-[#0d4a3e]/60 hover:bg-emerald-50/30'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 text-[#0d4a3e] flex items-center justify-center mx-auto mb-3">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  اسحب الملف وأفلته هنا، أو اضغط للاستعراض من جهازك
                </p>
                <p className="text-xs text-slate-500 mt-1.5">
                  الصيغ المدعومة: PDF · PNG · JPG · WEBP · الحد الأقصى 20 MB
                </p>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50">
                <div className="w-20 h-20 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={selectedFile.name}
                      className="w-full h-full object-cover"
                    />
                  ) : isPdf ? (
                    <FileText className="w-8 h-8 text-[#0d4a3e]" />
                  ) : (
                    <FileImage className="w-8 h-8 text-[#0d4a3e]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate" dir="ltr">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
                    {isPdf ? 'PDF' : 'IMAGE'} · {formatBytes(selectedFile.size)}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-[#0d4a3e] hover:underline mt-2"
                  >
                    استبدال الملف بملف آخر
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="إزالة الملف"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </section>

          {/* Classification & Metadata */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h3 className="font-display text-base font-bold text-slate-900 mb-4">
              2. بيانات التصنيف والفهرسة
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="doc-title">
                  عنوان المستند <span className="text-red-600">*</span>
                </label>
                <input
                  id="doc-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: فاتورة توريد أجهزة حاسب — ديسمبر 2026"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e] focus:ring-2 focus:ring-[#0d4a3e]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="doc-category">
                  التصنيف <span className="text-red-600">*</span>
                </label>
                <select
                  id="doc-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DocCategory)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="doc-department">
                  القسم المختص <span className="text-red-600">*</span>
                </label>
                <select
                  id="doc-department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="doc-client">
                  اسم العميل أو الجهة <span className="text-red-600">*</span>
                </label>
                <input
                  id="doc-client"
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="مثال: شركة النيل للتقنية"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="doc-date">
                  تاريخ المستند <span className="text-red-600">*</span>
                </label>
                <input
                  id="doc-date"
                  type="date"
                  required
                  value={documentDate}
                  onChange={(e) => setDocumentDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="doc-status">
                  حالة المستند
                </label>
                <select
                  id="doc-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as DocStatus)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="doc-tags">
                  كلمات مفتاحية (اختياري)
                </label>
                <input
                  id="doc-tags"
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="افصل بفاصلة: ضريبية، توريدات، 2026"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="doc-notes">
                  ملاحظات إضافية
                </label>
                <textarea
                  id="doc-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="أي تفاصيل تساعد الفريق عند مراجعة هذا المستند أو البحث عنه لاحقًا..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                />
              </div>
            </div>
          </section>

          {/* Visibility & Permissions */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h3 className="font-display text-base font-bold text-slate-900 mb-1">
              3. نطاق الوصول وصلاحيات الفريق
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              يحتفظ صاحب المستند ومدير النظام بصلاحية التعديل الكاملة تلقائيًا.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              {VISIBILITIES.map((mode) => {
                const active = visibility === mode;
                const Icon = mode === 'team_view' ? Users : mode === 'restricted' ? ShieldCheck : Lock;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setVisibility(mode)}
                    className={`text-right p-3.5 rounded-xl border transition-colors ${
                      active
                        ? 'border-[#0d4a3e] bg-emerald-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#0d4a3e]' : 'text-slate-500'
                        }`}
                      />
                      <span
                        className={`text-xs font-bold ${
                          active ? 'text-[#0d4a3e]' : 'text-slate-900'
                        }`}
                      >
                        {VISIBILITY_LABELS[mode].label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {VISIBILITY_LABELS[mode].hint}
                    </p>
                  </button>
                );
              })}
            </div>

            {visibility !== 'private' && assignableUsers.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    صلاحيات مخصصة لكل عضو (اختياري)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {visibility === 'team_view'
                      ? 'الافتراضي للجميع: مشاهدة'
                      : 'الافتراضي للجميع: دون وصول'}
                  </span>
                </div>
                <div className="divide-y divide-slate-200">
                  {assignableUsers.map((member) => {
                    const currentVal =
                      permissions[member.id] ?? (visibility === 'team_view' ? 'view' : 'none');
                    return (
                      <div
                        key={member.id}
                        className="px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{member.name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {member.department} · {ROLE_LABELS[member.role].label}
                            {!member.isActive ? ' · موقوف' : ''}
                          </p>
                        </div>
                        <select
                          aria-label={`صلاحية ${member.name}`}
                          value={currentVal}
                          disabled={!member.isActive}
                          onChange={(e) =>
                            setPermissions((prev) => ({
                              ...prev,
                              [member.id]: e.target.value as AccessLevel,
                            }))
                          }
                          className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800 disabled:bg-slate-100 disabled:text-slate-400 shrink-0"
                        >
                          {visibility === 'restricted' && <option value="none">دون وصول</option>}
                          <option value="view">مشاهدة وتنزيل</option>
                          {member.role !== 'viewer' && <option value="edit">تعديل وإصدارات</option>}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700 font-medium"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0d4a3e] rounded-lg hover:bg-[#115e4f] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? 'جارٍ حفظ المستند...' : 'حفظ وأرشفة المستند'}
            </button>
          </div>
        </div>

        {/* Right/Side guidance panel */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <img
              src={documentScanImg}
              alt="تنظيم ومسح المستندات الورقية"
              className="w-full aspect-[4/3] object-cover"
            />
            <div className="p-5">
              <h4 className="font-display text-base font-bold text-slate-900 mb-2">
                إرشادات الأرشفة السليمة
              </h4>
              <ul className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
                <li>
                  <span className="font-semibold text-slate-800">التسمية الواضحة: </span>
                  اذكر نوع المستند والجهة والشهر في العنوان ليسهل استرجاعه فورًا عند البحث.
                </li>
                <li>
                  <span className="font-semibold text-slate-800">الرمز المرجعي التلقائي: </span>
                  يُصدر النظام رمزًا فريدًا مثل <span className="font-mono">DOC-2026-0107</span>{' '}
                  ويحفظ الملف كإصدار أول <span className="font-mono">v1</span>.
                </li>
                <li>
                  <span className="font-semibold text-slate-800">الحفظ المحلي الآمن: </span>
                  تُخزَّن ملفات PDF والصور الفعلية داخل قاعدة بيانات المتصفح (IndexedDB) وتبقى
                  متاحة بعد إعادة التحميل.
                </li>
                <li>
                  <span className="font-semibold text-slate-800">تتبع الإصدارات: </span>
                  يمكنك لاحقًا رفع نسخة محدّثة من داخل لوحة تفاصيل المستند مع الاحتفاظ بالنسخ
                  السابقة.
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
