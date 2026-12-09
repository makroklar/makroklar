import { z } from 'zod';
import type { CatalogFood } from '../types/catalogFood';

// Open Food Facts normalizes UPC codes to EAN; keep leading zeros as text.
export function normalizeBarcode(code: string): string {
  const digits = code.replace(/^0+/, '') || '0';
  return digits.padStart(digits.length <= 8 ? 8 : digits.length <= 13 ? 13 : digits.length, '0');
}

export function parseFoodQuery(input: unknown): { kind: 'name' | 'barcode'; value: string } {
  const value = z.string().trim().min(2).max(100).parse(input);
  const digits = value.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) return { kind: 'name', value };
  if (![8, 12, 13, 14].includes(digits.length)) throw new Error('Invalid barcode length');
  const sum = [...digits].reverse().reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
  if (sum % 10 !== 0 || /^0+$/.test(digits)) throw new Error('Invalid barcode checksum');
  return { kind: 'barcode', value: normalizeBarcode(digits) };
}

export function literalNamePattern(name: string): string {
  // PostgREST also interprets * as an alias for SQL's % wildcard.
  return `%${name.replace(/[\\%_*]/g, character => `\\${character === '*' ? '%' : character}`)}%`;
}

// ---- Namenssuche: Suchbegriffe und Ranking ----
// Der BLS benennt Grundzutaten oft anders als die Küche („Teigwaren“ statt „Nudeln“,
// „Speisezwiebel“ statt „Zwiebel“). Häufige Begriffe werden deshalb zusätzlich unter ihrem
// BLS-Namen gesucht. Geprüft mit rund 40 typischen Küchenbegriffen gegen BLS 4.0.
const synonyms: Record<string, string[]> = {
  spaghetti: ['teigwaren'], nudel: ['teigwaren'], pasta: ['teigwaren'], penne: ['teigwaren'],
  makkaroni: ['teigwaren'], maccaroni: ['teigwaren'], tagliatelle: ['teigwaren'], fusilli: ['teigwaren'],
  lasagneplatte: ['teigwaren'], 'hähnchen': ['huhn'], 'hühnchen': ['hähnchen', 'huhn'], chicken: ['hähnchen', 'huhn'],
  'hähnchenbrust': ['hähnchen brustfilet'], 'hühnerbrust': ['hähnchen brustfilet'],
  'hähnchenbrustfilet': ['hähnchen brustfilet'], rinderhack: ['rind hackfleisch'], hack: ['hackfleisch'],
  'möhre': ['karotte'], karotte: ['möhre'], parmesan: ['hartkäse'], ei: ['hühnerei'], eier: ['hühnerei'],
  mehl: ['weizen mehl'], weizenmehl: ['weizen mehl'], dinkelmehl: ['dinkel mehl'], roggenmehl: ['roggen mehl'],
  zwiebel: ['speisezwiebel'], milch: ['vollmilch'], sahne: ['schlagsahne'], salz: ['speisesalz'],
  quark: ['speisequark'], brokkoli: ['broccoli'], knoblauchzehe: ['knoblauch'], petersilie: ['petersilienblatt'],
  zucker: ['zucker weiß'], speck: ['bauchspeck', 'frühstücksspeck'], bacon: ['frühstücksspeck'],
};

const normalize = (value: string) => value.toLocaleLowerCase('de-DE').replace(/\s+/g, ' ').trim();

/** Einfacher Plural/Stamm: „Tomaten“ → „tomate“, „Kartoffeln“ → „kartoffel“, „Champignons“ → „champignon“ */
function stem(word: string): string {
  if (word.length >= 6 && /(?:on|in)s$/.test(word)) return word.slice(0, -1);
  return word.length >= 5 && /[elr]n$/.test(word) && !word.endsWith('chen') ? word.slice(0, -1) : word;
}

// Zubereitungsangaben beschreiben nur die Form; gesucht wird nach dem eigentlichen Lebensmittel.
const descriptors = new Set(['roh', 'gekocht', 'gebraten', 'gebacken', 'gegart', 'gedünstet', 'frisch', 'getrocknet',
  'tiefgefroren', 'tk', 'konserve', 'abgetropft', 'geschält', 'ungeschält', 'natur']);

export interface FoodNameQuery {
  /** Alle Wörter der Suche, normalisiert und gestemmt, jeweils mit ihren Synonymen */
  words: string[][];
  /** Begriffe für die Datenbanksuche (Teilstring): das Hauptwort und seine Synonyme */
  terms: string[];
  /** Synonyme des Hauptworts (zählen etwas schwächer als der eingegebene Begriff) */
  alternatives: string[];
}

