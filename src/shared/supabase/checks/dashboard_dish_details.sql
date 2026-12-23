-- Disposable/local PostgreSQL only. Synthetic fixtures, all rolled back.
begin;
insert into auth.users(id,email) values
  ('de7a0000-0000-4000-8000-000000000001','details@example.invalid'),
  ('de7a0000-0000-4000-8000-000000000002','details-other@example.invalid');
insert into public.restaurants(id,name) values
  ('de7a0000-0000-4000-8000-000000000010','Details A'),
  ('de7a0000-0000-4000-8000-000000000020','Details B');
insert into public.restaurant_members(restaurant_id,user_id) values
  ('de7a0000-0000-4000-8000-000000000010','de7a0000-0000-4000-8000-000000000001'),
  ('de7a0000-0000-4000-8000-000000000020','de7a0000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='de7a0000-0000-4000-8000-000000000001';
do $$
declare
  rest constant uuid := 'de7a0000-0000-4000-8000-000000000010';
  dish_key constant text := 'manual-de7a0000-0000-4000-8000-000000000300';
  payload jsonb := '{
    "schemaVersion":2,"importedIds":[],"catalogFoods":[],"basisRecipes":[],"dishBases":{},"deletedBasisIds":[],
    "customDishes":[{"id":"de7a0000-0000-4000-8000-000000000300","name":"Pizza","price":12}],
    "manualFoods":[{"id":"de7a0000-0000-4000-8000-000000000100","name":"Cheese","basis":"100g","preparation":"as_sold",
      "energyKcal":300,"proteinG":20,"fatG":25,"carbohydrateG":1,
      "sourceKind":"label","sourceDescription":"Synthetic check","noticeVersion":"2026-11-10.2"}],
    "recipes":{"manual-de7a0000-0000-4000-8000-000000000300":{"servings":"1","ingredients":[
      {"foodId":"de7a0000-0000-4000-8000-000000000100","quantity":"80","unit":"g"}]}}
  }';
  details jsonb := '{"key":"manual-de7a0000-0000-4000-8000-000000000300","category":"Hauptspeise","prepMinutes":15,"cookedWeightG":320.5}';
  request uuid := gen_random_uuid();
  dish_id uuid; imported uuid; version integer; summary jsonb; before_state jsonb; changed jsonb;
  row public.dishes%rowtype;
