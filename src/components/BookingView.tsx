import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Copy, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createServiceRequest } from '../services/firestoreService';
import {
  SERVICE_DISTRICTS,
  SLOT_LABELS,
  type RequestType,
  type ServiceItem,
  type TimeSlot,
} from '../types';
import {
  formatCurrencyEGP,
  getTodayIsoDate,
  normalizeArabicDigits,
  parseFriendlyError,
  SCHEMA_LIMITS,
} from '../lib/validation';
import { SafeImage } from './SafeImage';

interface BookingViewProps {
  services: ServiceItem[];
  initialServiceId?: string;
  initialType?: RequestType;
  onSuccessTrack: (requestId: string) => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

interface FieldErrors {
  serviceId?: string;
  customerName?: string;
  customerPhone?: string;
  district?: string;
  address?: string;
  preferredDate?: string;
  notes?: string;
}

const BOOKING_SLOTS: TimeSlot[] = ['morning', 'afternoon', 'evening'];

export function BookingView({
  services,
  initialServiceId,
  initialType = 'booking',
  onSuccessTrack,
  onNotify,
}: BookingViewProps) {
  const { user, signingIn, signInWithGoogle } = useAuth();
  const today = useMemo(() => getTodayIsoDate(), []);

  const [requestType, setRequestType] = useState<RequestType>(initialType);
  const [serviceId, setServiceId] = useState<string>(
    initialServiceId || services[0]?.id || '',
  );
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [district, setDistrict] = useState(SERVICE_DISTRICTS[0]);
  const [address, setAddress] = useState('');
  const [preferredDate, setPreferredDate] = useState(today);
  const [preferredSlot, setPreferredSlot] = useState<TimeSlot>('morning');
  const [notes, setNotes] = useState('');

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{
    id: string;
    trackingCode: string;
    serviceTitle: string;
    estimatedPrice: number;
    requestType: RequestType;
    district: string;
    preferredDate: string;
    preferredSlot: TimeSlot;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (initialServiceId && services.some((s) => s.id === initialServiceId)) {
      setServiceId(initialServiceId);
    }
  }, [initialServiceId, services]);

