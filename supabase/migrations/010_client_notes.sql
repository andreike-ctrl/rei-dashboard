begin;

create table public.client_notes (
  id uuid primary key default gen_random_uuid(),
  client_id integer not null references public.clients(client_id),
  body text not null check (char_length(body) <= 4000 and body ~ '[^[:space:]]'),
  author_id uuid not null default auth.uid(),
  author_email text not null default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now()
);

create index client_notes_history on public.client_notes (client_id, created_at desc, id);
alter table public.client_notes enable row level security;
revoke all on public.client_notes from public, anon, authenticated;
grant select, insert (client_id, body) on public.client_notes to authenticated;

create policy read_team_notes on public.client_notes for select to authenticated
  using ((select auth.uid()) is not null);
create policy add_team_notes on public.client_notes for insert to authenticated
  with check (author_id = (select auth.uid()));

commit;
