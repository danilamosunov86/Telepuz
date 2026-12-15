-- Apply only after the owner enables MAX. No client table access.
create table public.max_publications(
  id uuid primary key default gen_random_uuid(),
  request_key text unique not null,
  body text not null,
  has_photo boolean not null,
  status text not null default 'pending' check(status in ('sent','pending','unknown','failed')),
  max_message_id text,
  created_at timestamptz not null default now()
);
alter table public.max_publications enable row level security;
revoke all on public.max_publications from public,anon,authenticated;
grant select,insert,update on public.max_publications to service_role;
