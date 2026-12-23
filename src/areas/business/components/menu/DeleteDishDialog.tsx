'use client';

import { useEffect, useRef, useState } from 'react';
import { deleteDish, type DeleteDishResult } from '../../data/deleteDishAction';
import ui from '../dashboard/Dashboard.module.css';
import styles from './DeleteDishDialog.module.css';

interface Props {
  dish: { dishId: string; name: string; published?: boolean };
  version: number;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteDishDialog({ dish, version, onClose, onDeleted }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Extract<DeleteDishResult, { status: 'error' }> | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
    cancel.current?.focus();
  }, []);

  function close() {
    if (!pending.current) dialog.current?.close();
  }

  async function confirm() {
    if (pending.current || error?.reload) return;
    pending.current = true;
    setSaving(true);
    setError(null);
    try {
      const result = await deleteDish({ dishId: dish.dishId, version });
      if (result.status === 'error') { setError(result); return; }
      dialog.current?.close();
      onDeleted();
    } catch {
      setError({ status: 'error', reload: true,
        message: 'Das Löschen konnte nicht bestätigt werden. Bitte lade die Seite neu.' });
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="delete-dish-title"
      aria-describedby="delete-dish-description" onClose={onClose}
      onCancel={event => { if (pending.current) event.preventDefault(); }}>
      <div className={styles.content} aria-busy={saving}>
        <h2 id="delete-dish-title">Gericht löschen?</h2>
        <p className={styles.name}>{dish.name}</p>
        <p id="delete-dish-description">
          Das Gericht und seine Zutaten-Verknüpfungen werden endgültig gelöscht.
          Deine Lebensmittel und Basisrezepte bleiben erhalten.
        </p>
        {dish.published && <p>Dieses Gericht ist veröffentlicht und wird auch von der Speisekarte entfernt.</p>}
        {error && <p className={ui.errorNotice} role="alert">{error.message}</p>}
        <div className={styles.actions}>
          <button ref={cancel} type="button" className={ui.secondaryButton} disabled={saving} onClick={close}>Abbrechen</button>
          {error?.reload ? (
            <button type="button" className={ui.primaryButton} onClick={() => window.location.reload()}>Seite neu laden</button>
          ) : (
            <button type="button" className={styles.confirm} disabled={saving} onClick={() => void confirm()}>
              {saving ? 'Wird gelöscht…' : 'Endgültig löschen'}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
