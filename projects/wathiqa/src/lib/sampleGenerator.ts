import type {
  ArchiveDocument,
  DocCategory,
  DocStatus,
  VisibilityMode,
  WorkspaceUser,
} from '../types';
import { createDocumentWithBlob } from './archiveDb';

interface SampleSpec {
  id: string;
  refCode: string;
  title: string;
  category: DocCategory;
  department: string;
  clientName: string;
  documentDate: string;
  status: DocStatus;
  visibility: VisibilityMode;
  permissions: Record<string, 'view' | 'edit' | 'none'>;
  fileKind: 'pdf' | 'png';
  fileName: string;
  tags: string[];
  notes: string;
  lines: [string, string][];
  totalLabel?: string;
}

const SAMPLE_SPECS: SampleSpec[] = [
  {
    id: 'sample_doc_1',
    refCode: 'DOC-2026-0101',
    title: 'فاتورة توريد أجهزة حاسب وطابعات',
    category: 'invoice',
    department: 'الإدارة المالية والحسابات',
    clientName: 'شركة النيل للتقنية والتوريدات',
    documentDate: '2026-12-10',
    status: 'active',
    visibility: 'team_view',
    permissions: { usr_editor_1: 'edit', usr_viewer_1: 'view' },
    fileKind: 'pdf',
    fileName: 'invoice_nile_tech_101.pdf',
    tags: ['فاتورة ضريبية', 'توريدات', 'ديسمبر'],
    notes: 'تمت مراجعة الفاتورة ومطابقتها مع إذن الاستلام المخزني.',
    lines: [
      ['4 أجهزة لابتوب أعمال (i7)', '148,000 ج.م'],
      ['طابعة ليزر متعددة الوظائف', '18,500 ج.م'],
      ['كابلات وملحقات تشغيل', '3,500 ج.م'],
    ],
    totalLabel: 'الإجمالي شامل الضريبة: 170,000 ج.م',
  },
  {
    id: 'sample_doc_2',
    refCode: 'DOC-2026-0102',
    title: 'عقد صيانة سنوي للمقر الإداري',
    category: 'contract',
    department: 'الشؤون القانونية',
    clientName: 'مجموعة المشرق للخدمات الهندسية',
    documentDate: '2026-11-22',
    status: 'active',
    visibility: 'restricted',
    permissions: { usr_editor_2: 'edit', usr_editor_1: 'view' },
    fileKind: 'pdf',
    fileName: 'contract_mashreq_2026.pdf',
    tags: ['عقد سنوي', 'صيانة', 'سري'],
    notes: 'عقد مقيد الوصول — يتجدد تلقائيًا بعد موافقة الشؤون القانونية قبل شهر من الانتهاء.',
    lines: [
      ['مدة التعاقد', '12 شهرًا ميلاديًا'],
      ['زيارات الصيانة الوقائية', 'زيارتان شهريًا'],
      ['القيمة السنوية المتفق عليها', '96,000 ج.م'],
    ],
    totalLabel: 'الحالة: موقّع ومعتمد من الطرفين',
  },
  {
    id: 'sample_doc_3',
    refCode: 'DOC-2026-0103',
    title: 'إيصال سداد إيجار المكتب — الربع الرابع',
    category: 'invoice',
    department: 'الإدارة المالية والحسابات',
    clientName: 'شركة الرواد للاستثمار العقاري',
    documentDate: '2026-12-01',
    status: 'archived',
    visibility: 'team_view',
    permissions: { usr_editor_1: 'edit' },
    fileKind: 'png',
    fileName: 'receipt_rent_q4_2026.png',
    tags: ['إيجار', 'إيصال', 'الربع الرابع'],
    notes: 'صورة ضوئية عالية الدقة من إيصال التحويل البنكي المختوم.',
    lines: [
      ['الفترة المغطاة', 'أكتوبر – ديسمبر 2026'],
      ['طريقة السداد', 'تحويل بنكي مباشر'],
      ['المقر', 'القطامية — المبنى الإداري (ب)'],
    ],
    totalLabel: 'المبلغ المسدد: 105,000 ج.م',
  },
  {
    id: 'sample_doc_4',
    refCode: 'DOC-2026-0104',
    title: 'التقرير المالي الشهري — نوفمبر 2026',
    category: 'financial',
    department: 'الإدارة المالية والحسابات',
    clientName: 'الإدارة العليا (تقرير داخلي)',
    documentDate: '2026-12-04',
    status: 'review',
    visibility: 'private',
    permissions: {},
    fileKind: 'pdf',
    fileName: 'financial_report_nov_2026.pdf',
    tags: ['ميزانية', 'تقرير شهري', 'مراجعة'],
    notes: 'ملف خاص بمدير النظام والمالك لحين اعتماد الأرقام الختامية.',
    lines: [
      ['إجمالي الإيرادات المسجلة', '640,000 ج.م'],
      ['إجمالي المصروفات التشغيلية', '412,000 ج.م'],
      ['صافي الفائض التقديري', '228,000 ج.م'],
    ],
    totalLabel: 'بانتظار التوقيع النهائي للإدارة',
  },
  {
    id: 'sample_doc_5',
    refCode: 'DOC-2026-0105',
    title: 'خطاب ترسية أعمال توريد مستلزمات مكتبية',
    category: 'correspondence',
    department: 'المشتريات والتوريدات',
    clientName: 'مؤسسة الفجر للأدوات المكتبية',
    documentDate: '2026-12-12',
    status: 'active',
    visibility: 'team_view',
    permissions: { usr_viewer_1: 'view', usr_editor_1: 'edit' },
    fileKind: 'png',
    fileName: 'award_letter_fajr_105.png',
    tags: ['خطاب رسمي', 'مشتريات'],
    notes: 'خطاب معتمد لتوريد دفعة الربع الأول من العام القادم.',
    lines: [
      ['رقم المناقصة الداخلية', 'RFQ-2026-44'],
      ['موعد التسليم المتفق عليه', 'خلال 10 أيام عمل'],
      ['الضمان والالتزام', 'مطابقة المواصفات القياسية'],
    ],
    totalLabel: 'صادر من قسم المشتريات والتوريدات',
  },
  {
    id: 'sample_doc_6',
    refCode: 'DOC-2026-0106',
    title: 'نموذج تقييم الأداء السنوي — قسم المبيعات',
    category: 'hr',
    department: 'الموارد البشرية',
    clientName: 'إدارة الموارد البشرية (داخلي)',
    documentDate: '2025-12-28',
    status: 'expired',
    visibility: 'restricted',
    permissions: { usr_viewer_1: 'view' },
    fileKind: 'png',
    fileName: 'hr_evaluation_sales_2025.png',
    tags: ['تقييم', 'موارد بشرية', '2025'],
    notes: 'نسخة مرجعية للعام السابق — تم حفظها للأرشفة والمقارنة.',
    lines: [
      ['عدد الموظفين المشمولين', '8 موظفين'],
      ['متوسط تحقيق المستهدف', '94%'],
      ['التوصية', 'اعتماد خطة التدريب للعام الجديد'],
    ],
    totalLabel: 'مرجع أرشيفي للعام المالي 2025',
  },
];

