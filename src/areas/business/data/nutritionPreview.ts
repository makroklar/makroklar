import type { BasisUse, Ingredient, Nutrition } from './dashboardModel';

// Live-Nährwertvorschau im Rezept-Editor (Issue #29).
// Rechnet wie die Datenbank-Zusammenfassung: Menge / 100 × Wert je 100 g bzw. 100 ml,
// Basen über ihren Wert je g bzw. ml der fertigen Basis. Gramm und Milliliter werden nicht umgerechnet.

/** Energie und Makronährstoffe, je 100 g/ml (Lebensmittel) oder je 1 g/ml (Basis) */
export interface FoodNutrients {
  energyKcal: number;
  proteinG: number;
  fatG: number;
  carbohydrateG: number;
}

const keys = ['energyKcal', 'proteinG', 'fatG', 'carbohydrateG'] as const;
const valid = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** Nährwerte eines Lebensmittels, wenn alle vier Angaben vorhanden sind */
export function nutrientsOf(food: Partial<Record<(typeof keys)[number], number | null>>): FoodNutrients | null {
  return keys.every(key => valid(food[key]))
    ? { energyKcal: food.energyKcal!, proteinG: food.proteinG!, fatG: food.fatG!, carbohydrateG: food.carbohydrateG! }
    : null;
}

const zero = (): FoodNutrients => ({ energyKcal: 0, proteinG: 0, fatG: 0, carbohydrateG: 0 });
const add = (total: FoodNutrients, values: FoodNutrients, factor: number) => {
  for (const key of keys) total[key] += values[key] * factor;
};
const unitMatches = (unit: 'g' | 'ml', basis: '100g' | '100ml' | null | undefined) =>
  basis === undefined || basis === null ? unit === 'g' : basis === `100${unit}`;

interface Line {
  quantity: number | null;
  unit: 'g' | 'ml';
  basis?: '100g' | '100ml' | null;
  nutrients: FoodNutrients | null | undefined;
}

function sumLines(lines: readonly Line[]): FoodNutrients | null {
  const total = zero();
  for (const line of lines) {
    if (!line.nutrients || line.quantity === null || !(line.quantity > 0) || !unitMatches(line.unit, line.basis)) return null;
    add(total, line.nutrients, line.quantity / 100);
  }
  return total;
}

/** Nährwerte je g bzw. ml einer fertigen Basis; null, wenn Zutaten, Mengen oder Endmenge fehlen */
export function basisNutrientsPerUnit(
  ingredients: readonly { foodId: string; quantity: number | null; unit: 'g' | 'ml'; basis?: '100g' | '100ml' | null }[],
  output: number | null,
  foodNutrients: (foodId: string) => FoodNutrients | null | undefined,
): FoodNutrients | null {
  if (!ingredients.length || output === null || !(output > 0)) return null;
  const total = sumLines(ingredients.map(entry => ({ ...entry, nutrients: foodNutrients(entry.foodId) })));
  if (!total) return null;
  const perUnit = zero();
  add(perUnit, total, 1 / output);
  return perUnit;
}

export type NutritionPreview =
  | { status: 'empty' }
  | { status: 'incomplete'; missing: string[] }
  | { status: 'complete'; nutrition: Nutrition };

const round = (value: number) => Number(value.toFixed(1));

/** Nährwerte pro Portion aus den aktuellen Eingaben im Editor */
export function previewNutrition(
  ingredients: readonly Ingredient[],
  bases: readonly BasisUse[],
  foodNutrients: (foodId: string) => FoodNutrients | null | undefined,
  basisNutrients: (basisId: string) => FoodNutrients | null | undefined,
  servings = 1,
): NutritionPreview {
  if (ingredients.length === 0 && bases.length === 0) return { status: 'empty' };
  const missing: string[] = [];
  const total = zero();
  for (const entry of ingredients) {
    const nutrients = entry.catalogFood ? nutrientsOf(entry.catalogFood) : foodNutrients(entry.foodId);
    const line = sumLines([{ quantity: entry.quantity, unit: entry.unit, basis: entry.basis, nutrients }]);
    if (line) add(total, line, 1); else missing.push(entry.name);
  }
  for (const entry of bases) {
    const nutrients = basisNutrients(entry.basisId);
    if (nutrients && entry.quantity !== null && entry.quantity > 0) add(total, nutrients, entry.quantity);
    else missing.push(entry.name);
  }
  if (missing.length) return { status: 'incomplete', missing };
  const per = (value: number) => value / (servings > 0 ? servings : 1);
  const fatG = per(total.fatG);
  const proteinG = per(total.proteinG);
  return { status: 'complete', nutrition: {
    energyKcal: Math.round(per(total.energyKcal)),
    fatG: round(fatG),
    carbohydrateG: round(per(total.carbohydrateG)),
    proteinG: round(proteinG),
    fpe: round((fatG * 9 + proteinG * 4) / 100),
  } };
}
