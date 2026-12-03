'use server';

import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { finishOnboarding } from './finishOnboardingAction';
import { readOnboarding } from './readOnboarding';
import { readSavedMenu } from './savedMenu';
import { catalogFoodSchema, manualFoodSchema } from './onboardingModel';
import type { BasisOnboardingPayload } from './basisOnboardingModel';
import { manualFoodNoticeVersion } from './manualFood';
import { basisKey, manualKey } from './restaurantData';

// Änderungen aus dem Dashboard laufen über denselben geprüften Speicherweg wie das Onboarding
// (save_restaurant_onboarding_v2): aktueller Stand laden, eine Stelle ändern, alles zurückschreiben.
// Basisrezepte und ihre Verknüpfungen werden unverändert mitgeschickt, damit nichts verloren geht.

export type DashboardSaveResult = { status: 'saved'; key: string } | { status: 'error'; message: string };

const line = z.object({
  foodId: z.string().min(1),
  quantity: z.string().trim().min(1).max(30),
  unit: z.enum(['g', 'ml']),
});

const dishInput = z.object({
  /** Vorhandenes Gericht; fehlt bei einem neuen Gericht */
  key: z.string().min(1).optional(),
  newDish: z.object({ name: z.string().trim().min(1).max(200), price: z.number().min(0).max(999999).nullable() }).optional(),
  lines: z.array(line).max(1000),
  /** Verknüpfte Basen mit Menge pro Portion; Einheit = Einheit der Basis */
  bases: z.array(z.object({ basisId: z.uuid(), quantity: z.string().trim().min(1).max(30) })).max(100),
  newFoods: z.array(catalogFoodSchema).max(100),
}).refine(value => (value.key === undefined) !== (value.newDish === undefined));

async function currentPayload(): Promise<{ payload: BasisOnboardingPayload; version: number } | { error: string }> {
  const [menu, onboarding] = await Promise.all([readSavedMenu(), readOnboarding()]);
  if (menu.error || onboarding.error) return { error: menu.error ?? onboarding.error ?? 'Deine Daten konnten nicht geladen werden.' };
  const snapshot = onboarding.snapshot;
  const basis = snapshot && 'schemaVersion' in snapshot ? snapshot : null;
  const importedIds = menu.items.map(item => item.sourceId);
  const customDishes = snapshot?.customDishes ?? [];
  const dishKeys = new Set([...importedIds.map(id => `lightspeed-k-series-${id}`), ...customDishes.map(dish => manualKey(dish.id))]);
  return {
    version: snapshot?.version ?? 0,
    payload: {
      schemaVersion: 2,
      importedIds,
      customDishes,
      catalogFoods: snapshot?.catalogFoods ?? [],
      manualFoods: snapshot?.manualFoods ?? [],
      recipes: structuredClone(snapshot?.recipes ?? {}),
      basisRecipes: structuredClone(basis?.basisRecipes ?? []),
      // Nicht mitgeschickte Gerichte behalten ihre Verknüpfungen (siehe save_restaurant_onboarding_v2).
      dishBases: Object.fromEntries(Object.entries(structuredClone(basis?.dishBases ?? {})).filter(([key]) => dishKeys.has(key))),
      deletedBasisIds: [],
    },
  };
}

async function save(payload: BasisOnboardingPayload, version: number, key: string): Promise<DashboardSaveResult> {
  const result = await finishOnboarding({ payload, version, requestId: randomUUID() });
  return result.status === 'saved' ? { status: 'saved', key } : result;
}

/** Neu gesuchte Lebensmittel übernehmen; prüft, dass jede Zeile ein bekanntes Lebensmittel hat. */
function addFoods(payload: BasisOnboardingPayload, newFoods: z.infer<typeof catalogFoodSchema>[], lines: { foodId: string }[]) {
  const known = new Set([...payload.catalogFoods, ...payload.manualFoods].map(food => food.id));
  for (const food of newFoods) {
    if (!known.has(food.id)) { payload.catalogFoods = [...payload.catalogFoods, food]; known.add(food.id); }
  }
  return lines.some(entry => !known.has(entry.foodId))
    ? { status: 'error' as const, message: 'Eine Zutat fehlt in deiner Lebensmittelliste. Bitte wähle sie erneut aus.' }
    : null;
}

