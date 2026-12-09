// Echte Speisekarte für Gäste: Form der Antwort von get_guest_menu / get_guest_dish und Aufbereitung für die Anzeige.
// Reine Funktionen ohne Supabase, damit sie sich ohne Datenbank testen lassen.

/** Kategorien wie in dishes.category, in der Reihenfolge der Kategorie-Leiste */
export const GUEST_CATEGORIES = ['Vorspeise', 'Salate', 'Hauptspeise', 'Dessert', 'Getränke'] as const;
/** Für Gerichte ohne Kategorie */
export const OTHER_CATEGORY = 'Weitere';

export type GuestMenuDish = {
  id: string;
  name: string;
  category: string | null;
  price: number | null;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
};

export type GuestMenu = {
  id: string;
  name: string;
  updatedAt: string | null;
  dishes: GuestMenuDish[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ungültige IDs gar nicht erst an die Datenbank schicken (sie würde mit einem Fehler antworten) */
export const isUuid = (value: string) => UUID.test(value);

/** „Hauptspeise“ → „Hauptspeise.“ wie in der Kategorie-Leiste aus Figma */
export const categoryLabel = (category: string | null) => `${category ?? OTHER_CATEGORY}.`;

/** Nur Kategorien, in denen es Gerichte gibt, in fester Reihenfolge; „Weitere.“ zuletzt */
export function menuCategories(dishes: Pick<GuestMenuDish, 'category'>[]): string[] {
  const used = new Set(dishes.map((dish) => dish.category));
  const known = GUEST_CATEGORIES.filter((category) => used.has(category));
  const unknown = [...used].filter(
    (category): category is string => category !== null && !(GUEST_CATEGORIES as readonly string[]).includes(category),
  );
  return [...known, ...unknown.sort(), ...(used.has(null) ? [OTHER_CATEGORY] : [])].map((category) =>
    categoryLabel(category),
  );
}

/** Nährwerte auf ganze Zahlen, wie sie auf der Karte stehen */
export const roundNutrient = (value: number) => Math.round(value);
