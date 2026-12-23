import { ArrowRight } from 'lucide-react';
import { LANDING_HOME, type ErrorPageHome } from './home';
import styles from './ErrorPage.module.css';

type Props = {
  /** Wenn gesetzt, steht vorn der Button „Erneut versuchen“ und der Link zur Startseite wird zum Textlink */
  onRetry?: () => void;
  /** Ziel des Links, z. B. das Dashboard; Standard ist die Startseite */
  home?: ErrorPageHome;
};

// Die Aktionen unter dem Text der Fehlerseiten; <a> statt next/link, damit es auch in global-error läuft
export function ErrorActions({ onRetry, home = LANDING_HOME }: Props) {
  if (onRetry) {
    return (
      <>
        <button type="button" className={styles.primary} onClick={onRetry}>
          Erneut versuchen
          <ArrowRight aria-hidden className={styles.arrow} />
        </button>
        <a href={home.href} className={styles.secondary}>
          {home.label}
        </a>
      </>
    );
  }
  return (
    <a href={home.href} className={styles.primary}>
      {home.label}
      <ArrowRight aria-hidden className={styles.arrow} />
    </a>
  );
}
