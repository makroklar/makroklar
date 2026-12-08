-- Run as postgres on a disposable database after 20261208000200.
-- Synthetic fixtures only. Checks that owners can edit address and website of their own restaurant only.
begin;
insert into auth.users(id,email) values
  ('ad500000-0000-4000-8000-000000000001','address-a@example.invalid'),
  ('ad500000-0000-4000-8000-000000000002','address-b@example.invalid');
insert into public.restaurants(id,name) values
  ('ad500000-0000-4000-8000-000000000010','Address A'),
  ('ad500000-0000-4000-8000-000000000011','Address B');
insert into public.restaurant_members(restaurant_id,user_id) values
  ('ad500000-0000-4000-8000-000000000010','ad500000-0000-4000-8000-000000000001'),
  ('ad500000-0000-4000-8000-000000000011','ad500000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub='ad500000-0000-4000-8000-000000000001';
do $$
declare
  own constant uuid := 'ad500000-0000-4000-8000-000000000010';
  other constant uuid := 'ad500000-0000-4000-8000-000000000011';
  affected integer;
  row public.restaurants%rowtype;
begin
  update public.restaurants
    set street='Musterstraße 1', postal_code='12345', city='Berlin', website='https://example.invalid'
    where id=own;
  get diagnostics affected = row_count;
  assert affected = 1, 'own restaurant address can be saved';
  select * into row from public.restaurants where id=own;
  assert row.street='Musterstraße 1' and row.postal_code='12345' and row.city='Berlin'
    and row.website='https://example.invalid', 'address is stored';

  -- Clearing is allowed.
  update public.restaurants set website=null where id=own;
  select * into row from public.restaurants where id=own;
  assert row.website is null, 'website can be cleared';

  update public.restaurants set city='Hijacked' where id=other;
  get diagnostics affected = row_count;
  assert affected = 0, 'another restaurant must not be updated';

  begin
    update public.restaurants set website='javascript:alert(1)' where id=own;
    raise exception 'non-http website must fail';
  exception when check_violation then null;
  end;
  begin
    update public.restaurants set street='  Padded  ' where id=own;
    raise exception 'untrimmed street must fail';
  exception when check_violation then null;
  end;
  begin
    update public.restaurants set postal_code='1' where id=own;
    raise exception 'too short postal code must fail';
  exception when check_violation then null;
  end;
  -- Other columns stay closed.
  begin
    update public.restaurants set created_at=now() where id=own;
    raise exception 'created_at must not be writable';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Anonymous visitors cannot write.
reset role;
set local role anon;
do $$
begin
  begin
    update public.restaurants set city='Anon' where id='ad500000-0000-4000-8000-000000000010';
    raise exception 'anon must be denied';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
rollback;
