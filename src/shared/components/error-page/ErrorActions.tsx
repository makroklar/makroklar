import { ArrowRight } from 'lucide-react';
import styles from './ErrorPage.module.css';

type Props = {
  /** Wenn gesetzt, steht vorn der Button „Erneut versuchen“ und „Zur Startseite“ wird zum Textlink */
  onRetry?: () => void;
};

// Die Aktionen unter dem Text der Fehlerseiten; <a> statt next/link, damit es auch in global-error läuft
export function ErrorActions({ onRetry }: Props) {
  if (onRetry) {
    return (
      <>
        <button type="button" className={styles.primary} onClick={onRetry}>
          Erneut versuchen
          <ArrowRight aria-hidden className={styles.arrow} />
        </button>
        <a href="/" className={styles.secondary}>
          Zur Startseite
        </a>
      </>
    );
  }
  return (
    <a href="/" className={styles.primary}>
      Zur Startseite
      <ArrowRight aria-hidden className={styles.arrow} />
    </a>
  );
}
