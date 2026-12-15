import { notFound } from 'next/navigation';
import { LogoHeader } from './components/layout/LogoHeader';
import { LastUpdated } from './components/layout/LastUpdated';
import { categoryLabel, guestPhotoUrl, menuCategories, roundNutrient } from './data/guestMenuModel';
import { readGuestMenu } from './data/readGuestMenu';
import { MenuView, type MenuViewDish } from './MenuView';

// Echte Speisekarte unter /restaurant/<restaurant-id>: nur veröffentlichte Gerichte.
// Noch ohne Beschreibung, „beliebt.“ und Auslastung – siehe TODO.md
export async function RestaurantMenuPage({ restaurantId }: { restaurantId: string }) {
  const menu = await readGuestMenu(restaurantId);
  if (!menu) notFound();

  const dishes: MenuViewDish[] = menu.dishes.map((dish) => ({
    id: dish.id,
    name: dish.name,
    price: dish.price,
    image: guestPhotoUrl(dish.photoPath),
    kcal: roundNutrient(dish.kcal),
    fat: roundNutrient(dish.fat),
    protein: roundNutrient(dish.protein),
    carbs: roundNutrient(dish.carbs),
    href: `/restaurant/${menu.id}/${dish.id}`,
    categories: [categoryLabel(dish.category)],
  }));

  return (
    <>
      <LogoHeader />
      <MenuView restaurantName={menu.name} categories={menuCategories(menu.dishes)} dishes={dishes} />
      {menu.updatedAt && <LastUpdated date={new Date(menu.updatedAt)} />}
    </>
  );
}
