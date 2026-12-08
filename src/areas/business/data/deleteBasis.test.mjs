import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test, { beforeEach } from 'node:test';

const mock = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
registerHooks({ resolve(specifier, context, next) {
  if (specifier === './finishOnboardingAction') return mock('export const finishOnboarding = input => globalThis.__basisFinish(input);');
  if (specifier === './readOnboarding') return mock('export const readOnboarding = () => globalThis.__basisRead();');
  if (specifier === './savedMenu') return mock('export const readSavedMenu = async () => globalThis.__basisMenu; export const getMenuSession = async () => globalThis.__foodSession;');
  if (specifier === './restaurantData') return mock('export const basisKey = id => `basis-${id}`; export const manualKey = id => `manual-${id}`;');
  if (specifier === './manualFood') return mock('export const manualFoodNoticeVersion = "2026-11-10.2";');
  if (['./onboardingModel', './recipeDraft', './foodSearchModel', './dishDetails', './dashboardModel', './basisOnboardingModel', '../state/foodUsage'].includes(specifier)) return next(specifier + '.ts', context);
  return next(specifier, context);
} });
const { deleteBasis, saveDish, saveBasis, saveCatalogFood, deleteFood } = await import('./saveDashboardAction.ts');
const { basisOnboardingPayloadSchema } = await import('./basisOnboardingModel.ts');
const id = 'ba542400-0000-4000-8000-000000000200';
const otherId = 'ba542400-0000-4000-8000-000000000201';
const dishId = 'ba542400-0000-4000-8000-000000000300';
const foodId = 'ba542400-0000-4000-8000-000000000100';
const key = `manual-${dishId}`;
let snapshot, calls, reads;
const searchedFood = () => ({ id: 'off:3017620422003', name: 'Testprodukt', detail: '', basis: '100g', preparation: 'as_sold',
  energyKcal: 100, proteinG: null, fatG: 2, carbohydrateG: 10,
  source: { kind: 'off', barcode: '3017620422003', fetchedAt: '2026-12-08T10:00:00Z', modifiedAt: null } });
beforeEach(() => {
  calls = []; reads = 0;
  snapshot = {
    schemaVersion: 2, version: 3,
    customDishes: [{ id: dishId, name: 'Pizza Salami', price: 12 }],
    catalogFoods: [], manualFoods: [{ id: foodId, name: 'Mehl', basis: '100g', preparation: 'as_sold',
      energyKcal: 350, proteinG: 10, fatG: 1, carbohydrateG: 70,
      sourceKind: 'label', sourceDescription: 'Test label', noticeVersion: '2026-11-10.2' }],
    recipes: { [key]: { servings: '1', ingredients: [{ foodId, quantity: '50', unit: 'g' }] } },
    basisRecipes: [id, otherId].map((basisId, index) => ({ id: basisId, name: index ? 'Sauce' : 'Pizzateig',
      outputQuantity: '500', outputUnit: 'g', ingredients: [{ foodId, quantity: '100', unit: 'g' }] })),
    dishBases: { [key]: [{ basisId: otherId, quantity: '100', unit: 'g' }] },
  };
  globalThis.__basisMenu = { items: [], error: null };
  globalThis.__foodSession = { restaurantId: 'owned', error: null, supabase: {
    rpc: async () => ({ data: { ...snapshot, restaurantName: 'Test', summary: null }, error: null }),
  } };
  globalThis.__basisRead = async () => { reads++; return { snapshot, error: null }; };
  globalThis.__basisFinish = async input => {
    assert.equal(basisOnboardingPayloadSchema.safeParse(input.payload).success, true);
    calls.push(structuredClone(input));
    return { status: 'saved', summary: { version: 4 } };
  };
});

test('deletes only the selected unused basis, retaining supplies and all other recipes/links', async () => {
  const before = structuredClone(snapshot);
  assert.deepEqual(await deleteBasis({ id, version: 3 }), { status: 'deleted' });
  assert.equal(calls.length, 1);
  const { payload, version, requestId } = calls[0];
  assert.equal(version, 3);
  assert.match(requestId, /^[0-9a-f-]{36}$/);
  assert.deepEqual(payload.deletedBasisIds, [id]);
  assert.deepEqual(payload.basisRecipes, [before.basisRecipes[1]]);
  for (const field of ['customDishes', 'catalogFoods', 'manualFoods', 'recipes', 'dishBases']) {
    assert.deepEqual(payload[field], before[field], field);
  }
  assert.deepEqual(snapshot, before, 'cached snapshot must not be changed');
});

