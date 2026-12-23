import type { Metadata } from 'next';
// 900 für die große Zahl; die übrigen Schnitte lädt BusinessLayout
import '@fontsource/poppins/900.css';
import { DASHBOARD_HOME } from '@/shared/components/error-page/home';
import { ErrorPage } from '@/shared/components/error-page/ErrorPage';
import { ErrorActions } from '@/shared/components/error-page/ErrorActions';

export const metadata: Metadata = {
  title: 'Seite nicht gefunden',
};

// 404 im Restaurantbereich, z. B. bei gelöschten Gerichten oder veralteten Links
export default function BusinessNotFound() {
  return (
    <ErrorPage
      code="404"
      title="Das steht nicht in deiner Küche."
      lead="Die Seite oder das Gericht, das du suchst, gibt es nicht (mehr)."
      home={DASHBOARD_HOME}
    >
      <ErrorActions home={DASHBOARD_HOME} />
    </ErrorPage>
  );
}
