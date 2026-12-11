import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronRight, X } from 'lucide-react';
import { useMotionPreferences } from './MotionPreferences';

interface ChapterNavigationProps {
  activeChapter: string;
  pageProgress: number;
  onSelectChapter: (chapter: string) => void;
}

const chapters = [
  { id: '01', title: 'Search', detail: 'Find by brand or ingredient' },
  { id: '02', title: 'Compare', detail: 'Same molecule, fairer options' },
  { id: '03', title: 'Tests', detail: 'Diagnostic tests and packages' },
  { id: '04', title: 'Estimate & Alert', detail: 'Plan costs and track price drops' },
  { id: '05', title: 'Pay', detail: 'Secure, cashless, insurance aware' },
];

export function ChapterNavigation({ activeChapter, pageProgress, onSelectChapter }: ChapterNavigationProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const { enabled, toggle } = useMotionPreferences();
  const prefersReducedMotion = useReducedMotion();
  const motionActive = enabled && !prefersReducedMotion;
  const progress = String(Math.max(1, Math.min(100, pageProgress))).padStart(3, '0');

  useEffect(() => {
    if (!menuOpen) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled)'));
      if (!focusable.length) return;
      if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault();
        focusable[focusable.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        event.preventDefault();
        focusable[0].focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [menuOpen]);

  const select = (id: string) => {
    setMenuOpen(false);
    onSelectChapter(id);
  };

  return (
    <>
      <aside className="app-chapter-rail" aria-label="Prescription journey chapters">
        {chapters.map((chapter) => (
          <button
            key={chapter.id}
            type="button"
            aria-label={`Chapter ${chapter.id}: ${chapter.title}`}
            aria-current={activeChapter === chapter.id ? 'step' : undefined}
            className={activeChapter === chapter.id ? 'is-active' : ''}
            onClick={() => select(chapter.id)}
          >
            <span>{chapter.id}</span><i />
          </button>
        ))}
      </aside>

      <div className="app-journey-controls">
        <button type="button" className="app-chapter-menu-button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-expanded={menuOpen}>
          CHAPTERS <span>{activeChapter}</span>
        </button>
        <span className="app-journey-divider" />
        <button type="button" className="app-motion-toggle" onClick={toggle} aria-pressed={motionActive}>
          <span className="app-motion-switch" aria-hidden="true"><i className={motionActive ? 'is-on' : ''} /></span>
          <span className="app-motion-label">MOTION {motionActive ? 'ON' : 'OFF'}</span>
        </button>
        <span className="app-journey-divider" />
        <span className="app-progress-counter"><b>{progress}</b><i>/ 100</i></span>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div className="app-chapter-overlay" initial={motionActive ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>
            <div ref={dialogRef} className="app-chapter-dialog" role="dialog" aria-modal="true" aria-labelledby="app-chapter-title">
              <div className="app-chapter-dialog-head"><span>SWIFTCARE / THE JOURNEY</span><button type="button" onClick={() => setMenuOpen(false)} aria-label="Close chapters menu"><X size={18} /></button></div>
              <h2 id="app-chapter-title">The journey<br /><em>of a prescription.</em></h2>
              <nav aria-label="Select a chapter">
                {chapters.map((chapter) => (
                  <button key={chapter.id} type="button" onClick={() => select(chapter.id)}>
                    <span>{chapter.id}</span><strong>{chapter.title}</strong><small>{chapter.detail}</small><ChevronRight size={16} />
                  </button>
                ))}
              </nav>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
