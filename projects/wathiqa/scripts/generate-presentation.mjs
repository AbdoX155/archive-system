import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PptxGenJS from 'pptxgenjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

const HERO_IMG = path.join(PROJECT_ROOT, 'public/images/01-main-banner.jpg');
const SCAN_IMG = path.join(PROJECT_ROOT, 'public/images/02-upload-side.jpg');
const OUTPUT_PATH = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.join(PROJECT_ROOT, 'public/Wathiqa_Presentation.pptx');

const COLORS = {
  pine: '0D4A3E',
  pineDark: '08332B',
  pineMid: '115E4F',
  pineBorder: '2B6E60',
  gold: 'B78628',
  goldLight: 'F2D28B',
  white: 'FFFFFF',
  canvas: 'F8FAFB',
  surface: 'F1F5F9',
  border: 'CBD5E1',
  ink: '0F172A',
  inkMuted: '475569',
  inkSubtle: '64748B',
  slateLight: 'CBD5E1',
  slateSoft: 'E2E8F0',
  mintSoft: 'D1FAE5',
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

  // Emerald-pine top header band
  slide.addShape('rect', {
    x: 0,
    y: 0,
    w: 10,
    h: 1.0,
    fill: { color: COLORS.pine },
    line: { color: COLORS.pine, width: 0 },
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
    color: COLORS.mintSoft,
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

  addRtlText(slide, `وثيقة — مشروع التخرج  |  ${INSTITUTE}`, {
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
    fill: { color: fill || (dark ? COLORS.pine : COLORS.canvas) },
    line: { color: border || (dark ? COLORS.pine : COLORS.border), width: 0.75 },
  });
}

async function buildPresentation() {
  for (const img of [HERO_IMG, SCAN_IMG]) {
    if (!fs.existsSync(img)) {
      throw new Error(`Missing required image asset: ${img}`);
    }
  }

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';
  pres.rtlMode = true;
  pres.author = 'مشروع تخرج — المعهد العالي للعلوم الإدارية بالقطامية';
  pres.company = INSTITUTE;
  pres.subject = 'نظام أرشفة إلكترونية وتتبع المستندات (Digital Document & Archive System)';
  pres.title = 'وثيقة — نظام الأرشفة الإلكترونية وتتبع المستندات';

  // =========================================================================
  // SLIDE 1 — COVER (DEEP EMERALD-PINE)
  // =========================================================================
  {
    const s = pres.addSlide();
    s.background = { color: COLORS.pine };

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
      fill: { color: COLORS.pineMid },
      line: { color: COLORS.pineBorder, width: 1 },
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
      { val: '6 تصنيفات', lbl: 'فهرسة منظمة', x: 3.22 },
      { val: 'PDF وصور', lbl: 'حتى 20 MB', x: 1.90 },
      { val: '3 أدوار', lbl: 'ضبط الصلاحيات', x: 0.58 },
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
        color: COLORS.mintSoft,
        align: 'center',
      });
    }
    addRtlText(s, 'أرشفة  ·  بحث فوري  ·  صلاحيات  ·  سجل تتبع', {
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
      color: COLORS.mintSoft,
    });

    addRtlText(s, 'وثيقة', {
      x: 4.95,
      y: 1.50,
      w: 4.5,
      h: 0.85,
      fontSize: 44,
      bold: true,
      color: COLORS.white,
    });

    addRtlText(s, 'نظام أرشفة إلكترونية\nوتتبع المستندات والملفات', {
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
      'حفظ وتصنيف الفواتير والعقود والملفات بصيغة PDF والصور، مع بحث سريع وصلاحيات مشاهدة وتعديل وتتبع كامل للإصدارات.',
      {
        x: 4.95,
        y: 3.40,
        w: 4.5,
        h: 0.62,
        fontSize: 11.8,
        color: COLORS.mintSoft,
        lineSpacingMultiple: 1.35,
      },
    );

    s.addText('Digital Document & Archive System', {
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

    // Bottom editable student credit bar
    s.addShape('rect', {
      x: 0.55,
      y: 4.78,
      w: 8.9,
      h: 0.015,
      fill: { color: COLORS.pineBorder },
      line: { color: COLORS.pineBorder, width: 0 },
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
        color: COLORS.mintSoft,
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
      'مرحبًا بأعضاء لجنة المناقشة. أقدم لكم مشروع تخرجي بعنوان "وثيقة"، وهو نظام أرشفة إلكترونية وتتبع للمستندات موجّه للشركات والمكاتب الإدارية. (تذكر تعديل الاسم والكود الجامعي واسم الدكتور المشرف في أسفل الشريحة قبل التصدير إلى PDF).',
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
      '«وثيقة» نظام عملي للأرشفة الإلكترونية يعالج مشكلة تكدس وضياع الفواتير والعقود الورقية في الشركات والمكاتب، عبر تحويلها إلى أرشيف رقمي منظم يسهل الوصول إليه في ثوانٍ مع ضبط دقيق لصلاحيات كل موظف.',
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
        heading: 'رفع وتصنيف فوري',
        body: 'يدعم النظام رفع ملفات PDF والصور الضوئية بالسحب والإفلات، مع فهرسة واضحة تشمل التصنيف والقسم واسم العميل والتاريخ والحالة والكلمات المفتاحية ورمز مرجعي تلقائي.',
        x: 6.65,
      },
      {
        num: '02',
        heading: 'بحث سريع ومعاينة مباشرة',
        body: 'محرك بحث لحظي وتصفية متقدمة حسب النوع والقسم ونطاق التاريخ والحالة، مع معاينة الملفات مباشرة داخل الشاشة وتكبيرها وتنزيلها أو تصدير الفهرس إلى Excel (CSV).',
        x: 3.60,
      },
      {
        num: '03',
        heading: 'صلاحيات وتتبع كامل',
        body: 'تحديد مستوى ظهور كل مستند (للجميع، مقيد، خاص) وصلاحية المشاهدة أو التعديل لكل عضو، مع حفظ الإصدارات السابقة وسجل تدقيق يوثق كل عملية رفع أو معاينة أو تعديل.',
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
        color: COLORS.pine,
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

    addCard(s, { x: 0.55, y: 4.52, w: 8.9, h: 0.46, dark: true });
    addRtlText(
      s,
      'نموذج النظام: Digital Document & Archive System   |   الصيغ: PDF وPNG وJPG وWEBP   |   حفظ فعلي عبر IndexedDB   |   واجهة عربية RTL',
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
      'يقوم مشروع وثيقة على ثلاث ركائز أساسية: سهولة الرفع والتصنيف، سرعة البحث والاسترجاع، وضبط الصلاحيات مع تتبع كامل للإصدارات والعمليات.',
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
      title: 'المشكلة المحددة في الأرشفة الورقية',
    });

    const problems = [
      ['ضياع وتلف الفواتير والعقود', 'الاعتماد على الملفات الورقية يعرّض المستندات المهمة للفقدان أو التلف أو النقل الخاطئ بين المكاتب.'],
      ['بطء البحث واسترجاع الملفات', 'يستغرق الموظف وقتًا طويلاً في تفتيش الدواليب أو رسائل البريد والواتساب للعثور على فاتورة أو عقد قديم.'],
      ['ارتفاع تكلفة التخزين والطباعة', 'حاجة المكاتب لمساحات حفظ مادية وخزائن ومستلزمات تصوير وطباعة متكررة لنفس المستند.'],
      ['غياب صلاحيات المشاهدة والتعديل', 'صعوبة فصل المستندات السرية والمالية عن الملفات العامة، مما يهدد خصوصية العقود والرواتب.'],
      ['انعدام سجل التتبع والإصدارات', 'عدم معرفة من اطّلع على الملف أو عدّله أو أي نسخة هي الأحدث والموقّعة فعليًا.'],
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

    addCard(s, { x: 0.55, y: 1.28, w: 3.1, h: 3.60, dark: true });
    addRtlText(s, 'أثر التحول إلى «وثيقة»', {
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
      { label: 'زمن البحث عن مستند', val: 'أقل من 5 ثوانٍ', sub: 'بدلاً من البحث اليدوي في الملفات الورقية' },
      { label: 'تتبع النسخ والإصدارات', val: 'تلقائي (v1, v2..)', sub: 'مع حفظ كامل للنسخ السابقة وملاحظاتها' },
      { label: 'سجل الرقابة والتدقيق', val: '100% موثق', sub: 'تسجيل كل معاينة وتنزيل وتعديل وحذف' },
    ];
    stats.forEach((st, idx) => {
      const sy = 2.34 + idx * 0.80;
      if (idx > 0) {
        s.addShape('rect', {
          x: 0.80,
          y: sy - 0.10,
          w: 2.6,
          h: 0.012,
          fill: { color: COLORS.pineBorder },
          line: { color: COLORS.pineBorder, width: 0 },
        });
      }
      addRtlText(s, st.label, {
        x: 0.80,
        y: sy,
        w: 2.6,
        h: 0.2,
        fontSize: 9.5,
        color: COLORS.mintSoft,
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
        color: COLORS.mintSoft,
      });
    });

    s.addNotes(
      'أي شركة أو مكتب يعاني من هذه المشكلات الخمس بشكل يومي: ضياع الأوراق، إهدار الوقت في البحث، تكاليف التخزين، ضعف السرية، وغياب سجل يوضح من عدّل المستند.',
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
        title: 'أرشفة رقمية موحدة وآمنة',
        desc: 'تجميع كافة الفواتير والعقود والإيصالات والمراسلات بصيغة PDF وصور عالية الوضوح في مستودع مركزي واحد يمنع التشتت والتكرار، مع إصدار رمز مرجعي فريد لكل مستند.',
        x: 5.12,
        y: 1.32,
      },
      {
        tag: 'الهدف الثاني',
        title: 'فهرسة ذكية وبحث لحظي',
        desc: 'تصنيف المستندات بالتاريخ واسم العميل والقسم والحالة والكلمات المفتاحية، مع بحث فوري وتصفية متعددة الشروط وعرض جدولي أو بطاقات حسب تفضيل المستخدم.',
        x: 0.55,
        y: 1.32,
      },
      {
        tag: 'الهدف الثالث',
        title: 'ضبط الصلاحيات والسرية',
        desc: 'فصل صلاحيات المشاهدة عن التعديل عبر 3 أدوار وظيفية و3 مستويات ظهور (مشاهدة للجميع، مقيد بأعضاء محددين، خاص وسري) لضمان عدم وصول غير المصرح لهم للملفات الحساسة.',
        x: 5.12,
        y: 3.18,
      },
      {
        tag: 'الهدف الرابع',
        title: 'إدارة الإصدارات ودعم القرار',
        desc: 'رفع إصدارات محدثة للمستند دون فقدان النسخ الأصلية، وتوثيق كل حركة في سجل تدقيق قابل للتصدير، مع تقارير إحصائية لحجم التخزين وتوزيع الملفات على الأقسام.',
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
        color: COLORS.pine,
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
      'تحقق منصة وثيقة أربعة أهداف مباشرة تعالج جذور المشكلة: التوحيد الرقمي، سرعة الاسترجاع، أمن الصلاحيات، وتتبع الإصدارات والتقارير.',
    );
  }

  // =========================================================================
  // SLIDE 5 — TARGET AUDIENCE & USE CASES
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 5,
      kicker: '04  |  السوق المستهدف',
      title: 'الفئة المستهدفة وحالات الاستخدام',
    });

    const segments = [
      {
        title: 'الشركات الصغيرة والمتوسطة',
        sub: 'الشريحة الأساسية  |  SMEs',
        points: [
          'أرشفة فواتير المشتريات والمبيعات اليومية',
          'حفظ عقود التوريد والصيانة والإيجار',
          'متابعة تواريخ انتهاء العقود وتجديدها',
          'بديل منظم للمجلدات العشوائية والمراسلات',
        ],
        x: 6.65,
      },
      {
        title: 'مكاتب المحاسبة والمحاماة',
        sub: 'الخدمات المهنية والاستشارية',
        points: [
          'تصنيف الملفات حسب اسم العميل والسنة',
          'حماية المستندات القانونية بصلاحيات مقيدة',
          'الاحتفاظ بنسخ العقود قبل وبعد التعديل',
          'سرعة تجهيز المستندات عند المراجعة الضريبية',
        ],
        x: 3.60,
      },
      {
        title: 'الإدارات الداخلية والأقسام',
        sub: 'المالية  ·  الموارد البشرية  ·  القانونية',
        points: [
          'ملفات الموظفين وتقييمات الأداء السنوية',
          'التقارير المالية الشهرية وإيصالات التحويل',
          'الخطابات الرسمية الصادرة والواردة',
          'مراقبة من اطّلع أو نزّل أي مستند حساس',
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
        fontSize: 13.5,
        bold: true,
        color: COLORS.pine,
      });
      addRtlText(s, seg.sub, {
        x: seg.x + 0.22,
        y: 1.88,
        w: 2.36,
        h: 0.24,
        fontSize: 9.8,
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
        fontSize: 10.6,
        color: COLORS.ink,
        lineSpacingMultiple: 1.48,
      });
    }

    addCard(s, { x: 0.55, y: 4.30, w: 8.9, h: 0.64, fill: COLORS.surface });
    addRtlText(s, 'الأقسام المدعومة افتراضيًا (6 أقسام):', {
      x: 6.35,
      y: 4.46,
      w: 2.88,
      h: 0.32,
      fontSize: 11.2,
      bold: true,
      color: COLORS.pine,
      valign: 'middle',
    });
    addRtlText(
      s,
      'الإدارة المالية والحسابات  ·  الشؤون القانونية  ·  المبيعات وخدمة العملاء  ·  المشتريات والتوريدات  ·  الموارد البشرية  ·  الإدارة العامة',
      {
        x: 0.78,
        y: 4.44,
        w: 5.45,
        h: 0.36,
        fontSize: 10.4,
        color: COLORS.inkMuted,
        valign: 'middle',
        lineSpacingMultiple: 1.2,
      },
    );

    s.addNotes(
      'يمتاز النظام بمرونته العالية، إذ يناسب الشركات الصغيرة والمتوسطة ومكاتب المحاسبة والمحاماة والعيادات وأي إدارة داخلية تتعامل مع مستندات متكررة.',
    );
  }

  // =========================================================================
  // SLIDE 6 — CATEGORIES & VALUE PROPOSITION
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 6,
      kicker: '05  |  التصنيف والمميزات',
      title: 'تصنيفات المستندات والقيمة المضافة',
    });

    const categories = [
      ['01', 'مالي ومحاسبي', 'فواتير وإيصالات', 'فواتير ضريبية · إيصالات سداد · أذون استلام'],
      ['02', 'تعاقدات', 'عقود واتفاقيات', 'عقود صيانة · توريد · إيجار · اتفاقيات عملاء'],
      ['03', 'إداري', 'مراسلات رسمية', 'خطابات ترسية · مذكرات داخلية · صادر ووارد'],
      ['04', 'رقابي', 'تقارير مالية', 'ميزانيات شهرية · تقارير ربع سنوية · تدفقات'],
      ['05', 'أفراد', 'شؤون موظفين', 'تقييمات أداء · عقود عمل · مسوغات تعيين'],
      ['06', 'قانوني', 'مستندات قانونية', 'توكيلات · تراخيص · سجل تجاري وبطاقة ضريبية'],
    ];

    categories.forEach(([code, cat, title, meta], idx) => {
      const col = idx % 2;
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
        fontSize: 9.2,
        bold: true,
        color: COLORS.pine,
      });
    });

    // Left column: exact native 1200x896 photo (2.86 x 2.14) + Value Proposition dark box
    s.addShape('roundRect', {
      x: 0.55,
      y: 1.32,
      w: 2.88,
      h: 3.56,
      rectRadius: 0.08,
      fill: { color: COLORS.pine },
      line: { color: COLORS.border, width: 0.75 },
    });
    s.addImage({
      path: SCAN_IMG,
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
      'معاينة فورية داخل المتصفح مع تكبير للشاشة الكاملة، حفظ ملفات فعلية حتى 20 ميجابايت، تصدير فهرس CSV لبرنامج Excel، وبيانات تجريبية جاهزة بضغطة واحدة.',
      {
        x: 0.76,
        y: 3.88,
        w: 2.46,
        h: 0.86,
        fontSize: 10.2,
        color: COLORS.white,
        lineSpacingMultiple: 1.3,
      },
    );

    s.addNotes(
      'يغطي النظام 6 تصنيفات رئيسية تمثل أكثر أنواع المستندات تداولاً في أي مكتب، مع إمكانية إضافة كلمات مفتاحية مخصصة وحالة لكل ملف (ساري، قيد المراجعة، مؤرشف، منتهي).',
    );
  }

  // =========================================================================
  // SLIDE 7 — WORKFLOW & RBAC PERMISSIONS
  // =========================================================================
  {
    const s = pres.addSlide();
    addContentChrome(s, {
      slideNum: 7,
      kicker: '06  |  آلية التشغيل والصلاحيات',
      title: 'دورة حياة المستند ونظام الصلاحيات (RBAC)',
    });

    addRtlText(s, 'أولاً: دورة حياة المستند (4 خطوات منظمة)', {
      x: 0.55,
      y: 1.26,
      w: 8.9,
      h: 0.28,
      fontSize: 13,
      bold: true,
      color: COLORS.pine,
    });

    const steps = [
      ['1.', 'رفع الملف', 'سحب وإفلات ملف PDF أو صورة (حتى 20 MB) مع فحص تلقائي للصيغة والحجم.'],
      ['2.', 'التصنيف والفهرسة', 'إدخال العنوان، التصنيف، القسم، العميل، التاريخ، الحالة، والوسوم المفتاحية.'],
      ['3.', 'تحديد الصلاحية', 'اختيار نطاق الظهور (للجميع / مقيد / خاص) وتخصيص صلاحية كل عضو.'],
      ['4.', 'المعاينة والتتبع', 'معاينة وتنزيل الملف، رفع إصدارات جديدة (v2+)، وتوثيق كل حركة في السجل.'],
    ];
    steps.forEach(([num, heading, desc], idx) => {
      const x = 7.36 - idx * 2.27;
      addCard(s, { x, y: 1.62, w: 2.09, h: 1.28 });
      addRtlText(s, num, {
        x: x + 0.16,
        y: 1.75,
        w: 1.77,
        h: 0.24,
        fontSize: 13,
        bold: true,
        color: COLORS.gold,
      });
      addRtlText(s, heading, {
        x: x + 0.16,
        y: 2.00,
        w: 1.77,
        h: 0.26,
        fontSize: 12,
        bold: true,
        color: COLORS.ink,
      });
      addRtlText(s, desc, {
        x: x + 0.16,
        y: 2.29,
        w: 1.77,
        h: 0.52,
        fontSize: 9.6,
        color: COLORS.inkMuted,
        lineSpacingMultiple: 1.28,
      });
    });

    addRtlText(s, 'ثانيًا: الأدوار الوظيفية وصلاحيات الوصول', {
      x: 0.55,
      y: 3.10,
      w: 8.9,
      h: 0.28,
      fontSize: 13,
      bold: true,
      color: COLORS.pine,
    });

    const roles = [
      {
        title: 'مدير النظام (Admin)',
        desc: 'صلاحية كاملة على جميع المستندات بما فيها السرية، إدارة أعضاء الفريق وأدوارهم وتفعيلهم، والاطلاع على سجل التدقيق الشامل.',
        x: 6.65,
      },
      {
        title: 'محرر (Editor)',
        desc: 'يرفع مستندات جديدة ويعدّل بياناتها ويرفع إصدارات محدثة للملفات المملوكة له أو التي مُنح صلاحية تعديل عليها، ولا يرى الملفات السرية لغيره.',
        x: 3.60,
      },
      {
        title: 'مشاهد (Viewer)',
        desc: 'مشاهدة وتنزيل المستندات المتاحة له فقط دون إمكانية الرفع أو التعديل أو الحذف، وتُخفى عنه تلقائيًا الملفات المقيدة غير المصرّح له بها.',
        x: 0.55,
      },
    ];
    roles.forEach((r) => {
      addCard(s, { x: r.x, y: 3.46, w: 2.8, h: 1.06, dark: true });
      addRtlText(s, r.title, {
        x: r.x + 0.20,
        y: 3.62,
        w: 2.40,
        h: 0.26,
        fontSize: 12,
        bold: true,
        color: COLORS.goldLight,
      });
      addRtlText(s, r.desc, {
        x: r.x + 0.20,
        y: 3.92,
        w: 2.40,
        h: 0.52,
        fontSize: 9.5,
        color: COLORS.slateSoft,
        lineSpacingMultiple: 1.26,
      });
    });

    addCard(s, { x: 0.55, y: 4.66, w: 8.9, h: 0.36, fill: COLORS.surface });
    addRtlText(
      s,
      'مستويات ظهور المستند:   مشاهدة للجميع (team_view)   ·   مقيد بأعضاء محددين (restricted)   ·   خاص وسري للمالك والإدارة فقط (private)',
      {
        x: 0.75,
        y: 4.74,
        w: 8.5,
        h: 0.22,
        fontSize: 9.8,
        bold: true,
        color: COLORS.pine,
        align: 'center',
        valign: 'middle',
      },
    );

    s.addNotes(
      'يمكن للجنة المناقشة اختبار الصلاحيات مباشرة داخل التطبيق عبر مبدّل الحسابات في أسفل القائمة الجانبية، حيث تتغير قائمة المستندات وأزرار التعديل والرفع فورًا عند التبديل بين المدير والمحرر والمشاهد.',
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
      title: 'نموذج الإيرادات والجدوى (Revenue Model)',
    });

    const revenues = [
      {
        num: '01',
        note: 'المصدر الأساسي المتكرر',
        title: 'اشتراكات شهرية (SaaS)',
        desc: 'باقات مرنة للشركات والمكاتب حسب عدد المستخدمين والأقسام (أساسية، أعمال، مؤسسات) توفر دخلاً شهريًا متوقعًا ومستقرًا.',
        x: 5.12,
        y: 1.32,
      },
      {
        num: '02',
        note: 'توسع حسب الاستخدام',
        title: 'باقات تخزين إضافية',
        desc: 'إتاحة مساحات أرشفة إضافية للمكاتب ذات الحجم الكبير من العقود والفواتير المصوّرة مع نسخ احتياطي سحابي دوري.',
        x: 0.55,
        y: 1.32,
      },
      {
        num: '03',
        note: 'خدمة تشغيلية عالية القيمة',
        title: 'خدمة الرقمنة والمسح الضوئي',
        desc: 'تقديم خدمة تحويل الأرشيف الورقي القديم إلى ملفات رقمية مفهرسة ومصنفة داخل النظام لمرة واحدة عند بدء الاشتراك.',
        x: 5.12,
        y: 3.18,
      },
      {
        num: '04',
        note: 'قطاع الشركات الكبرى (B2B)',
        title: 'التخصيص والدعم للمؤسسات',
        desc: 'تهيئة تصنيفات وأقسام مخصصة، ربط الهوية المؤسسية، وتقديم تدريب للفريق ودعم فني مخصص بعقود سنوية.',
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
        color: COLORS.pine,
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
      'يجمع نموذج الإيرادات بين الاشتراكات الشهرية المتكررة (SaaS) وخدمات ذات هامش ربح مجزٍ مثل مساحات التخزين الإضافية ورقمنة الأرشيف الورقي القديم والتخصيص للمؤسسات.',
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
      color: COLORS.pine,
    });

    const stack = [
      ['React 19 + TypeScript + Vite', 'واجهة تفاعلية سريعة بهيكل مكونات معياري وتدقيق صارم للأنواع.'],
      ['Tailwind CSS (RTL)', 'تصميم عربي متجاوب يعمل بسلاسة على الحاسوب والأجهزة اللوحية والهاتف.'],
      ['IndexedDB (تخزين ثنائي فعلي)', '4 مخازن (documents, blobs, auditLogs, users) لحفظ PDF والصور حتى 20 MB محليًا.'],
      ['جاهزية الترقية السحابية', 'طبقة تخزين معزولة تتيح الربط مستقبلاً مع Cloud Storage أو قاعدة بيانات مركزية بسهولة.'],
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
    addRtlText(s, 'ضوابط الأمان وحوكمة المستندات', {
      x: 0.81,
      y: 1.56,
      w: 3.81,
      h: 0.34,
      fontSize: 15,
      bold: true,
      color: COLORS.goldLight,
    });

    const sec = [
      ['التحقق من الصلاحيات قبل العرض', 'لا تظهر المستندات الخاصة أو المقيدة إلا للمالك والإدارة والأعضاء المصرّح لهم فقط.'],
      ['منع التصعيد وحماية الحسابات', 'لا يمكن للمشاهد رفع أو تعديل الملفات، ولا يمكن للمدير تعطيل حسابه النشط عن طريق الخطأ.'],
      ['فحص الصيغ وحجم الملفات', 'التحقق من نوع الملف (PDF/صور) والحد الأقصى للحجم قبل حفظه، مع تأكيد ثنائي قبل الحذف.'],
      ['سجل تدقيق وإدارة إصدارات', 'تسجيل كل عملية بالمستخدم والدور والوقت، والاحتفاظ بكافة إصدارات الملف السابقة للرجوع إليها.'],
    ];
    sec.forEach(([h, d], i) => {
      const y = 2.02 + i * 0.68;
      if (i > 0) {
        s.addShape('rect', {
          x: 0.81,
          y: y - 0.08,
          w: 3.81,
          h: 0.012,
          fill: { color: COLORS.pineBorder },
          line: { color: COLORS.pineBorder, width: 0 },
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
        color: COLORS.mintSoft,
      });
    });

    s.addNotes(
      'اخترنا IndexedDB لحفظ ملفات PDF والصور الحقيقية داخل المتصفح مباشرة بدون حدود صغيرة على حجم المستندات، مما يجعل النظام يعمل فورًا دون تعقيد، مع فصل طبقة البيانات لتسهيل الترقية السحابية لاحقًا.',
    );
  }

  // =========================================================================
  // SLIDE 10 — ROADMAP & CLOSING (DEEP EMERALD-PINE)
  // =========================================================================
  {
    const s = pres.addSlide();
    s.background = { color: COLORS.pine };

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
        title: 'البحث داخل النص (OCR)',
        desc: 'التعرف الضوئي على النصوص العربية داخل صور الفواتير وملفات PDF الممسوحة ضوئيًا للبحث بكلمات داخل محتوى المستند نفسه.',
        x: 6.65,
      },
      {
        stage: 'المرحلة الثانية  |  المدى المتوسط',
        title: 'المزامنة والتوقيع الإلكتروني',
        desc: 'ربط التخزين السحابي لمزامنة الأرشيف بين فروع الشركة، وإضافة التوقيع الإلكتروني والتنبيه التلقائي قبل انتهاء العقود.',
        x: 3.60,
      },
      {
        stage: 'المرحلة الثالثة  |  المدى الطويل',
        title: 'تطبيق جوال للمسح بالكاميرا',
        desc: 'تطبيق هاتف يتيح تصوير الفواتير والعقود وقص الحواف وتحسين الوضوح ورفعها مباشرة إلى القسم المختص من أي مكان.',
        x: 0.55,
      },
    ];

    for (const st of stages) {
      addCard(s, {
        x: st.x,
        y: 1.56,
        w: 2.8,
        h: 1.95,
        fill: COLORS.pineMid,
        border: COLORS.pineBorder,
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
        fontSize: 13.8,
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
      color: COLORS.mintSoft,
    });

    addRtlText(s, `[اكتب اسمك هنا]\nالكود الجامعي: [0000000]\n${INSTITUTE}`, {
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
      'في الختام، يقدم مشروع وثيقة حلاً عمليًا وبسيطًا للتحول من الأرشفة الورقية إلى أرشفة إلكترونية منظمة وآمنة، مع خارطة طريق واضحة للتوسع المستقبلي. شكرًا لحسن استماعكم.',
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
