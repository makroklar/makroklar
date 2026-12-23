# Dashboard (Inhaber-Ansicht)

Alles unter `/business` nach dem Onboarding. Umgesetzt nach dem Figma-Prototyp
(Seite „high fidelity neues onboarding“). Animationen sind bewusst weggelassen.

## Seiten

| Route | Datei | Inhalt |
|---|---|---|
| `/business` | `DashboardPage.tsx` | Begrüßung, Fortschritt, QR-Scans, Auslastung, To-do-Liste |
| `/business/aufgaben/[task]` | `TaskOverviewPage.tsx` | Offene Einträge einer Aufgabe, Fortschritt, nächster Schritt |
| `/business/aufgaben/[task]/[item]` | `TaskItemPage.tsx` | Bearbeiten eines Eintrags (Editor je nach Aufgabe) |
| `/business/menu` | `MenuPage.tsx` | Speisekarte: Gerichte mit vollständigen Nährwerten |
| `/business/rezepte` | `RecipeLibraryPage.tsx` | Rezeptbibliothek mit Suche und Filtern |
| `/business/lebensmittel` | `FoodsPage.tsx` | Gespeicherte Lebensmittel, lokale Namenssuche, Quelle und Nährwerte je 100 g/ml |
| `/business/hinzufuegen` | `AddItemPage.tsx` | Auswahl: Gericht, Basis, Produkt |
| `/business/neu/gericht` | `NewRecipePage.tsx` | Neues eigenes Gericht |
| `/business/neu/basis` | `NewRecipePage.tsx` | Neue Basis (Zutaten und gekochtes Endgewicht) |
| `/business/neu/produkt` | `NewProductPage.tsx` | BLS-/OFF-Suche und aufklappbare manuelle Eingabe |
| `/business/profil` | `ProfilePage.tsx` | Profil, Schnittstellen, Abmelden |

Die Routen liegen in `src/app/business/(dashboard)/`. Das Layout dort prüft die Anmeldung
und legt die seitliche Tab-Bar (`components/navigation/NavRail.tsx`, mobil unten) um alle Seiten.

## Daten: eine Quelle, ein Speicherweg

Der Rezept-Editor behält die beim Laden gelesene Onboarding-Version zusammen mit
seinen lokalen Eingaben. Ein Router-Refresh aktualisiert diesen Bearbeitungsstand
nicht stillschweigend. `saveDish` und `saveBasis` vergleichen die gesendete Version
vor jeder Änderung mit dem aktuellen Stand. Bei Abweichung bleiben die Eingaben
sichtbar, der Save wird abgelehnt; nach Sichern der Eingaben ist ein Neuladen nötig.
Die SQL-Versionsprüfung schützt zusätzlich die Zeit zwischen Lesen und Schreiben.
Dies gilt auch für neue Gerichte/Basen und konservativ für Änderungen irgendwo im
Restaurant. Freigabe-/Veröffentlichungsaktionen sind davon noch nicht abgedeckt.

Die Lebensmittelübersicht liest den authentifizierten `readOnboarding`-Snapshot,
einschliesslich Katalog- und manueller Lebensmittel. Die Namenssuche filtert nur
diese gespeicherte Liste im Browser und ruft keine externe API auf. Unbekannte
Nährwerte bleiben „–“. Nach erfolgreicher Produktergänzung führt die Navigation
zur Übersicht zurück. „Löschen“ prüft direkte Verwendungen in Gerichten und Basen
über denselben `buildFoodUsageIndex` wie das Onboarding und zeigt deren Namen.
`deleteFood` prüft die geladene Version erneut, entfernt nur die unbenutzte Auswahl
aus dem v2-Payload und bestätigt den Erfolg erst nach einer frischen Datenbankabfrage.
BLS-Katalog und gemeinsamer OFF-Cache werden nicht gelöscht. Keine neue Migration.
Bearbeiten ist noch offen; der Browser-Test der Lebensmittel-Löschung steht noch aus.

„Neues Produkt“ nutzt dieselbe `FoodSearch` wie das Onboarding. Im Dashboard speichert
„Hinzufügen“ über `saveCatalogFood` und den geprüften `finishOnboarding`-Pfad direkt
im Restaurant. Die Suche allein speichert nichts; OFF-Verifikation und Cache-Publikation
bleiben im bestehenden Speicherweg. Bereits gespeicherte IDs werden nicht dupliziert
oder mit Suchwerten überschrieben. Ohne `onAdd` arbeitet `FoodSearch` weiterhin nur
mit dem Onboarding-Draft. Fehlende Nährwerte bleiben unbekannt. Die Browser-Prüfung
der neuen Dashboard-Suche steht noch aus.

```
Supabase ──► data/restaurantData.ts ──► Seiten (nur lesen)
             (getRestaurantData, getTasks, getTask, getRecipe)

Editor ──► data/saveDashboardAction.ts ──► finishOnboarding ──► save_restaurant_onboarding_v2
```

