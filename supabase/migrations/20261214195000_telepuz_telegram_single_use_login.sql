create table public.tg_login (
  tg_id bigint primary key,
  alias_id uuid not null unique default gen_random_uuid(),
  code_digest text unique,
  issued_at timestamptz not null default now(),
  msg_id bigint not null
);
alter table public.tg_login enable row level security;
revoke all on public.tg_login from public, anon, authenticated;
grant select,update,insert,delete on public.tg_login to service_role;
create function public.tg_issue(p_id bigint,p_digest text,p_msg bigint) returns boolean language plpgsql security invoker set search_path='' as $$
begin
  insert into public.tg_login(tg_id,code_digest,msg_id) values(p_id,p_digest,p_msg)
  on conflict(tg_id) do update set code_digest=excluded.code_digest,issued_at=now(),msg_id=excluded.msg_id
    where tg_login.issued_at <= now()-interval '60 seconds' and tg_login.msg_id < excluded.msg_id;
  return found;
end $$;
create function public.tg_consume(p_digest text) returns uuid language sql security invoker set search_path='' as $$
  update public.tg_login set code_digest=null where code_digest=p_digest and issued_at>now()-interval '5 minutes'
  returning alias_id;
$$;
revoke all on function public.tg_issue(bigint,text,bigint),public.tg_consume(text) from public,anon,authenticated;
grant execute on function public.tg_issue(bigint,text,bigint),public.tg_consume(text) to service_role;