import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test, { beforeEach } from 'node:test';

const mock = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
registerHooks({ resolve(specifier, context, next) {
  if (specifier === './finishOnboardingAction') return mock('export const finishOnboarding = input => globalThis.__basisFinish(input);');
  if (specifier === './readOnboarding') return mock('export const readOnboarding = () => globalThis.__basisRead();');
  if (specifier === './savedMenu') return mock('export const readSavedMenu = async () => globalThis.__basisMenu;');
  if (specifier === './restaurantData') return mock('export const basisKey = id => `basis-${id}`; export const manualKey = id => `manual-${id}`;');
  if (specifier === './manualFood') return mock('export const manualFoodNoticeVersion = "2026-11-10.2";');
  if (['./onboardingModel', './recipeDraft', './foodSearchModel', './dishDetails', './dashboardModel'].includes(specifier)) return next(specifier + '.ts', context);
  return next(specifier, context);
} });
const { deleteBasis, saveDish } = await import('./saveDashboardAction.ts');
const { basisOnboardingPayloadSchema } = await import('./basisOnboardingModel.ts');
const id = 'ba542400-0000-4000-8000-000000000200';
const otherId = 'ba542400-0000-4000-8000-000000000201';
const dishId = 'ba542400-0000-4000-8000-000000000300';
const foodId = 'ba542400-0000-4000-8000-000000000100';
const key = `manual-${dishId}`;
let snapshot, calls, reads;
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

test('dish edits and new dishes forward all details with the correct dish key', async () => {
  const details = { category: 'Salate', prepMinutes: 10, cookedWeightG: 300 };
  const common = { lines: [], bases: [], newFoods: [], details };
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
    assert.equal((await saveDish({ key, lines: [], bases: [], newFoods: [], details })).status, 'error');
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
