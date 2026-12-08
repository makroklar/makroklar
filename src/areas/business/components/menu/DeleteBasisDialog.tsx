'use client';

import { useEffect, useRef, useState } from 'react';
import { deleteBasis, type DeleteBasisResult } from '../../data/saveDashboardAction';
import ui from '../dashboard/Dashboard.module.css';
import styles from './DeleteDishDialog.module.css';

interface Props {
  basis: { id: string; name: string; usedInDishes: number };
  usedBy: string[];
  version: number;
  onClose: () => void;
  onDeleted: () => void;
  foodMode?: boolean;
  onDelete?: () => Promise<DeleteBasisResult>;
}

export function DeleteBasisDialog({ basis, usedBy, version, onClose, onDeleted, foodMode = false, onDelete }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Exclude<DeleteBasisResult, { status: 'deleted' }> | null>(null);
  const dishes = result?.status === 'in-use' ? result.dishes : usedBy;
  const blocked = dishes.length > 0 || basis.usedInDishes > 0;

  useEffect(() => {
    dialog.current?.showModal();
    cancel.current?.focus();
  }, []);

  async function confirm() {
    if (pending.current || blocked || result?.status === 'error') return;
    pending.current = true;
    setSaving(true);
    try {
      const response = onDelete ? await onDelete() : await deleteBasis({ id: basis.id, version });
      if (response.status !== 'deleted') { setResult(response); return; }
      dialog.current?.close();
      onDeleted();
    } catch {
      setResult({ status: 'error', reload: true,
        message: 'Das Löschen konnte nicht bestätigt werden. Bitte lade die Seite neu.' });
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="delete-basis-title"
      aria-describedby="delete-basis-description" onClose={onClose}
      onCancel={event => { if (pending.current) event.preventDefault(); }}>
      <div className={styles.content} aria-busy={saving}>
        <h2 id="delete-basis-title">{foodMode ? blocked ? 'Lebensmittel wird noch verwendet' : 'Lebensmittel löschen?'
          : blocked ? 'Basis wird noch verwendet' : 'Basis löschen?'}</h2>
        <p className={styles.name}>{basis.name}</p>
        <p id="delete-basis-description">
          {foodMode ? blocked ? 'Entferne das Lebensmittel zuerst aus den folgenden Rezepten und speichere die Änderungen.'
            : 'Das Lebensmittel wird aus der Liste deines Restaurants gelöscht. Der BLS-Katalog und gemeinsame Produktdaten bleiben erhalten.'
            : blocked ? 'Entferne die Basis zuerst aus den folgenden Gerichten und speichere die Änderungen. Danach kannst du sie löschen.'
            : 'Das Basisrezept wird endgültig gelöscht. Deine Lebensmittel, Gerichte und anderen Basisrezepte bleiben erhalten.'}
        </p>
        {dishes.length > 0 && <ul aria-label="Verwendung in Rezepten">{dishes.map((name, index) => <li key={index}>{name}</li>)}</ul>}
        {blocked && dishes.length === 0 && <p>Die Namen konnten nicht vollständig geladen werden. Bitte lade die Seite neu.</p>}
        {result?.status === 'in-use' && <p role="alert">Noch in Verwendung. Es wurde nichts gelöscht.</p>}
        {result?.status === 'error' && <p className={ui.errorNotice} role="alert">{result.message}</p>}
        <div className={styles.actions}>
          <button ref={cancel} type="button" className={ui.secondaryButton} disabled={saving}
            onClick={() => { if (!pending.current) dialog.current?.close(); }}>{blocked ? 'Schließen' : 'Abbrechen'}</button>
          {result?.status === 'error' || (blocked && dishes.length === 0) ? (
            <button type="button" className={ui.primaryButton} onClick={() => window.location.reload()}>Seite neu laden</button>
          ) : !blocked && (
            <button type="button" className={styles.confirm} disabled={saving} onClick={() => void confirm()}>
              {saving ? 'Wird gelöscht…' : 'Endgültig löschen'}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
