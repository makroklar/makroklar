'use client';

import '@/shared/styles/variables.css';
import '@/shared/styles/global.css';
// Poppins lokal gehostet (DSGVO) – wie in der Landingpage
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/900.css';
import { ServerErrorPage } from '@/shared/components/error-page/ServerErrorPage';

// Letzter Fallback, wenn sogar das Wurzel-Layout abstürzt – ersetzt es und braucht daher eigenes html/body
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="de">
      <body>
        <ServerErrorPage digest={error.digest} retry={retry} />
      </body>
    </html>
  );
}
