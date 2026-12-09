'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, ChevronDown, Info } from 'lucide-react';
import { IconWeightKg } from '@/shared/components/icons/IconWeightKg';
import { BASIS_CATEGORIES, DISH_CATEGORIES, guessDishCategory, type BasisUse, type Ingredient, type RecipeKind } from '../../data/dashboardModel';
import type { RestaurantFood } from '../../data/restaurantData';
import { saveBasis, saveDish } from '../../data/saveDashboardAction';
import { previewNutrition } from '../../data/nutritionPreview';
import { BasisRows, type BasisOption } from './BasisRows';
import { IngredientRows } from './IngredientRows';
import { NutritionPreviewCard } from './NutritionPreviewCard';
import { PhotoField } from './PhotoField';
import ui from '../dashboard/Dashboard.module.css';
import styles from './Editor.module.css';

export interface RecipeEditorValues {
  ingredients: Ingredient[];
  /** Nur Gerichte: verwendete Basen */
  bases?: BasisUse[];
  category: string;
  cookedWeight: number | null;
  /** Einheit des gekochten Gewichts; Basen können in ml gemessen sein */
  cookedUnit?: 'g' | 'ml';
  portionSize?: number;
  portionUnit?: string;
  price?: number;
  priceFromPos?: boolean;
  prepMinutes?: number;
}

/**
 * dish / basis: vorhandenes Gericht bzw. Basisrezept in Supabase speichern; newDish / newBasis: neu anlegen;
 * preview: Formular ohne Speicherziel – „Speichern“ führt nur weiter.
 */
export type EditorSave =
  | { mode: 'dish'; key: string; href: string }
  | { mode: 'newDish'; href: string }
  | { mode: 'basis'; id: string; href: string }
  | { mode: 'newBasis'; href: string }
  | { mode: 'preview'; href: string };

interface RecipeEditorProps {
  kind: RecipeKind;
  initial: RecipeEditorValues;
  /** Überschrift der Zutatenkarte */
  ingredientsTitle: string;
  ingredientsHint?: string;
  /** Mengen hervorheben und Waage zeigen (Abwiegen / Einrichten) */
  weighing: boolean;
  /** Lebensmittel des Restaurants für die Zutatenauswahl */
  foods: RestaurantFood[];
  save: EditorSave;
  /** Optionaler Zweit-Button, z. B. „LMIV-Check öffnen“ */
  secondary?: { href: string; label: string };
  /** Nur Gerichte: Basen des Restaurants zum Hinzufügen */
  basisOptions?: BasisOption[];
  /** Nur Gerichte: steht auf der Speisekarte (eine Rezeptänderung nimmt es herunter) */
  published?: boolean;
}

/** Zutaten und Basen als Vergleichswert: Ändert sich das, setzt die Datenbank die Freigabe zurück. */
function recipeFingerprint(ingredients: readonly Ingredient[], bases: readonly BasisUse[]): string {
  return JSON.stringify([
    ingredients.map(entry => [entry.foodId ?? entry.id, entry.quantity, entry.unit]).sort(),
    bases.map(entry => [entry.basisId, entry.quantity]).sort(),
  ]);
}

