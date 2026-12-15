-- Run as postgres on a disposable database after 20261209000200.
-- Synthetic fixtures only. Checks description, photo (incl. storage policies) and occupancy.
begin;
-- Echtes Supabase blockiert direktes Löschen in storage.objects (sonst nur über die Storage-API).
-- Für den Test der Lösch-Regeln in dieser Transaktion erlauben; der lokale Storage-Ersatz ignoriert das.
select set_config('storage.allow_delete_query','true',true);
insert into auth.users(id,email) values
  ('6c0e0000-0000-4000-8000-000000000001','content-owner@example.invalid'),
  ('6c0e0000-0000-4000-8000-000000000002','content-other@example.invalid');
insert into public.restaurants(id,name) values
  ('6c0e0000-0000-4000-8000-000000000010','Content A'),
  ('6c0e0000-0000-4000-8000-000000000011','Content B');
insert into public.restaurant_members(restaurant_id,user_id) values
  ('6c0e0000-0000-4000-8000-000000000010','6c0e0000-0000-4000-8000-000000000001'),
  ('6c0e0000-0000-4000-8000-000000000011','6c0e0000-0000-4000-8000-000000000002');
insert into public.restaurant_ingredients(id,restaurant_id,name,source_kind,client_key,source_data) values
  ('6c0e0000-0000-4000-8000-000000000100','6c0e0000-0000-4000-8000-000000000010','Teig','manual','content-dough',
    '{"basis":"100g","preparation":"prepared","energyKcal":250,"proteinG":8,"fatG":2,"carbohydrateG":46}');
insert into public.dishes(id,restaurant_id,name,allergens_confirmed_at,published_at) values
  ('6c0e0000-0000-4000-8000-000000000200','6c0e0000-0000-4000-8000-000000000010','Veröffentlicht','2026-02-01','2026-02-01'),
  ('6c0e0000-0000-4000-8000-000000000201','6c0e0000-0000-4000-8000-000000000010','Entwurf',null,null);
insert into public.dish_ingredients(restaurant_id,dish_id,ingredient_id,quantity_g) values
  ('6c0e0000-0000-4000-8000-000000000010','6c0e0000-0000-4000-8000-000000000200','6c0e0000-0000-4000-8000-000000000100',100);

