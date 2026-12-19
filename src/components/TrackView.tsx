import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, LogOut, Pencil, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  cancelCustomerRequest,
  subscribeCustomerRequests,
  updateCustomerPendingRequest,
} from '../services/firestoreService';
import {
  SLOT_LABELS,
  STATUS_META,
  type RequestStatus,
  type ServiceRequestRecord,
  type TimeSlot,
} from '../types';
import {
  formatCurrencyEGP,
  formatDateTimeArabic,
  getTodayIsoDate,
  parseFriendlyError,
  SCHEMA_LIMITS,
} from '../lib/validation';
import { StatusLabel } from './StatusLabel';
import { RequestMessagesPanel } from './RequestMessagesPanel';

interface TrackViewProps {
  initialRequestId?: string | null;
  onGoBook: () => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

const PROGRESS_STEPS: { status: RequestStatus; label: string }[] = [
  { status: 'pending', label: 'قيد المراجعة' },
  { status: 'confirmed', label: 'تم التأكيد' },
  { status: 'in_progress', label: 'جاري التنفيذ' },
  { status: 'completed', label: 'مكتمل' },
];

type FilterTab = 'all' | 'active' | 'completed' | 'cancelled';

export function TrackView({ initialRequestId, onGoBook, onNotify }: TrackViewProps) {
  const { user, authReady, signingIn, signInWithGoogle, logout } = useAuth();
  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(initialRequestId ?? null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editSlot, setEditSlot] = useState<TimeSlot>('morning');
  const [savingEdit, setSavingEdit] = useState(false);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setRequests([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeCustomerRequests(
      uid,
      (items) => {
        setRequests(items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        onNotify(parseFriendlyError(err), 'error');
      },
    );
    return unsub;
  }, [authReady, uid, onNotify]);

  useEffect(() => {
    if (initialRequestId) {
      setSelectedId(initialRequestId);
    }
  }, [initialRequestId]);

  const filteredRequests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return requests.filter((req) => {
      if (filterTab === 'active' && !['pending', 'confirmed', 'in_progress'].includes(req.status)) {
        return false;
      }
      if (filterTab === 'completed' && req.status !== 'completed') return false;
      if (filterTab === 'cancelled' && req.status !== 'cancelled') return false;
      if (!q) return true;
      return (
        req.trackingCode.toLowerCase().includes(q) ||
        req.serviceTitle.toLowerCase().includes(q) ||
        req.district.toLowerCase().includes(q)
      );
    });
  }, [requests, searchTerm, filterTab]);

  const selectedRequest = useMemo(() => {
    if (filteredRequests.length === 0) return null;
    return filteredRequests.find((r) => r.id === selectedId) || filteredRequests[0];
  }, [filteredRequests, selectedId]);

  useEffect(() => {
    setEditing(false);
    setConfirmCancelId(null);
  }, [selectedRequest?.id]);

