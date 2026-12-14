// The globe section: renderer, tabs and controls.

import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
// The 3D library (Three.js) and the Earth pictures are loaded only when the visitor scrolls close to the globe.
import type { GlobeRenderer } from './core/GlobeRenderer';
import { CITIES } from './data/cities';
import { GlobeTab, DEFAULT_TAB } from './data/types';
import { dayNightStatus, formatShortTime } from './astronomy/sunPosition';

// Check WebGL support (the 3D library needs WebGL 2)
function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

// Are the real Earth images present? Decided at build time, so the page never requests files that do not exist.
function earthTexturesPresent(): Promise<boolean> {
  return Promise.resolve(__EARTH_TEXTURES__);
}

function statusClass(status: 'day' | 'night' | 'twilight'): string {
  return status === 'day' ? 'st-day' : status === 'night' ? 'st-night' : 'st-twilight';
}

function statusLabel(status: 'day' | 'night' | 'twilight'): string {
  return status === 'day' ? 'Day' : status === 'night' ? 'Night' : 'Twilight';
}

// "+6 h", "−2 h 30 min" or "Now": the time slider's distance from the present
function offsetLabel(hours: number): string {
  if (hours === 0) return 'Now';
  const total = Math.round(Math.abs(hours) * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const parts = [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
  return `${hours > 0 ? '+' : '−'}${parts}`;
}

// "Mon 14 Dec", for the day it is in Dhaka at the shown moment
function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' }).format(date);
}

// On a phone, how long the drag-in-any-direction mode lasts without a touch on the globe
const TOUCH_MODE_SECONDS = 10;

export function LivingGlobe() {
  const containerRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<GlobeRenderer | null>(null);
  const isDraggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const autoRotateTimeoutRef = useRef<number>(0);

  const [activeTab, setActiveTab] = useState<GlobeTab>(DEFAULT_TAB);
  const wheelActiveRef = useRef(false); // mouse-wheel zoom is switched on by clicking the globe
  const hintTimerRef = useRef<number>(0);
  const [wheelHint, setWheelHint] = useState(false);
  const [touchOn, setTouchOn] = useState(false); // phone: after a tap on the globe, a drag turns it in every direction
  const [ready, setReady] = useState(false); // true once the 3D globe exists, so the mouse and touch handlers can attach
  const [currentTime, setCurrentTime] = useState(new Date());
  // Day & Night only: how many hours away from now the visitor has moved the time slider (-24 to +24)
  const [offsetHours, setOffsetHours] = useState(0);
  const offsetRef = useRef(0);
  offsetRef.current = offsetHours;
  // A browser without WebGL 2 is told at once; whether the graphics card accepts it is checked when the globe is about to be drawn
  const [webGLAvailable, setWebGLAvailable] = useState(() => typeof WebGL2RenderingContext !== 'undefined');
  const [near, setNear] = useState(false); // the visitor has scrolled close to the globe: time to load it
  const [inView, setInView] = useState(false); // the globe is on screen or close to it
  const [loaded, setLoaded] = useState(false); // the Earth picture is on the globe
  const [loadFailed, setLoadFailed] = useState(false);
  const [graphicsPaused, setGraphicsPaused] = useState(false); // the browser took the graphics card away for a moment
  const [announcement, setAnnouncement] = useState(''); // read out by screen readers
  const hintCountRef = useRef(0);
  // The texture credit is shown only when the real Earth images are present (otherwise the globe uses a drawn Earth).
  const [texturesPresent, setTexturesPresent] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void earthTexturesPresent().then((present) => {
      if (!cancelled) setTexturesPresent(present);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Know when the globe is close to the screen, so nothing is loaded or updated while it is far away
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]; // when several reports arrive together, the last one is the current state
        if (!entry) return;
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: '1200px 0px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [webGLAvailable]);

  // Clock update, only while the globe is on or near the screen
  useEffect(() => {
    if (!inView) return;
    const tick = () => {
      const now = new Date();
      setCurrentTime(now);
      const shown = activeTab === 'day-night' ? new Date(now.getTime() + offsetRef.current * 3600000) : now;
      globeRef.current?.updateSunDirection(shown);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [activeTab, inView]);

  // Create the globe renderer, once the visitor is close to it
  useEffect(() => {
    if (!webGLAvailable || !near || !containerRef.current) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;
    let idleHandle = 0;
    let usedIdleCallback = false;

    // Building the globe takes a moment; wait for a quiet moment so a scroll in progress does not stutter.
    const whenQuiet = (work: () => void) => {
      if (typeof window.requestIdleCallback === 'function') {
        usedIdleCallback = true;
        idleHandle = window.requestIdleCallback(work, { timeout: 600 });
      } else {
        idleHandle = window.setTimeout(work, 50);
      }
    };

    const build = (renderer: typeof import('./core/GlobeRenderer'), present: boolean) => {
      if (disposed || !containerRef.current) return;
      if (!isWebGLAvailable()) {
        setWebGLAvailable(false);
        return;
      }
      renderer.setEarthTexturesAvailable(present);
      const container = containerRef.current;
      let globe: GlobeRenderer;
      try {
        globe = new renderer.GlobeRenderer(container);
      } catch {
        setWebGLAvailable(false); // the graphics card refused: show the plain message instead of an empty box
        return;
      }

      let onScreen = true;
      let paused = false;
      let giveUpTimer = 0;
      let visibility: IntersectionObserver | undefined;
      let resizeObserver: ResizeObserver | undefined;
      const handleVisibility = () => {
        if (document.hidden) {
          globe.setAutoRotate(false);
        } else if (paused && !giveUpTimer) {
          armGiveUp(); // the page is back in front: now the graphics have a fair chance to return
        }
      };
      // If the browser takes the graphics card away (a busy phone, a switch of screens, an app in the background), wait for it
      // to come back instead of giving up at once. The wait only runs while the page is in front of the visitor.
      const armGiveUp = () => {
        if (document.hidden) return;
        window.clearTimeout(giveUpTimer);
        giveUpTimer = window.setTimeout(() => {
          giveUpTimer = 0;
          if (paused) setWebGLAvailable(false);
        }, 5000);
      };
      const onContextLost = (event: Event) => {
        event.preventDefault();
        paused = true;
        globe.stop();
        setGraphicsPaused(true);
        setAnnouncement('The browser paused the graphics for a moment. The globe will come back by itself.');
        armGiveUp();
      };
      const onContextRestored = () => {
        window.clearTimeout(giveUpTimer);
        giveUpTimer = 0;
        paused = false;
        setGraphicsPaused(false);
        setAnnouncement('');
        if (onScreen) globe.start();
      };
      cleanup = () => {
        window.clearTimeout(giveUpTimer);
        globe.getCanvas().removeEventListener('webglcontextlost', onContextLost);
        globe.getCanvas().removeEventListener('webglcontextrestored', onContextRestored);
        resizeObserver?.disconnect();
        visibility?.disconnect();
        document.removeEventListener('visibilitychange', handleVisibility);
        globe.dispose();
        globeRef.current = null;
        setReady(false);
      };

      try {
        globeRef.current = globe;
        globe.setOnReady(() => {
          if (disposed) return;
          setLoaded(true);
          setAnnouncement('');
        });
        globe.getCanvas().addEventListener('webglcontextlost', onContextLost);
        globe.getCanvas().addEventListener('webglcontextrestored', onContextRestored);
        document.addEventListener('visibilitychange', handleVisibility);
        setReady(true);

        // Draw only while the globe is on screen (saves battery and keeps the rest of the page smooth)
        visibility = new IntersectionObserver((entries) => {
          onScreen = !!entries[entries.length - 1]?.isIntersecting; // the last report is the current state
          if (paused) return;
          if (onScreen) globe.start();
          else globe.stop();
        });
        visibility.observe(container);
        resizeObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            const { width, height } = entry.contentRect;
            globe.resize(width, height);
          }
        });
        resizeObserver.observe(container);
        globe.start();
      } catch {
        cleanup();
        cleanup = undefined;
        setLoadFailed(true);
      }
    };

    void Promise.all([import('./core/GlobeRenderer'), earthTexturesPresent()]).then(
      ([renderer, present]) => {
        if (!disposed) whenQuiet(() => build(renderer, present));
      },
      () => {
        if (!disposed) setLoadFailed(true); // the 3D code could not be downloaded (for example, the connection dropped)
      }
    );

    return () => {
      disposed = true;
      if (idleHandle) {
        if (usedIdleCallback && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle);
        else window.clearTimeout(idleHandle);
      }
      cleanup?.();
    };
  }, [webGLAvailable, near]);

  // The moment the globe shows: now, or (in Day & Night) the moment chosen with the time slider
  const shownTime = useMemo(
    () => (activeTab === 'day-night' ? new Date(currentTime.getTime() + offsetHours * 3600000) : currentTime),
    [activeTab, currentTime, offsetHours]
  );

  // Update visualization mode on tab change (also once the globe has been built, if a tab was chosen while it loaded)
  useEffect(() => {
    if (globeRef.current) {
      globeRef.current.setMode(activeTab);
      globeRef.current.updateSunDirection(shownTime);
    }
  }, [activeTab, shownTime, ready]);

  // Mouse/touch interaction handlers
  useEffect(() => {
    if (!webGLAvailable) return;

    const canvas = globeRef.current?.getCanvas();
    if (!canvas) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey) return; // left button only (a right-click or Ctrl+click must not start a drag)
      wheelActiveRef.current = true;
      setWheelHint(false);
      // On a phone the mouse events that follow a tap must not focus the globe: that draws a keyboard focus frame around it.
      const fromTouch = performance.now() - lastTouchAt < 1000;
      if (!fromTouch) {
        delete canvas.dataset.touch;
        canvas.focus({ preventScroll: true });
      }
      isDraggingRef.current = true;
      globeRef.current?.setDragging(true, fromTouch);
      globeRef.current?.setAutoRotate(false);
      if (autoRotateTimeoutRef.current) {
        clearTimeout(autoRotateTimeoutRef.current);
        autoRotateTimeoutRef.current = 0;
      }
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - lastMouseRef.current.x;
      const dy = e.clientY - lastMouseRef.current.y;
      globeRef.current?.rotate(dx, dy);
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      globeRef.current?.setDragging(false);
    };

    const handleWheel = (e: WheelEvent) => {
      // Plain scrolling keeps scrolling the page, until the visitor clicks the globe (or holds Ctrl / Cmd).
      if (!wheelActiveRef.current && !e.ctrlKey && !e.metaKey) {
        if (hintCountRef.current >= 3) return; // do not nag (or re-announce to screen readers) on every scroll past
        hintCountRef.current += 1;
        setWheelHint(true);
        window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => setWheelHint(false), 2600);
        return;
      }
      if (e.deltaY === 0) return; // a sideways swipe is not a zoom
      e.preventDefault();
      if (e.deltaY > 0) {
        globeRef.current?.zoomOut(0.2);
      } else {
        globeRef.current?.zoomIn(0.2);
      }
    };

    // Touch support
    let lastTouchDist = 0;
    // Phones: a drag that starts sideways always turns the globe. After one tap on the globe it also tilts up and down
    // (the page stops scrolling over it); a tap anywhere else gives scrolling back.
    let touchActive = false;
    const tap = { t: 0, x: 0, y: 0, moved: false };
    let touchTimer = 0;
    let lastTouchAt = -10000; // the mouse events a phone sends after a tap come within a moment of the touch
    // After a few quiet seconds the page scrolls over the globe again, so a visitor is never left stuck
    const armTouchTimer = () => {
      window.clearTimeout(touchTimer);
      touchTimer = window.setTimeout(() => setTouchActive(false), TOUCH_MODE_SECONDS * 1000);
    };
    const setTouchActive = (on: boolean) => {
      touchActive = on;
      canvas.style.touchAction = on ? 'none' : 'pan-y';
      setTouchOn(on);
      if (on) armTouchTimer();
      else window.clearTimeout(touchTimer);
    };
    const handleOutsideTouch = (e: TouchEvent) => {
      if (touchActive && e.target !== canvas) setTouchActive(false);
    };
    const handleTouchStart = (e: TouchEvent) => {
      canvas.dataset.touch = '1';
      lastTouchAt = performance.now();
      if (touchActive) armTouchTimer(); // a touch on the globe keeps the drag-anywhere mode going
      globeRef.current?.setDragging(true, true);
      if (e.touches.length === 1) {
        tap.t = Date.now();
        tap.x = e.touches[0].clientX;
        tap.y = e.touches[0].clientY;
        tap.moved = false;
        isDraggingRef.current = true;
        globeRef.current?.setAutoRotate(false);
        if (autoRotateTimeoutRef.current) {
          clearTimeout(autoRotateTimeoutRef.current);
          autoRotateTimeoutRef.current = 0;
        }
        lastMouseRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        lastTouchDist = Math.sqrt(dx * dx + dy * dy);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      lastTouchAt = performance.now();
      if (touchActive) armTouchTimer(); // a gesture in progress (also a pinch) keeps the drag-anywhere mode going
      if (e.touches.length === 1 && isDraggingRef.current) {
        const dx = e.touches[0].clientX - lastMouseRef.current.x;
        const dy = e.touches[0].clientY - lastMouseRef.current.y;
        if (Math.hypot(e.touches[0].clientX - tap.x, e.touches[0].clientY - tap.y) > 10) tap.moved = true;
        if (touchActive) {
          if (e.cancelable) e.preventDefault();
          armTouchTimer();
          globeRef.current?.rotate(dx, dy);
        } else if (Math.abs(dx) > Math.abs(dy)) {
          // A sideways drag turns the globe; an up or down drag is left alone so the page can scroll.
          if (e.cancelable) e.preventDefault();
          globeRef.current?.rotate(dx, 0);
        }
        lastMouseRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const delta = dist - lastTouchDist; // fingers moving apart = zoom in
        if (delta > 0) {
          globeRef.current?.zoomIn(delta * 0.01);
        } else {
          globeRef.current?.zoomOut(Math.abs(delta) * 0.01);
        }
        lastTouchDist = dist;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      lastTouchAt = performance.now();
      if (e.touches.length > 0) {
        // one finger of a pinch was lifted: the other keeps turning the globe from where it is
        lastMouseRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        return;
      }
      isDraggingRef.current = false;
      globeRef.current?.setDragging(false);
      if (!touchActive && !tap.moved && Date.now() - tap.t < 300) setTouchActive(true);
    };

    const switchWheelOff = () => {
      wheelActiveRef.current = false;
    };
    const stopDrag = () => {
      isDraggingRef.current = false;
      globeRef.current?.setDragging(false);
    };
    // Keyboard: arrows turn the globe, + and - zoom, 0 resets (also makes the globe reachable without a mouse)
    const handleKey = (e: KeyboardEvent) => {
      delete canvas.dataset.touch; // keyboard use brings the focus frame back
      if (e.ctrlKey || e.altKey || e.metaKey) return; // keep browser shortcuts (zoom, Back) working
      const g = globeRef.current;
      if (!g) return;
      const keys: Record<string, () => void> = {
        ArrowLeft: () => g.rotate(-30, 0),
        ArrowRight: () => g.rotate(30, 0),
        ArrowUp: () => g.rotate(0, -30),
        ArrowDown: () => g.rotate(0, 30),
        '+': () => g.zoomIn(0.4),
        '=': () => g.zoomIn(0.4),
        '-': () => g.zoomOut(0.4),
        '0': () => g.resetView()
      };
      const action = keys[e.key];
      if (action) {
        e.preventDefault();
        action();
      }
    };
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Interactive globe showing day and night. Arrow keys turn it, plus and minus zoom, 0 resets.');
    canvas.addEventListener('contextmenu', stopDrag);
    canvas.addEventListener('touchcancel', stopDrag);
    window.addEventListener('blur', stopDrag);
    canvas.addEventListener('mouseleave', switchWheelOff);
    canvas.addEventListener('blur', switchWheelOff);
    canvas.addEventListener('keydown', handleKey);
    canvas.style.touchAction = 'pan-y'; // vertical swipes scroll the page; sideways drags and pinches go to the globe
    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd);
    document.addEventListener('touchstart', handleOutsideTouch, { passive: true });

    return () => {
      document.removeEventListener('touchstart', handleOutsideTouch);
      canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('contextmenu', stopDrag);
      canvas.removeEventListener('touchcancel', stopDrag);
      window.removeEventListener('blur', stopDrag);
      canvas.removeEventListener('mouseleave', switchWheelOff);
      canvas.removeEventListener('blur', switchWheelOff);
      canvas.removeEventListener('keydown', handleKey);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      window.clearTimeout(hintTimerRef.current);
      window.clearTimeout(touchTimer);
      setTouchOn(false);
      globeRef.current?.setDragging(false);
      if (autoRotateTimeoutRef.current) {
        clearTimeout(autoRotateTimeoutRef.current);
      }
    };
  }, [webGLAvailable, ready]);

  // Switching the view keeps the globe where the visitor has put it (the cities stay in place); the Sun button below turns it to the Sun.
  const chooseTab = (id: GlobeTab) => {
    if (id === activeTab) return;
    setActiveTab(id);
  };

  // Reset view handler
  const handleResetView = useCallback(() => {
    globeRef.current?.resetView();
  }, []);

  // Tab definitions
  const tabs: { id: GlobeTab; label: string }[] = [
    { id: 'living-globe', label: 'Living Globe' },
    { id: 'day-night', label: 'Day & Night' },
  ];

  // Fallback if no WebGL
  if (!webGLAvailable) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-lg font-bold text-[var(--ink)]">The Living Globe</h3>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-8 text-center">
          <h3 className="text-lg font-bold text-[var(--ink)] mb-2">WebGL Not Available</h3>
          <p className="text-sm text-[var(--muted)]">
            The interactive globe requires WebGL support. Please try a different browser or device.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Title */}
      <div>
        <h3 className="text-lg font-bold text-[var(--ink)]">The Living Globe</h3>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Globe view">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => chooseTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[var(--accent)] text-[var(--on-accent)] shadow-sm'
                : 'bg-[var(--panel-2)] text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line)]'
            }`}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>
      <p className="globe-hint">
        <span className="hint-mouse">Click on the globe first to use it.</span>
        <span className="hint-touch">{touchOn ? 'Drag in any direction. The page scrolls again when you stop for a few seconds, or tap outside the globe.' : 'Tap the globe, then drag in any direction to turn it. Pinch to zoom.'}</span>
      </p>

      {/* Read out by screen readers: loading, paused graphics, and the answer to a click on a city card */}
      <div className="sr-only" role="status" aria-live="polite">
        {announcement || (near && !loaded && !loadFailed ? 'Loading the globe.' : '')}
      </div>

      <div className="relative">
        {/* View controls: above the globe on a phone, on its corner on a wide screen */}
        <div className="flex items-center justify-end gap-1.5 mb-2 sm:mb-0 sm:absolute sm:top-3 sm:right-3 z-10">
          <button
            type="button"
            onClick={() => globeRef.current?.zoomIn(0.5)}
            aria-label="Zoom in"
            className="globe-ctl w-8 h-8 rounded-lg bg-[var(--panel)] border border-[var(--line)] text-base font-bold text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => globeRef.current?.zoomOut(0.5)}
            aria-label="Zoom out"
            className="globe-ctl w-8 h-8 rounded-lg bg-[var(--panel)] border border-[var(--line)] text-base font-bold text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => globeRef.current?.rotate(0, -40)}
            aria-label="Tilt the globe up"
            className="globe-ctl globe-tilt w-8 h-8 rounded-lg bg-[var(--panel)] border border-[var(--line)] text-base font-bold text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => globeRef.current?.rotate(0, 40)}
            aria-label="Tilt the globe down"
            className="globe-ctl globe-tilt w-8 h-8 rounded-lg bg-[var(--panel)] border border-[var(--line)] text-base font-bold text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset view"
            className="px-2.5 h-8 rounded-lg bg-[var(--panel)] border border-[var(--line)] text-[11px] font-semibold text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            <span aria-hidden="true" className="sm:hidden">↺</span>
            <span className="hidden sm:inline">Reset view</span>
          </button>
        </div>

        {/* Globe Container */}
        <div
          ref={containerRef}
          className="relative w-full rounded-2xl overflow-hidden border border-[var(--line)] bg-[var(--panel)]"
          style={{ height: 'clamp(300px, 58vw, 480px)', minHeight: '22rem' }}
        >
          {near && !loaded && !loadFailed && (
            <div aria-hidden="true" className="absolute inset-0 z-[5] flex items-center justify-center text-xs font-semibold text-[var(--muted)] pointer-events-none">
              Loading the globe…
            </div>
          )}
          {loadFailed && (
            <div role="alert" className="absolute inset-0 z-[5] flex items-center justify-center p-6 text-center text-xs font-semibold text-[var(--muted)]">
              The globe could not be loaded. Please check the connection and reload the page.
            </div>
          )}
          {graphicsPaused && (
            <div aria-hidden="true" className="absolute inset-0 z-[5] flex items-center justify-center p-6 text-center text-xs font-semibold text-[var(--muted)] pointer-events-none">
              The browser paused the graphics for a moment. The globe will come back by itself.
            </div>
          )}
          {touchOn && (
          <div aria-hidden="true" className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-full bg-[var(--panel)] border border-[var(--line)] px-3 py-1 text-[11px] font-semibold text-[var(--ink)] shadow-md pointer-events-none">
            Free drag on · tap outside to scroll
          </div>
        )}
        {wheelHint && (
            <div role="status" className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 rounded-full bg-[var(--panel)] border border-[var(--line)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)] shadow-md pointer-events-none">
              Click the globe to zoom with the mouse wheel
            </div>
          )}

          {/* Day & Night overlay — show day/night status only */}
          {activeTab === 'day-night' && (
            <div className="hidden sm:block absolute left-3 top-3 z-10 max-w-[220px] rounded-xl bg-[var(--panel)] border border-[var(--line)] p-3 space-y-1.5">
              {CITIES.map((city) => {
                const status = dayNightStatus(city.lat, city.lon, shownTime);
                return (
                  <div key={city.id} className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ink)]">
                      {city.name} <span className="font-normal text-[var(--muted)]">{formatShortTime(shownTime, city.timeZone)}</span>
                    </span>
                    <span className={`text-[10px] font-bold uppercase ${statusClass(status)}`}>
                      {statusLabel(status)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Info Panel below globe */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 sm:p-6">
        {activeTab === 'living-globe' && (
          <div className="space-y-3">
            <div>
              <h4 className="text-base font-bold text-[var(--ink)]">Two Cities, One Globe</h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {CITIES.map((city) => (
                <button
                  key={city.id}
                  type="button"
                  disabled={!loaded}
                  onClick={() => {
                    globeRef.current?.focusOn(city.lat, city.lon);
                    setAnnouncement(`The globe is turned to ${city.name}.`);
                  }}
                  aria-label={`${city.name}: show on the globe`}
                  aria-describedby={`city-time-${city.id}`}
                  className="block w-full text-left rounded-xl bg-[var(--panel-2)] p-4 border border-[var(--line)] cursor-pointer transition-colors hover:border-[var(--accent)] disabled:cursor-default disabled:opacity-70 disabled:hover:border-[var(--line)]"
                >
                  <span className="flex items-center gap-2 mb-2">
                    <span
                      className={`w-3 h-3 rounded-full ${
                        city.id === 'dhaka' ? 'bg-amber-500' : 'bg-blue-500'
                      }`}
                    />
                    <span className="text-sm font-bold text-[var(--ink)]">{city.name}</span>
                  </span>
                  <span className="block text-xs text-[var(--faint)]">
                    {city.lat.toFixed(2)}°N, {city.lon.toFixed(2)}°E
                  </span>
                  <span className="block text-xs text-[var(--muted)] mt-1">{city.label}</span>
                  <span id={`city-time-${city.id}`} className="block text-xs text-[var(--ink)] mt-2 font-semibold">
                    Local time {formatShortTime(currentTime, city.timeZone)} · {statusLabel(dayNightStatus(city.lat, city.lon, currentTime))}
                  </span>
                  <span className="block text-[11px] text-[var(--accent)] mt-2 font-semibold">
                    Show on the globe <span aria-hidden="true">→</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'day-night' && (
          <div className="space-y-3">
            <h4 className="sr-only">Day and night</h4>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {CITIES.map((city) => {
                const status = dayNightStatus(city.lat, city.lon, shownTime);
                return (
                  <button
                    key={city.id}
                    type="button"
                    disabled={!loaded}
                    onClick={() => {
                      globeRef.current?.focusOn(city.lat, city.lon);
                      setAnnouncement(`The globe is turned to ${city.name}.`);
                    }}
                    className="min-h-11 rounded-lg border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-[var(--muted)] cursor-pointer transition-colors hover:border-[var(--accent)] disabled:cursor-default disabled:opacity-70 disabled:hover:border-[var(--line)]"
                  >
                    {city.name} {formatShortTime(shownTime, city.timeZone)} ·{' '}
                    <span className={`font-semibold ${statusClass(status)}`}>{statusLabel(status)}</span>
                  </button>
                );
              })}
              <button
                type="button"
                disabled={!loaded}
                onClick={() => {
                  globeRef.current?.focusOnBody('sun');
                  setAnnouncement('The globe is turned to the point where the Sun is straight overhead.');
                }}
                aria-label="Turn the globe to the point where the Sun is straight overhead"
                className="min-h-11 rounded-lg border border-[var(--accent)] px-3 py-2 font-semibold text-[var(--accent)] cursor-pointer transition-colors hover:bg-[var(--panel-2)] disabled:cursor-default disabled:opacity-70"
              >
                <span aria-hidden="true">☀ </span>Sun
              </button>
              <button
                type="button"
                disabled={!loaded}
                onClick={() => {
                  globeRef.current?.focusOnBody('moon');
                  setAnnouncement('The globe is turned to the point where the Moon is straight overhead.');
                }}
                aria-label="Turn the globe to the point where the Moon is straight overhead"
                className="min-h-11 rounded-lg border border-[var(--accent)] px-3 py-2 font-semibold text-[var(--accent)] cursor-pointer transition-colors hover:bg-[var(--panel-2)] disabled:cursor-default disabled:opacity-70"
              >
                <span aria-hidden="true">☾ </span>Moon
              </button>
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--panel-2)] px-3 py-3 sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-[var(--ink)]">
                <label htmlFor="globe-time" className="font-bold">
                  Time
                </label>
                <span className="text-[var(--muted)]" aria-hidden="true">
                  {formatShortDate(shownTime)} · {formatShortTime(shownTime, 'Asia/Dhaka')} Dhaka · {formatShortTime(shownTime, 'Europe/Helsinki')} Helsinki{' '}
                  <b className="text-[var(--accent)]">({offsetLabel(offsetHours)})</b>
                </span>
                <button
                  type="button"
                  onClick={() => setOffsetHours(0)}
                  disabled={offsetHours === 0}
                  className="min-h-[44px] rounded-lg border border-[var(--line)] px-4 text-sm font-semibold text-[var(--accent)] cursor-pointer disabled:cursor-default disabled:opacity-50"
                >
                  Now
                </button>
              </div>
              <input
                id="globe-time"
                type="range"
                className="globe-slider"
                min={-24}
                max={24}
                step={0.25}
                value={offsetHours}
                onChange={(event) => setOffsetHours(Number(event.target.value))}
                aria-valuetext={`${offsetLabel(offsetHours)}: ${formatShortDate(shownTime)}, ${formatShortTime(shownTime, 'Asia/Dhaka')} in Dhaka, ${formatShortTime(shownTime, 'Europe/Helsinki')} in Helsinki`}
              />
              <div className="flex justify-between text-[11px] text-[var(--faint)]" aria-hidden="true">
                <span>−24 h</span>
                <span>Now</span>
                <span>+24 h</span>
              </div>
            </div>
          </div>
        )}
      </div>
      {/*
      <p className="text-xs text-[var(--faint)]">
        Drag to turn the globe. Click it, then use the mouse wheel to zoom; or use the + and − buttons or the keyboard (arrow keys, + and −). On a phone, drag sideways and pinch. White outlines mark Bangladesh and Finland. Day and night follow the real time.
      </p>
    {texturesPresent && (
        <p className="text-xs text-[var(--faint)]">Textures: Solar System Scope (CC BY 4.0), based on NASA Blue Marble.</p>
      )}
      */}
    </div>
  );
}
