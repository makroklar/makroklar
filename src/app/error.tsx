'use client';

// Poppins lokal gehostet (DSGVO) – wie in der Landingpage
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/900.css';
import { ServerErrorPage } from '@/shared/components/error-page/ServerErrorPage';

// Fängt unerwartete Fehler in allen Bereichen ab (Datenbank, Netzwerk, Bugs)
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ServerErrorPage digest={error.digest} reset={reset} />;
}
