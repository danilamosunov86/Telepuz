create table private.beta_security (
 owner uuid primary key references public.profiles(id) on delete cascade,
 hidden boolean not null default false,
 seen timestamptz,
 contact_email text,
 phone text unique,
 linked_at timestamptz
);
alter table private.beta_security enable row level security;
revoke all on private.beta_security from public, anon, authenticated;
create function private.beta_presence() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from private.beta_security s where s.owner=new.id and s.hidden) then
   update private.beta_security set seen=now() where owner=new.id;
   new.last_seen='1970-01-01 00:00:00+00';
 end if;
 return new;
end $$;
revoke all on function private.beta_presence() from public,anon,authenticated;
create trigger beta_presence before update of last_seen on public.profiles for each row execute function private.beta_presence();

create function private.beta_visible(who uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid()=who or not exists(select from private.beta_security where owner=who and hidden)
 or (auth.uid()='db28fab9-cb0c-4407-861a-0c1e0b348e59' and exists(select from public.profiles where id=auth.uid() and admin and not banned))
$$;
revoke all on function private.beta_visible(uuid) from public,anon;
grant execute on function private.beta_visible(uuid) to authenticated;
create policy beta_hide_typing on public.typing_status as restrictive for select to authenticated using (private.beta_visible(sender));

create function private.beta_security_settings(target uuid, changes jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); p private.beta_security; mail text; verified text;
begin
 if uid is null or not exists(select from public.profiles where id=uid and not banned) then raise exception 'Access denied'; end if;
 if target is distinct from uid then
  if changes<>'{}'::jsonb or uid<>'db28fab9-cb0c-4407-861a-0c1e0b348e59' or not exists(select from public.profiles where id=uid and admin and not banned) then raise exception 'Access denied'; end if;
  insert into public.admin_log(actor,target,action) values(uid,target,'Beta contact details viewed');
 elsif changes<>'{}'::jsonb then
  insert into private.beta_security(owner) values(uid) on conflict do nothing;
  if changes?'hidden' then
    update private.beta_security set hidden=(changes->>'hidden')::boolean where owner=uid;
    update public.profiles set last_seen=now() where id=uid;
    delete from public.typing_status where sender=uid;
  end if;
  if changes?'email' then
    mail:=nullif(lower(trim(changes->>'email')),'');
    if length(mail)>254 or mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or mail like '%.invalid' then raise exception 'Invalid email'; end if;
    update private.beta_security set contact_email=mail where owner=uid;
  end if;
  if changes->>'unlink'='phone' then update private.beta_security set phone=null,linked_at=null where owner=uid; end if;
 end if;
 select * into p from private.beta_security where owner=target;
 select lower(email) into verified from auth.users where id=target and email_confirmed_at is not null and email not like '%.invalid';
 return jsonb_build_object('hidden',coalesce(p.hidden,false),'seen',case when p.hidden then p.seen end,
 'phone',p.phone,'linked_at',p.linked_at,'email',coalesce(p.contact_email,verified),'confirmed',verified is not null and (p.contact_email is null or p.contact_email=verified));
end $$;
create function public.beta_security_settings(target uuid, changes jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select private.beta_security_settings(target,changes)$$;
revoke all on function private.beta_security_settings(uuid,jsonb), public.beta_security_settings(uuid,jsonb) from public,anon;
grant execute on function private.beta_security_settings(uuid,jsonb), public.beta_security_settings(uuid,jsonb) to authenticated;

create function private.beta_link_number(who uuid, number_value text, proof text) returns boolean language plpgsql security definer set search_path='' as $$
declare alias uuid; tg text;
begin
 if number_value !~ '^[1-9][0-9]{7,14}$' or not exists(select from public.profiles where id=who and not banned) then return false; end if;
 alias:=public.tg_consume(proof);
 if alias is null then return false; end if;
 select raw_app_meta_data->>'telepuz_tg' into tg from auth.users where id=who;
 if tg is not null and tg<>alias::text then return false; end if;
 begin
   insert into private.beta_security(owner,phone,linked_at) values(who,'+'||number_value,now())
   on conflict(owner) do update set phone=excluded.phone,linked_at=now();
 exception when unique_violation then return false;
 end;
 return true;
end $$;
create function public.beta_link_number(who uuid, number_value text, proof text) returns boolean language sql security definer set search_path='' as $$select private.beta_link_number(who,number_value,proof)$$;
revoke all on function private.beta_link_number(uuid,text,text),public.beta_link_number(uuid,text,text) from public,anon,authenticated;
grant execute on function public.beta_link_number(uuid,text,text) to service_role;
create table private.beta_devices(
 sid uuid primary key references auth.sessions(id) on delete cascade,
 owner uuid not null references public.profiles(id) on delete cascade,
 digest bytea unique not null,
 registered timestamptz not null default now()
);
alter table private.beta_devices enable row level security;
revoke all on private.beta_devices from public,anon,authenticated;
create function private.beta_device(secret text) returns boolean language plpgsql security definer set search_path='' as $$
declare sid_value uuid:=(auth.jwt()->>'session_id')::uuid; uid uuid:=auth.uid();
begin
 if not exists(select from auth.sessions s join public.profiles p on p.id=s.user_id where s.id=sid_value and p.id=uid and not p.banned) then return false; end if;
 if secret='' then delete from private.beta_devices where sid=sid_value;return true;end if;
 if secret is null or secret !~ '^[a-f0-9]{64}$' then return false; end if;
 insert into private.beta_devices(sid,owner,digest) values(sid_value,uid,sha256(convert_to(secret,'UTF8')))
 on conflict(sid) do update set digest=excluded.digest,registered=now();
 return true;
end $$;
create function public.beta_device(secret text) returns boolean language sql security invoker set search_path='' as $$select private.beta_device(secret)$$;
revoke all on function private.beta_device(text),public.beta_device(text) from public,anon;
grant execute on function private.beta_device(text),public.beta_device(text) to authenticated;
create function private.beta_feed(after_ms bigint, device_secret text) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cutoff timestamptz:=greatest(now()-interval '24 hours',to_timestamp(after_ms/1000.0)); events jsonb;
begin
 if device_secret<>'' then
  select d.owner into uid from private.beta_devices d join auth.sessions s on s.id=d.sid and s.user_id=d.owner
   where d.digest=sha256(convert_to(device_secret,'UTF8')) and d.registered>now()-interval '30 days' and (s.not_after is null or s.not_after>now());
 end if;
 if uid is null or not exists(select from public.profiles where id=uid and not banned) then return null;end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.at_ms),'[]') into events from (
 select e.kind,e.item,e.actor, floor(extract(epoch from e.ts)*1000)::bigint at_ms from (
  (select 'message' kind,id::text item,sender actor,created_at ts from public.messages where recipient=uid and sender<>uid and created_at>=cutoff and read_at is null order by created_at desc limit 60)
  union all
  (select 'story',id::text,owner,created_at from public.stories where owner<>uid and created_at>=cutoff order by created_at desc limit 30)
  union all
  (select 'reel',id::text,owner,created_at from public.reels where owner<>uid and created_at>=cutoff order by created_at desc limit 30)
  union all
  (select 'post',telegram_message_id::text,null::uuid,created_at from public.telegram_publications where status='sent' and telegram_message_id is not null and created_at>=cutoff order by created_at desc limit 10)
 ) e where e.ts<=now() and (e.actor is null or (exists(select from public.profiles p where p.id=e.actor and not p.banned)
 and not exists(select from public.user_blocks b where (b.owner=uid and b.blocked=e.actor) or (b.owner=e.actor and b.blocked=uid))))
 ) x;
 return jsonb_build_object('uid',uid,'now_ms',floor(extract(epoch from now())*1000)::bigint,'events',events);
end $$;
revoke all on function private.beta_feed(bigint,text) from public,anon,authenticated;
create function public.beta_feed(after_ms bigint, device_secret text default '') returns jsonb language sql security definer set search_path='' as $$ select private.beta_feed(after_ms,device_secret) $$;
revoke all on function public.beta_feed(bigint,text) from public;
grant execute on function public.beta_feed(bigint,text) to anon,authenticated;