const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const euro = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function toNumber(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function RecipeEditor({ kind, initial, ingredientsTitle, ingredientsHint, weighing, foods, save, secondary, basisOptions = [], published = false }: RecipeEditorProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [ingredients, setIngredients] = useState(initial.ingredients);
  const [bases, setBases] = useState(initial.bases ?? []);
  const [cookedUnit, setCookedUnit] = useState<'g' | 'ml'>(initial.cookedUnit ?? 'g');
  // Gerichte: Startwert aus der Warengruppe der Kasse ableiten
  const [category, setCategory] = useState(kind === 'dish' ? guessDishCategory(initial.category) : initial.category);
  const [cooked, setCooked] = useState(initial.cookedWeight?.toString() ?? '');
  const [portionSize, setPortionSize] = useState(initial.portionSize?.toString() ?? '1');
  const [price, setPrice] = useState(initial.price !== undefined ? euro.format(initial.price) : '');
  const [prep, setPrep] = useState(initial.prepMinutes?.toString() ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Rückmeldung nach dem Speichern: Schlüssel des Gerichts, und ob es dabei von der Karte genommen wurde */
  const [saved, setSaved] = useState<{ key: string; unpublished: boolean; fingerprint: string } | null>(null);

  const real = save.mode !== 'preview';
  const isNew = save.mode === 'newDish' || save.mode === 'newBasis';
  const basisSave = save.mode === 'basis' || save.mode === 'newBasis';
  // Gramm und Milliliter werden getrennt summiert, nicht ineinander umgerechnet.
  const quantities = [...ingredients, ...bases];
  const totalOf = (unit: 'g' | 'ml') => quantities.reduce((sum, entry) => sum + (entry.unit === unit ? entry.quantity ?? 0 : 0), 0);
  const rawTotal = totalOf(cookedUnit);
  const otherUnit = cookedUnit === 'g' ? 'ml' : 'g';
  const otherTotal = totalOf(otherUnit);
  const cookedValue = toNumber(cooked);
  const loss = rawTotal > 0 && cookedValue !== undefined ? ((rawTotal - cookedValue) / rawTotal) * 100 : 0;
  const priceValue = toNumber(price);

  // Live-Vorschau der Nährwerte pro Portion (nur Gerichte), gleiche Rechnung wie in der Datenbank
  const foodNutrients = useMemo(() => new Map(foods.map(food => [food.id, food.nutrients])), [foods]);
  const basisNutrients = useMemo(() => new Map(basisOptions.map(option => [option.id, option.nutrients])), [basisOptions]);
  const preview = kind === 'dish'
    ? previewNutrition(ingredients, bases, id => foodNutrients.get(id), id => basisNutrients.get(id)) : null;
  // Veröffentlichtes Gericht: Änderungen an Zutaten oder Mengen nehmen es beim Speichern von der Karte.
  const fingerprint = recipeFingerprint(ingredients, bases);
  const recipeChanged = fingerprint !== recipeFingerprint(initial.ingredients, initial.bases ?? []);
  const willUnpublish = kind === 'dish' && save.mode === 'dish' && published && recipeChanged;
  const lockedAfterSave = isNew && saved !== null;
  // Bei vorhandenen Rezepten verschwindet die Bestätigung, sobald wieder etwas geändert wird.
  const showSaved = saved !== null && (isNew || saved.fingerprint === fingerprint);

  const quantitiesComplete = quantities.every(entry => entry.quantity !== null && entry.quantity > 0);
  // Basen: gekochtes Endgewicht ist optional, muss aber größer als 0 sein, wenn es eingetragen ist
  const cookedValid = cooked.trim() === '' || (cookedValue !== undefined && cookedValue > 0 && cookedValue <= 1_000_000);
  const complete = basisSave
    ? quantitiesComplete && cookedValid && (save.mode !== 'newBasis' || (name.trim() !== '' && ingredients.length > 0))
    : real
      // Gespeichert werden Zutaten, Mengen (und bei neuen Gerichten Name und Preis)
      ? quantitiesComplete && (save.mode !== 'newDish' || (name.trim() !== '' && quantities.length > 0
        && (price.trim() === '' || (priceValue !== undefined && priceValue >= 0))))
      : ingredients.length > 0 && quantitiesComplete && cookedValue !== undefined && cookedValue > 0;
  const hint = isNew
    ? 'Bitte Namen, mindestens eine Zutat und alle Mengen eintragen'
    : basisSave ? 'Bitte alle Mengen und ein gekochtes Gewicht größer als 0 eintragen'
      : real ? 'Bitte alle Mengen eintragen' : 'Bitte alle Mengen und das gekochte Endgewicht eintragen';

  async function submit() {
    if (save.mode === 'preview') { router.push(save.href); return; }
    setSaving(true);
    setError(null);
    try {
      const lines = ingredients.map(entry => ({
        foodId: entry.foodId ?? entry.id,
        quantity: String(entry.quantity),
        unit: entry.unit,
      }));
      const newFoods = ingredients.flatMap(entry => entry.catalogFood ? [entry.catalogFood] : []);
      const cookedWeight = cookedValue === undefined ? null : String(cookedValue);
      const basisLines = bases.map(entry => ({ basisId: entry.basisId, quantity: String(entry.quantity) }));
      const result = save.mode === 'basis' ? await saveBasis({ id: save.id, lines, newFoods, cookedWeight })
        : save.mode === 'newBasis' ? await saveBasis({ newBasis: { name: name.trim(), unit: cookedUnit }, lines, newFoods, cookedWeight })
          : await saveDish(save.mode === 'dish'
            ? { key: save.key, lines, bases: basisLines, newFoods }
            : { newDish: { name: name.trim(), price: priceValue === undefined ? null : Math.round(priceValue * 100) / 100 }, lines, bases: basisLines, newFoods });
      if (result.status === 'error') { setError(result.message); return; }
      // Auf der Seite bleiben und bestätigen; der nächste Schritt steht in der Rückmeldung.
      setSaved({ key: result.key, unpublished: willUnpublish, fingerprint });
      router.refresh();
    } catch {
      setError('Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {save.mode === 'preview' && (
        <p className={ui.notice}>Basen gibt es noch nicht in der Datenbank. Eingaben werden noch nicht gespeichert.</p>
      )}

      <div className={styles.layout}>
        <div className={styles.mainColumn}>
          {isNew && (
            <section className={`${ui.card} ${ui.cardBordered}`} aria-label={kind === 'basis' ? 'Name der Basis' : 'Name des Gerichts'}>
              <label className={styles.labeled}>
                <span>{kind === 'basis' ? 'Name der Basis' : 'Name des Gerichts'}</span>
                <span className={ui.field}>
                  <input value={name} maxLength={kind === 'basis' ? 500 : 200} placeholder={kind === 'basis' ? 'z. B. Tomatensauce' : 'z. B. Pizza Margherita'} onChange={event => setName(event.target.value)} />
                </span>
              </label>
            </section>
          )}

          <section className={`${ui.card} ${ui.cardBordered} ${styles.ingredientsCard}`} aria-labelledby="ingredients-title">
            <h2 id="ingredients-title" className={ui.cardTitle}>{ingredientsTitle}</h2>
            {ingredientsHint && <p className={ui.cardText}>{ingredientsHint}</p>}
            <IngredientRows ingredients={ingredients} onChange={setIngredients} weighing={weighing} foods={foods} />
            {kind === 'dish' && <BasisRows bases={bases} onChange={setBases} options={basisOptions} weighing={weighing} />}
          </section>

          {kind === 'dish' && (
            <section className={`${ui.card} ${ui.cardBordered}`} aria-label="Portion, Preis und Zubereitung">
              <div className={styles.dishFields}>
                <label className={styles.labeled}>
                  <span>Portionsgröße</span>
                  <span className={`${ui.field} ${weighing && !real ? ui.fieldHighlight : ''}`}>
                    <input inputMode="decimal" value={portionSize} disabled={real} onChange={event => setPortionSize(event.target.value)} />
                    <span className={ui.fieldUnit}>{initial.portionUnit ?? 'Portion'}</span>
                  </span>
                </label>
                <div className={styles.labeled}>
                  <span className={styles.labelRow}>
                    <label htmlFor="dish-price">Verkaufspreis</label>
                    {initial.priceFromPos && (
                      <>
                        <button className={styles.posBadge} type="button" popoverTarget="dish-price-pos" aria-label="Preis aus dem Kassensystem – mehr erfahren">
                          <Info aria-hidden="true" size={12} />
                          Kasse
                        </button>
                        <span id="dish-price-pos" className={styles.posInfo} popover="auto" role="note">
                          Der Verkaufspreis kommt aus deinem Kassensystem und kann hier nicht geändert werden. Passe ihn in der Kasse an, dann wird er übernommen.
                        </span>
                      </>
                    )}
                  </span>
                  <span className={`${ui.field} ${weighing && save.mode !== 'dish' ? ui.fieldHighlight : ''}`}>
                    <input
                      id="dish-price"
                      inputMode="decimal"
                      value={price}
                      disabled={save.mode === 'dish'}
                      onChange={event => setPrice(event.target.value)}
                    />
                    <span className={ui.fieldUnit}>€</span>
                  </span>
                </div>
                <label className={styles.labeled}>
                  <span>Zubereitungszeit</span>
                  <span className={ui.field}>
                    <input inputMode="numeric" value={prep} onChange={event => setPrep(event.target.value)} />
                    <span className={ui.fieldUnit}>Min.</span>
                  </span>
                </label>
              </div>
              {real && (
                <p className={styles.fieldsNote}>
                  Mengen gelten für 1 Portion. Kategorie und Zubereitungszeit werden noch nicht gespeichert.
                </p>
              )}
            </section>
          )}
        </div>

        <div className={styles.sideColumn}>
          <PhotoField caption={kind === 'dish' ? 'Referenzfoto für den Gast hinzufügen' : 'Referenzfoto hinzufügen'} />

          <section className={`${ui.card} ${ui.cardBordered} ${styles.category}`}>
            <label className={styles.categoryLabel} htmlFor="recipe-category">Kategorie</label>
            <span className={`${ui.field} ${weighing && (kind === 'basis' || category === '') ? ui.fieldHighlight : ''} ${styles.select}`}>
              <select id="recipe-category" value={category} onChange={event => setCategory(event.target.value)}>
                {category === '' && <option value="" disabled>Bitte wählen</option>}
                {(kind === 'basis' ? BASIS_CATEGORIES : DISH_CATEGORIES).map(entry => <option key={entry} value={entry}>{entry}</option>)}
              </select>
              <ChevronDown aria-hidden="true" size={16} />
            </span>
            {basisSave && <p className={styles.fieldsNote}>Wird noch nicht gespeichert.</p>}
          </section>

          <section className={`${ui.card} ${ui.cardBordered}`} aria-labelledby="cooked-title">
            <h2 id="cooked-title" className={ui.cardTitle}>Gewicht nach dem Kochen</h2>
            <p className={styles.smallLabel}>Gesamtes Rohgewicht:</p>
            <p className={styles.rawTotal}>
              {rawTotal === 0 && otherTotal > 0
                ? `${number.format(otherTotal)} ${otherUnit}`
                : `${number.format(rawTotal)} ${cookedUnit}${otherTotal > 0 ? ` + ${number.format(otherTotal)} ${otherUnit}` : ''}`}
            </p>
            <p className={styles.smallLabel}>Gekochtes Endgewicht</p>
            <div className={styles.cookedRow}>
              <label className={`${ui.field} ${weighing && !real ? ui.fieldHighlight : ''} ${styles.quantity}`}>
                <span className={ui.fieldLabel}>Menge</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={cooked}
                  aria-label="Gekochtes Endgewicht"
                  onChange={event => setCooked(event.target.value)}
                />
                {save.mode === 'newBasis' ? (
                  // Nur bei neuen Basen wählbar: Gerichte verweisen später auf diese Einheit.
                  <select className={styles.unit} value={cookedUnit} aria-label="Einheit der Endmenge"
                    onChange={event => setCookedUnit(event.target.value as 'g' | 'ml')}>
                    <option value="g">g</option>
                    <option value="ml">ml</option>
                  </select>
                ) : (
                  <span className={ui.fieldUnit}>{cookedUnit}</span>
                )}
              </label>
              <button className={`${ui.iconButton} ${ui.iconButtonSmall} ${styles.scale}`} type="button" disabled title="Küchenwaage – folgt bald" aria-label="Mit der Waage wiegen (folgt bald)">
                <IconWeightKg size={18} />
              </button>
            </div>
            {kind === 'basis' && otherTotal === 0 && (
              <div className={styles.loss}>
                <span>Berechneter Garverlust</span>
                <strong>{number.format(Math.max(loss, 0))} %</strong>
              </div>
            )}
            {real && !basisSave && <p className={styles.fieldsNote}>Wird noch nicht gespeichert.</p>}
            {basisSave && <p className={styles.fieldsNote}>Gesamtgewicht der fertigen Basis. Ohne dieses Gewicht bleiben die Nährwerte offen.</p>}
          </section>

          {preview && <NutritionPreviewCard preview={preview} />}
        </div>
      </div>

      {willUnpublish && !showSaved && (
        <p className={ui.notice} role="note">
          Dieses Gericht steht auf der Speisekarte. Wenn du die geänderten Zutaten oder Mengen speicherst, wird es von der
          Karte genommen und muss in der LMIV-Freigabe neu bestätigt werden.
        </p>
      )}

      {error && <p className={ui.errorNotice} role="alert">{error}</p>}

      {saved && showSaved && (
        <div className={styles.savedNotice} role="status">
          <CheckCircle2 aria-hidden="true" size={22} />
          <div>
            <strong>{kind === 'dish' ? 'Gericht gespeichert' : 'Basis gespeichert'}</strong>
            <p>
              {kind === 'dish'
                ? saved.unpublished
                  ? 'Das Gericht wurde von der Speisekarte genommen. Prüfe jetzt die Allergene und veröffentliche es erneut.'
                  : 'Als Nächstes prüfst du die Allergene und veröffentlichst das Gericht auf der Speisekarte.'
                : 'Die Nährwerte der Gerichte mit dieser Basis werden neu berechnet.'}
            </p>
            <div className={styles.savedActions}>
              {kind === 'dish' && (
                <Link className={`${ui.primaryButton} ${ui.small}`} href={`/business/aufgaben/lmiv-freigabe/${saved.key}`}>
                  Jetzt zur LMIV-Freigabe <ArrowRight aria-hidden="true" size={18} />
                </Link>
              )}
              <Link className={`${ui.secondaryButton} ${ui.small}`} href={save.href}>Zur Übersicht</Link>
            </div>
          </div>
        </div>
      )}

      <div className={styles.footer}>
        {secondary && (
          <Link className={`${ui.secondaryButton} ${ui.large}`} href={secondary.href}>{secondary.label}</Link>
        )}
        {!lockedAfterSave && (
          <button
            className={`${ui.primaryButton} ${ui.large}`}
            type="button"
            disabled={!complete || saving}
            title={complete ? undefined : hint}
            onClick={() => void submit()}
          >
            {saving ? 'Wird gespeichert…' : 'Speichern'} <ArrowRight aria-hidden="true" size={20} />
          </button>
        )}
      </div>
    </>
  );
}
