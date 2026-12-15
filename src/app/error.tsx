'use client';

// Poppins lokal gehostet (DSGVO) – wie in der Landingpage
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/900.css';
import { ErrorPage } from '@/shared/components/error-page/ErrorPage';
import { ErrorActions } from '@/shared/components/error-page/ErrorActions';

// Fängt unerwartete Fehler in allen Bereichen ab (Datenbank, Netzwerk, Bugs)
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorPage
      code="500"
      title="Bei uns ist etwas schiefgelaufen."
      lead="Das liegt nicht an dir. Versuch es gleich noch einmal."
    >
      <ErrorActions onRetry={reset} />
    </ErrorPage>
  );
}
