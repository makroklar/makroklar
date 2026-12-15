import { LogoHeader } from './components/layout/LogoHeader';
import { POPULAR, demoDishes, demoRestaurant } from './data/demoMenu';
import { MenuView, type MenuViewDish } from './MenuView';

// Beispiel-Speisekarte unter /guest (Figma-Daten). Die echte Speisekarte liegt unter /restaurant/<id>
const dishes: MenuViewDish[] = demoDishes.map(({ category, popular, ...dish }) => ({
  ...dish,
  // Alle Beispielgerichte führen zur Beispiel-Detailseite
  href: '/guest/dish',
  categories: popular ? [POPULAR, category] : [category],
}));

export function MenuPage() {
  return (
    <>
      <LogoHeader />
      <MenuView
        restaurantName={demoRestaurant.name}
        occupancy={demoRestaurant.occupancy}
        categories={demoRestaurant.categories}
        dishes={dishes}
      />
    </>
  );
}
