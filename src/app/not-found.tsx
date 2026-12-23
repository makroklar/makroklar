import type { Metadata } from 'next';
// Poppins lokal gehostet (DSGVO) – wie in der Landingpage
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/900.css';
import { NotFoundPage } from '@/shared/components/error-page/NotFoundPage';

export const metadata: Metadata = {
  title: 'Seite nicht gefunden',
};

export default function NotFound() {
  return <NotFoundPage />;
}
