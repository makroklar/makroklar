# Gastansicht mit echten Daten – Stand und Übergabe

Stand: 09.12.2026. Aufgabe aus Issue #18, Abschnitt „Gastansicht“: Speisekarte und Detailansicht mit echten Daten statt `demoMenu` / `demoDishDetail`.

## Entscheidungen

- **Links:** `/restaurant/<restaurant-id>` und `/restaurant/<restaurant-id>/<dish-id>` mit UUIDs. Keine Slugs: UUIDs vermeiden Probleme mit doppelten Namen und bleiben beim Umbenennen gleich (wichtig für gedruckte QR-Codes).
- **`/guest` bleibt** mit Beispieldaten aus Figma (`/guest`, `/guest/dish`, `/guest/components`).
- **Gäste lesen nur über zwei Funktionen** (`get_guest_menu`, `get_guest_dish`), nie direkt aus Tabellen. Nur veröffentlichte Gerichte mit vollständigen Nährwerten.
- **Beschreibung hat eine eigene Funktion** (`save_dish_description`), weil `save_dashboard_dish` aus PR #20 `save_dish_details` mit fester Signatur aufruft. Später zusammenführen, siehe `TODO.md`.
- **Fotos:** Bucket `dish-photos` bleibt privat. Jeder Upload bekommt einen neuen Dateinamen (`<restaurant-id>/<dish-id>/<neu>.webp`), damit kein altes Bild aus dem Cache kommt. `set_dish_photo` gibt den bisherigen Pfad zurück, das Dashboard löscht dann die alte Datei.

## Was wo liegt

| Teil | Wo | Stand |
|---|---|---|
| Migration `20261209000100_add_guest_content.sql` | PR #35, Branch `gastansicht-daten` | Beschreibung, Foto-Pfad, Storage-Regeln, Auslastung |
| Migration `20261209000200_create_guest_menu.sql` | PR #35 | `get_guest_menu`, `get_guest_dish` für `anon` |
| Prüfskripte `checks/guest_content.sql`, `checks/guest_menu.sql` | PR #35 | laufen mit allen anderen in Postgres 17 durch |
| Typen in `database.generated.ts`, Supabase-README, `TODO.md` | PR #35 | von Hand ergänzt |
| Seite `/restaurant/<id>/<dish-id>` (Detailansicht) | PR #36, Branch `gastansicht-seite` | liest `get_guest_dish`, Foto (sonst weißer Kreis), neutraler FPE-Hinweis |
| Seite `/restaurant/<id>` (Speisekarte) | PR #36, Branch `gastansicht-seite` | liest echte Daten, Foto (sonst weißer Kreis „Kein Bild“), ohne Beschreibung und Auslastung |
| Foto-Upload im Editor (`PhotoField.tsx`, `data/saveDishPhotoAction.ts`, `data/dishPhoto.ts`) | PR #36, Branch `gastansicht-seite` | lädt aus dem Browser direkt nach `dish-photos`, speichert über `set_dish_photo`, löscht das alte Foto; Ersetzen und Löschen im Editor und in der LMIV-Freigabe; bei neuen Gerichten direkt nach dem ersten Speichern |
| Bild-Route `/restaurant/<id>/<dish-id>/foto/<datei>` | PR #36, Branch `gastansicht-seite` | liest ohne Anmeldung aus `dish-photos`; nur das aktuelle Foto veröffentlichter Gerichte, sonst 404. Feste Adresse statt signierter URL, damit `next/image` zwischenspeichert; `Cache-Control` 1 Stunde |

Frontend-Dateien: `src/app/restaurant/`, `RestaurantMenuPage.tsx`, `RestaurantDishPage.tsx`, `data/readGuestMenu.ts`, `data/readGuestDish.ts`, `data/guestMenuModel.ts` (+ Test). Angepasst für echte Daten: `MenuView.tsx` (bekommt Gerichte als Props), `DishCard.tsx` (Bild, Preis, Beschreibung optional), `MenuHeader.tsx` (Auslastung optional), `GuestLayout.tsx` (`lastUpdated`), `MenuPage.tsx` (Beispieldaten jetzt hier). Für die Detailansicht optional gemacht, `/guest/dish` sieht unverändert aus: `DishHero` (Bild), `DishInfo` (Preis, Dauer, FPE-Zeitraum, „abgebildete“ Portion), `InjectionHintDialog` (Figma-Text nur mit Zeitraum), `CarbsBreakdown` (Einheit ml, fehlende Werte), `DishAllergens` (Zusatzstoffe, „keine Allergene angegeben“).

