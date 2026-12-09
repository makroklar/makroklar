'use server';

import { createClient } from '@/shared/supabase/server';
import { blsNutrients, foodNameQuery, fromBls, literalNamePattern, parseFoodQuery, rankFoods } from './foodSearchModel';
import { getOffProduct } from './offProducts';
import type { FoodSearchResult } from '../types/catalogFood';

/** Treffer pro Seite; „Mehr laden“ fragt jeweils PAGE weitere an, höchstens MAX_RESULTS */
const PAGE = 20;
const MAX_RESULTS = 100;
/** Kandidaten pro Suchbegriff, aus denen die besten Treffer sortiert werden */
const CANDIDATES = 400;

export async function searchFoods(input: unknown, requestedLimit: unknown = PAGE): Promise<FoodSearchResult> {
  const limit = typeof requestedLimit === 'number' && Number.isInteger(requestedLimit)
    ? Math.min(Math.max(requestedLimit, PAGE), MAX_RESULTS) : PAGE;
  let query;
  try { query = parseFoodQuery(input); } catch {
    return { status: 'error', message: 'Gib mindestens zwei Buchstaben oder einen gültigen EAN-/UPC-Barcode ein.' };
  }
  try {
    const client = await createClient();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) return { status: 'error', message: 'Bitte melde dich erneut an, um Lebensmittel zu suchen.' };

    if (query.kind === 'barcode') {
      const result = await getOffProduct(query.value, client);
      return result.status === 'error' ? result : { status: 'success', foods: result.foods, hasMore: result.hasMore };
    }

    const { data: dataset, error: datasetError } = await client.from('nutrition_datasets')
      .select('id, source_version, basis_quantity, basis_unit').eq('source', 'bls').eq('is_active', true).maybeSingle();
    if (datasetError || !dataset || dataset.basis_quantity !== 100 || dataset.basis_unit !== 'g') throw new Error('BLS unavailable');
    // Kandidaten für das Hauptwort und seine Synonyme laden, dann nach Relevanz sortieren
    // (exakt > Wortanfang > Teilstring, einfache Grundzutaten vor zusammengesetzten Gerichten).
    const nameQuery = foodNameQuery(query.value);
    // Die Kandidaten kommen alphabetisch. Damit bei häufigen Wörtern („Milch“, „Butter“) die guten Treffer
    // nicht hinter der Grenze landen, werden Wortanfänge zusätzlich gezielt geladen.
    const patterns = nameQuery.terms.flatMap(term => {
      const any = literalNamePattern(term);
      return [any, any.slice(1), `% ${any.slice(1)}`];
    });
    const candidates = await Promise.all(patterns.map(pattern => client.from('bls_foods')
      .select('bls_code, name_de').eq('dataset_id', dataset.id).ilike('name_de', pattern)
      .order('name_de').order('bls_code').limit(CANDIDATES)));
    if (candidates.some(result => result.error || !result.data)) throw new Error('BLS search failed');
    const unique = new Map(candidates.flatMap(result => result.data ?? []).map(food => [food.bls_code, food]));
    const foods = rankFoods([...unique.values()].map(food => ({ ...food, name: food.name_de })), nameQuery);
    if (!foods.length) return { status: 'success', foods: [], hasMore: false };
    const visible = foods.slice(0, limit);
    const codes = Object.values(blsNutrients).map(([code]) => code);
    const [values, definitions] = await Promise.all([
      client.from('bls_food_nutrients').select('bls_code, nutrient_code, value, value_kind')
        .eq('dataset_id', dataset.id).in('bls_code', visible.map(food => food.bls_code)).in('nutrient_code', codes),
      client.from('nutrients').select('code, unit').eq('dataset_id', dataset.id).in('code', codes),
    ]);
    if (values.error || definitions.error || !values.data || !definitions.data) throw new Error('BLS nutrition unavailable');
    return { status: 'success', hasMore: foods.length > limit,
      foods: visible.map(food => fromBls(food, dataset, values.data, definitions.data)) };
  } catch {
    return { status: 'error', message: 'Die Suche ist gerade nicht verfügbar. Bitte versuche es erneut.' };
  }
}
