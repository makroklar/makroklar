import type { Metadata } from 'next';
import { RestaurantMenuPage } from '@/areas/guest/RestaurantMenuPage';
import { readGuestMenu } from '@/areas/guest/data/readGuestMenu';

type Props = { params: Promise<{ restaurantId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const menu = await readGuestMenu((await params).restaurantId);
  return { title: menu ? `${menu.name} – Speisekarte` : 'Speisekarte nicht gefunden' };
}

export default async function Page({ params }: Props) {
  return <RestaurantMenuPage restaurantId={(await params).restaurantId} />;
}
