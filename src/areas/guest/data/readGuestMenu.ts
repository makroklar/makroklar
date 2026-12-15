import 'server-only';
import { cache } from 'react';
import { createClient } from '@/shared/supabase/server';
import { isUuid, type GuestMenu } from './guestMenuModel';

// Speisekarte eines Restaurants für Gäste. null, wenn es das Restaurant nicht gibt.
// cache(): Seite und generateMetadata fragen im selben Request nur einmal.
export const readGuestMenu = cache(async (restaurantId: string): Promise<GuestMenu | null> => {
  if (!isUuid(restaurantId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_guest_menu', { target_restaurant_id: restaurantId });
  if (error) throw new Error(`Speisekarte konnte nicht geladen werden: ${error.message}`);
  return (data as GuestMenu | null) ?? null;
});
