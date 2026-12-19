import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public/audio/itqan');
const FULL_MP3_PATH = path.join(ROOT, 'public/Itqan_Presentation_Voice.mp3');

if (!process.env.GEMINI_API_KEY) {
  console.error('Missing GEMINI_API_KEY in environment.');
  process.exit(1);
}

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const SLIDES = [
  {
    num: 1,
    style:
      'Calm, warm, confident Egyptian male university student opening a formal graduation defense presentation. Clear natural pauses at ellipses, measured pace, respectful tone.',
    text: 'السلام عليكم ورحمة الله وبركاته... أهلاً بحضراتكم السادة أعضاء لجنة المناقشة الموقرة... يشرفني النهاردة، من قسم نظم المعلومات الإدارية بالمعهد العالي للعلوم الإدارية بالقطامية، إني أقدم لحضراتكم مشروع تخرجي بعنوان... إتقان... إتقان هو موقع تعريفي ونظام حجز واستفسار لخدمات الصيانة المنزلية المحلية، أو Service Booking and Inquiry Portal، بيحوّل الحجز العشوائي لتجربة منظمة وواضحة.',
  },
  {
    num: 2,
    style:
      'Confident Egyptian male university presenter explaining the core project idea clearly. Slight pause before each numbered point, friendly and steady pace.',
    text: 'فكرة إتقان ببساطة، هي بوابة إلكترونية محلية بتنظم حجوزات واستفسارات الصيانة المنزلية في القطامية والتجمع الخامس والقاهرة الجديدة... وبتربط فورًا بين طرفين... أولاً، واجهة سهلة للعميل. بيتصفح ست تخصصات صيانة بأسعار كشف معلنة ومدة زيارة وضمان واضح، ويختار يحجز موعد أو يبعت استفسار سريع... وبيستلم فورًا رمز تتبع خاص بيه... ثانيًا، لوحة تحكم مركزية للإدارة. بتستقبل الطلبات لحظيًا، وتغيّر حالتها عبر خمس مراحل منظمة، وترد على العميل وتخصص الفني المناسب. وثالثًا، هيكل المشروع منظم وعملي جدًا، ونقدر نعممه على أي خدمة محلية تانية... طيب... إيه هي أصلاً المشكلة الحقيقية اللي خلتنا نعمل النظام ده؟',
  },
  {
    num: 3,
    style:
      'Thoughtful, slightly serious Egyptian male presenter describing real-world customer pain points, then lifting energy slightly when stating the 60-second improvement.',
    text: 'لما حللنا الوضع الحالي لمراكز الصيانة المحلية، لقينا خمس مشكلات يومية متكررة... أولهم تشتت التواصل بين المكالمات وواتساب، وده بيضيع رسايل ويلخبط مواعيد الفنيين. تانيهم غياب شفافية الأسعار قبل الزيارة... كمان انعدام المتابعة اللحظية، العميل مش عارف الفني هييجي إمتى، ومعاه ضعف التوثيق الإداري لحصر الطلبات، وأخيرًا مخاطر خصوصية البيانات لما أرقام الهواتف والعناوين بتتداول في شات مفتوح... مع إتقان، الوضع اتغير تمامًا... وقت تسجيل الطلب بقى أقل من ستين ثانية... التأكيد الرسمي خلال ساعة عمل برمز تتبع موثق... وقناة استقبال واحدة متاحة أربعة وعشرين ساعة، سبع أيام في الأسبوع.',
  },
  {
    num: 4,
    style:
      'Articulate Egyptian male presenter outlining four clear project objectives. Crisp pauses, slight warmth on the smart form and management decision support points.',
    text: 'الحل المقترح بيحقق أربع أهداف واضحة وقابلة للقياس... الأول، توحيد الحجوزات والاستفسارات في نموذج ذكي واحد بيتكيف حسب نوع الطلب... لو استفسار، بيخفي حقول العنوان والموعد تلقائيًا. التاني، شفافية كاملة في رسوم الكشف والمدة والضمان قبل ما الفني يتحرك... التالت، متابعة لحظية وتواصل موثق... كل عميل ليه كود تتبع وشريط تقدم ومحادثة مباشرة جوه الطلب. والرابع والأهم لقسمنا، دعم القرار الإداري... مؤشرات أداء فورية، بحث وتصفية، رسوم بيانية لأكثر الخدمات طلبًا، وتصدير CSV لبرنامج إكسل بضغطة واحدة.',
  },
  {
    num: 5,
    style:
      'Steady, confident Egyptian male presenter introducing target audience segments and Cairo districts. Clear pronunciation of B2B and local neighborhoods.',
    text: 'المشروع بيستهدف ثلاث شرائح مترابطة... الشريحة الأساسية هي الأسر وسكان الكمبوندات اللي بيدوروا على فني موثوق وملتزم بالموعد وسعر واضح. الشريحة التانية هي المكاتب والشركات الصغيرة، B2B، اللي محتاجة صيانة سريعة وسجل موثق لكل طلب. والتالتة هي مراكز الصيانة المحلية نفسها كأداة تنظيم لشغلها... وبالنسبة للنطاق الجغرافي، بدأنا بعشر مناطق رئيسية في شرق وجنوب القاهرة... بتبدأ من حوالينا هنا في القطامية والتجمع الخامس والأول والتالت، وتمتد للمعادي ومدينة نصر ومصر الجديدة والمقطم والرحاب ومدينتي.',
  },
  {
    num: 6,
    style:
      'Clear, reassuring Egyptian male presenter presenting service categories and value proposition. Smooth cadence and emphasis on paying after inspection.',
    text: 'الدليل بيغطي ست تخصصات أساسية بيحتاجها أي بيت... التكييف، السباكة، الكهرباء، الأجهزة المنزلية، النجارة، والنقاشة. رسوم الكشف معلنة وبتبدأ من ميتين لربعمية جنيه، والأجمل إن الإدارة تقدر تعدل أي سعر أو توقف أي خدمة مؤقتًا من لوحة التحكم لحظيًا... أما القيمة المضافة، أو Value Proposition، فبتتلخص في أربع حاجات... سعر كشف معلن، ضمان مكتوب بيوصل لتسعين يوم، رمز تتبع فوري، والأهم... الدفع بعد إتمام الخدمة والمعاينة بدون أي رسوم مسبقة.',
  },
  {
    num: 7,
    style:
      'Structured, engaging Egyptian male presenter walking through the 4-step customer journey and admin dashboard capabilities with clear pauses.',
    text: 'رحلة العميل، User Journey، ما بتاخدش غير أربع خطوات بسيطة... أولاً، بيختار الخدمة ويراجع سعرها وضمانها. ثانيًا، بيبعت الطلب سواء حجز بموعد أو استفسار. ثالثًا، بيستلم رمز تتبع فريد بيتحفظ في قاعدة البيانات. ورابعًا، بيتابع شريط التقدم ويشوف رد الإدارة ويتواصل معاهم مباشرة... على الجانب التاني، الإدارة عندها أربع قدرات أساسية في لوحة التحكم... مؤشرات أداء لحظية، تغيير الحالة بين خمس مراحل مع تخصيص الفني وقوالب ردود جاهزة بتوفر وقت، إدارة الخدمات والأسعار، والإحصائيات مع تصدير CSV... وكل تحديث هنا بيظهر عند العميل في نفس اللحظة.',
  },
  {
    num: 8,
    style:
      'Poised, business-minded Egyptian male presenter explaining the four-stream revenue model. Calm emphasis on recurring monthly stability.',
    text: 'في نموذج الإيرادات، Revenue Model، ما اعتمدناش على مصدر دخل واحد... بنينا أربع مصادر متوازنة... الأول، رسوم الكشف والزيارات الفردية، وده الدخل الفوري المباشر. التاني، باقات الصيانة الموسمية قبل الصيف والشتاء بخصم تشجيعي، زي فحص التكييفات المجمّع... التالت، عقود الصيانة الشهرية للشركات والمكاتب، B2B، ودي اللي بتضمن استقرار مالي شهري متكرر. والرابع، توريد قطع الغيار الأصلية بهامش ربح عادل ومعلن جوه فاتورة العميل.',
  },
  {
    num: 9,
    style:
      'Composed, knowledgeable Egyptian male MIS student explaining the tech stack and security controls. Careful, clean pronunciation of React, TypeScript, Tailwind CSS, Firebase Firestore, Google, and RBAC.',
    text: 'تقنيًا، بنينا التطبيق فعليًا بـ React و TypeScript عشان الواجهة تبقى سريعة وخالية من أخطاء الأنواع، مع Tailwind CSS لتصميم عربي متجاوب. وفي الخلفية استخدمنا Firebase Firestore كقاعدة بيانات سحابية لحظية، مع تسجيل دخول آمن بحساب Google... وما اكتفيناش بالواجهة... طبّقنا أربع ضوابط أمان حقيقية... عزل بيانات العملاء، كل عميل بيشوف طلباته بس... صلاحيات الإدارة، RBAC، بحيث لوحة التحكم متاحة للإدارة المعتمدة فقط... التحقق الصارم من المدخلات لمنع أي بيانات مزيفة... وأخيرًا قفل الحالات النهائية بعد اكتمال الطلب أو إلغائه.',
  },
  {
    num: 10,
    style:
      'Warm, assured Egyptian male presenter delivering the future roadmap and closing thank-you with a composed smile and unhurried pacing.',
    text: 'في خطتنا المستقبلية، قسّمنا التطوير لثلاث مراحل... على المدى القصير، الإشعارات التلقائية عبر واتساب والإيميل مع كل تحديث للطلب. على المدى المتوسط، تقييم الفنيين والدفع الإلكتروني بالبطاقات والمحافظ الذكية. وعلى المدى الطويل، تطبيق مخصص للفنيين والتوسع لمحافظات تانية... في الختام... إتقان بيثبت إن التحول الرقمي للمشروعات المحلية بيبدأ بأداة بسيطة، منظمة، وموثوقة... شكرًا جدًا لحسن استماعكم، ويسعدني جدًا الإجابة عن أي سؤال أو ملاحظة من حضراتكم.',
  },
];

