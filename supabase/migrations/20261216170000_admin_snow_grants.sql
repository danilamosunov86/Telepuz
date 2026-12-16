create table private.snow_grants(
 actor uuid not null, request_id uuid not null, recipient uuid not null,
 quantity int not null check (quantity between 1 and 1000000),
 created_at timestamptz not null default now(), primary key(actor,request_id)
);
alter table private.snow_grants enable row level security;
revoke all on private.snow_grants from public,anon,authenticated;

create function private.admin_snow(target_id uuid,quantity int,request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 caller uuid:=auth.uid();
 creator constant uuid:='db28fab9-cb0c-4407-861a-0c1e0b348e59';
begin
 if caller is null or not exists(select 1 from public.profiles where id=caller and admin and not banned for share) then raise exception 'Access denied'; end if;
 if not exists(select 1 from public.profiles p where p.id=target_id and (caller=creator or (p.id<>creator and not p.head_admin)) for share) then raise exception 'Target unavailable'; end if;
 if quantity is null or quantity not between 0 and 1000000 or (quantity>0 and request_id is null) then raise exception 'Invalid grant'; end if;
 if quantity>0 then
   insert into private.snow_grants(actor,request_id,recipient,quantity) values(caller,request_id,target_id,quantity)
     on conflict on constraint snow_grants_pkey do nothing;
   if found then
     insert into private.crash_wallet as w(owner,balance) values(target_id,100+quantity)
       on conflict(owner) do update set balance=w.balance+quantity;
     insert into public.admin_log(actor,target,action) values(caller,target_id,'Снежки Crash +'||quantity::text);
   elsif not exists(select 1 from private.snow_grants g where g.actor=caller and g.request_id=$3 and g.recipient=$1 and g.quantity=$2) then
     raise exception 'Request mismatch';
   end if;
 end if;
 return coalesce((select to_jsonb(b) from public.snow_balance b where b.owner=target_id),
    jsonb_build_object('owner',target_id,'balance',100,'revision',0,'live',false));
end $$;
create function public.admin_snow(target_id uuid,quantity int default 0,request_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$select private.admin_snow(target_id,quantity,request_id)$$;
revoke all on function private.admin_snow(uuid,int,uuid),public.admin_snow(uuid,int,uuid) from public,anon;
grant execute on function private.admin_snow(uuid,int,uuid),public.admin_snow(uuid,int,uuid) to authenticated;