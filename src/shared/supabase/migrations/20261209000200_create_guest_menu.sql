-- Läuft nach 20261209000100 (Beschreibung, Foto, Auslastung).
--
-- Gastansicht: Lesezugriff für Gäste (nicht eingeloggt, Rolle anon).
-- Links: /restaurant/<restaurant-id>/<dish-id> mit den UUIDs aus restaurants und dishes.
--
-- Lesen: nur über get_guest_menu und get_guest_dish. Gäste bekommen nur veröffentlichte Gerichte mit
-- vollständigen Nährwerten und nur die Felder, die auf der Speisekarte stehen. Wer freigegeben hat,
-- Kassen-Details, Rezepturen von Basen und nicht veröffentlichte Gerichte bleiben verborgen.
-- Direkte Tabellenrechte bekommt anon weiterhin keine.
begin;

-- Veröffentlichte Gerichte eines Restaurants mit Preis und Nährwerten pro Portion.
-- Preis: von Hand oder per CSV angelegt → manual_price, aus der Kasse → gewählter Kassenpreis.
create function makroklar_private.guest_dishes(target_restaurant_id uuid)
returns table (
  dish_id uuid, name text, description text, photo_path text, category text, price numeric,
  prep_minutes integer, servings numeric,
  allergens text[], additives text[], published_at timestamptz,
  kcal numeric, protein numeric, fat numeric, carbs numeric
) language sql stable set search_path = '' as $$
  select d.id, d.name, d.description, d.photo_path, d.category,
    coalesce(d.manual_price, (i.prices -> i.selected_price_index ->> 'amount')::numeric),
    d.prep_minutes, d.servings, d.allergens, d.additives, d.published_at,
    n.kcal, n.protein, n.fat, n.carbs
  from public.dishes d
  left join public.dish_import_details i on i.dish_id = d.id and i.restaurant_id = d.restaurant_id
  cross join lateral (
    select
      max(x.per_serving) filter (where x.nutrient_code = 'ENERCC') as kcal,
      max(x.per_serving) filter (where x.nutrient_code = 'PROT625') as protein,
      max(x.per_serving) filter (where x.nutrient_code = 'FAT') as fat,
      max(x.per_serving) filter (where x.nutrient_code = 'CHO') as carbs,
      count(*) as rows, count(*) filter (where x.status = 'complete') as complete
    from public.get_dish_nutrition(d.id) x
  ) n
  where d.restaurant_id = target_restaurant_id
    and d.published_at is not null
    -- Nährwerte können nach dem Veröffentlichen unvollständig werden (z. B. Basis geändert):
    -- dann lieber nicht zeigen als falsche Werte.
    and n.rows > 0 and n.rows = n.complete;
$$;

-- Speisekarte: Restaurant und seine veröffentlichten Gerichte. NULL, wenn es das Restaurant nicht gibt.
create function public.get_guest_menu(target_restaurant_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select pg_catalog.jsonb_build_object(
    'id', r.id,
    'name', r.name,
    -- Eigene Wartezeit ersetzt die Stufe
    'occupancy', pg_catalog.jsonb_build_object('level', r.occupancy, 'waitMinutes', r.wait_minutes),
    'updatedAt', (select max(g.published_at) from makroklar_private.guest_dishes(r.id) g),
    'dishes', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', g.dish_id, 'name', g.name, 'description', g.description, 'photoPath', g.photo_path,
        'category', g.category, 'price', g.price,
        'kcal', g.kcal, 'protein', g.protein, 'fat', g.fat, 'carbs', g.carbs
      ) order by g.name, g.dish_id)
      from makroklar_private.guest_dishes(r.id) g
    ), '[]'::jsonb)
  )
  from public.restaurants r
  where r.id = target_restaurant_id;
$$;

-- Detailansicht: ein veröffentlichtes Gericht mit Zutaten. NULL, wenn es nicht (mehr) öffentlich ist
-- oder nicht zu diesem Restaurant gehört. Basen erscheinen als eine Zeile, ohne ihre Rezeptur.
create function public.get_guest_dish(target_restaurant_id uuid, target_dish_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with r as (
    select id, name from public.restaurants where id = target_restaurant_id
  ), g as (
    select g.* from r cross join lateral makroklar_private.guest_dishes(r.id) g
    where g.dish_id = target_dish_id
  ), lines as (
    select i.name,
      coalesce(l.quantity_g, l.quantity_ml) / g.servings as amount,
      case when l.quantity_g is not null then 'g' else 'ml' end as unit,
      n.contribution / g.servings as carbs,
      n.contribution * 100 / coalesce(l.quantity_g, l.quantity_ml) as carbs_per_100
    from g
    join public.dish_ingredients l on l.dish_id = g.dish_id
    join public.restaurant_ingredients i on i.id = l.ingredient_id and i.restaurant_id = l.restaurant_id
    left join lateral makroklar_private.recipe_food_nutrition(
      l.restaurant_id, l.ingredient_id, coalesce(l.quantity_g, l.quantity_ml),
      case when l.quantity_g is not null then 'g' else 'ml' end
    ) n on n.nutrient_code = 'CHO'
    union all
    select b.name,
      l.quantity / g.servings,
      l.unit,
      n.recipe_total * l.quantity / nullif(n.output_quantity, 0) / g.servings,
      n.per_100
    from g
    join public.dish_basis_recipes l on l.dish_id = g.dish_id
    join public.basis_recipes b on b.id = l.basis_recipe_id and b.restaurant_id = l.restaurant_id
    left join lateral public.get_basis_recipe_nutrition(b.id) n on n.nutrient_code = 'CHO'
  )
  select pg_catalog.jsonb_build_object(
    'restaurant', pg_catalog.jsonb_build_object('id', r.id, 'name', r.name),
    'id', g.dish_id, 'name', g.name, 'description', g.description, 'photoPath', g.photo_path,
    'category', g.category, 'price', g.price,
    'prepMinutes', g.prep_minutes,
    'kcal', g.kcal, 'protein', g.protein, 'fat', g.fat, 'carbs', g.carbs,
    'allergens', pg_catalog.to_jsonb(g.allergens),
    'additives', pg_catalog.to_jsonb(g.additives),
    'updatedAt', g.published_at,
    'ingredients', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'name', x.name, 'amount', x.amount, 'unit', x.unit, 'carbs', x.carbs, 'carbsPer100', x.carbs_per_100
      ) order by x.carbs desc nulls last, x.amount desc, x.name)
      from lines x
    ), '[]'::jsonb)
  )
  from r cross join g;
$$;

revoke all on function makroklar_private.guest_dishes(uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_guest_menu(uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_guest_dish(uuid, uuid) from public, anon, authenticated, service_role;

grant usage on schema public to anon;
grant execute on function public.get_guest_menu(uuid) to anon, authenticated, service_role;
grant execute on function public.get_guest_dish(uuid, uuid) to anon, authenticated, service_role;

commit;
