-- Run only against a disposable/local database as postgres. All fixtures roll back.
begin;
insert into auth.users(id,email) values
  ('de1e0000-0000-4000-8000-000000000001','delete-a@example.invalid'),
  ('de1e0000-0000-4000-8000-000000000002','delete-b@example.invalid');
insert into public.restaurants(id,name) values
  ('de1e0000-0000-4000-8000-000000000010','Deletion A'),
  ('de1e0000-0000-4000-8000-000000000020','Deletion B');
insert into public.restaurant_members(restaurant_id,user_id) values
  ('de1e0000-0000-4000-8000-000000000010','de1e0000-0000-4000-8000-000000000001'),
  ('de1e0000-0000-4000-8000-000000000020','de1e0000-0000-4000-8000-000000000002');
insert into public.dishes(id,restaurant_id,name,client_id) values
  ('de1e0000-0000-4000-8000-000000000999','de1e0000-0000-4000-8000-000000000020','Foreign dish',gen_random_uuid());

-- Fail after the DELETE, while the RPC updates the summary, to prove complete rollback.
create function pg_temp.fail_delete_summary() returns trigger language plpgsql as $$
begin
  if current_setting('makroklar_test.fail_delete_summary', true) = 'on' then
    raise exception using errcode = '23514', message = 'Synthetic summary failure';
  end if;
  return new;
end;
$$;
create trigger test_delete_summary before update on public.restaurant_onboarding
  for each row execute function pg_temp.fail_delete_summary();

set local role authenticated;
set local request.jwt.claim.sub = 'de1e0000-0000-4000-8000-000000000001';
do $$
<<deletion_check>>
declare
  rest constant uuid := 'de1e0000-0000-4000-8000-000000000010';
  key constant text := 'manual-de1e0000-0000-4000-8000-000000000300';
  request uuid := gen_random_uuid();
  payload jsonb := '{
    "schemaVersion":2,"importedIds":[],"catalogFoods":[],"deletedBasisIds":[],
    "customDishes":[
      {"id":"de1e0000-0000-4000-8000-000000000300","name":"Pizza","price":12},
      {"id":"de1e0000-0000-4000-8000-000000000301","name":"Other pizza","price":10}],
    "manualFoods":[{"id":"de1e0000-0000-4000-8000-000000000100","name":"Cheese","basis":"100g","preparation":"as_sold",
      "energyKcal":300,"proteinG":20,"fatG":25,"carbohydrateG":1,
      "sourceKind":"label","sourceDescription":"Synthetic check","noticeVersion":"2026-11-10.2"}],
    "recipes":{
      "manual-de1e0000-0000-4000-8000-000000000300":{"servings":"1","ingredients":[
        {"foodId":"de1e0000-0000-4000-8000-000000000100","quantity":"80","unit":"g"}]},
      "manual-de1e0000-0000-4000-8000-000000000301":{"servings":"1","ingredients":[]}},
    "basisRecipes":[{"id":"de1e0000-0000-4000-8000-000000000200","name":"Cheese sauce","outputQuantity":"500","outputUnit":"g",
      "ingredients":[{"foodId":"de1e0000-0000-4000-8000-000000000100","quantity":"100","unit":"g"}]}],
    "dishBases":{
      "manual-de1e0000-0000-4000-8000-000000000300":[{"basisId":"de1e0000-0000-4000-8000-000000000200","quantity":"100","unit":"g"}],
      "manual-de1e0000-0000-4000-8000-000000000301":[{"basisId":"de1e0000-0000-4000-8000-000000000200","quantity":"50","unit":"g"}]}
  }';
  pizza uuid; other_pizza uuid; imported uuid;
  version integer; summary jsonb; snapshot jsonb;