const variants = (word: string) => [word, ...(synonyms[word] ?? [])];

/** Zerlegt die Eingabe in Suchwörter. Das längste Wort, das keine Zubereitungsangabe ist, wird in der
 *  Datenbank gesucht (mit Synonymen); die übrigen Wörter filtern danach. */
export function foodNameQuery(value: string): FoodNameQuery {
  const words = [...new Set(normalize(value).split(/[\s,;/]+/).filter(Boolean).map(stem))];
  const main = [...words].sort((a, b) => Number(descriptors.has(a)) - Number(descriptors.has(b))
    || b.length - a.length)[0] ?? '';
  const terms = main ? variants(main) : [];
  return { words: words.map(variants), terms, alternatives: terms.slice(1) };
}

// Wortgrenzen im BLS-Namen; ein Bindestrich verbindet Wörter („Käse-Grießnockerl“) und zählt nicht.
const boundary = /[\s,;()/.]/;
const pluralEnd = /^(?:n|en|e|s|er)?(?=$|[\s,;()/.])/;
// Kurze Wörter („Ei“, „Öl“) bekommen keine Endung, sonst wäre „Eis“ ein Treffer für „Ei“.
const exactEnd = /^(?=$|[\s,;()/.])/;

/** Treffergüte eines Begriffs im Namen, kleiner = besser; null = kommt nicht vor.
 *  0 der Name ist der Begriff · 1 ganzes Wort am Anfang („Butter gesalzen“) · 2 ganzes Wort später
 *  („Weizen Mehl“) · 3 Ende eines zusammengesetzten Worts („Schlagsahne“) · 4 Anfang eines
 *  zusammengesetzten Worts („Butterpilz“) · 5 mitten im Wort. Pluralendungen zählen ab 4 Buchstaben zum Wort. */
function matchQuality(text: string, term: string): number | null {
  const end = term.length >= 4 ? pluralEnd : exactEnd;
  const head = text.split(',')[0].trim();
  if (head.startsWith(term) && (head === term || term.length >= 4 && /^(?:n|en|e|s|er)$/.test(head.slice(term.length)))) return 0;
  let best: number | null = null;
  for (let index = text.indexOf(term); index >= 0; index = text.indexOf(term, index + 1)) {
    const starts = index === 0 || boundary.test(text[index - 1]);
    const ends = end.test(text.slice(index + term.length));
    const quality = starts && ends ? (index === 0 ? 1 : 2) : ends ? 3 : starts ? 4 : 5;
    if (best === null || quality < best) best = quality;
  }
  return best;
}

/** Rang eines Namens für die Suche, kleiner = besser; null = passt nicht. */
export function rankFoodName(name: string, query: FoodNameQuery): number | null {
  const text = normalize(name);
  // Jedes Wort muss vorkommen, selbst oder über eines seiner Synonyme.
  if (!query.words.every(options => options.some(option => text.includes(option)))) return null;
  let best: number | null = null;
  for (const term of query.terms) {
    const quality = matchQuality(text, term);
    if (quality === null) continue;
    // Ein Synonym, das den Begriff enthält, ist dessen üblicher BLS-Eintrag („Zucker weiß“, „Speisezwiebel“)
    // und kommt leicht vor; ein Ersatzwort („Teigwaren“ für „Nudeln“) leicht nach dem eingegebenen Begriff.
    const preference = !query.alternatives.includes(term) ? 0 : term.includes(query.terms[0]) ? -15 : 5;
    const score = quality * 100 + preference;
    if (best === null || score < best) best = score;
  }
  if (best === null) return null;
  // Einfache Grundzutaten vor zusammengesetzten Gerichten
  const wordCount = text.split(/[\s,]+/).filter(Boolean).length;
  let complexity = wordCount * 4;
  if (text.includes('(')) complexity += 25;
  if (/\b(mit|und|in)\b/.test(text)) complexity += 20;
  if (/\broh\b/.test(text)) complexity -= 12;
  return best + Math.min(complexity, 99);
}

/** Sortiert Treffer nach Relevanz; bei Gleichstand kürzere Namen, dann alphabetisch. */
export function rankFoods<T extends { name: string }>(items: readonly T[], query: FoodNameQuery): T[] {
  return items
    .map(item => ({ item, rank: rankFoodName(item.name, query) }))
    .filter((entry): entry is { item: T; rank: number } => entry.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.item.name.length - b.item.name.length
      || a.item.name.localeCompare(b.item.name, 'de'))
    .map(entry => entry.item);
}

