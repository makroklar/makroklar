-- Läuft nach 20261202000100 und vor 20261209000200 (Gast-Funktionen).
--
-- Inhalte, die Gäste sehen, das Dashboard aber bisher nicht speichern konnte:
--   1. Beschreibung eines Gerichts         → dishes.description, save_dish_description
--   2. Foto eines Gerichts                 → dishes.photo_path, set_dish_photo, Storage-Policies für dish-photos
--   3. Auslastung des Restaurants          → restaurants.occupancy / wait_minutes, set_restaurant_occupancy
--
-- Schreiben nur über die Funktionen, wie bei den übrigen Status-Feldern (kein direktes UPDATE-Recht).
-- Keine dieser Änderungen hebt die LMIV-Freigabe oder die Veröffentlichung auf.
begin;

-- 1. + 2. Spalten am Gericht ---------------------------------------------------------------------------

alter table public.dishes
  add column description text,
  -- Pfad im Bucket dish-photos: <restaurant_id>/<dish_id>/<datei>.<endung>
  -- Neuer Dateiname bei jedem Upload, damit Browser und CDN kein altes Bild aus dem Cache zeigen.
  add column photo_path text,
  add constraint dishes_description_valid check (
    description is null or (description = btrim(description) and char_length(description) between 1 and 300)
  ),
  add constraint dishes_photo_path_valid check (
    photo_path is null or (
      photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[a-z0-9-]{1,64}\.(webp|jpg|png)$'
      and photo_path like restaurant_id::text || '/' || id::text || '/%'
    )
  );

-- Beschreibung speichern; leerer Text löscht sie.
create function public.save_dish_description(target_dish_id uuid, dish_description text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  result text;
begin
  perform makroklar_private.lock_owned_dish(target_dish_id);
  update public.dishes
    set description = nullif(pg_catalog.btrim(dish_description), '')
    where id = target_dish_id
    returning description into result;
  return result;
end;
$$;

-- Foto am Gericht setzen (NULL entfernt es). Die Datei muss vorher hochgeladen worden sein.
-- Gibt den bisherigen Pfad zurück, damit das Dashboard die alte Datei löschen kann.
create function public.set_dish_photo(target_dish_id uuid, new_photo_path text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  previous text;
begin
  perform makroklar_private.lock_owned_dish(target_dish_id);
  if new_photo_path is not null and not exists (
    select 1 from storage.objects o where o.bucket_id = 'dish-photos' and o.name = new_photo_path
  ) then
    raise exception using errcode = '22023', message = 'Photo must be uploaded first.';
  end if;
  select d.photo_path into previous from public.dishes d where d.id = target_dish_id;
  -- Ungültige Pfade (anderes Restaurant oder Gericht) lehnt dishes_photo_path_valid ab.
  update public.dishes set photo_path = new_photo_path where id = target_dish_id;
  return previous;
end;
$$;

-- Storage-Regeln für dish-photos. Der Bucket bleibt privat.
-- Die Prüfungen liegen in public, weil Policies mit den Rechten des Aufrufers laufen und anon
-- keinen Zugriff auf makroklar_private hat. Beide verraten nur ja/nein.

-- Darf der angemeldete Nutzer unter diesem Pfad schreiben? Nur Owner des Restaurants, nur für dessen Gerichte.
create function public.can_edit_dish_photo(object_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null
    or object_name is null
    or object_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[a-z0-9-]{1,64}\.(webp|jpg|png)$' then
    return false;
  end if;
  return exists (
    select 1
    from public.dishes d
    join public.restaurant_members m on m.restaurant_id = d.restaurant_id
    where d.restaurant_id::text = pg_catalog.split_part(object_name, '/', 1)
      and d.id::text = pg_catalog.split_part(object_name, '/', 2)
      and m.user_id = auth.uid() and m.role = 'owner'
  );
end;
$$;

-- Darf jeder (auch Gäste) die Datei lesen? Nur das aktuelle Foto eines veröffentlichten Gerichts.
create function public.is_public_dish_photo(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.dishes d
    where d.photo_path = object_name and d.published_at is not null
  );
$$;

create policy dish_photos_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'dish-photos' and (public.is_public_dish_photo(name) or public.can_edit_dish_photo(name)));

create policy dish_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dish-photos' and public.can_edit_dish_photo(name));

create policy dish_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'dish-photos' and public.can_edit_dish_photo(name))
  with check (bucket_id = 'dish-photos' and public.can_edit_dish_photo(name));

create policy dish_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'dish-photos' and public.can_edit_dish_photo(name));

-- 3. Auslastung ---------------------------------------------------------------------------------------

alter table public.restaurants
  -- Stufen wie in der Auslastungs-Karte im Dashboard
  add column occupancy text not null default 'normal',
  -- Eigene Wartezeit in Minuten; ersetzt die Stufe, solange sie gesetzt ist
  add column wait_minutes integer,
  add column occupancy_updated_at timestamptz,
  add constraint restaurants_occupancy_known check (occupancy in ('normal', 'hoch', 'voll')),
  add constraint restaurants_wait_minutes_valid check (wait_minutes is null or wait_minutes between 0 and 240);

create function public.set_restaurant_occupancy(
  target_restaurant_id uuid, occupancy_level text, custom_wait_minutes integer
)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  result timestamptz;
begin
  if auth.uid() is null then
    raise exception using errcode = '28000', message = 'Sign-in is required.';
  end if;
  if not exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = target_restaurant_id and m.user_id = auth.uid() and m.role = 'owner'
  ) then
    raise exception using errcode = '42501', message = 'Restaurant access is required.';
  end if;
  update public.restaurants
    set occupancy = occupancy_level,
        wait_minutes = custom_wait_minutes,
        occupancy_updated_at = now()
    where id = target_restaurant_id
    returning occupancy_updated_at into result;
  return result;
end;
$$;

revoke all on function public.save_dish_description(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.set_dish_photo(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.can_edit_dish_photo(text) from public, anon, authenticated, service_role;
revoke all on function public.is_public_dish_photo(text) from public, anon, authenticated, service_role;
revoke all on function public.set_restaurant_occupancy(uuid, text, integer) from public, anon, authenticated, service_role;

grant execute on function public.save_dish_description(uuid, text) to authenticated;
grant execute on function public.set_dish_photo(uuid, text) to authenticated;
grant execute on function public.can_edit_dish_photo(text) to anon, authenticated, service_role;
grant execute on function public.is_public_dish_photo(text) to anon, authenticated, service_role;
grant execute on function public.set_restaurant_occupancy(uuid, text, integer) to authenticated;

commit;
