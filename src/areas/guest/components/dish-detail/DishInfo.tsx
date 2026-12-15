'use client';

import { useState } from 'react';
import { IconClock } from '@/shared/components/icons/IconClock';
import { InjectionHintDialog } from './InjectionHintDialog';
import styles from './DishInfo.module.css';

type DishInfoProps = {
  name: string;
  /** Preis in Euro, z. B. 13.9 – ohne Preis steht dort nichts */
  price?: number | null;
  /** Dauer, z. B. „ca. 15-25min“ – ohne Angabe entfällt die Zeile */
  duration?: string | null;
  /** Beschriftung vor der Dauer, Standard „Aktuelle Dauer“ */
  durationLabel?: string;
  kcal: number;
  /** Nährwerte in Gramm */
  fat: number;
  protein: number;
  carbs: number;
  /** Fett-Protein-Einheiten */
  fpe: number;
  /** Zeitraum, in dem der BZ durch Fett & Protein noch ansteigen kann, z. B. „6-8“. Ohne Angabe zeigt der Hinweis
   *  einen neutralen Text ohne Zeitraum und ohne Dosierungsempfehlung (so bei echten Gerichten) */
  fpeHours?: string;
  /** Gibt es ein Foto der Portion? Ohne Foto heißt es „eine Portion“ statt „abgebildete Portion“ */
  hasImage?: boolean;
};

// Wie in der DishCard ohne Leerzeichen vor dem Euro-Zeichen: „13,90€“
const formatPrice = (price: number) => `${price.toFixed(2).replace('.', ',')}€`;
const fpeFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

// Infoblock der Detailansicht (Figma „Gastansicht“, Rectangle 98 in „Detailansicht“):
// Name, Preis, Dauer und Nährwerte der abgebildeten Portion – das „i“ öffnet den Hinweis fürs Insulinspritzen
export function DishInfo({
  name,
  price,
  duration,
  durationLabel = 'Aktuelle Dauer',
  kcal,
  fat,
  protein,
  carbs,
  fpe,
  fpeHours,
  hasImage = true,
}: DishInfoProps) {
  const [hintOpen, setHintOpen] = useState(false);

  const nutrients = [
    { value: kcal, unit: '', label: 'Kcal' },
    { value: fat, unit: 'g', label: 'Fett' },
    { value: protein, unit: 'g', label: 'Protein' },
    { value: carbs, unit: 'g', label: 'KH', highlight: true },
  ];

  return (
    <section className={styles.info} aria-labelledby="dish-info-name">
      <h1 id="dish-info-name" className={styles.name}>
        {name}
      </h1>
      {price != null && <p className={styles.price}>{formatPrice(price)}</p>}

      {duration && (
        <p className={styles.duration}>
          <span className={styles.durationIcon}>
            <IconClock size={16} />
          </span>
          <span className={styles.durationLabel}>
            {durationLabel}: <strong>{duration}</strong>
          </span>
        </p>
      )}

      <p className={styles.portionLabel}>{hasImage ? 'abgebildete Portion entspricht:' : 'eine Portion entspricht:'}</p>
      <ul className={styles.nutrients} aria-label="Nährwerte">
        {nutrients.map(({ value, unit, label, highlight }) => (
          <li key={label} className={`${styles.tile} ${highlight ? styles.tileHighlight : ''}`}>
            <span className={styles.tileValue}>
              {value}
              {unit}
            </span>
            <span className={styles.tileLabel}>{label}</span>
          </li>
        ))}
        {/* FPE-Kachel und „i“ in einem: die ganze Kachel öffnet den Hinweis fürs Insulinspritzen */}
        <li>
          <button
            type="button"
            className={`${styles.tile} ${styles.tileHighlight} ${styles.fpeButton}`}
            onClick={() => setHintOpen(true)}
            aria-label={
              fpeHours
                ? `${fpeFormat.format(fpe)} FPE – Hinweis fürs Insulinspritzen anzeigen`
                : `${fpeFormat.format(fpe)} FPE – Erklärung anzeigen`
            }
          >
            <span className={styles.tileValue}>{fpeFormat.format(fpe)}</span>
            <span className={styles.tileLabel}>FPE</span>
            <span className={styles.infoBadge} aria-hidden="true">
              i
            </span>
          </button>
        </li>
      </ul>

      <p className={styles.notice}>
        Alle Angaben stammen vom Restaurant und sind Richtwerte zur Orientierung. Portionsgrößen und Zubereitungszeiten können variieren.
      </p>

      <InjectionHintDialog open={hintOpen} fpe={fpe} hours={fpeHours} onConfirm={() => setHintOpen(false)} />
    </section>
  );
}
