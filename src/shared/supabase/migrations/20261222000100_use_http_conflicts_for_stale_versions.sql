-- A stale client version cannot succeed on retry. Reserve 40001 for real
-- serialization failures and return HTTP 409 through PostgREST instead.
begin;

do $migration$
declare
  target regprocedure;
  definition text;
  updated_definition text;
begin
  -- Keep the existing bodies and ACLs, including any operational LMIV revoke.
  foreach target in array array[
    'makroklar_private.save_restaurant_onboarding_legacy(uuid,jsonb,integer,uuid)'::regprocedure,
    'makroklar_private.save_restaurant_onboarding_v2_core(uuid,jsonb,integer,uuid)'::regprocedure,
    'public.delete_restaurant_dish(uuid,uuid,integer)'::regprocedure,
    'public.save_dish_lmiv(uuid,uuid,integer,text[],text[],text)'::regprocedure
  ] loop
    definition := pg_get_functiondef(target);
    updated_definition := regexp_replace(definition,
      $pattern$errcode[[:space:]]*=[[:space:]]*'40001'$pattern$, $replacement$errcode = 'PT409'$replacement$);
    if updated_definition = definition or position('''40001''' in updated_definition) > 0 then
      raise exception 'Unexpected conflict handler in %', target;
    end if;
    execute updated_definition;
  end loop;
end;
$migration$;

commit;
