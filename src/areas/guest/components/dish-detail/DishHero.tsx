import Image, { type StaticImageData } from 'next/image';
import styles from './DishHero.module.css';

type DishHeroProps = {
  name: string;
  /** Ohne Bild erscheint ein weißer Kreis mit „Kein Bild“, wie in der Speisekarte */
  image?: StaticImageData | string;
};

// Bildbereich oben in der Detailansicht eines Gerichts (Figma „Gastansicht“, Frame „Detailansicht“, Bild 25:516).
// Der Zurück-Pfeil sitzt im LogoHeader darüber
export function DishHero({ name, image }: DishHeroProps) {
  return (
    <div className={styles.hero}>
      <div className={styles.imageArea}>
        <div className={styles.imageWrapper}>
          {image ? (
            // Fotos aus dem Dashboard (Adresse als Text) haben das Format des Zuschnitts im Editor (1,1 : 1)
            // und keinen durchsichtigen Überstand wie die Figma-Pizza, sitzen also nicht höher
            typeof image === 'string'
              ? <Image className={`${styles.image} ${styles.photo}`} src={image} alt={name} width={1100} height={1000} sizes="310px" priority />
              : <Image className={styles.image} src={image} alt={name} width={1635} height={2000} sizes="310px" priority />
          ) : (
            <div className={styles.placeholder}>Kein Bild</div>
          )}
        </div>
      </div>

      {/* Ohne Foto gibt es keine abgebildete Portion, auf die sich der Hinweis beziehen könnte */}
      {image && <p className={styles.hint}>Die abgebildete Portion dient als Vergleichswert für die Nährwerte.</p>}
    </div>
  );
}
