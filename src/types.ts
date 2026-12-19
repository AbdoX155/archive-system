export type ServiceCategory =
  | 'ac'
  | 'plumbing'
  | 'electrical'
  | 'appliances'
  | 'carpentry'
  | 'painting';

export type RequestType = 'booking' | 'inquiry';

export type RequestStatus =
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'none';

export type AppView = 'home' | 'book' | 'track' | 'admin' | 'customize' | 'coach';

export interface ServiceItem {
  id: string;
  code: string;
  title: string;
  category: ServiceCategory;
  categoryLabel: string;
  summary: string;
  highlights: string[];
  startingPrice: number;
  durationMinutes: number;
  warrantyDays: number;
  isActive: boolean;
  sortOrder: number;
  imageUrl?: string;
  imageAlt?: string;
}

export interface ServiceRequestRecord {
  id: string;
  trackingCode: string;
  requestType: RequestType;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceId: string;
  serviceTitle: string;
  category: ServiceCategory;
  district: string;
  address: string;
  preferredDate: string;
  preferredSlot: TimeSlot;
  notes: string;
  estimatedPrice: number;
  status: RequestStatus;
  adminReply: string;
  assignedTechnician: string;
  repliedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RequestMessageRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'admin';
  body: string;
  createdAtMs: number;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  ac: 'تكييف وتبريد',
  plumbing: 'سباكة',
  electrical: 'كهرباء',
  appliances: 'أجهزة منزلية',
  carpentry: 'نجارة وأبواب',
  painting: 'نقاشة وتشطيب',
};

export const STATUS_META: Record<
  RequestStatus,
  { label: string; textClass: string; stepIndex: number }
> = {
  pending: { label: 'قيد المراجعة', textClass: 'text-amber-700', stepIndex: 0 },
  confirmed: { label: 'تم التأكيد', textClass: 'text-blue-700', stepIndex: 1 },
  in_progress: { label: 'جاري التنفيذ', textClass: 'text-teal-700', stepIndex: 2 },
  completed: { label: 'مكتمل', textClass: 'text-emerald-700', stepIndex: 3 },
  cancelled: { label: 'ملغي', textClass: 'text-red-700', stepIndex: -1 },
};

export const SLOT_LABELS: Record<TimeSlot, string> = {
  morning: 'الفترة الصباحية (9 ص – 1 م)',
  afternoon: 'فترة بعد الظهر (1 م – 5 م)',
  evening: 'الفترة المسائية (5 م – 9 م)',
  none: 'بدون موعد محدد',
};

export const SERVICE_DISTRICTS: string[] = [
  'القطامية',
  'التجمع الخامس',
  'التجمع الأول',
  'التجمع الثالث',
  'المعادي ودجلة',
  'مدينة نصر',
  'مصر الجديدة',
  'المقطم',
  'الرحاب',
  'مدينتي',
];

export const BOOTSTRAPPED_ADMIN_EMAIL = 'am6402553@gmail.com';
