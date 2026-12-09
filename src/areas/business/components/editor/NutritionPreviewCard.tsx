import type { NutritionPreview } from '../../data/nutritionPreview';
import ui from '../dashboard/Dashboard.module.css';
import styles from './NutritionPreviewCard.module.css';

const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

// Live-Vorschau im Rezept-Editor, gleiche Darstellung wie in der LMIV-Freigabe
export function NutritionPreviewCard({ preview }: { preview: NutritionPreview }) {
  return (
    <section className={`${ui.card} ${ui.cardBordered}`} aria-labelledby="nutrition-preview-title" aria-live="polite">
      <h2 id="nutrition-preview-title" className={ui.cardTitle}>Nährwerte pro Portion</h2>
      {preview.status === 'complete' ? (
        <>
          <dl className={styles.values}>
            <div><dt>Kalorien</dt><dd>{number.format(preview.nutrition.energyKcal)} kcal</dd></div>
            <div><dt>Kohlenhydrate</dt><dd>{number.format(preview.nutrition.carbohydrateG)} g</dd></div>
            <div><dt>Fett</dt><dd>{number.format(preview.nutrition.fatG)} g</dd></div>
            <div><dt>Protein</dt><dd>{number.format(preview.nutrition.proteinG)} g</dd></div>
            <div><dt>FPE</dt><dd>{number.format(preview.nutrition.fpe)}</dd></div>
          </dl>
          <p className={styles.note}>Vorschau aus deinen Eingaben. Gespeichert wird beim Klick auf „Speichern“.</p>
        </>
      ) : (
        <p className={styles.note}>
          {preview.status === 'empty'
            ? 'Füge Zutaten mit Mengen hinzu, dann siehst du hier die Nährwerte.'
            : `Noch unvollständig: Menge oder Nährwerte fehlen für ${preview.missing.join(', ')}.`}
        </p>
      )}
    </section>
  );
}
