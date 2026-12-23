import { ErrorPage } from './ErrorPage';
import { ErrorActions } from './ErrorActions';
import type { ErrorPageHome } from './home';

type Props = {
  title?: string;
  lead?: string;
  home?: ErrorPageHome;
};

// Die 404-Seite für alle not-found.tsx: Aussehen überall gleich, Text und Linkziel je Bereich anpassbar
export function NotFoundPage({
  title = 'Diese Seite steht nicht auf der Karte.',
  lead = 'Die Seite, die du suchst, gibt es nicht (mehr).',
  home,
}: Props) {
  return (
    <ErrorPage code="404" title={title} lead={lead} home={home}>
      <ErrorActions home={home} />
    </ErrorPage>
  );
}
