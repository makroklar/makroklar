import { notFound } from 'next/navigation';
import { CarbsBreakdown } from './components/dish-detail/CarbsBreakdown';
import { DishAllergens } from './components/dish-detail/DishAllergens';
import { DishHero } from './components/dish-detail/DishHero';
import { DishInfo } from './components/dish-detail/DishInfo';
import { DishIngredients } from './components/dish-detail/DishIngredients';
import { LastUpdated } from './components/layout/LastUpdated';
import { LogoHeader } from './components/layout/LogoHeader';
import {
  additiveLabels,
  allergenLabels,
  fatProteinUnits,
  formatPrepTime,
  guestPhotoUrl,
  roundNutrient,
} from './data/guestMenuModel';
import { readGuestDish } from './data/readGuestDish';
import styles from './DishDetailPage.module.css';

type Props = { restaurantId: string; dishId: string };

// Echte Detailansicht unter /restaurant/<restaurant-id>/<dish-id>: nur veröffentlichte Gerichte.
// Ohne Foto erscheint ein weißer Kreis. Der FPE-Hinweis bleibt bewusst neutral:
// kein Zeitraum, keine Dosierungsempfehlung.
export async function RestaurantDishPage({ restaurantId, dishId }: Props) {
  const dish = await readGuestDish(restaurantId, dishId);
  if (!dish) notFound();
  const image = guestPhotoUrl(dish.photoPath);

  return (
    <>
      <LogoHeader closeHref={`/restaurant/${dish.restaurant.id}`} />
      <main className={styles.page}>
        <div className={styles.hero}>
          <DishHero name={dish.name} image={image} />
        </div>

        <div className={styles.info}>
          <DishInfo
            name={dish.name}
            price={dish.price}
            duration={formatPrepTime(dish.prepMinutes)}
            durationLabel="Zubereitung"
            // Gleiche Rundung wie auf der Speisekarte, damit beide Seiten dieselben Zahlen zeigen
            kcal={roundNutrient(dish.kcal)}
            fat={roundNutrient(dish.fat)}
            protein={roundNutrient(dish.protein)}
            carbs={roundNutrient(dish.carbs)}
            fpe={fatProteinUnits(dish.fat, dish.protein)}
            hasImage={image !== undefined}
          />
        </div>

        {dish.ingredients.length > 0 && (
          <>
            <div className={styles.carbs}>
              <CarbsBreakdown
                ingredients={dish.ingredients.map((ingredient) => ({
                  name: ingredient.name,
                  amount: ingredient.amount,
                  unit: ingredient.unit,
                  carbsPerPortion: ingredient.carbs,
                  carbsPer100g: ingredient.carbsPer100,
                }))}
              />
            </div>

            <div className={styles.ingredients}>
              <DishIngredients ingredients={dish.ingredients.map((ingredient) => ingredient.name)} />
            </div>
          </>
        )}

        <div className={styles.allergens}>
          <DishAllergens allergens={allergenLabels(dish.allergens)} additives={additiveLabels(dish.additives)} />
        </div>
      </main>
      {dish.updatedAt && <LastUpdated date={new Date(dish.updatedAt)} />}
    </>
  );
}
