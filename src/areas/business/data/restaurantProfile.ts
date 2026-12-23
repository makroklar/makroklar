import { z } from 'zod';

// Anschrift und Website des Restaurants (Tabelle restaurants). Gemeinsam genutzt von Profilseite und Speicheraktion.

export interface RestaurantProfile {
  street: string | null;
  postalCode: string | null;
  city: string | null;
  website: string | null;
}

const optional = (max: number) => z.string().trim().max(max).transform(value => value === '' ? null : value);

/** Eingaben aus dem Formular; leere Felder werden zu null (= nicht hinterlegt). Grenzen wie in der Datenbank. */
export const restaurantProfileInput = z.object({
  street: optional(200),
  postalCode: optional(10).refine(value => value === null || /^[0-9A-Za-z][0-9A-Za-z -]{1,8}[0-9A-Za-z]$/.test(value),
    'Bitte gib eine gültige Postleitzahl ein.'),
  city: optional(100),
  // „example.de“ wird zu „https://example.de“; nur http(s) in Kleinbuchstaben (Datenbankregel), ohne Leerzeichen
  website: optional(300)
    .transform(value => value === null ? null
      : /^https?:\/\//i.test(value) ? value.replace(/^https?/i, scheme => scheme.toLowerCase()) : `https://${value}`)
    .refine(value => value === null || (value.length <= 300 && /^https?:\/\/[^\s]+\.[^\s]+$/i.test(value)),
      'Bitte gib eine gültige Website ein, z. B. www.mein-restaurant.de.'),
});

/** Anschrift in einer Zeile, z. B. „Musterstraße 1, 12345 Berlin“; null, wenn nichts hinterlegt ist */
export function formatAddress(profile: RestaurantProfile): string | null {
  const place = [profile.postalCode, profile.city].filter(Boolean).join(' ');
  return [profile.street, place].filter(Boolean).join(', ') || null;
}
