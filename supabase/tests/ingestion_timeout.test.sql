-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║ Miss LookHouse — la base attend la fin de la collecte (0021).          ║
-- ║                                                                        ║
-- ║ Sans délai explicite, pg_net raccroche au bout de 5 s, et une collecte ║
-- ║ réelle en prend davantage. On lit la requête que la fonction met en    ║
-- ║ file : le `rollback` final l'annule, rien ne part sur le réseau.       ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create extension if not exists pgtap with schema extensions;

set search_path to public, extensions;

begin;

select plan(3);

select vault.create_secret('https://ingest.test/ingest-run', 'lh_ingest_url');
select vault.create_secret('jeton-de-test', 'lh_ingest_token');

select lives_ok(
  'select public.lh_trigger_ingestion()',
  'le déclencheur s''exécute avec ses deux secrets'
);

select is(
  (select count(*)::int from net.http_request_queue
    where url = 'https://ingest.test/ingest-run'),
  1,
  'il met une seule requête en file, vers l''URL du coffre'
);

select is(
  (select timeout_milliseconds from net.http_request_queue
    where url = 'https://ingest.test/ingest-run'),
  60000,
  'elle attend la réponse 60 s, et non les 5 s par défaut de pg_net'
);

select * from finish();

rollback;
