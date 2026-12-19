import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PptxGenJS from 'pptxgenjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const HERO_IMG = path.join(ROOT, 'public/images/01-hero-main.jpg');
const AC_IMG = path.join(ROOT, 'public/images/02-service-ac.jpg');
const OUTPUT_PATH = path.join(ROOT, 'public/Itqan_Presentation.pptx');

const COLORS = {
  navy: '0F2942',
  navyDark: '091A2B',
  navyMid: '173A5C',
  gold: 'C48324',
  goldLight: 'F2C97D',
  white: 'FFFFFF',
  canvas: 'F8FAFC',
  surface: 'F1F5F9',
  border: 'CBD5E1',
  ink: '0F172A',
  inkMuted: '475569',
  inkSubtle: '64748B',
  slateLight: 'CBD5E1',
  slateSoft: 'E2E8F0',
};

const FONT = 'Arial';
const INSTITUTE = 'المعهد العالي للعلوم الإدارية بالقطامية';

function addRtlText(slide, text, opts) {
  slide.addText(text, {
    fontFace: FONT,
    align: 'right',
    rtlMode: true,
    margin: 0,
    valign: 'top',
    ...opts,
  });
}

function addContentChrome(slide, { slideNum, kicker, title }) {
  slide.background = { color: COLORS.white };

  // Navy top header band
  slide.addShape('rect', {
    x: 0,
    y: 0,
    w: 10,
    h: 1.0,
    fill: { color: COLORS.navy },
    line: { color: COLORS.navy, width: 0 },
  });

  // Thin gold hairline divider under header
  slide.addShape('rect', {
    x: 0,
    y: 1.0,
    w: 10,
    h: 0.045,
    fill: { color: COLORS.gold },
    line: { color: COLORS.gold, width: 0 },
  });

  addRtlText(slide, kicker, {
    x: 2.0,
    y: 0.16,
    w: 7.45,
    h: 0.24,
    fontSize: 10.5,
    bold: true,
    color: COLORS.goldLight,
  });

  addRtlText(slide, title, {
    x: 2.0,
    y: 0.40,
    w: 7.45,
    h: 0.48,
    fontSize: 22,
    bold: true,
    color: COLORS.white,
    valign: 'middle',
  });

  slide.addText(`${String(slideNum).padStart(2, '0')} / 10`, {
    x: 0.55,
    y: 0.46,
    w: 1.25,
    h: 0.34,
    fontFace: FONT,
    fontSize: 11.5,
    bold: true,
    color: COLORS.slateLight,
    align: 'left',
    valign: 'middle',
    margin: 0,
  });

  // Footer strip
  slide.addShape('rect', {
    x: 0,
    y: 5.20,
    w: 10,
    h: 0.425,
    fill: { color: COLORS.surface },
    line: { color: COLORS.surface, width: 0 },
  });
  slide.addShape('rect', {
    x: 0,
    y: 5.20,
    w: 10,
    h: 0.012,
    fill: { color: COLORS.border },
    line: { color: COLORS.border, width: 0 },
  });

  addRtlText(slide, `إتقان — مشروع التخرج  |  ${INSTITUTE}`, {
    x: 3.0,
    y: 5.29,
    w: 6.45,
    h: 0.24,
    fontSize: 9,
    color: COLORS.inkMuted,
    valign: 'middle',
  });

  addRtlText(slide, `شريحة ${slideNum} من 10`, {
    x: 0.55,
    y: 5.29,
    w: 2.2,
    h: 0.24,
    fontSize: 9,
    color: COLORS.inkSubtle,
    align: 'left',
    valign: 'middle',
  });
}

function addCard(slide, { x, y, w, h, dark = false, fill, border }) {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: fill || (dark ? COLORS.navy : COLORS.canvas) },
    line: { color: border || (dark ? COLORS.navy : COLORS.border), width: 0.75 },
  });
}

