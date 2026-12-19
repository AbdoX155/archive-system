import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_SERVICES, DEMO_REQUEST_SEEDS } from '../data/services';
import {
  CATEGORY_LABELS,
  type RequestMessageRecord,
  type RequestStatus,
  type RequestType,
  type ServiceCategory,
  type ServiceItem,
  type ServiceRequestRecord,
  type TimeSlot,
} from '../types';
import {
  generateDocumentId,
  generateTrackingCode,
  normalizeArabicDigits,
  sanitizeText,
  SCHEMA_LIMITS,
  timestampToMs,
} from '../lib/validation';

function mapRequestDoc(id: string, raw: Record<string, unknown>): ServiceRequestRecord {
  return {
    id,
    trackingCode: String(raw.trackingCode ?? ''),
    requestType: raw.requestType === 'inquiry' ? 'inquiry' : 'booking',
    customerId: String(raw.customerId ?? ''),
    customerName: String(raw.customerName ?? ''),
    customerEmail: String(raw.customerEmail ?? ''),
    customerPhone: String(raw.customerPhone ?? ''),
    serviceId: String(raw.serviceId ?? ''),
    serviceTitle: String(raw.serviceTitle ?? ''),
    category: (raw.category as ServiceCategory) || 'ac',
    district: String(raw.district ?? ''),
    address: String(raw.address ?? ''),
    preferredDate: String(raw.preferredDate ?? ''),
    preferredSlot: (raw.preferredSlot as TimeSlot) || 'none',
    notes: String(raw.notes ?? ''),
    estimatedPrice: Number(raw.estimatedPrice ?? 0),
    status: (raw.status as RequestStatus) || 'pending',
    adminReply: String(raw.adminReply ?? ''),
    assignedTechnician: String(raw.assignedTechnician ?? ''),
    repliedBy: String(raw.repliedBy ?? ''),
    createdAtMs: timestampToMs(raw.createdAt),
    updatedAtMs: timestampToMs(raw.updatedAt),
  };
}

export async function fetchActiveServices(): Promise<ServiceItem[]> {
  try {
    const q = query(
      collection(db, 'services'),
      where('isActive', '==', true),
      limit(20),
    );
    const snap = await getDocs(q);
    if (snap.empty) return DEFAULT_SERVICES;

    const baseById = new Map(DEFAULT_SERVICES.map((b) => [b.id, b]));
    const activeItems: ServiceItem[] = snap.docs.map((d, idx) => {
      const ov = d.data() as Record<string, unknown>;
      const base = baseById.get(d.id);
      const cat = (ov.category as ServiceCategory) || base?.category || 'ac';
      return {
        id: d.id,
        code: base?.code ?? String(idx + 1).padStart(2, '0'),
        title: String(ov.title ?? base?.title ?? 'خدمة صيانة'),
        category: cat,
        categoryLabel: CATEGORY_LABELS[cat] ?? 'صيانة',
        summary: String(ov.summary ?? base?.summary ?? ''),
        highlights: base?.highlights ?? [
          'فحص مبدئي واضح قبل التنفيذ',
          'التزام تام بالمواعيد المحددة',
          'ضمان مكتوب على الأعمال المنفذة',
        ],
        startingPrice: Number(ov.startingPrice ?? base?.startingPrice ?? 200),
        durationMinutes: Number(ov.durationMinutes ?? base?.durationMinutes ?? 60),
        warrantyDays: Number(ov.warrantyDays ?? base?.warrantyDays ?? 30),
        isActive: true,
        sortOrder: Number(ov.sortOrder ?? base?.sortOrder ?? idx + 1),
        imageUrl: base?.imageUrl,
        imageAlt: base?.imageAlt,
      };
    });

    return activeItems.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_SERVICES;
  }
}

