create table private.telepuz_intro_config(id text primary key, media_key text not null);
create table private.telepuz_intro_views(owner uuid references auth.users(id) on delete cascade, release_id text, shown_at timestamptz not null default now(), primary key(owner,release_id));
alter table private.telepuz_intro_config enable row level security;
alter table private.telepuz_intro_views enable row level security;
revoke all on private.telepuz_intro_config,private.telepuz_intro_views from public,anon,authenticated;

create function public.telepuz_intro_016(claim boolean default false) returns text
language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid();
begin
 if uid is null or not exists(select 1 from public.profiles p where p.id=uid and p.banned is not true) then return null; end if;
 if claim then
   insert into private.telepuz_intro_views(owner,release_id) values(uid,'0.16.0') on conflict do nothing;
   if found then return 'ok'; end if;
   return null;
 end if;
 return (select c.media_key from private.telepuz_intro_config c where c.id='0.16.0'
   and not exists(select 1 from private.telepuz_intro_views v where v.owner=uid and v.release_id=c.id));
end $$;
revoke all on function public.telepuz_intro_016(boolean) from public,anon;
grant execute on function public.telepuz_intro_016(boolean) to authenticated;
