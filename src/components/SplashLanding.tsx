import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  ChevronRight,
  CircleDollarSign,
  FlaskConical,
  HeartPulse,
  LockKeyhole,
  MapPin,
  Pill,
  ShieldCheck,
  WalletCards,
  X,
} from 'lucide-react';
import { useMotionPreferences } from './MotionPreferences';
import { DrugFormType, Provider, RadiusKm } from '../types/swiftcare';

const PrescriptionStoryScene = lazy(() =>
  import('./PrescriptionStoryScene').then((module) => ({ default: module.PrescriptionStoryScene })),
);

interface SplashLandingProps {
  onComplete: () => void;
  medicineName: string;
  brandName: string;
  strength: string;
  formType: DrugFormType;
  radiusKm: RadiusKm;
  providers: Provider[];
  selectedProviderId: string | null;
  onChangeFormType: (formType: DrugFormType) => void;
}

const chapters = [
  { id: 'chapter-01', index: '01', name: 'Search', caption: 'Find a medicine by brand or ingredient.' },
  { id: 'chapter-02', index: '02', name: 'Compare', caption: 'Same molecule. Different prices.' },
  { id: 'chapter-03', index: '03', name: 'Tests', caption: 'Diagnostics and packages across labs.' },
  { id: 'chapter-04', index: '04', name: 'Estimate & Alert', caption: 'Plan costs and follow price drops.' },
  { id: 'chapter-05', index: '05', name: 'Pay', caption: 'Secure, cashless, and insurance aware.' },
];

function hasSeenPreloader(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem('swiftcare-price-preloader') === 'seen';
  } catch {
    return true;
  }
}

function markPreloaderSeen() {
  try {
    window.sessionStorage.setItem('swiftcare-price-preloader', 'seen');
  } catch {
    // The preloader can still complete when session storage is unavailable.
  }
}