  const handleOpenEdit = () => {
    if (!selectedRequest) return;
    setEditNotes(selectedRequest.notes);
    setEditDate(selectedRequest.preferredDate || getTodayIsoDate());
    setEditSlot(
      selectedRequest.preferredSlot === 'none' ? 'morning' : selectedRequest.preferredSlot,
    );
    setEditing(true);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRequest || savingEdit) return;
    setSavingEdit(true);
    try {
      await updateCustomerPendingRequest(selectedRequest.id, {
        notes: editNotes,
        preferredDate: selectedRequest.requestType === 'booking' ? editDate : '',
        preferredSlot: selectedRequest.requestType === 'booking' ? editSlot : 'none',
      });
      setEditing(false);
      onNotify('تم تحديث بيانات الطلب بنجاح.', 'success');
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmCancel = async (requestId: string) => {
    setCancelling(true);
    try {
      await cancelCustomerRequest(requestId);
      setConfirmCancelId(null);
      onNotify('تم إلغاء الطلب بناءً على رغبتك.', 'info');
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setCancelling(false);
    }
  };

  if (!authReady) {
    return (
      <main className="bg-slate-50 min-h-[calc(100vh-4rem)] flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">جاري التحقق من الجلسة...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="bg-slate-50 min-h-[calc(100vh-4rem)] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center">
          <p className="text-xs font-medium text-slate-500 mb-2">متابعة الطلبات</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-3">
            سجل الدخول لعرض طلباتك
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-7">
            لحماية خصوصية رقم هاتفك وعنوانك، تظهر الحجوزات والاستفسارات وردود الإدارة لصاحب
            الحساب فقط بعد تسجيل الدخول بحساب Google.
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={async () => {
              try {
                await signInWithGoogle();
              } catch (err) {
                onNotify(parseFriendlyError(err), 'error');
              }
            }}
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-[#0f2942] rounded-lg hover:bg-[#173a5c] disabled:opacity-60 transition-colors"
          >
            {signingIn ? 'جاري تسجيل الدخول...' : 'المتابعة باستخدام حساب Google'}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-slate-50 min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-10 lg:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 mb-8">
          <div>
            <p className="text-xs text-slate-500 mb-1.5">
              حساب العميل · {user.email}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              طلباتي واستفساراتي
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onGoBook}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0f2942] rounded-lg hover:bg-[#173a5c] transition-colors whitespace-nowrap shrink-0"
            >
              طلب جديد
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>

        {/* Filter & Search Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit overflow-x-auto max-w-full">
            {(
              [
                { value: 'all', label: 'الكل' },
                { value: 'active', label: 'نشط' },
                { value: 'completed', label: 'مكتمل' },
                { value: 'cancelled', label: 'ملغي' },
              ] as { value: FilterTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilterTab(tab.value)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filterTab === tab.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث برمز الطلب أو اسم الخدمة..."
              className="w-full h-10 pr-10 pl-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
            <div className="lg:col-span-7 h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        ) : requests.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <h2 className="font-display text-lg font-bold text-slate-900 mb-2">
              لم ترسل أي طلبات بعد
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              عند إرسال أول حجز أو استفسار، سيظهر هنا مباشرة مع حالته وردود الإدارة.
            </p>
            <button
              type="button"
              onClick={onGoBook}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0f2942] rounded-lg hover:bg-[#173a5c] transition-colors"
            >
              احجز خدمتك الأولى
            </button>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
            لا توجد طلبات مطابقة لنتائج البحث أو التصفية الحالية.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Requests List */}
            <div className="lg:col-span-5 space-y-2.5">
              {filteredRequests.map((req) => {
                const isSelected = selectedRequest?.id === req.id;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedId(req.id)}
                    className={`w-full text-right p-4 rounded-xl border transition-colors duration-150 ${
                      isSelected
                        ? 'bg-white border-[#0f2942] ring-1 ring-[#0f2942]/15'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        dir="ltr"
                        className="font-mono text-xs font-medium text-slate-700 tabular-nums"
                      >
                        {req.trackingCode}
                      </span>
                      <StatusLabel status={req.status} />
                    </div>
                    <p className="font-semibold text-sm text-slate-900 truncate mb-1">
                      {req.serviceTitle}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {req.requestType === 'booking' ? 'حجز زيارة' : 'استفسار'} · {req.district} ·{' '}
                      {formatDateTimeArabic(req.createdAtMs)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Request Detail Pane */}
            {selectedRequest && (
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
                  <div>
                    <p className="text-xs text-slate-500 mb-1.5 tabular-nums">
                      <span dir="ltr" className="font-mono text-slate-700">
                        {selectedRequest.trackingCode}
                      </span>
                      <span className="mx-1.5">·</span>
                      <span>
                        {selectedRequest.requestType === 'booking' ? 'حجز موعد زيارة' : 'استفسار عام'}
                      </span>
                    </p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                      {selectedRequest.serviceTitle}
                    </h2>
                  </div>
                  <StatusLabel status={selectedRequest.status} className="text-sm" />
                </div>

                {/* 4-Step Progress Stepper */}
                {selectedRequest.status !== 'cancelled' ? (
                  <div className="grid grid-cols-4 gap-2 py-2">
                    {PROGRESS_STEPS.map((step, idx) => {
                      const currentIdx = STATUS_META[selectedRequest.status].stepIndex;
                      const reached = idx <= currentIdx;
                      return (
                        <div key={step.status} className="flex flex-col gap-2">
                          <div
                            className={`h-1.5 rounded-full ${
                              reached ? 'bg-[#0f2942]' : 'bg-slate-200'
                            }`}
                          />
                          <span
                            className={`text-[11px] sm:text-xs font-medium ${
                              reached ? 'text-slate-900' : 'text-slate-400'
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-red-700 bg-red-50/70 border border-red-200/70 rounded-lg px-4 py-3">
                    تم إلغاء هذا الطلب. يمكنك إرسال طلب جديد في أي وقت من صفحة الحجز.
                  </p>
                )}

                {/* Official Admin Reply */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-xs font-semibold text-slate-900">رد الإدارة الرسمي</h3>
                    {selectedRequest.assignedTechnician && (
                      <span className="text-xs text-slate-600">
                        الفني المخصص: <strong className="text-slate-900">{selectedRequest.assignedTechnician}</strong>
                      </span>
                    )}
                  </div>
                  {selectedRequest.adminReply ? (
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {selectedRequest.adminReply}
                    </p>
                  ) : (
                    <p className="text-sm text-slate-500">
                      لم تُرسل الإدارة ردًا بعد — سيظهر التأكيد والتفاصيل هنا فور المراجعة.
                    </p>
                  )}
                </div>

                {/* Metadata Grid */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500 mb-0.5">التكلفة التقديرية</dt>
                    <dd className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrencyEGP(selectedRequest.estimatedPrice)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 mb-0.5">المنطقة</dt>
                    <dd className="font-medium text-slate-900">{selectedRequest.district}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 mb-0.5">رقم الهاتف</dt>
                    <dd dir="ltr" className="text-right font-mono text-slate-800 tabular-nums">
                      {selectedRequest.customerPhone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 mb-0.5">تاريخ الإرسال</dt>
                    <dd className="text-slate-800 tabular-nums">
                      {formatDateTimeArabic(selectedRequest.createdAtMs)}
                    </dd>
                  </div>
                  {selectedRequest.requestType === 'booking' && (
                    <>
                      <div>
                        <dt className="text-xs text-slate-500 mb-0.5">الموعد المفضل</dt>
                        <dd className="text-slate-900 tabular-nums">
                          {selectedRequest.preferredDate} · {SLOT_LABELS[selectedRequest.preferredSlot]}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 mb-0.5">العنوان</dt>
                        <dd className="text-slate-900">{selectedRequest.address}</dd>
                      </div>
                    </>
                  )}
                </dl>

                {/* Notes / Inline Edit for Pending Requests */}
                {editing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-4 pt-4 border-t border-slate-200">
                    {selectedRequest.requestType === 'booking' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            تعديل التاريخ
                          </label>
                          <input
                            type="date"
                            min={getTodayIsoDate()}
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            تعديل الفترة
                          </label>
                          <select
                            value={editSlot}
                            onChange={(e) => setEditSlot(e.target.value as TimeSlot)}
                            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg"
                          >
                            <option value="morning">{SLOT_LABELS.morning}</option>
                            <option value="afternoon">{SLOT_LABELS.afternoon}</option>
                            <option value="evening">{SLOT_LABELS.evening}</option>
                          </select>
                        </div>
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        تعديل الملاحظات
                      </label>
                      <textarea
                        rows={3}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        maxLength={SCHEMA_LIMITS.notes.max}
                        className="w-full p-3 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f2942] rounded-lg hover:bg-[#173a5c] disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        إلغاء
                      </button>
                    </div>
                  </form>
                ) : (
                  selectedRequest.notes && (
                    <div className="pt-4 border-t border-slate-100">
                      <p className="text-xs text-slate-500 mb-1.5">ملاحظاتك المرفقة</p>
                      <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {selectedRequest.notes}
                      </p>
                    </div>
                  )
                )}

                {/* Customer Actions (Edit pending / Cancel pending or confirmed) */}
                {!editing && ['pending', 'confirmed'].includes(selectedRequest.status) && (
                  <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-3">
                    {selectedRequest.status === 'pending' && (
                      <button
                        type="button"
                        onClick={handleOpenEdit}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل الموعد أو الملاحظات</span>
                      </button>
                    )}

                    {confirmCancelId === selectedRequest.id ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-red-700 font-medium">تأكيد إلغاء الطلب؟</span>
                        <button
                          type="button"
                          disabled={cancelling}
                          onClick={() => void handleConfirmCancel(selectedRequest.id)}
                          className="px-3 py-1.5 font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-60"
                        >
                          {cancelling ? 'جاري الإلغاء...' : 'نعم، إلغاء'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900"
                        >
                          تراجع
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(selectedRequest.id)}
                        className="px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        إلغاء الطلب
                      </button>
                    )}
                  </div>
                )}

                {/* Two-way messages thread */}
                <RequestMessagesPanel
                  requestId={selectedRequest.id}
                  currentUserId={user.uid}
                  currentUserName={user.displayName || selectedRequest.customerName}
                  senderRole="customer"
                  disabled={['completed', 'cancelled'].includes(selectedRequest.status)}
                  onNotify={onNotify}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
