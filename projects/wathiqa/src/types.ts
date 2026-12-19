export type DocCategory =
  | 'invoice'
  | 'contract'
  | 'correspondence'
  | 'financial'
  | 'hr'
  | 'legal';

export type DocStatus = 'active' | 'review' | 'archived' | 'expired';

export type VisibilityMode = 'team_view' | 'restricted' | 'private';

export type AccessLevel = 'none' | 'view' | 'edit';

export type UserRole = 'admin' | 'editor' | 'viewer';

export type AuditAction =
  | 'upload'
  | 'view'
  | 'download'
  | 'edit'
  | 'new_version'
  | 'permission'
  | 'status'
  | 'delete';

export type WorkspaceSection =
  | 'documents'
  | 'upload'
  | 'audit'
  | 'team'
  | 'analytics'
  | 'customize';

export interface WorkspaceUser {
  id: string;
  name: string;
  email: string;
  department: string;
  role: UserRole;
  isActive: boolean;
  createdAt: number;
}

export interface DocumentVersionInfo {
  version: number;
  fileName: string;
  fileType: string;
  fileSize: number;
  uploadedBy: string;
  uploadedAt: number;
  note: string;
}

export interface ArchiveDocument {
  id: string;
  refCode: string;
  title: string;
  category: DocCategory;
  department: string;
  clientName: string;
  documentDate: string; // YYYY-MM-DD
  status: DocStatus;
  visibility: VisibilityMode;
  permissions: Record<string, AccessLevel>;
  ownerId: string;
  ownerName: string;
  currentVersion: number;
  fileName: string;
  fileType: string;
  fileSize: number;
  versions: DocumentVersionInfo[];
  tags: string[];
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface AuditLogEntry {
  id: string;
  documentId: string;
  documentRef: string;
  documentTitle: string;
  action: AuditAction;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  detail: string;
  createdAt: number;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export const CATEGORY_LABELS: Record<DocCategory, string> = {
  invoice: 'فواتير',
  contract: 'عقود',
  correspondence: 'مراسلات رسمية',
  financial: 'تقارير مالية',
  hr: 'شؤون موظفين',
  legal: 'مستندات قانونية',
};

export const STATUS_META: Record<DocStatus, { label: string; textClass: string }> = {
  active: { label: 'ساري', textClass: 'text-emerald-700' },
  review: { label: 'قيد المراجعة', textClass: 'text-amber-700' },
  archived: { label: 'مؤرشف', textClass: 'text-slate-600' },
  expired: { label: 'منتهي', textClass: 'text-red-700' },
};

export const VISIBILITY_LABELS: Record<VisibilityMode, { label: string; hint: string }> = {
  team_view: {
    label: 'مشاهدة للجميع',
    hint: 'يستطيع جميع أعضاء الفريق النشطين معاينة وتنزيل المستند.',
  },
  restricted: {
    label: 'مقيد بأعضاء محددين',
    hint: 'لا يظهر إلا للمالك والإدارة والأشخاص المضافين في قائمة الصلاحيات.',
  },
  private: {
    label: 'خاص وسري',
    hint: 'يظهر لصاحب المستند ومدير النظام فقط.',
  },
};

export const ROLE_LABELS: Record<UserRole, { label: string; desc: string }> = {
  admin: { label: 'مدير النظام', desc: 'صلاحية كاملة على المستندات والفريق وسجل التتبع.' },
  editor: { label: 'محرر', desc: 'يمكنه رفع المستندات وتعديل الملفات المصرّح له بها.' },
  viewer: { label: 'مشاهد', desc: 'مشاهدة وتنزيل المستندات المتاحة له فقط دون تعديل.' },
};

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  upload: 'رفع مستند',
  view: 'معاينة',
  download: 'تنزيل',
  edit: 'تعديل بيانات',
  new_version: 'إصدار جديد',
  permission: 'تحديث صلاحيات',
  status: 'تغيير حالة',
  delete: 'حذف مستند',
};

export const DEPARTMENTS: string[] = [
  'الإدارة المالية والحسابات',
  'الشؤون القانونية',
  'المبيعات وخدمة العملاء',
  'المشتريات والتوريدات',
  'الموارد البشرية',
  'الإدارة العامة',
];

export const DEFAULT_USERS: WorkspaceUser[] = [
  {
    id: 'usr_admin_1',
    name: 'أ. سلمى محمود',
    email: 'salma.mahmoud@wathiqa.eg',
    department: 'الإدارة العامة',
    role: 'admin',
    isActive: true,
    createdAt: Date.now() - 86400000 * 14,
  },
  {
    id: 'usr_editor_1',
    name: 'أ. كريم طارق',
    email: 'karim.tarek@wathiqa.eg',
    department: 'الإدارة المالية والحسابات',
    role: 'editor',
    isActive: true,
    createdAt: Date.now() - 86400000 * 10,
  },
  {
    id: 'usr_editor_2',
    name: 'أ. حسام عبد الله',
    email: 'hossam.abdallah@wathiqa.eg',
    department: 'الشؤون القانونية',
    role: 'editor',
    isActive: true,
    createdAt: Date.now() - 86400000 * 8,
  },
  {
    id: 'usr_viewer_1',
    name: 'أ. ندى عادل',
    email: 'nada.adel@wathiqa.eg',
    department: 'المبيعات وخدمة العملاء',
    role: 'viewer',
    isActive: true,
    createdAt: Date.now() - 86400000 * 5,
  },
];

export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
