begin;

alter table public.dishes add column lmiv_revision integer not null default 1 check (lmiv_revision > 0);

-- Every review write or explicit reset invalidates older reviews, even for
-- drafts whose confirmation fields were already NULL. Publication may
-- involve multiple writes: the caller uses the final revision as a token.
create function makroklar_private.bump_lmiv_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.lmiv_revision := old.lmiv_revision + 1;
  return new;
end;
$$;
revoke all on function makroklar_private.bump_lmiv_revision() from public, anon, authenticated, service_role;
create trigger bump_lmiv_revision before update of allergens_confirmed_at, published_at
  on public.dishes for each row execute function makroklar_private.bump_lmiv_revision();

-- Include changed drafts, not only already confirmed recipes.
create or replace function public.save_restaurant_onboarding_v2(target_restaurant_id uuid, payload jsonb, base_version integer, request_id uuid)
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
      and before_save->>after_save.dish_id::text is distinct from after_save.fingerprint;
  return result;
end;
$$;

-- Old clients send restaurant versions and must not accidentally approve a dish.
revoke execute on function public.save_dish_lmiv(uuid, uuid, integer, text[], text[], text) from authenticated;

create function public.save_dish_lmiv_v2(
  target_restaurant_id uuid, target_dish_id uuid, base_revision integer,
  allergen_codes text[], additive_codes text[], operation text
)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  current_revision integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = target_restaurant_id and m.user_id = auth.uid() and m.role = 'owner'
  ) then
    raise exception using errcode = '42501', message = 'Restaurant access is required.';
  end if;
  if base_revision is null or base_revision < 1 or operation not in ('draft', 'publish', 'unpublish')
    or operation is null or target_dish_id is null then
    raise exception using errcode = '22023', message = 'Invalid LMIV request.';
  end if;

  select d.lmiv_revision into current_revision from public.dishes d
    where d.id = target_dish_id and d.restaurant_id = target_restaurant_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Dish not found in this restaurant.';
  end if;
  if current_revision <> base_revision then
    raise exception using errcode = 'PT409', message = 'Dish changed. Reload before LMIV review.';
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

  return (select d.lmiv_revision from public.dishes d where d.id = target_dish_id);
end;
$$;
revoke all on function public.save_dish_lmiv_v2(uuid, uuid, integer, text[], text[], text) from public, anon, service_role;
grant execute on function public.save_dish_lmiv_v2(uuid, uuid, integer, text[], text[], text) to authenticated;

commit;
