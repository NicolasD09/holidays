-- Sprint 8 · Migration 12 — administration des participants (tâche 6.6).
--
-- Trois RPC réservées à l'organisateur : renommer, supprimer, fusionner un
-- doublon. Et deux écritures directes fermées sur `participants`.

-- ───────────────────────────────────────────── passer les gardes, une fois
--
-- Supprimer ou fusionner quelqu'un touche ses votes, y compris dans des
-- catégories clôturées, que les déclencheurs protègent. Les deux RPC posent
-- `app.participant_admin = 'on'` pour la durée de leur transaction ; un client
-- ne peut pas le faire lui-même, `set_config` n'est pas exposé par l'API.
-- Les décisions déjà prises ne sont pas recalculées.

create or replace function app_guard_closed_category()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_category uuid;
  v_status category_status;
begin
  if current_setting('app.participant_admin', true) = 'on' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    v_category := old.category_id;
  else
    v_category := new.category_id;
  end if;

  select status into v_status from categories where id = v_category;
  if v_status = 'closed' then
    raise exception 'category_closed';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- Même exception pour le choix unique et le plafond : une fusion déplace des
-- votes déjà exprimés. Si le mode ou le plafond a changé depuis, ces
-- déclencheurs feraient échouer la fusion ou supprimeraient des votes.
drop trigger votes_single_choice on votes;
create trigger votes_single_choice
  before insert or update on votes
  for each row
  when (current_setting('app.participant_admin', true) is distinct from 'on')
  execute function app_enforce_single_choice();

drop trigger votes_max_choices on votes;
create trigger votes_max_choices
  before insert or update on votes
  for each row
  when (current_setting('app.participant_admin', true) is distinct from 'on')
  execute function app_enforce_max_choices();

-- ───────────────────────────────────────────── contrôle commun

-- La fiche visée, si l'appelant organise son sondage.
create or replace function app_admin_target(p_participant uuid)
returns participants language plpgsql security definer set search_path = public as $$
declare
  v_row participants;
begin
  select * into v_row from participants where id = p_participant;
  if not found then
    raise exception 'participant_not_found';
  end if;
  if not app_is_organizer(v_row.trip_id) then
    raise exception 'not_organizer';
  end if;
  return v_row;
end;
$$;

-- ───────────────────────────────────────────── renommer

create or replace function app_rename_participant(p_participant uuid, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
begin
  perform app_admin_target(p_participant);

  if char_length(v_name) not between 1 and 40 then
    raise exception 'invalid_display_name';
  end if;

  begin
    update participants set display_name = v_name where id = p_participant;
  exception when unique_violation then
    raise exception 'name_taken';
  end;
end;
$$;

-- ───────────────────────────────────────────── supprimer
--
-- Votes, disponibilités et budget partent en cascade ; propositions et
-- commentaires restent, sans auteur (RM-07).

create or replace function app_remove_participant(p_participant uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_target participants;
begin
  v_target := app_admin_target(p_participant);
  if v_target.is_organizer then
    raise exception 'cannot_remove_organizer';
  end if;

  perform set_config('app.participant_admin', 'on', true);
  delete from participants where id = p_participant;
  perform set_config('app.participant_admin', 'off', true);
end;
$$;

-- ───────────────────────────────────────────── fusionner
--
-- La fiche gardée (`p_target`) gagne tous les conflits. `auth_uid` n'est
-- jamais transféré : l'appareil du doublon retombe sur l'écran d'adhésion.
--
-- `budget_answers` n'est **jamais** déplacé : sinon l'organisateur pourrait
-- fusionner quelqu'un dans sa propre fiche et lire son montant (ADR-006). La
-- réponse du doublon disparaît avec lui.

create or replace function app_merge_participants(p_source uuid, p_target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_source participants;
  v_target participants;
begin
  v_source := app_admin_target(p_source);
  v_target := app_admin_target(p_target);
  if p_source = p_target
     or v_source.trip_id <> v_target.trip_id
     or v_source.is_organizer then
    raise exception 'invalid_merge';
  end if;

  perform set_config('app.participant_admin', 'on', true);

  -- Approbation : conflit par proposition. Choix unique ou multiple : par
  -- catégorie, pour ne pas dépasser le nombre de choix. Le `not exists` voit
  -- l'état d'avant l'ordre, donc tous les choix d'une catégorie passent
  -- ensemble ou pas du tout.
  update votes v set participant_id = p_target
  from categories c
  where v.participant_id = p_source
    and c.id = v.category_id
    and not exists (
      select 1 from votes kept
      where kept.participant_id = p_target
        and case
              when c.vote_mode = 'approval' then kept.option_id = v.option_id
              else kept.category_id = v.category_id
            end
    );

  update availabilities a set participant_id = p_target
  where a.participant_id = p_source
    and not exists (
      select 1 from availabilities kept
      where kept.participant_id = p_target
        and kept.category_id = a.category_id
        and kept.day = a.day
    );

  update options set created_by = p_target where created_by = p_source;
  update comments set participant_id = p_target where participant_id = p_source;

  -- Ce qui reste (conflits, budget) part avec la fiche.
  delete from participants where id = p_source;

  perform set_config('app.participant_admin', 'off', true);
end;
$$;

revoke all on function app_admin_target(uuid) from public, anon, authenticated;
revoke all on function app_rename_participant(uuid, text) from public, anon;
revoke all on function app_remove_participant(uuid) from public, anon;
revoke all on function app_merge_participants(uuid, uuid) from public, anon;
grant execute on function app_rename_participant(uuid, text) to authenticated;
grant execute on function app_remove_participant(uuid) to authenticated;
grant execute on function app_merge_participants(uuid, uuid) to authenticated;

-- ───────────────────────────────────────────── écritures directes fermées
--
-- Toute suppression passe par la RPC. Et un participant ne réécrit plus son
-- `trip_id` ni son `is_organizer` : seules les colonnes d'affichage restent.
revoke delete on table participants from authenticated;
revoke update on table participants from authenticated;
grant update (display_name, avatar_emoji, avatar_color) on table participants to authenticated;
