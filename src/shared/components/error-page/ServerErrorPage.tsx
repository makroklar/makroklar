'use client';

import { ErrorPage } from './ErrorPage';
import { ErrorActions } from './ErrorActions';

// Die 500-Seite für error.tsx und global-error.tsx, damit die Texte nur an einer Stelle stehen
export function ServerErrorPage({ digest, reset }: { digest?: string; reset: () => void }) {
  return (
    <ErrorPage
      code="500"
      title="Bei uns ist etwas schiefgelaufen."
      lead="Das liegt nicht an dir. Versuch es gleich noch einmal."
      digest={digest}
    >
      <ErrorActions onRetry={reset} />
    </ErrorPage>
  );
}
