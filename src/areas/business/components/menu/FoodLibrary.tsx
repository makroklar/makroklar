'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Trash2 } from 'lucide-react';
import { DeleteBasisDialog } from './DeleteBasisDialog';
import { deleteFood } from '../../data/saveDashboardAction';
import buttons from './RecipeLibrary.module.css';
import ui from '../dashboard/Dashboard.module.css';
import styles from './FoodLibrary.module.css';

interface FoodRow {
  id: string;
  usages: string[];
  name: string;
  source: string;
  basis: '100g' | '100ml' | null;
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbohydrateG: number | null;
}
const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const format = (value: number | null, unit: string) => value === null ? '–' : `${number.format(value)} ${unit}`;

export function FoodLibrary({ foods, version }: { foods: FoodRow[]; version: number }) {
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const [deleting, setDeleting] = useState<{ food: FoodRow; version: number } | null>(null);
  const [deleted, setDeleted] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase('de-DE');
  const remaining = foods.filter(food => !deleted.includes(food.id));
  const visible = remaining.filter(food => food.name.toLocaleLowerCase('de-DE').includes(needle));
  return (
    <>
      <label className={styles.search}>
        <Search aria-hidden="true" size={20} />
        <span className={ui.visuallyHidden}>Gespeicherte Lebensmittel durchsuchen</span>
        <input ref={search} type="search" value={query} placeholder="Lebensmittel suchen …" onChange={event => setQuery(event.target.value)} />
      </label>
      <p className={styles.count} role="status">{notice} {visible.length} von {remaining.length} Lebensmitteln</p>
      {remaining.length === 0 ? <p>Noch keine Lebensmittel gespeichert. Füge dein erstes Lebensmittel über „Lebensmittel hinzufügen“ hinzu.</p>
        : visible.length === 0 ? <p>Keine gespeicherten Lebensmittel für „{query}“ gefunden.</p>
          : <ul className={styles.list}>
            {visible.map(food => <li key={food.id} className={styles.item}>
              <div className={styles.heading}><h2>{food.name}</h2><span>{food.source}</span>
                <button type="button" className={buttons.deleteButton} disabled={version < 1} aria-label={`${food.name} löschen`}
                  onClick={() => setDeleting({ food, version })}><Trash2 size={16} aria-hidden="true" /> Löschen</button>
              </div>
              <p>{food.basis === '100g' ? 'Je 100 g' : food.basis === '100ml' ? 'Je 100 ml' : 'Bezugsmenge fehlt'}</p>
              <dl className={styles.nutrients}>
                <div><dt>Energie</dt><dd>{format(food.energyKcal, 'kcal')}</dd></div>
                <div><dt>Eiweiß</dt><dd>{format(food.proteinG, 'g')}</dd></div>
                <div><dt>Fett</dt><dd>{format(food.fatG, 'g')}</dd></div>
                <div><dt>Kohlenhydrate</dt><dd>{format(food.carbohydrateG, 'g')}</dd></div>
              </dl>
              {[food.energyKcal, food.proteinG, food.fatG, food.carbohydrateG].includes(null)
                && <p className={styles.missing}>Nährwerte unvollständig. „–“ bedeutet: keine Angabe.</p>}
            </li>)}
          </ul>}
      {deleting && <DeleteBasisDialog foodMode basis={{ id: deleting.food.id, name: deleting.food.name, usedInDishes: deleting.food.usages.length }}
        usedBy={deleting.food.usages} version={deleting.version} onClose={() => setDeleting(null)}
        onDelete={() => deleteFood({ id: deleting.food.id, version: deleting.version })}
        onDeleted={() => {
          setDeleted(current => [...current, deleting.food.id]);
          setNotice(`„${deleting.food.name}“ wurde gelöscht.`);
          setDeleting(null); search.current?.focus(); router.refresh();
        }} />}
    </>
  );
}
