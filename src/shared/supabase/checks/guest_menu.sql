-- Run as postgres on a disposable database after 20261209000200.
-- Synthetic fixtures only. Checks what guests (anon) can read through the guest RPCs.
begin;

insert into public.restaurants(id,name) values
  ('94e50000-0000-4000-8000-000000000010','Pizzeria Dolomiti'),
  ('94e50000-0000-4000-8000-000000000011','Anderes Restaurant');

insert into public.restaurant_ingredients(id,restaurant_id,name,source_kind,client_key,source_data) values
  ('94e50000-0000-4000-8000-000000000100','94e50000-0000-4000-8000-000000000010','Pizzateig','manual','guest-dough',
    '{"basis":"100g","preparation":"prepared","energyKcal":250,"proteinG":8,"fatG":2,"carbohydrateG":46}'),
  ('94e50000-0000-4000-8000-000000000101','94e50000-0000-4000-8000-000000000010','Mozzarella','manual','guest-mozzarella',
    '{"basis":"100g","preparation":"prepared","energyKcal":250,"proteinG":18,"fatG":20,"carbohydrateG":2}'),
  ('94e50000-0000-4000-8000-000000000102','94e50000-0000-4000-8000-000000000010','Tomaten','manual','guest-tomato',
    '{"basis":"100g","preparation":"prepared","energyKcal":20,"proteinG":1,"fatG":0.2,"carbohydrateG":4}');

insert into public.basis_recipes(id,restaurant_id,name,output_quantity,output_unit) values
  ('94e50000-0000-4000-8000-000000000150','94e50000-0000-4000-8000-000000000010','Tomatensoße',200,'g');
insert into public.basis_recipe_ingredients(restaurant_id,basis_recipe_id,ingredient_id,quantity,unit) values
  ('94e50000-0000-4000-8000-000000000010','94e50000-0000-4000-8000-000000000150','94e50000-0000-4000-8000-000000000102',200,'g');

insert into public.dishes(id,restaurant_id,name,servings,manual_price,category,prep_minutes,allergens,
    allergens_confirmed_at,published_at,source,source_id) values
  -- veröffentlicht, mit Basis
  ('94e50000-0000-4000-8000-000000000200','94e50000-0000-4000-8000-000000000010','Pizza Margherita',1,13.9,'Hauptspeise',20,
    array['gluten','milk'],'2026-02-01','2026-02-01',null,null),
  -- zwei Portionen, ohne Preis
  ('94e50000-0000-4000-8000-000000000201','94e50000-0000-4000-8000-000000000010','Pizza groß',2,null,null,null,
    '{}','2026-02-02','2026-02-03',null,null),
  -- nicht veröffentlicht
  ('94e50000-0000-4000-8000-000000000202','94e50000-0000-4000-8000-000000000010','Geheim',1,5,null,null,
    '{}',null,null,null,null),
  -- veröffentlicht, aber ohne Rezept (Nährwerte unvollständig)
  ('94e50000-0000-4000-8000-000000000203','94e50000-0000-4000-8000-000000000010','Leer',1,5,null,null,
    '{}','2026-02-01','2026-02-01',null,null),
  -- aus der Kasse
  ('94e50000-0000-4000-8000-000000000204','94e50000-0000-4000-8000-000000000010','Spätzle-Pfanne',1,null,'Hauptspeise',null,
    array['eggs'],'2026-02-01','2026-02-01','lightspeed-k-series','pos-1');

insert into public.dish_ingredients(restaurant_id,dish_id,ingredient_id,quantity_g) values
  ('94e50000-0000-4000-8000-000000000010','94e50000-0000-4000-8000-000000000200','94e50000-0000-4000-8000-000000000100',280),
  ('94e50000-0000-4000-8000-000000000010','94e50000-0000-4000-8000-000000000200','94e50000-0000-4000-8000-000000000101',100),
  ('94e50000-0000-4000-8000-000000000010','94e50000-0000-4000-8000-000000000201','94e50000-0000-4000-8000-000000000100',280),
  ('94e50000-0000-4000-8000-000000000010','94e50000-0000-4000-8000-000000000202','94e50000-0000-4000-8000-000000000100',100),
  ('94e50000-0000-4000-8000-000000000010','94e50000-0000-4000-8000-000000000204','94e50000-0000-4000-8000-000000000100',100);
insert into public.dish_basis_recipes(restaurant_id,dish_id,basis_recipe_id,quantity,unit) values
  ('94e50000-0000-4000-8000-000000000010','94e50000-0000-4000-8000-000000000200','94e50000-0000-4000-8000-000000000150',80,'g');
insert into public.dish_import_details(dish_id,restaurant_id,sku,prices,selected_price_index) values
  ('94e50000-0000-4000-8000-000000000204','94e50000-0000-4000-8000-000000000010','SKU-1',
    '[{"name":"Klein","amount":7.5},{"name":"Groß","amount":9.9}]',1);

