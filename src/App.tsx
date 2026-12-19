import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import {
  Sun,
  Moon,
  Menu,
  X,
  ArrowRight,
  ArrowUp,
  Download,
  Copy,
  Check,
  ExternalLink,
  MapPin,
  BookOpen,
  Briefcase,
  Award,
  GraduationCap
} from 'lucide-react';
import { siteData, type WorkItem } from './data/siteData';
import { HelsinkiDhakaNetworkCanvas } from './components/HelsinkiDhakaNetwork';
import { ContactSection } from './components/ContactSection';
import { CareerTimeline } from './components/CareerTimeline';
import { CiteCraftPanel } from './components/CiteCraftPanel';
import { SkipLink, SkipTarget } from './components/SkipLink';
import { WorkStatus, hoursAhead } from './components/WorkStatus';
import { CvRequestForm } from './components/CvRequestForm';
import { rememberScroll } from './components/scrollMemory';
import { buildVCard } from './components/vcard';
/** "UTC+3" style label for a time zone, correct in summer and winter. */
function utcLabel(timeZone: string): string {
  const part = new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'shortOffset' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName');
  return (part?.value ?? '').replace('GMT', 'UTC') || 'UTC';
}

// The Living Globe section. Set to false to hide it; it is loaded lazily, so it costs nothing while hidden.
const SHOW_LIVING_GLOBE = true;
/** On phones the job details start closed and open with a tap; from tablet width up they are always shown. */
function Collapsible({ id, children }: { id: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`xp-collapsible${open ? ' is-open' : ''}`}>
      <button type="button" className="xp-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide details' : 'Show details'}
      </button>
      <div id={id} className="xp-collapsible-body">
        {children}
      </div>
    </div>
  );
}

/** The picture box of a Selected Work card: the image, or a muted looping video when the card has one (the poster only if the visitor prefers reduced motion). */
function WorkMedia({ item }: { item: WorkItem }) {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const mediaClass = 'w-full h-full object-cover object-top transform-gpu backface-hidden [image-rendering:auto] group-hover:scale-[1.02] transition-transform duration-300';
  if (item.video && !reduced) {
    return (
      <video className={mediaClass} autoPlay muted loop playsInline preload="metadata" poster={item.video.poster} aria-label={item.imgAlt}>
        {item.video.webm && <source src={item.video.webm} type="video/webm" />}
        <source src={item.video.mp4} type="video/mp4" />
      </video>
    );
  }
  return <img src={item.video ? item.video.poster : item.img} alt={item.imgAlt} className={mediaClass} loading="lazy" decoding="async" />;
}

const LivingGlobe = lazy(() => import('./components/LivingGlobe/LivingGlobe').then((m) => ({ default: m.LivingGlobe })));

