import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { ChevronDown, MessageSquare, RotateCcw, SendHorizontal } from 'lucide-react';
import { withoutLinks } from './chatText';

// Portfolio Assistant chat box: a button at the bottom right opens a small window on computers
// and a full-screen window on phones. "Hide" keeps the conversation; "New chat" starts again. Answers come from
// POST /api/chat as server-sent events.
// Every page shows it with one line: <ChatWidget /> (the home page passes `raised` to sit above its "Back to top" button).
// The conversation is kept only in this browser tab (sessionStorage), so it continues on the next page of the site and is
// gone when the tab is closed. The server keeps no conversation.

interface Source {
  title: string;
  url: string;
}

interface Message {
  id: number;
  role: 'user' | 'assistant' | 'notice';
  text: string;
  lang?: 'en' | 'bn';
  sources?: Source[];
  /** The site's own line under a partial answer, for the part of the question it cannot answer. */
  add?: string;
  done?: boolean;
}

type ServerEvent =
  | { type: 'meta'; lang: 'en' | 'bn'; sources: Source[] }
  | { type: 'sources'; sources: Source[] }
  | { type: 'delta'; text: string }
  | { type: 'addendum'; text: string }
  | { type: 'notice'; kind: string; text: string; wait?: number }
  | { type: 'done' };

const SUGGESTIONS = [
  { label: 'Research', question: 'What does he research?' },
  { label: 'Experience', question: 'Where has he worked?' },
  { label: 'How to contact?', question: 'How can I contact him?' }
];