- **Lesen:** Seiten holen Daten ausschließlich über `data/restaurantData.ts`. Die Datei liest die
  importierten Kassenartikel (`readSavedMenu`) und den Onboarding-Stand (`readOnboarding`) und
  bildet daraus `Recipe`-Objekte (Typen in `data/dashboardModel.ts`). Basisrezepte kommen aus dem
  Onboarding-Stand v2 (`basisRecipes`) und werden zu `Recipe` mit `kind: 'basis'`; das gekochte
  Gewicht ist ihre gemessene Nettomenge (`outputQuantity`).
- **Schreiben:** `data/saveDashboardAction.ts` lädt den aktuellen Onboarding-Stand, ändert eine
  Stelle (ein Rezept, ein neues Gericht, eine Basis, ein neues Lebensmittel) und speichert alles über
  dieselbe geprüfte Funktion wie „Einrichtung abschließen“ (v2). Basen und ihre Verknüpfungen zu
  Gerichten werden dabei unverändert mitgeschickt. Die Datenbank berechnet danach die Nährwerte.
- **Rezept-Schlüssel (`slug`):** `lightspeed-k-series-<sourceId>` für Kassenartikel,
  `manual-<uuid>` für eigene Gerichte, `basis-<uuid>` für Basisrezepte. Das sind dieselben Schlüssel wie in `recipes` des Onboardings.
- **Aufgaben** sind Filterregeln über die Rezepte (`getTasks` in `restaurantData.ts`). Texte stehen
  in `TASK_TEMPLATES` (`dashboardModel.ts`). Es gibt keine Beispieldaten. Aufgaben ohne Datenquelle
  haben `available: false`.
- **Fortschritt** (`getProgress`): Speisekarte importieren plus die vier Aufgaben, jeder Schritt zählt
  gleich, Aufgaben anteilig (`done / total`). Aufgaben mit `available: false` zählen nicht mit – sobald
  ihre Daten in der Datenbank sind, `available` auf true setzen.

## Gerichte löschen

In `/business/rezepte` öffnet „Löschen“ eine Bestätigung mit dem Namen des Gerichts.
`data/deleteDishAction.ts` bestimmt das Restaurant aus der Session und ruft
`delete_restaurant_dish` mit der beim Öffnen geladenen Version auf. Die Bibliothek
liest diese Version zusätzlich über das gecachte `readOnboarding`.
Die RPC löscht das Gericht samt Zutaten-/Basis-Verknüpfungen und Importdetails,
behält aber Lebensmittel und Basisrezepte. Sie aktualisiert die Onboarding-Zusammenfassung
und Version in derselben Transaction. Veraltete Onboarding-Entwürfe können deshalb
das gelöschte Gericht nicht erneut speichern; sie müssen neu geladen werden.

Migration `20261207000100_delete_restaurant_dish.sql` wurde laut CLI-Protokoll des
Entwicklers am 2026-12-07 auf `makroklar-dev` angewendet. Die SQL-Prüfungen liefen
lokal. Zum erneuten manuellen Prüfen mit einem
entbehrlichen Testgericht prüfen: Abbrechen, Löschen, neu laden und Erhalt der Lebensmittel/Basen.
Der Entwickler hat Abbrechen und Löschen eines Testgerichts anschliessend im Browser bestätigt.

## Unbenutzte Basisrezepte löschen

Die Rezeptbibliothek bietet auch bei Basen „Löschen“ an. Verknüpfte Gerichte werden
mit Namen angezeigt; solange eine Verknüpfung besteht, gibt es keine Löschbestätigung.
`deleteBasis` in `data/saveDashboardAction.ts` prüft den aktuellen Stand erneut und
vergleicht ihn mit der Version beim Öffnen des Dialogs. Eine unbenutzte Basis wird
über `deletedBasisIds` im bestehenden v2-Speicherweg entfernt. Lebensmittel, andere
Basen und sämtliche Gerichtsverknüpfungen bleiben im Payload erhalten. Die Datenbank
prüft Version und Fremdschlüssel nochmals atomar. Keine neue Migration erforderlich.

Manuell prüfen: benutzte Basis zeigt Gerichtsnamen und lässt sich nicht löschen;
unbenutzte Testbasis lässt sich nach Bestätigung löschen und bleibt nach Neuladen weg;
ihre Lebensmittel bleiben. Auch eine vor einer zwischenzeitlichen Änderung geöffnete
Bestätigung muss ein Neuladen verlangen. Der Entwickler hat die Basis-Löschung im Browser
als funktionierend bestätigt; ein gezielter Zwei-Sitzungen-Test ist nicht dokumentiert.

## Status-Felder: LMIV-Freigabe und Veröffentlichen

