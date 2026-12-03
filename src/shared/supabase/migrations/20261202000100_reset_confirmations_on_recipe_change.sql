-- Läuft nach 20261125000100_add_dish_dashboard_status.sql.
--
-- Rezeptänderung → LMIV-Freigabe und Veröffentlichung aufheben, und zwar in derselben Transaktion
-- wie das Speichern. Bisher hat das Dashboard reset_dish_confirmations erst nach dem Speichern
-- aufgerufen (konnte fehlschlagen), und Änderungen aus dem Onboarding haben gar nichts zurückgesetzt.
--
-- save_restaurant_onboarding_v2 schreibt alle Rezeptzeilen neu, auch unveränderte. Deshalb vergleicht
-- die neue öffentliche Funktion einen Fingerabdruck jedes Gerichts vor und nach dem Speichern:
--   Zutaten und Mengen, Portionen, verknüpfte Basen mit Menge sowie deren Zutaten und Endmenge.
-- Nur Gerichte, deren Fingerabdruck sich ändert, werden zurückgesetzt. Die Allergen-Auswahl bleibt.
begin;

-- Fingerabdruck pro Gericht. trim_scale: 150 und 150.0 gelten als gleich.
create function makroklar_private.dish_recipe_fingerprints(target_restaurant_id uuid)
returns table (dish_id uuid, fingerprint text)
language sql stable security definer set search_path = '' as $$
  select d.id, md5(concat_ws('|',
    trim_scale(d.servings)::text,
    (select string_agg(concat_ws(':', di.ingredient_id, trim_scale(di.quantity_g), trim_scale(di.quantity_ml)), ','
        order by di.ingredient_id)
      from public.dish_ingredients di where di.dish_id = d.id),
    (select string_agg(concat_ws(':', l.basis_recipe_id, trim_scale(l.quantity), l.unit,
          trim_scale(b.output_quantity), b.output_unit,
          (select string_agg(concat_ws(':', bi.ingredient_id, trim_scale(bi.quantity), bi.unit), ','
              order by bi.ingredient_id)
            from public.basis_recipe_ingredients bi where bi.basis_recipe_id = b.id)), ';'
        order by l.basis_recipe_id)
      from public.dish_basis_recipes l
      join public.basis_recipes b on b.restaurant_id = l.restaurant_id and b.id = l.basis_recipe_id
      where l.dish_id = d.id)
  ))
  from public.dishes d
  where d.restaurant_id = target_restaurant_id;
$$;
revoke all on function makroklar_private.dish_recipe_fingerprints(uuid) from public, anon, authenticated, service_role;

-- Bisherige Speicherfunktion bleibt unverändert, ist aber nur noch intern aufrufbar.
alter function public.save_restaurant_onboarding_v2(uuid,jsonb,integer,uuid) set schema makroklar_private;
alter function makroklar_private.save_restaurant_onboarding_v2(uuid,jsonb,integer,uuid)
  rename to save_restaurant_onboarding_v2_core;
revoke all on function makroklar_private.save_restaurant_onboarding_v2_core(uuid,jsonb,integer,uuid)
  from public, anon, authenticated, service_role;

create function public.save_restaurant_onboarding_v2(target_restaurant_id uuid, payload jsonb, base_version integer, request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  before_save jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.restaurant_members m
    where m.restaurant_id = target_restaurant_id and m.user_id = auth.uid() and m.role = 'owner') then
    raise exception using errcode = '42501', message = 'Restaurant access is required.';
  end if;
  -- Dieselben Sperren wie in der Speicherfunktion, damit der Vorher-Stand nicht veraltet.
  perform pg_advisory_xact_lock(hashtextextended('makroklar:onboarding:'||target_restaurant_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('makroklar:lightspeed-import:'||target_restaurant_id::text, 0));

  select coalesce(jsonb_object_agg(f.dish_id, f.fingerprint), '{}'::jsonb) into before_save
    from makroklar_private.dish_recipe_fingerprints(target_restaurant_id) f;

  result := makroklar_private.save_restaurant_onboarding_v2_core(target_restaurant_id, payload, base_version, request_id);

  update public.dishes d
    set recipe_confirmed_at = null, recipe_confirmed_by = null,
        allergens_confirmed_at = null, allergens_confirmed_by = null,
        published_at = null, published_by = null
    from makroklar_private.dish_recipe_fingerprints(target_restaurant_id) after_save
    where d.id = after_save.dish_id
      -- Neue Gerichte haben keinen Vorher-Stand und nichts zum Zurücksetzen.
      and before_save ? after_save.dish_id::text
      and before_save->>after_save.dish_id::text is distinct from after_save.fingerprint
      and (d.recipe_confirmed_at is not null or d.allergens_confirmed_at is not null or d.published_at is not null);
  return result;
end;
$$;
revoke all on function public.save_restaurant_onboarding_v2(uuid,jsonb,integer,uuid) from public, anon, service_role;
grant execute on function public.save_restaurant_onboarding_v2(uuid,jsonb,integer,uuid) to authenticated;

commit;
