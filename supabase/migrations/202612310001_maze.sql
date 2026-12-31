begin;
create schema maze;
revoke all on schema maze from public, anon, authenticated;

create table maze.player_profiles(
  uid uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check(length(display_name) between 1 and 18),
  created_at timestamptz not null default now()
);
create table maze.rooms(
  topic_id uuid not null default gen_random_uuid() unique,
  id uuid primary key default gen_random_uuid(),
  code text unique not null check(code ~ '^[A-F0-9]{8}$'),
  version bigint not null default 0,
  tick_ms bigint not null, projected_ms bigint not null default 0,
  state jsonb not null check(jsonb_array_length(state->'players')<=4),
  expires_at timestamptz not null default now()+interval '24 hours'
);
create index rooms_expiry on maze.rooms(expires_at);
create table maze.room_members(
  room_id uuid references maze.rooms on delete cascade,
  uid uuid references maze.player_profiles on delete cascade,
  seat smallint not null check(seat between 0 and 3),
  primary key(room_id,uid), unique(room_id,seat)
);
create index member_uid on maze.room_members(uid);
create table maze.player_sessions(
  room_id uuid, uid uuid, session_id uuid not null unique,
  seq bigint not null default 0, last_ms bigint not null, pending jsonb not null default '[]',
  primary key(room_id,uid),foreign key(room_id,uid) references maze.room_members on delete cascade
);
create table maze.player_inventory(
  room_id uuid,uid uuid,gold int not null check(gold>=0),keys jsonb not null,found jsonb not null,
  primary key(room_id,uid),foreign key(room_id,uid) references maze.room_members on delete cascade
);
create table maze.world_states(
  room_id uuid references maze.rooms on delete cascade,world smallint check(world between 0 and 4),
  phase text not null, seals jsonb not null, drops jsonb not null,
  primary key(room_id,world)
);
create table maze.mission_progress(
  room_id uuid,uid uuid,world smallint check(world between 0 and 4),progress int not null check(progress>=0),
  crossed boolean not null,primary key(room_id,uid,world),
  foreign key(room_id,uid) references maze.room_members on delete cascade
);
create table maze.enemy_checkpoints(
  room_id uuid,world smallint,slot int,guardian boolean not null,actor jsonb not null,
  primary key(room_id,world,slot),foreign key(room_id,world) references maze.world_states on delete cascade
);
create table maze.treasure_collection(
  room_id uuid,world smallint,chest int,claimed_at timestamptz default now(),
  primary key(room_id,world,chest),foreign key(room_id,world) references maze.world_states on delete cascade
);
create table maze.player_statistics(
  uid uuid primary key references maze.player_profiles on delete cascade,
  escapes int not null default 0, best_gold int not null default 0
);
create table maze.leaderboards(
  room_id uuid,uid uuid references maze.player_profiles on delete cascade,
  gold int not null check(gold>=0),finished_at timestamptz not null default now(),primary key(room_id,uid)
);
create index top_gold on maze.leaderboards(gold desc,finished_at);
create index scores_by_user on maze.leaderboards(uid);
create table maze.rate_limits(
  uid uuid references auth.users on delete cascade,kind text,window_start bigint,requests int not null,
  primary key(uid,kind)
);
-- No client table privileges. Only the backend and the membership predicate can read state.
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname='maze' loop
    execute format('alter table maze.%I enable row level security',t.tablename);
  end loop;
end $$;
create function maze.allowed(topic text) returns boolean language sql stable security definer
set search_path='' as $$
  select exists(select 1 from maze.room_members m join maze.rooms r on r.id=m.room_id
    where m.uid=(select auth.uid()) and r.expires_at>now() and topic='maze:'||r.topic_id::text)
$$;
revoke all on function maze.allowed(text) from public;
grant usage on schema maze to authenticated;
grant execute on function maze.allowed(text) to authenticated;
-- Supabase owns realtime.messages and already enables RLS. Only manage policies.
create policy maze_read on realtime.messages for select to authenticated
  using(extension in ('broadcast','presence') and maze.allowed((select realtime.topic())));
create policy maze_presence on realtime.messages for insert to authenticated
  with check(extension='presence' and maze.allowed((select realtime.topic())));
-- Also constrain permissive policies from other apps on the same project.
create policy maze_read_guard on realtime.messages as restrictive for select to public
  using((select realtime.topic()) not like 'maze:%' or maze.allowed((select realtime.topic())));
create policy maze_send_guard on realtime.messages as restrictive for insert to public
  with check((select realtime.topic()) not like 'maze:%' or (extension='presence' and maze.allowed((select realtime.topic()))));
commit;
