'use server';

import { revalidatePath } from 'next/cache';
import { getMenuSession } from './savedMenu';
import { restaurantProfileInput } from './restaurantProfile';

// Restaurantdaten im Profil speichern. Die Datenbank erlaubt das Schreiben nur dem Owner
// des eigenen Restaurants (RLS restaurants_update_own) und nur für diese Spalten.

export type ProfileResult = { status: 'saved' } | { status: 'error'; message: string };

export async function saveRestaurantProfile(input: unknown): Promise<ProfileResult> {
  const parsed = restaurantProfileInput.safeParse(input);
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Bitte prüfe deine Eingaben.' };
  }
  try {
    const session = await getMenuSession();
    if (!session.restaurantId) return { status: 'error', message: session.error ?? 'Bitte melde dich erneut an.' };
    const { street, postalCode, city, website } = parsed.data;
    // select() bestätigt, dass wirklich eine Zeile geändert wurde (RLS filtert sonst stillschweigend).
    const { data, error } = await session.supabase.from('restaurants')
      .update({ street, postal_code: postalCode, city, website })
      .eq('id', session.restaurantId).select('id');
    if (error) {
      return { status: 'error', message: error.code === '23514'
        ? 'Bitte prüfe Anschrift und Website.' : 'Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.' };
    }
    if (!data || data.length !== 1) return { status: 'error', message: 'Du hast keinen Zugriff auf dieses Restaurant.' };
    try { revalidatePath('/business/profil'); } catch { /* gespeichert ist gespeichert */ }
    return { status: 'saved' };
  } catch {
    return { status: 'error', message: 'Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.' };
  }
}
