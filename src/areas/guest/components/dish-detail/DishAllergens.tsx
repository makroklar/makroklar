import styles from './DishAllergens.module.css';

type DishAllergensProps = {
  allergens: string[];
  /** Kennzeichnungspflichtige Zusatzstoffe; ohne Angabe erscheint die Zeile nicht */
  additives?: string[];
};

// Enthaltene Allergene in der Detailansicht (Figma „Gastansicht“, Text 263:142), darunter die Zusatzstoffe.
// Ohne Allergene steht „keine angegeben“ – bewusst nicht „enthält keine“, das kann nur das Restaurant zusagen
export function DishAllergens({ allergens, additives = [] }: DishAllergensProps) {
  return (
    <section className={styles.allergens} aria-labelledby="dish-allergens-title">
      <h2 id="dish-allergens-title" className={styles.title}>
        Enthält:
      </h2>
      <p className={styles.list}>{allergens.length > 0 ? allergens.join(', ') : 'keine Allergene angegeben'}</p>
      {additives.length > 0 && (
        <>
          <h2 className={`${styles.title} ${styles.additivesTitle}`}>Zusatzstoffe:</h2>
          <p className={styles.list}>{additives.join(', ')}</p>
        </>
      )}
    </section>
  );
}
