/**
 * Declarative security test contract for the "Dirty Dozen" adversarial payloads.
 * Mirrors security_spec.md and firestore.rules invariants.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: {
    uid: string | null;
    email?: string;
    emailVerified?: boolean;
  };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcingRule: string;
}

const VALID_BASE_REQUEST: Record<string, unknown> = {
  trackingCode: 'ITQ-4821',
  requestType: 'booking',
  customerId: 'u1',
  customerName: 'أحمد محمود',
  customerEmail: 'u1@example.com',
  customerPhone: '01012345678',
  serviceId: 'ac-maintenance',
  serviceTitle: 'صيانة وتنظيف التكييفات',
  category: 'ac',
  district: 'القطامية',
  address: 'شارع 9، عمارة 12',
  preferredDate: '2026-12-20',
  preferredSlot: 'morning',
  notes: 'ضعف التبريد في غرفة المعيشة',
  estimatedPrice: 250,
  status: 'pending',
  adminReply: '',
  assignedTechnician: '',
  repliedBy: '',
  createdAt: 'REQUEST_TIME',
  updatedAt: 'REQUEST_TIME',
};

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Self-Role Escalation',
    path: '/users/u1',
    operation: 'create',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: { uid: 'u1', displayName: 'User', email: 'u1@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'isValidUser requires data.role == customer',
  },
  {
    id: 2,
    name: 'Shadow Ghost Field',
    path: '/requests/req_1',
    operation: 'create',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: { ...VALID_BASE_REQUEST, isVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'isValidRequest enforces data.keys().hasOnly(...)',
  },
  {
    id: 3,
    name: 'Identity Spoofing',
    path: '/requests/req_1',
    operation: 'create',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: { ...VALID_BASE_REQUEST, customerId: 'u2' },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'incoming().customerId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Unverified Admin Email Spoof',
    path: '/requests/req_1',
    operation: 'get',
    actor: { uid: 'attacker', email: 'am6402553@gmail.com', emailVerified: false },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'isAdmin requires isEmailVerified()',
  },
  {
    id: 5,
    name: 'PII Cross-User Read',
    path: '/requests/req_of_u2',
    operation: 'get',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'existing().customerId == request.auth.uid || isAdmin()',
  },
  {
    id: 6,
    name: 'Blanket List Scrape',
    path: '/requests',
    operation: 'list',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'allow list evaluates resource.data.customerId == request.auth.uid',
  },
  {
    id: 7,
    name: 'Forged Admin Reply on Create',
    path: '/requests/req_1',
    operation: 'create',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: { ...VALID_BASE_REQUEST, status: 'confirmed', adminReply: 'Free service' },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'customer create requires pending status and empty adminReply',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp',
    path: '/requests/req_1',
    operation: 'create',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: { ...VALID_BASE_REQUEST, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'incoming().createdAt == request.time',
  },
  {
    id: 9,
    name: 'Reopening Terminal Request',
    path: '/requests/req_done',
    operation: 'update',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: { status: 'pending' },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'customer cancel requires existing().status in [pending, confirmed]',
  },
  {
    id: 10,
    name: 'Value Poisoning (Oversized String)',
    path: '/requests/req_1',
    operation: 'update',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: { notes: 'x'.repeat(1500) },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'isValidRequest enforces data.notes.size() <= 1000',
  },
  {
    id: 11,
    name: 'Role-Spoofed Subcollection Message',
    path: '/requests/req_1/messages/m1',
    operation: 'create',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: { senderId: 'u1', senderName: 'u1', senderRole: 'admin', body: 'Approved' },
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'senderRole == admin requires isAdmin()',
  },
  {
    id: 12,
    name: 'Document ID Poisoning',
    path: '/requests/bad id with spaces!',
    operation: 'create',
    actor: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    payload: VALID_BASE_REQUEST,
    expected: 'PERMISSION_DENIED',
    enforcingRule: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ with size <= 128',
  },
];
