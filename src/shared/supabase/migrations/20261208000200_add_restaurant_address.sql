-- Restaurantdaten im Profil: Anschrift und Website.
--
-- Wie beim Namen schreibt der Owner direkt in public.restaurants. Das bestehende
-- RLS-Update-Recht (restaurants_update_own) erlaubt das nur für das eigene Restaurant;
-- das Spaltenrecht hier öffnet ausschließlich die neuen Felder.
-- NULL = noch nicht hinterlegt. Leere oder mit Leerzeichen umrandete Werte sind nicht erlaubt.
begin;

alter table public.restaurants
  add column street text,
  add column postal_code text,
  add column city text,
  add column website text,
  add constraint restaurants_street_valid check (
    street is null or (street = btrim(street) and char_length(street) between 1 and 200)
  ),
  add constraint restaurants_postal_code_valid check (
    postal_code is null or postal_code ~ '^[0-9A-Za-z][0-9A-Za-z -]{1,8}[0-9A-Za-z]$'
  ),
  add constraint restaurants_city_valid check (
    city is null or (city = btrim(city) and char_length(city) between 1 and 100)
  ),
  -- Nur http(s)-Adressen ohne Leerzeichen, damit der Link später gefahrlos angezeigt werden kann.
  add constraint restaurants_website_valid check (
    website is null or (website ~ '^https?://[^[:space:]]+$' and char_length(website) <= 300)
  );

grant update (street, postal_code, city, website) on public.restaurants to authenticated;

commit;
