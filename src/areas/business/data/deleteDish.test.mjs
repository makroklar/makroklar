import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test, { beforeEach } from 'node:test';

const mock = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
registerHooks({ resolve(specifier, context, next) {
  if (specifier === './savedMenu') return mock('export const getMenuSession = async () => globalThis.__deleteSession;');
  if (specifier === 'next/cache') return mock('export const revalidatePath = (...args) => globalThis.__deleteInvalidate(...args);');
  return next(specifier, context);
} });
const { deleteDish } = await import('./deleteDishAction.ts');
const restaurantId = 'de1e0000-0000-4000-8000-000000000010';
const dishId = 'de1e0000-0000-4000-8000-000000000100';
let calls, invalidations, result;
beforeEach(() => {
  calls = []; invalidations = []; result = { data: 4, error: null };
  globalThis.__deleteSession = { restaurantId, error: null, supabase: {
    rpc: async (...args) => { calls.push(args); return result; },
  } };
  globalThis.__deleteInvalidate = (...args) => invalidations.push(args);
});

test('only the authenticated restaurant is sent, using the version seen by the user', async () => {
  assert.deepEqual(await deleteDish({ dishId, version: 3 }), { status: 'deleted' });
  assert.deepEqual(calls, [['delete_restaurant_dish', {
    target_restaurant_id: restaurantId, target_dish_id: dishId, base_version: 3,
  }]]);
  assert.deepEqual(invalidations, [['/business', 'layout']]);
});

test('rejects invalid identifiers/versions and spoofed restaurant input before writing', async () => {
  for (const input of [null, {}, { dishId: 'pizza', version: 3 }, { dishId, version: 0 },
    { dishId, version: 1.5 }, { dishId, version: 3, restaurantId: 'someone-else' }]) {
    assert.equal((await deleteDish(input)).status, 'error');
  }
  assert.equal(calls.length, 0);
});

test('no account or failed session lookup never calls the deletion RPC', async () => {
  globalThis.__deleteSession.restaurantId = null;
  assert.equal((await deleteDish({ dishId, version: 3 })).status, 'error');
  globalThis.__deleteSession.restaurantId = restaurantId;
  globalThis.__deleteSession.error = 'Session unavailable';
  assert.equal((await deleteDish({ dishId, version: 3 })).status, 'error');
  assert.equal(calls.length, 0);
});

test('conflicts, missing dishes and transport failures require a new review, not a blind retry', async () => {
  for (const code of ['40001', 'P0002', 'XX000']) {
    result = { data: null, error: { code, message: 'private database details' } };
    const response = await deleteDish({ dishId, version: 3 });
    assert.equal(response.status, 'error');
    assert.equal(response.reload, true);
    assert.ok(!response.message.includes('private'));
  }
  globalThis.__deleteSession.supabase.rpc = async () => { throw Error('private network details'); };
  assert.equal((await deleteDish({ dishId, version: 3 })).reload, true);
  assert.equal(invalidations.length, 0);
});

test('missing migration and forbidden access are reported without claiming deletion', async () => {
  for (const code of ['PGRST202', '42883', '42501', '28000']) {
    result = { data: null, error: { code } };
    assert.equal((await deleteDish({ dishId, version: 3 })).status, 'error');
  }
  assert.equal(invalidations.length, 0);
});

test('invalid success data does not remove a dish from the UI', async () => {
  for (const data of [null, '4', 3, 5]) {
    result = { data, error: null };
    assert.equal((await deleteDish({ dishId, version: 3 })).status, 'error');
  }
  assert.equal(invalidations.length, 0);
});

test('failure to refresh caches cannot turn an already confirmed deletion into an error', async () => {
  globalThis.__deleteInvalidate = () => { throw Error('cache unavailable'); };
  assert.deepEqual(await deleteDish({ dishId, version: 3 }), { status: 'deleted' });
});
