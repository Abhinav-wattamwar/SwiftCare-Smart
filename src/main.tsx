import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { MotionPreferencesProvider } from './components/MotionPreferences.tsx';
import { ThemePreferencesProvider } from './components/ThemePreferences.tsx';

createRoot(document.getElementById('root')!).render(
  <MotionPreferencesProvider>
    <ThemePreferencesProvider>
      <App />
    </ThemePreferencesProvider>
  </MotionPreferencesProvider>,
);
