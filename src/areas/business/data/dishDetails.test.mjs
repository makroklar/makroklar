import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
const mock = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'react') return mock('export const cache = fn => fn;');
  if (specifier === './readOnboarding') return mock('export const readOnboarding = async () => globalThis.__detailsSnapshot;');
  if (specifier === './savedMenu') return mock('export const readSavedMenu = async () => ({items:[],error:null}); export const getMenuSession = async () => globalThis.__detailsSession;');
  if (specifier === './dashboardModel') return next(specifier + '.ts', context);
  return next(specifier, context);
} });
const { parseDishDetailsFields } = await import('./dishDetails.ts');
const { getRestaurantData } = await import('./restaurantData.ts');

test('empty details clear values while comma decimals keep the entered weight', () => {
  assert.deepEqual(parseDishDetailsFields('', ' ', '').data, { category: null, prepMinutes: null, cookedWeightG: null });
  assert.deepEqual(parseDishDetailsFields('Salate', '15', '320,5').data, { category: 'Salate', prepMinutes: 15, cookedWeightG: 320.5 });
  assert.equal(parseDishDetailsFields('Getränke', '1440', '1000000').success, true);
});

test('invalid nonempty fields never become missing values or silently rounded numbers', () => {
  for (const time of ['abc', '0', '-1', '1.5', '1441', 'Infinity']) assert.equal(parseDishDetailsFields('', time, '').success, false);
  for (const weight of ['abc', '0', '-1', '1000001', 'Infinity']) assert.equal(parseDishDetailsFields('', '', weight).success, false);
  assert.equal(parseDishDetailsFields('Pizza', '', '').success, false);
});

test('dashboard reads persisted detail fields and falls back only when they are absent', async () => {
  const id = 'de7a0000-0000-4000-8000-000000000100';
  globalThis.__detailsSnapshot = { error: null, snapshot: { restaurantName: 'Test', customDishes: [{ id, name: 'Salat', price: 8 }],
    catalogFoods: [], manualFoods: [], recipes: {}, summary: null } };
  const row = { id, lmiv_revision: 7, client_id: id, source: null, source_id: null, allergens: [], additives: [],
    allergens_confirmed_at: null, published_at: null, category: 'Salate', prep_minutes: 15, cooked_weight_g: 320.5 };
  globalThis.__detailsSession = { restaurantId: 'test', supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: [row], error: null }) }) }) } };
  let recipe = (await getRestaurantData()).dishes[0];
  assert.equal(recipe.lmivRevision, 7);
  assert.equal(recipe.category, 'Salate');
  assert.equal(recipe.savedCategory, 'Salate');
  assert.equal(recipe.prepMinutes, 15);
  assert.equal(recipe.cookedWeight, 320.5);
  assert.equal(recipe.cookedUnit, 'g');
  assert.equal(recipe.nutrition, undefined, 'weight alone must not invent nutrition');
  Object.assign(row, { category: null, prep_minutes: null, cooked_weight_g: null });
  recipe = (await getRestaurantData()).dishes[0];
  assert.equal(recipe.category, 'Eigene Gerichte');
  assert.equal(recipe.savedCategory, null, 'editor must not replace a cleared category with a guess');
  assert.equal(recipe.prepMinutes, undefined);
  assert.equal(recipe.cookedWeight, null);
});
