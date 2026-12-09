'use client';

import { Trash2 } from 'lucide-react';
import type { BasisUse } from '../../data/dashboardModel';
import type { FoodNutrients } from '../../data/nutritionPreview';
import ui from '../dashboard/Dashboard.module.css';
import styles from './Editor.module.css';

export interface BasisOption {
  id: string;
  name: string;
  unit: 'g' | 'ml';
  /** Nährwerte je g bzw. ml der fertigen Basis (Vorschau); null, wenn unvollständig */
  nutrients?: FoodNutrients | null;
}

interface BasisRowsProps {
  bases: BasisUse[];
  onChange: (bases: BasisUse[]) => void;
  /** Alle Basen des Restaurants, die hinzugefügt werden können */
  options: BasisOption[];
  weighing?: boolean;
}

// Basen eines Gerichts (z. B. Pizzateig, Tomatensauce): Menge pro Portion in der Einheit der Basis.
export function BasisRows({ bases, onChange, options, weighing = false }: BasisRowsProps) {
  const unused = options.filter(option => !bases.some(entry => entry.basisId === option.id));

  function update(id: string, quantity: number | null) {
    onChange(bases.map(entry => entry.basisId === id ? { ...entry, quantity } : entry));
  }

  function add(id: string) {
    const option = options.find(entry => entry.id === id);
    if (option) onChange([...bases, { basisId: option.id, name: option.name, unit: option.unit, quantity: null, ingredients: [] }]);
  }

  if (bases.length === 0 && unused.length === 0) return null;

  return (
    <div className={styles.bases}>
      <h3 className={styles.basesTitle}>Basen</h3>
      {bases.length > 0 && (
        <ul className={ui.list}>
          {bases.map(entry => (
            <li key={entry.basisId} className={`${ui.row} ${styles.ingredient}`}>
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{entry.name}</span>
                <span className={styles.supplier}>
                  {entry.ingredients.length > 0 ? `Basis · ${entry.ingredients.map(item => item.name).join(', ')}` : 'Basis'}
                </span>
              </span>
              <span className={styles.ingredientActions}>
                <label className={`${ui.field} ${styles.quantity} ${weighing ? ui.fieldHighlight : ''}`}>
                  <span className={ui.fieldLabel}>Menge</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={entry.quantity ?? ''}
                    aria-label={`Menge ${entry.name}`}
                    onChange={event => update(entry.basisId, event.target.value === '' ? null : Number(event.target.value))}
                  />
                  {/* Einheit steht durch die Basis fest */}
                  <span className={ui.fieldUnit}>{entry.unit}</span>
                </label>
                <button className={`${ui.iconButton} ${ui.iconButtonSmall}`} type="button" aria-label={`${entry.name} entfernen`}
                  onClick={() => onChange(bases.filter(item => item.basisId !== entry.basisId))}>
                  <Trash2 aria-hidden="true" size={16} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {unused.length > 0 && (
        <label className={`${ui.field} ${styles.basisAdd}`}>
          <select value="" aria-label="Basis hinzufügen" onChange={event => add(event.target.value)}>
            <option value="" disabled>Basis hinzufügen …</option>
            {unused.map(option => <option key={option.id} value={option.id}>{option.name} ({option.unit})</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
