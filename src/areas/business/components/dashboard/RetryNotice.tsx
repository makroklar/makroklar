'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import ui from './Dashboard.module.css';

// Ladefehler mit „Erneut versuchen“: lädt die Daten der Seite neu, ohne den Rest zu verwerfen.
export function RetryNotice({ message }: { message: string }) {
  const router = useRouter();
  const [pending, startRetry] = useTransition();
  return (
    <div className={ui.retryNotice} role="alert">
      <p className={ui.errorNotice}>{message}</p>
      <button className={`${ui.secondaryButton} ${ui.small}`} type="button" disabled={pending}
        onClick={() => startRetry(() => router.refresh())}>
        {pending ? 'Wird geladen…' : 'Erneut versuchen'}
      </button>
    </div>
  );
}
