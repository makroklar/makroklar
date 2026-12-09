import assert from 'node:assert/strict';
import test from 'node:test';
import { suggestAllergens } from './allergenSuggestions.ts';

const codes = (...names) => [...suggestAllergens(names.map(name => ({ name }))).keys()].sort();

test('typical BLS names suggest the expected allergens (issue #26)', () => {
  assert.deepEqual(codes('Dinkelteigwaren eifrei, roh'), ['gluten']);
  assert.deepEqual(codes('Weizen Mehl, Type 405'), ['gluten']);
  for (const flour of ['Reis Mehl', 'Mais Mehl', 'Hirse Mehl', 'Buchweizen Mehl', 'Erbsenmehl']) assert.deepEqual(codes(flour), []);
  assert.deepEqual(codes('Teigwaren eifrei, roh'), ['gluten']);
  assert.deepEqual(codes('Eier-Frischteigwaren gekocht'), ['eggs', 'gluten']);
  assert.deepEqual(codes('Feta mind. 45 % Fett i. Tr.'), ['milk']);
  assert.deepEqual(codes('Hühnerei Vollei, roh'), ['eggs']);
  assert.deepEqual(codes('Lachs roh'), ['fish']);
  assert.deepEqual(codes('Garnele gekocht'), ['crustaceans']);
  assert.deepEqual(codes('Haselnuss'), ['nuts']);
  assert.deepEqual(codes('Erdnuss geröstet'), ['peanuts']);
  assert.deepEqual(codes('Tofu natur'), ['soy']);
  assert.deepEqual(codes('Knollensellerie roh'), ['celery']);
  assert.deepEqual(codes('Senf mittelscharf'), ['mustard']);
  assert.deepEqual(codes('Sesam geschält'), ['sesame']);
  assert.deepEqual(codes('Rotwein trocken'), ['sulphites']);
  assert.deepEqual(codes('Miesmuschel gekocht'), ['molluscs']);
  assert.deepEqual(codes('Lupinenmehl'), ['lupin']);
});

test('look-alike names do not trigger suggestions', () => {
  for (const name of ['Tomate roh', 'Reisnudeln gekocht', 'Glasnudeln aus Mungbohnenstärke, roh', 'Kokosmilch',
    'Muskatnuss gemahlen', 'Weintrauben roh', 'Reis poliert, gekocht', 'Olivenöl', 'Banane roh', 'Kokosnuss']) {
    assert.deepEqual(codes(name), [], name);
  }
  assert.deepEqual(codes('Erdnussbutter'), ['peanuts']);
});

test('sources name the ingredient, including ingredients inside bases', () => {
  const result = suggestAllergens([{ name: 'Dinkelteigwaren eifrei, roh' }, { name: 'Tomate roh' }],
    [{ name: 'Pesto', ingredients: [{ name: 'Parmesan' }, { name: 'Pinienkerne' }] }]);
  assert.deepEqual(result.get('gluten'), ['Dinkelteigwaren eifrei, roh']);
  assert.deepEqual(result.get('milk'), ['Parmesan (Pesto)']);
  assert.equal(result.has('eggs'), false);
});
