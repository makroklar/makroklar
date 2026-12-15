// Echte Speisekarte für Gäste: Form der Antwort von get_guest_menu / get_guest_dish und Aufbereitung für die Anzeige.
// Reine Funktionen ohne Supabase, damit sie sich ohne Datenbank testen lassen.

/** Kategorien wie in dishes.category, in der Reihenfolge der Kategorie-Leiste */
export const GUEST_CATEGORIES = ['Vorspeise', 'Salate', 'Hauptspeise', 'Dessert', 'Getränke'] as const;
/** Für Gerichte ohne Kategorie */
export const OTHER_CATEGORY = 'Weitere';

export type GuestMenuDish = {
  id: string;
  name: string;
  /** <restaurant-id>/<dish-id>/<datei> im Bucket dish-photos; null ohne Foto */
  photoPath: string | null;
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

/** Dateiname im Bucket dish-photos, wie ihn die Datenbank erlaubt (dishes_photo_path_valid) */
export const PHOTO_FILE = /^[a-z0-9-]{1,64}\.(webp|jpg|png)$/;

/**
 * Foto-Pfad im Bucket (<restaurant-id>/<dish-id>/<datei>) → Adresse der Bild-Route für Gäste.
 * Feste Adresse statt signierter URL, damit Browser und Bildoptimierung das Bild zwischenspeichern.
 * Jeder Upload bekommt einen neuen Dateinamen, ein ersetztes Foto hat also auch eine neue Adresse.
 */
export function guestPhotoUrl(photoPath: string | null): string | undefined {
  const [restaurantId, dishId, file, ...rest] = photoPath?.split('/') ?? [];
  if (rest.length > 0 || !restaurantId || !dishId || !file) return undefined;
  if (!isUuid(restaurantId) || !isUuid(dishId) || !PHOTO_FILE.test(file)) return undefined;
  return `/restaurant/${restaurantId}/${dishId}/foto/${file}`;
}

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

// ---- Detailansicht (get_guest_dish) ------------------------------------------------------------

export type GuestDishIngredient = {
  name: string;
  /** Menge pro Portion */
  amount: number;
  unit: 'g' | 'ml';
  /** Kohlenhydrate in Gramm; null, wenn die Datenbank für die Zeile keinen Wert hat */
  carbs: number | null;
  carbsPer100: number | null;
};

export type GuestDish = {
  restaurant: { id: string; name: string };
  id: string;
  name: string;
  description: string | null;
  photoPath: string | null;
  category: string | null;
  price: number | null;
  prepMinutes: number | null;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  allergens: string[];
  additives: string[];
  updatedAt: string | null;
  /** Nach Kohlenhydraten absteigend sortiert; Basen als eine Zeile */
  ingredients: GuestDishIngredient[];
};

/**
 * Fett-Protein-Einheiten wie im Dashboard: 1 FPE = 100 kcal aus Fett und Protein, eine Nachkommastelle.
 * Nur der Rechenwert, bewusst ohne Zeitraum oder Dosierungsempfehlung.
 */
export const fatProteinUnits = (fat: number, protein: number) => Number(((fat * 9 + protein * 4) / 100).toFixed(1));

/** Die 14 Hauptallergene nach LMIV Anhang II, gleiche Codes und Texte wie im Dashboard (dashboardModel.ts) */
const ALLERGEN_LABELS: Record<string, string> = {
  gluten: 'Glutenhaltiges Getreide',
  crustaceans: 'Krebstiere',
  eggs: 'Eier',
  fish: 'Fisch',
  peanuts: 'Erdnüsse',
  soy: 'Soja',
  milk: 'Milch / Laktose',
  nuts: 'Schalenfrüchte (Nüsse)',
  celery: 'Sellerie',
  mustard: 'Senf',
  sesame: 'Sesam',
  sulphites: 'Schwefeldioxid/Sulfite',
  lupin: 'Lupinen',
  molluscs: 'Weichtiere',
};

/** Kennzeichnungspflichtige Zusatzstoffe, wie im Dashboard */
const ADDITIVE_LABELS: Record<string, string> = {
  colourings: 'Farbstoffe',
  flavour_enhancers: 'Geschmacksverstärker',
  preservatives: 'Konservierungsstoffe',
  sweeteners: 'Süßungsmittel',
  antioxidants: 'Antioxidationsmittel',
  phosphate: 'Phosphat',
};

// Unbekannte Codes lieber roh anzeigen als verschweigen
const labels = (codes: string[], known: Record<string, string>) => codes.map((code) => known[code] ?? code);
export const allergenLabels = (codes: string[]) => labels(codes, ALLERGEN_LABELS);
export const additiveLabels = (codes: string[]) => labels(codes, ADDITIVE_LABELS);

/** Zubereitungszeit aus dem Dashboard, z. B. „ca. 20 Min.“; ohne Angabe null */
export const formatPrepTime = (minutes: number | null) => (minutes != null && minutes > 0 ? `ca. ${minutes} Min.` : null);