**FPE-Hinweis bei echten Gerichten:** nur die FPE-Zahl (Formel wie im Dashboard: (Fett × 9 + Protein × 4) / 100) und ein neutraler Text: Fett und Protein können den BZ später noch ansteigen lassen, die Werte sind Richtwerte des Restaurants und ersetzen keine Beratung durch das Diabetes-Team. Überschrift „Fett-Protein-Einheiten (FPE)“. Bewusst weggelassen (bleibt nur im Figma-Beispiel unter `/guest/dish`): Überschrift „Hinweis fürs Insulinspritzen“, „Achtung, Fett & Protein!“, der Zeitraum in Stunden, „Überlege, deine Insulindosis aufzuteilen“ und „Bitte gleiche die Portion visuell mit dem Referenzfoto ab, bevor du spritzt“ – letzteres auch dann nicht, wenn es Fotos gibt.

## Datenbank in Kürze

| Funktion | Wer | Zweck |
|---|---|---|
| `get_guest_menu(restaurant_id)` | alle | Name, Auslastung, letzter Veröffentlichungszeitpunkt, Gerichte (Name, Beschreibung, Foto-Pfad, Kategorie, Preis, kcal/Fett/Protein/KH pro Portion). `null` bei unbekanntem Restaurant |
| `get_guest_dish(restaurant_id, dish_id)` | alle | wie oben plus Zubereitungszeit, Allergene, Zusatzstoffe, Zutaten mit KH pro Portion und pro 100 g (Basen als eine Zeile). `null`, wenn nicht veröffentlicht |
| `save_dish_description(dish_id, text)` | Owner | leerer Text löscht, max. 300 Zeichen |
| `set_dish_photo(dish_id, pfad)` | Owner | Datei muss hochgeladen sein und unter dem eigenen Gericht liegen; gibt alten Pfad zurück |
| `set_restaurant_occupancy(restaurant_id, stufe, minuten)` | Owner | `normal` / `hoch` / `voll`, eigene Wartezeit 0–240 Min. ersetzt die Stufe |

Preis: `manual_price` (von Hand / CSV) oder der gewählte Kassenpreis aus `dish_import_details`.

## Offene PRs und Merge-Reihenfolge

PR #35 hängt fachlich von keinem anderen PR ab, hat aber Textkonflikte mit
- **#20 `unternehmenansicht`:** `local-postgres.mjs`, `database.generated.ts`
- **#21 `restaurant-settings`:** `database.generated.ts`

Vorschlag: #20 und #21 zuerst, dann `main` in `gastansicht-daten` holen und auflösen. Achtung bei `local-postgres.mjs`: Beide legen `create schema storage` an. Nur einmal anlegen, mit `storage.buckets` **und** `storage.objects` (RLS an, Rechte für anon/authenticated/service_role), sonst bricht der Testlauf ab. Danach alle Prüfskripte erneut laufen lassen.

## Testen ohne Merge

- **Nur Datenbank:** `node src/shared/supabase/checks/local-postgres.mjs` (braucht die portable Postgres-Instanz unter `src/shared/supabase/.temp/basis-pg-test`). Alternative: Docker-Container `postgres:17`, Rollen und `auth`/`storage`-Ersatz wie im Bootstrap von `local-postgres.mjs` anlegen, dann alle `migrations/*.sql` und `checks/*.sql` der Reihe nach mit `psql -v ON_ERROR_STOP=1` einspielen.
- **Mit Seite und echtem Storage:** lokales Supabase per Docker (`npm run supabase -- start`, Konfiguration in `src/shared/supabase/config.toml`). Spielt alle Migrationen ein. `.env.local` auf die lokale URL und den lokalen Publishable Key umstellen (alte Werte sichern), Restaurant registrieren (Mail im lokalen Postfach-Viewer), Gericht mit Zutaten anlegen, über die LMIV-Seite veröffentlichen, dann `/restaurant/<restaurant-id>` öffnen.
- **Beschreibung, Foto, Auslastung ohne Dashboard-Felder:** im SQL-Editor setzen, z. B. `update dishes set description = '…'`, `update restaurants set occupancy = 'hoch'`; Foto im Storage unter `<restaurant-id>/<dish-id>/test.webp` hochladen und `photo_path` setzen.
- **Nicht** einfach auf `makroklar-dev` einspielen, ohne dem Team Bescheid zu geben (gemeinsame Datenbank).

## Nächste Schritte

1. FPE-Hinweis fachlich und rechtlich prüfen lassen.
2. Beschreibung und Auslastung auf der Speisekarte anzeigen.
3. Dashboard (eigener PR, mit Team abstimmen): Beschreibungsfeld, Auslastungskarte speichern.
4. Beim Löschen eines Gerichts (kommt mit PR #20) vorher `removeDishPhotos` aufrufen, siehe `TODO.md`.

Alle offenen Punkte stehen auch in `TODO.md`.
