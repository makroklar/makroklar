'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getMenuSession } from './savedMenu';
import { getRecipe } from './restaurantData';
import { DISH_PHOTO_BUCKET } from './dishPhoto';
import { isDishPhotoPath } from './dishPhotoModel';

// Foto am Gericht setzen oder entfernen. Die Datei lädt der Browser vorher direkt in den Bucket hoch
// (Server Actions nehmen nur ~1 MB an); hier wird nur der Pfad gespeichert und aufgeräumt.

export type DishPhotoResult = { status: 'saved' } | { status: 'error'; message: string };

const input = z.strictObject({
  dishId: z.uuid(),
  /** null entfernt das Foto */
  path: z.string().max(200).nullable(),
});

export async function saveDishPhoto(value: unknown): Promise<DishPhotoResult> {
  const parsed = input.safeParse(value);
  if (!parsed.success) return { status: 'error', message: 'Das Foto konnte nicht zugeordnet werden. Bitte lade die Seite neu.' };
  const { dishId, path } = parsed.data;
  try {
    const session = await getMenuSession();
    if (!session.restaurantId || session.error) return { status: 'error', message: session.error ?? 'Bitte melde dich erneut an.' };
    const bucket = session.supabase.storage.from(DISH_PHOTO_BUCKET);
    if (path !== null && !isDishPhotoPath(path, session.restaurantId, dishId)) {
      return { status: 'error', message: 'Das Foto konnte nicht zugeordnet werden. Bitte lade die Seite neu.' };
    }

    // Die generierten Typen kennen NULL als Argument nicht; set_dish_photo entfernt damit das Foto.
    const saved = await session.supabase.rpc('set_dish_photo', { target_dish_id: dishId, new_photo_path: path as string });
    if (saved.error) {
      // Hochgeladene, aber nicht gespeicherte Datei wieder entfernen
      if (path !== null) await bucket.remove([path]);
      return { status: 'error', message: saved.error.code === '42501'
        ? 'Du hast keinen Zugriff auf dieses Gericht. Bitte melde dich erneut an.'
        : 'Das Foto konnte nicht gespeichert werden. Bitte versuche es erneut.' };
    }
    // Altes Foto löschen. Schlägt das fehl, bleibt nur eine verwaiste Datei, die niemand mehr sieht.
    const previous = saved.data;
    if (previous && previous !== path) await bucket.remove([previous]);

    try {
      revalidatePath('/business', 'layout');
      revalidatePath(`/restaurant/${session.restaurantId}`, 'layout');
    } catch { /* gespeichert ist gespeichert */ }
    return { status: 'saved' };
  } catch {
    return { status: 'error', message: 'Das Foto konnte nicht gespeichert werden. Bitte versuche es erneut.' };
  }
}

/**
 * Restaurant und Zeile in dishes zu einem Gericht-Schlüssel (z. B. „manual-<id>“), etwa direkt nach dem
 * ersten Speichern eines neuen Gerichts. null, wenn es das Gericht (noch) nicht gibt.
 */
export async function getDishPhotoTarget(key: unknown): Promise<{ restaurantId: string; dishId: string } | null> {
  if (typeof key !== 'string' || key === '' || key.length > 200) return null;
  try {
    const [session, recipe] = await Promise.all([getMenuSession(), getRecipe(key)]);
    if (!session.restaurantId || session.error || recipe?.kind !== 'dish' || !recipe.dishId) return null;
    return { restaurantId: session.restaurantId, dishId: recipe.dishId };
  } catch {
    return null;
  }
}
