import { useEffect, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import type { RequestMessageRecord } from '../types';
import {
  sendRequestMessage,
  subscribeRequestMessages,
} from '../services/firestoreService';
import { formatDateTimeArabic, parseFriendlyError, SCHEMA_LIMITS } from '../lib/validation';

interface RequestMessagesPanelProps {
  requestId: string;
  currentUserId: string;
  currentUserName: string;
  senderRole: 'customer' | 'admin';
  disabled?: boolean;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function RequestMessagesPanel({
  requestId,
  currentUserId,
  currentUserName,
  senderRole,
  disabled = false,
  onNotify,
}: RequestMessagesPanelProps) {
  const [messages, setMessages] = useState<RequestMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeRequestMessages(
      requestId,
      (items) => {
        setMessages(items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        onNotify(parseFriendlyError(err), 'error');
      },
    );
    return unsub;
  }, [requestId, onNotify]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || sending || disabled) return;
    setSending(true);
    try {
      await sendRequestMessage(
        requestId,
        {
          uid: currentUserId,
          name: currentUserName,
          role: senderRole,
        },
        clean,
      );
      setDraft('');
    } catch (err) {
      onNotify(parseFriendlyError(err), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="pt-6 border-t border-slate-200">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-slate-900">رسائل المتابعة</h4>
        <span className="text-xs text-slate-500 tabular-nums">
          {messages.length} رسالة
        </span>
      </div>

      {loading ? (
        <div className="space-y-2.5 mb-4">
          <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
          <div className="h-12 bg-slate-100 rounded-lg animate-pulse w-4/5" />
        </div>
      ) : messages.length === 0 ? (
        <p className="text-xs text-slate-500 mb-4">
          لا توجد رسائل متابعة إضافية على هذا الطلب بعد.
        </p>
      ) : (
        <div className="space-y-3 mb-4 max-h-60 overflow-y-auto pl-1">
          {messages.map((msg) => {
            const isAdminMsg = msg.senderRole === 'admin';
            return (
              <div
                key={msg.id}
                className={`rounded-lg px-4 py-3 text-sm border ${
                  isAdminMsg
                    ? 'bg-[#0f2942]/[0.03] border-slate-200'
                    : 'bg-slate-50 border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-medium text-slate-700">
                    {msg.senderName} · {isAdminMsg ? 'الإدارة' : 'العميل'}
                  </span>
                  <span className="tabular-nums">{formatDateTimeArabic(msg.createdAtMs)}</span>
                </div>
                <p className="text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                  {msg.body}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {disabled ? (
        <p className="text-xs text-slate-500">
          تم إغلاق المحادثة لأن حالة الطلب مكتملة أو ملغاة.
        </p>
      ) : (
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={SCHEMA_LIMITS.messageBody.max}
            placeholder={
              senderRole === 'admin'
                ? 'اكتب رسالة متابعة سريعة للعميل...'
                : 'اكتب استفسارًا أو ملاحظة إضافية للإدارة...'
            }
            className="flex-1 min-w-0 h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="inline-flex items-center justify-center gap-1.5 h-11 px-4 text-sm font-medium text-white bg-[#0f2942] rounded-lg hover:bg-[#173a5c] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'إرسال...' : 'إرسال'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
