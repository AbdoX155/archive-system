import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Download,
  Eye,
  FileText,
  History,
  Lock,
  Maximize2,
  Pencil,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AUDIT_ACTION_LABELS,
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
  type DocumentVersionInfo,
  type VisibilityMode,
  type WorkspaceUser,
} from '../types';
import {
  deleteDocumentWithBlobs,
  getDocumentBlob,
  updateDocumentWithLog,
} from '../lib/archiveDb';
import {
  canDeleteDocument,
  canManageDocumentPermissions,
  formatBytes,
  formatDateTimeArabic,
  inferMimeType,
  isSupportedFile,
  resolveDocumentAccess,
} from '../lib/helpers';
import { StatusLabel } from './StatusLabel';

interface DocumentInspectorProps {
  doc: ArchiveDocument;
  activeUser: WorkspaceUser;
  users: WorkspaceUser[];
  auditLogs: AuditLogEntry[];
  onClose: () => void;
  onUpdated: (doc: ArchiveDocument, log: AuditLogEntry) => void;
  onDeleted: (docId: string, log: AuditLogEntry) => void;
  onRecordDownload: (doc: ArchiveDocument, versionInfo: DocumentVersionInfo) => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

type InspectorTab = 'details' | 'permissions' | 'history';

const CATEGORIES = Object.keys(CATEGORY_LABELS) as DocCategory[];
const STATUSES: DocStatus[] = ['active', 'review', 'archived', 'expired'];
const VISIBILITIES: VisibilityMode[] = ['team_view', 'restricted', 'private'];

export function DocumentInspector({
  doc,
  activeUser,
  users,
  auditLogs,
  onClose,
  onUpdated,
  onDeleted,
  onRecordDownload,
  onToast,
}: DocumentInspectorProps) {
  const versionInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<InspectorTab>('details');
  const [previewVersion, setPreviewVersion] = useState<number>(doc.currentVersion);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadingBlob, setLoadingBlob] = useState(true);
  const [expandedPreview, setExpandedPreview] = useState(false);

  // Edit state
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(doc.title);
  const [editCategory, setEditCategory] = useState<DocCategory>(doc.category);
  const [editDepartment, setEditDepartment] = useState(doc.department);
  const [editClientName, setEditClientName] = useState(doc.clientName);
  const [editDate, setEditDate] = useState(doc.documentDate);
  const [editStatus, setEditStatus] = useState<DocStatus>(doc.status);
  const [editTags, setEditTags] = useState(doc.tags.join('، '));
  const [editNotes, setEditNotes] = useState(doc.notes);
  const [savingMeta, setSavingMeta] = useState(false);

  // New version state
  const [versionNote, setVersionNote] = useState('');
  const [uploadingVersion, setUploadingVersion] = useState(false);

  // Permissions state
  const [visDraft, setVisDraft] = useState<VisibilityMode>(doc.visibility);
  const [permDraft, setPermDraft] = useState<Record<string, AccessLevel>>(doc.permissions);
  const [savingPerms, setSavingPerms] = useState(false);

  // Delete 2-step inline confirmation
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const access = resolveDocumentAccess(doc, activeUser);
  const canEdit = access === 'edit';
  const canManagePerms = canManageDocumentPermissions(doc, activeUser);
  const canDelete = canDeleteDocument(doc, activeUser);

  useEffect(() => {
    setActiveTab('details');
    setIsEditing(false);
    setConfirmDelete(false);
    setExpandedPreview(false);
    setVersionNote('');
  }, [doc.id]);

  useEffect(() => {
    setPreviewVersion(doc.currentVersion);
    setEditTitle(doc.title);
    setEditCategory(doc.category);
    setEditDepartment(doc.department);
    setEditClientName(doc.clientName);
    setEditDate(doc.documentDate);
    setEditStatus(doc.status);
    setEditTags(doc.tags.join('، '));
    setEditNotes(doc.notes);
    setVisDraft(doc.visibility);
    setPermDraft(doc.permissions);
  }, [doc]);

