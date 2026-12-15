import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/supabase/database.types';
import { getMenuSession } from './savedMenu';
import type { DishPhoto } from './dishPhotoModel';

// Fotos der Gerichte im privaten Bucket dish-photos (Pfad <restaurant-id>/<dish-id>/<datei>).
// Lesen, Hochladen und Löschen regeln die Storage-Policies aus 20261209000100_add_guest_content.sql:
// nur Owner des Restaurants, und nur solange es das Gericht in dishes gibt.

export const DISH_PHOTO_BUCKET = 'dish-photos';

/** Foto-Angaben für den Editor; null, wenn das Gericht (noch) keine Zeile in dishes hat. */
export async function getDishPhoto(dishId: string | undefined): Promise<DishPhoto | null> {
  if (!dishId) return null;
  try {
    const session = await getMenuSession();
    if (!session.restaurantId || session.error) return null;
    const { data, error } = await session.supabase.from('dishes').select('photo_path')
      .eq('id', dishId).eq('restaurant_id', session.restaurantId).maybeSingle();
    if (error || !data) return null;
    // Signierte Adresse nur für den Owner im Dashboard; Gäste laden über /restaurant/…/foto/…
    const signed = data.photo_path
      ? await session.supabase.storage.from(DISH_PHOTO_BUCKET).createSignedUrl(data.photo_path, 60 * 60)
      : null;
    return { dishId, restaurantId: session.restaurantId, url: signed?.data?.signedUrl ?? null };
  } catch {
    return null;
  }
}

/**
 * Alle Fotos eines Gerichts aus dem Bucket löschen. Muss VOR dem Löschen der Zeile in dishes laufen:
 * Danach erlauben die Storage-Policies dem Owner das Löschen nicht mehr (sie prüfen über dishes).
 * Direktes DELETE auf storage.objects (z. B. per Trigger) verbietet Supabase.
 */
export async function removeDishPhotos(
  supabase: SupabaseClient<Database>, restaurantId: string, dishId: string,
): Promise<{ error: string | null }> {
  const folder = `${restaurantId}/${dishId}`;
  const listed = await supabase.storage.from(DISH_PHOTO_BUCKET).list(folder, { limit: 100 });
  if (listed.error) return { error: listed.error.message };
  const paths = (listed.data ?? []).map(file => `${folder}/${file.name}`);
  if (paths.length === 0) return { error: null };
  const removed = await supabase.storage.from(DISH_PHOTO_BUCKET).remove(paths);
  return { error: removed.error?.message ?? null };
}
