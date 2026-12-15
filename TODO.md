# To-dos

Offene Punkte, die noch nicht erledigt sind. Erledigtes einfach löschen.

## Fotos von Gerichten

Stand: Die Datenbank ist vorbereitet (Migration `20261209000100_add_guest_content`): Spalte `dishes.photo_path`, `set_dish_photo` und Storage-Policies für `dish-photos` (Pfad `<restaurant_id>/<dish_id>/<datei>.webp`). Bucket begrenzt Größe (5 MB) und Format (JPEG, WebP, PNG) seit `20261124000100`. Für gespeicherte Gerichte lädt der Foto-Editor (`PhotoField.tsx`) das Foto hoch (Ersetzen und Löschen im Editor und in der LMIV-Freigabe), Gäste sehen es über `/restaurant/<id>/<dish-id>/foto/<datei>`; bei neuen Gerichten lädt der Editor es direkt nach dem ersten Speichern hoch. Bei Basen bleibt es nur im Browser (es gibt keine Spalte dafür).

- [ ] **Fotos beim Löschen eines Gerichts mitlöschen (erst nach dem Merge von PR #20):** Gerichte löschen gibt es nur in PR #20 (`unternehmenansicht`, `data/deleteDishAction.ts` → `delete_restaurant_dish`). Sobald #20 in `main` ist: `main` in diesen Branch holen und in `deleteDish` **vor** dem RPC `removeDishPhotos(session.supabase, session.restaurantId, dishId)` aus `data/dishPhoto.ts` aufrufen. Danach geht es nicht mehr, weil die Storage-Policies über `dishes` prüfen und die Zeile dann fehlt. Ohne den Aufruf bleiben die Fotos als verwaiste Dateien im Bucket (für Gäste nicht mehr sichtbar).
- [ ] **Kategorie und Zubereitungszeit speichern:** werden im Gericht-Editor angezeigt, aber noch nicht gesichert.
- [ ] **Datenschutzerklärung:** solange Modell und Laufzeit von Hugging Face und jsDelivr kommen, dort erwähnen.

## Gastansicht

Stand: Die Datenbank liefert alles über `get_guest_menu` und `get_guest_dish` (Migration `20261209000200_create_guest_menu`, PR #35). Die Beispielseiten unter `/guest` bleiben mit Beispieldaten.

- [ ] **FPE-Hinweis fachlich und rechtlich prüfen:** Die Detailansicht zeigt nur die FPE-Zahl und einen neutralen Hinweis (kein Zeitraum, keine Dosierungsempfehlung). Ob und wie mehr gesagt werden darf, vorher klären.
- [ ] **Beschreibung:** Feld im Gericht-Editor (`save_dish_description`), Anzeige auf der Speisekarte (`description` kommt schon mit).
- [ ] **Beschreibung mit den übrigen Details speichern:** sobald `unternehmenansicht` in `main` ist, `description` in `dish_details` von `save_dashboard_dish` aufnehmen (neue Migration) und `save_dish_description` dann nicht mehr vom Editor aufrufen. Grund: `save_dish_details` blieb in PR #35 unverändert, weil `save_dashboard_dish` es mit fester Signatur aufruft. Bis dahin speichert der Editor Rezept und Beschreibung in zwei Aufrufen, also nicht in einer Transaktion. Die Änderung an `save_dashboard_dish` vorher im Team abstimmen, weil die Funktion zu `unternehmenansicht` gehört.
- [ ] **Auslastung:** `OccupancyCard.tsx` speichert über `set_restaurant_occupancy` und liest den Stand beim Laden. Die Speisekarte zeigt `occupancy` aus `get_guest_menu`.
- [ ] **„beliebt.“:** woran ein Gericht beliebt ist, festlegen (von Hand markieren oder aus Kassendaten), dann die Kategorie wieder einblenden.
- [ ] **Restaurant-Logo:** in der Kopfzeile steht noch das makroklar-Logo.
