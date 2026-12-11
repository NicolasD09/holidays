-- Sprint 9 · Migration 13 — purge des sondages abandonnés (tâche 7.5).
-- Réf. doc 03 §3.11, doc 02 RM-12.
--
-- Sans activité depuis 180 jours : archivé (le lien mène à la page « lien
-- invalide »). Archivé et sans activité depuis 365 jours : supprimé, avec tout
-- ce qui s'y rattache. La suppression est définitive.

create or replace function app_purge_stale_trips()
returns void language plpgsql security definer set search_path = public as $$
begin
  update trips set status = 'archived'
   where status in ('open', 'closed')
     and last_activity_at < now() - interval '180 days';

  delete from trips
   where status = 'archived'
     and last_activity_at < now() - interval '365 days';
end;
$$;

-- Réservée à la tâche planifiée : aucun navigateur ne l'appelle.
revoke all on function app_purge_stale_trips() from public, anon, authenticated;

-- Tous les jours à 4 h. Un Postgres nu (tests locaux) n'a pas `pg_cron` :
-- la fonction existe alors sans être planifiée.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'archive-stale-trips',
      '0 4 * * *',
      'select public.app_purge_stale_trips()'
    );
  end if;
end $$;
