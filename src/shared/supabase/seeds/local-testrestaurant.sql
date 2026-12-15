-- Nur für das LOKALE Supabase (npm run supabase -- start). Nie auf makroklar-dev einspielen.
-- Legt ein Testkonto, das Restaurant „Trattoria Testa“ und veröffentlichte Gerichte für die Gastansicht an.
-- Zutaten sind manuell eingegeben (lokal gibt es keinen BLS-Katalog). Läuft mehrfach: löscht vorher die alten Testdaten.
--
-- Einspielen:
--   Get-Content src/shared/supabase/seeds/local-testrestaurant.sql -Raw | docker exec -i supabase_db_makroklar psql -U postgres -v ON_ERROR_STOP=1
--
-- Login (lokal): test@makroklar.test / OOqSonVsYbZO
-- Speisekarte:   http://localhost:3000/restaurant/7e570000-0000-4000-8000-000000000001
begin;

-- Aufräumen (Reihenfolge wegen restaurant_members → auth.users ON DELETE RESTRICT)
delete from public.restaurants where id = '7e570000-0000-4000-8000-000000000001';
delete from auth.users where id = '7e570000-0000-4000-8000-0000000000aa';

-- Testkonto, E-Mail bereits bestätigt
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '7e570000-0000-4000-8000-0000000000aa', 'authenticated', 'authenticated',
  'test@makroklar.test', extensions.crypt('OOqSonVsYbZO', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"restaurant_name":"Trattoria Testa"}', now(), now(), '', '', '', '');
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), '7e570000-0000-4000-8000-0000000000aa', '7e570000-0000-4000-8000-0000000000aa', 'email',
  '{"sub":"7e570000-0000-4000-8000-0000000000aa","email":"test@makroklar.test","email_verified":true}', now(), now(), now());

insert into public.profiles (id) values ('7e570000-0000-4000-8000-0000000000aa') on conflict do nothing;

insert into public.restaurants (id, name, occupancy) values
  ('7e570000-0000-4000-8000-000000000001', 'Trattoria Testa', 'hoch');
insert into public.restaurant_members (restaurant_id, user_id) values
  ('7e570000-0000-4000-8000-000000000001', '7e570000-0000-4000-8000-0000000000aa');

-- Zutaten, Nährwerte pro 100 g (gerundete Richtwerte)
insert into public.restaurant_ingredients (id, restaurant_id, name, source_kind, client_key, source_data) values
  ('7e570000-0000-4000-8000-000000000101','7e570000-0000-4000-8000-000000000001','Pizzateig','manual','t-teig','{"basis":"100g","preparation":"prepared","energyKcal":250,"proteinG":8,"fatG":2,"carbohydrateG":48}'),
  ('7e570000-0000-4000-8000-000000000102','7e570000-0000-4000-8000-000000000001','Mozzarella','manual','t-mozza','{"basis":"100g","preparation":"prepared","energyKcal":250,"proteinG":18,"fatG":20,"carbohydrateG":1}'),
  ('7e570000-0000-4000-8000-000000000103','7e570000-0000-4000-8000-000000000001','Tomaten','manual','t-tomate','{"basis":"100g","preparation":"prepared","energyKcal":20,"proteinG":1,"fatG":0.2,"carbohydrateG":3}'),
  ('7e570000-0000-4000-8000-000000000104','7e570000-0000-4000-8000-000000000001','Spaghetti, gekocht','manual','t-spaghetti','{"basis":"100g","preparation":"prepared","energyKcal":150,"proteinG":5,"fatG":1,"carbohydrateG":30}'),
  ('7e570000-0000-4000-8000-000000000105','7e570000-0000-4000-8000-000000000001','Rinderhack','manual','t-hack','{"basis":"100g","preparation":"prepared","energyKcal":220,"proteinG":20,"fatG":15,"carbohydrateG":0}'),
  ('7e570000-0000-4000-8000-000000000106','7e570000-0000-4000-8000-000000000001','Salami','manual','t-salami','{"basis":"100g","preparation":"prepared","energyKcal":380,"proteinG":20,"fatG":33,"carbohydrateG":1}'),
  ('7e570000-0000-4000-8000-000000000107','7e570000-0000-4000-8000-000000000001','Romanasalat','manual','t-salat','{"basis":"100g","preparation":"prepared","energyKcal":17,"proteinG":1.2,"fatG":0.3,"carbohydrateG":2}'),
  ('7e570000-0000-4000-8000-000000000108','7e570000-0000-4000-8000-000000000001','Olivenöl','manual','t-oel','{"basis":"100g","preparation":"prepared","energyKcal":900,"proteinG":0,"fatG":100,"carbohydrateG":0}'),
  ('7e570000-0000-4000-8000-000000000109','7e570000-0000-4000-8000-000000000001','Parmesan','manual','t-parmesan','{"basis":"100g","preparation":"prepared","energyKcal":390,"proteinG":35,"fatG":28,"carbohydrateG":0}'),
  ('7e570000-0000-4000-8000-000000000110','7e570000-0000-4000-8000-000000000001','Mascarpone','manual','t-mascarpone','{"basis":"100g","preparation":"prepared","energyKcal":430,"proteinG":5,"fatG":44,"carbohydrateG":4}'),
  ('7e570000-0000-4000-8000-000000000111','7e570000-0000-4000-8000-000000000001','Löffelbiskuit','manual','t-biskuit','{"basis":"100g","preparation":"prepared","energyKcal":390,"proteinG":8,"fatG":4,"carbohydrateG":80}'),
  ('7e570000-0000-4000-8000-000000000112','7e570000-0000-4000-8000-000000000001','Zitronenlimonade','manual','t-limo','{"basis":"100g","preparation":"prepared","energyKcal":40,"proteinG":0,"fatG":0,"carbohydrateG":10}'),
  ('7e570000-0000-4000-8000-000000000113','7e570000-0000-4000-8000-000000000001','Ciabatta','manual','t-ciabatta','{"basis":"100g","preparation":"prepared","energyKcal":270,"proteinG":9,"fatG":3,"carbohydrateG":52}');

