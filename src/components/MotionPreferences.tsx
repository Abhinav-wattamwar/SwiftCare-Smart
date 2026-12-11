import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

interface MotionPreferencesValue {
  enabled: boolean;
  toggle: () => void;
}

const MotionPreferencesContext = createContext<MotionPreferencesValue>({
  enabled: true,
  toggle: () => undefined,
});

function readInitialPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem('swiftcare-motion') !== 'off';
  } catch {
    return true;
  }
}

export function MotionPreferencesProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(readInitialPreference);
  const toggle = useCallback(() => setEnabled((current) => !current), []);
  const value = useMemo(() => ({ enabled, toggle }), [enabled, toggle]);

  useEffect(() => {
    document.documentElement.dataset.motion = enabled ? 'on' : 'off';
    try {
      window.localStorage.setItem('swiftcare-motion', enabled ? 'on' : 'off');
    } catch {
      // Motion preference remains available for this page when storage is disabled.
    }
  }, [enabled]);

  return (
    <MotionPreferencesContext.Provider value={value}>
      <div className={enabled ? undefined : 'sc-motion-off'} data-motion={enabled ? 'on' : 'off'}>
        {children}
      </div>
    </MotionPreferencesContext.Provider>
  );
}

export function useMotionPreferences(): MotionPreferencesValue {
  return useContext(MotionPreferencesContext);
}
