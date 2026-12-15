import type { Metadata } from 'next';
import { RestaurantDishPage } from '@/areas/guest/RestaurantDishPage';
import { readGuestDish } from '@/areas/guest/data/readGuestDish';

type Props = { params: Promise<{ restaurantId: string; dishId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { restaurantId, dishId } = await params;
  const dish = await readGuestDish(restaurantId, dishId);
  return { title: dish ? `${dish.name} – ${dish.restaurant.name}` : 'Gericht nicht gefunden' };
}

export default async function Page({ params }: Props) {
  const { restaurantId, dishId } = await params;
  return <RestaurantDishPage restaurantId={restaurantId} dishId={dishId} />;
}
