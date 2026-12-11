import { MapPin, Moon, ShieldCheck, Sun } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { AppTab, AuthenticatedPatient, RadiusKm } from '../types/swiftcare';
import { getInitials } from '../utils/authValidation';
import { useMotionPreferences } from './MotionPreferences';
import { useThemePreferences } from './ThemePreferences';

interface TopAppBarProps {
  activeTab: AppTab;
  inCheckout: boolean;
  radiusKm: RadiusKm;
  basketCount: number;
  patient: AuthenticatedPatient;
  hasLiveLocation?: boolean;
  onSelectTab: (tab: AppTab) => void;
  onOpenLocationModal: () => void;
  onOpenProfileModal: () => void;
}

export function TopAppBar({
  activeTab,
  inCheckout,
  radiusKm,
  basketCount,
  patient,
  hasLiveLocation = false,
  onSelectTab,
  onOpenLocationModal,
  onOpenProfileModal,
}: TopAppBarProps) {
  const initials = getInitials(patient.fullName);
  const { enabled } = useMotionPreferences();
  const { theme, toggleTheme } = useThemePreferences();
  const prefersReducedMotion = useReducedMotion();
  const liquidMotion = enabled && !prefersReducedMotion;

  return (
    <header className="sticky top-0 z-30 h-16 bg-canvas/90 backdrop-blur-xl border-b border-hairline">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('compare')}
          aria-label="SwiftCare Home"
          className="flex items-center text-left whitespace-nowrap shrink-0 rounded-lg py-0.5"
        >
          <img
            src="/assets/aistudio/logo_d3f7ff45.png"
            alt="SwiftCare"
            className="h-8 w-auto rounded-md border border-white/15 bg-white object-contain p-0.5"
          />
        </button>

        {/* Zone 2: Desktop Single-Line Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="app-liquid-tabs hidden md:flex items-center text-xs font-medium"
        >
          {(
            [
              { id: 'compare', label: 'Compare' },
              {
                id: 'estimator',
                label: basketCount > 0 ? `Estimator (${basketCount})` : 'Estimator',
              },
              { id: 'directory', label: 'Directory' },
              { id: 'alerts', label: 'Saved Alerts' },
              { id: 'orders', label: 'Orders' },
            ] as { id: AppTab; label: string }[]
          ).map((item) => {
            const isActive = !inCheckout && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`app-liquid-tab relative py-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-copy font-semibold'
                    : 'text-muted hover:text-copy'
                }`}
              >
                {isActive && <motion.span layoutId="desktop-liquid-tab" className="app-liquid-indicator" transition={liquidMotion ? { type: 'spring', stiffness: 430, damping: 32, mass: 0.72 } : { duration: 0 }} />}
                <span className="relative z-[1]">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Location Chip + ABHA Patient Avatar */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-pressed={theme === 'light'}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="app-theme-toggle inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-copy transition-colors hover:bg-raised"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenLocationModal}
            aria-label={`Change location, currently ${hasLiveLocation ? 'near me' : patient.city} within ${radiusKm}km`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-raised hover:bg-[#20282c] border border-hairline px-2.5 py-1.5 text-xs font-medium text-copy transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <MapPin className="w-3.5 h-3.5 text-electric shrink-0" />
            <span className="tabular-nums">
              {hasLiveLocation ? 'Near me' : patient.city} · {radiusKm}km
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenProfileModal}
            aria-label={`Patient profile ${patient.fullName}, ABHA verified`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface hover:bg-raised px-2 py-1 text-xs font-semibold text-copy transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <span className="w-6 h-6 rounded-md bg-electric/10 text-electric flex items-center justify-center font-bold text-[11px]">
              {initials}
            </span>
            <span className="hidden sm:inline max-w-[110px] truncate">{patient.fullName}</span>
            <ShieldCheck className="w-3.5 h-3.5 text-savings" />
          </button>
        </div>
      </div>
    </header>
  );
}
