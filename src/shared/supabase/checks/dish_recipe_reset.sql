-- Run as postgres on a disposable database after 20261202000100.
-- Synthetic fixtures only. Checks that save_restaurant_onboarding_v2 withdraws LMIV confirmation and
-- publication exactly for dishes whose recipe (ingredients, quantities, bases) really changed.
begin;
insert into auth.users(id,email) values ('d5e50000-0000-4000-8000-000000000001','reset-owner@example.invalid');
insert into public.restaurants(id,name) values ('d5e50000-0000-4000-8000-000000000010','Reset A');
insert into public.restaurant_members(restaurant_id,user_id)
  values ('d5e50000-0000-4000-8000-000000000010','d5e50000-0000-4000-8000-000000000001');
set local role authenticated;
set local request.jwt.claim.sub='d5e50000-0000-4000-8000-000000000001';
do $$
declare
  rest constant uuid := 'd5e50000-0000-4000-8000-000000000010';
  pizza_key constant text := 'manual-d5e50000-0000-4000-8000-000000000300';
  salad_key constant text := 'manual-d5e50000-0000-4000-8000-000000000301';
  sauce constant text := 'd5e50000-0000-4000-8000-000000000200';
  pizza_revision integer; salad_revision integer;
  pizza uuid; salad uuid; version integer := 0; payload jsonb; summary jsonb; row public.dishes%rowtype;
