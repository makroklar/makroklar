import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PageHeader } from './components/dashboard/PageHeader';
import { RecipeLibrary } from './components/menu/RecipeLibrary';
import { getRestaurantData } from './data/restaurantData';
import { readOnboarding } from './data/readOnboarding';
import { RetryNotice } from './components/dashboard/RetryNotice';
import ui from './components/dashboard/Dashboard.module.css';

export async function RecipeLibraryPage() {
  const [{ dishes, bases, error, statusError }, onboarding] = await Promise.all([getRestaurantData(), readOnboarding()]);
  const version = !error && !statusError && onboarding.snapshot && onboarding.snapshot.version > 0
    ? onboarding.snapshot.version : null;

  return (
    <div className={ui.page}>
      <PageHeader
        title="Rezeptbibliothek"
        subtitle="Alle Gerichte und Basen, mit ihrem aktuellen Datenstand."
        actions={(
          <Link className={ui.primaryButton} href="/business/hinzufuegen">
            Neues Rezept <Plus aria-hidden="true" size={20} />
          </Link>
        )}
      />
      {(error || statusError) && <RetryNotice message={error ?? statusError!} />}
      <RecipeLibrary recipes={[...dishes, ...bases]} version={version} />
    </div>
  );
}