export async function fetchAllServicesForAdmin(): Promise<ServiceItem[]> {
  try {
    const q = query(collection(db, 'services'), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) return DEFAULT_SERVICES;

    const overrides = new Map<string, Record<string, unknown>>();
    snap.docs.forEach((d) => overrides.set(d.id, d.data() as Record<string, unknown>));

    return DEFAULT_SERVICES.map((base) => {
      const ov = overrides.get(base.id);
      if (!ov) return base;
      return {
        ...base,
        title: String(ov.title ?? base.title),
        summary: String(ov.summary ?? base.summary),
        startingPrice: Number(ov.startingPrice ?? base.startingPrice),
        durationMinutes: Number(ov.durationMinutes ?? base.durationMinutes),
        warrantyDays: Number(ov.warrantyDays ?? base.warrantyDays),
        isActive: Boolean(ov.isActive),
        sortOrder: Number(ov.sortOrder ?? base.sortOrder),
      };
    }).sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'services');
  }
}

export async function saveServiceCatalogBatch(services: ServiceItem[]): Promise<void> {
  const batch = writeBatch(db);
  for (const service of services.slice(0, 20)) {
    const cleanId = sanitizeText(service.id, SCHEMA_LIMITS.serviceId.max);
    batch.set(doc(db, 'services', cleanId), {
      id: cleanId,
      title: sanitizeText(service.title, SCHEMA_LIMITS.serviceTitle.max),
      category: service.category,
      summary: sanitizeText(service.summary, 240),
      startingPrice: Math.min(
        SCHEMA_LIMITS.price.max,
        Math.max(SCHEMA_LIMITS.price.min, Number(service.startingPrice) || 0),
      ),
      durationMinutes: Math.min(
        SCHEMA_LIMITS.duration.max,
        Math.max(SCHEMA_LIMITS.duration.min, Number(service.durationMinutes) || 60),
      ),
      warrantyDays: Math.min(
        SCHEMA_LIMITS.warranty.max,
        Math.max(SCHEMA_LIMITS.warranty.min, Number(service.warrantyDays) || 0),
      ),
      isActive: Boolean(service.isActive),
      sortOrder: Number(service.sortOrder) || 1,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'services');
  }
}

export interface CreateRequestInput {
  requestType: RequestType;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  service: ServiceItem;
  district: string;
  address: string;
  preferredDate: string;
  preferredSlot: TimeSlot;
  notes: string;
}

export async function createServiceRequest(
  input: CreateRequestInput,
): Promise<{ id: string; trackingCode: string }> {
  const id = generateDocumentId('req');
  const trackingCode = generateTrackingCode();
  const cleanPhone = normalizeArabicDigits(input.customerPhone).trim();
  const path = `requests/${id}`;

  const payload = {
    trackingCode,
    requestType: input.requestType,
    customerId: sanitizeText(input.customerId, SCHEMA_LIMITS.id.max),
    customerName: sanitizeText(input.customerName, SCHEMA_LIMITS.customerName.max),
    customerEmail: sanitizeText(input.customerEmail, SCHEMA_LIMITS.customerEmail.max),
    customerPhone: sanitizeText(cleanPhone, SCHEMA_LIMITS.customerPhone.max),
    serviceId: sanitizeText(input.service.id, SCHEMA_LIMITS.serviceId.max),
    serviceTitle: sanitizeText(input.service.title, SCHEMA_LIMITS.serviceTitle.max),
    category: input.service.category,
    district: sanitizeText(input.district, SCHEMA_LIMITS.district.max),
    address:
      input.requestType === 'booking'
        ? sanitizeText(input.address, SCHEMA_LIMITS.address.max)
        : '',
    preferredDate:
      input.requestType === 'booking'
        ? sanitizeText(input.preferredDate, SCHEMA_LIMITS.preferredDate.max)
        : '',
    preferredSlot: input.requestType === 'booking' ? input.preferredSlot : 'none',
    notes: sanitizeText(input.notes, SCHEMA_LIMITS.notes.max),
    estimatedPrice: input.service.startingPrice,
    status: 'pending' as RequestStatus,
    adminReply: '',
    assignedTechnician: '',
    repliedBy: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'requests', id), payload);
    return { id, trackingCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeCustomerRequests(
  uid: string,
  onData: (items: ServiceRequestRecord[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'requests'),
    where('customerId', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => mapRequestDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(rows);
    },
    (error) => {
      onError(error);
    },
  );
}

export function subscribeAllRequestsAdmin(
  onData: (items: ServiceRequestRecord[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, 'requests'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => mapRequestDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(rows);
    },
    (error) => {
      onError(error);
    },
  );
}

export async function cancelCustomerRequest(requestId: string): Promise<void> {
  const path = `requests/${requestId}`;
  try {
    await updateDoc(doc(db, 'requests', requestId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCustomerPendingRequest(
  requestId: string,
  updates: { notes: string; preferredDate: string; preferredSlot: TimeSlot },
): Promise<void> {
  const path = `requests/${requestId}`;
  try {
    await updateDoc(doc(db, 'requests', requestId), {
      notes: sanitizeText(updates.notes, SCHEMA_LIMITS.notes.max),
      preferredDate: sanitizeText(updates.preferredDate, SCHEMA_LIMITS.preferredDate.max),
      preferredSlot: updates.preferredSlot,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRequestByAdmin(
  requestId: string,
  adminUid: string,
  updates: {
    status: RequestStatus;
    adminReply: string;
    assignedTechnician: string;
    estimatedPrice: number;
  },
): Promise<void> {
  const path = `requests/${requestId}`;
  try {
    await updateDoc(doc(db, 'requests', requestId), {
      status: updates.status,
      adminReply: sanitizeText(updates.adminReply, SCHEMA_LIMITS.adminReply.max),
      assignedTechnician: sanitizeText(
        updates.assignedTechnician,
        SCHEMA_LIMITS.assignedTechnician.max,
      ),
      estimatedPrice: Math.min(
        SCHEMA_LIMITS.price.max,
        Math.max(SCHEMA_LIMITS.price.min, Number(updates.estimatedPrice) || 0),
      ),
      repliedBy: sanitizeText(adminUid, SCHEMA_LIMITS.id.max),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRequestByAdmin(requestId: string): Promise<void> {
  const path = `requests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'requests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeRequestMessages(
  requestId: string,
  onData: (messages: RequestMessageRecord[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'requests', requestId, 'messages'),
    where('senderRole', 'in', ['customer', 'admin']),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            senderId: String(raw.senderId ?? ''),
            senderName: String(raw.senderName ?? ''),
            senderRole: raw.senderRole === 'admin' ? 'admin' : 'customer',
            body: String(raw.body ?? ''),
            createdAtMs: timestampToMs(raw.createdAt),
          } satisfies RequestMessageRecord;
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onData(items);
    },
    (error) => {
      onError(error);
    },
  );
}

export async function sendRequestMessage(
  requestId: string,
  sender: { uid: string; name: string; role: 'customer' | 'admin' },
  body: string,
): Promise<void> {
  const messageId = generateDocumentId('msg');
  const path = `requests/${requestId}/messages/${messageId}`;
  try {
    await setDoc(doc(db, 'requests', requestId, 'messages', messageId), {
      senderId: sanitizeText(sender.uid, SCHEMA_LIMITS.id.max),
      senderName: sanitizeText(sender.name || 'مستخدم', 80),
      senderRole: sender.role,
      body: sanitizeText(body, SCHEMA_LIMITS.messageBody.max),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Explicit user-triggered bounded seeding (6 demo requests + 6 default services).
 * Never invoked automatically on mount or empty snapshots.
 */
export async function seedDemoRequestsByAdmin(adminUid: string): Promise<number> {
  const batch = writeBatch(db);
  for (const item of DEMO_REQUEST_SEEDS) {
    batch.set(doc(db, 'requests', item.id), {
      ...item.data,
      customerId: sanitizeText(adminUid, SCHEMA_LIMITS.id.max),
      repliedBy: item.data.adminReply ? sanitizeText(adminUid, SCHEMA_LIMITS.id.max) : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    return DEMO_REQUEST_SEEDS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'requests');
  }
}