-- Gäste: nur die beiden RPCs, nur veröffentlichte Gerichte mit vollständigen Nährwerten.
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$
declare
  restaurant constant uuid := '94e50000-0000-4000-8000-000000000010';
  margherita constant uuid := '94e50000-0000-4000-8000-000000000200';
  menu jsonb;
  dish jsonb;
  first_line jsonb;
  basis_line jsonb;
begin
  begin
    perform 1 from public.dishes;
    raise exception 'anon must not read dishes directly';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.restaurants;
    raise exception 'anon must not read restaurants directly';
  exception when insufficient_privilege then null;
  end;

  assert public.get_guest_menu('94e50000-0000-4000-8000-000000000099') is null, 'unknown restaurant';
  assert public.get_guest_menu('94e50000-0000-4000-8000-000000000011')->'dishes'='[]'::jsonb, 'restaurant without published dishes';

  menu := public.get_guest_menu(restaurant);
  assert menu->>'name'='Pizzeria Dolomiti', 'restaurant name';
  assert (select array_agg(d->>'name' order by d->>'name') from jsonb_array_elements(menu->'dishes') d)
    = array['Pizza groß','Pizza Margherita','Spätzle-Pfanne'], 'no unpublished or incomplete dish';
  assert (menu->>'updatedAt')::timestamptz='2026-02-03', 'latest publish time';
  assert (select (d->>'price')::numeric from jsonb_array_elements(menu->'dishes') d where d->>'name'='Spätzle-Pfanne')=9.9,
    'POS price uses selected price';
  assert (select (d->>'carbs')::numeric from jsonb_array_elements(menu->'dishes') d where (d->>'id')::uuid=margherita)=134,
    'carbs per serving including basis';
  assert (select (d->>'carbs')::numeric from jsonb_array_elements(menu->'dishes') d where d->>'name'='Pizza groß')=64.4,
    'carbs per serving with two servings';
  assert (select d->'price' from jsonb_array_elements(menu->'dishes') d where d->>'name'='Pizza groß')='null'::jsonb,
    'missing price is null';
  assert not exists (select 1 from jsonb_array_elements(menu->'dishes') d, jsonb_object_keys(d) k
    where k not in ('id','name','description','photoPath','category','price','kcal','protein','fat','carbs')), 'menu exposes only guest fields';
  assert menu->'occupancy'='{"level":"normal","waitMinutes":null}'::jsonb, 'default occupancy';
  assert (select d->'photoPath' from jsonb_array_elements(menu->'dishes') d where (d->>'id')::uuid=margherita)='null'::jsonb, 'no photo yet';

  assert public.get_guest_dish(restaurant,'94e50000-0000-4000-8000-000000000202') is null, 'unpublished dish hidden';
  assert public.get_guest_dish(restaurant,'94e50000-0000-4000-8000-000000000203') is null, 'incomplete dish hidden';
  assert public.get_guest_dish('94e50000-0000-4000-8000-000000000011',margherita) is null, 'dish of another restaurant';

  dish := public.get_guest_dish(restaurant,margherita);
  assert dish->>'name'='Pizza Margherita' and (dish->>'price')::numeric=13.9, 'dish name and price';
  assert dish->'restaurant'='{"id":"94e50000-0000-4000-8000-000000000010","name":"Pizzeria Dolomiti"}'::jsonb, 'restaurant of dish';
  assert dish->'allergens'='["gluten","milk"]'::jsonb, 'allergens';
  assert (dish->>'prepMinutes')::int=20 and dish->>'category'='Hauptspeise', 'details';
  assert jsonb_array_length(dish->'ingredients')=3, 'two foods and one basis';
  first_line := dish->'ingredients'->0;
  assert first_line->>'name'='Pizzateig' and (first_line->>'amount')::numeric=280
    and (first_line->>'carbs')::numeric=128.8 and (first_line->>'carbsPer100')::numeric=46, 'largest carb source first';
  select l into basis_line from jsonb_array_elements(dish->'ingredients') l where l->>'name'='Tomatensoße';
  assert (basis_line->>'carbs')::numeric=3.2 and (basis_line->>'carbsPer100')::numeric=4, 'basis as one line';
  assert not exists (select 1 from jsonb_array_elements(dish->'ingredients') l where l->>'name'='Tomaten'),
    'basis recipe stays hidden';
  assert not (dish ? 'publishedBy') and not (dish ? 'sku'), 'no internal fields';

  dish := public.get_guest_dish(restaurant,'94e50000-0000-4000-8000-000000000201');
  assert (dish->'ingredients'->0->>'amount')::numeric=140, 'amount per serving';
end;
$$;
reset role;

rollback;
