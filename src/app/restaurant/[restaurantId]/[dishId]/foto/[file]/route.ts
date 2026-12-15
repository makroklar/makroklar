import { createClient } from '@supabase/supabase-js';
import { isUuid, PHOTO_FILE } from '@/areas/guest/data/guestMenuModel';
import { getSupabasePublicConfig } from '@/shared/supabase/config';

type Context = { params: Promise<{ restaurantId: string; dishId: string; file: string }> };

// Foto eines veröffentlichten Gerichts für Gäste: /restaurant/<id>/<dish-id>/foto/<datei>.
// Liest bewusst ohne Anmeldung (nur Publishable Key, keine Cookies): So liefert die Route nur, was
// die Storage-Regel jedem erlaubt (aktuelles Foto eines veröffentlichten Gerichts), auch wenn gerade
// ein Owner angemeldet ist – und nichts davon landet unter einer öffentlichen Adresse im Cache.
export async function GET(_request: Request, { params }: Context) {
  const { restaurantId, dishId, file } = await params;
  if (!isUuid(restaurantId) || !isUuid(dishId) || !PHOTO_FILE.test(file)) return notFound();

  const { url, publishableKey } = getSupabasePublicConfig();
  const supabase = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.storage.from('dish-photos').download(`${restaurantId}/${dishId}/${file}`);
  if (error || !data) return notFound();

  return new Response(data, {
    headers: {
      'Content-Type': data.type || 'application/octet-stream',
      // Dateinamen ändern sich bei jedem Upload. Kurz halten, damit ein Foto nach dem
      // Zurückziehen des Gerichts nicht lange weiter ausgeliefert wird.
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function notFound() {
  return new Response('Nicht gefunden', { status: 404, headers: { 'Cache-Control': 'no-store' } });
}
