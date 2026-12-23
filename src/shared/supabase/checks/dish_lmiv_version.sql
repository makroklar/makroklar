-- Disposable PostgreSQL only. Test stale tabs, ownership, and rollback.
begin;
insert into auth.users(id,email) values
  ('1a1b0000-0000-4000-8000-000000000001','lmiv-a@example.invalid'),
  ('1a1b0000-0000-4000-8000-000000000002','lmiv-b@example.invalid');
insert into public.restaurants(id,name) values
  ('1a1b0000-0000-4000-8000-000000000010','LMIV A'),
  ('1a1b0000-0000-4000-8000-000000000020','LMIV B');
insert into public.restaurant_members(restaurant_id,user_id) values
  ('1a1b0000-0000-4000-8000-000000000010','1a1b0000-0000-4000-8000-000000000001'),
  ('1a1b0000-0000-4000-8000-000000000020','1a1b0000-0000-4000-8000-000000000002');
insert into public.restaurant_onboarding(restaurant_id,version,request_id,payload_hash,summary)
values ('1a1b0000-0000-4000-8000-000000000010',3,gen_random_uuid(),'fixture','{"version":3}');
insert into public.dishes(id,restaurant_id,name) values
  ('1a1b0000-0000-4000-8000-000000000100','1a1b0000-0000-4000-8000-000000000010','Dish'),
  ('1a1b0000-0000-4000-8000-000000000200','1a1b0000-0000-4000-8000-000000000020','Foreign dish');
set local role authenticated;
set local request.jwt.claim.sub='1a1b0000-0000-4000-8000-000000000001';
do $$
declare
  rest constant uuid := '1a1b0000-0000-4000-8000-000000000010';
  dish constant uuid := '1a1b0000-0000-4000-8000-000000000100';
  row public.dishes%rowtype;
  state public.restaurant_onboarding%rowtype;
begin
  assert public.save_dish_lmiv_v2(rest,dish,1,array['milk'],'{}','draft') = 2;
  select * into row from public.dishes where id=dish;
  assert row.allergens = array['milk'] and row.published_at is null;
  select * into state from public.restaurant_onboarding where restaurant_id=rest;
  assert state.version=3 and (state.summary->>'version')::integer=3;
  begin
    perform public.save_dish_lmiv_v2(rest,dish,1,array['gluten'],'{}','draft');
    raise exception 'stale tab accepted';
  exception when sqlstate 'PT409' then null;
  end;
  select * into row from public.dishes where id=dish;
  assert row.allergens = array['milk'];
  begin
    perform public.save_dish_lmiv_v2(rest,dish,2,array['gluten'],'{}','publish');
    raise exception 'incomplete nutrition published';
  exception when invalid_parameter_value then null;
  end;
  select * into row from public.dishes where id=dish;
  select * into state from public.restaurant_onboarding where restaurant_id=rest;
  assert row.lmiv_revision=2 and row.allergens = array['milk'] and row.allergens_confirmed_at is null and state.version=3,
    'failed publish must roll back LMIV selection and version';
  begin
    perform public.save_dish_lmiv_v2(rest,'1a1b0000-0000-4000-8000-000000000200',4,'{}','{}','draft');
    raise exception 'foreign dish accepted';
  exception when no_data_found then null;
  end;
  assert public.save_dish_lmiv_v2(rest,dish,2,'{}','{}','unpublish')=3;
end;
$$;
rollback;
