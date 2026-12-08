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
  version: z.number().int().positive(),
});

const unpublishInput = z.object({ dishId: z.uuid(), version: z.number().int().positive() });

function message(error: { code?: string; message?: string }): string {
  if (error.code === '42501') return 'Du hast keinen Zugriff auf dieses Gericht. Bitte melde dich erneut an.';
  if (error.code === '40001' || error.code === 'P0002') return 'Die Restaurantdaten wurden inzwischen geändert. Lade die Seite neu und prüfe das Gericht erneut.';
  if (error.code === 'PGRST202' || error.code === '42883') return 'Die LMIV-Freigabe ist noch nicht eingerichtet. Es wurde nichts gespeichert.';
  if (error.message?.includes('Nutrition must be complete')) return 'Die Nährwerte sind noch unvollständig. Bitte ergänze zuerst Zutaten und Mengen.';
  if (error.message?.includes('Allergens must be confirmed')) return 'Bitte bestätige zuerst die Allergen- und Zusatzstoffangaben.';
  return 'Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.';
}

export async function saveLmiv(input: unknown): Promise<LmivResult> {
  const parsed = lmivInput.safeParse(input);
  if (!parsed.success) return { status: 'error', message: 'Bitte prüfe die ausgewählten Allergene und Zusatzstoffe.' };
  const { dishId, allergens, additives, publish, version } = parsed.data;
  try {
    const session = await getMenuSession();
    if (!session.restaurantId || session.error) return { status: 'error', message: session.error ?? 'Bitte melde dich erneut an.' };
    const current = await session.supabase.from('restaurant_onboarding').select('version')
      .eq('restaurant_id', session.restaurantId).single();
    if (current.error || !current.data) return { status: 'error', message: 'Die Restaurantdaten konnten nicht geprüft werden. Bitte lade die Seite neu.' };
    if (current.data.version !== version) return { status: 'error', message: message({ code: '40001' }) };

    const saved = await session.supabase.rpc('save_dish_lmiv', {
      target_restaurant_id: session.restaurantId, target_dish_id: dishId,
      base_version: version, allergen_codes: allergens, additive_codes: additives,
      operation: publish ? 'publish' : 'draft',
    });
    if (saved.error) return { status: 'error', message: message(saved.error) };
    if (saved.data !== version + 1) return { status: 'error', message: 'Das Speichern konnte nicht bestätigt werden. Bitte lade die Seite neu.' };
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
    const { dishId, version } = parsed.data;
    const session = await getMenuSession();
    if (!session.restaurantId || session.error) return { status: 'error', message: session.error ?? 'Bitte melde dich erneut an.' };
    const current = await session.supabase.from('restaurant_onboarding').select('version')
      .eq('restaurant_id', session.restaurantId).single();
    if (current.error || !current.data) return { status: 'error', message: 'Die Restaurantdaten konnten nicht geprüft werden. Bitte lade die Seite neu.' };
    if (current.data.version !== version) return { status: 'error', message: message({ code: '40001' }) };
    const result = await session.supabase.rpc('save_dish_lmiv', {
      target_restaurant_id: session.restaurantId, target_dish_id: dishId,
      base_version: version, allergen_codes: [], additive_codes: [], operation: 'unpublish',
    });
    if (result.error) return { status: 'error', message: message(result.error) };
    if (result.data !== version + 1) return { status: 'error', message: 'Das Speichern konnte nicht bestätigt werden. Bitte lade die Seite neu.' };
    try { revalidatePath('/business', 'layout'); } catch { /* gespeichert ist gespeichert */ }
    return { status: 'saved' };
  } catch {
    return { status: 'error', message: 'Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.' };
  }
}