test('food deletion reports both direct dish usage and basis usage without saving', async () => {
  const result = await deleteFood({ id: foodId, version: 3 });
  assert.equal(result.status, 'in-use');
  assert.deepEqual(result.dishes, ['Gericht: Pizza Salami', 'Basis: Pizzateig', 'Basis: Sauce']);
  assert.equal(calls.length, 0);
});

test('unused manual food removal preserves all recipes and verifies actual absence', async () => {
  const unused = { ...snapshot.manualFoods[0], id: otherId, name: 'Unused' };
  snapshot.manualFoods.push(unused);
  const fresh = structuredClone(snapshot);
  fresh.manualFoods = fresh.manualFoods.filter(food => food.id !== otherId);
  globalThis.__foodSession.supabase.rpc = async () => ({ data: { ...fresh, restaurantName: 'Test', summary: null }, error: null });
  assert.equal((await deleteFood({ id: otherId, version: 3 })).status, 'deleted');
  assert.deepEqual(calls[0].payload.manualFoods, fresh.manualFoods);
  assert.deepEqual(calls[0].payload.recipes, snapshot.recipes);
  assert.deepEqual(calls[0].payload.basisRecipes, snapshot.basisRecipes);
  assert.equal(snapshot.manualFoods.length, 2);
});

test('retained catalog food or a failed verification never reports deletion', async () => {
  snapshot.catalogFoods.push(searchedFood());
  assert.equal((await deleteFood({ id: searchedFood().id, version: 3 })).status, 'error');
  assert.deepEqual(calls[0].payload.catalogFoods, []);
  globalThis.__foodSession.supabase.rpc = async () => ({ data: null, error: { code: 'offline' } });
  assert.equal((await deleteFood({ id: searchedFood().id, version: 3 })).status, 'error');
});

test('stale or foreign food identifiers and spoofed inputs cannot delete', async () => {
  for (const input of [{ id: otherId, version: 3 }, { id: foodId, version: 2 },
    { id: foodId, version: 3, restaurantId: 'foreign' }]) {
    assert.equal((await deleteFood(input)).status, 'error');
  }
  assert.equal(calls.length, 0);
});

test('catalog selection uses verified save path and retains dishes, bases and missing nutrient values', async () => {
  const before = structuredClone(snapshot);
  const food = searchedFood();
  assert.equal((await saveCatalogFood(food)).status, 'saved');
  assert.deepEqual(calls[0].payload.catalogFoods, [food]);
  for (const field of ['recipes','dishBases','basisRecipes','customDishes','manualFoods']) assert.deepEqual(calls[0].payload[field], before[field]);
  assert.deepEqual(snapshot, before);
});

test('existing catalog selection is not duplicated or overwritten from new search data', async () => {
  snapshot.catalogFoods = [searchedFood()];
  assert.equal((await saveCatalogFood({ ...searchedFood(), name: 'Changed', energyKcal: 999 })).status, 'saved');
  assert.equal(calls.length, 0);
  assert.equal(snapshot.catalogFoods[0].energyKcal, 100);
});

test('invalid catalog selection and failed persistence cannot report saved', async () => {
  assert.equal((await saveCatalogFood({ ...searchedFood(), id: 'foreign' })).status, 'error');
  assert.equal(reads, 0);
  globalThis.__basisFinish = async () => ({ status: 'error', message: 'Conflict' });
  assert.equal((await saveCatalogFood(searchedFood())).status, 'error');
  assert.equal(snapshot.catalogFoods.length, 0);
});

test('dish edits and new dishes forward all details with the correct dish key', async () => {
  const details = { category: 'Salate', prepMinutes: 10, cookedWeightG: 300 };
  const common = { version: 3, lines: [], bases: [], newFoods: [], details };
  assert.equal((await saveDish({ ...common, key })).status, 'saved');
  assert.deepEqual(calls[0].dishDetails, { key, ...details });
  const added = await saveDish({ ...common, newDish: { name: 'Testsalat', price: 8 } });
  assert.equal(added.status, 'saved');
  assert.deepEqual(calls[1].dishDetails, { key: added.key, ...details });
  assert.equal(calls[1].payload.customDishes.at(-1).name, 'Testsalat');
});

test('dish details are validated before the dashboard reads or writes', async () => {
  for (const details of [undefined, { category: 'Pizza', prepMinutes: 10, cookedWeightG: 300 },
    { category: null, prepMinutes: -1, cookedWeightG: null }]) {
    assert.equal((await saveDish({ version: 3, key, lines: [], bases: [], newFoods: [], details })).status, 'error');
  }
  assert.equal(reads, 0);
  assert.equal(calls.length, 0);
});

