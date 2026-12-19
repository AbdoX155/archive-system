import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const DIST_DIR = path.resolve(__dirname, 'dist');
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_VOICES = new Set(['Charon', 'Fenrir', 'Puck', 'Kore']);
const ALLOWED_DIALECTS = new Set(['egyptian', 'msa']);
const MAX_TEXT_LENGTH = 1800;

const DOWNLOAD_ARTIFACTS: Record<string, { contentType: string; filename: string }> = {
  '/Itqan_Presentation.pptx': {
    contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    filename: 'Itqan_Presentation.pptx',
  },
  '/Wathiqa_Presentation.pptx': {
    contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    filename: 'Wathiqa_Presentation.pptx',
  },
  '/Itqan_Project.zip': {
    contentType: 'application/zip',
    filename: 'Itqan_Project.zip',
  },
  '/Wathiqa_Project.zip': {
    contentType: 'application/zip',
    filename: 'Wathiqa_Project.zip',
  },
  '/Itqan_Presentation_Voice.mp3': {
    contentType: 'audio/mpeg',
    filename: 'Itqan_Presentation_Voice.mp3',
  },
};

// Dedicated module-scope Gemini client on v1beta for TTS (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Simple bounded in-memory LRU cache for custom generated WAV clips
const MAX_CACHE_ENTRIES = 40;
const ttsCache = new Map<string, Buffer>();

function getCachedAudio(key: string): Buffer | undefined {
  const hit = ttsCache.get(key);
  if (!hit) return undefined;
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setCachedAudio(key: string, value: Buffer): void {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, value);
}

// Lightweight per-IP sliding window rate limiter (35 requests / 10 minutes)
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 35;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  if (rateBuckets.size > 500) {
    for (const [k, list] of rateBuckets.entries()) {
      if (list.every((t) => now - t >= RATE_WINDOW_MS)) rateBuckets.delete(k);
    }
  }
  return false;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  const staticRoot = IS_PROD ? DIST_DIR : PUBLIC_DIR;

  // Serve downloadable artifacts with explicit headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    const urlPath = req.path;
    const artifact = DOWNLOAD_ARTIFACTS[urlPath];
    if (artifact) {
      const filePath = path.join(staticRoot, artifact.filename);
      if (fs.existsSync(filePath)) {
        res.setHeader('Content-Type', artifact.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`);
        res.sendFile(filePath);
        return;
      }
    }
    if (urlPath === '/wathiqa') {
      res.redirect(302, '/wathiqa/');
      return;
    }
    next();
  });

  // Serve Wathiqa standalone sub-app cleanly without falling back to Itqan's index.html
  const wathiqaDir = path.join(staticRoot, 'wathiqa');
  if (fs.existsSync(wathiqaDir)) {
    app.use('/wathiqa', express.static(wathiqaDir, { index: 'index.html' }));
    app.get('/wathiqa/', (_req: Request, res: Response) => {
      res.sendFile(path.join(wathiqaDir, 'index.html'));
    });
  }

  // Serve pre-generated audio clips with byte-range seeking support
  const audioDir = path.join(staticRoot, 'audio');
  if (fs.existsSync(audioDir)) {
    app.use('/audio', express.static(audioDir, { acceptRanges: true, maxAge: '1h' }));
  }

  // Gemini TTS endpoint for customized presentation rehearsal voiceovers
  app.post('/api/rehearsal/tts', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'خدمة توليد الصوت المخصص غير مهيأة حاليًا. يمكنك تشغيل الصوت الجاهز مباشرة.',
      });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'تم تجاوز عدد محاولات توليد الصوت مؤقتًا. انتظر بضع دقائق أو شغّل الصوت الجاهز.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    const voice = typeof body.voice === 'string' && ALLOWED_VOICES.has(body.voice) ? body.voice : 'Charon';
    const dialect =
      typeof body.dialect === 'string' && ALLOWED_DIALECTS.has(body.dialect)
        ? body.dialect
        : 'egyptian';

    if (rawText.length < 3) {
      res.status(400).json({ error: 'يرجى كتابة نص مناسب للشريحة قبل توليد الصوت.' });
      return;
    }
    if (rawText.length > MAX_TEXT_LENGTH) {
      res.status(400).json({
        error: `النص طويل جدًا. الحد الأقصى هو ${MAX_TEXT_LENGTH} حرفًا للشريحة الواحدة.`,
      });
      return;
    }

    // Strip markdown stress asterisks if passed
    const cleanText = rawText.replace(/\*\*/g, '');
    const cacheKey = crypto
      .createHash('sha256')
      .update(`${dialect}|${voice}|${cleanText}`)
      .digest('hex');

    const cached = getCachedAudio(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(cached.length));
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(cached);
      return;
    }

    const style =
      dialect === 'msa'
        ? 'Calm, articulate, confident Arabic university student presenting a graduation project in clear Modern Standard Arabic. Measured pace with natural pauses at ellipses.'
        : 'Calm, warm, confident Egyptian university student presenting a formal graduation defense. Measured pace, clear pronunciation of Arabic and English tech terms, natural pauses at ellipses.';

    const language = dialect === 'msa' ? 'ar-XA' : 'ar-EG';

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language, voice }],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'لم يتم إرجاع ملف صوتي من الخدمة. حاول مرة أخرى.' });
        return;
      }

      const wavBuffer = Buffer.from(audio.data, 'base64');
      setCachedAudio(cacheKey, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(wavBuffer);
    } catch (err) {
      const errObj = err as { status?: number; message?: string };
      console.error('TTS generation error:', errObj?.status, errObj?.message?.slice(0, 200));
      if (errObj?.status === 429) {
        res.status(429).json({
          error: 'تم بلوغ الحد المؤقت لخدمة الصوت. جرب بعد قليل أو استخدم الصوت الجاهز للشريحة.',
        });
        return;
      }
      if (errObj?.status === 400 || errObj?.status === 403) {
        res.status(502).json({
          error: 'تعذر التحقق من مفتاح الخدمة لتوليد الصوت. راجع إعدادات المفتاح أو استخدم الصوت الجاهز.',
        });
        return;
      }
      res.status(500).json({ error: 'تعذر توليد الصوت حاليًا. حاول مرة أخرى بعد لحظات.' });
    }
  });

  if (IS_PROD) {
    app.use(express.static(DIST_DIR));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Itqan server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
