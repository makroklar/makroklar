'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { ManualFoodForm } from './components/onboarding/ManualFoodEntry';
import { FoodSearch } from './components/onboarding/FoodSearch';
import { saveCatalogFood, saveManualFood } from './data/saveDashboardAction';
import ui from './components/dashboard/Dashboard.module.css';

// „Neues Produkt“: Ware oder rohe Zutat mit Nährwerten vom Etikett anlegen (gleiche Eingabe wie im Onboarding)
export function NewProductPage() {
  const router = useRouter();
  const [addedIds, setAddedIds] = useState<string[]>([]);

  return (
    <div className={ui.page}>
      <Link className={ui.backLink} href="/business/lebensmittel">
        <ArrowLeft aria-hidden="true" size={16} /> Zurück
      </Link>
      <h1>Lebensmittel hinzufügen</h1>
      <p>Suche nach einem Namen oder Barcode. Mit „Hinzufügen“ speicherst du das Lebensmittel für dein Restaurant.</p>
      <div className={`${ui.card} ${ui.cardBordered}`}>
        <FoodSearch addedIds={addedIds} onAdd={async food => {
          const result = await saveCatalogFood(food);
          if (result.status === 'error') return result.message;
          setAddedIds(current => [...current, food.id]);
          router.push('/business/lebensmittel');
          router.refresh();
          return null;
        }} />
      </div>
      <details className={`${ui.card} ${ui.cardBordered}`}>
        <summary>Regional / Manuell hinzufügen</summary>
        <ManualFoodForm
          cancelHref="/business/lebensmittel"
          onSave={async food => {
            const result = await saveManualFood(food);
            if (result.status === 'error') return result.message;
            router.push('/business/lebensmittel');
            router.refresh();
            return null;
          }}
        />
      </details>
    </div>
  );
}
