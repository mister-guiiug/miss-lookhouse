-- Miss LookHouse — 0022 — une version d'annonce seulement quand elle change.
--
-- LE DÉFAUT CORRIGÉ. `listing_versions` (0001) est l'historique d'une annonce.
-- La collecte y insérait une ligne par annonce et par passage, même
-- identique à la précédente. À une collecte par heure, 11 annonces donnent
-- plus de 260 lignes par jour, et leur nombre suit celui des agences. Relevé
-- le 28/12/2026 : 22 versions pour 11 annonces inchangées.
--
-- POURQUOI EN BASE, et pas dans la collecte. La collecte écrit l'annonce
-- puis sa version, en deux requêtes. Si elle décidait seule, d'après
-- l'empreinte de l'annonce, une insertion de version échouée ne serait jamais
-- rattrapée : au passage suivant, l'annonce porterait déjà la nouvelle
-- empreinte. Ici on compare à la DERNIÈRE VERSION ENREGISTRÉE : ce qui a
-- manqué est écrit au passage suivant. `lh_record_price_point` (0001) fait
-- déjà de même pour les prix.
--
-- Ce qui compte comme un changement : `content_hash` (prix, surface, pièces,
-- titre, description), le statut de la source, le nombre de chambres et le
-- nombre de médias. Une version sans empreinte est toujours gardée : on ne
-- peut pas la dire identique.
--
-- L'historique de prix n'y perd rien : une version écartée a le même prix que
-- la précédente. Les versions déjà en double restent en place.
--
-- SECURITY INVOKER : la fonction lit sous les droits de celui qui insère.
-- Rejouable sans effet de bord.

create or replace function public.lh_skip_unchanged_version()
returns trigger language plpgsql set search_path = '' as $$
declare
  last_version public.listing_versions%rowtype;
begin
  if new.content_hash is null then return new; end if;

  select * into last_version
    from public.listing_versions v
    where v.listing_id = new.listing_id
    order by v.captured_at desc, v.id desc
    limit 1;

  if found
    and last_version.content_hash = new.content_hash
    and last_version.source_status is not distinct from new.source_status
    and last_version.bedrooms is not distinct from new.bedrooms
    and last_version.media_count is not distinct from new.media_count
  then
    return null; -- la ligne n'est pas insérée, sans erreur pour l'appelant
  end if;
  return new;
end $$;

drop trigger if exists listing_versions_skip_unchanged on public.listing_versions;
create trigger listing_versions_skip_unchanged
  before insert on public.listing_versions
  for each row execute function public.lh_skip_unchanged_version();
