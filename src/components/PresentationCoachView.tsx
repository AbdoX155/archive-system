import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Download,
  FileText,
  HelpCircle,
  Loader2,
  Mic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  COACH_VOICE_OPTIONS,
  GOLDEN_DELIVERY_RULES,
  ITQAN_COACH_SLIDES,
  TOP_DEFENSE_QA,
  resolveBeatDisplayText,
  resolveSlideSpokenText,
  type CoachDialect,
  type CoachVoiceId,
} from '../data/presentationCoach';

interface PresentationCoachViewProps {
  onBackHome: () => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

const STORAGE_MASTERED_KEY = 'itqan_coach_mastered_v1';
const STORAGE_PROFILE_KEY = 'itqan_coach_profile_v1';
const SPEED_OPTIONS = [0.75, 0.9, 1, 1.15] as const;

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Safely renders **bold** stress cues without raw HTML injection. */
function StressText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong
              key={idx}
              className="font-bold text-brand underline decoration-amber-500/70 decoration-2 underline-offset-4"
            >
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

function loadMasteredSlides(): number[] {
  try {
    const raw = localStorage.getItem(STORAGE_MASTERED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function loadSavedProfile(): { studentName: string; supervisorName: string } {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (!raw) return { studentName: '', supervisorName: '' };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      studentName: typeof parsed.studentName === 'string' ? parsed.studentName : '',
      supervisorName: typeof parsed.supervisorName === 'string' ? parsed.supervisorName : '',
    };
  } catch {
    return { studentName: '', supervisorName: '' };
  }
}

export function PresentationCoachView({ onBackHome, onNotify }: PresentationCoachViewProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const customUrlsRef = useRef<Record<number, string>>({});
  const shouldAutoPlayRef = useRef(false);

  const [mainTab, setMainTab] = useState<'slides' | 'qa'>('slides');
  const [slideIndex, setSlideIndex] = useState(0);
  const [mastered, setMastered] = useState<number[]>(loadMasteredSlides);

  // Audio playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loopSlide, setLoopSlide] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [audioError, setAudioError] = useState('');

  // Pause / Shadowing countdown timer
  const [countdown, setCountdown] = useState<{
    mode: 'loop' | 'next' | 'repeat';
    label: string;
    remaining: number;
    total: number;
  } | null>(null);

  // Custom TTS panel state
  const savedProfile = useMemo(loadSavedProfile, []);
  const [showCustomPanel, setShowCustomPanel] = useState(false);
  const [studentName, setStudentName] = useState(savedProfile.studentName);
  const [supervisorName, setSupervisorName] = useState(savedProfile.supervisorName);
  const [dialect, setDialect] = useState<CoachDialect>('egyptian');
  const [voice, setVoice] = useState<CoachVoiceId>('Charon');
  const [customScript, setCustomScript] = useState('');
  const [generatingTts, setGeneratingTts] = useState(false);
  const [customAudioUrls, setCustomAudioUrls] = useState<Record<number, string>>({});

  // Local voice comparison recorder (never leaves the browser)
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);

  // Q&A accordion
  const [openQaIdx, setOpenQaIdx] = useState<number | null>(0);

  const currentSlide = ITQAN_COACH_SLIDES[slideIndex];
  const hasCustomAudio = Boolean(customAudioUrls[currentSlide.number]);
  const activeAudioUrl = customAudioUrls[currentSlide.number] ?? currentSlide.audioUrl;

  const totalPresentationSeconds = useMemo(
    () => ITQAN_COACH_SLIDES.reduce((sum, s) => sum + s.targetSeconds, 0) + 20,
    [],
  );

  // Persist mastered slides
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MASTERED_KEY, JSON.stringify(mastered));
    } catch {
      // Ignore storage errors
    }
  }, [mastered]);

  // Persist student profile
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_PROFILE_KEY,
        JSON.stringify({ studentName, supervisorName }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [studentName, supervisorName]);

  // Sync custom script draft whenever slide, dialect, or profile changes
  useEffect(() => {
    setCustomScript(resolveSlideSpokenText(currentSlide, dialect, studentName, supervisorName));
  }, [currentSlide, dialect, studentName, supervisorName]);

  // Sync playback rate to audio element
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeAudioUrl]);

  // Cleanup object URLs and mic stream on unmount
  useEffect(() => {
    return () => {
      Object.values(customUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    };
  }, [recordingUrl]);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setCountdown(null);
  }, []);

  const playCurrentAudio = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return;
    setAudioError('');
    setCountdown(null);
    try {
      el.playbackRate = playbackRate;
      await el.play();
      setIsPlaying(true);
    } catch (err) {
      console.error('Audio playback failed:', err);
      setIsPlaying(false);
      setAudioError('اضغط زر التشغيل مرة أخرى لبدء الصوت في المتصفح.');
    }
  }, [playbackRate]);

  const selectSlide = useCallback(
    (nextIdx: number, autoPlay = false) => {
      const clamped = Math.max(0, Math.min(ITQAN_COACH_SLIDES.length - 1, nextIdx));
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setCountdown(null);
      setAudioError('');
      shouldAutoPlayRef.current = autoPlay;
      setSlideIndex(clamped);
    },
    [],
  );

  // Trigger autoplay when slide source changes and autoPlay was requested
  useEffect(() => {
    if (!shouldAutoPlayRef.current) return;
    const el = audioRef.current;
    if (!el) return;
    shouldAutoPlayRef.current = false;
    el.load();
    el.playbackRate = playbackRate;
    void el
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [slideIndex, activeAudioUrl, playbackRate]);

  // Countdown tick for loop pause, auto-advance transition, and repeat-after-me timer
  useEffect(() => {
    if (!countdown) return;
    if (countdown.remaining <= 0) {
      const finishedMode = countdown.mode;
      setCountdown(null);
      if (finishedMode === 'loop') {
        if (audioRef.current) {
          audioRef.current.currentTime = 0;
          void playCurrentAudio();
        }
      } else if (finishedMode === 'next') {
        if (slideIndex < ITQAN_COACH_SLIDES.length - 1) {
          selectSlide(slideIndex + 1, true);
        } else {
          setAutoAdvance(false);
          onNotify('أحسنت! انتهى تشغيل العرض التقديمي بالكامل.', 'success');
        }
      }
      return;
    }
    const timerId = window.setTimeout(() => {
      setCountdown((prev) => (prev ? { ...prev, remaining: prev.remaining - 1 } : null));
    }, 1000);
    return () => window.clearTimeout(timerId);
  }, [countdown, playCurrentAudio, selectSlide, slideIndex, onNotify]);

  const handleAudioEnded = () => {
    setIsPlaying(false);
    if (loopSlide) {
      setCountdown({
        mode: 'loop',
        label: 'وقفة نَفَس قصيرة — ستُعاد الشريحة تلقائيًا خلال',
        remaining: 2,
        total: 2,
      });
    } else if (autoAdvance && slideIndex < ITQAN_COACH_SLIDES.length - 1) {
      setCountdown({
        mode: 'next',
        label: `اقلب الباوربوينت للشريحة ${slideIndex + 2} — الانتقال خلال`,
        remaining: 2,
        total: 2,
      });
    } else if (autoAdvance) {
      setAutoAdvance(false);
      onNotify('انتهى تشغيل العرض التقديمي بالكامل (10 شرائح).', 'success');
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopAudio();
    } else {
      void playCurrentAudio();
    }
  };

  const handleSeekBy = (delta: number) => {
    const el = audioRef.current;
    if (!el) return;
    const max = Number.isFinite(el.duration) ? el.duration : currentSlide.targetSeconds;
    const next = Math.max(0, Math.min(max, el.currentTime + delta));
    el.currentTime = next;
    setCurrentTime(next);
  };

  const handleToggleFullRun = () => {
    if (autoAdvance && isPlaying) {
      setAutoAdvance(false);
      stopAudio();
      return;
    }
    setLoopSlide(false);
    setAutoAdvance(true);
    if (slideIndex === 0 && !isPlaying && currentTime === 0) {
      void playCurrentAudio();
    } else {
      selectSlide(slideIndex, true);
    }
  };

  const toggleMastered = (slideNum: number) => {
    setMastered((prev) =>
      prev.includes(slideNum) ? prev.filter((n) => n !== slideNum) : [...prev, slideNum],
    );
  };

  // Approximate active beat index while playing based on spoken character ratio
  const activeBeatIndex = useMemo(() => {
    const effectiveDuration = duration > 0 ? duration : currentSlide.targetSeconds;
    if (!isPlaying && currentTime === 0) return -1;
    const lengths = currentSlide.beats.map((b) => Math.max(10, b.spokenText.length));
    const totalLen = lengths.reduce((a, b) => a + b, 0);
    const ratio = Math.max(0, Math.min(0.999, currentTime / Math.max(1, effectiveDuration)));
    let acc = 0;
    for (let i = 0; i < lengths.length; i++) {
      acc += lengths[i] / totalLen;
      if (ratio < acc) return i;
    }
    return currentSlide.beats.length - 1;
  }, [currentSlide, currentTime, duration, isPlaying]);

  const startRepeatTimer = (seconds: number, label: string) => {
    stopAudio();
    setCountdown({
      mode: 'repeat',
      label: `دورك الآن — كرّر «${label}» بصوت واضح:`,
      remaining: seconds,
      total: seconds,
    });
  };

  const handleGenerateCustomTts = async () => {
    const trimmed = customScript.trim();
    if (trimmed.length < 3) {
      onNotify('يرجى كتابة النص قبل توليد الصوت.', 'error');
      return;
    }
    stopAudio();
    setGeneratingTts(true);
    setAudioError('');
    try {
      const response = await fetch('/api/rehearsal/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          voice,
          dialect,
        }),
      });
      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || 'تعذر توليد الصوت المخصص.');
      }
      const wavBlob = await response.blob();
      const nextUrl = URL.createObjectURL(wavBlob);
      const prevUrl = customUrlsRef.current[currentSlide.number];
      if (prevUrl) URL.revokeObjectURL(prevUrl);
      customUrlsRef.current[currentSlide.number] = nextUrl;

      shouldAutoPlayRef.current = true;
      setCustomAudioUrls((prev) => ({ ...prev, [currentSlide.number]: nextUrl }));
      onNotify(`تم توليد الصوت المخصص للشريحة ${currentSlide.code} بنجاح.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر توليد الصوت المخصص حاليًا.';
      setAudioError(msg);
      onNotify(msg, 'error');
    } finally {
      setGeneratingTts(false);
    }
  };

  const handleRestoreDefaultAudio = () => {
    stopAudio();
    const prevUrl = customUrlsRef.current[currentSlide.number];
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
      delete customUrlsRef.current[currentSlide.number];
    }
    setCustomAudioUrls((prev) => {
      const copy = { ...prev };
      delete copy[currentSlide.number];
      return copy;
    });
    setCurrentTime(0);
    onNotify('تمت استعادة الصوت الجاهز الأصلي للشريحة.', 'info');
  };

  // Optional local microphone recording for self-comparison
  const handleToggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      onNotify('متصفحك لا يدعم تسجيل الصوت المباشر.', 'error');
      return;
    }
    stopAudio();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        setRecordingUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSec(0);
      setIsRecording(true);
    } catch {
      onNotify('يرجى السماح بالوصول إلى الميكروفون لتسجيل صوتك ومقارنته.', 'error');
    }
  };

  const masteredPct = Math.round((mastered.length / ITQAN_COACH_SLIDES.length) * 100);
  const displayDuration = duration > 0 ? duration : currentSlide.targetSeconds;
  const isCurrentMastered = mastered.includes(currentSlide.number);

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      {/* Top Studio Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-amber-700 mb-1">
              استوديو التدريب على المناقشة · إتقان (10 شرائح · {formatClock(totalPresentationSeconds)})
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              مدرب الإلقاء الصوتي للعرض التقديمي
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              افتح ملف PowerPoint بجانب هذه الصفحة، واسمع الصوت الجاهز وكرّر وراه مع إشارات واضحة
              لمتى تقف، إزاي تضبط نبرة صوتك، وإزاي تنطق المصطلحات الإنجليزية بثقة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={`${import.meta.env.BASE_URL}Itqan_Presentation_Voice.mp3`}
              download="Itqan_Presentation_Voice.mp3"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>تنزيل الصوت كامل (MP3)</span>
            </a>
            <a
              href={`${import.meta.env.BASE_URL}Itqan_Presentation.pptx`}
              download="Itqan_Presentation.pptx"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4" />
              <span>ملف PowerPoint</span>
            </a>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للموقع</span>
            </button>
          </div>
        </div>

        {/* Mode Switch Tabs */}
        <div className="mt-5 pt-4 border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setMainTab('slides')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              mainTab === 'slides'
                ? 'bg-brand text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>التدريب على الشرائح (10)</span>
          </button>
          <button
            type="button"
            onClick={() => setMainTab('qa')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              mainTab === 'qa'
                ? 'bg-brand text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>أسئلة المناقشة ونصائح الوقفة</span>
          </button>
        </div>
      </section>

      {mainTab === 'slides' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Slide Navigator Sidebar */}
          <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-20">
            <div className="p-4 border-b border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">تقدم التدريب</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {mastered.length} / {ITQAN_COACH_SLIDES.length}
                </span>
              </div>
              <svg
                viewBox="0 0 100 6"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="w-full h-1.5 rounded-sm overflow-hidden"
              >
                <rect x="0" y="0" width="100" height="6" className="fill-slate-100" />
                <rect x={100 - masteredPct} y="0" width={masteredPct} height="6" className="fill-brand" />
              </svg>
            </div>

            <nav aria-label="قائمة الشرائح" className="divide-y divide-slate-100 max-h-[60vh] lg:max-h-[calc(100vh-16rem)] overflow-y-auto">
              {ITQAN_COACH_SLIDES.map((s, idx) => {
                const active = idx === slideIndex;
                const done = mastered.includes(s.number);
                return (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => selectSlide(idx, false)}
                    className={`w-full text-right px-4 py-3 flex items-start justify-between gap-2.5 transition-colors ${
                      active ? 'bg-brand-soft' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`font-mono text-xs font-bold tabular-nums mt-0.5 shrink-0 ${
                          active ? 'text-brand' : 'text-slate-400'
                        }`}
                      >
                        {s.code}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold leading-snug ${
                            active ? 'text-slate-900' : 'text-slate-700'
                          }`}
                        >
                          {s.title}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                          {formatClock(s.targetSeconds)}
                          {customAudioUrls[s.number] ? ' · صوت مخصص' : ''}
                        </p>
                      </div>
                    </div>
                    {done && (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-label="مُتقَنة"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={handleToggleFullRun}
                className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  autoAdvance && isPlaying
                    ? 'bg-amber-600 text-white hover:bg-amber-700'
                    : 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                {autoAdvance && isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>إيقاف العرض المتواصل</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>تشغيل متواصل (1 ← 10)</span>
                  </>
                )}
              </button>
            </div>
          </aside>

          {/* Main Rehearsal Stage */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-5 min-w-0">
            {/* Hidden Audio Element */}
            <audio
              ref={audioRef}
              key={activeAudioUrl}
              src={activeAudioUrl}
              preload="metadata"
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                setDuration(e.currentTarget.duration || currentSlide.targetSeconds);
                e.currentTarget.playbackRate = playbackRate;
              }}
              onEnded={handleAudioEnded}
              onError={() => {
                setIsPlaying(false);
                setAudioError('تعذر تحميل ملف الصوت لهذه الشريحة. أعد المحاولة أو نزّل الملف.');
              }}
            />

            {/* Slide Banner + Audio Player */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-brand text-white px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-300">{currentSlide.kicker}</p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold mt-0.5 leading-snug">
                    شريحة {currentSlide.code}: {currentSlide.title}
                  </h2>
                  <p className="text-xs text-slate-200 mt-2 leading-relaxed">
                    {currentSlide.slideSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleMastered(currentSlide.number)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 self-start ${
                    isCurrentMastered
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isCurrentMastered ? 'تم الإتقان' : 'تحديد كمُتقَنة'}</span>
                </button>
              </div>

              {/* Player Controls */}
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <button
                      type="button"
                      disabled={slideIndex === 0}
                      onClick={() => selectSlide(slideIndex - 1, false)}
                      aria-label="الشريحة السابقة"
                      className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSeekBy(-5)}
                      aria-label="إرجاع 5 ثوانٍ"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-mono font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>-5ث</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-4 h-4" />
                          <span>إيقاف مؤقت</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          <span>استمع للشريحة</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSeekBy(5)}
                      aria-label="تقديم 5 ثوانٍ"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-mono font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <span>+5ث</span>
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={slideIndex === ITQAN_COACH_SLIDES.length - 1}
                      onClick={() => selectSlide(slideIndex + 1, false)}
                      aria-label="الشريحة التالية"
                      className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Speed Segmented Control */}
                  <div className="flex items-center justify-center sm:justify-end gap-1.5 flex-wrap">
                    <span className="text-xs text-slate-500 ml-1">السرعة:</span>
                    <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                      {SPEED_OPTIONS.map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setPlaybackRate(sp)}
                          className={`px-2 py-1 text-xs font-mono tabular-nums font-semibold rounded-md transition-colors whitespace-nowrap ${
                            playbackRate === sp
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Scrubber */}
                <div className="flex items-center gap-3" dir="ltr">
                  <span className="text-xs font-mono tabular-nums text-slate-500 w-11 text-right">
                    {formatClock(currentTime)}
                  </span>
                  <input
                    type="range"
                    aria-label="شريط تقدم الصوت"
                    min={0}
                    max={Math.max(1, displayDuration)}
                    step={0.1}
                    value={Math.min(currentTime, displayDuration)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCurrentTime(val);
                      if (audioRef.current) audioRef.current.currentTime = val;
                    }}
                    className="flex-1 accent-[var(--brand)] cursor-pointer h-1.5"
                  />
                  <span className="text-xs font-mono tabular-nums text-slate-500 w-11">
                    {formatClock(displayDuration)}
                  </span>
                </div>

                {/* Secondary Action Row */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLoopSlide((prev) => {
                          if (!prev) setAutoAdvance(false);
                          return !prev;
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                        loopSlide
                          ? 'bg-brand-soft border-brand text-brand'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      <span>تكرار الشريحة {loopSlide ? '(مفعّل)' : ''}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleRecording()}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                        isRecording
                          ? 'bg-red-600 border-red-600 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <Square className="w-3.5 h-3.5" />
                          <span className="font-mono tabular-nums">
                            إيقاف التسجيل ({formatClock(recordingSec)})
                          </span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          <span>سجّل صوتك وقارن</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowCustomPanel((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                        showCustomPanel || hasCustomAudio
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>تخصيص الصوت والاسم</span>
                    </button>
                  </div>

                  <a
                    href={activeAudioUrl}
                    download={`Itqan_Slide_${currentSlide.code}.${hasCustomAudio ? 'wav' : 'mp3'}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تنزيل صوت الشريحة</span>
                  </a>
                </div>

                {/* Countdown Banner (Loop / Auto-advance / Shadowing repeat) */}
                {countdown && (
                  <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-amber-900">
                      <Timer className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>{countdown.label}</span>
                      <span className="font-mono text-base font-bold tabular-nums text-amber-800">
                        {countdown.remaining}ث
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCountdown(null)}
                      className="text-xs font-semibold text-amber-800 hover:underline whitespace-nowrap shrink-0"
                    >
                      إيقاف المؤقت
                    </button>
                  </div>
                )}

                {/* User's Recorded Comparison Playback */}
                {recordingUrl && !isRecording && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3">
                    <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                      تسجيلك الأخير:
                    </span>
                    <audio controls src={recordingUrl} className="h-9 flex-1 min-w-0" />
                    <button
                      type="button"
                      onClick={() => setRecordingUrl(null)}
                      aria-label="حذف التسجيل"
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 self-end sm:self-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>مسح</span>
                    </button>
                  </div>
                )}

                {audioError && (
                  <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {audioError}
                  </p>
                )}

                {/* Collapsible Custom Gemini TTS Panel */}
                {showCustomPanel && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          تخصيص الاسم واللهجة ونبرة الصوت (Gemini TTS)
                        </h3>
                        <p className="text-xs text-slate-600">
                          الصوت الجاهز يعمل فورًا بدون انتظار. استخدم هذا القسم لو حابب ينطق اسمك
                          الحقيقي أو يغيّر للفصحى أو لنبرة صوت مختلفة.
                        </p>
                      </div>
                      {hasCustomAudio && (
                        <button
                          type="button"
                          onClick={handleRestoreDefaultAudio}
                          className="text-xs font-semibold text-slate-700 hover:text-slate-900 underline whitespace-nowrap self-start"
                        >
                          العودة للصوت الجاهز
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">اسمك</label>
                        <input
                          type="text"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="مثال: أحمد محمد"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-brand"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          اسم الدكتور المشرف
                        </label>
                        <input
                          type="text"
                          value={supervisorName}
                          onChange={(e) => setSupervisorName(e.target.value)}
                          placeholder="مثال: د. محمد علي"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-brand"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">أسلوب الإلقاء</label>
                        <select
                          value={dialect}
                          onChange={(e) => setDialect(e.target.value as CoachDialect)}
                          className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                        >
                          <option value="egyptian">مصري احترافي (للمناقشة)</option>
                          <option value="msa">عربي فصيح مبسط</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">نبرة الصوت</label>
                        <select
                          value={voice}
                          onChange={(e) => setVoice(e.target.value as CoachVoiceId)}
                          className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                        >
                          {COACH_VOICE_OPTIONS.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.gender} — {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-slate-700">
                          النص المنطوق للشريحة {currentSlide.code} (يمكنك تعديله)
                        </label>
                        <span className="font-mono tabular-nums text-slate-400">
                          {customScript.length} / 1800
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={1800}
                        value={customScript}
                        onChange={(e) => setCustomScript(e.target.value)}
                        className="w-full p-3 bg-white border border-slate-300 rounded-lg text-slate-900 leading-relaxed focus:outline-none focus:border-brand"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-slate-500">
                        استخدم ثلاث نقاط (...) في أي مكان تريد إضافة وقفة نَفَس قصيرة فيه.
                      </p>
                      <button
                        type="button"
                        disabled={generatingTts}
                        onClick={() => void handleGenerateCustomTts()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 whitespace-nowrap"
                      >
                        {generatingTts ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>جاري توليد الصوت...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>توليد فويس جديد للشريحة</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Opening Posture Tip */}
            <div className="bg-brand-soft border border-slate-200 rounded-xl px-4 py-3.5 flex items-start gap-3">
              <Compass className="w-4 h-4 text-brand mt-0.5 shrink-0" />
              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                <span className="font-bold text-brand">قبل ما تبدأ هذه الشريحة: </span>
                {currentSlide.openingTip}
              </p>
            </div>

            {/* Beat-by-Beat Teleprompter */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  النص المُدرَّب عليه وإشارات الوقفات
                </h3>
                <span className="text-[11px] text-slate-500">
                  الكلمات المسطّرة = شدّد عليها بصوتك
                </span>
              </div>

              <div className="divide-y divide-slate-200">
                {currentSlide.beats.map((beat, idx) => {
                  const isActiveBeat = idx === activeBeatIndex;
                  const resolvedDisplay = resolveBeatDisplayText(
                    beat.displayText,
                    studentName,
                    supervisorName,
                  );
                  return (
                    <div
                      key={beat.id}
                      className={`p-5 transition-colors space-y-3 ${
                        isActiveBeat ? 'bg-brand-soft/80' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-brand">{beat.label}</span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {beat.timeHint}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => startRepeatTimer(beat.repeatSeconds, beat.label)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-brand whitespace-nowrap"
                        >
                          <Timer className="w-3.5 h-3.5" />
                          <span>مؤقت التكرار ({beat.repeatSeconds}ث)</span>
                        </button>
                      </div>

                      <p className="text-base sm:text-lg text-slate-900 leading-loose font-medium">
                        <StressText text={resolvedDisplay} />
                      </p>

                      <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 text-xs text-slate-600">
                        <span className="inline-flex items-start gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-700 mt-0.5 shrink-0" />
                          <span>
                            <strong className="text-slate-800">الوقفة: </strong>
                            {beat.pauseCue}
                          </span>
                        </span>
                        <span className="inline-flex items-start gap-1.5">
                          <Volume2 className="w-3.5 h-3.5 text-brand mt-0.5 shrink-0" />
                          <span>
                            <strong className="text-slate-800">الأداء: </strong>
                            {beat.deliveryCue}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 text-xs sm:text-sm text-slate-700">
                <span className="font-bold text-slate-900">عبارة الانتقال للشريحة التالية: </span>
                <span>«{currentSlide.transitionLine}»</span>
              </div>
            </section>

            {/* Terms & Likely Question */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-brand" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    المصطلحات الإنجليزية ونطقها
                  </h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {currentSlide.terms.map((t) => (
                    <div key={t.term} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <p dir="ltr" className="text-right font-mono text-xs font-bold text-slate-900">
                        {t.term}
                      </p>
                      <p className="text-xs font-semibold text-brand">النطق: {t.pronunciation}</p>
                      <p className="text-xs text-slate-600 leading-relaxed">{t.meaning}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-amber-700" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    سؤال متوقع على هذه الشريحة
                  </h3>
                </div>
                <p className="text-sm font-bold text-slate-900 leading-snug">
                  «{currentSlide.likelyQuestion.q}»
                </p>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  {currentSlide.likelyQuestion.a}
                </p>
              </section>
            </div>
          </div>
        </div>
      ) : (
        /* Q&A and Golden Delivery Rules Tab */
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="font-display text-xl font-bold text-slate-900">
              5 قواعد ذهبية لإلقاء احترافي أمام اللجنة
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {GOLDEN_DELIVERY_RULES.map((rule) => (
                <div key={rule.num} className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="font-mono text-sm font-bold text-amber-700 mb-1.5">{rule.num}</p>
                  <h3 className="font-display text-base font-bold text-slate-900 mb-1.5">
                    {rule.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{rule.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-xl font-bold text-slate-900">
              أشهر 8 أسئلة في مناقشة مشروعات التخرج وإجاباتها الجاهزة
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
              {TOP_DEFENSE_QA.map((item, idx) => {
                const open = openQaIdx === idx;
                return (
                  <div key={item.question}>
                    <button
                      type="button"
                      onClick={() => setOpenQaIdx(open ? null : idx)}
                      aria-expanded={open}
                      className="w-full text-right px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    >
                      <div>
                        <p className="text-[11px] font-semibold text-amber-700 mb-0.5">
                          {item.category}
                        </p>
                        <p className="text-sm sm:text-base font-bold text-slate-900">
                          {item.question}
                        </p>
                      </div>
                      <ChevronLeft
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          open ? '-rotate-90' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <div className="px-5 pb-5 space-y-2.5 bg-slate-50/70">
                        <p className="text-sm text-slate-800 leading-relaxed">{item.answer}</p>
                        <p className="text-xs text-brand font-medium">
                          نصيحة أثناء الرد: {item.tip}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