export function hasCompleteCatalogNutrition(food: CatalogFood): boolean {
  return food.basis !== null && (food.source.kind === 'bls' || food.preparation !== null)
    && [food.energyKcal, food.proteinG, food.fatG, food.carbohydrateG]
      .every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0);
}

export function appendCatalogFood(current: readonly CatalogFood[], food: CatalogFood): CatalogFood[] {
  // Collecting a product is allowed before nutrition is complete; null must remain unknown.
  if (current.some(item => item.id === food.id)) return [...current];
  return [...current, { ...food, source: { ...food.source } }];
}

const nutrientSchema = z.object({
  value: z.number().finite().nonnegative().optional(),
  unit: z.string().optional(), modifier: z.string().optional(), source: z.string().optional(),
});
const offSchema = z.object({
  status: z.enum(['success', 'success_with_warnings']),
  product: z.object({
    code: z.string().regex(/^\d+$/), product_name: z.string().optional(),
    product_name_de: z.string().optional(), brands: z.string().optional(), quantity: z.string().optional(),
    last_modified_t: z.number().int().nonnegative().optional(),
    nutrition: z.object({ aggregated_set: z.object({
      per: z.string().optional(), preparation: z.string().optional(),
      nutrients: z.record(z.string(), z.unknown()).optional(),
    }).optional() }).optional(),
  }),
});

// API v3.6: use the normalized aggregate, never silently substitute computed/estimated values.
export function fromOpenFoodFacts(input: unknown, barcode: string, fetchedAt: string): CatalogFood {
  const { product } = offSchema.parse(input);
  if (normalizeBarcode(product.code) !== barcode) throw new Error('Mismatched barcode');
  const nutrition = product.nutrition?.aggregated_set;
  const basis = nutrition?.per === '100g' || nutrition?.per === '100ml' ? nutrition.per : null;
  const read = (key: string, unit: string) => {
    const parsed = nutrientSchema.safeParse(nutrition?.nutrients?.[key]);
    if (!basis || !parsed.success) return null;
    const nutrient = parsed.data;
    return nutrient.unit === unit && !nutrient.modifier && nutrient.source !== 'estimate'
      ? nutrient.value ?? null : null;
  };
  return {
    id: `off:${barcode}`, name: product.product_name_de?.trim() || product.product_name?.trim() || `Produkt ${barcode}`,
    source: { kind: 'off', barcode, fetchedAt, modifiedAt: product.last_modified_t ?? null },
    detail: [product.brands, product.quantity].filter(Boolean).join(' · '), basis,
    preparation: nutrition?.preparation === 'as_sold' || nutrition?.preparation === 'prepared' ? nutrition.preparation : null,
    energyKcal: read('energy-kcal', 'kcal'), proteinG: read('proteins', 'g'),
    fatG: read('fat', 'g'), carbohydrateG: read('carbohydrates', 'g'),
  };
}

export const blsNutrients = { energyKcal: ['ENERCC', 'kcal'], proteinG: ['PROT625', 'g'], fatG: ['FAT', 'g'], carbohydrateG: ['CHO', 'g'] } as const;

export function fromBls(
  food: { bls_code: string; name_de: string },
  dataset: { id: string; source_version: string },
  values: readonly { bls_code: string; nutrient_code: string; value: number | null; value_kind: string }[],
  definitions: readonly { code: string; unit: string }[],
): CatalogFood {
  const read = (key: keyof typeof blsNutrients) => {
    const [code, unit] = blsNutrients[key];
    const value = values.find(row => row.bls_code === food.bls_code && row.nutrient_code === code);
    return definitions.some(row => row.code === code && row.unit === unit) && value?.value_kind === 'numeric'
      && typeof value.value === 'number' && Number.isFinite(value.value) && value.value >= 0 ? value.value : null;
  };
  return {
    id: `bls:${dataset.id}:${food.bls_code}`, name: food.name_de,
    source: { kind: 'bls', datasetId: dataset.id, code: food.bls_code, version: dataset.source_version },
    detail: `BLS ${dataset.source_version} · ${food.bls_code}`, basis: '100g', preparation: null,
    energyKcal: read('energyKcal'), proteinG: read('proteinG'), fatG: read('fatG'), carbohydrateG: read('carbohydrateG'),
  };
}