-- Basis: Tomatensoße (500 g)
insert into public.basis_recipes (id, restaurant_id, name, output_quantity, output_unit) values
  ('7e570000-0000-4000-8000-000000000150','7e570000-0000-4000-8000-000000000001','Tomatensoße',500,'g');
insert into public.basis_recipe_ingredients (restaurant_id, basis_recipe_id, ingredient_id, quantity, unit) values
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000150','7e570000-0000-4000-8000-000000000103',480,'g'),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000150','7e570000-0000-4000-8000-000000000108',20,'g');

-- Gerichte (veröffentlicht wird unten, nachdem die Rezepte stehen)
insert into public.dishes (id, restaurant_id, name, servings, manual_price, category, prep_minutes, allergens, description) values
  ('7e570000-0000-4000-8000-000000000201','7e570000-0000-4000-8000-000000000001','Bruschetta',1,6.5,'Vorspeise',10,array['gluten'],'Geröstetes Ciabatta mit Tomaten und Olivenöl'),
  ('7e570000-0000-4000-8000-000000000202','7e570000-0000-4000-8000-000000000001','Insalata Romana',1,8.9,'Salate',10,array['milk'],null),
  ('7e570000-0000-4000-8000-000000000203','7e570000-0000-4000-8000-000000000001','Pizza Margherita',1,11.5,'Hauptspeise',15,array['gluten','milk'],'Tomatensoße, Mozzarella, Basilikum'),
  ('7e570000-0000-4000-8000-000000000204','7e570000-0000-4000-8000-000000000001','Pizza Salami',1,12.9,'Hauptspeise',15,array['gluten','milk'],null),
  ('7e570000-0000-4000-8000-000000000205','7e570000-0000-4000-8000-000000000001','Spaghetti Bolognese',1,13.5,'Hauptspeise',20,array['gluten','celery'],null),
  ('7e570000-0000-4000-8000-000000000206','7e570000-0000-4000-8000-000000000001','Tiramisu',1,6.9,'Dessert',5,array['gluten','eggs','milk'],null),
  ('7e570000-0000-4000-8000-000000000207','7e570000-0000-4000-8000-000000000001','Limonata',1,3.9,'Getränke',null,'{}',null),
  ('7e570000-0000-4000-8000-000000000208','7e570000-0000-4000-8000-000000000001','Pizza groß zum Teilen',2,null,null,25,array['gluten','milk'],null),
  -- nicht veröffentlicht: darf auf der Speisekarte NICHT erscheinen
  ('7e570000-0000-4000-8000-000000000209','7e570000-0000-4000-8000-000000000001','Geheimrezept (Entwurf)',1,9.9,'Hauptspeise',null,'{}',null);

insert into public.dish_ingredients (restaurant_id, dish_id, ingredient_id, quantity_g) values
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000201','7e570000-0000-4000-8000-000000000113',80),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000201','7e570000-0000-4000-8000-000000000103',100),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000201','7e570000-0000-4000-8000-000000000108',10),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000202','7e570000-0000-4000-8000-000000000107',150),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000202','7e570000-0000-4000-8000-000000000109',20),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000202','7e570000-0000-4000-8000-000000000108',15),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000203','7e570000-0000-4000-8000-000000000101',250),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000203','7e570000-0000-4000-8000-000000000102',100),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000204','7e570000-0000-4000-8000-000000000101',250),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000204','7e570000-0000-4000-8000-000000000102',90),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000204','7e570000-0000-4000-8000-000000000106',50),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000205','7e570000-0000-4000-8000-000000000104',250),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000205','7e570000-0000-4000-8000-000000000105',120),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000205','7e570000-0000-4000-8000-000000000109',10),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000206','7e570000-0000-4000-8000-000000000110',80),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000206','7e570000-0000-4000-8000-000000000111',40),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000207','7e570000-0000-4000-8000-000000000112',330),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000208','7e570000-0000-4000-8000-000000000101',450),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000208','7e570000-0000-4000-8000-000000000102',180),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000209','7e570000-0000-4000-8000-000000000101',200);
insert into public.dish_basis_recipes (restaurant_id, dish_id, basis_recipe_id, quantity, unit) values
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000203','7e570000-0000-4000-8000-000000000150',80,'g'),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000204','7e570000-0000-4000-8000-000000000150',80,'g'),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000205','7e570000-0000-4000-8000-000000000150',150,'g'),
  ('7e570000-0000-4000-8000-000000000001','7e570000-0000-4000-8000-000000000208','7e570000-0000-4000-8000-000000000150',150,'g');

-- Rezept und Allergene bestätigen, veröffentlichen (alle außer dem Entwurf)
update public.dishes set
  recipe_confirmed_at = now(), recipe_confirmed_by = '7e570000-0000-4000-8000-0000000000aa',
  allergens_confirmed_at = now(), allergens_confirmed_by = '7e570000-0000-4000-8000-0000000000aa',
  published_at = now(), published_by = '7e570000-0000-4000-8000-0000000000aa'
where restaurant_id = '7e570000-0000-4000-8000-000000000001'
  and id <> '7e570000-0000-4000-8000-000000000209';

commit;
