import type { Metadata } from 'next';
import { DASHBOARD_HOME } from '@/shared/components/error-page/home';
import { NotFoundPage } from '@/shared/components/error-page/NotFoundPage';

export const metadata: Metadata = {
  title: 'Seite nicht gefunden',
};

// 404 im Restaurantbereich: dieselbe Seite wie app/not-found.tsx mit eigenem Text und Link ins Dashboard
export default function BusinessNotFound() {
  return (
    <NotFoundPage
      title="Das steht nicht in deiner Küche."
      lead="Seite oder Gericht gibt es nicht (mehr)."
      home={DASHBOARD_HOME}
    />
  );
}
