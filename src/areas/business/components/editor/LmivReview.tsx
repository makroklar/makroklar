'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { ADDITIVES, ALLERGENS, type Recipe } from '../../data/dashboardModel';
import { suggestAllergens } from '../../data/allergenSuggestions';
import { saveLmiv, unpublishDish } from '../../data/saveLmivAction';
import { PhotoField } from './PhotoField';
import ui from '../dashboard/Dashboard.module.css';
import editor from './Editor.module.css';
import styles from './LmivReview.module.css';

const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

function CheckboxGroup({ legend, options, checked, onToggle, suggestions }: {
  legend: string;
  options: readonly { code: string; label: string }[];
  checked: string[];
  onToggle: (code: string) => void;
  /** Vorschläge aus den Zutaten: Code → Zutaten, aus denen der Vorschlag stammt */
  suggestions?: ReadonlyMap<string, string[]>;
}) {
  return (
    <fieldset className={styles.group}>
      <legend>{legend}</legend>
      <div className={styles.options}>
        {options.map(option => {
          const sources = suggestions?.get(option.code);
          const isChecked = checked.includes(option.code);
          return (
            <label key={option.code} className={styles.option}>
              <input type="checkbox" checked={isChecked} onChange={() => onToggle(option.code)} />
              <span className={styles.optionText}>
                {option.label}
                {sources && (
                  <small className={isChecked ? styles.suggested : styles.suggestedMissing}>
                    {isChecked ? 'Vorgeschlagen' : 'Vorgeschlagen, nicht ausgewählt'} · aus {sources.join(', ')}
                  </small>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// Figma „LMIV-Freigabe“: Allergene/Zusatzstoffe bestätigen, dann auf die Speisekarte
export function LmivReview({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  // Vorschläge werden bei jedem Laden aus den aktuellen Zutaten (inkl. Basen) berechnet.
  const suggestions = useMemo(() => suggestAllergens(recipe.ingredients, recipe.bases ?? []), [recipe.ingredients, recipe.bases]);
  // Noch nichts ausgewählt und nicht bestätigt: Vorschläge vorauswählen. Eine gespeicherte Auswahl bleibt unverändert.
  const preselect = !recipe.allergensConfirmed && (recipe.allergens ?? []).length === 0 && suggestions.size > 0;
  const [allergens, setAllergens] = useState<string[]>(preselect ? [...suggestions.keys()] : recipe.allergens ?? []);
  const [additives, setAdditives] = useState<string[]>(recipe.additives ?? []);
  const [confirmed, setConfirmed] = useState(recipe.allergensConfirmed ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nutrition = recipe.nutrition;

  async function run(action: () => Promise<{ status: 'saved' } | { status: 'error'; message: string }>, href: string) {
    setSaving(true);
    setError(null);
    try {
      const result = await action();
      if (result.status === 'error') { setError(result.message); return; }
      router.push(href);
      router.refresh();
    } catch {
      setError('Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.');
    } finally {
      setSaving(false);
    }
  }
  const save = (publish: boolean) => run(() => saveLmiv({ key: recipe.slug, allergens, additives, publish }),
    publish ? '/business/menu' : '/business/aufgaben/lmiv-freigabe');

  // Jede Änderung an der Auswahl muss erneut bestätigt werden.
  const toggle = (setter: typeof setAllergens) => (option: string) => {
    setConfirmed(false);
    setter(current => current.includes(option) ? current.filter(entry => entry !== option) : [...current, option]);
  };

  return (
    <>
      <div className={editor.layout}>
        <section className={`${ui.card} ${ui.cardBordered}`} aria-labelledby="lmiv-title">
          <h2 id="lmiv-title" className={ui.cardTitle}>Allergene & Zusatzstoffe</h2>
          <p className={ui.cardText}>Wähle alle Allergene und Zusatzstoffe aus, die das Gericht enthält.</p>
          {recipe.published && <p className={ui.notice}>Dieses Gericht ist veröffentlicht. Änderungen hier müssen erneut bestätigt werden.</p>}
          <p className={ui.cardText}>
            {suggestions.size > 0
              ? `Aus den Zutatennamen vorgeschlagen: ${suggestions.size} ${suggestions.size === 1 ? 'Allergen' : 'Allergene'}${preselect ? ' (vorausgewählt)' : ''}.`
              : 'Aus den Zutatennamen wurden keine Allergene erkannt.'}
            {' '}Die Vorschläge sind nur eine Hilfe: Prüfe alle Zutaten, auch die in den Basen. Die Verantwortung für die Angaben bleibt bei dir.
          </p>
          <CheckboxGroup legend="Allergene" options={ALLERGENS} checked={allergens} onToggle={toggle(setAllergens)} suggestions={suggestions} />
          <CheckboxGroup legend="Zusatzstoffe" options={ADDITIVES} checked={additives} onToggle={toggle(setAdditives)} />
        </section>

        <div className={editor.sideColumn}>
          <PhotoField caption="Referenzfoto für den Gast hinzufügen" />

          <section className={`${ui.card} ${ui.cardBordered}`} aria-labelledby="general-title">
            <h2 id="general-title" className={ui.cardTitle}>Allgemeine Angaben</h2>
            <ul className={styles.facts}>
              {recipe.ingredients.length > 0 && <li>Zutaten: {recipe.ingredients.map(entry => entry.name).join(', ')}</li>}
              {(recipe.bases ?? []).length > 0 && (
                <li>Basen:
                  {/* Zutaten der Basen gehören zur Allergenprüfung dazu */}
                  <ul className={editor.basisList}>
                    {recipe.bases!.map(entry => (
                      <li key={entry.basisId}>
                        {entry.name}{entry.ingredients.length > 0 && `: ${entry.ingredients.map(item => item.name).join(', ')}`}
                      </li>
                    ))}
                  </ul>
                </li>
              )}
              <li>Kategorie: {recipe.category}</li>
              {recipe.prepMinutes !== undefined && <li>Ø Zubereitungszeit: {recipe.prepMinutes} Min.</li>}
              <li>{recipe.portion?.size ?? 1} {recipe.portion?.size === 1 || !recipe.portion ? 'Portion' : 'Portionen'}</li>
            </ul>
          </section>

          <section className={`${ui.card} ${ui.cardBordered}`} aria-labelledby="nutrition-title">
            <h2 id="nutrition-title" className={ui.cardTitle}>Berechnete Nährwerte pro Portion</h2>
            {nutrition ? (
            <dl className={styles.nutrition}>
              <div><dt>Kalorien:</dt><dd>{number.format(nutrition.energyKcal)} Kcal</dd></div>
              <div><dt>Kohlenhydrate:</dt><dd>{number.format(nutrition.carbohydrateG)} g</dd></div>
              <div><dt>Fett:</dt><dd>{number.format(nutrition.fatG)} g</dd></div>
              <div><dt>FPE:</dt><dd>{number.format(nutrition.fpe)}</dd></div>
              <div><dt>Protein:</dt><dd>{number.format(nutrition.proteinG)} g</dd></div>
            </dl>
            ) : (
              <p className={styles.incomplete}>Noch unvollständig – bitte zuerst Zutaten und Mengen eintragen.</p>
            )}
          </section>
        </div>
      </div>

      {error && <p className={ui.errorNotice} role="alert">{error}</p>}

      <div className={styles.footer}>
        <label className={styles.confirm}>
          <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
          Ich bestätige die Richtigkeit der Allergen- und Zusatzstoffangaben.
        </label>
        <div className={editor.footer}>
          {recipe.published ? (
            <button className={`${ui.secondaryButton} ${ui.small}`} type="button" disabled={saving}
              onClick={() => void run(() => unpublishDish(recipe.slug), '/business/aufgaben/lmiv-freigabe')}>
              Von der Speisekarte nehmen
            </button>
          ) : (
            <button className={`${ui.secondaryButton} ${ui.small}`} type="button" disabled={saving} onClick={() => void save(false)}
              title="Auswahl speichern, ohne zu veröffentlichen">
              Später prüfen
            </button>
          )}
          <button
            className={`${ui.primaryButton} ${ui.large}`}
            type="button"
            disabled={!confirmed || !nutrition || saving}
            title={!nutrition ? 'Erst Zutaten und Mengen vervollständigen' : !confirmed ? 'Bitte die Angaben bestätigen' : undefined}
            onClick={() => void save(true)}
          >
            {saving ? 'Wird gespeichert…' : recipe.published ? 'Änderungen veröffentlichen' : 'Auf Speisekarte veröffentlichen'} <ArrowRight aria-hidden="true" size={20} />
          </button>
        </div>
      </div>
    </>
  );
}