begin
  payload := '{
    "schemaVersion":2,"importedIds":[],"catalogFoods":[],"deletedBasisIds":[],
    "customDishes":[
      {"id":"d5e50000-0000-4000-8000-000000000300","name":"Pizza","price":12},
      {"id":"d5e50000-0000-4000-8000-000000000301","name":"Salad","price":8}],
    "manualFoods":[
      {"id":"d5e50000-0000-4000-8000-000000000100","name":"Cheese","basis":"100g","preparation":"as_sold",
       "energyKcal":300,"proteinG":20,"fatG":25,"carbohydrateG":1,
       "sourceKind":"label","sourceDescription":"Synthetic check","noticeVersion":"2026-11-10.2"},
      {"id":"d5e50000-0000-4000-8000-000000000101","name":"Tomato","basis":"100g","preparation":"as_sold",
       "energyKcal":20,"proteinG":1,"fatG":0,"carbohydrateG":3,
       "sourceKind":"label","sourceDescription":"Synthetic check","noticeVersion":"2026-11-10.2"},
      {"id":"d5e50000-0000-4000-8000-000000000102","name":"Mustard","basis":"100ml","preparation":"as_sold",
       "energyKcal":60,"proteinG":4,"fatG":3,"carbohydrateG":5,
       "sourceKind":"label","sourceDescription":"Synthetic check","noticeVersion":"2026-11-10.2"}],
    "recipes":{
      "manual-d5e50000-0000-4000-8000-000000000300":{"servings":"1","ingredients":[
        {"foodId":"d5e50000-0000-4000-8000-000000000100","quantity":"80","unit":"g"}]},
      "manual-d5e50000-0000-4000-8000-000000000301":{"servings":"1","ingredients":[
        {"foodId":"d5e50000-0000-4000-8000-000000000101","quantity":"150","unit":"g"}]}},
    "basisRecipes":[{"id":"d5e50000-0000-4000-8000-000000000200","name":"Sauce","outputQuantity":"500","outputUnit":"g",
      "ingredients":[{"foodId":"d5e50000-0000-4000-8000-000000000101","quantity":"600","unit":"g"}]}],
    "dishBases":{"manual-d5e50000-0000-4000-8000-000000000300":[
      {"basisId":"d5e50000-0000-4000-8000-000000000200","quantity":"100","unit":"g"}]}
  }'::jsonb;
  summary := public.save_restaurant_onboarding_v2(rest,payload,version,gen_random_uuid());
  version := (summary->>'version')::integer;
  select d.id into pizza from public.dishes d where d.restaurant_id=rest and 'manual-'||d.client_id=pizza_key;
  select d.id into salad from public.dishes d where d.restaurant_id=rest and 'manual-'||d.client_id=salad_key;

  pizza_revision := public.save_dish_lmiv_v2(rest,pizza,1,array['milk'],'{}','publish');
  salad_revision := public.save_dish_lmiv_v2(rest,salad,1,'{}','{}','publish');
  assert (select s.version from public.restaurant_onboarding s where s.restaurant_id=rest)=version;

  -- Unchanged recipe, only a rename and another quantity spelling: nothing is withdrawn.
  payload := jsonb_set(payload,'{customDishes,0,name}','"Pizza Margherita"');
  payload := jsonb_set(payload,array['recipes',pizza_key,'ingredients','0','quantity'],'"80.0"');
  summary := public.save_restaurant_onboarding_v2(rest,payload,version,gen_random_uuid());
  version := (summary->>'version')::integer;
  select * into row from public.dishes where id=pizza;
  assert row.published_at is not null and row.allergens_confirmed_at is not null, 'unchanged recipe stays published';

  -- Mustard is added to the sauce: only the pizza (uses the sauce) is withdrawn, the salad stays.
  payload := jsonb_set(payload,'{basisRecipes,0,ingredients}',
    (payload#>'{basisRecipes,0,ingredients}')||'[{"foodId":"d5e50000-0000-4000-8000-000000000102","quantity":"20","unit":"ml"}]'::jsonb);
  summary := public.save_restaurant_onboarding_v2(rest,payload,version,gen_random_uuid());
  version := (summary->>'version')::integer;
  select * into row from public.dishes where id=pizza;
  assert row.published_at is null and row.allergens_confirmed_at is null, 'basis change withdraws the pizza';
  assert row.allergens=array['milk'], 'allergen selection is kept as a suggestion';
  select * into row from public.dishes where id=salad;
  assert row.published_at is not null, 'unrelated dish stays published';

  assert row.lmiv_revision=salad_revision;
  begin
    perform public.save_dish_lmiv_v2(rest,pizza,pizza_revision,'{}','{}','publish');
    raise exception 'stale approval after basis change';
  exception when sqlstate 'PT409' then null; end;

  -- Drafts also need invalidation, even when no confirmation remains.
  select lmiv_revision into pizza_revision from public.dishes where id=pizza;
  payload := jsonb_set(payload,array['recipes',pizza_key,'ingredients','0','quantity'],'"95"');
  summary := public.save_restaurant_onboarding_v2(rest,payload,version,gen_random_uuid());
  version := (summary->>'version')::integer;
  assert (select lmiv_revision>pizza_revision from public.dishes where id=pizza);
  assert (select lmiv_revision=salad_revision from public.dishes where id=salad);

  -- Salad quantity change withdraws the salad.
  payload := jsonb_set(payload,array['recipes',salad_key,'ingredients','0','quantity'],'"160"');
  summary := public.save_restaurant_onboarding_v2(rest,payload,version,gen_random_uuid());
  version := (summary->>'version')::integer;
  select * into row from public.dishes where id=salad;
  assert row.published_at is null and row.allergens_confirmed_at is null, 'quantity change withdraws the salad';

  -- A failing save changes nothing, including the reset.
  perform public.save_dish_allergens(salad, '{}', '{}', true);
  perform public.set_dish_published(salad, true);
  begin
    perform public.save_restaurant_onboarding_v2(rest,
      jsonb_set(payload,array['recipes',salad_key,'ingredients','0','quantity'],'"-1"'),version,gen_random_uuid());
    raise exception 'invalid save must fail';
  exception when invalid_parameter_value then null;
  end;
  select * into row from public.dishes where id=salad;
  assert row.published_at is not null, 'failed save keeps publication';

  -- The previous implementation is not callable directly.
  begin
    perform makroklar_private.save_restaurant_onboarding_v2_core(rest,payload,version,gen_random_uuid());
    raise exception 'core save must not be callable';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;
rollback;