begin
  summary := public.save_restaurant_onboarding_v2(rest,payload,0,request);
  version := (summary->>'version')::integer;
  select d.id into pizza from public.dishes d where d.restaurant_id=rest and 'manual-'||d.client_id=key;
  select d.id into other_pizza from public.dishes d where d.restaurant_id=rest and d.name='Other pizza';
  perform public.save_dish_allergens(pizza,array['milk'],'{}',true);
  perform public.set_dish_published(pizza,true);

  -- No restaurant spoofing, no foreign IDs, no anonymous execution.
  begin
    perform public.delete_restaurant_dish('de1e0000-0000-4000-8000-000000000020','de1e0000-0000-4000-8000-000000000999',version);
    raise exception 'foreign restaurant must be rejected';
  exception when insufficient_privilege then null; end;
  begin
    perform public.delete_restaurant_dish(rest,'de1e0000-0000-4000-8000-000000000999',version);
    raise exception 'foreign dish must be rejected';
  exception when no_data_found then null; end;
  assert not has_function_privilege('anon','public.delete_restaurant_dish(uuid,uuid,integer)','EXECUTE');
  perform set_config('request.jwt.claim.sub','',true);
  begin
    perform public.delete_restaurant_dish(rest,pizza,version);
    raise exception 'missing identity must be rejected';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub','de1e0000-0000-4000-8000-000000000001',true);

  -- Stale confirmation must not delete even if the dish still exists.
  begin
    perform public.delete_restaurant_dish(rest,pizza,version+1);
    raise exception 'wrong version must be rejected';
  exception when serialization_failure then null; end;

  perform set_config('makroklar_test.fail_delete_summary','on',true);
  begin
    perform public.delete_restaurant_dish(rest,pizza,version);
    raise exception 'late failure must roll back deletion';
  exception when check_violation then null; end;
  perform set_config('makroklar_test.fail_delete_summary','off',true);
  assert exists(select 1 from public.dishes where id=pizza and published_at is not null), 'published dish must survive rollback';
  assert exists(select 1 from public.dish_ingredients where dish_id=pizza), 'direct links must survive rollback';
  assert exists(select 1 from public.dish_basis_recipes where dish_id=pizza), 'basis links must survive rollback';
  assert (select s.version=deletion_check.version from public.restaurant_onboarding s where s.restaurant_id=rest), 'version must survive rollback';

  version := public.delete_restaurant_dish(rest,pizza,version);
  assert version=2;
  assert not exists(select 1 from public.dishes where id=pizza);
  assert not exists(select 1 from public.dish_ingredients where dish_id=pizza);
  assert not exists(select 1 from public.dish_basis_recipes where dish_id=pizza);
  assert (select count(*)=1 from public.restaurant_ingredients where restaurant_id=rest), 'keep supplies';
  assert (select count(*)=1 from public.basis_recipes where restaurant_id=rest), 'keep bases';
  assert (select count(*)=1 from public.basis_recipe_ingredients where restaurant_id=rest), 'keep basis ingredients';
  assert exists(select 1 from public.dish_basis_recipes where dish_id=other_pizza), 'keep other dish links';
  snapshot := public.read_restaurant_onboarding_v2(rest);
  assert jsonb_array_length(snapshot->'customDishes')=1;
  assert not (snapshot->'recipes' ? key) and not (snapshot->'dishBases' ? key);
  assert (snapshot#>>'{summary,dishCount}')::integer=1 and (snapshot#>>'{summary,completeCount}')::integer=1;
  assert (snapshot#>>'{summary,foodCount}')::integer=1 and jsonb_array_length(snapshot#>'{summary,dishes}')=1;

  -- Even an old successful save's retry token must not restore/report the deleted dish.
  begin
    perform public.save_restaurant_onboarding_v2(rest,payload,0,request);
    raise exception 'old save retry must be rejected';
  exception when serialization_failure then null; end;
  begin
    perform public.save_restaurant_onboarding_v2(rest,payload,1,gen_random_uuid());
    raise exception 'old onboarding draft must be rejected';
  exception when serialization_failure then null; end;
  begin
    perform public.delete_restaurant_dish(rest,pizza,version);
    raise exception 'already deleted dish must be reported';
  exception when no_data_found then null; end;

  -- Imported dishes lose only their own import metadata, using the same deletion RPC.
  insert into public.dishes(restaurant_id,name,source,source_id) values(rest,'Imported soup','lightspeed-k-series','987654') returning id into imported;
  insert into public.dish_import_details(dish_id,restaurant_id,sku,prices,selected_price_index)
    values(imported,rest,'DELETE-CHECK','[{"name":"Standard","amount":5}]',0);
  version := public.delete_restaurant_dish(rest,imported,version);
  assert not exists(select 1 from public.dish_import_details where dish_id=imported);
  version := public.delete_restaurant_dish(rest,other_pizza,version);
  snapshot := public.read_restaurant_onboarding_v2(rest);
  assert (snapshot->>'version')::integer=version;
  assert snapshot#>'{summary,dishes}'='[]'::jsonb;
  assert (snapshot#>>'{summary,dishCount}')::integer=0;
  assert (snapshot#>>'{summary,completeCount}')::integer=0 and (snapshot#>>'{summary,draftCount}')::integer=0;
  assert jsonb_array_length(snapshot->'basisRecipes')=1 and jsonb_array_length(snapshot->'manualFoods')=1;
end;
$$;
reset role;
do $$ begin
  assert exists(select 1 from public.dishes where id='de1e0000-0000-4000-8000-000000000999'), 'foreign dish stays';
end; $$;
rollback;
