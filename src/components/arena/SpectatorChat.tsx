'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, MessageSquare, Send, Shield, UserCheck } from 'lucide-react';
import { arenaChannels, getRealtimeBus } from '@/lib/arena/realtime';
import type { ChatMessage } from '@/lib/arena/types';
import { sfx } from '@/lib/sfx';
import { useArenaAuth } from './ArenaAuthContext';

export function SpectatorChat({ tournamentId }: { tournamentId: string }) {
  const { user, authHeaders, openAuthModal } = useArenaAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [slowModeSec, setSlowModeSec] = useState(0);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/arena/chat', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as {
        messages: ChatMessage[];
        slowModeSec: number;
      };
      setMessages(json.messages || []);
      setSlowModeSec(json.slowModeSec || 0);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadHistory();
    const bus = getRealtimeBus();
    const unsub = bus.subscribe(
      arenaChannels.chatChannel(tournamentId),
      'chat_msg',
      (payload) => {
        const msg = payload as ChatMessage;
        if (!msg?.id) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev.slice(-49), msg];
        });
      }
    );
    const poll = window.setInterval(loadHistory, 6000);
    return () => {
      unsub();
      window.clearInterval(poll);
    };
  }, [tournamentId, loadHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!user) {
      openAuthModal('chat');
      return;
    }
    const trimmed = body.trim();
    if (!trimmed || sending) return;

    setSending(true);
    try {
      const res = await fetch('/api/arena/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ body: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) {
        sfx.error();
        setError(json.error || 'تعذر إرسال الرسالة.');
        return;
      }
      sfx.pop();
      setBody('');
      if (json.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === json.message.id) ? prev : [...prev.slice(-49), json.message]
        );
      }
    } finally {
      setSending(false);
    }
  };

  const reportMsg = async (messageId: string) => {
    if (!user) {
      openAuthModal('chat');
      return;
    }
    if (reportedIds.has(messageId)) return;
    await fetch('/api/arena/chat/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ messageId, reason: 'بلاغ من متفرج' }),
    });
    setReportedIds((prev) => new Set(prev).add(messageId));
  };

  return (
    <div className="arcade-card flex h-[540px] flex-col overflow-hidden rounded-3xl border border-arcade-cyan/45">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#0D042B]/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-arcade-cyan" />
          <h3 className="text-sm font-black text-white">دردشة الجمهور</h3>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-white/65">
          <Shield className="h-3.5 w-3.5 text-arcade-green" />
          <span>{slowModeSec > 0 ? `الوضع البطيء ${slowModeSec}s` : 'مراقبة تلقائية'}</span>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {messages.map((m) => (
          <div
            key={m.id}
            className="group flex items-start justify-between gap-2 rounded-2xl border border-white/10 bg-[#0D042B]/70 px-3 py-2 text-xs"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 font-black text-arcade-yellow">
                <span>{m.country_flag}</span>
                <span className="truncate">{m.display_name}</span>
              </div>
              <p className="break-words font-bold leading-relaxed text-white/90">{m.body}</p>
            </div>
            <button
              type="button"
              onClick={() => reportMsg(m.id)}
              title="إبلاغ عن الرسالة"
              className={`mt-0.5 shrink-0 rounded-lg p-1 transition-colors ${
                reportedIds.has(m.id)
                  ? 'text-arcade-pink'
                  : 'text-white/30 hover:bg-white/10 hover:text-arcade-pink'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-white/10 bg-[#0D042B]/85 p-3">
        {error && (
          <div className="mb-2 rounded-xl border border-arcade-pink/50 bg-arcade-pink/15 px-3 py-1.5 text-[11px] font-bold text-arcade-pink">
            {error}
          </div>
        )}

        {!user ? (
          <button
            type="button"
            onClick={() => openAuthModal('chat')}
            className="arcade-btn flex w-full items-center justify-center gap-2 rounded-2xl border border-arcade-cyan/50 bg-[#180B44] py-2.5 text-xs font-black text-arcade-cyan hover:border-arcade-yellow hover:text-arcade-yellow"
          >
            <UserCheck className="h-4 w-4" />
            <span>سجّل أو ادخل كضيف للمشاركة في الدردشة</span>
          </button>
        ) : (
          <form onSubmit={sendMessage} className="space-y-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={200}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="شجّع اللاعبين (بحد أقصى 200 حرف)..."
                disabled={sending}
                className="flex-1 rounded-xl border border-white/15 bg-[#160A3F] px-3 py-2 text-xs font-bold text-white placeholder:text-white/35 focus:border-arcade-cyan focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !body.trim()}
                aria-label="إرسال"
                className="arcade-btn flex h-9 w-10 shrink-0 items-center justify-center rounded-xl border border-white/30 bg-arcade-pink text-white disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-between px-1 text-[10px] font-bold text-white/45">
              <span>{user.countryFlag} {user.displayName}</span>
              <span className="num-western">{body.length}/200</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
