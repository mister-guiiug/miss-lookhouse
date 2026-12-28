-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║ Miss LookHouse — une version seulement quand l'annonce change (0022).  ║
-- ║                                                                        ║
-- ║ La collecte propose une version par annonce à chaque passage. La base  ║
-- ║ écarte celle qui répète la dernière enregistrée, et garde tout le      ║
-- ║ reste, y compris un retour à un état antérieur.                        ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create extension if not exists pgtap with schema extensions;

set search_path to public, extensions;

begin;

select plan(9);

insert into auth.users (id, email)
values ('55555555-5555-5555-5555-555555555555', 'versions@example.test');

insert into listings (id, user_id, source_id, external_id, title)
values
  ('cccc2222-0000-4000-8000-000000000001',
   '55555555-5555-5555-5555-555555555555', 'import_generique', 'v-1', 'T3'),
  ('cccc2222-0000-4000-8000-000000000002',
   '55555555-5555-5555-5555-555555555555', 'import_generique', 'v-2', 'T2');

-- Un passage de collecte : une version proposée, à la minute donnée.
create function lh_t_passage(
  p_minute int, p_hash text, p_price numeric,
  p_status listing_status_src default 'active', p_medias int default 0,
  p_listing uuid default 'cccc2222-0000-4000-8000-000000000001'
) returns void language sql as $fn$
  insert into listing_versions
    (user_id, listing_id, captured_at, price, content_hash, source_status, media_count)
  values ('55555555-5555-5555-5555-555555555555', p_listing,
          timestamptz '2026-12-28 10:00+00' + make_interval(mins => p_minute),
          p_price, p_hash, p_status, p_medias);
$fn$;

create function lh_t_nb(p_listing uuid default 'cccc2222-0000-4000-8000-000000000001')
returns int language sql as $fn$
  select count(*)::int from listing_versions where listing_id = p_listing;
$fn$;

select lh_t_passage(0, 'aaa', 120000);
select is(lh_t_nb(), 1, 'la première version est gardée');

select lh_t_passage(60, 'aaa', 120000);
select is(lh_t_nb(), 1, 'une version identique à la dernière est écartée');

select lh_t_passage(120, 'bbb', 115000);
select is(lh_t_nb(), 2, 'une version au contenu différent est gardée');

select lh_t_passage(180, 'aaa', 120000);
select is(lh_t_nb(), 3, 'un retour à un état antérieur est un changement');

select lh_t_passage(240, 'aaa', 120000, 'active', 4);
select is(lh_t_nb(), 4, 'de nouvelles photos sont un changement');

select lh_t_passage(300, 'aaa', 120000, 'removed', 4);
select is(lh_t_nb(), 5, 'un nouveau statut de la source est un changement');

select lh_t_passage(360, null, 120000);
select lh_t_passage(420, null, 120000);
select is(lh_t_nb(), 7, 'une version sans empreinte est toujours gardée');

select lh_t_passage(0, 'aaa', 120000, 'active', 0, 'cccc2222-0000-4000-8000-000000000002');
select is(
  lh_t_nb('cccc2222-0000-4000-8000-000000000002'), 1,
  'la comparaison se fait par annonce, pas entre annonces'
);

select results_eq(
  $$ select price from listing_price_history
      where listing_id = 'cccc2222-0000-4000-8000-000000000001'
      order by observed_at $$,
  $$ values (120000::numeric(12,2)), (115000), (120000) $$,
  'l''historique de prix garde chaque changement'
);

select * from finish();

rollback;