async function buildPresentation() {
  for (const img of [HERO_IMG, AC_IMG]) {
    if (!fs.existsSync(img)) {
      throw new Error(`Missing required image asset: ${img}`);
    }
  }

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';
  pres.rtlMode = true;
  pres.author = 'مشروع تخرج — المعهد العالي للعلوم الإدارية بالقطامية';
  pres.company = INSTITUTE;
  pres.subject = 'موقع تعريفي ونظام حجز واستفسار لخدمة محلية (Service Booking & Inquiry Portal)';
  pres.title = 'إتقان — بوابة حجز الخدمات المنزلية المحلية';

  // =========================================================================
  // SLIDE 1 — COVER (DARK NAVY)
  // =========================================================================
  {
    const s = pres.addSlide();
    s.background = { color: COLORS.navy };

    // Subtle gold accent line at top
    s.addShape('rect', {
      x: 0,
      y: 0,
      w: 10,
      h: 0.06,
      fill: { color: COLORS.gold },
      line: { color: COLORS.gold, width: 0 },
    });

    // Left hero photo frame (exact native 1376x768 aspect ratio: 4.03 x 2.25)
    s.addShape('roundRect', {
      x: 0.52,
      y: 0.72,
      w: 4.11,
      h: 3.68,
      rectRadius: 0.08,
      fill: { color: COLORS.navyMid },
      line: { color: '335370', width: 1 },
    });
    s.addImage({
      path: HERO_IMG,
      x: 0.56,
      y: 0.76,
      w: 4.03,
      h: 2.25,
    });
    s.addShape('rect', {
      x: 0.56,
      y: 3.01,
      w: 4.03,
      h: 0.03,
      fill: { color: COLORS.gold },
      line: { color: COLORS.gold, width: 0 },
    });

    const coverStats = [
      { val: '6 تخصصات', lbl: 'صيانة منزلية', x: 3.22 },
      { val: '10 مناطق', lbl: 'تغطية يومية', x: 1.90 },
      { val: '90 يومًا', lbl: 'ضمان مكتوب', x: 0.58 },
    ];
    for (const cs of coverStats) {
      addRtlText(s, cs.val, {
        x: cs.x,
        y: 3.28,
        w: 1.32,
        h: 0.34,
        fontSize: 13,
        bold: true,
        color: COLORS.white,
        align: 'center',
      });
      addRtlText(s, cs.lbl, {
        x: cs.x,
        y: 3.64,
        w: 1.32,
        h: 0.24,
        fontSize: 9.2,
        color: COLORS.slateLight,
        align: 'center',
      });
    }
    addRtlText(s, 'القطامية  ·  التجمع الخامس  ·  القاهرة الجديدة', {
      x: 0.66,
      y: 4.02,
      w: 3.83,
      h: 0.22,
      fontSize: 9,
      color: COLORS.goldLight,
      align: 'center',
    });

    // Right title block
    addRtlText(s, INSTITUTE, {
      x: 4.95,
      y: 0.66,
      w: 4.5,
      h: 0.34,
      fontSize: 13.5,
      bold: true,
      color: COLORS.goldLight,
    });

    addRtlText(s, 'مشروع التخرج  |  العام الدراسي 2026 / 2027', {
      x: 4.95,
      y: 1.02,
      w: 4.5,
      h: 0.28,
      fontSize: 10.5,
      color: COLORS.slateLight,
    });

    addRtlText(s, 'إتقان', {
      x: 4.95,
      y: 1.50,
      w: 4.5,
      h: 0.85,
      fontSize: 44,
      bold: true,
      color: COLORS.white,
    });

    addRtlText(s, 'موقع تعريفي ونظام حجز واستفسار\nلخدمات الصيانة المنزلية المحلية', {
      x: 4.95,
      y: 2.38,
      w: 4.5,
      h: 0.92,
      fontSize: 19,
      bold: true,
      color: COLORS.slateSoft,
      lineSpacingMultiple: 1.25,
    });

    addRtlText(
      s,
      'صيانة منزلية منظمة، بحجز واضح ومتابعة مباشرة بين العميل ولوحة تحكم الإدارة.',
      {
        x: 4.95,
        y: 3.40,
        w: 4.5,
        h: 0.62,
        fontSize: 12,
        color: COLORS.slateLight,
        lineSpacingMultiple: 1.35,
      },
    );

    s.addText('Service Booking & Inquiry Portal', {
      x: 4.95,
      y: 4.08,
      w: 4.5,
      h: 0.28,
      fontFace: FONT,
      fontSize: 11,
      italic: true,
      color: COLORS.goldLight,
      align: 'right',
      margin: 0,
    });

    // Bottom student credit bar (editable directly in PowerPoint)
    s.addShape('rect', {
      x: 0.55,
      y: 4.78,
      w: 8.9,
      h: 0.015,
      fill: { color: '335370' },
      line: { color: '335370', width: 0 },
    });

    const credits = [
      { label: 'إعداد الطالب', value: '[اكتب اسمك هنا]', x: 7.25, w: 2.2 },
      { label: 'الكود الجامعي', value: '[0000000]', x: 5.05, w: 2.0 },
      { label: 'القسم / الشعبة', value: 'نظم المعلومات الإدارية', x: 2.65, w: 2.2 },
      { label: 'تحت إشراف', value: '[اسم الدكتور المشرف]', x: 0.55, w: 1.95 },
    ];
    for (const c of credits) {
      addRtlText(s, c.label, {
        x: c.x,
        y: 4.90,
        w: c.w,
        h: 0.2,
        fontSize: 8.5,
        color: COLORS.slateLight,
      });
      addRtlText(s, c.value, {
        x: c.x,
        y: 5.10,
        w: c.w,
        h: 0.28,
        fontSize: 10.5,
        bold: true,
        color: COLORS.white,
      });
    }

    s.addNotes(
      'مرحبًا بأعضاء لجنة المناقشة. أقدم لكم مشروع تخرجي بعنوان "إتقان"، وهو موقع تعريفي ونظام حجز واستفسار لخدمات الصيانة المنزلية المحلية. (تذكر استبدال الاسم والكود الجامعي واسم المشرف في أسفل الشريحة قبل التصدير إلى PDF).',
    );
  }

  // =========================================================================
  // SLIDE 2 — PROJECT OVERVIEW
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 2,
      kicker: '01  |  التعريف بالمشروع',
      title: 'نظرة عامة وفكرة المشروع',
    });

    addRtlText(
      s,
      '«إتقان» بوابة إلكترونية محلية متكاملة تستهدف تنظيم حجوزات واستفسارات الصيانة المنزلية في القطامية والتجمع الخامس والقاهرة الجديدة، من خلال الربط الفوري بين واجهة سهلة للعميل ولوحة تحكم مركزية للإدارة.',
      {
        x: 0.55,
        y: 1.28,
        w: 8.9,
        h: 0.72,
        fontSize: 13.5,
        color: COLORS.ink,
        lineSpacingMultiple: 1.35,
      },
    );

    const cards = [
      {
        num: '01',
        heading: 'واجهة سهلة للعميل',
        body: 'يتصفح العميل 6 تخصصات صيانة بأسعار كشف معلنة ومدة زيارة وضمان واضح، ويختار بين حجز موعد زيارة أو إرسال استفسار سريع ليحصل فورًا على رمز تتبع فريد.',
        x: 6.65,
      },
      {
        num: '02',
        heading: 'لوحة تحكم مركزية للإدارة',
        body: 'تستقبل الإدارة الطلبات لحظيًا، وتراجع تفاصيلها، وتغيّر حالتها عبر 5 مراحل منظمة، وترسل الرد الرسمي وتخصص الفني المناسب، مع إمكانية تعديل الأسعار.',
        x: 3.60,
      },
      {
        num: '03',
        heading: 'هيكل منظم وقابل للتطبيق',
        body: 'نموذج عملي خالٍ من التعقيد والمعادلات المتشابكة، يجمع بين التنظيم الإداري الدقيق وحفظ البيانات السحابي الآمن، ويمكن تعميمه على أي خدمة محلية أخرى.',
        x: 0.55,
      },
    ];

    for (const card of cards) {
      addCard(s, { x: card.x, y: 2.18, w: 2.8, h: 2.15 });
      addRtlText(s, card.num, {
        x: card.x + 0.22,
        y: 2.38,
        w: 2.36,
        h: 0.34,
        fontSize: 16,
        bold: true,
        color: COLORS.gold,
      });
      addRtlText(s, card.heading, {
        x: card.x + 0.22,
        y: 2.76,
        w: 2.36,
        h: 0.38,
        fontSize: 14,
        bold: true,
        color: COLORS.navy,
      });
      addRtlText(s, card.body, {
        x: card.x + 0.22,
        y: 3.18,
        w: 2.36,
        h: 1.0,
        fontSize: 11,
        color: COLORS.inkMuted,
        lineSpacingMultiple: 1.35,
      });
    }

    // Bottom scope strip
    addCard(s, { x: 0.55, y: 4.52, w: 8.9, h: 0.46, dark: true });
    addRtlText(
      s,
      'نموذج النظام: Service Booking & Inquiry Portal   |   التخصصات: 6 مجالات صيانة   |   التغطية: 10 مناطق بالقاهرة   |   قاعدة بيانات سحابية لحظية',
      {
        x: 0.75,
        y: 4.62,
        w: 8.5,
        h: 0.26,
        fontSize: 10.5,
        bold: true,
        color: COLORS.white,
        align: 'center',
        valign: 'middle',
      },
    );

    s.addNotes(
      'تقوم فكرة المشروع على بساطة الاستخدام وقوة التنظيم: العميل يحجز أو يستفسر في أقل من دقيقة، والإدارة ترد وتنظم العمل من مكان واحد بدلاً من الاعتماد على المكالمات العشوائية.',
    );
  }

  // =========================================================================
  // SLIDE 3 — THE PROBLEM
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 3,
      kicker: '02  |  تحليل الوضع الراهن',
      title: 'المشكلة المحددة في السوق المحلي',
    });

    const problems = [
      ['تشتت قنوات التواصل', 'استقبال الطلبات عبر المكالمات وواتساب يؤدي إلى ضياع الرسائل وتضارب مواعيد الفنيين.'],
      ['غياب شفافية الأسعار', 'يضطر العميل للاتصال عدة مرات لمعرفة رسوم الكشف ومدة الزيارة وفترة الضمان.'],
      ['انعدام المتابعة اللحظية', 'لا يعرف العميل حالة طلبه أو اسم الفني القادم، مما يسبب قلقًا وتكرار المكالمات.'],
      ['ضعف التوثيق الإداري', 'صعوبة حصر الطلبات المكتملة أو الملغاة أو قياس أكثر التخصصات طلبًا لاتخاذ القرار.'],
      ['مخاطر خصوصية البيانات', 'تداول أرقام الهواتف والعناوين المنزلية في محادثات مفتوحة دون ضوابط وصول.'],
    ];

    problems.forEach(([heading, desc], i) => {
      const y = 1.28 + i * 0.74;
      addCard(s, { x: 3.95, y, w: 5.5, h: 0.64 });
      addRtlText(s, `0${i + 1}`, {
        x: 8.85,
        y: y + 0.14,
        w: 0.42,
        h: 0.36,
        fontSize: 13,
        bold: true,
        color: COLORS.gold,
        align: 'center',
        valign: 'middle',
      });
      addRtlText(s, heading, {
        x: 4.15,
        y: y + 0.08,
        w: 4.62,
        h: 0.24,
        fontSize: 12,
        bold: true,
        color: COLORS.ink,
      });
      addRtlText(s, desc, {
        x: 4.15,
        y: y + 0.33,
        w: 4.62,
        h: 0.24,
        fontSize: 10,
        color: COLORS.inkMuted,
      });
    });

    // Left dark comparison card
    addCard(s, { x: 0.55, y: 1.28, w: 3.1, h: 3.60, dark: true });
    addRtlText(s, 'أثر التحول إلى «إتقان»', {
      x: 0.80,
      y: 1.52,
      w: 2.6,
      h: 0.24,
      fontSize: 10.5,
      bold: true,
      color: COLORS.goldLight,
    });
    addRtlText(s, 'مقارنة قبل وبعد النظام', {
      x: 0.80,
      y: 1.78,
      w: 2.6,
      h: 0.36,
      fontSize: 16,
      bold: true,
      color: COLORS.white,
    });

    const stats = [
      { label: 'وقت تسجيل الطلب', val: 'أقل من 60 ثانية', sub: 'بدلاً من مكالمات متكررة وانتظار' },
      { label: 'متوسط تأكيد الإدارة', val: 'خلال ساعة عمل', sub: 'مع رمز تتبع فريد ورد رسمي موثق' },
      { label: 'قناة استقبال موحدة', val: 'متاحة 24 / 7', sub: 'تمنع فقدان الطلبات وتضارب المواعيد' },
    ];
    stats.forEach((st, idx) => {
      const sy = 2.34 + idx * 0.80;
      if (idx > 0) {
        s.addShape('rect', {
          x: 0.80,
          y: sy - 0.10,
          w: 2.6,
          h: 0.012,
          fill: { color: '335370' },
          line: { color: '335370', width: 0 },
        });
      }
      addRtlText(s, st.label, {
        x: 0.80,
        y: sy,
        w: 2.6,
        h: 0.2,
        fontSize: 9.5,
        color: COLORS.slateLight,
      });
      addRtlText(s, st.val, {
        x: 0.80,
        y: sy + 0.19,
        w: 2.6,
        h: 0.30,
        fontSize: 15,
        bold: true,
        color: COLORS.white,
      });
      addRtlText(s, st.sub, {
        x: 0.80,
        y: sy + 0.48,
        w: 2.6,
        h: 0.2,
        fontSize: 8.8,
        color: COLORS.slateLight,
      });
    });

    s.addNotes(
      'تواجه أغلب مراكز الصيانة المحلية خمس مشكلات يومية رئيسية تتعلق بتشتت القنوات وغياب الشفافية وصعوبة المتابعة والتوثيق وحماية خصوصية العملاء.',
    );
  }

  // =========================================================================
  // SLIDE 4 — PROPOSED SOLUTION & OBJECTIVES
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 4,
      kicker: '03  |  الرؤية والأهداف',
      title: 'الحل المقترح وأهداف المشروع',
    });

    const goals = [
      {
        tag: 'الهدف الأول',
        title: 'توحيد الحجوزات والاستفسارات',
        desc: 'استقبال طلبات الزيارة والاستفسارات في نموذج ذكي واحد يتكيف تلقائيًا مع نوع الطلب، فيخفي حقول العنوان والموعد عند الاستفسار، ويتحقق من صحة البيانات قبل الحفظ.',
        x: 5.12,
        y: 1.32,
      },
      {
        tag: 'الهدف الثاني',
        title: 'شفافية كاملة قبل التنفيذ',
        desc: 'عرض رسوم الكشف المبدئية والمدة التقديرية للزيارة وفترة الضمان بوضوح لكل خدمة، مع إمكانية تحديث هذه الأسعار لحظيًا من لوحة تحكم الإدارة.',
        x: 0.55,
        y: 1.32,
      },
      {
        tag: 'الهدف الثالث',
        title: 'متابعة لحظية وتواصل موثق',
        desc: 'منح كل عميل رمز تتبع خاص (مثل ITQ-4821) وشريط تقدم من 4 مراحل، مع صندوق رد رسمي من الإدارة ومحادثة متابعة مباشرة داخل صفحة الطلب.',
        x: 5.12,
        y: 3.18,
      },
      {
        tag: 'الهدف الرابع',
        title: 'دعم القرار الإداري',
        desc: 'تزويد الإدارة بمؤشرات أداء فورية، وبحث وتصفية متقدمة حسب الحالة والنوع، وتوزيع بياني للطلبات حسب التخصص، وتصدير الجداول بصيغة CSV في ضغطة واحدة.',
        x: 0.55,
        y: 3.18,
      },
    ];

    for (const g of goals) {
      addCard(s, { x: g.x, y: g.y, w: 4.33, h: 1.66 });
      addRtlText(s, g.tag, {
        x: g.x + 0.28,
        y: g.y + 0.22,
        w: 3.77,
        h: 0.24,
        fontSize: 10.5,
        bold: true,
        color: COLORS.gold,
      });
      addRtlText(s, g.title, {
        x: g.x + 0.28,
        y: g.y + 0.48,
        w: 3.77,
        h: 0.34,
        fontSize: 15,
        bold: true,
        color: COLORS.navy,
      });
      addRtlText(s, g.desc, {
        x: g.x + 0.28,
        y: g.y + 0.86,
        w: 3.77,
        h: 0.68,
        fontSize: 11,
        color: COLORS.inkMuted,
        lineSpacingMultiple: 1.32,
      });
    }

    s.addNotes(
      'يعالج النظام كل مشكلة من المشكلات السابقة عبر أربعة أهداف مباشرة وقابلة للقياس، تجمع بين تحسين تجربة العميل وتسهيل عمل الإدارة.',
    );
  }

  // =========================================================================
  // SLIDE 5 — TARGET AUDIENCE & COVERAGE
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 5,
      kicker: '04  |  السوق المحلي',
      title: 'الفئة المستهدفة ونطاق التغطية',
    });

    const segments = [
      {
        title: 'الأسر وسكان الكمبوندات',
        sub: 'الفئة الأساسية  |  25–55 عامًا',
        points: [
          'يبحثون عن فني موثوق وملتزم بالموعد',
          'يفضلون معرفة سعر الكشف قبل الزيارة',
          'يحتاجون ضمانًا مكتوبًا على الصيانة',
          'يهتمون بسهولة الحجز من الهاتف',
        ],
        x: 6.65,
      },
      {
        title: 'المكاتب والشركات الصغيرة',
        sub: 'القطاع التجاري  |  B2B',
        points: [
          'صيانة سريعة للتكييف والكهرباء والسباكة',
          'سجل واضح لكل طلب ورد الإدارة الرسمي',
          'الاستفسار المسبق عن التكلفة التقديرية',
          'عقود صيانة شهرية تقلل توقف العمل',
        ],
        x: 3.60,
      },
      {
        title: 'مراكز الصيانة المحلية',
        sub: 'مقدمو الخدمة',
        points: [
          'بديل منظم لمكالمات الهاتف العشوائية',
          'توزيع مهام عادل على فريق الفنيين',
          'الرد السريع بقوالب جاهزة وموحدة',
          'تقارير جاهزة لمتابعة حجم الطلبات',
        ],
        x: 0.55,
      },
    ];

    for (const seg of segments) {
      addCard(s, { x: seg.x, y: 1.32, w: 2.8, h: 2.75 });
      addRtlText(s, seg.title, {
        x: seg.x + 0.22,
        y: 1.54,
        w: 2.36,
        h: 0.34,
        fontSize: 14,
        bold: true,
        color: COLORS.navy,
      });
      addRtlText(s, seg.sub, {
        x: seg.x + 0.22,
        y: 1.88,
        w: 2.36,
        h: 0.24,
        fontSize: 10,
        bold: true,
        color: COLORS.gold,
      });
      s.addShape('rect', {
        x: seg.x + 0.22,
        y: 2.20,
        w: 2.36,
        h: 0.012,
        fill: { color: COLORS.border },
        line: { color: COLORS.border, width: 0 },
      });
      const bulletText = seg.points.map((p) => `•  ${p}`).join('\n');
      addRtlText(s, bulletText, {
        x: seg.x + 0.22,
        y: 2.34,
        w: 2.36,
        h: 1.56,
        fontSize: 10.8,
        color: COLORS.ink,
        lineSpacingMultiple: 1.48,
      });
    }

    // Coverage banner
    addCard(s, { x: 0.55, y: 4.30, w: 8.9, h: 0.64, fill: COLORS.surface });
    addRtlText(s, 'نطاق التغطية الجغرافية (10 مناطق):', {
      x: 6.45,
      y: 4.46,
      w: 2.78,
      h: 0.32,
      fontSize: 11.5,
      bold: true,
      color: COLORS.navy,
      valign: 'middle',
    });
    addRtlText(
      s,
      'القطامية  ·  التجمع الخامس  ·  التجمع الأول  ·  التجمع الثالث  ·  المعادي ودجلة  ·  مدينة نصر  ·  مصر الجديدة  ·  المقطم  ·  الرحاب  ·  مدينتي',
      {
        x: 0.78,
        y: 4.44,
        w: 5.55,
        h: 0.36,
        fontSize: 10.5,
        color: COLORS.inkMuted,
        valign: 'middle',
        lineSpacingMultiple: 1.2,
      },
    );

    s.addNotes(
      'يستهدف المشروع ثلاث شرائح مترابطة تبدأ من محيط المعهد في القطامية والتجمع الخامس وتمتد إلى 10 مناطق رئيسية في شرق وجنوب القاهرة.',
    );
  }

  // =========================================================================
  // SLIDE 6 — SERVICES & VALUE PROPOSITION
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 6,
      kicker: '05  |  دليل الخدمات',
      title: 'الخدمات المقدمة والقيمة المضافة',
    });

    const services = [
      ['01', 'تكييف وتبريد', 'صيانة وتنظيف التكييفات', '250 ج.م  ·  60 د  ·  ضمان 90 يومًا'],
      ['02', 'سباكة', 'أعمال السباكة وكشف التسريب', '200 ج.م  ·  45 د  ·  ضمان 60 يومًا'],
      ['03', 'كهرباء', 'صيانة الكهرباء ولوحات التوزيع', '200 ج.م  ·  60 د  ·  ضمان 90 يومًا'],
      ['04', 'أجهزة منزلية', 'إصلاح الأجهزة المنزلية', '300 ج.م  ·  75 د  ·  ضمان 90 يومًا'],
      ['05', 'نجارة وأبواب', 'النجارة وضبط الأبواب والأثاث', '220 ج.م  ·  60 د  ·  ضمان 45 يومًا'],
      ['06', 'نقاشة وتشطيب', 'النقاشة والترميمات السريعة', '400 ج.م  ·  180 د  ·  ضمان 60 يومًا'],
    ];

    services.forEach(([code, cat, title, meta], idx) => {
      const col = idx % 2; // 0 right, 1 left
      const row = Math.floor(idx / 2);
      const x = col === 0 ? 6.68 : 3.72;
      const y = 1.32 + row * 1.24;
      addCard(s, { x, y, w: 2.77, h: 1.08 });
      addRtlText(s, `${code}  ·  ${cat}`, {
        x: x + 0.18,
        y: y + 0.14,
        w: 2.41,
        h: 0.22,
        fontSize: 9.5,
        color: COLORS.inkSubtle,
      });
      addRtlText(s, title, {
        x: x + 0.18,
        y: y + 0.38,
        w: 2.41,
        h: 0.30,
        fontSize: 12.5,
        bold: true,
        color: COLORS.ink,
      });
      addRtlText(s, meta, {
        x: x + 0.18,
        y: y + 0.72,
        w: 2.41,
        h: 0.22,
        fontSize: 10,
        bold: true,
        color: COLORS.navy,
      });
    });

    // Left column: Exact 4:3 AC photo (2.88 x 2.16) + Value Proposition dark box
    s.addShape('roundRect', {
      x: 0.55,
      y: 1.32,
      w: 2.88,
      h: 3.56,
      rectRadius: 0.08,
      fill: { color: COLORS.navy },
      line: { color: COLORS.border, width: 0.75 },
    });
    s.addImage({
      path: AC_IMG,
      x: 0.56,
      y: 1.33,
      w: 2.86,
      h: 2.14,
    });
    addRtlText(s, 'القيمة المضافة', {
      x: 0.76,
      y: 3.60,
      w: 2.46,
      h: 0.24,
      fontSize: 10.5,
      bold: true,
      color: COLORS.goldLight,
    });
    addRtlText(
      s,
      'أسعار كشف معلنة، ضمان مكتوب يصل إلى 90 يومًا، رمز تتبع فوري، ودفع بعد إتمام الخدمة والمعاينة دون أي رسوم مسبقة.',
      {
        x: 0.76,
        y: 3.88,
        w: 2.46,
        h: 0.86,
        fontSize: 10.5,
        color: COLORS.white,
        lineSpacingMultiple: 1.32,
      },
    );

    s.addNotes(
      'يغطي الدليل 6 تخصصات صيانة أساسية بأسعار واضحة تبدأ من 200 جنيه، ويمكن للإدارة تعديل أي سعر أو إيقاف أي خدمة مؤقتًا من لوحة التحكم.',
    );
  }

  // =========================================================================
  // SLIDE 7 — USER WORKFLOW & ADMIN CAPABILITIES
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 7,
      kicker: '06  |  آلية التشغيل',
      title: 'رحلة المستخدم ولوحة تحكم الإدارة',
    });

    addRtlText(s, 'أولاً: رحلة العميل (4 خطوات بسيطة)', {
      x: 0.55,
      y: 1.28,
      w: 8.9,
      h: 0.30,
      fontSize: 13,
      bold: true,
      color: COLORS.navy,
    });

    const customerSteps = [
      ['1.', 'اختيار الخدمة', 'تصفية التخصصات ومراجعة السعر المبدئي والضمان قبل الحجز.'],
      ['2.', 'إرسال الطلب', 'حجز موعد زيارة بعنوان وفترة زمنية، أو إرسال استفسار سريع.'],
      ['3.', 'استلام رمز التتبع', 'إصدار رمز فريد (ITQ-XXXX) وحفظ الطلب مباشرة في قاعدة البيانات.'],
      ['4.', 'المتابعة والرد', 'شريط تقدم مرئي، عرض رد الإدارة، وإرسال رسائل متابعة مباشرة.'],
    ];
    customerSteps.forEach(([num, heading, desc], idx) => {
      const x = 7.36 - idx * 2.27; // right to left order
      addCard(s, { x, y: 1.66, w: 2.09, h: 1.34 });
      addRtlText(s, num, {
        x: x + 0.16,
        y: 1.80,
        w: 1.77,
        h: 0.24,
        fontSize: 13,
        bold: true,
        color: COLORS.gold,
      });
      addRtlText(s, heading, {
        x: x + 0.16,
        y: 2.06,
        w: 1.77,
        h: 0.26,
        fontSize: 12,
        bold: true,
        color: COLORS.ink,
      });
      addRtlText(s, desc, {
        x: x + 0.16,
        y: 2.36,
        w: 1.77,
        h: 0.54,
        fontSize: 9.8,
        color: COLORS.inkMuted,
        lineSpacingMultiple: 1.28,
      });
    });

    addRtlText(s, 'ثانيًا: قدرات لوحة تحكم الإدارة', {
      x: 0.55,
      y: 3.24,
      w: 8.9,
      h: 0.30,
      fontSize: 13,
      bold: true,
      color: COLORS.navy,
    });

    const adminCaps = [
      ['مؤشرات أداء فورية', 'عرض لحظي لإجمالي الطلبات، قيد المراجعة، المؤكدة، والمكتملة.'],
      ['تغيير الحالة والرد', 'تحديث منضبط بين 5 حالات مع تخصيص الفني وقوالب ردود جاهزة.'],
      ['إدارة الخدمات والأسعار', 'تعديل رسوم الكشف ومدة الزيارة والضمان وتفعيل أو إيقاف أي خدمة.'],
      ['الإحصائيات وتصدير CSV', 'توزيع بياني حسب التخصص وتصدير جدول الطلبات لبرنامج Excel.'],
    ];
    adminCaps.forEach(([heading, desc], idx) => {
      const x = 7.36 - idx * 2.27;
      addCard(s, { x, y: 3.62, w: 2.09, h: 1.30, dark: true });
      addRtlText(s, heading, {
        x: x + 0.16,
        y: 3.82,
        w: 1.77,
        h: 0.30,
        fontSize: 11.8,
        bold: true,
        color: COLORS.goldLight,
      });
      addRtlText(s, desc, {
        x: x + 0.16,
        y: 4.18,
        w: 1.77,
        h: 0.60,
        fontSize: 9.8,
        color: COLORS.slateSoft,
        lineSpacingMultiple: 1.28,
      });
    });

    s.addNotes(
      'توضح هذه الشريحة التكامل بين الواجهتين: كل خطوة يقوم بها العميل تظهر فورًا في لوحة الإدارة، وكل تحديث أو رد من الإدارة ينعكس لحظيًا في صفحة تتبع العميل.',
    );
  }

  // =========================================================================
  // SLIDE 8 — REVENUE MODEL
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 8,
      kicker: '07  |  النموذج المالي',
      title: 'نموذج الإيرادات (Revenue Model)',
    });

    const revenues = [
      {
        num: '01',
        note: 'المصدر الأساسي المباشر',
        title: 'رسوم الكشف والزيارات الفردية',
        desc: 'تحصيل رسوم الكشف المعلنة (200–400 ج.م) وتكلفة الإصلاح الفعلية بعد إتمام الخدمة والمعاينة لدى العميل.',
        x: 5.12,
        y: 1.32,
      },
      {
        num: '02',
        note: 'إيرادات متكررة للأسر',
        title: 'باقات الصيانة الموسمية',
        desc: 'عروض فحص وتنظيف مجمعة للتكييفات والأجهزة المنزلية قبل موسمي الصيف والشتاء بخصم تشجيعي يرفع ولاء العملاء.',
        x: 0.55,
        y: 1.32,
      },
      {
        num: '03',
        note: 'استقرار مالي شهري',
        title: 'عقود الصيانة الشهرية (B2B)',
        desc: 'اشتراكات شهرية ثابتة للمكاتب والشركات الصغيرة والعيادات تضمن أولوية الاستجابة وزيارات فحص وقائية دورية.',
        x: 5.12,
        y: 3.18,
      },
      {
        num: '04',
        note: 'قيمة مضافة وهامش ربح',
        title: 'توريد قطع الغيار الأصلية',
        desc: 'توفير قطع غيار أصلية ومضمونة بهامش ربح عادل ومعلن ضمن فاتورة العميل المفصلة عند الحاجة للاستبدال.',
        x: 0.55,
        y: 3.18,
      },
    ];

    for (const r of revenues) {
      addCard(s, { x: r.x, y: r.y, w: 4.33, h: 1.66 });
      s.addText(r.num, {
        x: r.x + 0.26,
        y: r.y + 0.20,
        w: 0.5,
        h: 0.26,
        fontFace: FONT,
        fontSize: 12,
        bold: true,
        color: COLORS.inkSubtle,
        align: 'left',
        margin: 0,
      });
      addRtlText(s, r.note, {
        x: r.x + 0.85,
        y: r.y + 0.22,
        w: 3.20,
        h: 0.24,
        fontSize: 10.5,
        bold: true,
        color: COLORS.gold,
      });
      addRtlText(s, r.title, {
        x: r.x + 0.26,
        y: r.y + 0.50,
        w: 3.79,
        h: 0.34,
        fontSize: 15,
        bold: true,
        color: COLORS.navy,
      });
      addRtlText(s, r.desc, {
        x: r.x + 0.26,
        y: r.y + 0.88,
        w: 3.79,
        h: 0.64,
        fontSize: 11,
        color: COLORS.inkMuted,
        lineSpacingMultiple: 1.32,
      });
    }

    s.addNotes(
      'يعتمد نموذج الإيرادات على أربعة مصادر متنوعة توازن بين الدخل الفوري من الزيارات الفردية والاستقرار الشهري من عقود الشركات والباقات الموسمية.',
    );
  }

  // =========================================================================
  // SLIDE 9 — ARCHITECTURE & SECURITY
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 9,
      kicker: '08  |  التنفيذ التقني',
      title: 'البنية التقنية وأمان البيانات',
    });

    // Right panel: Tech Stack
    addCard(s, { x: 5.12, y: 1.32, w: 4.33, h: 3.56 });
    addRtlText(s, 'التقنيات المستخدمة فعليًا', {
      x: 5.38,
      y: 1.56,
      w: 3.81,
      h: 0.34,
      fontSize: 15,
      bold: true,
      color: COLORS.navy,
    });

    const stack = [
      ['React 19 + TypeScript', 'واجهة تفاعلية سريعة بهيكل مكونات منظم وخالٍ من أخطاء الأنواع.'],
      ['Tailwind CSS (RTL)', 'تصميم عربي متجاوب بالكامل مع شاشات الحاسوب والهاتف المحمول.'],
      ['Firebase Firestore & Auth', 'قاعدة بيانات سحابية لحظية مع تسجيل دخول آمن بحساب Google.'],
      ['هيكلة قاعدة البيانات', '4 مجموعات رئيسية (users, admins, services, requests) + رسائل المتابعة.'],
    ];
    stack.forEach(([h, d], i) => {
      const y = 2.02 + i * 0.68;
      if (i > 0) {
        s.addShape('rect', {
          x: 5.38,
          y: y - 0.08,
          w: 3.81,
          h: 0.012,
          fill: { color: COLORS.border },
          line: { color: COLORS.border, width: 0 },
        });
      }
      addRtlText(s, h, {
        x: 5.38,
        y,
        w: 3.81,
        h: 0.24,
        fontSize: 12,
        bold: true,
        color: COLORS.ink,
      });
      addRtlText(s, d, {
        x: 5.38,
        y: y + 0.24,
        w: 3.81,
        h: 0.32,
        fontSize: 10.2,
        color: COLORS.inkMuted,
      });
    });

    // Left panel: Security
    addCard(s, { x: 0.55, y: 1.32, w: 4.33, h: 3.56, dark: true });
    addRtlText(s, 'ضوابط الأمان وحماية الخصوصية', {
      x: 0.81,
      y: 1.56,
      w: 3.81,
      h: 0.34,
      fontSize: 15,
      bold: true,
      color: COLORS.goldLight,
    });

    const sec = [
      ['عزل بيانات العملاء (PII Isolation)', 'لا يرى أي عميل إلا طلباته الخاصة؛ تبقى الهواتف والعناوين سرية.'],
      ['صلاحيات الإدارة (RBAC)', 'تقتصر لوحة التحكم وتغيير الحالات وتعديل الأسعار على الحسابات المعتمدة.'],
      ['التحقق الصارم من المدخلات', 'قواعد أمان تمنع الحقول الوهمية أو تزوير ردود الإدارة أو الطوابع الزمنية.'],
      ['قفل الحالات النهائية', 'لا يمكن للعميل تعديل أو إعادة فتح أي طلب بعد اكتماله أو إلغائه.'],
    ];
    sec.forEach(([h, d], i) => {
      const y = 2.02 + i * 0.68;
      if (i > 0) {
        s.addShape('rect', {
          x: 0.81,
          y: y - 0.08,
          w: 3.81,
          h: 0.012,
          fill: { color: '335370' },
          line: { color: '335370', width: 0 },
        });
      }
      addRtlText(s, h, {
        x: 0.81,
        y,
        w: 3.81,
        h: 0.24,
        fontSize: 12,
        bold: true,
        color: COLORS.white,
      });
      addRtlText(s, d, {
        x: 0.81,
        y: y + 0.24,
        w: 3.81,
        h: 0.32,
        fontSize: 10.2,
        color: COLORS.slateLight,
      });
    });

    s.addNotes(
      'تم تنفيذ التطبيق فعليًا باستخدام React وTypeScript وFirebase Firestore مع تطبيق قواعد أمان صارمة لحماية بيانات العملاء وفصل صلاحيات الإدارة.',
    );
  }

  // =========================================================================
  // SLIDE 10 — ROADMAP & CLOSING (DARK NAVY)
  // =========================================================================
  {
    const s = pres.addSlide();
    s.background = { color: COLORS.navy };

    s.addShape('rect', {
      x: 0,
      y: 0,
      w: 10,
      h: 0.06,
      fill: { color: COLORS.gold },
      line: { color: COLORS.gold, width: 0 },
    });

    addRtlText(s, '09  |  النظرة المستقبلية والخاتمة', {
      x: 0.55,
      y: 0.52,
      w: 8.9,
      h: 0.26,
      fontSize: 11,
      bold: true,
      color: COLORS.goldLight,
    });

    addRtlText(s, 'خطة التطوير المستقبلية', {
      x: 0.55,
      y: 0.80,
      w: 8.9,
      h: 0.52,
      fontSize: 28,
      bold: true,
      color: COLORS.white,
    });

    const stages = [
      {
        stage: 'المرحلة الأولى  |  المدى القصير',
        title: 'الإشعارات التلقائية',
        desc: 'ربط إشعارات واتساب والبريد الإلكتروني والرسائل النصية تلقائيًا عند تأكيد الموعد أو تغيير حالة الطلب أو وصول رد جديد.',
        x: 6.65,
      },
      {
        stage: 'المرحلة الثانية  |  المدى المتوسط',
        title: 'التقييم والدفع الإلكتروني',
        desc: 'إضافة نظام تقييم الفنيين بعد إتمام الخدمة لرفع الجودة، وإتاحة الدفع الإلكتروني عبر البطاقات البنكية والمحافظ الذكية.',
        x: 3.60,
      },
      {
        stage: 'المرحلة الثالثة  |  المدى الطويل',
        title: 'تطبيق الفنيين والتوسع',
        desc: 'إطلاق تطبيق مخصص للفنيين لتحديث حالة الزيارة من موقع العميل مباشرة، والتوسع الجغرافي ليشمل محافظات أخرى.',
        x: 0.55,
      },
    ];

    for (const st of stages) {
      addCard(s, {
        x: st.x,
        y: 1.56,
        w: 2.8,
        h: 1.95,
        fill: COLORS.navyMid,
        border: '335370',
      });
      addRtlText(s, st.stage, {
        x: st.x + 0.22,
        y: 1.78,
        w: 2.36,
        h: 0.24,
        fontSize: 9.8,
        bold: true,
        color: COLORS.goldLight,
      });
      addRtlText(s, st.title, {
        x: st.x + 0.22,
        y: 2.08,
        w: 2.36,
        h: 0.32,
        fontSize: 14,
        bold: true,
        color: COLORS.white,
      });
      addRtlText(s, st.desc, {
        x: st.x + 0.22,
        y: 2.46,
        w: 2.36,
        h: 0.88,
        fontSize: 10.6,
        color: COLORS.slateSoft,
        lineSpacingMultiple: 1.32,
      });
    }

    s.addShape('rect', {
      x: 0.55,
      y: 3.92,
      w: 8.9,
      h: 0.018,
      fill: { color: COLORS.gold },
      line: { color: COLORS.gold, width: 0 },
    });

    addRtlText(s, 'شكرًا لحسن استماعكم', {
      x: 4.5,
      y: 4.18,
      w: 4.95,
      h: 0.48,
      fontSize: 26,
      bold: true,
      color: COLORS.white,
    });
    addRtlText(s, 'يسعدنا الإجابة عن أسئلة وملاحظات لجنة المناقشة الموقرة.', {
      x: 4.5,
      y: 4.70,
      w: 4.95,
      h: 0.30,
      fontSize: 12,
      color: COLORS.slateLight,
    });

    addRtlText(s, '[اكتب اسمك هنا]\nالكود الجامعي: [0000000]\n' + INSTITUTE, {
      x: 0.55,
      y: 4.24,
      w: 3.7,
      h: 0.80,
      fontSize: 10.5,
      color: COLORS.slateSoft,
      align: 'left',
      lineSpacingMultiple: 1.38,
    });

    s.addNotes(
      'في الختام، يثبت مشروع إتقان أن التحول الرقمي للمشروعات الخدمية المحلية يبدأ بتنظيم رحلة العميل وتزويد الإدارة بأداة بسيطة وموثوقة. شكرًا لحسن استماعكم.',
    );
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  await pres.writeFile({ fileName: OUTPUT_PATH });
  const stat = fs.statSync(OUTPUT_PATH);
  console.log(`Generated ${OUTPUT_PATH} (${Math.round(stat.size / 1024)} KB)`);
}

buildPresentation().catch((err) => {
  console.error(err);
  process.exit(1);
});
