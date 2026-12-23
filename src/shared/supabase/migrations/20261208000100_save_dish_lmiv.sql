-- Prepare locally; apply separately to the shared Supabase project.
begin;

create function public.save_dish_lmiv(
  target_restaurant_id uuid, target_dish_id uuid, base_version integer,
  allergen_codes text[], additive_codes text[], operation text
)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  state public.restaurant_onboarding%rowtype;
  next_version integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = target_restaurant_id and m.user_id = auth.uid() and m.role = 'owner'
  ) then
    raise exception using errcode = '42501', message = 'Restaurant access is required.';
  end if;
  if base_version is null or base_version < 1 or operation not in ('draft', 'publish', 'unpublish')
    or operation is null or target_dish_id is null then
    raise exception using errcode = '22023', message = 'Invalid LMIV request.';
  end if;

  -- Match onboarding/import lock order, then lock the version before touching the dish.
  perform pg_advisory_xact_lock(hashtextextended('makroklar:onboarding:' || target_restaurant_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('makroklar:lightspeed-import:' || target_restaurant_id::text, 0));
  select * into state from public.restaurant_onboarding s
    where s.restaurant_id = target_restaurant_id for update;
  if state.version is distinct from base_version then
    raise exception using errcode = '40001', message = 'Restaurant data changed. Reload before LMIV review.';
  end if;
  if not exists (select 1 from public.dishes d
    where d.id = target_dish_id and d.restaurant_id = target_restaurant_id) then
    raise exception using errcode = 'P0002', message = 'Dish not found in this restaurant.';
  end if;

  if operation = 'unpublish' then
    perform public.set_dish_published(target_dish_id, false);
  else
    if allergen_codes is null or additive_codes is null then
      raise exception using errcode = '22023', message = 'LMIV choices are required.';
    end if;
    perform public.save_dish_allergens(target_dish_id, allergen_codes, additive_codes, operation = 'publish');
    if operation = 'publish' then
      perform public.set_dish_published(target_dish_id, true);
    end if;
  end if;

  next_version := state.version + 1;
  update public.restaurant_onboarding s set version = next_version,
    summary = jsonb_set(coalesce(s.summary, '{}'::jsonb), '{version}', to_jsonb(next_version)),
    request_id = gen_random_uuid(), payload_hash = 'lmiv:' || target_dish_id::text,
    updated_at = now() where s.restaurant_id = target_restaurant_id;
  return next_version;
end;
$$;
revoke all on function public.save_dish_lmiv(uuid, uuid, integer, text[], text[], text) from public, anon, service_role;
grant execute on function public.save_dish_lmiv(uuid, uuid, integer, text[], text[], text) to authenticated;

commit;
