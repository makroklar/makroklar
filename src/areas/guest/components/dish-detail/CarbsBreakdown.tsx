import styles from './CarbsBreakdown.module.css';

export type CarbsIngredient = {
  name: string;
  /** Menge der Zutat in der Portion */
  amount: number;
  /** Einheit der Menge, Standard Gramm */
  unit?: 'g' | 'ml';
  /** Kohlenhydrate in Gramm; null, wenn kein Wert vorliegt (dann steht dort „–“) */
  carbsPerPortion: number | null;
  /** Kohlenhydrate pro 100 g bzw. 100 ml */
  carbsPer100g: number | null;
};

const gramFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const carbsChip = (value: number | null) => (value == null ? '–' : `${gramFormat.format(value)}g KH`);

// Kohlenhydrate je Zutat (Figma „Gastansicht“, Rectangle 5 in „Detailansicht“) – Titel steht in der Kopfzeile der Tabelle
export function CarbsBreakdown({ ingredients }: { ingredients: CarbsIngredient[] }) {
  const per100Label = ingredients.some((ingredient) => ingredient.unit === 'ml') ? 'Pro 100g/ml' : 'Pro 100g';
  return (
    <table className={styles.card}>
      <thead>
        <tr>
          <th scope="col" className={styles.title}>
            Kohlenhydrate aufgeschlüsselt
          </th>
          <th scope="col" className={styles.columnHead}>
            Pro Portion
          </th>
          <th scope="col" className={`${styles.columnHead} ${styles.lastColumn}`}>
            {per100Label}
          </th>
        </tr>
      </thead>
      <tbody>
        {/* Index als Schlüssel: dieselbe Zutat kann zweimal vorkommen (z. B. direkt und in einer Basis gleichen Namens) */}
        {ingredients.map(({ name, amount, unit = 'g', carbsPerPortion, carbsPer100g }, index) => (
          <tr key={index}>
            <th scope="row" className={styles.ingredient}>
              {name} ({gramFormat.format(amount)}
              {unit})
            </th>
            <td className={styles.value}>
              <span className={styles.chip}>{carbsChip(carbsPerPortion)}</span>
            </td>
            <td className={`${styles.value} ${styles.lastColumn}`}>
              <span className={styles.chip}>{carbsChip(carbsPer100g)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
