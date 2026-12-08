import React, { useEffect, useRef, useState } from 'react';
import { Send, Loader2, CheckCircle2, ArrowRight } from 'lucide-react';
import { LayoutShell } from '../components/LayoutShell.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { ChatMessageItem, PageRoute } from '../types/index.ts';

const SUGGESTED_PROMPTS = [
  'I need extra towels in my room.',
  'What time is breakfast?',
  'Can I book Lumen Waterfront Bistro tonight at 19:30 for 2?',
  'Where is the nearest shopping mall?',
  'Can I request late checkout?',
  'Recommend tourist attractions near the hotel.',
];

export function ConciergeChatPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    apiFetch<{ messages: ChatMessageItem[] }>('/api/chat/history')
      .then((res) => setMessages(res.messages || []))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load chat history.'))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setError('');
    setSending(true);
    setInput('');

    const optimisticGuest: ChatMessageItem = {
      id: Date.now(),
      conversation_id: 0,
      sender: 'guest',
      content: trimmed,
      action_type: '',
      action_payload: '',
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticGuest]);

    try {
      const res = await apiFetch<{
        userMessage: ChatMessageItem;
        assistantMessage: ChatMessageItem;
      }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed }),
      });

      setMessages((prev) => [
        ...prev.slice(0, -1),
        res.userMessage,
        res.assistantMessage,
      ]);

      if (res.assistantMessage.action_type === 'service_request_created') {
        showToast('Service request logged with housekeeping/concierge.', 'success');
      } else if (res.assistantMessage.action_type === 'booking_confirmed') {
        showToast('Reservation verified and confirmed.', 'success');
      }
    } catch (err) {
      setMessages((prev) => prev.slice(0, -1));
      setInput(trimmed);
      const msg = err instanceof Error ? err.message : 'Failed to reach AI Concierge.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const renderActionCard = (msg: ChatMessageItem) => {
    if (!msg.action_type || !msg.action_payload) return null;
    try {
      const payload = JSON.parse(msg.action_payload) as Record<string, unknown>;
      if (msg.action_type === 'service_request_created') {
        return (
          <div className="mt-3 p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                Request #{String(payload.id)} · <strong>{String(payload.category_name)}</strong> ({String(payload.status)})
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('guest-requests')}
              className="font-semibold text-[#0B192C] hover:text-[#9A7014] whitespace-nowrap inline-flex items-center gap-1"
            >
              <span>Track</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        );
      }
      if (msg.action_type === 'booking_confirmed') {
        return (
          <div className="mt-3 p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                Confirmed <strong>{String(payload.confirmation_code)}</strong> · {String(payload.service_name)} ({String(payload.booking_date)} {String(payload.booking_time)})
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('guest-bookings')}
              className="font-semibold text-[#0B192C] hover:text-[#9A7014] whitespace-nowrap inline-flex items-center gap-1"
            >
              <span>View</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        );
      }
    } catch {
      return null;
    }
    return null;
  };

  return (
    <LayoutShell
      mode="guest"
      currentRoute="guest-chat"
      onNavigate={onNavigate}
      breadcrumb="Guest Portal / 24/7 Concierge"
      title="AI Concierge Assistant"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Chat Panel */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col h-[640px]">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#0B192C]">Aurelia Digital Concierge</h2>
              <p className="text-xs text-slate-500">
                Direct room dispatch, live booking verification, and local guidance
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#F8F9FB]">
            {loading && (
              <div className="flex items-center justify-center h-full text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin mr-2" aria-hidden="true" />
                Loading conversation...
              </div>
            )}

            {!loading &&
              messages.map((msg) => {
                const isGuest = msg.sender === 'guest';
                return (
                  <div key={msg.id} className={`flex ${isGuest ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                        isGuest
                          ? 'bg-[#0B192C] text-white'
                          : 'bg-white border border-slate-200 text-[#0F172A]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      {!isGuest && renderActionCard(msg)}
                    </div>
                  </div>
                );
              })}

            {sending && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-500 inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#9A7014]" aria-hidden="true" />
                  <span>Checking availability and preparing response...</span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {error && (
            <div role="alert" className="mx-6 mb-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-white rounded-b-xl flex items-center gap-3">
            <label htmlFor="concierge-input" className="sr-only">
              Message the AI Concierge
            </label>
            <input
              id="concierge-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for towels, book dining, check breakfast hours, or explore nearby..."
              disabled={sending}
              className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B192C] hover:bg-[#132945] text-white text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        </div>

        {/* Quick Prompts Rail */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#0B192C]">Quick Guest Inquiries</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Select a common request below to test natural-language service creation and booking workflows.
          </p>
          <div className="space-y-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => void sendMessage(prompt)}
                className="w-full text-left px-3.5 py-2.5 rounded-lg border border-slate-200 bg-[#F8F9FB] hover:border-[#0B192C] hover:bg-white text-xs font-medium text-[#0F172A] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>
    </LayoutShell>
  );
}
