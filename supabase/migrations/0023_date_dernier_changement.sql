-- Miss LookHouse — 0023 — la date de dernier changement dit vrai.
--
-- LE DÉFAUT CORRIGÉ. À chaque passage, la collecte réécrit toute l'annonce,
-- `last_changed_at` compris. Une annonce inchangée depuis un mois paraissait
-- donc modifiée dans l'heure : l'application s'en sert pour la fraîcheur,
-- pour « il y a … » et pour le tri de la liste et du tableau de bord.
-- Relevé le 28/12/2026, dès les premières collectes réelles.
--
-- LA RÈGLE est celle du mode local (`useAppStore.ts`) : la date ne bouge que
-- si l'empreinte de contenu change (prix, surface, pièces, titre,
-- description). S'y ajoute le statut de la source, comme en 0022.
--
-- POURQUOI EN BASE. La collecte écrit par lots, avec les mêmes colonnes pour
-- toutes les lignes : elle ne peut pas omettre la date pour certaines
-- seulement. Et rien n'est à redéployer.
--
-- Seul un passage est visé, c'est-à-dire une mise à jour qui avance aussi
-- `last_seen_at`. Corriger une date à la main reste possible.
--
-- Les dates déjà écrasées ne sont pas reconstruites : elles restent à celle du
-- dernier passage d'avant cette migration, et cessent d'avancer.
--
-- Rejouable sans effet de bord.

create or replace function public.lh_keep_last_changed_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.last_seen_at is distinct from old.last_seen_at
    and new.fingerprint is not distinct from old.fingerprint
    and new.source_status is not distinct from old.source_status
  then
    new.last_changed_at := old.last_changed_at;
  end if;
  return new;
end $$;

drop trigger if exists listings_keep_last_changed_at on public.listings;
create trigger listings_keep_last_changed_at
  before update on public.listings
  for each row execute function public.lh_keep_last_changed_at();
