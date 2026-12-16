-- Publish only the caller's public-facing balance, never the hidden stop or game details.
create table public.snow_balance (
 owner uuid primary key references auth.users(id) on delete cascade,
 balance bigint not null check (balance>=0),
 live boolean not null,
 revision bigint not null default 1
);
alter table public.snow_balance enable row level security;
revoke all on public.snow_balance from public,anon,authenticated;
grant select on public.snow_balance to authenticated;
create policy own_snow_balance on public.snow_balance for select to authenticated
using (owner=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and not p.banned));
create function private.sync_snow_balance() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.snow_balance as b(owner,balance,live)
 values(new.owner,new.balance,new.state='live')
 on conflict(owner) do update set balance=excluded.balance,live=excluded.live,revision=b.revision+1;
 return new;
end $$;
revoke all on function private.sync_snow_balance() from public,anon,authenticated;
create trigger sync_snow_balance after insert or update of balance,state on private.crash_wallet
for each row execute function private.sync_snow_balance();
insert into public.snow_balance(owner,balance,live) select owner,balance,state='live' from private.crash_wallet on conflict do nothing;
alter publication supabase_realtime add table public.snow_balance;
CREATE OR REPLACE FUNCTION public.telepuz_start_chats()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object(
   'profile',jsonb_build_object('id',p.id,'name',p.name,'username',p.username,
     'bubbles',p.bubbles,'banned',p.banned,'admin',p.admin,'created_at',p.created_at,
     'last_seen',p.last_seen,'premium',p.premium,'moderator',p.moderator,
     'support',p.support,'head_admin',p.head_admin),
   'snow',coalesce((select to_jsonb(b) from public.snow_balance b where b.owner=p.id),
      jsonb_build_object('owner',p.id,'balance',100,'revision',0,'live',false)),
   'dialogs',case when p.banned then '[]'::jsonb else
     coalesce((select jsonb_agg(d) from public.telepuz_inbox() as d),'[]'::jsonb) end)
 from public.profiles p where p.id=(select auth.uid())
$function$
;
CREATE OR REPLACE FUNCTION public.snow_crash(cmd text DEFAULT 'status'::text, rid uuid DEFAULT NULL::uuid, amount integer DEFAULT 0, goal integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
declare result jsonb;
begin
 result:=private.snow_crash(cmd,rid,amount,goal);
 return result || jsonb_build_object('revision',(select revision from public.snow_balance where owner=(select auth.uid())));
end $$;
