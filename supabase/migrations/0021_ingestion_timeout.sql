-- Miss LookHouse — 0021 — la base attend la fin de la collecte.
--
-- LE DÉFAUT CORRIGÉ. `lh_trigger_ingestion()` (0004) appelle `ingest-run` par
-- `net.http_post` sans préciser de délai, donc avec celui de pg_net : 5 s.
-- Tant qu'aucun connecteur n'était actif, la fonction répondait bien avant.
-- Avec deux agences, une collecte prend environ 7 s (300 ms entre deux
-- requêtes sortantes, par politesse) : elle va au bout, mais pg_net a déjà
-- raccroché. `net._http_response` porte alors « Timeout of 5000 ms reached »
-- à chaque passage, et une vraie panne ne s'y distinguerait plus. Relevé le
-- 28/12/2026, à la première collecte réelle.
--
-- 60 s : la place d'une collecte à plusieurs agences et de l'appel à `embed`
-- en fin de passage (30 s au plus). Rien d'autre n'emprunte pg_net ici : une
-- attente plus longue ne retarde donc aucun autre envoi.
--
-- `create or replace` garde le propriétaire et les privilèges de 0015 : seuls
-- `postgres` (le cron) et `service_role` peuvent l'exécuter. Le reste du corps
-- est celui de 0004, inchangé.
--
-- Rejouable sans effet de bord.

create or replace function public.lh_trigger_ingestion()
returns void language plpgsql security definer set search_path = public, vault, net as $$
declare
  fn_url text;
  fn_token text;
begin
  select decrypted_secret into fn_url from vault.decrypted_secrets where name = 'lh_ingest_url';
  select decrypted_secret into fn_token from vault.decrypted_secrets where name = 'lh_ingest_token';
  if fn_url is null or fn_token is null then
    raise notice 'lh_trigger_ingestion: secrets manquants (lh_ingest_url / lh_ingest_token) — no-op.';
    return;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || fn_token
    ),
    body := jsonb_build_object('trigger', 'schedule'),
    timeout_milliseconds := 60000
  );
end $$;
