import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PageHeader } from './components/dashboard/PageHeader';
import { RetryNotice } from './components/dashboard/RetryNotice';
import { FoodLibrary } from './components/menu/FoodLibrary';
import { readOnboarding } from './data/readOnboarding';
import { readSavedMenu } from './data/savedMenu';
import { buildFoodUsageIndex } from './state/foodUsage';
import ui from './components/dashboard/Dashboard.module.css';

export async function FoodsPage() {
  const [{ snapshot, error }, menu] = await Promise.all([readOnboarding(), readSavedMenu()]);
  const usages = buildFoodUsageIndex({ recipes: snapshot?.recipes ?? {}, customDishes: snapshot?.customDishes ?? [],
    basisRecipes: snapshot && 'schemaVersion' in snapshot ? snapshot.basisRecipes : [], importedItems: menu.items });
  const foods = [...(snapshot?.catalogFoods ?? []), ...(snapshot?.manualFoods ?? [])]
    .map(food => ({ id: food.id, name: food.name, basis: food.basis,
      usages: (usages.get(food.id) ?? []).map(use => `${use.kind === 'basis' ? 'Basis' : 'Gericht'}: ${use.name}`),
      source: 'sourceKind' in food ? 'Manuell' : food.source.kind === 'bls' ? 'BLS' : 'Open Food Facts',
      energyKcal: food.energyKcal, proteinG: food.proteinG, fatG: food.fatG, carbohydrateG: food.carbohydrateG,
    })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return (
    <div className={ui.page}>
      <PageHeader title="Lebensmittel" subtitle="Alle gespeicherten Lebensmittel deines Restaurants."
        actions={<Link className={ui.primaryButton} href="/business/neu/produkt">Lebensmittel hinzufügen <Plus aria-hidden="true" size={20} /></Link>} />
      {error || menu.error ? <RetryNotice message={error ?? menu.error!} /> : <FoodLibrary foods={foods} version={snapshot?.version ?? 0} />}
    </div>
  );
}
