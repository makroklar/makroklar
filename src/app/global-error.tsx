'use client';

import '@/shared/styles/variables.css';
import '@/shared/styles/global.css';
// Poppins lokal gehostet (DSGVO) – wie in der Landingpage
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/900.css';
import { ErrorPage } from '@/shared/components/error-page/ErrorPage';
import { ErrorActions } from '@/shared/components/error-page/ErrorActions';

// Letzter Fallback, wenn sogar das Wurzel-Layout abstürzt – ersetzt es und braucht daher eigenes html/body
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="de">
      <body>
        <ErrorPage
          code="500"
          title="Bei uns ist etwas schiefgelaufen."
          lead="Das liegt nicht an dir. Versuch es gleich noch einmal."
        >
          <ErrorActions onRetry={reset} />
        </ErrorPage>
      </body>
    </html>
  );
}
