import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { FadeScroll } from '@/shared/components/fade-scroll/FadeScroll';
import styles from './DishCard.module.css';

export type DishCardProps = {
  name: string;
  /** Fehlt sie, bleibt der Platz frei, damit alle Karten gleich aufgebaut sind */
  description?: string;
  /** Preis in Euro, z. B. 13.9 – ohne Preis steht dort nichts */
  price?: number | null;
  /** Ohne Bild erscheint ein weißer Kreis mit „Kein Bild“ */
  image?: StaticImageData | string;
  kcal: number;
  /** Nährwerte in Gramm */
  fat: number;
  protein: number;
  carbs: number;
  /** Ziel beim Antippen, z. B. die Detailseite des Gerichts */
  href?: string;
};

// Wie im Design ohne Leerzeichen vor dem Euro-Zeichen: „13,90€“
const formatPrice = (price: number) => `${price.toFixed(2).replace('.', ',')}€`;

// Gericht in der Speisekarte (Figma „Gastansicht“, Component 2) – Bild ragt links über die Karte
export function DishCard({ name, description, price, image, kcal, fat, protein, carbs, href }: DishCardProps) {
  const card = (
    <article className={styles.dishCard}>
      <div className={styles.imageWrapper}>
        {image ? (
          <Image className={styles.image} src={image} alt={name} fill sizes="117px" />
        ) : (
          <div className={styles.placeholder}>Kein Bild</div>
        )}
      </div>

      <div className={styles.card}>
        <div className={styles.header}>
          <h3 className={styles.name}>{name}</h3>
          {price != null && <span className={styles.price}>{formatPrice(price)}</span>}
        </div>
        {description ? (
          <p className={styles.description}>{description}</p>
        ) : (
          <div className={styles.description} aria-hidden />
        )}

        <FadeScroll as="ul" className={styles.nutrients} aria-label="Nährwerte">
          <li className={styles.chip}>{kcal} Kcal</li>
          <li className={styles.chip}>{fat}g Fett</li>
          <li className={styles.chip}>{protein}g Protein</li>
          <li className={`${styles.chip} ${styles.chipCarbs}`}>{carbs}g KH</li>
        </FadeScroll>
      </div>
    </article>
  );

  // Die ganze Karte ist der Link – so bleiben die Nährwerte auf dem Handy seitlich scrollbar
  if (!href) return card;
  return (
    <Link href={href} className={styles.link}>
      {card}
    </Link>
  );
}
