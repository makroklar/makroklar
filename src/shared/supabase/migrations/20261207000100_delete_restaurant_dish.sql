-- Prepared locally; apply separately after reviewing the SQL checks.
-- Delete only the dish and its cascading recipe/import links. Supplies and bases stay.
begin;

create function public.delete_restaurant_dish(
  target_restaurant_id uuid, target_dish_id uuid, base_version integer
)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  current_state public.restaurant_onboarding%rowtype;
  dish record;
  metrics jsonb;
  complete boolean;
  results jsonb := '[]'::jsonb;
  total integer := 0;
  completed integer := 0;
  next_version integer;
  restaurant_name text;
  result_summary jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = target_restaurant_id and m.user_id = auth.uid() and m.role = 'owner'
  ) then
    raise exception using errcode = '42501', message = 'Restaurant access is required.';
  end if;
  if target_dish_id is null or base_version is null or base_version < 1 then
    raise exception using errcode = '22023', message = 'A saved restaurant version and dish are required.';
  end if;

  -- Same ordering as v2 saves and imports. Old onboarding payloads must not recreate a deleted dish.
  perform pg_advisory_xact_lock(hashtextextended('makroklar:onboarding:' || target_restaurant_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('makroklar:lightspeed-import:' || target_restaurant_id::text, 0));
  select * into current_state from public.restaurant_onboarding s
    where s.restaurant_id = target_restaurant_id for update;
  if current_state.version is distinct from base_version then
    raise exception using errcode = '40001', message = 'Restaurant data changed. Reload before deleting.';
  end if;

  delete from public.dishes d where d.id = target_dish_id and d.restaurant_id = target_restaurant_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Dish not found in this restaurant.';
  end if;

  -- Rebuild the same summary consumed by onboarding and dashboard, including the last-dish case.
  for dish in
    select d.id, case when d.source is null then 'manual-' || d.client_id::text
      else d.source || '-' || d.source_id end as key
    from public.dishes d where d.restaurant_id = target_restaurant_id
      and (d.source = 'lightspeed-k-series' or d.client_id is not null)
    order by key
  loop
    select jsonb_agg(to_jsonb(n)), bool_and(n.status = 'complete') into metrics, complete
      from public.get_dish_nutrition(dish.id) n;
    total := total + 1;
    if complete then completed := completed + 1; end if;
    results := results || jsonb_build_array(jsonb_build_object(
      'key', dish.key, 'complete', coalesce(complete, false), 'metrics', metrics));
  end loop;
  next_version := current_state.version + 1;
  select r.name into restaurant_name from public.restaurants r where r.id = target_restaurant_id;
  result_summary := jsonb_build_object('version', next_version, 'restaurantName', restaurant_name,
    'dishCount', total, 'completeCount', completed, 'draftCount', total - completed,
    'foodCount', (select count(*) from public.restaurant_ingredients i where i.restaurant_id = target_restaurant_id),
    'dishes', results);
  update public.restaurant_onboarding s set version = next_version, summary = result_summary,
    -- Invalidate the previous save's retry token as well as its version.
    request_id = gen_random_uuid(), payload_hash = 'dish-delete:' || target_dish_id::text, updated_at = now()
    where s.restaurant_id = target_restaurant_id;
  return next_version;
end;
$$;
revoke all on function public.delete_restaurant_dish(uuid, uuid, integer) from public, anon, service_role;
grant execute on function public.delete_restaurant_dish(uuid, uuid, integer) to authenticated;

commit;
