import type { ReactNode } from 'react';
// Poppins lokal gehostet (DSGVO) – keine Anfragen an Google Fonts
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import '@fontsource/poppins/900.css';
import { GuestFooter } from './components/layout/GuestFooter';
import { LastUpdated } from './components/layout/LastUpdated';
import styles from './GuestLayout.module.css';
import { GuestHistoryTracker } from './navigation/guestHistory';

// Beispielseiten unter /guest: Zeitpunkt des Builds, da die Seiten beim Deployment statisch erzeugt werden
const buildTime = new Date();

type GuestLayoutProps = {
  children: ReactNode;
  /** null: Die Seite zeigt den Stand selbst an (echte Daten unter /restaurant) */
  lastUpdated?: Date | null;
};

// Layout der Gastansicht (Figma-Datei 2) – mobile-first
export function GuestLayout({ children, lastUpdated = buildTime }: GuestLayoutProps) {
  return (
    <div className={styles.layout} data-area="guest">
      <GuestHistoryTracker />
      {children}
      {lastUpdated && <LastUpdated date={lastUpdated} />}
      <GuestFooter />
    </div>
  );
}