-- Owner von Restaurant A
select set_config('request.jwt.claim.sub','6c0e0000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare
  published constant uuid := '6c0e0000-0000-4000-8000-000000000200';
  draft constant uuid := '6c0e0000-0000-4000-8000-000000000201';
  path_a constant text := '6c0e0000-0000-4000-8000-000000000010/6c0e0000-0000-4000-8000-000000000200/first.webp';
  path_b constant text := '6c0e0000-0000-4000-8000-000000000010/6c0e0000-0000-4000-8000-000000000200/second.webp';
  draft_path constant text := '6c0e0000-0000-4000-8000-000000000010/6c0e0000-0000-4000-8000-000000000201/draft.webp';
begin
  -- Beschreibung: getrimmt, leer löscht, zu lang abgelehnt, kein direktes UPDATE
  assert public.save_dish_description(published, '  Mit Basilikum  ')='Mit Basilikum', 'description trimmed';
  assert public.save_dish_description(draft, '   ') is null, 'blank description clears';
  begin
    perform public.save_dish_description(published, repeat('x', 301));
    raise exception 'too long description must fail';
  exception when check_violation then null;
  end;
  begin
    update public.dishes set description='direkt' where id=published;
    raise exception 'direct description update must be denied';
  exception when insufficient_privilege then null;
  end;

  -- Upload: nur unter eigenem Restaurant und eigenem Gericht, nur gültige Dateinamen
  insert into storage.objects(bucket_id,name) values ('dish-photos',path_a),('dish-photos',path_b),('dish-photos',draft_path);
  begin
    insert into storage.objects(bucket_id,name) values
      ('dish-photos','6c0e0000-0000-4000-8000-000000000011/6c0e0000-0000-4000-8000-000000000200/x.webp');
    raise exception 'upload into another restaurant must fail';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects(bucket_id,name) values
      ('dish-photos','6c0e0000-0000-4000-8000-000000000010/6c0e0000-0000-4000-8000-000000000200/../x.webp');
    raise exception 'odd file name must fail';
  exception when insufficient_privilege then null;
  end;

  -- Foto setzen: nur hochgeladene Dateien, nur der eigene Pfad des Gerichts
  begin
    perform public.set_dish_photo(published,
      '6c0e0000-0000-4000-8000-000000000010/6c0e0000-0000-4000-8000-000000000200/missing.webp');
    raise exception 'photo must exist';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.set_dish_photo(published, draft_path);
    raise exception 'photo of another dish must fail';
  exception when check_violation then null;
  end;
  assert public.set_dish_photo(published, path_a) is null, 'first photo';
  assert public.set_dish_photo(published, path_b)=path_a, 'returns previous path for cleanup';
  perform public.set_dish_photo(draft, draft_path);

  -- Owner sieht alle eigenen Dateien, auch die des Entwurfs
  assert (select count(*) from storage.objects where bucket_id='dish-photos')=3, 'owner reads own photos';
  delete from storage.objects where name=path_a;
  assert (select count(*) from storage.objects where bucket_id='dish-photos')=2, 'owner deletes old photo';

  -- Auslastung
  assert public.set_restaurant_occupancy('6c0e0000-0000-4000-8000-000000000010','hoch',null) is not null, 'occupancy saved';
  begin
    perform public.set_restaurant_occupancy('6c0e0000-0000-4000-8000-000000000010','chaos',null);
    raise exception 'unknown level must fail';
  exception when check_violation then null;
  end;
  begin
    perform public.set_restaurant_occupancy('6c0e0000-0000-4000-8000-000000000011','voll',null);
    raise exception 'foreign restaurant must fail';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

-- Anderer Owner: keine Rechte an Gerichten und Fotos von Restaurant A
select set_config('request.jwt.claim.sub','6c0e0000-0000-4000-8000-000000000002',true);
set local role authenticated;
do $$
begin
  begin
    perform public.save_dish_description('6c0e0000-0000-4000-8000-000000000200','fremd');
    raise exception 'foreign description must fail';
  exception when insufficient_privilege then null;
  end;
  -- Sieht nur das Foto des veröffentlichten Gerichts, wie ein Gast
  assert (select array_agg(name) from storage.objects where bucket_id='dish-photos')
    = array['6c0e0000-0000-4000-8000-000000000010/6c0e0000-0000-4000-8000-000000000200/second.webp'], 'other owner reads public only';
  delete from storage.objects where bucket_id='dish-photos';
  assert (select count(*) from storage.objects where bucket_id='dish-photos')=1, 'other owner cannot delete';
end;
$$;
reset role;

-- Gast
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$
declare
  menu jsonb := public.get_guest_menu('6c0e0000-0000-4000-8000-000000000010');
begin
  assert (select array_agg(name) from storage.objects where bucket_id='dish-photos')
    = array['6c0e0000-0000-4000-8000-000000000010/6c0e0000-0000-4000-8000-000000000200/second.webp'], 'guest reads published photo only';
  begin
    insert into storage.objects(bucket_id,name) values
      ('dish-photos','6c0e0000-0000-4000-8000-000000000010/6c0e0000-0000-4000-8000-000000000200/guest.webp');
    raise exception 'guest upload must fail';
  exception when insufficient_privilege then null;
  end;
  assert menu->'occupancy'='{"level":"hoch","waitMinutes":null}'::jsonb, 'guest sees occupancy';
  assert menu->'dishes'->0->>'description'='Mit Basilikum', 'guest sees description';
  assert menu->'dishes'->0->>'photoPath' like '%/second.webp', 'guest sees current photo';
  assert jsonb_array_length(menu->'dishes')=1, 'draft stays hidden';
end;
$$;
reset role;

rollback;
