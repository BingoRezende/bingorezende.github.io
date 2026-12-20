-- Bingo caller sync schema.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.games (
  word       text primary key,
  history    jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- The word password IS the access key; anyone who knows it can read/write.
alter table public.games enable row level security;

drop policy if exists "games anon select" on public.games;
create policy "games anon select" on public.games
  for select to anon using (true);

drop policy if exists "games anon insert" on public.games;
create policy "games anon insert" on public.games
  for insert to anon with check (true);

drop policy if exists "games anon update" on public.games;
create policy "games anon update" on public.games
  for update to anon using (true);

-- Full row images for realtime UPDATE/DELETE payloads.
alter table public.games replica identity full;

-- Broadcast row changes to realtime subscribers.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'games'
  ) then
    alter publication supabase_realtime add table public.games;
  end if;
end $$;