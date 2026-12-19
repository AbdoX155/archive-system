# إتقان (Itqan) — بوابة حجز واستفسار الخدمات المنزلية المحلية

مشروع تخرج — **المعهد العالي للعلوم الإدارية بالقطامية**

موقع تعريفي ونظام إلكتروني لحجز واستفسار خدمات الصيانة المنزلية المحلية (`Service Booking & Inquiry Portal`) باللغة العربية (RTL)، مع صفحة تتبع للعميل ولوحة تحكم مركزية للإدارة مرتبطة بقاعدة بيانات **Firebase Firestore** وتسجيل دخول عبر **Google**.

---

## المحتويات الرئيسية
- `src/components/HomeView.tsx` — الصفحة الرئيسية ودليل 6 خدمات مع التصفية والتقييمات.
- `src/components/BookingView.tsx` — نموذج الحجز والاستفسار مع التحقق من البيانات وإصدار رمز تتبع (`ITQ-XXXX`).
- `src/components/TrackView.tsx` — صفحة تتبع الطلبات للعميل (شريط مراحل، تعديل/إلغاء، ومحادثة متابعة).
- `src/components/AdminDashboardView.tsx` — لوحة تحكم الإدارة (مؤشرات، إدارة الطلبات والردود، تعديل الأسعار، إحصائيات، وتصدير CSV).
- `src/services/firestoreService.ts` — عمليات القراءة والكتابة والمزامنة اللحظية مع Firestore.
- `firestore.rules` & `firebase-blueprint.json` — قواعد أمان قاعدة البيانات ومخطط الكيانات.
- `scripts/generate-presentation.mjs` — سكربت إنشاء ملف العرض التقديمي (`Itqan_Presentation.pptx`).

---

## طريقة التشغيل محليًا

1. تأكد من تثبيت **Node.js** (إصدار 18 أو أحدث).
2. افتح مجلد المشروع في الطرفية (Terminal) ونفّذ:
   ```bash
   npm install
   npm run dev
   ```
3. افتح المتصفح على العنوان: `http://localhost:3000`
4. لبناء نسخة الإنتاج:
   ```bash
   npm run build
   ```
