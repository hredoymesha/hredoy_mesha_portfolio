// The page is drawn by script, so the browser cannot put a visitor back where they were after a reload or the Back button:
// when the browser tries, the page is still short. This remembers the position and restores it once the page has its height.
const SETTLE_MS = 4000;

function read(key: string): number {
  try {
    const value = Number(window.sessionStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function write(key: string, value: number) {
  try {
    window.sessionStorage.setItem(key, String(Math.max(0, Math.round(value))));
  } catch {
    // storage can be blocked; the page then simply opens at the top as before
  }
}

/** Starts remembering the scroll position of a page. Returns a function that stops it. */
export function rememberScroll(page = 'home'): () => void {
  const key = `hm-scroll:${page}`;
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const returning = !!navigation && (navigation.type === 'reload' || navigation.type === 'back_forward');
  // A new visit (typed address, a link, /#work) starts at the top like before, so the old position is forgotten.
  const target = returning ? read(key) : 0;
  if (!returning) write(key, 0);

  const previousMode = window.history.scrollRestoration;
  if (returning) window.history.scrollRestoration = 'manual';

  let restoring = target > 0;
  let placed = false; // true once the page has been moved to the old position
  let stopped = false;

  const finish = () => {
    restoring = false;
  };
  const visitorMoved = () => {
    if (restoring) finish();
  };
  const moveEvents = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
  moveEvents.forEach((name) => window.addEventListener(name, visitorMoved, { passive: true }));

  const apply = () => {
    if (!restoring || stopped) return;
    const room = document.documentElement.scrollHeight - window.innerHeight;
    // Wait until the page is tall enough; the globe, images and fonts add height for a moment after the first drawing.
    if (room < target) return;
    if (Math.abs(window.scrollY - target) > 1) window.scrollTo({ top: target, behavior: 'instant' });
    placed = true;
  };

  const save = () => {
    // While the old position is still being restored the page is at the top, which must not overwrite it.
    if (restoring) return;
    write(key, window.scrollY);
  };
  let timer = 0;
  const onScroll = () => {
    // A move far away from the restored position can only be the visitor (a scroll bar, a link, a script): stop restoring.
    if (restoring && placed && Math.abs(window.scrollY - target) > 100) finish();
    if (timer) return;
    timer = window.setTimeout(() => {
      timer = 0;
      save();
    }, 150);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pagehide', save);

  let watch: ResizeObserver | null = null;
  let settle = 0;
  if (restoring) {
    apply();
    watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(apply);
    watch?.observe(document.documentElement);
    settle = window.setTimeout(() => {
      watch?.disconnect();
      finish();
    }, SETTLE_MS);
  }

  return () => {
    stopped = true;
    save();
    moveEvents.forEach((name) => window.removeEventListener(name, visitorMoved));
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pagehide', save);
    watch?.disconnect();
    window.clearTimeout(settle);
    window.clearTimeout(timer);
    if (returning) window.history.scrollRestoration = previousMode;
  };
}