export async function saveDish(input: unknown): Promise<DashboardSaveResult> {
  const parsed = dishInput.safeParse(input);
  if (!parsed.success) return { status: 'error', message: 'Bitte prüfe Name, Zutaten und Mengen.' };
  const current = await currentPayload();
  if ('error' in current) return { status: 'error', message: current.error };
  const { payload, version } = current;
  const { key: existingKey, newDish, lines, bases: basisLines, newFoods } = parsed.data;

  let key = existingKey;
  if (newDish) {
    const id = randomUUID();
    payload.customDishes = [...payload.customDishes, { id, name: newDish.name, price: newDish.price }];
    key = manualKey(id);
  }
  const knownDish = payload.importedIds.some(id => `lightspeed-k-series-${id}` === key)
    || payload.customDishes.some(dish => manualKey(dish.id) === key);
  if (!key || !knownDish) return { status: 'error', message: 'Dieses Gericht wurde nicht gefunden. Bitte lade die Seite neu.' };

  const missingFood = addFoods(payload, newFoods, lines);
  if (missingFood) return missingFood;
  const basisById = new Map(payload.basisRecipes.map(basis => [basis.id, basis]));
  if (basisLines.some(entry => !basisById.has(entry.basisId))
    || new Set(basisLines.map(entry => entry.basisId)).size !== basisLines.length) {
    return { status: 'error', message: 'Eine Basis wurde nicht gefunden. Bitte lade die Seite neu.' };
  }
  const bases = basisLines.map(entry => ({ ...entry, unit: basisById.get(entry.basisId)!.outputUnit }));

  // Leere Liste statt Löschen: nur so entfernt die Datenbank auch die gespeicherten Zutaten.
  payload.recipes[key] = { servings: '1', ingredients: lines };
  payload.dishBases[key] = bases;
  // Ändert sich das Rezept, hebt die Datenbank im selben Schritt LMIV-Freigabe und Veröffentlichung auf.
  return save(payload, version, key);
}

const manualInput = manualFoodSchema.omit({ id: true, noticeVersion: true });

/** „Neues Produkt“: Lebensmittel mit eigenen Nährwerten anlegen */
export async function saveManualFood(input: unknown): Promise<DashboardSaveResult> {
  const parsed = manualInput.safeParse(input);
  if (!parsed.success) return { status: 'error', message: 'Bitte prüfe die Angaben zum Lebensmittel.' };
  const current = await currentPayload();
  if ('error' in current) return { status: 'error', message: current.error };
  const { payload, version } = current;
  const id = randomUUID();
  payload.manualFoods = [...payload.manualFoods, { ...parsed.data, id, noticeVersion: manualFoodNoticeVersion }];
  return save(payload, version, id);
}

const basisInput = z.object({
  /** ID eines vorhandenen Basisrezepts; fehlt bei einer neuen Basis */
  id: z.uuid().optional(),
  newBasis: z.object({ name: z.string().trim().min(1).max(500), unit: z.enum(['g', 'ml']) }).optional(),
  lines: z.array(line).max(1000),
  newFoods: z.array(catalogFoodSchema).max(100),
  /** Gewogenes Endgewicht der ganzen Zubereitung; null = noch nicht gewogen */
  cookedWeight: z.string().trim().min(1).max(30).nullable(),
}).refine(value => (value.id === undefined) !== (value.newBasis === undefined));

/** „Basis abwiegen“ / „Neue Basis“: Zutaten und gekochtes Endgewicht eines Basisrezepts speichern */
export async function saveBasis(input: unknown): Promise<DashboardSaveResult> {
  const parsed = basisInput.safeParse(input);
  if (!parsed.success) return { status: 'error', message: 'Bitte prüfe Name, Zutaten, Mengen und das gekochte Gewicht.' };
  const current = await currentPayload();
  if ('error' in current) return { status: 'error', message: current.error };
  const { payload, version } = current;
  const { id: existingId, newBasis, lines, newFoods, cookedWeight } = parsed.data;

  const existing = payload.basisRecipes.find(basis => basis.id === existingId);
  if (existingId && !existing) return { status: 'error', message: 'Diese Basis wurde nicht gefunden. Bitte lade die Seite neu.' };
  const missingFood = addFoods(payload, newFoods, lines);
  if (missingFood) return missingFood;

  const basis = existing
    ? { ...existing, ingredients: lines, outputQuantity: cookedWeight }
    : { id: randomUUID(), name: newBasis!.name, outputUnit: newBasis!.unit, ingredients: lines, outputQuantity: cookedWeight };
  payload.basisRecipes = existing
    ? payload.basisRecipes.map(item => item.id === basis.id ? basis : item)
    : [...payload.basisRecipes, basis];
  // Gerichte mit dieser Basis setzt die Datenbank bei einer Änderung im selben Schritt zurück.
  return save(payload, version, basisKey(basis.id));
}
