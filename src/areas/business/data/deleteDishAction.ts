'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getMenuSession } from './savedMenu';

export type DeleteDishResult = { status: 'deleted' }
  | { status: 'error'; message: string; reload?: boolean };

const inputSchema = z.strictObject({ dishId: z.uuid(), version: z.number().int().positive() });

export async function deleteDish(input: unknown): Promise<DeleteDishResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { status: 'error', message: 'Das Gericht konnte nicht zugeordnet werden. Bitte lade die Seite neu.', reload: true };
  try {
    const session = await getMenuSession();
    if (!session.restaurantId || session.error) return {
      status: 'error', message: session.error ?? 'Bitte melde dich erneut an.',
    };
    // The restaurant comes from the authenticated session, never from browser input.
    const result = await session.supabase.rpc('delete_restaurant_dish', {
      target_restaurant_id: session.restaurantId,
      target_dish_id: parsed.data.dishId,
      base_version: parsed.data.version,
    });
    if (result.error) {
      if (result.error.code === '40001' || result.error.code === 'P0002') return {
        status: 'error', reload: true,
        message: 'Die Daten wurden inzwischen geändert oder das Gericht wurde bereits gelöscht. Lade die Seite neu und prüfe das Gericht erneut.',
      };
      if (result.error.code === 'PGRST202' || result.error.code === '42883') return {
        status: 'error', message: 'Das Löschen ist noch nicht eingerichtet. Das Gericht wurde nicht gelöscht.',
      };
      if (result.error.code === '42501' || result.error.code === '28000') return {
        status: 'error', message: 'Du hast keinen Zugriff auf dieses Gericht. Bitte melde dich erneut an.',
      };
      return { status: 'error', message: 'Das Löschen konnte nicht bestätigt werden. Bitte lade die Seite neu, bevor du es erneut versuchst.', reload: true };
    }
    if (!Number.isInteger(result.data) || result.data !== parsed.data.version + 1) return {
      status: 'error', message: 'Das Löschen konnte nicht bestätigt werden. Bitte lade die Seite neu.', reload: true,
    };
    try { revalidatePath('/business', 'layout'); } catch { /* The confirmed deletion stays successful. */ }
    return { status: 'deleted' };
  } catch {
    return { status: 'error', message: 'Das Löschen konnte nicht bestätigt werden. Bitte lade die Seite neu, bevor du es erneut versuchst.', reload: true };
  }
}