function renderDocumentCanvas(spec: SampleSpec): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 794;
  canvas.height = 1040;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Clean paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle outer frame
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

  // Pine header bar
  ctx.fillStyle = '#0d4a3e';
  ctx.fillRect(28, 28, canvas.width - 56, 128);

  // Gold accent strip
  ctx.fillStyle = '#b78628';
  ctx.fillRect(28, 156, canvas.width - 56, 6);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Tajawal", Arial, sans-serif';
  ctx.fillText('وثيقة — مستند مؤرشف', 724, 90);

  ctx.fillStyle = '#d1fae5';
  ctx.font = '18px "IBM Plex Sans Arabic", Arial, sans-serif';
  ctx.fillText(spec.department, 724, 126);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.fillText(spec.refCode, 70, 96);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '15px "IBM Plex Mono", monospace';
  ctx.fillText(spec.documentDate, 70, 124);

  // Title
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px "Tajawal", Arial, sans-serif';
  ctx.fillText(spec.title, 724, 232);

  // Client metadata box
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(64, 270, 666, 118);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 270, 666, 118);

  ctx.fillStyle = '#64748b';
  ctx.font = '15px "IBM Plex Sans Arabic", Arial, sans-serif';
  ctx.fillText('العميل / الجهة:', 700, 310);
  ctx.fillText('اسم الملف الرقمي:', 700, 355);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px "IBM Plex Sans Arabic", Arial, sans-serif';
  ctx.fillText(spec.clientName, 540, 310);
  ctx.font = '16px "IBM Plex Mono", monospace';
  ctx.fillText(spec.fileName, 540, 355);

  // Table header
  ctx.fillStyle = '#0d4a3e';
  ctx.fillRect(64, 430, 666, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "IBM Plex Sans Arabic", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('البند / البيان', 704, 460);
  ctx.textAlign = 'left';
  ctx.fillText('القيمة / التفاصيل', 90, 460);

  // Rows
  spec.lines.forEach(([label, value], idx) => {
    const y = 478 + idx * 66;
    ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(64, y, 666, 66);
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(64, y + 66);
    ctx.lineTo(730, y + 66);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = '18px "IBM Plex Sans Arabic", Arial, sans-serif';
    ctx.fillText(label, 704, y + 40);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0d4a3e';
    ctx.font = 'bold 17px "IBM Plex Sans Arabic", Arial, sans-serif';
    ctx.fillText(value, 90, y + 40);
  });

  // Summary box
  const sumY = 478 + spec.lines.length * 66 + 34;
  if (spec.totalLabel) {
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(64, sumY, 666, 62);
    ctx.strokeStyle = '#0d4a3e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(64, sumY, 666, 62);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0d4a3e';
    ctx.font = 'bold 20px "Tajawal", Arial, sans-serif';
    ctx.fillText(spec.totalLabel, 700, sumY + 38);
  }

  // Notes
  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = '16px "IBM Plex Sans Arabic", Arial, sans-serif';
  ctx.fillText(`ملاحظات: ${spec.notes}`, 724, sumY + 112);

  // Subtle archival stamp on bottom left
  ctx.strokeStyle = '#0d4a3e';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 875, 220, 74);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0d4a3e';
  ctx.font = 'bold 18px "Tajawal", Arial, sans-serif';
  ctx.fillText('نسخة إلكترونية موثقة', 182, 908);
  ctx.font = '13px "IBM Plex Mono", monospace';
  ctx.fillText(spec.refCode, 182, 932);

  // Footer
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px "IBM Plex Sans Arabic", Arial, sans-serif';
  ctx.fillText('نظام وثيقة للأرشفة الإلكترونية وتتبع المستندات', 724, 988);

  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('تعذر توليد ملف العينة.'))),
      type,
      quality,
    );
  });
}

