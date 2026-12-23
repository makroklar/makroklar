import { z } from 'zod';
import { DISH_CATEGORIES } from './dashboardModel';

export const dishDetailsSchema = z.strictObject({
  category: z.enum(DISH_CATEGORIES).nullable(),
  prepMinutes: z.number().int().min(1).max(1440).nullable(),
  cookedWeightG: z.number().positive().max(1_000_000).nullable(),
});
export type DishDetails = z.infer<typeof dishDetailsSchema>;
export const dishDetailsSaveSchema = dishDetailsSchema.extend({ key: z.string().min(1).max(500) });

/** Empty fields clear stored values. Invalid input must never silently become null. */
export function parseDishDetailsFields(category: string, prep: string, cooked: string) {
  const optionalNumber = (value: string) => value.trim() === '' ? null : Number(value.trim().replace(',', '.'));
  return dishDetailsSchema.safeParse({
    category: category === '' ? null : category,
    prepMinutes: optionalNumber(prep),
    cookedWeightG: optionalNumber(cooked),
  });
}
