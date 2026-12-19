import type { AccessLevel, ArchiveDocument, WorkspaceUser } from '../types';

export function resolveDocumentAccess(
  doc: ArchiveDocument,
  user: WorkspaceUser | null,
): AccessLevel {
  if (!user || !user.isActive) return 'none';
  if (user.role === 'admin') return 'edit';
  if (doc.ownerId === user.id) {
    return user.role === 'viewer' ? 'view' : 'edit';
  }

  if (doc.visibility === 'private') return 'none';

  const explicit = doc.permissions[user.id];
  if (explicit) {
    if (explicit === 'none') return 'none';
    if (explicit === 'edit') return user.role === 'viewer' ? 'view' : 'edit';
    return 'view';
  }

  if (doc.visibility === 'team_view') return 'view';
  return 'none';
}

export function canUploadDocuments(user: WorkspaceUser | null): boolean {
  return Boolean(user && user.isActive && (user.role === 'admin' || user.role === 'editor'));
}

export function canManageDocumentPermissions(
  doc: ArchiveDocument,
  user: WorkspaceUser | null,
): boolean {
  if (!user || !user.isActive) return false;
  return user.role === 'admin' || doc.ownerId === user.id;
}

export function canDeleteDocument(
  doc: ArchiveDocument,
  user: WorkspaceUser | null,
): boolean {
  if (!user || !user.isActive) return false;
  return user.role === 'admin' || doc.ownerId === user.id;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatDateTimeArabic(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString('ar-EG');
  }
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function generateRefCode(existingCount: number): string {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 101).padStart(4, '0');
  const suffix = Math.floor(10 + Math.random() * 89);
  return `DOC-${year}-${seq}${suffix}`;
}

export function isSupportedFile(file: File): boolean {
  if (file.type === 'application/pdf') return true;
  if (file.type.startsWith('image/')) return true;
  const lower = file.name.toLowerCase();
  return /\.(pdf|png|jpe?g|webp|gif)$/.test(lower);
}

export function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