test('old editor versions cannot overwrite newer dishes or bases, including new recipe forms', async () => {
  const before = structuredClone(snapshot);
  const details = { category: null, prepMinutes: null, cookedWeightG: null };
  for (const version of [2, 4]) {
    for (const identity of [{ key }, { newDish: { name: 'New', price: null } }]) {
      assert.equal((await saveDish({ ...identity, version, lines: [], bases: [], newFoods: [], details })).status, 'error');
    }
    for (const identity of [{ id }, { newBasis: { name: 'New', unit: 'g' } }]) {
      assert.equal((await saveBasis({ ...identity, version, lines: [], newFoods: [], cookedWeight: null })).status, 'error');
    }
  }
  assert.equal(calls.length, 0);
  assert.deepEqual(snapshot, before);
});

test('basis save with the loaded version succeeds and forwards that version to the atomic save', async () => {
  assert.equal((await saveBasis({ id, version: 3, lines: [], newFoods: [], cookedWeight: '500' })).status, 'saved');
  assert.equal(calls[0].version, 3);
});

test('missing or invalid editor versions are rejected before reads and writes', async () => {
  for (const version of [undefined, null, -1, 1.5, '3']) {
    assert.equal((await saveDish({ key, version, lines: [], bases: [], newFoods: [],
      details: { category: null, prepMinutes: null, cookedWeightG: null } })).status, 'error');
    assert.equal((await saveBasis({ id, version, lines: [], newFoods: [], cookedWeight: null })).status, 'error');
  }
  assert.equal(reads, 0);
  assert.equal(calls.length, 0);
});

test('used bases report names of both manual and imported dishes and never save', async () => {
  globalThis.__basisMenu.items = [{ sourceId: 123, name: 'Pizza aus der Kasse' }];
  snapshot.dishBases[key].push({ basisId: id, quantity: '50', unit: 'g' });
  snapshot.dishBases['lightspeed-k-series-123'] = [{ basisId: id, quantity: '70', unit: 'g' }];
  assert.deepEqual(await deleteBasis({ id, version: 3 }), {
    status: 'in-use', dishes: ['Pizza Salami', 'Pizza aus der Kasse'],
  });
  assert.equal(calls.length, 0);
});

test('invalid input or restaurant spoofing is rejected before reading or saving', async () => {
  for (const input of [null, {}, { id: 'sauce', version: 3 }, { id, version: 0 },
    { id, version: 1.5 }, { id, version: 3, restaurantId: otherId }]) {
    assert.equal((await deleteBasis(input)).status, 'error');
  }
  assert.equal(reads, 0);
  assert.equal(calls.length, 0);
});

test('stale version and a basis not belonging to the current snapshot cannot be deleted', async () => {
  for (const input of [{ id, version: 2 }, { id: dishId, version: 3 }]) {
    const result = await deleteBasis(input);
    assert.equal(result.status, 'error');
    assert.equal(result.reload, true);
  }
  assert.equal(calls.length, 0);
});

test('missing session/snapshot or either read error cannot become a deletion', async () => {
  for (const read of [{ snapshot: null, error: null }, { snapshot: null, error: 'Session unavailable' },
    { snapshot, error: 'Read unavailable' }]) {
    globalThis.__basisRead = async () => read;
    assert.equal((await deleteBasis({ id, version: 3 })).status, 'error');
  }
  globalThis.__basisRead = async () => ({ snapshot, error: null });
  globalThis.__basisMenu.error = 'Menu unavailable';
  assert.equal((await deleteBasis({ id, version: 3 })).status, 'error');
  assert.equal(calls.length, 0);
});

test('a concurrent write or new basis link rejected by v2 requires reload, never reports success', async () => {
  globalThis.__basisFinish = async () => ({ status: 'error', message: 'Daten inzwischen geändert.' });
  const result = await deleteBasis({ id, version: 3 });
  assert.equal(result.status, 'error');
  assert.equal(result.reload, true);
  assert.equal(snapshot.basisRecipes.length, 2);
});

test('unconfirmed transport failures require reload without exposing technical details', async () => {
  globalThis.__basisFinish = async () => { throw Error('private network details'); };
  let result = await deleteBasis({ id, version: 3 });
  assert.equal(result.reload, true);
  assert.ok(!result.message.includes('private'));
  globalThis.__basisRead = async () => { throw Error('private read details'); };
  result = await deleteBasis({ id, version: 3 });
  assert.equal(result.status, 'error');
  assert.ok(!result.message.includes('private'));
});
