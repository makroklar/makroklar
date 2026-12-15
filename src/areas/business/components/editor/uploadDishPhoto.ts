'use client';

import { createClient } from '@/shared/supabase/client';
import { newDishPhotoPath } from '../../data/dishPhotoModel';
import { saveDishPhoto } from '../../data/saveDishPhotoAction';

/**
 * Foto eines Gerichts hochladen und am Gericht speichern. Gibt bei Erfolg null zurück, sonst den Fehlertext.
 * Direkt aus dem Browser in den Bucket, weil Server Actions nur kleine Anfragen annehmen;
 * Größe (5 MB) und Format prüft der Bucket zusätzlich selbst. Das alte Foto löscht saveDishPhoto.
 */
export async function uploadDishPhoto(target: { restaurantId: string; dishId: string }, blob: Blob): Promise<string | null> {
  const path = newDishPhotoPath(target.restaurantId, target.dishId, blob.type, crypto.randomUUID());
  if (!path) return 'Dieses Bildformat kann nicht gespeichert werden. Bitte ein JPG oder PNG verwenden.';
  try {
    const uploaded = await createClient().storage.from('dish-photos')
      .upload(path, blob, { contentType: blob.type, upsert: false });
    if (uploaded.error) return 'Das Foto konnte nicht hochgeladen werden. Bitte versuche es erneut.';
    const result = await saveDishPhoto({ dishId: target.dishId, path });
    return result.status === 'error' ? result.message : null;
  } catch {
    return 'Das Foto konnte nicht gespeichert werden. Bitte versuche es erneut.';
  }
}
