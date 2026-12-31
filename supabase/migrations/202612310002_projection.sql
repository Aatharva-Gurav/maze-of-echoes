begin;
create function maze.project(r uuid, doc jsonb) returns void language plpgsql set search_path='' as $$
declare p jsonb; w jsonb; u uuid; i int; g int;
begin
  for w in select value from jsonb_array_elements(doc->'worlds') loop
    i=(w->>'index')::int;
    insert into maze.world_states values(r,i,w->>'phase',w->'seals',w->'drops')
      on conflict(room_id,world) do update set phase=excluded.phase,seals=excluded.seals,drops=excluded.drops;
    delete from maze.enemy_checkpoints where room_id=r and world=i;
    insert into maze.enemy_checkpoints
      select r,i,n,coalesce((v->>'warden')::boolean,false),v
      from jsonb_array_elements(w->'mobs') with ordinality as a(v,n);
    insert into maze.treasure_collection(room_id,world,chest)
      select r,i,n-1 from jsonb_array_elements(w->'chests') with ordinality as a(v,n)
      where (v->>0)::boolean on conflict do nothing;
  end loop;
  for p in select value from jsonb_array_elements(doc->'players') loop
    u=(p->>'id')::uuid;
    if not exists(select 1 from maze.room_members where room_id=r and uid=u) then continue; end if;
    g=(p->>'loot')::int;
    insert into maze.player_inventory values(r,u,g,coalesce(p->'keys','[]'),coalesce(p->'found','[]'))
      on conflict(room_id,uid) do update set gold=g,keys=excluded.keys,found=excluded.found;
    if p ? 'index' then
      insert into maze.mission_progress values(r,u,(p->>'index')::int,(p->>'progress')::int,(p->>'crossed')::boolean)
        on conflict(room_id,uid,world) do update set progress=excluded.progress,crossed=excluded.crossed;
    end if;
    if (p->>'done')::boolean then
      insert into maze.leaderboards(room_id,uid,gold) values(r,u,g) on conflict do nothing;
      if found then
        insert into maze.player_statistics values(u,1,g) on conflict(uid) do update
          set escapes=maze.player_statistics.escapes+1,best_gold=greatest(g,maze.player_statistics.best_gold);
      end if;
    end if;
  end loop;
end $$;
revoke all on function maze.project(uuid,jsonb) from public;
commit;
