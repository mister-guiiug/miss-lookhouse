-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║ Miss LookHouse — la date de dernier changement dit vrai (0023).        ║
-- ║                                                                        ║
-- ║ La collecte réécrit l'annonce entière par un upsert, avec l'heure du   ║
-- ║ passage dans `last_seen_at` ET `last_changed_at`. La base ne laisse    ║
-- ║ avancer la seconde que si le contenu ou le statut a changé.            ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create extension if not exists pgtap with schema extensions;

set search_path to public, extensions;

begin;

select plan(7);

insert into auth.users (id, email)
values ('66666666-6666-6666-6666-666666666666', 'fraicheur@example.test');

-- Un passage, écrit comme `collect.ts` l'écrit : un upsert sur `id`.
create function lh_t_passage(
  p_heure int, p_hash text, p_status listing_status_src default 'active'
) returns void language sql as $fn$
  insert into listings
    (id, user_id, source_id, external_id, fingerprint, source_status,
     last_seen_at, last_changed_at)
  values ('dddd2222-0000-4000-8000-000000000001',
          '66666666-6666-6666-6666-666666666666', 'import_generique', 'd-1',
          p_hash, p_status,
          timestamptz '2026-12-28 00:00+00' + make_interval(hours => p_heure),
          timestamptz '2026-12-28 00:00+00' + make_interval(hours => p_heure))
  on conflict (id) do update set
    fingerprint = excluded.fingerprint,
    source_status = excluded.source_status,
    last_seen_at = excluded.last_seen_at,
    last_changed_at = excluded.last_changed_at;
$fn$;

create function lh_t_heure(p_col text) returns int language plpgsql as $fn$
declare h int;
begin
  execute format(
    'select extract(hour from %I at time zone ''UTC'')::int from listings
      where id = ''dddd2222-0000-4000-8000-000000000001''', p_col) into h;
  return h;
end $fn$;

select lh_t_passage(1, 'aaa');
select is(lh_t_heure('last_changed_at'), 1, 'une annonce neuve porte l''heure de sa découverte');

select lh_t_passage(2, 'aaa');
select is(lh_t_heure('last_changed_at'), 1, 'revue sans changement, sa date de changement ne bouge pas');
select is(lh_t_heure('last_seen_at'), 2, 'mais sa date de dernière vue avance');

select lh_t_passage(3, 'bbb');
select is(lh_t_heure('last_changed_at'), 3, 'un contenu différent avance la date');

select lh_t_passage(4, 'bbb', 'removed');
select is(lh_t_heure('last_changed_at'), 4, 'un nouveau statut aussi');

select lh_t_passage(5, 'bbb', 'removed');
select is(lh_t_heure('last_changed_at'), 4, 'puis elle se fige de nouveau');

update listings set last_changed_at = timestamptz '2026-12-28 02:00+00'
 where id = 'dddd2222-0000-4000-8000-000000000001';
select is(lh_t_heure('last_changed_at'), 2, 'une correction à la main reste possible');

select * from finish();

rollback;
