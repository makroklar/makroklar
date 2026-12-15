import 'server-only';
import { cache } from 'react';
import { createClient } from '@/shared/supabase/server';
import { isUuid, type GuestDish } from './guestMenuModel';

// Ein veröffentlichtes Gericht für Gäste. null, wenn es das Gericht nicht (mehr) öffentlich gibt
// oder es nicht zu diesem Restaurant gehört.
// cache(): Seite und generateMetadata fragen im selben Request nur einmal.
export const readGuestDish = cache(async (restaurantId: string, dishId: string): Promise<GuestDish | null> => {
  if (!isUuid(restaurantId) || !isUuid(dishId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_guest_dish', {
    target_restaurant_id: restaurantId,
    target_dish_id: dishId,
  });
  if (error) throw new Error(`Gericht konnte nicht geladen werden: ${error.message}`);
  return (data as GuestDish | null) ?? null;
});