Migration `20261125000100_add_dish_dashboard_status.sql` (angewendet, SQL-Prüfung in
`checks/dish_dashboard_status.sql`). Sie ergänzt an `dishes`: `recipe_confirmed_at` (Import prüfen),
`allergens`/`additives`/`allergens_confirmed_at` (LMIV-Freigabe), `published_at` (Speisekarte) sowie
`category`, `prep_minutes`, `cooked_weight_g` (Editor). Gelesen wird direkt aus `dishes`
(`readDishStatus` in `restaurantData.ts`), geschrieben nur über RPCs:

- **LMIV-Umstellung auf makroklar-dev (PR #20):** Seit der Migration
  `20261222000300_dish_lmiv_revision.sql` dürfen angemeldete Nutzer `save_dish_lmiv`
  nicht mehr aufrufen. Ältere App-Versionen können daher keine LMIV-Änderungen speichern.
  Den Stand aus PR #20 verwenden und offene LMIV-Seiten neu laden.
  `save_dish_lmiv_v2` erwartet die beim Öffnen geladene `dishes.lmiv_revision` als
  `base_revision` und prüft sie unter einer Zeilensperre. Die Restaurantversion bleibt
  unverändert. Mehrere Schreibvorgänge können die Revision mehrfach erhöhen.
  Veröffentlichen geht nur mit bestätigten Allergenen und vollständigen Nährwerten.
- Rezeptänderungen: `save_restaurant_onboarding_v2` (Migration `20261202000100`) vergleicht jedes Gericht
  vor und nach dem Speichern (Zutaten, Mengen, Portionen, Basen samt deren Zutaten und Endmenge) und hebt
  bei einer Änderung Freigabe und Veröffentlichung im selben Schritt auf – für Dashboard und Onboarding.
  Die Allergen-Auswahl bleibt. Nicht erfasst: Änderungen nur an den Angaben eines Lebensmittels selbst.
  `reset_dish_confirmations` gibt es weiterhin für Einzelfälle.
- `set_dish_recipe_confirmed` – vorhanden, im Frontend noch nicht verwendet.
- Details im Gericht-Editor: `saveDish` übergibt Kategorie, Zubereitungszeit und Portionsgewicht
  an `finishOnboarding`, das mit Details die neue RPC `save_dashboard_dish` verwendet.
  Diese kombiniert v2-Rezeptspeicherung und `save_dish_details` in einer Transaction.
  Änderungen an Kategorie und Zubereitungszeit allein erhalten Freigabe und Veröffentlichung.
  Eine Änderung des Gargewichts (auch das Leeren des Felds) hebt beides auf.
  Dafür ist die Migration `20261222000200_keep_dish_published_on_metadata_changes.sql` erforderlich.

Migration `20261207000200_save_dashboard_dish_details.sql` wurde laut CLI-Protokoll des Entwicklers
am 2026-12-07 auf `makroklar-dev` angewendet; die generierten Typen enthalten `save_dashboard_dish`.
Es gibt keinen Rückfall auf eine teilweise Speicherung. Onboarding und Basisrezepte nutzen weiterhin v2.
Die Eingaben sind optional: leere Felder bzw. „Keine Kategorie“ speichern `NULL`.
Zeit: 1–1440 ganze Minuten; Gewicht: > 0 bis 1.000.000 g pro Portion. Das Gewicht allein verändert
die berechneten Nährwerte pro Portion nicht. `readDishStatus` liest die Werte für den Editor mit;
die gespeicherte Kategorie hat Vorrang vor der Warengruppe und kann wieder geleert werden.

Nach Anwendung manuell prüfen: neues/vorhandenes Gericht mit Details speichern und neu öffnen;
Felder leeren; veröffentlichte Gerichte nach einer Detailänderung erneut freigeben.
Lokale Prüfung: atomarer Rollback, Retry/Versionskonflikte, eigene/fremde Restaurants und Lesewerte.
Der Browser-Test der Detail-Speicherung steht noch aus.

Die Speisekarte zeigt nur veröffentlichte Gerichte. Ist der Status nicht lesbar, gilt nichts als veröffentlicht;
Speisekarte, Dashboard und LMIV-Seiten zeigen einen Ladefehler mit „Erneut versuchen“ (`RetryNotice`).

## Was die Datenbank noch nicht kann

Die Oberfläche ist dafür vorbereitet, zeigt aber leere Zustände oder „Folgt bald“:

| Fehlt | Wo es sichtbar wird | Was zu tun ist |
|---|---|---|
| Import mit automatisch verknüpften Produkten (z. B. PDF) | Aufgabe „Import prüfen“ (leer) | Den Import gibt es noch nicht. Merker `recipe_confirmed_at` und RPC `set_dish_recipe_confirmed` sind schon da; danach in `getTasks` die Regel für `import-pruefen` setzen |
| Fotos | Editor und LMIV-Seite | Bucket `dish-photos` ist angelegt, es fehlen Zugriffsregeln (Storage-Policies) und das Hochladen |
| QR-Scans, Auslastung, Team, Benachrichtigungen | Dashboard und Profil | jeweils eigene Tabellen |
