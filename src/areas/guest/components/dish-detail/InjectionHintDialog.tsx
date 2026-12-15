'use client';

import { useEffect, useRef } from 'react';
import styles from './InjectionHintDialog.module.css';

type InjectionHintDialogProps = {
  open: boolean;
  /** Fett-Protein-Einheiten des Gerichts */
  fpe: number;
  /** Zeitraum, in dem der BZ noch ansteigen kann, z. B. „6-8“ – nur für das Figma-Beispiel unter /guest.
   *  Ohne Angabe (echte Gerichte): neutrale Erklärung der FPE. Keine Zeiträume, keine Aufforderung zum Spritzen
   *  oder Aufteilen der Dosis und kein Abgleich mit dem Foto „bevor du spritzt“ – makroklar gibt keine
   *  Therapie-Empfehlung. Auch nicht wieder einbauen, wenn es Fotos gibt; vorher fachlich und rechtlich klären */
  hours?: string;
  onConfirm: () => void;
};

const fpeFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

// Hinweis zu Fett & Protein (Figma „Gastansicht“, Frame 300:803) – schließt nur über „Verstanden“.
// Mit hours der Figma-Text, ohne hours die neutrale Fassung für echte Gerichte
export function InjectionHintDialog({ open, fpe, hours, onConfirm }: InjectionHintDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="injection-hint-title"
      // Escape soll den Hinweis nicht wegklicken – er muss bestätigt werden
      onCancel={(event) => event.preventDefault()}
    >
      {hours ? (
        <>
          <h2 id="injection-hint-title" className={styles.title}>
            Hinweis fürs Insulinspritzen
          </h2>
          <p className={styles.text}>Achtung, Fett &amp; Protein!</p>
          <p className={styles.text}>
            {/* Werte fett und mit Einheit in einer Zeile, auch „6-8“ wird nicht am Bindestrich getrennt */}
            Dieser Wert enthält <strong className={styles.value}>{fpeFormat.format(fpe)} FPE</strong> und kann deinen{' '}
            <strong className={styles.value}>BZ</strong> noch ca.&nbsp;<strong className={styles.value}>{hours} Stunden</strong>{' '}
            nach dem Essen ansteigen lassen.
          </p>
          <p className={styles.text}>Überlege, deine Insulindosis aufzuteilen.</p>
          <p className={`${styles.text} ${styles.spaced}`}>
            Bitte gleiche die Portion visuell mit dem Referenzfoto ab, bevor du spritzt.
          </p>
        </>
      ) : (
        <>
          <h2 id="injection-hint-title" className={styles.title}>
            Fett-Protein-Einheiten (FPE)
          </h2>
          <p className={styles.text}>
            Eine Portion enthält ca. <strong className={styles.value}>{fpeFormat.format(fpe)} FPE</strong>{' '}
            (Fett-Protein-Einheiten). Fett und Protein können den <strong className={styles.value}>BZ</strong> auch
            später nach dem Essen noch ansteigen lassen.
          </p>
          <p className={styles.text}>
            Die Werte sind Richtwerte des Restaurants und ersetzen keine Beratung durch dein Diabetes-Team.
          </p>
        </>
      )}
      <button type="button" className={styles.button} onClick={onConfirm} autoFocus>
        Verstanden
      </button>
    </dialog>
  );
}