async function synthesizeSlide(slide, attempt = 1) {
  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: slide.text,
          annotations: [
            {
              type: 'speech_metadata',
              style: slide.style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ language: 'ar-EG', voice: 'Charon' }],
      },
      store: false,
    });
    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error(`Empty audio output for slide ${slide.num}`);
    }
    return Buffer.from(audio.data, 'base64');
  } catch (err) {
    if (attempt < 3) {
      console.warn(`Retry slide ${slide.num} (attempt ${attempt + 1}):`, err?.message?.slice(0, 120));
      await new Promise((r) => setTimeout(r, 1500 * attempt));
      return synthesizeSlide(slide, attempt + 1);
    }
    throw err;
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'itqan-tts-'));
  const wavPaths = [];

  try {
    // Generate in small parallel batches of 2 to be fast and gentle on rate limits
    for (let i = 0; i < SLIDES.length; i += 2) {
      const batch = SLIDES.slice(i, i + 2);
      const buffers = await Promise.all(batch.map((s) => synthesizeSlide(s)));
      for (let j = 0; j < batch.length; j++) {
        const s = batch[j];
        const wavBuf = buffers[j];
        const code = String(s.num).padStart(2, '0');
        const wavFile = path.join(tmpDir, `slide-${code}.wav`);
        const mp3File = path.join(OUT_DIR, `slide-${code}.mp3`);
        fs.writeFileSync(wavFile, wavBuf);
        execFileSync(
          'ffmpeg',
          ['-y', '-loglevel', 'error', '-i', wavFile, '-ar', '24000', '-ac', '1', '-b:a', '96k', mp3File],
        );
        const durSec = Number(
          execFileSync('ffprobe', [
            '-v',
            'error',
            '-show_entries',
            'format=duration',
            '-of',
            'default=noprint_wrappers=1:nokey=1',
            mp3File,
          ])
            .toString()
            .trim(),
        );
        const kb = Math.round(fs.statSync(mp3File).size / 1024);
        console.log(`Slide ${code}: ${durSec.toFixed(1)}s (${kb} KB)`);
        wavPaths[s.num - 1] = wavFile;
      }
    }

    // Create 2.2s silence WAV (24kHz mono s16le) between slides
    const silenceWav = path.join(tmpDir, 'silence.wav');
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=24000:cl=mono',
      '-t',
      '2.2',
      '-c:a',
      'pcm_s16le',
      silenceWav,
    ]);

    const concatList = path.join(tmpDir, 'concat.txt');
    const lines = [];
    wavPaths.forEach((wp, idx) => {
      lines.push(`file '${wp.replace(/'/g, "'\\''")}'`);
      if (idx < wavPaths.length - 1) {
        lines.push(`file '${silenceWav.replace(/'/g, "'\\''")}'`);
      }
    });
    fs.writeFileSync(concatList, lines.join('\n'));

    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatList,
      '-ar',
      '24000',
      '-ac',
      '1',
      '-b:a',
      '96k',
      FULL_MP3_PATH,
    ]);

    const fullDur = Number(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        FULL_MP3_PATH,
      ])
        .toString()
        .trim(),
    );
    const fullMb = (fs.statSync(FULL_MP3_PATH).size / (1024 * 1024)).toFixed(2);
    console.log(`Full presentation MP3: ${fullDur.toFixed(1)}s (${fullMb} MB) -> ${FULL_MP3_PATH}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Voiceover generation failed:', err);
  process.exit(1);
});
