import assert from 'node:assert/strict';
import test from 'node:test';
import { basisNutrientsPerUnit, nutrientsOf, previewNutrition } from './nutritionPreview.ts';

const pasta = { energyKcal: 358, proteinG: 13.4, fatG: 1.4, carbohydrateG: 69.53 };
const tomato = { energyKcal: 22, proteinG: 0.95, fatG: 0.11, carbohydrateG: 3.25 };
const foods = new Map([['pasta', pasta], ['tomato', tomato], ['oil', { energyKcal: 899, proteinG: 0, fatG: 99.9, carbohydrateG: 0 }]]);
const line = (foodId, quantity, unit = 'g', basis = `100${unit}`) => ({ id: foodId, foodId, name: foodId, supplier: '', quantity, unit, basis });

test('dish preview sums ingredients per portion like the LMIV review (issue #29)', () => {
  const result = previewNutrition([line('pasta', 125), line('tomato', 150)], [], id => foods.get(id), () => null);
  assert.equal(result.status, 'complete');
  // 125 g × 358/100 + 150 g × 22/100 = 447.5 + 33 = 480.5 → 481 kcal (Wert aus dem Browser-Test)
  assert.equal(result.nutrition.energyKcal, 481);
  assert.equal(result.nutrition.carbohydrateG, 91.8);
  assert.equal(result.nutrition.proteinG, 18.2);
  assert.equal(result.nutrition.fatG, 1.9);
});

test('bases count with their value per g of finished basis', () => {
  const perGram = basisNutrientsPerUnit([line('tomato', 500), line('oil', 20)], 400, id => foods.get(id));
  // (110 + 179.8) kcal / 400 g
  assert.equal(Number(perGram.energyKcal.toFixed(4)), Number((289.8 / 400).toFixed(4)));
  const result = previewNutrition([line('pasta', 100)], [{ basisId: 'sauce', name: 'Sauce', quantity: 80, unit: 'g', ingredients: [] }],
    id => foods.get(id), id => id === 'sauce' ? perGram : null);
  assert.equal(result.nutrition.energyKcal, Math.round(358 + 80 * 289.8 / 400));
  assert.equal(basisNutrientsPerUnit([line('tomato', 500)], null, id => foods.get(id)), null);
});

test('missing quantities, nutrients or unit mismatches are named instead of guessed', () => {
  assert.deepEqual(previewNutrition([], [], () => null, () => null), { status: 'empty' });
  const result = previewNutrition([line('pasta', null), line('unknown', 10), line('tomato', 10, 'ml', '100g')],
    [{ basisId: 'x', name: 'Teig', quantity: 50, unit: 'g', ingredients: [] }], id => foods.get(id), () => null);
  assert.deepEqual(result, { status: 'incomplete', missing: ['pasta', 'unknown', 'tomato', 'Teig'] });
});

test('new catalog foods use their own values; incomplete values stay unknown', () => {
  const catalogFood = { ...pasta, id: 'bls:x', name: 'Neu', basis: '100g' };
  const result = previewNutrition([{ ...line('bls:x', 100), catalogFood }], [], () => null, () => null);
  assert.equal(result.nutrition.energyKcal, 358);
  assert.equal(nutrientsOf({ ...pasta, fatG: null }), null);
});
