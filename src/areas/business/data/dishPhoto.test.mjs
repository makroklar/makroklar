import assert from 'node:assert/strict';
import test from 'node:test';
const { isDishPhotoPath, newDishPhotoPath } = await import('./dishPhotoModel.ts');

const restaurant = '11111111-1111-4111-8111-111111111111';
const dish = '22222222-2222-4222-8222-222222222222';
const other = '33333333-3333-4333-8333-333333333333';

test('new photo paths use the extension of the format and only allowed formats', () => {
  assert.equal(newDishPhotoPath(restaurant, dish, 'image/webp', 'abc'), `${restaurant}/${dish}/abc.webp`);
  assert.equal(newDishPhotoPath(restaurant, dish, 'image/jpeg', 'abc'), `${restaurant}/${dish}/abc.jpg`);
  assert.equal(newDishPhotoPath(restaurant, dish, 'image/png', 'abc'), `${restaurant}/${dish}/abc.png`);
  assert.equal(newDishPhotoPath(restaurant, dish, 'image/gif', 'abc'), null);
  assert.equal(newDishPhotoPath(restaurant, dish, '', 'abc'), null);
});

test('photo paths must belong to exactly this dish', () => {
  const id = crypto.randomUUID();
  assert.equal(isDishPhotoPath(newDishPhotoPath(restaurant, dish, 'image/webp', id), restaurant, dish), true);
  assert.equal(isDishPhotoPath(`${restaurant}/${dish}/${id}.webp`, restaurant, other), false);
  assert.equal(isDishPhotoPath(`${other}/${dish}/${id}.webp`, restaurant, dish), false);
  assert.equal(isDishPhotoPath(`${restaurant}/${dish}/../x.webp`, restaurant, dish), false);
  assert.equal(isDishPhotoPath(`${restaurant}/${dish}/${id}.gif`, restaurant, dish), false);
});
