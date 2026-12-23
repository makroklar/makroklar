'use client';

import { ErrorPage } from './ErrorPage';
import { ErrorActions } from './ErrorActions';
import type { ErrorPageHome } from './home';

// Die 500-Seite für alle error.tsx und global-error.tsx, damit die Texte nur an einer Stelle stehen
export function ServerErrorPage({ digest, retry, home }: { digest?: string; retry: () => void; home?: ErrorPageHome }) {
  return (
    <ErrorPage
      code="500"
      title="Bei uns ist etwas schiefgelaufen."
      lead="Das liegt nicht an dir. Versuch es gleich noch einmal."
      digest={digest}
      home={home}
    >
      <ErrorActions onRetry={retry} home={home} />
    </ErrorPage>
  );
}