export function SplashLanding({
  onComplete,
  medicineName,
  brandName,
  strength,
  formType,
  radiusKm,
  providers,
  selectedProviderId,
  onChangeFormType,
}: SplashLandingProps) {
  const prefersReducedMotion = useReducedMotion();
  const { enabled: motionEnabled, toggle: toggleMotion } = useMotionPreferences();
  const motionActive = motionEnabled && !prefersReducedMotion;
  const [preloaderVisible, setPreloaderVisible] = useState(() => !hasSeenPreloader());
  const [loaderProgress, setLoaderProgress] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeChapter, setActiveChapter] = useState('01');
  const [pageProgress, setPageProgress] = useState(1);
  const [expandedScene, setExpandedScene] = useState(false);
  const [isCompact, setIsCompact] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches,
  );
  const heroRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const sceneCloseRef = useRef<HTMLButtonElement | null>(null);
  const selectedProvider = providers.find((provider) => provider.id === selectedProviderId);

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const storyProgress = useSpring(heroScrollProgress, { stiffness: 88, damping: 26, restDelta: 0.001 });
  const visualLift = useTransform(storyProgress, [0, 1], [0, 38]);
  const { scrollYProgress: pageScrollProgress } = useScroll();

  useMotionValueEvent(pageScrollProgress, 'change', (value) => {
    setPageProgress(Math.max(1, Math.min(100, Math.round(value * 100))));
  });

  useEffect(() => {
    if (!preloaderVisible) return;
    if (!motionActive) {
      markPreloaderSeen();
      setPreloaderVisible(false);
      return;
    }

    const start = performance.now();
    let rafId = 0;
    const duration = 3000;
    const tick = (now: number) => {
      const progress = Math.min(100, Math.round(((now - start) / duration) * 100));
      setLoaderProgress(progress);
      if (progress >= 100) {
        markPreloaderSeen();
        setPreloaderVisible(false);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [motionActive, preloaderVisible]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 720px)');
    const updateCompact = () => setIsCompact(media.matches);
    media.addEventListener('change', updateCompact);
    return () => media.removeEventListener('change', updateCompact);
  }, []);

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-story-chapter]'));
    if (!targets.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveChapter(visible.target.getAttribute('data-story-chapter') ?? '01');
      },
      { rootMargin: '-18% 0px -58% 0px', threshold: [0, 0.15, 0.35, 0.6] },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [preloaderVisible]);

  useEffect(() => {
    if (!menuOpen) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    menuRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !menuRef.current) return;
      const focusable = Array.from(
        menuRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]'),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!motionActive || isCompact) {
      setExpandedScene(false);
      return;
    }
  }, [isCompact, motionActive]);

  useEffect(() => {
    if (!expandedScene) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sceneCloseRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpandedScene(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [expandedScene]);

  const scrollToChapter = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: motionActive ? 'smooth' : 'auto' });
  };

  const toggleLabel = prefersReducedMotion ? 'MOTION OFF · SYSTEM' : motionEnabled ? 'MOTION ON' : 'MOTION OFF';
  const displayProgress = String(pageProgress).padStart(3, '0');

  return (
    <div className={`story-shell${motionActive ? '' : ' sc-motion-off'}`} data-motion={motionActive ? 'on' : 'off'}>
      <a className="story-skip-link" href="#story-main">Skip to content</a>

      <AnimatePresence>
        {preloaderVisible && (
          <motion.div
            className="story-preloader"
            role="status"
            aria-live="polite"
            aria-label="Team Neurix is loading SwiftCare"
            initial={{ opacity: 1 }}
            exit={motionActive ? { clipPath: 'inset(0 0 100% 0)' } : { opacity: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="story-preloader-inner">
              <HeartPulse size={20} aria-hidden="true" />
              <p className="story-preloader-team">TEAM NEURIX</p>
              <p>Finding the fair price<span className="story-ellipsis">…</span></p>
              <div className="story-preloader-track"><span style={{ transform: `scaleX(${loaderProgress / 100})` }} /></div>
              <div className="story-preloader-meta">
                <span>SWIFTCARE / PRICE NETWORK</span>
                <span>{String(loaderProgress).padStart(3, '0')}</span>
              </div>
            </div>
            <div className="story-preloader-credits" aria-label="Project credits">
              <span>Coded by Abhinav Wattamwar</span>
              <span>Database handled by Vipin Joshi</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!preloaderVisible && (
        <motion.main
          id="story-main"
          className="story-main"
          initial={motionActive ? { clipPath: 'inset(0 0 100% 0)' } : false}
          animate={{ clipPath: 'inset(0 0 0% 0)' }}
          transition={{ duration: 0.78, ease: [0.16, 1, 0.3, 1] }}
        >
          <header className="story-topbar">
            <button type="button" className="story-wordmark" onClick={() => scrollToChapter('chapter-01')} aria-label="SwiftCare, back to chapter one">
              <span className="story-mark"><HeartPulse size={17} /></span>
              <span>SWIFTCARE<span className="story-wordmark-dot">.</span></span>
            </button>
            <div className="story-topbar-right">
              <span className="story-header-tag">THE JOURNEY OF A PRESCRIPTION</span>
              <button type="button" className="story-menu-trigger" onClick={() => setMenuOpen(true)} aria-haspopup="dialog">
                <span>CHAPTERS</span><span className="story-menu-count">05</span>
              </button>
              <button type="button" className="story-signin" onClick={onComplete}>SIGN IN <ArrowUpRight size={14} /></button>
            </div>
          </header>

          <aside className="story-rail" aria-label="Prescription chapters">
            {chapters.map((chapter) => (
              <button
                key={chapter.id}
                type="button"
                aria-label={`Chapter ${chapter.index}: ${chapter.name}`}
                aria-current={activeChapter === chapter.index ? 'step' : undefined}
                className={activeChapter === chapter.index ? 'is-active' : ''}
                onClick={() => scrollToChapter(chapter.id)}
              >
                <span>{chapter.index}</span><i />
              </button>
            ))}
          </aside>

          <section ref={heroRef} id="chapter-01" data-story-chapter="01" className="story-hero">
            <div className="story-hero-copy">
              <motion.p className="story-eyebrow" initial={motionActive ? { opacity: 0, y: 12 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18, duration: 0.6 }}>
                <span className="story-eyebrow-dot" /> A CARE JOURNEY IN FIVE CHAPTERS
              </motion.p>
              <motion.h1 initial={motionActive ? { opacity: 0, y: 22 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.75, ease: [0.16, 1, 0.3, 1] }}>
                Same medicine.<br /><em>Fairer price.</em>
              </motion.h1>
              <motion.p className="story-hero-deck" initial={motionActive ? { opacity: 0, y: 16 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38, duration: 0.65 }}>
                Follow a prescription from the first search to a clearer, more confident way to pay.
              </motion.p>
              <motion.div className="story-hero-actions" initial={motionActive ? { opacity: 0, y: 12 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.55 }}>
                <button type="button" className="story-primary-button" onClick={onComplete}>Explore your care options <ArrowRight size={16} /></button>
                <button type="button" className="story-text-button" onClick={() => scrollToChapter('chapter-02')}>Follow the prescription <ArrowDown size={15} /></button>
              </motion.div>
              <div className="story-hero-note"><span className="story-note-line" /> A clearer view of what care can cost</div>
            </div>

            <motion.figure className="story-hero-figure" style={motionActive ? { y: visualLift } : undefined}>
              <div className="story-scene-frame">
                <div className="story-scene-poster" aria-hidden="true">
                  <span className="story-poster-capsule" />
                  <span className="story-poster-orbit story-poster-orbit-one" />
                  <span className="story-poster-orbit story-poster-orbit-two" />
                  <span className="story-poster-node story-poster-node-one" />
                  <span className="story-poster-node story-poster-node-two" />
                  <span className="story-poster-node story-poster-node-three" />
                </div>
                {motionActive && !isCompact && !expandedScene && (
                  <Suspense fallback={null}>
                    <PrescriptionStoryScene progress={storyProgress} />
                  </Suspense>
                )}
                <div className="story-scene-label story-scene-label-top">
                  <span>RX / 01</span>
                  <button
                    type="button"
                    className="story-form-switch"
                    onClick={() => onChangeFormType(formType === 'generic' ? 'brand' : 'generic')}
                    aria-label={`Switch to ${formType === 'generic' ? 'brand' : 'generic'} medicine view`}
                  >
                    {formType === 'generic' ? 'AB-RATED GENERIC' : 'REFERENCE BRAND'}
                  </button>
                  {motionActive && !isCompact && <button type="button" className="story-expand-scene" onClick={() => setExpandedScene(true)} aria-label="Expand prescription scene to fullscreen">EXPAND</button>}
                </div>
                <div className="story-scene-label story-scene-label-bottom">
                  <span>{medicineName} · {strength}</span><span>{formType === 'generic' ? 'GENERIC' : 'BRAND'}</span>
                </div>
                {!motionActive || isCompact ? <div className="story-static-note">STATIC CLINICAL STUDY · {motionActive ? 'MOBILE POSTER' : 'MOTION OFF'}</div> : null}
              </div>
              <figcaption><span>FIG. 01 — A PRESCRIPTION, MADE VISIBLE</span><span>SCROLL TO CONNECT CARE</span></figcaption>
            </motion.figure>

            <a className="story-scroll-cue" href="#chapter-02" aria-label="Scroll to chapter 2, Compare">
              <span>SCROLL TO BEGIN</span><span className="story-scroll-cue-line" />
            </a>
          </section>

          <section id="chapter-02" data-story-chapter="02" className="story-chapter story-chapter-compare">
            <div className="story-chapter-copy">
              <p className="story-chapter-index">CHAPTER 02 <span>— 05</span></p>
              <h2>One molecule.<br /><em>More than one price.</em></h2>
              <p>Compare the same active ingredient across trusted pharmacies, then see generic alternatives alongside the brand you know.</p>
              <button type="button" className="story-inline-link" onClick={onComplete}>Compare your medicine <ArrowUpRight size={15} /></button>
            </div>
            <figure className="story-figure story-compare-figure">
              <div className="story-compare-panel">
                <div className="story-compare-molecule"><span>ACTIVE INGREDIENT</span><strong>{medicineName}</strong><small>{strength} · same molecule</small></div>
                <div className="story-compare-cards">
                  <div className="story-price-card"><span>01 / BRAND</span><strong>{brandName}</strong><small>Reference medicine</small><b>Compare local prices <ArrowRight size={13} /></b></div>
                  <div className="story-price-divider"><span>VS</span></div>
                  <div className="story-price-card story-price-card-generic"><span>02 / GENERIC</span><strong>{medicineName}</strong><small>AB-rated alternative</small><b>See what you save <ArrowDown size={13} /></b></div>
                </div>
                <div className="story-compare-rule" />
              </div>
              <figcaption><span>FIG. 02 — SAME MOLECULE, DIFFERENT PRICE</span><span>PRICE TRANSPARENCY / {radiusKm} KM</span></figcaption>
            </figure>
          </section>

          <section id="chapter-03" data-story-chapter="03" className="story-chapter story-chapter-tests">
            <figure className="story-figure story-test-figure">
              <div className="story-test-panel">
                <div className="story-test-top"><span><FlaskConical size={16} /> DIAGNOSTICS / LAB NETWORK</span><span>01—42</span></div>
                <div className="story-test-wave" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
                <div className="story-test-list">
                  <div><span>01</span><strong>Single diagnostic tests</strong><BadgeCheck size={15} /></div>
                  <div><span>02</span><strong>Preventive care packages</strong><BadgeCheck size={15} /></div>
                  <div><span>03</span><strong>Accredited labs, side by side</strong><BadgeCheck size={15} /></div>
                </div>
              </div>
              <figcaption><span>FIG. 03 — CARE YOU CAN MEASURE</span><span>NABL LAB PARTNERS</span></figcaption>
            </figure>
            <div className="story-chapter-copy">
              <p className="story-chapter-index">CHAPTER 03 <span>— 05</span></p>
              <h2>Tests with<br /><em>the details in view.</em></h2>
              <p>Explore individual diagnostics and preventive packages across labs, with included parameters and turnaround information close at hand.</p>
              <button type="button" className="story-inline-link" onClick={onComplete}>Explore diagnostic prices <ArrowUpRight size={15} /></button>
            </div>
          </section>

          <section id="chapter-04" data-story-chapter="04" className="story-chapter story-chapter-estimate">
            <div className="story-chapter-copy">
              <p className="story-chapter-index">CHAPTER 04 <span>— 05</span></p>
              <h2>Plan for today.<br /><em>Stay ready for tomorrow.</em></h2>
              <p>Bring your selections into one transparent estimate. Set a target and let a price-drop alert keep watch for a better offer.</p>
              <button type="button" className="story-inline-link" onClick={onComplete}>Build a care estimate <ArrowUpRight size={15} /></button>
            </div>
            <figure className="story-figure story-ledger-figure">
              <div className="story-ledger-panel">
                <div className="story-ledger-head"><span>CARE ESTIMATE</span><span>LIVE / 04</span></div>
                <div className="story-ledger-row"><span>Medicine alternatives</span><strong><Pill size={14} /> COMPARE</strong></div>
                <div className="story-ledger-row"><span>Diagnostic packages</span><strong><FlaskConical size={14} /> INCLUDE</strong></div>
                <div className="story-ledger-row"><span>Price-drop monitor</span><strong className="story-saving-indicator"><CircleDollarSign size={14} /> ACTIVE</strong></div>
                <div className="story-ledger-total"><span>ONE CLEAR TOTAL</span><span>BEFORE CHECKOUT</span></div>
              </div>
              <figcaption><span>FIG. 04 — THE COST, BEFORE THE COMMITMENT</span><span>ESTIMATE / ALERT</span></figcaption>
            </figure>
          </section>

          <section id="chapter-05" data-story-chapter="05" className="story-chapter story-chapter-pay">
            <figure className="story-figure story-pay-figure">
              <div className="story-pay-panel">
                <div className="story-pay-lock"><LockKeyhole size={22} /></div>
                <div className="story-pay-title"><span>CHAPTER 05 / CHECKOUT</span><strong>Ready when you are.</strong></div>
                <div className="story-pay-methods"><span><WalletCards size={16} /> Cashless pass</span><span><ShieldCheck size={16} /> Insurance aware</span><span><MapPin size={16} /> Pharmacy or lab</span></div>
                <div className="story-pay-confirm"><span>PAYMENT DETAILS</span><span>SECURE SESSION <i /></span></div>
              </div>
              <figcaption><span>FIG. 05 — A CLEARER WAY TO COMPLETE CARE</span><span>SECURE / CASHLESS</span></figcaption>
            </figure>
            <div className="story-chapter-copy">
              <p className="story-chapter-index">CHAPTER 05 <span>— 05</span></p>
              <h2>Clarity from search<br /><em>to payment.</em></h2>
              <p>Review the estimate, choose an available payment option, and keep your cashless pass and care details together.</p>
              <button type="button" className="story-primary-button" onClick={onComplete}>Continue to SwiftCare <ArrowRight size={16} /></button>
            </div>
          </section>

          <footer className="story-footer">
            <div><span className="story-footer-mark"><HeartPulse size={17} /></span><strong>SwiftCare</strong><span>A connection direct to heart</span></div>
            <button type="button" onClick={() => scrollToChapter('chapter-01')}>BACK TO THE BEGINNING <ArrowUpRight size={14} /></button>
          </footer>
        </motion.main>
      )}

      {!preloaderVisible && <div className="story-status-bar" aria-label={`Page progress ${displayProgress} percent, active chapter ${activeChapter}`}>
        <button type="button" className="story-motion-toggle" onClick={toggleMotion} aria-pressed={motionActive}>
          <span className={motionActive ? 'story-toggle-light is-on' : 'story-toggle-light'} />{toggleLabel}
        </button>
        <span className="story-status-divider" />
        <span className="story-status-counter"><b>{displayProgress}</b><i>/ 100</i></span>
      </div>}

      <AnimatePresence>
        {menuOpen && (
          <motion.div className="story-chapter-overlay" initial={motionActive ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>
            <div ref={menuRef} className="story-chapter-menu" role="dialog" aria-modal="true" aria-labelledby="story-chapter-menu-title" onKeyDown={(event) => {
              if (event.key === 'Escape') setMenuOpen(false);
            }}>
              <div className="story-menu-head"><p>SWIFTCARE / CHAPTERS</p><button type="button" onClick={() => setMenuOpen(false)} aria-label="Close chapters menu">CLOSE <span>×</span></button></div>
              <h2 id="story-chapter-menu-title">The journey<br /><em>of a prescription.</em></h2>
              <div className="story-menu-list">
                {chapters.map((chapter) => (
                  <button key={chapter.id} type="button" onClick={() => scrollToChapter(chapter.id)}>
                    <span>{chapter.index}</span><strong>{chapter.name}</strong><small>{chapter.caption}</small><ChevronRight size={17} />
                  </button>
                ))}
              </div>
              <div className="story-menu-footer"><span>{selectedProvider?.shortName ?? 'LOCAL CARE NETWORK'}</span><span>SWIFTCARE · NAGPUR</span></div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {expandedScene && motionActive && !isCompact && createPortal(
        <div className="story-inspection-overlay" role="dialog" aria-modal="true" aria-label="Interactive prescription scene">
          <div className="story-inspection-toolbar">
            <span>FIG. 01 — PRESCRIPTION PARTICLE STUDY</span>
            <button ref={sceneCloseRef} type="button" onClick={() => setExpandedScene(false)} aria-label="Close full-screen prescription scene">CLOSE <X size={15} /></button>
          </div>
          <div className="story-inspection-canvas">
            <div className="story-scene-poster" aria-hidden="true">
              <span className="story-poster-capsule" />
              <span className="story-poster-orbit story-poster-orbit-one" />
              <span className="story-poster-orbit story-poster-orbit-two" />
            </div>
            <Suspense fallback={null}><PrescriptionStoryScene progress={storyProgress} /></Suspense>
          </div>
          <p>SCROLL TO CONNECT CARE · DRAG TO ROTATE</p>
        </div>,
        document.body,
      )}
    </div>
  );
}
