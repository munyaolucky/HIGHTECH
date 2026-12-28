import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  X,
  Send,
  ThumbsUp,
  ThumbsDown,
  Languages,
  Sparkles,
} from 'lucide-react';

interface WidgetMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  citations?: string[];
  suggestedLinks?: Array<{ label: string; href: string }>;
  rated?: 'HELPFUL' | 'NOT_HELPFUL';
}

interface PublicConfig {
  enabled: boolean;
  assistantName: string;
  welcomeMessageEn: string;
  welcomeMessageSw: string;
  quickQuestions: string[];
  quickQuestionsSw: string[];
}

export default function AIChatWidget({
  onNavigateToApply,
  onOpenPortalModal,
}: {
  onNavigateToApply?: () => void;
  onOpenPortalModal?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'sw'>('en');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [config, setConfig] = useState<PublicConfig>({
    enabled: true,
    assistantName: 'HIGHTECH AI Assistant',
    welcomeMessageEn:
      'Welcome to HIGHTECH INTERNATIONAL COLLEGE! Ask me about programmes, admissions, or campuses.',
    welcomeMessageSw:
      'Karibu HIGHTECH INTERNATIONAL COLLEGE! Niulize kuhusu kozi, udahili, au kampasi.',
    quickQuestions: [
      'What programmes do you offer?',
      'How do I apply for admission?',
      'What are the intake dates?',
    ],
    quickQuestionsSw: ['Mnatoa kozi gani?', 'Je, ninaombaje udahili?'],
  });
  const [messages, setMessages] = useState<WidgetMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Welcome to HIGHTECH INTERNATIONAL COLLEGE! Ask me about programmes, admissions, or campuses.',
    },
  ]);

  useEffect(() => {
    let active = true;
    fetch('/api/ai-assistant/public/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (!active || !payload?.data) return;
        setConfig(payload.data);
        setMessages([
          {
            id: 'welcome',
            sender: 'assistant',
            text: payload.data.welcomeMessageEn,
          },
        ]);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleSend = async (rawQuery?: string) => {
    const query = (rawQuery ?? input).trim();
    if (!query || sending) return;
    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: query },
    ]);
    setSending(true);
    try {
      const res = await fetch('/api/ai-assistant/public/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, language }),
      });
      const payload = await res.json();
      const text =
        payload?.data?.answer ||
        payload?.error ||
        'I could not process that request right now. Please contact Admissions.';
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text,
          citations: payload?.data?.citations,
          suggestedLinks: payload?.data?.suggestedLinks,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: 'Connection issue. Please try again shortly.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const sendFeedback = async (msgId: string, rating: 'HELPFUL' | 'NOT_HELPFUL') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, rated: rating } : m))
    );
    await fetch('/api/ai-assistant/public/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating }),
    }).catch(() => undefined);
  };

  const quickList = language === 'sw' ? config.quickQuestionsSw : config.quickQuestions;

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Open ${config.assistantName}`}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#153B70] hover:bg-[#0d274d] text-white shadow-xl text-xs font-bold border border-blue-300/30 transition"
        >
          <Sparkles size={16} className="text-amber-300" />
          <span>{config.assistantName}</span>
        </button>
      )}

      {open && (
        <div className="w-[340px] sm:w-[380px] max-w-[92vw] h-[520px] max-h-[82vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
          <div className="bg-[#153B70] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare size={17} className="text-amber-300" />
              <div>
                <div className="text-xs font-bold">{config.assistantName}</div>
                <div className="text-[10px] text-blue-200">
                  HIGHTECH INTERNATIONAL COLLEGE
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLanguage((l) => (l === 'en' ? 'sw' : 'en'))}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold inline-flex items-center gap-1"
                title="Switch Language"
              >
                <Languages size={12} /> {language.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[#153B70] text-white'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-xs'
                  }`}
                >
                  <div>{m.text}</div>
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-1.5 pt-1.5 border-t border-slate-100 text-[10px] text-slate-500">
                      Sources: {m.citations.join(', ')}
                    </div>
                  )}
                  {m.suggestedLinks && m.suggestedLinks.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.suggestedLinks.map((lnk) => (
                        <button
                          key={lnk.href}
                          type="button"
                          onClick={() => {
                            if (lnk.href.includes('apply') && onNavigateToApply) {
                              onNavigateToApply();
                              setOpen(false);
                            } else if (lnk.href.includes('portal') && onOpenPortalModal) {
                              onOpenPortalModal();
                              setOpen(false);
                            }
                          }}
                          className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#153B70] hover:bg-blue-100"
                        >
                          {lnk.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {m.sender === 'assistant' && m.id !== 'welcome' && (
                  <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => void sendFeedback(m.id, 'HELPFUL')}
                      className={`inline-flex items-center gap-0.5 ${
                        m.rated === 'HELPFUL' ? 'text-emerald-700 font-bold' : 'hover:text-slate-800'
                      }`}
                    >
                      <ThumbsUp size={11} /> Helpful
                    </button>
                    <button
                      type="button"
                      onClick={() => void sendFeedback(m.id, 'NOT_HELPFUL')}
                      className={`inline-flex items-center gap-0.5 ${
                        m.rated === 'NOT_HELPFUL' ? 'text-red-600 font-bold' : 'hover:text-slate-800'
                      }`}
                    >
                      <ThumbsDown size={11} /> Not helpful
                    </button>
                  </div>
                )}
              </div>
            ))}

            {messages.length <= 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {quickList.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void handleSend(q)}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[#153B70] hover:bg-blue-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'sw' ? 'Andika swali lako...' : 'Ask about courses, admissions...'
              }
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-[#153B70]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="p-2 rounded-xl bg-[#153B70] text-white hover:bg-[#0d274d] disabled:opacity-50"
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
