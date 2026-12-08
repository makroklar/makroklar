-- Prepared locally. Recipe, detail fields, confirmation reset and version commit together.
begin;
create function public.save_dashboard_dish(
  target_restaurant_id uuid, payload jsonb, base_version integer, request_id uuid, dish_details jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  previous_request uuid;
  target public.dishes%rowtype;
  detail_key text;
  category_value text;
  prep_value integer;
  weight_value numeric;
begin
  if auth.uid() is null or not exists(select 1 from public.restaurant_members m
    where m.restaurant_id=target_restaurant_id and m.user_id=auth.uid() and m.role='owner') then
    raise exception using errcode='42501', message='Restaurant access is required.';
  end if;
  if jsonb_typeof(dish_details) is distinct from 'object'
    or not (dish_details ?& array['key','category','prepMinutes','cookedWeightG'])
    or dish_details - array['key','category','prepMinutes','cookedWeightG'] <> '{}'::jsonb
    or jsonb_typeof(dish_details->'key') is distinct from 'string'
    or jsonb_typeof(dish_details->'category') not in ('string','null')
    or jsonb_typeof(dish_details->'prepMinutes') not in ('number','null')
    or jsonb_typeof(dish_details->'cookedWeightG') not in ('number','null') then
    raise exception using errcode='22023', message='Invalid dish details.';
  end if;
  detail_key := dish_details->>'key';
  category_value := dish_details->>'category';
  if dish_details->>'prepMinutes' is not null then
    if (dish_details->>'prepMinutes')::numeric <> trunc((dish_details->>'prepMinutes')::numeric) then
      raise exception using errcode='22023', message='Preparation time requires whole minutes.';
    end if;
    prep_value := (dish_details->>'prepMinutes')::numeric::integer;
  end if;
  weight_value := (dish_details->>'cookedWeightG')::numeric;

  perform pg_advisory_xact_lock(hashtextextended('makroklar:onboarding:'||target_restaurant_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('makroklar:lightspeed-import:'||target_restaurant_id::text,0));
  select s.request_id into previous_request from public.restaurant_onboarding s where s.restaurant_id=target_restaurant_id;

  -- Include details in the existing retry hash. Changing them cannot reuse a request ID.
  result := public.save_restaurant_onboarding_v2(target_restaurant_id,
    payload || jsonb_build_object('dashboardDishDetails',dish_details),base_version,request_id);
  if previous_request=request_id then return result; end if;

  if not exists(select 1 from jsonb_array_elements(payload->'customDishes') d where 'manual-'||(d->>'id')=detail_key)
    and not exists(select 1 from jsonb_array_elements(payload->'importedIds') d where 'lightspeed-k-series-'||(d#>>'{}')=detail_key) then
    raise exception using errcode='22023', message='Detail target is not part of this save.';
  end if;
  select * into target from public.dishes d where d.restaurant_id=target_restaurant_id
    and (case when d.source is null then 'manual-'||d.client_id::text else d.source||'-'||d.source_id end)=detail_key;
  if not found then raise exception using errcode='P0002', message='Dish not found.'; end if;

  if (target.category,target.prep_minutes,target.cooked_weight_g)
    is distinct from (category_value,prep_value,weight_value) then
    -- Existing constraints reject unknown categories and out-of-range values.
    -- Any late failure rolls back the recipe, summary and version as well.
    perform public.save_dish_details(target.id,category_value,prep_value,weight_value);
    perform public.reset_dish_confirmations(target.id);
  end if;
  return result;
end;
$$;
revoke all on function public.save_dashboard_dish(uuid,jsonb,integer,uuid,jsonb) from public,anon,service_role;
grant execute on function public.save_dashboard_dish(uuid,jsonb,integer,uuid,jsonb) to authenticated;
commit;
