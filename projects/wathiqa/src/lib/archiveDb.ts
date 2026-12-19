import {
  DEFAULT_USERS,
  type ArchiveDocument,
  type AuditAction,
  type AuditLogEntry,
  type WorkspaceUser,
} from '../types';
import { generateId } from './helpers';

const DB_NAME = 'wathiqa_archive_db';
const DB_VERSION = 1;

const STORE_DOCS = 'documents';
const STORE_BLOBS = 'blobs';
const STORE_AUDIT = 'auditLogs';
const STORE_USERS = 'users';

const ACTIVE_USER_KEY = 'wathiqa_active_user_id_v1';

interface BlobRecord {
  key: string;
  blob: Blob;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIT)) {
        db.createObjectStore(STORE_AUDIT, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_USERS)) {
        db.createObjectStore(STORE_USERS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('تعذر فتح قاعدة البيانات المحلية.'));
  });
}

function runTx<T>(
  storeNames: string[],
  mode: IDBTransactionMode,
  executor: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        let result: T;
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('فشلت العملية داخل قاعدة البيانات.'));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error('تم إلغاء العملية.'));
        };
        Promise.resolve(executor(tx))
          .then((val) => {
            result = val;
          })
          .catch((err) => {
            tx.abort();
            reject(err);
          });
      }),
  );
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function blobKey(docId: string, version: number): string {
  return `${docId}_v${version}`;
}

export async function listUsers(): Promise<WorkspaceUser[]> {
  const existing = await runTx([STORE_USERS], 'readonly', (tx) =>
    reqToPromise(tx.objectStore(STORE_USERS).getAll() as IDBRequest<WorkspaceUser[]>),
  );
  if (existing.length === 0) {
    await runTx([STORE_USERS], 'readwrite', (tx) => {
      const store = tx.objectStore(STORE_USERS);
      for (const u of DEFAULT_USERS) {
        store.put(u);
      }
    });
    return [...DEFAULT_USERS];
  }
  return existing.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveUser(user: WorkspaceUser): Promise<void> {
  await runTx([STORE_USERS], 'readwrite', (tx) => {
    tx.objectStore(STORE_USERS).put(user);
  });
}

export function getSavedActiveUserId(): string {
  try {
    return localStorage.getItem(ACTIVE_USER_KEY) || DEFAULT_USERS[0].id;
  } catch {
    return DEFAULT_USERS[0].id;
  }
}

export function setSavedActiveUserId(userId: string): void {
  try {
    localStorage.setItem(ACTIVE_USER_KEY, userId);
  } catch {
    // Ignore storage quota errors
  }
}

export async function listDocuments(): Promise<ArchiveDocument[]> {
  const docs = await runTx([STORE_DOCS], 'readonly', (tx) =>
    reqToPromise(tx.objectStore(STORE_DOCS).getAll() as IDBRequest<ArchiveDocument[]>),
  );
  return docs.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDocumentBlob(docId: string, version: number): Promise<Blob | null> {
  const rec = await runTx([STORE_BLOBS], 'readonly', (tx) =>
    reqToPromise(
      tx.objectStore(STORE_BLOBS).get(blobKey(docId, version)) as IDBRequest<BlobRecord | undefined>,
    ),
  );
  return rec?.blob ?? null;
}

export async function createDocumentWithBlob(
  docRecord: ArchiveDocument,
  blob: Blob,
  actor: WorkspaceUser,
  detail: string,
): Promise<AuditLogEntry> {
  const entry: AuditLogEntry = {
    id: generateId('log'),
    documentId: docRecord.id,
    documentRef: docRecord.refCode,
    documentTitle: docRecord.title,
    action: 'upload',
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    detail,
    createdAt: docRecord.createdAt,
  };
  await runTx([STORE_DOCS, STORE_BLOBS, STORE_AUDIT], 'readwrite', (tx) => {
    tx.objectStore(STORE_DOCS).put(docRecord);
    tx.objectStore(STORE_BLOBS).put({
      key: blobKey(docRecord.id, docRecord.currentVersion),
      blob,
    } satisfies BlobRecord);
    tx.objectStore(STORE_AUDIT).put(entry);
  });
  return entry;
}

export async function updateDocumentWithLog(
  docRecord: ArchiveDocument,
  actor: WorkspaceUser,
  action: AuditAction,
  detail: string,
  newVersionBlob?: Blob,
): Promise<AuditLogEntry> {
  const entry: AuditLogEntry = {
    id: generateId('log'),
    documentId: docRecord.id,
    documentRef: docRecord.refCode,
    documentTitle: docRecord.title,
    action,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    detail,
    createdAt: Date.now(),
  };
  const stores = newVersionBlob
    ? [STORE_DOCS, STORE_BLOBS, STORE_AUDIT]
    : [STORE_DOCS, STORE_AUDIT];
  await runTx(stores, 'readwrite', (tx) => {
    tx.objectStore(STORE_DOCS).put(docRecord);
    if (newVersionBlob) {
      tx.objectStore(STORE_BLOBS).put({
        key: blobKey(docRecord.id, docRecord.currentVersion),
        blob: newVersionBlob,
      } satisfies BlobRecord);
    }
    tx.objectStore(STORE_AUDIT).put(entry);
  });
  return entry;
}

export async function deleteDocumentWithBlobs(
  docRecord: ArchiveDocument,
  actor: WorkspaceUser,
): Promise<AuditLogEntry> {
  const entry: AuditLogEntry = {
    id: generateId('log'),
    documentId: docRecord.id,
    documentRef: docRecord.refCode,
    documentTitle: docRecord.title,
    action: 'delete',
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    detail: `تم حذف المستند (${docRecord.fileName}) وجميع إصداراته من الأرشيف.`,
    createdAt: Date.now(),
  };
  await runTx([STORE_DOCS, STORE_BLOBS, STORE_AUDIT], 'readwrite', (tx) => {
    tx.objectStore(STORE_DOCS).delete(docRecord.id);
    const blobStore = tx.objectStore(STORE_BLOBS);
    for (const v of docRecord.versions) {
      blobStore.delete(blobKey(docRecord.id, v.version));
    }
    tx.objectStore(STORE_AUDIT).put(entry);
  });
  return entry;
}

export async function recordAuditEvent(
  docRecord: ArchiveDocument,
  actor: WorkspaceUser,
  action: AuditAction,
  detail: string,
): Promise<AuditLogEntry> {
  const entry: AuditLogEntry = {
    id: generateId('log'),
    documentId: docRecord.id,
    documentRef: docRecord.refCode,
    documentTitle: docRecord.title,
    action,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    detail,
    createdAt: Date.now(),
  };
  await runTx([STORE_AUDIT], 'readwrite', (tx) => {
    tx.objectStore(STORE_AUDIT).put(entry);
  });
  return entry;
}

export async function listAuditLogs(): Promise<AuditLogEntry[]> {
  const logs = await runTx([STORE_AUDIT], 'readonly', (tx) =>
    reqToPromise(tx.objectStore(STORE_AUDIT).getAll() as IDBRequest<AuditLogEntry[]>),
  );
  return logs.sort((a, b) => b.createdAt - a.createdAt);
}
