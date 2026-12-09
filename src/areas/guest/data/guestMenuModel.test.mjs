import assert from 'node:assert/strict';
import test from 'node:test';
const { categoryLabel, isUuid, menuCategories, roundNutrient } = await import('./guestMenuModel.ts');

test('categories follow the fixed tab order, only used ones, uncategorised last', () => {
  const dishes = [{ category: 'Dessert' }, { category: null }, { category: 'Vorspeise' }, { category: 'Dessert' }];
  assert.deepEqual(menuCategories(dishes), ['Vorspeise.', 'Dessert.', 'Weitere.']);
  assert.deepEqual(menuCategories([]), []);
});

test('labels match the tab text', () => {
  assert.equal(categoryLabel('Hauptspeise'), 'Hauptspeise.');
  assert.equal(categoryLabel(null), 'Weitere.');
});

test('only UUIDs reach the database', () => {
  assert.equal(isUuid('94e50000-0000-4000-8000-000000000010'), true);
  assert.equal(isUuid('pizzeria-dolomiti'), false);
  assert.equal(isUuid("94e50000-0000-4000-8000-000000000010' or 1=1"), false);
});

test('nutrients are shown as whole numbers', () => {
  assert.equal(roundNutrient(64.4), 64);
  assert.equal(roundNutrient(133.5), 134);
});