  useEffect(() => {
    setRequestType(initialType);
  }, [initialType]);

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
  }, [user, customerName]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) || services[0],
    [services, serviceId],
  );

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!selectedService) {
      next.serviceId = 'يرجى اختيار الخدمة المطلوبة.';
    }
    const cleanName = customerName.trim();
    if (cleanName.length < SCHEMA_LIMITS.customerName.min) {
      next.customerName = 'يرجى كتابة الاسم الكامل (حرفين على الأقل).';
    }
    const cleanPhone = normalizeArabicDigits(customerPhone).trim();
    if (!SCHEMA_LIMITS.customerPhone.pattern.test(cleanPhone)) {
      next.customerPhone = 'يرجى إدخال رقم هاتف صحيح (مثال: 01012345678).';
    }
    if (!district.trim()) {
      next.district = 'يرجى اختيار المنطقة.';
    }
    if (requestType === 'booking') {
      if (address.trim().length < 5) {
        next.address = 'يرجى إدخال عنوان واضح لوصول الفني (الشارع، رقم العمارة، الشقة).';
      }
      if (!preferredDate || preferredDate < today) {
        next.preferredDate = 'يرجى اختيار تاريخ زيارة اليوم أو تاريخًا قادمًا.';
      }
    } else if (notes.trim().length < 6) {
      next.notes = 'يرجى كتابة تفاصيل استفسارك حتى نتمكن من الرد بدقة.';
    }
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0 || !selectedService) {
      onNotify('يرجى مراجعة الحقول المطلوبة قبل الإرسال.', 'info');
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      try {
        activeUser = await signInWithGoogle();
      } catch (err) {
        onNotify(parseFriendlyError(err), 'error');
        return;
      }
    }

    if (!activeUser || !activeUser.email || !activeUser.emailVerified) {
      onNotify('يرجى استخدام حساب Google مُفعّل البريد لإرسال الطلب.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const result = await createServiceRequest({
        requestType,
        customerId: activeUser.uid,
        customerName,
        customerEmail: activeUser.email,
        customerPhone,
        service: selectedService,
        district,
        address,
        preferredDate,
        preferredSlot,
        notes,
      });

      setSubmitted({
        id: result.id,
        trackingCode: result.trackingCode,
        serviceTitle: selectedService.title,
        estimatedPrice: selectedService.startingPrice,
        requestType,
        district,
        preferredDate: requestType === 'booking' ? preferredDate : '',
        preferredSlot: requestType === 'booking' ? preferredSlot : 'none',
      });
      onNotify('تم استلام طلبك بنجاح وحفظه برقم تتبع خاص.', 'success');
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!submitted) return;
    try {
      await navigator.clipboard.writeText(submitted.trackingCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onNotify('تعذر النسخ التلقائي. يمكنك تحديد الرمز ونسخه يدويًا.', 'info');
    }
  };

  const handleReset = () => {
    setSubmitted(null);
    setNotes('');
    setAddress('');
    setErrors({});
  };

  return (
    <main className="bg-slate-50 min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-10 lg:py-14">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-medium text-slate-500 mb-2">الحجز والاستفسار</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-balance mb-3">
            أرسل طلب صيانة أو استفسارًا عن خدمة
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            تصل بياناتك مباشرة إلى لوحة الإدارة مع رمز تتبع فوري لمتابعة التأكيد والردود.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main form / confirmation sheet */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 lg:p-10">
            {submitted ? (
              <div className="py-4">
                <div className="inline-flex items-center gap-2 text-emerald-700 text-sm font-semibold mb-4">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {submitted.requestType === 'booking'
                      ? 'تم تسجيل طلب الحجز بنجاح'
                      : 'تم إرسال استفسارك بنجاح'}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 mb-2">
                  شكرًا لتواصلك مع إتقان
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mb-8 max-w-lg">
                  طلبك الآن قيد المراجعة لدى فريق الإدارة. احتفظ برمز التتبع التالي لمتابعة
                  حالة الطلب والردود الرسمية واسم الفني المخصص.
                </p>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 mb-8">
                  <div>
                    <span className="text-xs text-slate-500 block mb-1">رمز تتبع الطلب</span>
                    <span
                      dir="ltr"
                      className="font-mono text-2xl font-semibold text-slate-900 tabular-nums"
                    >
                      {submitted.trackingCode}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>نسخ الرمز</span>
                      </>
                    )}
                  </button>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm pb-8 border-b border-slate-200">
                  <div>
                    <dt className="text-xs text-slate-500 mb-1">الخدمة المختارة</dt>
                    <dd className="font-medium text-slate-900">{submitted.serviceTitle}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 mb-1">نوع الطلب</dt>
                    <dd className="font-medium text-slate-900">
                      {submitted.requestType === 'booking' ? 'حجز موعد زيارة' : 'استفسار عام'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 mb-1">المنطقة</dt>
                    <dd className="font-medium text-slate-900">{submitted.district}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 mb-1">رسوم الكشف المبدئية</dt>
                    <dd className="font-medium text-slate-900 tabular-nums">
                      {formatCurrencyEGP(submitted.estimatedPrice)}
                    </dd>
                  </div>
                  {submitted.requestType === 'booking' && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-slate-500 mb-1">الموعد المفضل</dt>
                      <dd className="font-medium text-slate-900 tabular-nums">
                        {submitted.preferredDate} · {SLOT_LABELS[submitted.preferredSlot]}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="pt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onSuccessTrack(submitted.id)}
                    className="px-6 py-3 text-sm font-semibold text-white bg-[#0f2942] rounded-lg hover:bg-[#173a5c] transition-colors whitespace-nowrap shrink-0"
                  >
                    متابعة حالة الطلب
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-5 py-3 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    إرسال طلب آخر
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-6">
                {/* Interactive Request Type Toggle */}
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2.5">
                    نوع الطلب
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg max-w-md">
                    <button
                      type="button"
                      onClick={() => {
                        setRequestType('booking');
                        setErrors({});
                      }}
                      className={`py-2.5 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                        requestType === 'booking'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      حجز موعد زيارة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRequestType('inquiry');
                        setErrors({});
                      }}
                      className={`py-2.5 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                        requestType === 'inquiry'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      استفسار وتقدير سعر
                    </button>
                  </div>
                </div>

                {/* Service & District */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="service-select"
                      className="block text-sm font-medium text-slate-800 mb-2"
                    >
                      الخدمة المطلوبة
                    </label>
                    <select
                      id="service-select"
                      value={serviceId}
                      onChange={(e) => setServiceId(e.target.value)}
                      className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                    >
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.startingPrice} ج.م)
                        </option>
                      ))}
                    </select>
                    {errors.serviceId && (
                      <p className="text-xs text-red-700 mt-1.5">{errors.serviceId}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="district-select"
                      className="block text-sm font-medium text-slate-800 mb-2"
                    >
                      المنطقة السكنية
                    </label>
                    <select
                      id="district-select"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                    >
                      {SERVICE_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    {errors.district && (
                      <p className="text-xs text-red-700 mt-1.5">{errors.district}</p>
                    )}
                  </div>
                </div>

                {/* Scheduling & Address (Bookings only) */}
                {requestType === 'booking' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label
                          htmlFor="preferred-date"
                          className="block text-sm font-medium text-slate-800 mb-2"
                        >
                          تاريخ الزيارة المفضل
                        </label>
                        <input
                          id="preferred-date"
                          type="date"
                          min={today}
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
                        />
                        {errors.preferredDate && (
                          <p className="text-xs text-red-700 mt-1.5">{errors.preferredDate}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="preferred-slot"
                          className="block text-sm font-medium text-slate-800 mb-2"
                        >
                          الفترة الزمنية المناسبة
                        </label>
                        <select
                          id="preferred-slot"
                          value={preferredSlot}
                          onChange={(e) => setPreferredSlot(e.target.value as TimeSlot)}
                          className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                        >
                          {BOOKING_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {SLOT_LABELS[slot]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="address-input"
                        className="block text-sm font-medium text-slate-800 mb-2"
                      >
                        العنوان بالتفصيل
                      </label>
                      <input
                        id="address-input"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        maxLength={SCHEMA_LIMITS.address.max}
                        placeholder="مثال: الحي الثاني، شارع 9، عمارة 14، الدور الثالث، شقة 6"
                        className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                      />
                      {errors.address && (
                        <p className="text-xs text-red-700 mt-1.5">{errors.address}</p>
                      )}
                    </div>
                  </>
                )}

                {/* Customer Contact Details */}
                <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="name-input"
                      className="block text-sm font-medium text-slate-800 mb-2"
                    >
                      الاسم بالكامل
                    </label>
                    <input
                      id="name-input"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      maxLength={SCHEMA_LIMITS.customerName.max}
                      placeholder="الاسم الثنائي أو الثلاثي"
                      className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                    />
                    {errors.customerName && (
                      <p className="text-xs text-red-700 mt-1.5">{errors.customerName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="phone-input"
                      className="block text-sm font-medium text-slate-800 mb-2"
                    >
                      رقم الهاتف للتواصل
                    </label>
                    <input
                      id="phone-input"
                      type="tel"
                      dir="ltr"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      maxLength={SCHEMA_LIMITS.customerPhone.max}
                      placeholder="01012345678"
                      className="w-full h-11 px-3.5 text-sm text-right font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                    />
                    {errors.customerPhone && (
                      <p className="text-xs text-red-700 mt-1.5">{errors.customerPhone}</p>
                    )}
                  </div>
                </div>

                {/* Notes / Inquiry details */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="notes-input"
                      className="text-sm font-medium text-slate-800"
                    >
                      {requestType === 'booking'
                        ? 'وصف العطل أو ملاحظات إضافية (اختياري)'
                        : 'تفاصيل الاستفسار'}
                    </label>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {notes.length} / {SCHEMA_LIMITS.notes.max}
                    </span>
                  </div>
                  <textarea
                    id="notes-input"
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={SCHEMA_LIMITS.notes.max}
                    placeholder={
                      requestType === 'booking'
                        ? 'اذكر نوع الجهاز أو تفاصيل العطل أو أي علامة مميزة للعنوان...'
                        : 'اكتب سؤالك حول الخدمة أو قطع الغيار أو التكلفة التقديرية...'
                    }
                    className="w-full p-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 resize-y"
                  />
                  {errors.notes && (
                    <p className="text-xs text-red-700 mt-1.5">{errors.notes}</p>
                  )}
                </div>

                {/* Submit Bar */}
                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {user
                        ? `سيتم ربط الطلب بحسابك: ${user.email}`
                        : 'سيُطلب تسجيل الدخول بحساب Google لحماية بياناتك ومتابعة الردود.'}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || signingIn}
                    className="inline-flex items-center justify-center px-7 py-3.5 text-sm font-semibold text-white bg-[#0f2942] rounded-lg hover:bg-[#173a5c] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                  >
                    {submitting
                      ? 'جاري إرسال الطلب...'
                      : signingIn
                        ? 'جاري تسجيل الدخول...'
                        : user
                          ? requestType === 'booking'
                            ? 'تأكيد وإرسال الحجز'
                            : 'إرسال الاستفسار'
                          : 'تسجيل الدخول وإرسال الطلب'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Selected Service Summary Sidebar */}
          {selectedService && (
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-24">
              {selectedService.imageUrl && (
                <div className="aspect-[16/10] bg-slate-100">
                  <SafeImage
                    src={selectedService.imageUrl}
                    alt={selectedService.imageAlt || selectedService.title}
                    fallbackTitle={selectedService.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-6">
                <p className="text-xs text-slate-500 mb-2">
                  ملخص الخدمة · {selectedService.categoryLabel}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 mb-2">
                  {selectedService.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  {selectedService.summary}
                </p>

                <dl className="space-y-3 py-4 border-y border-slate-200 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">رسوم الكشف المبدئية</dt>
                    <dd className="font-bold text-slate-900 tabular-nums">
                      {formatCurrencyEGP(selectedService.startingPrice)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">المدة التقديرية للزيارة</dt>
                    <dd className="font-medium text-slate-900 tabular-nums">
                      {selectedService.durationMinutes} دقيقة
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">فترة الضمان</dt>
                    <dd className="font-medium text-slate-900 tabular-nums">
                      {selectedService.warrantyDays} يومًا
                    </dd>
                  </div>
                </dl>

                <div className="pt-5">
                  <p className="text-xs font-semibold text-slate-800 mb-3">تشمل الخدمة:</p>
                  <ul className="space-y-2 text-xs text-slate-600">
                    {selectedService.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-slate-500 mt-5 leading-relaxed">
                    الدفع يتم بعد إتمام الخدمة والمعاينة. لا يتم تحصيل أي رسوم إلكترونية مسبقة.
                  </p>
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}
