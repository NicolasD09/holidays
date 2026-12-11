-- Sprint 8 · Migration 10 — publication temps réel (tâche 6.1, doc 04 §4.5).
--
-- Absentes, et ça doit le rester :
--   · `budget_answers` : aucun événement sur un montant (ADR-006) ;
--   · `trips` : une réponse budget met à jour `trips.last_activity_at`, le
--     publier signalerait donc l'activité budget ;
--   · `categories` : rien ne le demande.
--
-- Pas de `replica identity full` : un DELETE ne doit transporter que la clé
-- primaire, puisque Supabase ne sait pas le filtrer.

-- Supabase crée cette publication d'office ; un Postgres nu (tests locaux) non.
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;

alter publication supabase_realtime
  add table votes, options, availabilities, participants, decisions;
