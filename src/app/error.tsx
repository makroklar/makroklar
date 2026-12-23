'use client';

// Poppins lokal gehostet (DSGVO) – wie in der Landingpage
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/900.css';
import { ServerErrorPage } from '@/shared/components/error-page/ServerErrorPage';

// Fängt unerwartete Fehler in allen Bereichen ab (Datenbank, Netzwerk, Bugs).
// retry statt reset: lädt die Daten neu, reset würde nur denselben Fehler noch einmal zeichnen
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ServerErrorPage digest={error.digest} retry={retry} />;
}