export default function App() {
  // Start from the theme the page already has (set before first paint by index.html), so the hero painting is drawn once, in the right mood
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showToTop, setShowToTop] = useState(false);
  // "Request a CV by form" open or closed, and how far the hero's left column slides down while it is open (wide screens only)
  const [cvFormOpen, setCvFormOpen] = useState(false);
  const [heroShift, setHeroShift] = useState(0);
  const heroLeftRef = useRef<HTMLDivElement>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [contactTab, setContactTab] = useState<'direct' | 'anonymous'>('direct');
  const [currentTime, setCurrentTime] = useState<{ helsinki: string; dhaka: string }>({
    helsinki: '--:--',
    dhaka: '--:--'
  });

  // Language of the introduction (hero + About). Kept only in this browser; nothing is sent anywhere.
  const [introLang, setIntroLang] = useState<'en' | 'bn'>(() => {
    try {
      return localStorage.getItem('hm-lang') === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });
  const [introAnnounce, setIntroAnnounce] = useState('');
  const chooseIntroLang = (next: 'en' | 'bn') => {
    setIntroLang(next);
    setIntroAnnounce(next === 'bn' ? siteData.introBn.announce : 'Introduction shown in English.');
    try {
      localStorage.setItem('hm-lang', next);
    } catch {
      // Ignored in restricted environments
    }
  };
  const bn = introLang === 'bn';
  const intro = {
    lead: bn ? siteData.introBn.headline.lead : siteData.profile.headline.lead,
    em: bn ? siteData.introBn.headline.em : siteData.profile.headline.em,
    summary: bn ? siteData.introBn.summary : [siteData.profile.summary],
    availability: bn ? siteData.introBn.availability : siteData.profile.availability,
    about: bn ? siteData.introBn.aboutParagraphs : siteData.about.paragraphs
  };
  const bnAttr = bn ? { lang: 'bn' as const } : {};

  const handleOpenAnonymous = () => {
    setContactTab('anonymous');
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Theme from the html attribute or localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('theme') as 'light' | 'dark' | null;
      if (saved) {
        setTheme(saved);
        document.documentElement.setAttribute('data-theme', saved);
      } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const initial = prefersDark ? 'dark' : 'light';
        setTheme(initial);
        document.documentElement.setAttribute('data-theme', initial);
      }
    } catch {
      setTheme('light');
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Ignored in restricted environments
    }
  };

  // Dual live clocks
  useEffect(() => {
    const updateClocks = () => {
      const now = new Date();
      try {
        const helsinki = new Intl.DateTimeFormat('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          timeZone: 'Europe/Helsinki'
        }).format(now);

        const dhaka = new Intl.DateTimeFormat('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          timeZone: 'Asia/Dhaka'
        }).format(now);

        setCurrentTime({ helsinki, dhaka });
      } catch {
        const fallback = now.toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit'
        });
        setCurrentTime({ helsinki: fallback, dhaka: fallback });
      }
    };

    updateClocks();
    const interval = setInterval(updateClocks, 1000);
    return () => clearInterval(interval);
  }, []);

  // A link such as /#work cannot be followed by the browser alone: the sections only exist once this page has been drawn.
  // So the page moves to the section itself, and once more after images and fonts have settled, unless the visitor has already moved.
  useEffect(() => {
    let id = '';
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    if (!id || id === 'top') return;
    // On a reload or when coming back with the Back button, the browser restores the old position itself; leave that alone.
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (navigation && navigation.type !== 'navigate') return;
    let started = false;
    let visitorMoved = false;
    const jump = () => {
      const target = document.getElementById(id);
      if (!target || visitorMoved) return;
      // The first jump only happens from the top of the page; later ones follow the section while the layout settles.
      if (!started && window.scrollY > 2) return;
      started = true;
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
    };
    const stop = () => {
      visitorMoved = true;
    };
    const stopEvents = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
    stopEvents.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    jump();
    // Images, fonts and the lazily loaded globe change the page height for a moment after it is drawn.
    const resizeWatch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(jump);
    resizeWatch?.observe(document.documentElement);
    const settle = window.setTimeout(() => resizeWatch?.disconnect(), 4000);
    return () => {
      stopEvents.forEach((name) => window.removeEventListener(name, stop));
      resizeWatch?.disconnect();
      window.clearTimeout(settle);
    };
  }, []);

  // On wide screens the open CV form makes the right column much taller than the left one. While it is open, the left
  // column slides down so it sits in the middle of the row, with equal space above and below; it slides back when the form closes.
  // Phones and tablets show the two columns one under the other, so nothing moves there.
  useEffect(() => {
    const left = heroLeftRef.current;
    const row = left?.parentElement;
    if (!cvFormOpen || !left || !row) {
      setHeroShift(0);
      return;
    }
    const wide = window.matchMedia('(min-width: 64rem)');
    const measure = () => {
      if (!wide.matches) {
        setHeroShift(0);
        return;
      }
      const room = row.getBoundingClientRect().height - left.offsetHeight;
      setHeroShift(Math.max(0, Math.round(room / 2)));
    };
    measure();
    const resizeWatch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resizeWatch?.observe(row);
    wide.addEventListener('change', measure);
    return () => {
      resizeWatch?.disconnect();
      wide.removeEventListener('change', measure);
    };
  }, [cvFormOpen]);

  // After a reload or the Back button the page opens where the visitor was, not at the top
  useEffect(() => rememberScroll(), []);

  // Escape closes the phone menu and puts the keyboard focus back on its button
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [mobileMenuOpen]);

  // Scroll listener for progress bar and back-to-top
  useEffect(() => {
    const handleScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total > 0) {
        setScrollProgress(window.scrollY / total);
      }
      setShowToTop(window.scrollY > 600);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // Copy email handler
  const handleCopyEmail = async () => {
    const email = siteData.profile.links.email;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(email);
      } else {
        const ta = document.createElement('textarea');
        ta.value = email;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopiedEmail(true);
      showToast(`Email copied: ${email}`);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      showToast(email);
    }
  };

  // Save Contact Card (vCard generator)
  const handleDownloadVCard = () => {
    const p = siteData.profile;
    const l = p.links;
    const vcf = buildVCard({ name: p.name, role: p.role, email: l.email, linkedin: l.linkedin, github: l.github, orcid: l.orcid });

    const blob = new Blob([vcf], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MD-Hredoy-Mesha.vcf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Contact card (vCard) downloaded');
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col selection:bg-[var(--accent-soft)] selection:text-[var(--accent)]">
      <SkipLink />

      {/* Scroll Progress Bar */}
      <div
        className="fixed top-0 left-0 h-[3px] bg-[var(--accent)] z-50 transition-all duration-75"
        style={{ width: `${Math.min(100, Math.max(0, scrollProgress * 100))}%` }}
        aria-hidden="true"
      />

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[var(--bg)]/90 backdrop-blur-md border-b border-[var(--line)]">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-3 gap-y-1 min-h-16 py-1">
          <a href="#top" className="max-w-full text-xl font-bold tracking-tight">
            Hredoy <span className="text-[var(--accent)]">Mesha</span>
          </a>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            <a
              href="#about"
              className="px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--panel-2)] rounded-md transition-colors"
            >
              About
            </a>
            <a
              href="#research"
              className="px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--panel-2)] rounded-md transition-colors"
            >
              Research
            </a>
            <a
              href="#experience"
              className="px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--panel-2)] rounded-md transition-colors"
            >
              Experience
            </a>
            <a
              href="#work"
              className="px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--panel-2)] rounded-md transition-colors"
            >
              Work
            </a>
            <a
              href="#skills"
              className="px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--panel-2)] rounded-md transition-colors"
            >
              Skills
            </a>
            <a
              href="#education"
              className="px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--panel-2)] rounded-md transition-colors"
            >
              Education
            </a>
            <a
              href="#contact"
              className="px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--panel-2)] rounded-md transition-colors"
            >
              Contact
            </a>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenAnonymous}
              type="button"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--line-strong)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--ink)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              <span>Anonymous Note</span>
            </button>

            <button
              onClick={toggleTheme}
              type="button"
              className="w-[min(2.25rem,36px)] h-[min(2.25rem,36px)] flex items-center justify-center rounded-lg border border-[var(--line-strong)] text-[var(--ink)] hover:bg-[var(--panel-2)] transition-colors"
              aria-label="Toggle dark/light theme"
            >
              {theme === 'dark' ? <Sun className="w-[min(1rem,16px)] h-[min(1rem,16px)]" /> : <Moon className="w-[min(1rem,16px)] h-[min(1rem,16px)]" />}
            </button>

            <button
              ref={menuButtonRef}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              type="button"
              className="lg:hidden w-[min(2.25rem,36px)] h-[min(2.25rem,36px)] flex items-center justify-center rounded-lg border border-[var(--line-strong)] text-[var(--ink)] hover:bg-[var(--panel-2)] transition-colors"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-[min(1rem,16px)] h-[min(1rem,16px)]" /> : <Menu className="w-[min(1rem,16px)] h-[min(1rem,16px)]" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <nav aria-label="Menu" className="mobile-menu lg:hidden border-b border-[var(--line)] bg-[var(--bg)] px-5 py-3 grid grid-cols-2 min-[480px]:grid-cols-4 gap-x-4 gap-y-0">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                handleOpenAnonymous();
              }}
              type="button"
              className="col-span-full text-left py-2 text-sm font-semibold text-[var(--accent)] border-b border-[var(--line)] mb-1"
            >
              🔒 Send Anonymous Note
            </button>
            {[
              ['About', '#about'],
              ['Research', '#research'],
              ['Experience', '#experience'],
              ['Work', '#work'],
              ['Skills', '#skills'],
              ['Education', '#education'],
              ['Contact', '#contact']
            ].map(([label, href]) => (
              <a
                key={label}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-base font-medium text-[var(--muted)] hover:text-[var(--ink)] border-b border-[var(--line)]"
              >
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main id="top" className="flex-1">
        <SkipTarget />
        {/* HERO SECTION */}
        <section className="pt-12 md:pt-20 pb-12">
          <div className="wrap grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:gap-x-[min(3rem,5.25%)] items-start">
            {/* Hero Left Content (7 cols) */}
            <div ref={heroLeftRef} className="hero-left lg:col-span-7 flex flex-col" style={{ top: heroShift }}>
              {/* Language of the introduction */}
              <div className="lang-switch" role="group" aria-label="Introduction language: English or Bengali">
                <span className="lang-label" aria-hidden="true">Intro</span>
                <button type="button" className="lang-btn" lang="en" aria-pressed={!bn} onClick={() => chooseIntroLang('en')}>
                  English
                </button>
                <button type="button" className="lang-btn" lang="bn" aria-label="বাংলা (Bengali)" aria-pressed={bn} onClick={() => chooseIntroLang('bn')}>
                  বাংলা
                </button>
                <span className="sr-only" role="status" aria-live="polite">{introAnnounce}</span>
              </div>

              {/* Profile Kicker */}
              <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--muted)] mb-5 font-[var(--ui)]">
                <span className="font-semibold text-[var(--ink)]">{siteData.profile.name}</span>
                <span className="text-[var(--accent)] font-bold">/</span>
                <span>{siteData.profile.bases.join(' · ')}</span>
              </div>

              {/* Role line */}
              <p className="hero-role">{siteData.profile.role}</p>

              {/* Main Headline */}
              <h1 className="text-[1.65rem] sm:text-4xl md:text-5xl font-bold tracking-tight text-[var(--ink)] leading-[1.12]">
                {intro.lead}{' '}
                <span className="text-[var(--accent)] block sm:inline">
                  {intro.em}
                </span>
              </h1>

              {/* Lead Summary */}
              {intro.summary.map((para, i) => (
                <p key={i} {...bnAttr} className="intro-summary mt-5 sm:mt-6 text-base sm:text-xl text-[var(--muted)] leading-relaxed max-w-2xl font-[var(--body)]">
                  {para}
                </p>
              ))}

              {/* Action Buttons */}
              <div className="mt-8 flex flex-wrap gap-4 font-[var(--ui)]">
                <a
                  href="#work"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-ink)] text-[var(--on-accent)] text-sm font-semibold transition-colors shadow-sm"
                >
                  See the work
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#contact"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-[var(--line-strong)] hover:border-[var(--accent)] text-[var(--ink)] hover:text-[var(--accent)] text-sm font-semibold transition-colors"
                >
                  Get in touch
                </a>
              </div>
              <button type="button" onClick={handleOpenAnonymous} className="hero-anon-link hero-cta">
                Prefer to stay anonymous? Send a note
              </button>
            </div>

            {/* Hero Right Visuals & Info Panel (5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-4 lg:mt-[3.4rem]">
              {/* Hero artwork, painted by code: Night Mode = dusk scene, Day Mode = late-afternoon scene */}
              <div className="flex flex-col gap-2">
                <HelsinkiDhakaNetworkCanvas theme={theme} />
              </div>

              {/* Live Info Card */}
              <aside className="print-hide border border-[var(--line)] rounded-2xl bg-[var(--panel)] px-5 py-4 shadow-sm">
                {/* Clocks */}
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-4 pb-3 border-b border-[var(--line)]">
                  <div className="min-w-0 text-center [container-type:inline-size]">
                    <span className="block font-[var(--display)] leading-8 [font-size:min(1.5rem,calc(100cqi/3.9))] font-bold tabular-nums text-[var(--ink)]">
                      {currentTime.helsinki}
                    </span>
                    <span className="text-xs uppercase tracking-widest text-[var(--faint)] font-[var(--ui)]">
                      Helsinki
                    </span>
                    <WorkStatus tz="Europe/Helsinki" />
                  </div>
                  <div className="min-w-0 text-center border-l border-[var(--line)] pl-4 [container-type:inline-size]">
                    <span className="block font-[var(--display)] leading-8 [font-size:min(1.5rem,calc(100cqi/3.9))] font-bold tabular-nums text-[var(--ink)]">
                      {currentTime.dhaka}
                    </span>
                    <span className="text-xs uppercase tracking-widest text-[var(--faint)] font-[var(--ui)]">
                      Dhaka
                    </span>
                    <WorkStatus tz="Asia/Dhaka" />
                  </div>
                </div>

                <p className="time-gap">Dhaka is {hoursAhead()} hours ahead of Helsinki.</p>

                {/* Availability status: a separate message, set apart from the clocks */}
                <div className="availability-block">
                  <p className="text-xs text-center text-[var(--muted)] leading-relaxed font-[var(--ui)]">
                    {intro.availability}
                  </p>
                </div>

                {/* Social links */}
                <div className="flex flex-wrap justify-center gap-4 text-sm mt-3 font-[var(--ui)]">
                  <a
                    href={siteData.profile.links.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="lnk lnk-target font-medium"
                  >
                    LinkedIn
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <a
                    href={siteData.profile.links.github}
                    target="_blank"
                    rel="noreferrer"
                    className="lnk lnk-target font-medium"
                  >
                    GitHub
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <a
                    href={siteData.profile.links.orcid}
                    target="_blank"
                    rel="noreferrer"
                    className="lnk lnk-target font-medium"
                  >
                    ORCID
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </div>

                {/* "Request a CV by form". The Google Drive CV buttons are in the footer. */}
                <div className="mt-3 pt-3 border-t border-[var(--line)] flex flex-col items-center gap-1.5">
                  <CvRequestForm cvLabels={siteData.profile.cv.map((c) => c.label)} email={siteData.profile.links.email} onToggle={setCvFormOpen} />
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* PILLARS BAND */}
        <section className="border-y border-[var(--line)] bg-[var(--panel)] py-8">
          <div className="wrap">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5">
              {siteData.pillars.map((pillar) => (
                <div key={pillar.title} className="pillar-card flex flex-col">
                  <h3 className="pillar-title font-bold text-[var(--ink)] mb-2">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[var(--muted)] font-[var(--ui)] leading-relaxed">
                    {pillar.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ABOUT SECTION */}
        <section id="about" className="py-16 md:py-24 border-b border-[var(--line)]">
          <div className="wrap">
            <div className="mb-10">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold">About</h2>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 lg:gap-x-[min(4rem,7%)]">
              {/* Bio Prose (7 cols) */}
              <div className="about-prose lg:col-span-7">
                {intro.about.map((para, i) => (
                  <p
                    key={i}
                    {...bnAttr}
                    className="text-base sm:text-[19px] leading-[1.85] text-[var(--ink)]"
                  >
                    {para}
                  </p>
                ))}
              </div>

              {/* Research Interests (5 cols) */}
              <div className="lg:col-span-5 bg-[var(--panel)] border border-[var(--line)] rounded-2xl p-6">
                <h3 className="research-interests-title text-sm uppercase tracking-widest text-[var(--ink)] mb-4">
                  Research Interests
                </h3>
                <ul className="space-y-3 font-[var(--body)]">
                  {siteData.about.interests.map((interest, i) => (
                    <li
                      key={i}
                      className="text-base text-[var(--ink)] flex items-start gap-2.5 pb-2.5 border-b border-[var(--line)] last:border-0 last:pb-0"
                    >
                      <span aria-hidden="true" className="mt-[0.6em] w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                      <span>{interest}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* RESEARCH & PUBLICATIONS SECTION */}
        <section id="research" className="py-16 md:py-24 border-b border-[var(--line)]">
          <div className="wrap">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(290px,3fr)] gap-8 items-start">
              <div className="min-w-0">
                <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <h2 className="text-3xl md:text-4xl font-bold">Publications &amp; Research</h2>
                  </div>
                </div>

                {/* Academic Publication Cards Stack */}
                <div className="grid grid-cols-1 gap-6">
                  {siteData.publications.map((pub, idx) => (
                    <article
                      key={idx}
                      className="border border-[var(--line)] rounded-2xl bg-[var(--panel)] px-5 py-4 sm:px-6 sm:py-5 md:px-7 hover:border-[var(--line-strong)] transition-colors duration-200 shadow-sm flex flex-col justify-between group not-italic"
                    >
                      <div>
                        {/* Metadata Header Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 mb-4 border-b border-[var(--line)] not-italic">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-[var(--ui)] not-italic">
                            <span className="font-semibold uppercase tracking-wider text-[var(--accent)] not-italic">
                              {pub.type}
                            </span>
                            <span className="text-[var(--faint)]">·</span>
                            <span className="text-[var(--muted)] not-italic">{pub.year}</span>
                          </div>
                          {pub.doi ? (
                            <span className="max-w-full break-all text-xs text-[var(--muted)] bg-[var(--panel-2)] px-2.5 py-1 rounded-md border border-[var(--line)] not-italic">
                              DOI: {pub.doi}
                            </span>
                          ) : (
                            <span className="text-xs font-[var(--ui)] text-[var(--faint)] not-italic">
                              Manuscript / Article
                            </span>
                          )}
                        </div>

                        <div className="pub-box">
                        {/* Title Zone */}
                        <h3 className="text-lg sm:text-xl font-bold text-[var(--ink)] leading-snug not-italic">
                          {pub.bilingualTitle ? (
                            <div className="not-italic">
                              {pub.link ? (
                                <a
                                  href={pub.link}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-start gap-2 group-hover:text-[var(--accent)] transition-colors not-italic"
                                >
                                  <span
                                    lang="bn"
                                    className="font-['Noto_Sans_Bengali'] font-medium text-base sm:text-lg leading-[1.45] text-[var(--ink)] block not-italic"
                                  >
                                    {pub.bilingualTitle.bn}
                                  </span>
                                  <span className="sr-only"> (opens in a new tab)</span>
                                </a>
                              ) : (
                                <span
                                  lang="bn"
                                  className="font-['Noto_Sans_Bengali'] font-medium text-base sm:text-lg leading-[1.45] text-[var(--ink)] block not-italic"
                                >
                                  {pub.bilingualTitle.bn}
                                </span>
                              )}
                              <div className="mt-1.5 text-xs sm:text-sm not-italic text-[var(--muted)] flex items-baseline gap-2">
                                <span className="text-[11px] uppercase tracking-widest text-[var(--faint)] font-semibold shrink-0 not-italic">
                                  EN:
                                </span>
                                <span className="not-italic font-normal pub-title-font">{pub.bilingualTitle.en}</span>
                              </div>
                            </div>
                          ) : pub.link ? (
                            <a
                              href={pub.link}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-start gap-2 group-hover:text-[var(--accent)] transition-colors not-italic"
                            >
                              <span className="not-italic">{pub.title}</span>
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                          ) : (
                            <span className="not-italic">{pub.title}</span>
                          )}
                        </h3>

                        {/* Summary / Abstract */}
                        <p className="mt-3.5 text-base text-[var(--ink)] opacity-90 leading-relaxed font-[var(--body)] text-justify-body not-italic">
                          {pub.desc}
                        </p>
                        </div>
                      </div>

                      {/* Abstract toggle and "Open Publication" share one row: the button sits on the right of the
                          toggle, and the opened abstract uses the full width below it (see .pub-actions). */}
                      {(pub.abstract || pub.link) && (
                        <div className={`pub-actions not-italic${pub.abstract ? ' has-abstract' : ''}`}>
                          {pub.abstract && (
                            <details className="pub-abstract">
                              <summary>{pub.abstractLabel ?? 'Working abstract'}</summary>
                              <p lang={pub.abstractLang} className="pub-abstract-text">{pub.abstract}</p>
                              <p className="pub-abstract-note">{pub.abstractNote ?? 'Working abstract. This paper is not published yet, and the details may change.'}</p>
                            </details>
                          )}
                          {pub.link && (
                            <a href={pub.link} target="_blank" rel="noreferrer" className="pub-open-btn not-italic">
                              <span className="not-italic">Open Publication</span>
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                          )}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </div>
              <div className="lg:mt-20"><CiteCraftPanel /></div>
            </div>
          </div>
        </section>

        {/* EXPERIENCE SECTION */}
        <section id="experience" className="py-16 md:py-24 border-b border-[var(--line)]">
          <div className="wrap">
            <div className="mb-10">
              <h2 className="text-3xl md:text-4xl font-bold">Experience</h2>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,70fr)_minmax(0,30fr)] gap-8 items-start">
            <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
              {siteData.experience.map((xp, idx) => (
                <div
                  key={idx}
                  className="py-8 grid grid-cols-1 md:grid-cols-[8.5rem_minmax(0,1fr)] gap-3 md:gap-8"
                >
                  <div className="font-[var(--ui)]">
                    <span className="text-sm font-semibold text-[var(--muted)] block">
                      {xp.when}
                    </span>
                    <span className="text-xs text-[var(--faint)] block mt-0.5">
                      {xp.place}
                    </span>
                  </div>
                  <div className="xp-main min-w-0 flex flex-col">
                    <h3 className="xp-title font-bold text-[var(--ink)]">
                      {xp.role}{' '}
                      <span className="text-[var(--accent)] font-normal">
                        — {xp.org}
                      </span>
                    </h3>
                    {xp.impact && (
                      <p className="xp-impact mt-2 text-[var(--ink)] font-medium">
                        {xp.impact}
                      </p>
                    )}
                    <Collapsible id={`xp-details-${idx}`}>
                    <ul className="mt-3 space-y-2 font-[var(--ui)] text-sm text-[var(--muted)]">
                      {xp.points.map((pt, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2.5">
                          <span aria-hidden="true" className="mt-[0.55em] w-1.5 h-1.5 rounded-full bg-[var(--accent)] opacity-70 shrink-0" />
                          <span className="text-justify-body min-w-0">{pt}</span>
                        </li>
                      ))}
                    </ul>
                    </Collapsible>
                  </div>
                </div>
              ))}
              {siteData.personalExperience.map((pe) => (
                <div key={pe.title} className="py-8 grid grid-cols-1 md:grid-cols-[8.5rem_minmax(0,1fr)] gap-3 md:gap-8">
                  <div className="font-[var(--ui)]">
                    <span className="personal-tag">Personal experience</span>
                  </div>
                  <div className="xp-main min-w-0 flex flex-col">
                    <h3 className="xp-title font-bold text-[var(--ink)]">{pe.title}</h3>
                    <Collapsible id={`pe-details-${pe.title.length}`}>
                    <ul className="mt-3 space-y-2 font-[var(--ui)] text-sm text-[var(--muted)]">
                      {pe.points.map((pt, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span aria-hidden="true" className="mt-[0.55em] w-1.5 h-1.5 rounded-full bg-[var(--accent)] opacity-70 shrink-0" />
                          <span className="text-justify-body min-w-0">{pt}</span>
                        </li>
                      ))}
                    </ul>
                    </Collapsible>
                  </div>
                </div>
              ))}
            </div>
            <CareerTimeline />
            </div>
          </div>
        </section>

        {/* SELECTED WORK SECTION */}
        <section id="work" className="py-16 md:py-24 border-b border-[var(--line)]">
          <div className="wrap">
            <div className="mb-10">
              <h2 className="text-3xl md:text-4xl font-bold">Selected Work</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {siteData.work.map((w, idx) => (
                <article
                  key={idx}
                  className="flex flex-col border border-[var(--line)] rounded-2xl bg-[var(--panel)] overflow-hidden shadow-sm hover:border-[var(--accent)] transition-all duration-200 group"
                >
                  {/* Media container */}
                  <div className="aspect-[16/10] bg-[var(--panel-2)] overflow-hidden relative">
                    <WorkMedia item={w} />
                  </div>

                  {/* Body */}
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--faint)] font-semibold font-[var(--ui)] mb-2">
                      <span className="min-w-0 break-words">{w.tag}</span>
                      <span className="shrink-0 pl-2">{String(idx + 1).padStart(2, '0')}</span>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-bold text-[var(--ink)] mb-2 leading-snug break-words">
                      {w.title}
                    </h3>

                    <p className="text-sm text-[var(--muted)] leading-relaxed font-[var(--ui)] flex-1">
                      {w.desc}
                    </p>

                    {w.actions ? (
                      <div className="mt-4 pt-4 border-t border-[var(--line)] flex flex-wrap items-center gap-3">
                        {w.caseStudy && (
                          <a href={`/work/${w.caseStudy}`} className="pub-open-btn">
                            {w.caseStudyLabel ?? 'Read the case study'}
                          </a>
                        )}
                        {w.actions.map((action) => (
                          <a key={action.url} href={action.url} target="_blank" rel="noopener noreferrer" className="pub-open-btn">
                            {action.label}
                            <span className="sr-only"> (opens in a new tab)</span>
                          </a>
                        ))}
                      </div>
                    ) : (
                    <div className="mt-4 pt-4 border-t border-[var(--line)] flex flex-wrap items-center gap-x-5 gap-y-3">
                      {w.caseStudy && (
                        <a href={`/work/${w.caseStudy}`} className="pub-open-btn">
                          Read the case study
                        </a>
                      )}
                      {w.link && (
                        <a
                          href={w.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink)] hover:text-[var(--accent)] font-[var(--ui)] transition-colors"
                        >
                          {w.linkText || 'Open'}
                          <ArrowRight className="w-4 h-4 text-[var(--accent)]" />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      )}
                    </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* CAPABILITIES / SKILLS SECTION */}
        <section id="skills" className="py-16 md:py-24 border-b border-[var(--line)]">
          <div className="wrap">
            <div className="mb-10">
              <h2 className="text-3xl md:text-4xl font-bold">Capabilities</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-5 gap-y-8">
              {siteData.skills.map((cat) => (
                <div key={cat.title} className="skill-col flex flex-col min-w-0">
                  <h3 className="text-xs uppercase tracking-widest font-semibold text-[var(--accent)] mb-4 font-[var(--ui)]">
                    {cat.title}
                  </h3>
                  <ul className="skill-list space-y-2.5 font-[var(--ui)]">
                    {cat.items.map((it) => (
                      <li key={it.name} className="flex items-center justify-between text-[var(--ink)]">
                        <span>{it.name}</span>
                        {it.level && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                            {it.level}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* EDUCATION & ACADEMIC SECTION */}
        <section id="education" className="py-16 md:py-24 border-b border-[var(--line)]">
          <div className="wrap">
            <div className="mb-10">
              <h2 className="text-3xl md:text-4xl font-bold">Education &amp; Academic</h2>
            </div>

            {/* Education & Academic Cards (2x2 Grid) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
              {/* Row 1, Card 1: Master's Degree */}
              <article className="edu-card border border-[var(--line)] rounded-2xl bg-[var(--panel)] p-6 sm:p-7 shadow-sm flex flex-col justify-between hover:border-[var(--line-strong)] transition-colors">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-[var(--ui)] text-[var(--faint)] uppercase tracking-wider font-semibold mb-3.5">
                    <span>Degree · Master's</span>
                    <span>2021 – 2023</span>
                  </div>
                  <h3 className="edu-title font-bold text-[var(--ink)] mb-5 sm:mb-6">
                    Master's in <span className="text-[var(--accent)]">{siteData.education.degrees[0].title}</span> (MSc)
                  </h3>
                  <p className="edu-meta text-xs font-[var(--ui)] text-[var(--muted)] text-left">
                    {siteData.education.degrees[0].org} · {siteData.education.degrees[0].place}
                  </p>
                  <p className="text-base text-[var(--ink)] leading-[1.65] text-left">
                    {siteData.education.degrees[0].about}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-[var(--line)]">
                  <p className="text-sm text-[var(--muted)] font-[var(--ui)] leading-[1.65] text-left">
                    <strong className="text-[var(--accent)] uppercase tracking-wider text-xs block mb-1.5">
                      Key Achievements:
                    </strong>
                    {siteData.education.degrees[0].achievement}
                  </p>
                </div>
              </article>

              {/* Row 1, Card 2: Bachelor's Degree */}
              <article className="edu-card border border-[var(--line)] rounded-2xl bg-[var(--panel)] p-6 sm:p-7 shadow-sm flex flex-col justify-between hover:border-[var(--line-strong)] transition-colors">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-[var(--ui)] text-[var(--faint)] uppercase tracking-wider font-semibold mb-3.5">
                    <span>Degree · Bachelor's</span>
                    <span>2016 – 2020</span>
                  </div>
                  <h3 className="edu-title font-bold text-[var(--ink)] mb-5 sm:mb-6">
                    Bachelor of <span className="text-[var(--accent-alt)]">{siteData.education.degrees[1].title}</span>
                  </h3>
                  <p className="edu-meta text-xs font-[var(--ui)] text-[var(--muted)] text-left">
                    {siteData.education.degrees[1].org} · {siteData.education.degrees[1].place}
                  </p>
                  <p className="text-base text-[var(--ink)] leading-[1.65] text-left">
                    {siteData.education.degrees[1].about}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-[var(--line)]">
                  <p className="text-sm text-[var(--muted)] font-[var(--ui)] leading-[1.65] text-left">
                    <strong className="text-[var(--accent)] uppercase tracking-wider text-xs block mb-1.5">
                      Key Achievements:
                    </strong>
                    {siteData.education.degrees[1].achievement}
                  </p>
                </div>
              </article>

              {/* Row 2, Card 3: Student Tutor (Academic Activity) */}
              <article className="edu-card border border-[var(--line)] rounded-2xl bg-[var(--panel)] p-6 sm:p-7 shadow-sm flex flex-col justify-between hover:border-[var(--line-strong)] transition-colors">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-[var(--ui)] text-[var(--faint)] uppercase tracking-wider font-semibold mb-3.5">
                    <span>Academic Activity</span>
                    <span>{siteData.education.activities[0].when}</span>
                  </div>
                  <h3 className="edu-title font-bold text-[var(--ink)] mb-5 sm:mb-6">
                    {siteData.education.activities[0].role}{' '}
                    <span className="text-[var(--accent)] font-normal">
                      — {siteData.education.activities[0].org}
                    </span>
                  </h3>
                  <p className="edu-meta text-xs font-[var(--ui)] text-[var(--muted)] text-left">
                    Åbo Akademi University · Turku, Finland
                  </p>
                  <p className="text-base text-[var(--muted)] leading-[1.65] text-left font-[var(--ui)]">
                    {siteData.education.activities[0].desc}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-[var(--line)]">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--faint)] font-[var(--ui)]">
                    Mentorship &amp; International Student Integration
                  </span>
                </div>
              </article>

              {/* Row 2, Card 4: Project Manager (VRGP Academic Project) */}
              <article className="edu-card border border-[var(--line)] rounded-2xl bg-[var(--panel)] p-6 sm:p-7 shadow-sm flex flex-col justify-between hover:border-[var(--line-strong)] transition-colors">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-[var(--ui)] text-[var(--faint)] uppercase tracking-wider font-semibold mb-3.5">
                    <span>Academic Project</span>
                    <span>{siteData.education.project.when}</span>
                  </div>
                  <h3 className="edu-title font-bold text-[var(--ink)] mb-5 sm:mb-6">
                    {siteData.education.project.role}{' '}
                    <span className="text-[var(--accent)] font-normal">
                      — {siteData.education.project.title}
                    </span>
                  </h3>
                  <p className="edu-meta text-xs font-[var(--ui)] text-[var(--muted)] text-left">
                    {siteData.education.project.fullTitle} — {siteData.education.project.org} · ICT Showroom 2022
                  </p>
                  <p className="text-base text-[var(--muted)] leading-[1.65] text-left font-[var(--ui)]">
                    {siteData.education.project.desc}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-[var(--line)] flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs uppercase tracking-wider font-semibold text-[var(--faint)] font-[var(--ui)]">Awards</span>
                    <div className="flex flex-wrap gap-1.5">
                    {siteData.education.project.awards.map((award) => (
                      <span
                        key={award}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1 rounded-full font-[var(--ui)]"
                      >
                        <Award className="w-3 h-3" />
                        {award}
                      </span>
                    ))}
                    </div>
                  </div>
                  {siteData.education.project.link && (
                    <div className="flex justify-center">
                      <a
                        href={siteData.education.project.link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-center text-sm font-semibold text-[var(--accent)] hover:underline"
                      >
                        {siteData.education.project.linkText}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </div>
                  )}
                </div>
              </article>
            </div>

            {/* Certifications */}
            <div className="mt-12 pt-8 border-t border-[var(--line)]">
              <h3 className="text-xs uppercase tracking-widest font-semibold text-[var(--faint)] mb-6 font-[var(--ui)]">
                Certifications &amp; Courses
              </h3>

              {siteData.certificationGroups ? (
                <div className="space-y-8">
                  {siteData.certificationGroups.map((group) => (
                    <div key={group.groupTitle} className="border border-[var(--line)] rounded-2xl bg-[var(--panel)] p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--line)]">
                        <h4 className="text-sm font-semibold font-[var(--ui)] text-[var(--ink)]">
                          {group.groupTitle}
                        </h4>
                        <span className="text-[11px] font-[var(--ui)] text-[var(--faint)]">
                          {group.items.length} items
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-[var(--ui)] text-xs">
                        {group.items.map((item) => (
                          <div
                            key={item.name}
                            className="flex flex-row flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--panel-2)]/60 border border-[var(--line)]"
                          >
                            <span className="min-w-0 break-words font-medium text-[var(--ink)] text-sm">
                              {item.name}
                            </span>
                            <span className="text-[var(--muted)] text-xs shrink-0 font-medium bg-[var(--panel)] px-2 py-0.5 rounded border border-[var(--line)]">
                              {item.year}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
                  {siteData.certifications.map((cert) => (
                    <div
                      key={cert.name}
                      className="flex items-center justify-between py-2.5 border-b border-[var(--line)] text-sm font-[var(--ui)]"
                    >
                      <span className="text-[var(--ink)] font-medium">{cert.name}</span>
                      <span className="text-xs text-[var(--faint)]">{cert.year}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* THE LIVING GLOBE (see SHOW_LIVING_GLOBE) */}
        {SHOW_LIVING_GLOBE && (
          <section id="globe" className="py-16 md:py-24">
            <div className="wrap">
              <Suspense fallback={null}>
                <LivingGlobe />
              </Suspense>
            </div>
          </section>
        )}

        {/* CONTACT SECTION */}
        <section id="contact" className="py-16 md:py-24">
          <div className="wrap">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 lg:gap-x-[min(2.5rem,4.5%)] items-start">
              {/* Left Column (7 cols): Section Lead & Compact Contact Form */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                <div>
                  <h2 className="text-3xl md:text-4xl font-bold text-[var(--ink)] mb-3">
                    Let's talk.
                  </h2>
                  <p className="text-base sm:text-lg text-[var(--muted)] leading-relaxed font-[var(--body)]">
                    Open to research collaboration, doctoral opportunities, data &amp; IT roles, and public security or AI governance research.
                  </p>
                  <p className="hidden print:block mt-2 text-base">E-mail: {siteData.profile.links.email}</p>
                </div>

                <ContactSection
                  email={siteData.profile.links.email}
                  activeTab={contactTab}
                  onTabChange={(t) => setContactTab(t)}
                />
              </div>

              {/* Right Column (5 cols): LinkedIn Card, Dual Clocks & Direct Delivery, Quick Topics */}
              <div className="lg:col-span-5 flex flex-col gap-5 mt-8 lg:mt-32">
                {/* LinkedIn card */}
                <aside className="print-hide border border-[var(--line-strong)] rounded-2xl bg-[var(--panel)] p-5 sm:p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[var(--line)]">
                    <div className="flex items-center gap-2">
                      <span className="li-icon w-8 h-8 rounded-lg flex items-center justify-center font-bold text-base">
                        in
                      </span>
                      <div>
                        <h4 className="text-sm font-bold font-[var(--ui)] text-[var(--ink)]">
                          LinkedIn Professional
                        </h4>
                        <span className="text-[11px] text-[var(--faint)]">
                          @meshahredoy
                        </span>
                      </div>
                    </div>
                    <span className="status-active inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-semibold font-[var(--ui)]">
                      <span className="status-dot w-1.5 h-1.5 rounded-full animate-pulse" />
                      Active
                    </span>
                  </div>

                  <a
                    href={siteData.profile.links.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-linkedin-light inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl text-xs font-semibold font-[var(--ui)] transition-colors"
                  >
                    <span>Connect on LinkedIn</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </aside>

                {/* Working time zones and direct delivery */}
                <aside className="print-hide border border-[var(--line)] rounded-2xl bg-[var(--panel)] p-5 shadow-sm">
                  <span className="block text-xs uppercase tracking-widest font-semibold text-[var(--faint)] mb-4 font-[var(--ui)]">
                    Dual Working Timezones
                  </span>

                  <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))] gap-3 pb-4 mb-4 border-b border-[var(--line)]">
                    {/* Helsinki Digital Clock */}
                    <div className="min-w-0 text-center [container-type:inline-size]">
                      <div className="inline-flex max-w-full items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--panel-2)] border border-[var(--line)]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
                        <span className="text-sm [font-size:min(0.875rem,calc((100cqi-2rem)/4.2))] font-bold tabular-nums text-[var(--ink)] tracking-wider">
                          {currentTime.helsinki}
                        </span>
                      </div>
                      <span className="mt-1.5 block text-[10px] uppercase tracking-widest text-[var(--faint)] font-[var(--ui)]">
                        Helsinki ({utcLabel('Europe/Helsinki')})
                      </span>
                    </div>
                    {/* Dhaka Digital Clock */}
                    <div className="min-w-0 text-center [container-type:inline-size]">
                      <div className="inline-flex max-w-full items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--panel-2)] border border-[var(--line)]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
                        <span className="text-sm [font-size:min(0.875rem,calc((100cqi-2rem)/4.2))] font-bold tabular-nums text-[var(--ink)] tracking-wider">
                          {currentTime.dhaka}
                        </span>
                      </div>
                      <span className="mt-1.5 block text-[10px] uppercase tracking-widest text-[var(--faint)] font-[var(--ui)]">
                        Dhaka ({utcLabel('Asia/Dhaka')})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 font-[var(--ui)]">
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={handleCopyEmail}
                        type="button"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-ink)] text-[var(--on-accent)] text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                      >
                        {copiedEmail ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedEmail ? 'Copied' : 'Copy email'}</span>
                      </button>

                      <button
                        onClick={handleDownloadVCard}
                        type="button"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[var(--line-strong)] hover:border-[var(--accent)] text-[var(--ink)] hover:text-[var(--accent)] text-xs font-medium transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Save contact card</span>
                      </button>
                    </div>
                  </div>
                </aside>

                {/* Conversation Topics & Location Bases Card */}
                <aside className="print-hide border border-[var(--line)] rounded-2xl bg-[var(--panel)] p-5 shadow-sm font-[var(--ui)]">
                  <span className="block break-words text-xs uppercase tracking-widest font-semibold text-[var(--faint)] mb-3">
                    Start a conversation about
                  </span>

                  <div className="flex flex-wrap gap-2 mb-4 text-xs">
                    {siteData.contact.quickTopics?.map((topic) => (
                      <a
                        key={topic.label}
                        href={`mailto:${siteData.profile.links.email}?subject=${encodeURIComponent(topic.subject)}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--panel-2)] hover:border-[var(--accent)] text-[var(--ink)] font-medium transition-colors"
                      >
                        {topic.icon === 'graduation-cap' && <GraduationCap className="w-3 h-3 text-[var(--accent)]" />}
                        {topic.icon === 'briefcase' && <Briefcase className="w-3 h-3 text-[var(--accent)]" />}
                        {topic.icon === 'book-open' && <BookOpen className="w-3 h-3 text-[var(--accent)]" />}
                        <span>{topic.label}</span>
                      </a>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[11px] text-[var(--muted)]">
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--line)] bg-[var(--panel-2)]/60 font-medium"
                    >
                      <MapPin className="w-3 h-3 text-[var(--accent)]" />
                      <span>Helsinki, Finland</span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--line)] bg-[var(--panel-2)]/60 font-medium ml-auto"
                    >
                      <MapPin className="w-3 h-3 text-[var(--accent)]" />
                      <span>Dhaka, Bangladesh</span>
                    </span>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      {/* Extra space at the bottom so the round "Back to top" button never covers a footer link */}
      <footer className="border-t border-[var(--line)] pt-8 pb-24 font-[var(--ui)] text-xs text-[var(--faint)]">
        {/* One row on wide screens: copyright | CV buttons | profile links. On narrower screens they stack, centred,
            in the same order. CV buttons open a private Google Drive file (visitors request access); no CV file is
            stored in this project. */}
        <div className="wrap footer-row">
          <p className="footer-copy">
            © {new Date().getFullYear()} {siteData.profile.name} · Helsinki · Dhaka
          </p>
          <div className="footer-cv print-hide">
            <div className="w-full flex flex-wrap justify-center gap-2">
              {siteData.profile.cv.map((c) =>
                c.href ? (
                  <a
                    key={c.label}
                    href={c.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-cv="drive"
                    aria-describedby="cv-note"
                    className="inline-flex max-w-full [overflow-wrap:anywhere] items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--line-strong)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {c.label}
                    <span className="sr-only"> (opens Google Drive in a new tab)</span>
                  </a>
                ) : (
                  <button
                    key={c.label}
                    type="button"
                    disabled
                    aria-disabled="true"
                    aria-describedby="cv-note"
                    data-cv="inactive"
                    className="cv-inactive inline-flex max-w-full [overflow-wrap:anywhere] items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-[var(--line-strong)] text-xs font-medium text-[var(--muted)] cursor-not-allowed"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {c.label}
                    <span className="text-[10px] uppercase tracking-wider text-[var(--faint)]">Soon</span>
                  </button>
                )
              )}
            </div>
            <p id="cv-note" className="text-[11px] text-[var(--muted)] leading-snug">
              {siteData.profile.cvNote}
            </p>
          </div>
          <div className="footer-links flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[var(--muted)]">
            <a
              href={siteData.profile.links.linkedin}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--accent)] transition-colors"
            >
              LinkedIn
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href={siteData.profile.links.github}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--accent)] transition-colors"
            >
              GitHub
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href={siteData.profile.links.orcid}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--accent)] transition-colors"
            >
              ORCID
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href={`mailto:${siteData.profile.links.email}`}
              className="hover:text-[var(--accent)] transition-colors"
            >
              Email
            </a>
          </div>
        </div>
      </footer>


      {/* Back to top button */}
      {showToTop && (
        <button
          onClick={scrollToTop}
          type="button"
          aria-label="Back to top"
          className="fixed bottom-[min(1.5rem,24px)] right-[min(1.5rem,24px)] w-[min(2.75rem,44px)] h-[min(2.75rem,44px)] rounded-xl border border-[var(--line-strong)] bg-[var(--panel)] text-[var(--ink)] shadow-md flex items-center justify-center hover:border-[var(--accent)] hover:text-[var(--accent)] transition-all z-30"
        >
          <ArrowUp className="w-[min(1.25rem,20px)] h-[min(1.25rem,20px)]" />
        </button>
      )}

      {/* Toast popup */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 max-w-[calc(100vw-2rem)] text-center bg-[var(--ink)] text-[var(--bg)] px-5 py-2.5 rounded-xl shadow-xl text-sm font-[var(--ui)] font-medium z-50 animate-bounce"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