  useEffect(() => {
    let cancelled = false;
    let currentUrl: string | null = null;
    setLoadingBlob(true);
    setBlobUrl(null);

    getDocumentBlob(doc.id, previewVersion)
      .then((blob) => {
        if (cancelled) return;
        if (blob) {
          currentUrl = URL.createObjectURL(blob);
          setBlobUrl(currentUrl);
        }
      })
      .catch((err) => {
        console.error('Failed to load document blob:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingBlob(false);
      });

    return () => {
      cancelled = true;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [doc.id, previewVersion]);

  const activeVersionInfo: DocumentVersionInfo =
    doc.versions.find((v) => v.version === previewVersion) ?? {
      version: doc.currentVersion,
      fileName: doc.fileName,
      fileType: doc.fileType,
      fileSize: doc.fileSize,
      uploadedBy: doc.ownerName,
      uploadedAt: doc.updatedAt,
      note: '',
    };

  const isPdf = activeVersionInfo.fileType === 'application/pdf';
  const isImage = activeVersionInfo.fileType.startsWith('image/');

  const docLogs = auditLogs.filter((entry) => entry.documentId === doc.id);
  const assignableUsers = users.filter((u) => u.role !== 'admin' && u.id !== doc.ownerId);

  const handleDownload = async () => {
    try {
      const blob = await getDocumentBlob(doc.id, previewVersion);
      if (!blob) {
        onToast('تعذر العثور على ملف هذا الإصدار.', 'error');
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = activeVersionInfo.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onRecordDownload(doc, activeVersionInfo);
    } catch (err) {
      console.error('Download failed:', err);
      onToast('فشل تنزيل الملف.', 'error');
    }
  };

  const handleSaveMeta = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (editTitle.trim().length < 3 || !editClientName.trim()) {
      onToast('يرجى إدخال عنوان المستند واسم العميل.', 'error');
      return;
    }

    setSavingMeta(true);
    try {
      const parsedTags = editTags
        .split(/[،,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);

      const statusChanged = editStatus !== doc.status;
      const updated: ArchiveDocument = {
        ...doc,
        title: editTitle.trim(),
        category: editCategory,
        department: editDepartment,
        clientName: editClientName.trim(),
        documentDate: editDate,
        status: editStatus,
        tags: parsedTags,
        notes: editNotes.trim(),
        updatedAt: Date.now(),
      };

      const detail = statusChanged
        ? `تم تحديث البيانات وتغيير الحالة إلى «${STATUS_META[editStatus].label}».`
        : 'تم تعديل بيانات التصنيف والفهرسة للمستند.';

      const log = await updateDocumentWithLog(
        updated,
        activeUser,
        statusChanged ? 'status' : 'edit',
        detail,
      );
      onUpdated(updated, log);
      setIsEditing(false);
      onToast('تم حفظ تعديلات المستند.', 'success');
    } catch (err) {
      console.error('Meta update failed:', err);
      onToast('تعذر حفظ التعديلات.', 'error');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleNewVersionFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEdit) return;

    if (!isSupportedFile(file)) {
      onToast('يرجى اختيار ملف PDF أو صورة صالحة.', 'error');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      onToast(`حجم الملف يتجاوز الحد الأقصى (${formatBytes(MAX_FILE_SIZE_BYTES)}).`, 'error');
      return;
    }

    setUploadingVersion(true);
    try {
      const nextVersion = doc.currentVersion + 1;
      const mime = inferMimeType(file);
      const now = Date.now();
      const noteText = versionNote.trim() || `تحديث المستند إلى الإصدار v${nextVersion}`;
      const newInfo: DocumentVersionInfo = {
        version: nextVersion,
        fileName: file.name,
        fileType: mime,
        fileSize: file.size,
        uploadedBy: activeUser.name,
        uploadedAt: now,
        note: noteText,
      };

      const updated: ArchiveDocument = {
        ...doc,
        currentVersion: nextVersion,
        fileName: file.name,
        fileType: mime,
        fileSize: file.size,
        versions: [newInfo, ...doc.versions],
        updatedAt: now,
      };

      const log = await updateDocumentWithLog(
        updated,
        activeUser,
        'new_version',
        `تم رفع الإصدار v${nextVersion} (${file.name} · ${formatBytes(file.size)}) — ${noteText}`,
        file,
      );

      onUpdated(updated, log);
      setPreviewVersion(nextVersion);
      setVersionNote('');
      onToast(`تم رفع الإصدار الجديد v${nextVersion} بنجاح.`, 'success');
    } catch (err) {
      console.error('New version upload failed:', err);
      onToast('فشل رفع الإصدار الجديد.', 'error');
    } finally {
      setUploadingVersion(false);
    }
  };

  const handleSavePermissions = async () => {
    if (!canManagePerms) return;
    setSavingPerms(true);
    try {
      const cleanPerms: Record<string, AccessLevel> = {};
      if (visDraft !== 'private') {
        for (const member of assignableUsers) {
          const val = permDraft[member.id];
          if (visDraft === 'team_view') {
            if (val === 'edit' && member.role !== 'viewer') {
              cleanPerms[member.id] = 'edit';
            } else if (val === 'none') {
              cleanPerms[member.id] = 'none';
            }
          } else if (visDraft === 'restricted') {
            if (val === 'view' || val === 'edit') {
              cleanPerms[member.id] = member.role === 'viewer' && val === 'edit' ? 'view' : val;
            }
          }
        }
      }

      const updated: ArchiveDocument = {
        ...doc,
        visibility: visDraft,
        permissions: cleanPerms,
        updatedAt: Date.now(),
      };

      const log = await updateDocumentWithLog(
        updated,
        activeUser,
        'permission',
        `تم تحديث نطاق الوصول إلى «${VISIBILITY_LABELS[visDraft].label}».`,
      );
      onUpdated(updated, log);
      onToast('تم تحديث صلاحيات المستند.', 'success');
    } catch (err) {
      console.error('Permissions save failed:', err);
      onToast('تعذر حفظ الصلاحيات.', 'error');
    } finally {
      setSavingPerms(false);
    }
  };

  const handleDelete = async () => {
    if (!canDelete) return;
    setDeleting(true);
    try {
      const log = await deleteDocumentWithBlobs(doc, activeUser);
      onDeleted(doc.id, log);
      onToast('تم حذف المستند وجميع إصداراته من الأرشيف.', 'info');
    } catch (err) {
      console.error('Delete failed:', err);
      onToast('تعذر حذف المستند.', 'error');
      setDeleting(false);
    }
  };

  const VisIcon =
    doc.visibility === 'team_view' ? Users : doc.visibility === 'restricted' ? ShieldCheck : Lock;

  return (
    <>
      <aside className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span>{doc.refCode}</span>
              <span>·</span>
              <span>v{doc.currentVersion}</span>
              <span>·</span>
              <StatusLabel status={doc.status} />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 mt-1 leading-snug break-words">
              {doc.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة المعاينة"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* File Preview Box */}
        <div className="bg-slate-100 border-b border-slate-200 p-3">
          <div className="relative h-60 rounded-lg border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
            {loadingBlob ? (
              <span className="text-xs text-slate-500">جارٍ تحميل معاينة الملف...</span>
            ) : !blobUrl ? (
              <div className="text-center p-4">
                <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-xs text-slate-500">تعذر عرض المعاينة لهذا الإصدار.</p>
              </div>
            ) : isImage ? (
              <img
                src={blobUrl}
                alt={doc.title}
                className="w-full h-full object-contain bg-slate-50"
              />
            ) : isPdf ? (
              <iframe title={doc.title} src={blobUrl} className="w-full h-full bg-white" />
            ) : (
              <div className="text-center p-4">
                <FileText className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                <p className="text-xs text-slate-600">{activeVersionInfo.fileName}</p>
              </div>
            )}

            {blobUrl && (
              <button
                type="button"
                onClick={() => setExpandedPreview(true)}
                aria-label="تكبير المعاينة"
                className="absolute top-2 left-2 p-1.5 rounded-md bg-slate-900/75 text-white hover:bg-slate-900 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              {doc.versions.length > 1 ? (
                <select
                  aria-label="اختيار إصدار المستند"
                  value={previewVersion}
                  onChange={(e) => setPreviewVersion(Number(e.target.value))}
                  className="px-2 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white text-slate-800"
                >
                  {doc.versions
                    .slice()
                    .sort((a, b) => b.version - a.version)
                    .map((v) => (
                      <option key={v.version} value={v.version}>
                        v{v.version}
                        {v.version === doc.currentVersion ? ' (الحالي)' : ''}
                      </option>
                    ))}
                </select>
              ) : (
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {isPdf ? 'PDF' : 'IMAGE'} · {formatBytes(activeVersionInfo.fileSize)}
                </span>
              )}
              {doc.versions.length > 1 && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {formatBytes(activeVersionInfo.fileSize)}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0d4a3e] rounded-md hover:bg-[#115e4f] whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تنزيل الملف</span>
            </button>
          </div>
          {isPdf && blobUrl && (
            <p className="text-[11px] text-slate-500 mt-1.5">
              إذا لم تظهر معاينة PDF داخل الإطار في متصفحك، استخدم زر «تنزيل الملف» أو أيقونة التكبير.
            </p>
          )}
        </div>

        {/* Access Notice for viewer */}
        {!canEdit && (
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-xs text-slate-600">
            <Eye className="w-3.5 h-3.5 shrink-0 text-slate-500" />
            <span>صلاحيتك: مشاهدة وتنزيل فقط</span>
          </div>
        )}

        {/* Segmented Tabs */}
        <div className="px-4 pt-3 border-b border-slate-200 flex items-center gap-4">
          {(
            [
              { id: 'details', label: 'التفاصيل', icon: FileText },
              { id: 'permissions', label: 'الصلاحيات', icon: ShieldCheck },
              { id: 'history', label: `سجل التتبع (${docLogs.length})`, icon: History },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 pb-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0d4a3e] text-[#0d4a3e]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-4 space-y-4">
          {activeTab === 'details' && (
            <>
              {!isEditing ? (
                <>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                    <div>
                      <dt className="text-slate-500 mb-0.5">التصنيف</dt>
                      <dd className="font-semibold text-slate-900">
                        {CATEGORY_LABELS[doc.category]}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 mb-0.5">القسم</dt>
                      <dd className="font-semibold text-slate-900">{doc.department}</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500 mb-0.5">العميل / الجهة</dt>
                      <dd className="font-semibold text-slate-900">{doc.clientName}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 mb-0.5">تاريخ المستند</dt>
                      <dd className="font-mono tabular-nums font-medium text-slate-900">
                        {doc.documentDate}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 mb-0.5">نطاق الوصول</dt>
                      <dd className="inline-flex items-center gap-1 font-medium text-slate-800">
                        <VisIcon className="w-3.5 h-3.5 text-slate-500" />
                        <span>{VISIBILITY_LABELS[doc.visibility].label}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 mb-0.5">رُفع بواسطة</dt>
                      <dd className="text-slate-800">{doc.ownerName}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 mb-0.5">آخر تحديث</dt>
                      <dd className="text-slate-800">{formatDateTimeArabic(doc.updatedAt)}</dd>
                    </div>
                  </dl>

                  {doc.tags.length > 0 && (
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-xs text-slate-500 mb-1">الكلمات المفتاحية</p>
                      <p className="text-xs font-medium text-slate-700 leading-relaxed">
                        {doc.tags.map((t) => `#${t}`).join('  ·  ')}
                      </p>
                    </div>
                  )}

                  {doc.notes && (
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-xs text-slate-500 mb-1">الملاحظات</p>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {doc.notes}
                      </p>
                    </div>
                  )}

                  {canEdit && (
                    <div className="pt-3 border-t border-slate-200 space-y-3">
                      <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200/80"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل بيانات المستند</span>
                      </button>

                      {/* New Version Box */}
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                        <p className="text-xs font-semibold text-slate-800">
                          رفع إصدار جديد (v{doc.currentVersion + 1})
                        </p>
                        <input
                          type="text"
                          value={versionNote}
                          onChange={(e) => setVersionNote(e.target.value)}
                          placeholder="ملاحظة التحديث (اختياري، مثل: نسخة موقّعة)"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                        />
                        <input
                          ref={versionInputRef}
                          type="file"
                          accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleNewVersionFile}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={uploadingVersion}
                          onClick={() => versionInputRef.current?.click()}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0d4a3e] bg-white border border-[#0d4a3e]/40 rounded-md hover:bg-emerald-50/70 disabled:opacity-60"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {uploadingVersion ? 'جارٍ رفع الإصدار...' : 'اختيار ملف الإصدار الجديد'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {canDelete && (
                    <div className="pt-2">
                      {!confirmDelete ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(true)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف المستند من الأرشيف</span>
                        </button>
                      ) : (
                        <div className="p-3 rounded-lg border border-red-200 bg-red-50 space-y-2">
                          <p className="text-xs text-red-800 font-medium">
                            هل أنت متأكد من حذف المستند وجميع إصداراته نهائيًا؟
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={handleDelete}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-60"
                            >
                              {deleting ? 'جارٍ الحذف...' : 'تأكيد الحذف'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(false)}
                              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <form onSubmit={handleSaveMeta} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">عنوان المستند</label>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-[#0d4a3e]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">التصنيف</label>
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as DocCategory)}
                        className="w-full px-2 py-2 border border-slate-300 rounded-md bg-white"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {CATEGORY_LABELS[c]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">الحالة</label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as DocStatus)}
                        className="w-full px-2 py-2 border border-slate-300 rounded-md bg-white"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_META[st].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">القسم</label>
                    <select
                      value={editDepartment}
                      onChange={(e) => setEditDepartment(e.target.value)}
                      className="w-full px-2 py-2 border border-slate-300 rounded-md bg-white"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">العميل / الجهة</label>
                      <input
                        type="text"
                        required
                        value={editClientName}
                        onChange={(e) => setEditClientName(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">تاريخ المستند</label>
                      <input
                        type="date"
                        required
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full px-2 py-2 font-mono tabular-nums border border-slate-300 rounded-md bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">كلمات مفتاحية</label>
                    <input
                      type="text"
                      value={editTags}
                      onChange={(e) => setEditTags(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">الملاحظات</label>
                    <textarea
                      rows={3}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingMeta}
                      className="flex-1 py-2 font-semibold text-white bg-[#0d4a3e] rounded-md hover:bg-[#115e4f] disabled:opacity-60"
                    >
                      {savingMeta ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-3 py-2 font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {activeTab === 'permissions' && (
            <div className="space-y-4">
              {canManagePerms ? (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700">نطاق الرؤية</p>
                    {VISIBILITIES.map((mode) => {
                      const active = visDraft === mode;
                      return (
                        <label
                          key={mode}
                          className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer ${
                            active
                              ? 'border-[#0d4a3e] bg-emerald-50/60'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="radio"
                            name="vis-mode"
                            checked={active}
                            onChange={() => setVisDraft(mode)}
                            className="mt-0.5 accent-[#0d4a3e]"
                          />
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {VISIBILITY_LABELS[mode].label}
                            </p>
                            <p className="text-[11px] text-slate-600 mt-0.5">
                              {VISIBILITY_LABELS[mode].hint}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {visDraft !== 'private' && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-700">صلاحيات أعضاء الفريق</p>
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                        {assignableUsers.map((member) => {
                          const currentVal =
                            permDraft[member.id] ?? (visDraft === 'team_view' ? 'view' : 'none');
                          return (
                            <div
                              key={member.id}
                              className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 truncate">
                                  {member.name}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {ROLE_LABELS[member.role].label} · {member.department}
                                </p>
                              </div>
                              <select
                                aria-label={`صلاحية ${member.name}`}
                                value={currentVal}
                                disabled={!member.isActive}
                                onChange={(e) =>
                                  setPermDraft((prev) => ({
                                    ...prev,
                                    [member.id]: e.target.value as AccessLevel,
                                  }))
                                }
                                className="px-2 py-1 text-[11px] font-medium border border-slate-300 rounded-md bg-white text-slate-800 shrink-0"
                              >
                                <option value="none">دون وصول</option>
                                <option value="view">مشاهدة فقط</option>
                                {member.role !== 'viewer' && <option value="edit">تعديل كامل</option>}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={savingPerms}
                    onClick={handleSavePermissions}
                    className="w-full py-2 text-xs font-semibold text-white bg-[#0d4a3e] rounded-lg hover:bg-[#115e4f] disabled:opacity-60"
                  >
                    {savingPerms ? 'جارٍ حفظ الصلاحيات...' : 'حفظ إعدادات الصلاحيات'}
                  </button>
                </>
              ) : (
                <div className="space-y-3 text-xs text-slate-600">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="font-semibold text-slate-900 mb-1">
                      {VISIBILITY_LABELS[doc.visibility].label}
                    </p>
                    <p>{VISIBILITY_LABELS[doc.visibility].hint}</p>
                  </div>
                  <p>
                    تعديل صلاحيات الوصول مقتصر على مالك المستند ({doc.ownerName}) أو مدير النظام.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-2.5">
              {doc.versions.length > 1 && (
                <div className="pb-3 border-b border-slate-200">
                  <p className="text-xs font-semibold text-slate-700 mb-2">الإصدارات المحفوظة</p>
                  <div className="space-y-1.5">
                    {doc.versions
                      .slice()
                      .sort((a, b) => b.version - a.version)
                      .map((v) => (
                        <button
                          key={v.version}
                          type="button"
                          onClick={() => setPreviewVersion(v.version)}
                          className={`w-full text-right px-2.5 py-2 rounded-lg border text-xs transition-colors ${
                            previewVersion === v.version
                              ? 'border-[#0d4a3e] bg-emerald-50/60'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-slate-900">
                              v{v.version}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">
                              {formatBytes(v.fileSize)}
                            </span>
                          </div>
                          {v.note && <p className="text-[11px] text-slate-600 mt-0.5">{v.note}</p>}
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {v.uploadedBy} · {formatDateTimeArabic(v.uploadedAt)}
                          </p>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {docLogs.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  لا توجد أحداث مسجلة لهذا المستند بعد.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {docLogs.map((entry) => (
                    <li key={entry.id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {AUDIT_ACTION_LABELS[entry.action]}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatDateTimeArabic(entry.createdAt)}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5 leading-snug">{entry.detail}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        بواسطة: {entry.actorName} ({ROLE_LABELS[entry.actorRole].label})
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* In-app fullscreen preview modal (no window.open) */}
      {expandedPreview && blobUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة ${doc.title}`}
          className="fixed inset-0 z-50 bg-slate-950/80 flex flex-col p-3 sm:p-6"
        >
          <div className="bg-white rounded-t-xl px-4 py-3 flex items-center justify-between gap-3 border-b border-slate-200">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{doc.title}</p>
              <p className="text-xs font-mono text-slate-500">
                {doc.refCode} · v{previewVersion} · {activeVersionInfo.fileName}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0d4a3e] rounded-md hover:bg-[#115e4f]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل</span>
              </button>
              <button
                type="button"
                onClick={() => setExpandedPreview(false)}
                aria-label="إغلاق المعاينة المكبرة"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 bg-slate-100 rounded-b-xl overflow-hidden flex items-center justify-center">
            {isImage ? (
              <img src={blobUrl} alt={doc.title} className="max-w-full max-h-full object-contain" />
            ) : (
              <iframe title={doc.title} src={blobUrl} className="w-full h-full bg-white" />
            )}
          </div>
        </div>
      )}
    </>
  );
}
