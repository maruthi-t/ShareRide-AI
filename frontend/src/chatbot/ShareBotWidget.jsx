// frontend/src/chatbot/ShareBotWidget.jsx
//
// Floating assistant rendered on every page (mounted once in App.jsx,
// outside the route tree, so it persists across navigation). Works for
// guests AND logged-in users - the backend's optionalVerifyToken
// middleware (Step 12) is what makes account-aware answers possible
// without requiring login.

import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../context/LanguageContext.jsx';
import { sendMessage, getHistory } from '../services/chatbotService.js';

// One session persists per browser (not per login) so a guest's
// conversation carries over even before/after they log in.
function getOrCreateSessionId() {
  let sessionId = localStorage.getItem('shareride_chat_session');
  if (!sessionId) {
    sessionId = crypto.randomUUID
      ? crypto.randomUUID()
      : `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem('shareride_chat_session', sessionId);
  }
  return sessionId;
}

export default function ShareBotWidget() {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const sessionIdRef = useRef(getOrCreateSessionId());
  const scrollRef = useRef(null);

  // Lets other parts of the app (e.g. the "Chat with AI Assistant"
  // link in Settings > Help & Support) open this widget without
  // needing their own copy of the chat UI or any shared state library.
  useEffect(() => {
    function handleOpenRequest() {
      setOpen(true);
    }
    window.addEventListener('shareride:open-chat', handleOpenRequest);
    return () => window.removeEventListener('shareride:open-chat', handleOpenRequest);
  }, []);

  useEffect(() => {
    if (!open || messages.length > 0) return;
    setLoadingHistory(true);
    getHistory(sessionIdRef.current)
      .then((hist) => setMessages(hist.map((m) => ({ sender: m.sender, text: m.message_text }))))
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    setMessages((prev) => [...prev, { sender: 'USER', text }]);
    setInput('');
    setSending(true);

    try {
      const res = await sendMessage(text, sessionIdRef.current, language);
      setMessages((prev) => [...prev, { sender: 'BOT', text: res.reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, {
        sender: 'BOT',
        text: err.response?.data?.error || 'Sorry, ShareBot is unavailable right now.',
      }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Open ShareBot"
        style={{
          position: 'fixed', bottom: 20, right: 20, zIndex: 100,
          width: 54, height: 54, borderRadius: '50%',
          background: 'var(--navy-800)', border: '1px solid var(--line)',
          fontSize: 22, boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        {open ? '✕' : '🤖'}
      </button>

      {open && (
        <div style={{
          position: 'fixed', bottom: 86, right: 20, zIndex: 100,
          width: 320, maxWidth: 'calc(100vw - 40px)', height: 420,
          background: 'var(--navy-900)', border: '1px solid var(--line)',
          borderRadius: 16, display: 'flex', flexDirection: 'column',
          overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
        }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 18 }}>🤖</span>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700 }}>ShareBot</div>
              <div style={{ fontSize: 10, color: 'var(--paper-dim)' }}>AI Assistant &middot; Online</div>
            </div>
          </div>

          <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {loadingHistory && <p style={{ fontSize: 12, color: 'var(--paper-dim)' }}>Loading conversation...</p>}

            {!loadingHistory && messages.length === 0 && (
              <p style={{ fontSize: 12, color: 'var(--paper-dim)' }}>
                Ask me how matching works, how fares are calculated, how to cancel a ride, or anything else about ShareRide-AI.
              </p>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.sender === 'USER' ? 'flex-end' : 'flex-start',
                  background: m.sender === 'USER' ? 'var(--signal-yellow)' : 'var(--navy-800)',
                  color: m.sender === 'USER' ? 'var(--navy-950)' : 'var(--paper)',
                  padding: '8px 12px', borderRadius: 12, fontSize: 13,
                  maxWidth: '85%', lineHeight: 1.4,
                }}
              >
                {m.text}
              </div>
            ))}

            {sending && (
              <div style={{ alignSelf: 'flex-start', fontSize: 12, color: 'var(--paper-dim)' }}>
                ShareBot is typing...
              </div>
            )}
          </div>

          <form onSubmit={handleSend} style={{ display: 'flex', gap: 6, padding: 10, borderTop: '1px solid var(--line)' }}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message..."
              style={{ flex: 1, fontSize: 13, padding: '8px 10px' }}
              disabled={sending}
            />
            <button
              type="submit"
              className="btn-primary"
              style={{ width: 'auto', padding: '8px 14px', fontSize: 13 }}
              disabled={sending || !input.trim()}
            >
              &rarr;
            </button>
          </form>
        </div>
      )}
    </>
  );
}