begin
  -- New dish and details are created together.
  summary := public.save_dashboard_dish(rest,payload,0,request,details);
  version := (summary->>'version')::integer;
  select * into row from public.dishes where restaurant_id=rest and 'manual-'||client_id=dish_key;
  dish_id := row.id;
  assert row.category='Hauptspeise' and row.prep_minutes=15 and row.cooked_weight_g=320.5;
  assert (summary->>'completeCount')::integer=1;
  perform public.save_dish_allergens(dish_id,array['milk'],'{}',true);
  perform public.set_dish_published(dish_id,true);

  -- Exact retry does not withdraw a later approval or increment the version.
  assert public.save_dashboard_dish(rest,payload,0,request,details)=summary;
  assert (select published_at is not null from public.dishes where id=dish_id);
  begin
    perform public.save_dashboard_dish(rest,payload,0,request,jsonb_set(details,'{prepMinutes}','20'));
    raise exception 'changed details reused a request ID';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.save_dashboard_dish(rest,payload,0,gen_random_uuid(),details);
    raise exception 'stale version was accepted';
  exception when sqlstate 'PT409' then null; end;

  -- Unchanged details with a new request keep approval. Decimal spelling is not a change.
  summary := public.save_dashboard_dish(rest,payload,version,gen_random_uuid(),jsonb_set(details,'{prepMinutes}','15.0'));
  version := (summary->>'version')::integer;
  assert (select published_at is not null from public.dishes where id=dish_id);
  details := jsonb_set(details,'{prepMinutes}','20');
  summary := public.save_dashboard_dish(rest,payload,version,gen_random_uuid(),details);
  version := (summary->>'version')::integer;
  select * into row from public.dishes where id=dish_id;
  assert row.prep_minutes=20 and row.allergens_confirmed_at is not null and row.published_at is not null;
  details := jsonb_set(details,'{category}','"Vorspeise"');
  summary := public.save_dashboard_dish(rest,payload,version,gen_random_uuid(),details);
  version := (summary->>'version')::integer;
  select * into row from public.dishes where id=dish_id;
  assert row.category='Vorspeise' and row.allergens_confirmed_at is not null and row.published_at is not null;

  -- A weight-only change withdraws approval but retains the allergen selection.
  details := jsonb_set(details,'{cookedWeightG}','300');
  summary := public.save_dashboard_dish(rest,payload,version,gen_random_uuid(),details);
  version := (summary->>'version')::integer;
  select * into row from public.dishes where id=dish_id;
  assert row.cooked_weight_g=300 and row.allergens_confirmed_at is null and row.published_at is null;
  assert row.allergens=array['milk'];
  perform public.save_dish_allergens(dish_id,array['milk'],'{}',true);
  perform public.set_dish_published(dish_id,true);

  -- Late detail constraint failure must undo recipe/name/summary/version/approval changes.
  before_state := public.read_restaurant_onboarding_v2(rest);
  changed := jsonb_set(payload,'{customDishes,0,name}','"Must rollback"');
  changed := jsonb_set(changed,array['recipes',dish_key,'ingredients','0','quantity'],'"100"');
  begin
    perform public.save_dashboard_dish(rest,changed,version,gen_random_uuid(),jsonb_set(details,'{category}','"Pizza"'));
    raise exception 'invalid category was accepted';
  exception when check_violation then null; end;
  assert public.read_restaurant_onboarding_v2(rest)=before_state;
  select * into row from public.dishes where id=dish_id;
  assert row.name='Pizza' and row.prep_minutes=20 and row.published_at is not null and row.allergens_confirmed_at is not null;
  begin
    perform public.save_dashboard_dish(rest,changed,version,gen_random_uuid(),jsonb_set(details,'{key}','"manual-foreign"'));
    raise exception 'unrelated detail target was accepted';
  exception when sqlstate '22023' then null; end;
  assert public.read_restaurant_onboarding_v2(rest)=before_state;
  begin
    perform public.save_dashboard_dish(rest,payload,version,gen_random_uuid(),jsonb_set(details,'{prepMinutes}','1.5'));
    raise exception 'fractional minutes were rounded';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.save_dashboard_dish(rest,payload,version,gen_random_uuid(),jsonb_set(details,'{cookedWeightG}','0'));
    raise exception 'zero weight was accepted';
  exception when check_violation then null; end;
  assert public.read_restaurant_onboarding_v2(rest)=before_state;

  -- A category edit must not mask a simultaneous change in ingredient quantity.
  changed := jsonb_set(payload,array['recipes',dish_key,'ingredients','0','quantity'],'"90"');
  details := jsonb_set(details,'{category}','"Hauptspeise"');
  summary := public.save_dashboard_dish(rest,changed,version,gen_random_uuid(),details);
  version := (summary->>'version')::integer;
  select * into row from public.dishes where id=dish_id;
  assert row.category='Hauptspeise' and row.allergens_confirmed_at is null and row.published_at is null;
  payload := changed;
  perform public.save_dish_allergens(dish_id,array['milk'],'{}',true);
  perform public.set_dish_published(dish_id,true);

  -- NULL explicitly clears all optional fields.
  summary := public.save_dashboard_dish(rest,payload,version,gen_random_uuid(),
    jsonb_build_object('key',dish_key,'category',null,'prepMinutes',null,'cookedWeightG',null));
  version := (summary->>'version')::integer;
  select * into row from public.dishes where id=dish_id;
  assert row.category is null and row.prep_minutes is null and row.cooked_weight_g is null;
  assert row.published_at is null;

  -- Imported dishes use the same path; the other dish remains untouched.
  insert into public.dishes(restaurant_id,name,source,source_id) values(rest,'Imported soup','lightspeed-k-series','987654') returning id into imported;
  changed := payload || '{"importedIds":[987654],"customDishes":[],"recipes":{}}'::jsonb;
  summary := public.save_dashboard_dish(rest,changed,version,gen_random_uuid(),
    '{"key":"lightspeed-k-series-987654","category":"Vorspeise","prepMinutes":5,"cookedWeightG":200}');
  version := (summary->>'version')::integer;
  assert (select category='Vorspeise' and prep_minutes=5 and cooked_weight_g=200 from public.dishes where id=imported);
  assert (select category is null from public.dishes where id=dish_id);

  begin
    perform public.save_dashboard_dish('de7a0000-0000-4000-8000-000000000020',payload,0,gen_random_uuid(),details);
    raise exception 'foreign restaurant was accepted';
  exception when insufficient_privilege then null; end;
  assert not has_function_privilege('anon','public.save_dashboard_dish(uuid,jsonb,integer,uuid,jsonb)','EXECUTE');
  perform set_config('request.jwt.claim.sub','',true);
  begin
    perform public.save_dashboard_dish(rest,payload,version,gen_random_uuid(),details);
    raise exception 'missing authentication was accepted';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;
rollback;
