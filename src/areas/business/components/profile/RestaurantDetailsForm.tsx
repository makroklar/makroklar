'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { RestaurantProfile } from '../../data/restaurantProfile';
import { saveRestaurantProfile } from '../../data/restaurantProfileAction';
import ui from '../dashboard/Dashboard.module.css';
import styles from './RestaurantDetailsForm.module.css';

// „Restaurantdaten bearbeiten“: Anschrift und Website. Leere Felder = nicht hinterlegt.
export function RestaurantDetailsForm({ profile }: { profile: RestaurantProfile }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({
    street: profile.street ?? '',
    postalCode: profile.postalCode ?? '',
    city: profile.city ?? '',
    website: profile.website ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const field = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setValues(current => ({ ...current, [key]: event.target.value })),
  });

  function cancel() {
    setValues({ street: profile.street ?? '', postalCode: profile.postalCode ?? '', city: profile.city ?? '', website: profile.website ?? '' });
    setError(null);
    setOpen(false);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const result = await saveRestaurantProfile(values);
      if (result.status === 'error') { setError(result.message); return; }
      setOpen(false);
      router.refresh();
    } catch {
      setError('Das Speichern konnte nicht bestätigt werden. Bitte versuche es erneut.');
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button className={`${ui.secondaryButton} ${ui.small} ${styles.action}`} type="button" onClick={() => setOpen(true)}>
        Restaurantdaten bearbeiten
      </button>
    );
  }

  return (
    <form className={styles.form} onSubmit={event => void submit(event)} noValidate>
      <label className={styles.labeled}>
        <span>Straße und Hausnummer</span>
        <span className={ui.field}>
          <input autoComplete="street-address" maxLength={200} placeholder="z. B. Musterstraße 1" {...field('street')} />
        </span>
      </label>
      <div className={styles.place}>
        <label className={styles.labeled}>
          <span>PLZ</span>
          <span className={ui.field}>
            <input autoComplete="postal-code" inputMode="numeric" maxLength={10} {...field('postalCode')} />
          </span>
        </label>
        <label className={styles.labeled}>
          <span>Ort</span>
          <span className={ui.field}>
            <input autoComplete="address-level2" maxLength={100} {...field('city')} />
          </span>
        </label>
      </div>
      <label className={styles.labeled}>
        <span>Website</span>
        <span className={ui.field}>
          <input type="url" inputMode="url" autoComplete="url" maxLength={300} placeholder="z. B. www.mein-restaurant.de" {...field('website')} />
        </span>
      </label>

      {error && <p className={ui.errorNotice} role="alert">{error}</p>}

      <div className={styles.buttons}>
        <button className={`${ui.secondaryButton} ${ui.small}`} type="button" disabled={saving} onClick={cancel}>Abbrechen</button>
        <button className={`${ui.primaryButton} ${ui.small}`} type="submit" disabled={saving}>
          {saving ? 'Wird gespeichert…' : 'Speichern'}
        </button>
      </div>
    </form>
  );
}
