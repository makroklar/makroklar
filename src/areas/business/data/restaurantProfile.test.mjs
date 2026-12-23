import assert from 'node:assert/strict';
import test from 'node:test';
import { formatAddress, restaurantProfileInput } from './restaurantProfile.ts';

const parse = values => restaurantProfileInput.safeParse({ street: '', postalCode: '', city: '', website: '', ...values });

test('leere Felder werden zu null', () => {
  assert.deepEqual(parse({}).data, { street: null, postalCode: null, city: null, website: null });
});

test('Eingaben werden getrimmt und die Website bekommt https://', () => {
  const result = parse({ street: '  Musterstraße 1 ', postalCode: '12345', city: ' Berlin', website: 'www.example.de' });
  assert.deepEqual(result.data, { street: 'Musterstraße 1', postalCode: '12345', city: 'Berlin', website: 'https://www.example.de' });
});

test('vorhandenes http(s) bleibt erhalten', () => {
  assert.equal(parse({ website: 'http://example.de/karte' }).data.website, 'http://example.de/karte');
  // Die Datenbank erlaubt das Schema nur in Kleinbuchstaben; der Pfad bleibt unverändert
  assert.equal(parse({ website: 'HTTPS://example.de/Karte' }).data.website, 'https://example.de/Karte');
});

test('ungültige Website und Postleitzahl werden abgelehnt', () => {
  assert.equal(parse({ website: 'javascript:alert(1)' }).success, false);
  assert.equal(parse({ website: 'mein restaurant' }).success, false);
  assert.equal(parse({ postalCode: '1' }).success, false);
});

test('Anschrift in einer Zeile', () => {
  assert.equal(formatAddress({ street: 'Musterstraße 1', postalCode: '12345', city: 'Berlin', website: null }), 'Musterstraße 1, 12345 Berlin');
  assert.equal(formatAddress({ street: null, postalCode: null, city: 'Berlin', website: null }), 'Berlin');
  assert.equal(formatAddress({ street: null, postalCode: null, city: null, website: null }), null);
});
