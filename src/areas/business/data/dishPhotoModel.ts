// Gemeinsam für Server und Browser: keine Supabase-Abhängigkeit, damit es sich ohne Datenbank testen lässt.

/** Was der Foto-Editor über ein gespeichertes Gericht wissen muss */
export interface DishPhoto {
  dishId: string;
  restaurantId: string;
  /** Signierte Adresse des aktuellen Fotos (1 Stunde gültig); null ohne Foto */
  url: string | null;
}

/** Dateiendung zum Format; nur diese drei erlauben Bucket und dishes_photo_path_valid */
const EXTENSIONS: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

/** Neuer Pfad pro Upload, damit Browser und Bildoptimierung kein altes Bild zeigen. null bei anderem Format. */
export function newDishPhotoPath(restaurantId: string, dishId: string, type: string, id: string): string | null {
  const extension = EXTENSIONS[type];
  return extension ? `${restaurantId}/${dishId}/${id}.${extension}` : null;
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const PATH = new RegExp(`^(${UUID})/(${UUID})/[a-z0-9-]{1,64}\\.(webp|jpg|png)$`);

/** Liegt der Pfad unter genau diesem Gericht? (Die Datenbank prüft das ebenfalls.) */
export function isDishPhotoPath(path: string, restaurantId: string, dishId: string): boolean {
  const match = PATH.exec(path);
  return match !== null && match[1] === restaurantId && match[2] === dishId;
}
