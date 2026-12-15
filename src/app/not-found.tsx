import type { Metadata } from 'next';
// Poppins lokal gehostet (DSGVO) – wie in der Landingpage
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/900.css';
import { ErrorPage } from '@/shared/components/error-page/ErrorPage';
import { ErrorActions } from '@/shared/components/error-page/ErrorActions';

export const metadata: Metadata = {
  title: 'Seite nicht gefunden',
};

export default function NotFound() {
  return (
    <ErrorPage
      code="404"
      title="Diese Seite steht nicht auf der Karte."
      lead="Die Seite, die du suchst, gibt es nicht (mehr)."
    >
      <ErrorActions />
    </ErrorPage>
  );
}
