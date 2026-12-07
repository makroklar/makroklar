import type { Database as GeneratedDatabase } from './database.generated';

export type { Json } from './database.generated';

type GeneratedNutrition = GeneratedDatabase['public']['Functions']['get_dish_nutrition'];
type NutritionFields = Omit<
  GeneratedNutrition['Returns'][number],
  'recipe_total' | 'per_serving' | 'status'
>;

// Function introspection cannot infer NULLs returned by SQL CASE expressions.
export type DishNutritionRow = NutritionFields & (
  | { status: 'complete'; recipe_total: number; per_serving: number }
  | { status: 'incomplete' | 'empty_recipe'; recipe_total: null; per_serving: null }
);

// Preserve generated tables/metadata; correct nutrition nullability.
export type Database = Omit<GeneratedDatabase, 'public'> & {
  public: Omit<GeneratedDatabase['public'], 'Functions'> & {
    Functions: Omit<GeneratedDatabase['public']['Functions'], 'get_dish_nutrition'> & {
      // Prepared RPC; regenerate database.generated.ts after the migration is applied.
      delete_restaurant_dish: {
        Args: { target_restaurant_id: string; target_dish_id: string; base_version: number };
        Returns: number;
      };
      get_dish_nutrition: Omit<GeneratedNutrition, 'Returns'> & {
        Returns: DishNutritionRow[];
      };
    };
  };
};
