'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Trash2 } from 'lucide-react';
import { editHref, type Recipe } from '../../data/dashboardModel';
import { DeleteDishDialog } from './DeleteDishDialog';
import { DeleteBasisDialog } from './DeleteBasisDialog';
import ui from '../dashboard/Dashboard.module.css';
import styles from './RecipeLibrary.module.css';

type Filter = 'all' | 'menu' | 'dish' | 'basis' | 'incomplete';

const filters: { id: Filter; label: string; test: (recipe: Recipe) => boolean }[] = [
  { id: 'all', label: 'Alle', test: () => true },
  { id: 'menu', label: 'Auf der Karte', test: recipe => recipe.onMenu },
  { id: 'dish', label: 'Gerichte', test: recipe => recipe.kind === 'dish' },
  { id: 'basis', label: 'Basen', test: recipe => recipe.kind === 'basis' },
  { id: 'incomplete', label: 'Unvollständig', test: recipe => recipe.missing !== null },
];

function kindLabel(recipe: Recipe) {
  if (recipe.kind === 'basis') return `Basis · in ${recipe.usedInDishes ?? 0} Gerichten`;
  return `${recipe.category} · ${recipe.onMenu ? 'auf der Karte' : 'Entwurf'}`;
}

export function RecipeLibrary({ recipes, version }: { recipes: Recipe[]; version: number | null }) {
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const [deleting, setDeleting] = useState<{ recipe: Recipe; version: number } | null>(null);
  const [deleted, setDeleted] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase('de-DE');
  const active = filters.find(entry => entry.id === filter)!;
  const remaining = recipes.filter(recipe => !deleted.includes(recipe.slug));
  const visible = remaining.filter(recipe => active.test(recipe)
    && (needle === '' || recipe.name.toLocaleLowerCase('de-DE').includes(needle)));

  function onDeleted() {
    if (!deleting) return;
    setDeleted(current => [...current, deleting.recipe.slug]);
    setNotice(`„${deleting.recipe.name}“ wurde gelöscht. ${deleting.recipe.kind === 'basis'
      ? 'Lebensmittel, Gerichte und andere Basisrezepte bleiben erhalten.' : 'Lebensmittel und Basisrezepte bleiben erhalten.'}`);
    setDeleting(null);
    search.current?.focus();
    router.refresh();
  }

  return (
    <>
      <label className={styles.search}>
        <Search aria-hidden="true" size={20} />
        <span className={ui.visuallyHidden}>Rezepte durchsuchen</span>
        <input ref={search} type="search" placeholder="Gericht oder Basis suchen …" value={query} onChange={event => setQuery(event.target.value)} />
      </label>

      <div className={ui.chips} role="group" aria-label="Rezepte filtern">
        {filters.map(entry => (
          <button key={entry.id} className={ui.chip} type="button" aria-pressed={filter === entry.id} onClick={() => setFilter(entry.id)}>
            {entry.label} {remaining.filter(entry.test).length}
          </button>
        ))}
      </div>

      <p className={notice ? styles.notice : ui.visuallyHidden} role="status">{notice}</p>
      {version === 0 && visible.length > 0 && (
        <p id="recipe-delete-notice" className={ui.notice}>
          Deine Einrichtung ist noch nicht gespeichert. Klicke im letzten Schritt auf „Einrichtung abschließen“.
          Danach kannst du Gerichte und Basen löschen.
        </p>
      )}

      {visible.length === 0 ? (
        <p className={styles.none}>Keine Rezepte gefunden.</p>
      ) : (
        <ul className={styles.list}>
          {visible.map(recipe => (
            <li key={recipe.slug} className={styles.item}>
              <span className={styles.badge} aria-hidden="true">{recipe.name.slice(0, 2).toUpperCase()}</span>
              <div className={styles.name}>
                <strong>{recipe.name}</strong>
                <span>{kindLabel(recipe)}</span>
              </div>
              <dl className={styles.meta}>
                <div>
                  <dt>Datenstand</dt>
                  <dd className={recipe.missing ? styles.missing : undefined}>{recipe.missing ?? 'Vollständig'}</dd>
                </div>
                <div>
                  <dt>Quelle</dt>
                  <dd>{recipe.source}</dd>
                </div>
              </dl>
              <div className={styles.actions}>
                <Link className={`${ui.secondaryButton} ${ui.small}`} href={editHref(recipe)} aria-label={`${recipe.name} bearbeiten`}>
                  Bearbeiten
                </Link>
                <button type="button" className={styles.deleteButton} aria-label={`${recipe.name} löschen`}
                  disabled={(recipe.kind === 'dish' && !recipe.dishId) || version === null || version < 1}
                  aria-describedby={version === 0 ? 'recipe-delete-notice' : undefined}
                  title={version === null || (recipe.kind === 'dish' && !recipe.dishId) ? 'Löschen ist erst mit vollständig geladenen Restaurantdaten möglich.' : undefined}
                  onClick={() => { if (version !== null && version > 0) setDeleting({ recipe, version }); }}>
                  <Trash2 aria-hidden="true" size={16} /> Löschen
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {deleting?.recipe.dishId && (
        <DeleteDishDialog dish={{ ...deleting.recipe, dishId: deleting.recipe.dishId }} version={deleting.version}
          onClose={() => setDeleting(null)} onDeleted={onDeleted} />
      )}
      {deleting?.recipe.kind === 'basis' && (
        <DeleteBasisDialog basis={{ id: deleting.recipe.slug.slice('basis-'.length), name: deleting.recipe.name,
          usedInDishes: deleting.recipe.usedInDishes ?? 0 }} version={deleting.version}
          usedBy={remaining.filter(recipe => recipe.kind === 'dish'
            && recipe.bases?.some(basis => `basis-${basis.basisId}` === deleting.recipe.slug)).map(recipe => recipe.name)}
          onClose={() => setDeleting(null)} onDeleted={onDeleted} />
      )}
    </>
  );
}
