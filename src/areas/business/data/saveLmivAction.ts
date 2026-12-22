'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getMenuSession } from './savedMenu';
import { ADDITIVES, ALLERGENS } from './dashboardModel';

// LMIV-Freigabe: versionierte, atomare Prüfung und Speicherung in der Datenbank.

export type LmivResult = { status: 'saved' } | { status: 'error'; message: string };

const allergenCodes = ALLERGENS.map(entry => entry.code) as [string, ...string[]];
const additiveCodes = ADDITIVES.map(entry => entry.code) as [string, ...string[]];

const lmivInput = z.object({
  dishId: z.uuid(),
  allergens: z.array(z.enum(allergenCodes)).max(ALLERGENS.length),
  additives: z.array(z.enum(additiveCodes)).max(ADDITIVES.length),
  /** true = Angaben bestätigen und veröffentlichen; false = nur als Entwurf speichern */
  publish: z.boolean(),
  revision: z.number().int().positive(),
});

const unpublishInput = z.object({ dishId: z.uuid(), revision: z.number().int().positive() });

function message(error: { code?: string; message?: string }): string {
  if (error.code === '42501') return 'Du hast keinen Zugriff auf dieses Gericht. Bitte melde dich erneut an.';
  if (error.code === 'PT409' || error.code === 'P0002') return 'Das Gericht wurde inzwischen geändert. Lade die Seite neu und prüfe das Gericht erneut.';
  if (error.code === 'PGRST202' || error.code === '42883') return 'Die LMIV-Freigabe ist noch nicht eingerichtet. Es wurde nichts gespeichert.';
  if (error.message?.includes('Nutrition must be complete')) return 'Die Nährwerte sind noch unvollständig. Bitte ergänze zuerst Zutaten und Mengen.';
  if (error.message?.includes('Allergens must be confirmed')) return 'Bitte bestätige zuerst die Allergen- und Zusatzstoffangaben.';
  return 'Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.';
}

export async function saveLmiv(input: unknown): Promise<LmivResult> {
  const parsed = lmivInput.safeParse(input);
  if (!parsed.success) return { status: 'error', message: 'Bitte prüfe die ausgewählten Allergene und Zusatzstoffe.' };
  const { dishId, allergens, additives, publish, revision } = parsed.data;
  try {
    const session = await getMenuSession();
    if (!session.restaurantId || session.error) return { status: 'error', message: session.error ?? 'Bitte melde dich erneut an.' };

    const saved = await session.supabase.rpc('save_dish_lmiv_v2', {
      target_restaurant_id: session.restaurantId, target_dish_id: dishId,
      base_revision: revision, allergen_codes: allergens, additive_codes: additives,
      operation: publish ? 'publish' : 'draft',
    });
    if (saved.error) return { status: 'error', message: message(saved.error) };
    if (!Number.isInteger(saved.data) || saved.data === null || saved.data <= revision) return { status: 'error', message: 'Das Speichern konnte nicht bestätigt werden. Bitte lade die Seite neu.' };
    try { revalidatePath('/business', 'layout'); } catch { /* gespeichert ist gespeichert */ }
    return { status: 'saved' };
  } catch {
    return { status: 'error', message: 'Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.' };
  }
}

/** Gericht von der Speisekarte nehmen; Allergenangaben bleiben bestätigt. */
export async function unpublishDish(input: unknown): Promise<LmivResult> {
  const parsed = unpublishInput.safeParse(input);
  if (!parsed.success) return { status: 'error', message: 'Bitte lade die Seite neu und prüfe das Gericht erneut.' };
  try {
    const { dishId, revision } = parsed.data;
    const session = await getMenuSession();
    if (!session.restaurantId || session.error) return { status: 'error', message: session.error ?? 'Bitte melde dich erneut an.' };
    const result = await session.supabase.rpc('save_dish_lmiv_v2', {
      target_restaurant_id: session.restaurantId, target_dish_id: dishId,
      base_revision: revision, allergen_codes: [], additive_codes: [], operation: 'unpublish',
    });
    if (result.error) return { status: 'error', message: message(result.error) };
    if (!Number.isInteger(result.data) || result.data === null || result.data <= revision) return { status: 'error', message: 'Das Speichern konnte nicht bestätigt werden. Bitte lade die Seite neu.' };
    try { revalidatePath('/business', 'layout'); } catch { /* gespeichert ist gespeichert */ }
    return { status: 'saved' };
  } catch {
    return { status: 'error', message: 'Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.' };
  }
}
