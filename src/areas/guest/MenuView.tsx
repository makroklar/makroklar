'use client';

import { useState } from 'react';
import { DishCard, type DishCardProps } from './components/menu/DishCard';
import { MenuHeader } from './components/menu/MenuHeader';
import styles from './MenuView.module.css';

export type MenuViewDish = Omit<DishCardProps, 'href'> & {
  id: string;
  href: string;
  /** Reiter der Kategorie-Leiste, in denen das Gericht erscheint, z. B. ['beliebt.', 'Hauptspeise.'] */
  categories: string[];
};

type MenuViewProps = {
  restaurantName: string;
  occupancy?: string;
  categories: string[];
  dishes: MenuViewDish[];
};

// Speisekarte mit Kategorie-Auswahl (Figma „Gastansicht“, Frame „Übersicht“) – für Beispiel- und echte Daten
export function MenuView({ restaurantName, occupancy, categories, dishes }: MenuViewProps) {
  const [activeCategory, setActiveCategory] = useState(categories[0] ?? '');
  const visible = dishes.filter((dish) => dish.categories.includes(activeCategory));

  return (
    <main className={styles.menu}>
      <MenuHeader
        restaurantName={restaurantName}
        occupancy={occupancy}
        categories={categories}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
      />

      {visible.length > 0 ? (
        <ul className={styles.dishes}>
          {visible.map(({ id, categories: _categories, ...dish }) => (
            <li key={id}>
              <DishCard {...dish} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          {dishes.length === 0
            ? 'Hier stehen bald die Gerichte dieses Restaurants.'
            : 'In dieser Kategorie gibt es noch keine Gerichte.'}
        </p>
      )}
    </main>
  );
}
