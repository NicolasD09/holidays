-- Sprint 8 · Migration 11 — commentaires par proposition (tâche 6.4).
-- Réf. doc 03 §3.4 et §3.6.
--
-- Le `category_id` nullable du doc 03 n'est pas créé : rien ne s'en sert.
-- Les commentaires restent ouverts sur une catégorie clôturée : on peut
-- toujours en parler après avoir tranché.

create table comments (
  id             uuid primary key default gen_random_uuid(),
  trip_id        uuid not null references trips (id) on delete cascade,
  option_id      uuid not null references options (id) on delete cascade,
  -- `null` = « Ancien participant » : le propos reste (RM-07).
  participant_id uuid references participants (id) on delete set null,
  body           text not null check (char_length(body) between 1 and 1000),
  created_at     timestamptz not null default now()
);

create index comments_trip_idx on comments (trip_id, created_at);

alter table comments enable row level security;

create policy comments_select on comments for select
  using (app_is_participant(trip_id));

create policy comments_insert on comments for insert with check (
  participant_id = app_current_participant(trip_id)
  and exists (
    select 1 from options o
    where o.id = option_id and o.trip_id = comments.trip_id
  )
);

create policy comments_delete on comments for delete using (
  participant_id = app_current_participant(trip_id) or app_is_organizer(trip_id)
);

-- Pas d'`update` : un commentaire se supprime, il ne se réécrit pas.
revoke all on table comments from anon, authenticated;
grant select, insert, delete on table comments to authenticated;

create trigger comments_touch_activity
  after insert or update or delete on comments
  for each row execute function app_touch_last_activity();

alter publication supabase_realtime add table comments;
