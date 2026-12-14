alter table public.profiles add column head_admin boolean not null default false,
 add constraint head_requires_admin check (not head_admin or admin),
 add constraint creator_status check (id <> 'db28fab9-cb0c-4407-861a-0c1e0b348e59' or (admin and not banned and not head_admin));
grant select(head_admin) on public.profiles to authenticated;

create or replace function private.set_staff(target_id uuid, role_name text, enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
declare
  creator constant uuid := 'db28fab9-cb0c-4407-861a-0c1e0b348e59';
  actor_id uuid := auth.uid();
  a public.profiles%rowtype;
  t public.profiles%rowtype;
begin
  if actor_id is null or target_id is null or target_id in (creator,actor_id)
     or enabled is null or role_name is null or role_name not in ('head_admin','admin','moderator','support')
  then raise exception 'Forbidden'; end if;
  select * into a from public.profiles where id=actor_id and admin and not banned for share;
  if not found or (actor_id<>creator and (not a.head_admin or role_name='head_admin'))
  then raise exception 'Forbidden'; end if;
  select * into t from public.profiles where id=target_id for update;
  if not found or (t.banned and enabled) or (t.head_admin and (actor_id<>creator or role_name='admin'))
  then raise exception 'Target unavailable'; end if;
  update public.profiles set
    head_admin=case when role_name='head_admin' then enabled else head_admin end,
    admin=case when role_name in ('admin','head_admin') then enabled else admin end,
    moderator=case when role_name='moderator' then enabled else moderator end,
    support=case when role_name='support' then enabled else support end
  where id=target_id;
  insert into public.admin_log(actor,target,action) values(actor_id,target_id,role_name||': '||enabled::text);
end; $$;
CREATE OR REPLACE FUNCTION private.admin_change(target_id uuid, amount bigint, block_value boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$begin
if not exists(select 1 from public.profiles where id=auth.uid() and admin and not banned for share) then raise exception 'Access denied'; end if;
if amount is null or amount<0 or amount>1000000 or (block_value is null and amount=0) or (block_value is not null and amount<>0) then raise exception 'Invalid action'; end if;
update public.profiles set bubbles=bubbles+amount,banned=coalesce(block_value,banned) where id=target_id and (auth.uid()='db28fab9-cb0c-4407-861a-0c1e0b348e59' or (id<>'db28fab9-cb0c-4407-861a-0c1e0b348e59' and not head_admin)) and (block_value is null or not admin);
if not found then raise exception 'Target unavailable'; end if;
insert into public.admin_log(actor,target,action) values(auth.uid(),target_id,case when block_value is null then 'Bubbles +'||amount::text when block_value then 'Blocked' else 'Unblocked' end);
end;$function$
;
CREATE OR REPLACE FUNCTION private.set_premium(target_id uuid, enabled boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$begin if not exists(select 1 from public.profiles where id=auth.uid() and admin and not banned for share) then raise exception 'Access denied'; end if; update public.profiles set premium=enabled where id=target_id and (auth.uid()='db28fab9-cb0c-4407-861a-0c1e0b348e59' or (id<>'db28fab9-cb0c-4407-861a-0c1e0b348e59' and not head_admin)); if not found then raise exception 'Target unavailable'; end if; insert into public.admin_log(actor,target,action) values(auth.uid(),target_id,case when enabled then 'Premium enabled' else 'Premium disabled' end); end;$function$
;
create policy protect_creator_delete on public.reels as restrictive for delete to authenticated using (owner <> 'db28fab9-cb0c-4407-861a-0c1e0b348e59' or (select auth.uid())='db28fab9-cb0c-4407-861a-0c1e0b348e59');
create policy protect_creator_delete on public.reel_comments as restrictive for delete to authenticated using (owner <> 'db28fab9-cb0c-4407-861a-0c1e0b348e59' or (select auth.uid())='db28fab9-cb0c-4407-861a-0c1e0b348e59');
