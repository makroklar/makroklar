import assert from 'node:assert/strict';
import test from 'node:test';
const { additiveLabels, allergenLabels, categoryLabel, fatProteinUnits, formatPrepTime, isUuid, menuCategories, roundNutrient } =
  await import('./guestMenuModel.ts');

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

test('FPE like the dashboard: 100 kcal from fat and protein, one decimal', () => {
  assert.equal(fatProteinUnits(28, 39), 4.1); // 28*9 + 39*4 = 408 kcal
  assert.equal(fatProteinUnits(0, 0), 0);
});

test('allergen and additive codes become labels, unknown codes stay visible', () => {
  assert.deepEqual(allergenLabels(['gluten', 'milk']), ['Glutenhaltiges Getreide', 'Milch / Laktose']);
  assert.deepEqual(additiveLabels(['sweeteners', 'neu']), ['Süßungsmittel', 'neu']);
  assert.deepEqual(allergenLabels([]), []);
});

test('prep time only when set', () => {
  assert.equal(formatPrepTime(20), 'ca. 20 Min.');
  assert.equal(formatPrepTime(null), null);
  assert.equal(formatPrepTime(0), null);
});

test('photo paths become stable guest photo URLs, anything else none', async () => {
  const { guestPhotoUrl } = await import('./guestMenuModel.ts');
  const restaurant = '11111111-1111-4111-8111-111111111111';
  const dish = '22222222-2222-4222-8222-222222222222';
  assert.equal(guestPhotoUrl(`${restaurant}/${dish}/abc-123.webp`), `/restaurant/${restaurant}/${dish}/foto/abc-123.webp`);
  assert.equal(guestPhotoUrl(null), undefined);
  assert.equal(guestPhotoUrl(`${restaurant}/${dish}/bild.gif`), undefined);
  assert.equal(guestPhotoUrl(`${restaurant}/${dish}/a/b.webp`), undefined);
  assert.equal(guestPhotoUrl(`${restaurant}/kein-gericht/a.webp`), undefined);
});