/**
 * Wraps a JPEG byte array into a valid single-page A4 PDF 1.4 document with exact xref offsets.
 */
async function canvasToPdfBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.88);
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const enc = new TextEncoder();

  const pageW = 595;
  const pageH = Math.round((pageW * canvas.height) / canvas.width);
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;

  const chunks: BlobPart[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushStr = (str: string) => {
    const bytes = enc.encode(str);
    chunks.push(bytes.slice());
    cursor += bytes.length;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes.slice());
    cursor += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  offsets.push(cursor);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets.push(cursor);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  offsets.push(cursor);
  pushStr(
    `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`,
  );

  const xrefOffset = cursor;
  pushStr(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return new Blob(chunks, { type: 'application/pdf' });
}

export async function seedSampleArchive(actor: WorkspaceUser): Promise<number> {
  const now = Date.now();
  let count = 0;

  for (let i = 0; i < SAMPLE_SPECS.length; i++) {
    const spec = SAMPLE_SPECS[i];
    const canvas = renderDocumentCanvas(spec);
    const blob =
      spec.fileKind === 'pdf'
        ? await canvasToPdfBlob(canvas)
        : await canvasToBlob(canvas, 'image/png');
    const mime = spec.fileKind === 'pdf' ? 'application/pdf' : 'image/png';
    const stamp = now - (SAMPLE_SPECS.length - i) * 3600 * 1000 * 18;

    const record: ArchiveDocument = {
      id: spec.id,
      refCode: spec.refCode,
      title: spec.title,
      category: spec.category,
      department: spec.department,
      clientName: spec.clientName,
      documentDate: spec.documentDate,
      status: spec.status,
      visibility: spec.visibility,
      permissions: spec.permissions,
      ownerId: actor.id,
      ownerName: actor.name,
      currentVersion: 1,
      fileName: spec.fileName,
      fileType: mime,
      fileSize: blob.size,
      versions: [
        {
          version: 1,
          fileName: spec.fileName,
          fileType: mime,
          fileSize: blob.size,
          uploadedBy: actor.name,
          uploadedAt: stamp,
          note: 'النسخة الأولى المرفوعة في الأرشيف',
        },
      ],
      tags: spec.tags,
      notes: spec.notes,
      createdAt: stamp,
      updatedAt: stamp,
    };

    await createDocumentWithBlob(
      record,
      blob,
      actor,
      `تم رفع ${spec.fileName} (الإصدار v1) ضمن تصنيف المستندات.`,
    );
    count++;
  }

  return count;
}
