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
| `/business/hinzufuegen` | `AddItemPage.tsx` | Auswahl: Gericht, Basis, Produkt |
| `/business/neu/gericht` | `NewRecipePage.tsx` | Neues eigenes Gericht |
| `/business/neu/basis` | `NewRecipePage.tsx` | Neue Basis (Zutaten und gekochtes Endgewicht) |
| `/business/neu/produkt` | `NewProductPage.tsx` | Lebensmittel mit eigenen Nährwerten (gleiches Formular wie im Onboarding) |
| `/business/profil` | `ProfilePage.tsx` | Profil, Schnittstellen, Abmelden |

Die Routen liegen in `src/app/business/(dashboard)/`. Das Layout dort prüft die Anmeldung
und legt die seitliche Tab-Bar (`components/navigation/NavRail.tsx`, mobil unten) um alle Seiten.

## Daten: eine Quelle, ein Speicherweg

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

## Gerichte löschen (vorbereitet)

In `/business/rezepte` öffnet „Löschen“ eine Bestätigung mit dem Namen des Gerichts.
`data/deleteDishAction.ts` bestimmt das Restaurant aus der Session und ruft
`delete_restaurant_dish` mit der beim Öffnen geladenen Version auf. Die Bibliothek
liest diese Version zusätzlich über das gecachte `readOnboarding`.
Die RPC löscht das Gericht samt Zutaten-/Basis-Verknüpfungen und Importdetails,
behält aber Lebensmittel und Basisrezepte. Sie aktualisiert die Onboarding-Zusammenfassung
und Version in derselben Transaction. Veraltete Onboarding-Entwürfe können deshalb
das gelöschte Gericht nicht erneut speichern; sie müssen neu geladen werden.

Migration `20261207000100_delete_restaurant_dish.sql` ist lokal geprüft, noch nicht
auf das gemeinsame Supabase-Projekt angewendet. Ohne sie meldet der Dialog, dass
das Löschen noch nicht eingerichtet ist. Nach Anwendung mit einem entbehrlichen
Testgericht prüfen: Abbrechen, Löschen, neu laden und Erhalt der Lebensmittel/Basen.
Das Löschen von Basisrezepten ist ein eigener, noch offener Schritt.

## Status-Felder: LMIV-Freigabe und Veröffentlichen

Migration `20261125000100_add_dish_dashboard_status.sql` (angewendet, SQL-Prüfung in
`checks/dish_dashboard_status.sql`). Sie ergänzt an `dishes`: `recipe_confirmed_at` (Import prüfen),
`allergens`/`additives`/`allergens_confirmed_at` (LMIV-Freigabe), `published_at` (Speisekarte) sowie
`category`, `prep_minutes`, `cooked_weight_g` (Editor). Gelesen wird direkt aus `dishes`
(`readDishStatus` in `restaurantData.ts`), geschrieben nur über RPCs:

- `save_dish_allergens` + `set_dish_published` – `data/saveLmivAction.ts` (LMIV-Seite). Veröffentlichen
  geht nur mit bestätigten Allergenen und vollständigen Nährwerten; das prüft die Datenbank.
- Rezeptänderungen: `save_restaurant_onboarding_v2` (Migration `20261202000100`) vergleicht jedes Gericht
  vor und nach dem Speichern (Zutaten, Mengen, Portionen, Basen samt deren Zutaten und Endmenge) und hebt
  bei einer Änderung Freigabe und Veröffentlichung im selben Schritt auf – für Dashboard und Onboarding.
  Die Allergen-Auswahl bleibt. Nicht erfasst: Änderungen nur an den Angaben eines Lebensmittels selbst.
  `reset_dish_confirmations` gibt es weiterhin für Einzelfälle.
- `set_dish_recipe_confirmed`, `save_dish_details` – vorhanden, im Frontend noch nicht verwendet.

Die Speisekarte zeigt nur veröffentlichte Gerichte. Ist der Status nicht lesbar, gilt nichts als veröffentlicht;
Speisekarte, Dashboard und LMIV-Seiten zeigen einen Ladefehler mit „Erneut versuchen“ (`RetryNotice`).

## Was die Datenbank noch nicht kann

Die Oberfläche ist dafür vorbereitet, zeigt aber leere Zustände oder „Folgt bald“:

| Fehlt | Wo es sichtbar wird | Was zu tun ist |
|---|---|---|
| Import mit automatisch verknüpften Produkten (z. B. PDF) | Aufgabe „Import prüfen“ (leer) | Den Import gibt es noch nicht. Merker `recipe_confirmed_at` und RPC `set_dish_recipe_confirmed` sind schon da; danach in `getTasks` die Regel für `import-pruefen` setzen |
| Kochgewicht (Gerichte), Zubereitungszeit, Kategorie | Felder im Editor mit Hinweis „wird noch nicht gespeichert“ (bei Basen wird das Kochgewicht gespeichert) | Spalten gibt es schon: `save_dish_details` im Editor aufrufen und die Werte in `readDishStatus` mitlesen |
| Fotos | Editor und LMIV-Seite | Bucket `dish-photos` ist angelegt, es fehlen Zugriffsregeln (Storage-Policies) und das Hochladen |
| QR-Scans, Auslastung, Team, Benachrichtigungen | Dashboard und Profil | jeweils eigene Tabellen |