const MAX_QUESTION = 400;
const MAX_HISTORY_TEXT = 1200; // the server keeps no more of an earlier answer than this
const isBengali = (text: string) => /[\u0980-\u09FF]/.test(text);
const SECTION_LABELS: Record<string, string> = {
  top: 'Profile', about: 'About', research: 'Research', experience: 'Experience', work: 'Work', skills: 'Skills', education: 'Education', contact: 'Contact'
};
/** Short name for a source chip: the site section for links to the home page, otherwise the fact's own title. */
function sourceLabel(s: Source): string {
  const hash = s.url.match(/^https:\/\/hredoymesha\.com\/#([a-z-]+)$/)?.[1];
  if (hash && SECTION_LABELS[hash]) return SECTION_LABELS[hash];
  return s.title.replace(/^MD Hredoy Mesha('s)?\s*/, '').split(':')[0].trim() || 'hredoymesha.com';
}
const SITE = 'https://hredoymesha.com/';
const STORE_KEY = 'hm-chat';
const MAX_KEPT = 30;

/** The finished messages kept for this tab. Any problem (private window, blocked storage, bad data) gives an empty chat. */
function loadKept(): Message[] {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    const list = raw ? (JSON.parse(raw) as Message[]) : [];
    return Array.isArray(list)
      ? list
          .filter((m) => m && typeof m.text === 'string' && m.text && ['user', 'assistant', 'notice'].includes(m.role))
          .slice(-MAX_KEPT)
          .map((m, i) => ({ ...m, id: i + 1, done: true }))
      : [];
  } catch {
    return [];
  }
}

function keep(messages: Message[]) {
  try {
    const done = messages.filter((m) => m.role !== 'assistant' || m.done).slice(-MAX_KEPT).map((m) => ({ ...m, text: m.text.slice(0, 3000) }));
    if (done.length) sessionStorage.setItem(STORE_KEY, JSON.stringify(done));
    else sessionStorage.removeItem(STORE_KEY);
  } catch {
    // storage may be full or blocked: the chat still works, it just is not kept
  }
}

const isPhone = () => window.matchMedia('(max-width: 639px)').matches;

export function ChatWidget({ raised = false }: { raised?: boolean }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(loadKept);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [announce, setAnnounce] = useState('');
  const nextId = useRef(messages.length + 1);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pushedState = useRef(false);
  const wasOpen = useRef(false);

  const waiting = waitUntil > now;
  const secondsLeft = Math.ceil((waitUntil - now) / 1000);

  // Countdown after "please slow down": the send button comes back by itself.
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  // Keep the finished conversation for this tab, so it continues on the other pages of the site.
  useEffect(() => keep(messages), [messages]);

  // When the window is hidden, the keyboard focus goes back to the button that opens it.
  useEffect(() => {
    if (wasOpen.current && !open) launcherRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // Keep the newest message in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, open]);

  // On phones the window covers the page, so the phone's Back button hides it instead of leaving the site.
  useEffect(() => {
    const onPop = () => {
      if (pushedState.current) {
        pushedState.current = false;
        setOpen(false);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Escape hides the window even when the focus has left it (for example after a chip button was disabled).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) hide();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // While the full-screen window is open on a phone, the page behind it does not scroll.
  useEffect(() => {
    if (!open || !isPhone()) return;
    document.documentElement.classList.add('chat-open');
    return () => document.documentElement.classList.remove('chat-open');
  }, [open]);

  const show = () => {
    setOpen(true);
    if (isPhone() && !pushedState.current) {
      history.pushState({ chat: true }, '');
      pushedState.current = true;
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const hide = () => {
    setOpen(false);
    if (pushedState.current) {
      pushedState.current = false;
      history.back();
    }
  };

  /** A source button for a page of this site. On phones the full-screen window closes first, then the page scrolls there. */
  const goToSection = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!isPhone()) return; // the small window does not hide the page: let the link work as usual
    e.preventDefault();
    pushedState.current = false; // the history entry made for the window becomes the section's address
    if (href.split('#')[0] !== window.location.pathname) {
      window.location.replace(href); // the source is on another page of the site
      return;
    }
    history.replaceState(null, '', href);
    setOpen(false);
    const id = href.split('#')[1];
    // Wait until the window is gone and the page can scroll again.
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60);
  };

  const newChat = () => {
    abortRef.current?.abort();
    setMessages([]);
    setBusy(false);
    setInput('');
    setAnnounce('New chat started.');
    inputRef.current?.focus();
  };

  const update = (id: number, change: (m: Message) => Message) => setMessages((list) => list.map((m) => (m.id === id ? change(m) : m)));

  async function ask(question: string) {
    const q = question.replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION);
    if (!q || busy || waiting) return;
    const history = messages
      .filter((m) => m.role !== 'notice')
      .reduce<{ q: string; a: string }[]>((pairs, m, i, all) => {
        if (m.role === 'user' && all[i + 1]?.role === 'assistant') pairs.push({ q: m.text.slice(0, MAX_QUESTION), a: all[i + 1].text.slice(0, MAX_HISTORY_TEXT) });
        return pairs;
      }, [])
      .slice(-2);
    // The visitor's question just before this one, answered or not: only for the daily e-mail, never for the AI.
    const previous = ([...messages].reverse().find((m) => m.role === 'user')?.text ?? '').slice(0, MAX_QUESTION);
    const userId = nextId.current++;
    const answerId = nextId.current++;
    setMessages((list) => [...list, { id: userId, role: 'user', text: q }, { id: answerId, role: 'assistant', text: '', lang: isBengali(q) ? 'bn' : 'en' }]);
    setInput('');
    setBusy(true);
    setAnnounce('');
    inputRef.current?.focus(); // after a chip, typing can go on straight away
    const stop = new AbortController();
    abortRef.current = stop;
    let gotText = false;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, history, previous }),
        signal: stop.signal
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'The assistant is not available right now.');
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let cut: number;
        while ((cut = buffer.indexOf('\n\n')) >= 0) {
          const line = buffer.slice(0, cut).trim();
          buffer = buffer.slice(cut + 2);
          if (!line.startsWith('data:')) continue;
          const event = JSON.parse(line.slice(5)) as ServerEvent;
          if (event.type === 'meta') update(answerId, (m) => ({ ...m, lang: event.lang, sources: event.sources }));
          else if (event.type === 'sources') update(answerId, (m) => ({ ...m, sources: event.sources }));
          else if (event.type === 'delta') {
            gotText = true;
            update(answerId, (m) => ({ ...m, text: m.text + event.text }));
          } else if (event.type === 'addendum') {
            update(answerId, (m) => ({ ...m, add: event.text }));
          } else if (event.type === 'notice') {
            update(answerId, (m) => ({ ...m, role: 'notice', text: event.text, sources: [] }));
            setAnnounce(event.text);
            if (event.kind === 'minute' && event.wait) {
              setNow(Date.now());
              setWaitUntil(Date.now() + event.wait * 1000);
            }
          }
        }
      }
    } catch (err) {
      if (stop.signal.aborted) return;
      const text = (err as Error).message || 'Something went wrong. Please try again later.';
      update(answerId, (m) => (gotText ? m : { ...m, role: 'notice', text, sources: [] }));
      setAnnounce(text);
    } finally {
      if (abortRef.current === stop) {
        abortRef.current = null;
        setBusy(false);
        update(answerId, (m) => ({ ...m, done: true }));
        if (gotText) setAnnounce('Answer finished.');
      }
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault(); // handled here; the page-wide Escape listener skips it
      hide();
      return;
    }
    // On phones the window covers the page, so Tab stays inside it instead of moving to hidden links behind it.
    if (e.key === 'Tab' && isPhone()) {
      const items = [...e.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input')];
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <>
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          className={`chat-launch${raised ? ' chat-launch--raised' : ''}`}
          aria-haspopup="dialog"
          aria-expanded={false}
          aria-label="Ask AI about my work"
          onClick={show}
        >
          <MessageSquare aria-hidden="true" />
          <span className="chat-launch-long" aria-hidden="true">Ask AI about my work</span>
          <span className="chat-launch-short" aria-hidden="true">Ask AI</span>
        </button>
      )}

      {open && (
        <div className="chat-win" role="dialog" aria-label="Portfolio Assistant" aria-modal={isPhone() ? true : undefined} onKeyDown={onKeyDown}>
          <div className="chat-head">
            <div className="chat-head-text">
              <h2 className="chat-title">Portfolio Assistant</h2>
              <p className="chat-note">AI answers from this site only. It can make mistakes, so check the source links.</p>
            </div>
            <button type="button" className="chat-icon-btn" aria-label="New chat" title="New chat" onClick={newChat}>
              <RotateCcw aria-hidden="true" />
            </button>
            <button type="button" className="chat-icon-btn" aria-label="Hide chat" title="Hide chat" onClick={hide}>
              <ChevronDown aria-hidden="true" />
            </button>
          </div>

          <div className="chat-body" ref={listRef}>
            {messages.map((m) =>
              m.role === 'user' ? (
                <p key={m.id} className="chat-q" lang={isBengali(m.text) ? 'bn' : 'en'}>
                  {m.text}
                </p>
              ) : m.role === 'notice' ? (
                <p key={m.id} className="chat-notice" lang={isBengali(m.text) ? 'bn' : 'en'}>
                  {m.text}
                </p>
              ) : (
                <div key={m.id} className="chat-a" lang={m.lang}>
                  {m.text ? <p className="chat-a-text">{withoutLinks(m.text)}</p> : <p className="chat-typing" aria-label="Writing an answer"><span /><span /><span /></p>}
                  {m.text && m.add && <p className="chat-a-add">{m.add}</p>}
                  {m.done && m.text && !!m.sources?.length && (
                    <p className="chat-sources">
                      {m.sources.map((s) => {
                        const external = !s.url.startsWith(SITE);
                        return (
                          <a
                            key={s.url}
                            className="chat-src"
                            href={external ? s.url : s.url.slice(SITE.length - 1)}
                            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : { onClick: (e: MouseEvent<HTMLAnchorElement>) => goToSection(e, s.url.slice(SITE.length - 1)) })}
                          >
                            {m.lang === 'bn' ? 'সূত্র' : 'Source'}: {sourceLabel(s)}
                            {external && <span className="sr-only"> (opens in a new tab)</span>}
                          </a>
                        );
                      })}
                    </p>
                  )}
                </div>
              )
            )}
          </div>

          <div className="chat-chips">
            {SUGGESTIONS.map((s) => (
              <button key={s.label} type="button" className="chat-chip" disabled={busy || waiting} onClick={() => void ask(s.question)}>
                {s.label}
              </button>
            ))}
          </div>

          <form className="chat-form" onSubmit={onSubmit}>
            <label htmlFor="chat-input" className="sr-only">
              Your question
            </label>
            <input
              id="chat-input"
              ref={inputRef}
              className="chat-input"
              type="text"
              value={input}
              maxLength={MAX_QUESTION}
              autoComplete="off"
              placeholder="Ask a question… / প্রশ্ন লিখুন…"
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              className="chat-send"
              disabled={busy || waiting || !input.trim()}
              aria-label={waiting ? `Send (available in ${secondsLeft} seconds)` : 'Send'}
            >
              {waiting ? <span className="chat-send-count">{secondsLeft}</span> : <SendHorizontal aria-hidden="true" />}
            </button>
          </form>
          <p className="sr-only" role="status" aria-live="polite">
            {announce}
          </p>
        </div>
      )}
    </>
  );
}
