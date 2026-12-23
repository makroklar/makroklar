'use client';

import { DASHBOARD_HOME } from '@/shared/components/error-page/home';
import { ServerErrorPage } from '@/shared/components/error-page/ServerErrorPage';

// Unerwartete Fehler im Restaurantbereich: wie app/error.tsx, führt aber zurück ins Dashboard
export default function BusinessError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ServerErrorPage digest={error.digest} retry={retry} home={DASHBOARD_HOME} />;
}
