create table private.snow_exchanges(
 owner uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null, to_game boolean not null,
 quantity bigint not null check(quantity between 1 and 9007199254740991),
 created_at timestamptz not null default now(), primary key(owner,request_id)
);
alter table private.snow_exchanges enable row level security;
revoke all on private.snow_exchanges from public,anon,authenticated;

create function private.exchange_snow(to_game boolean, quantity bigint, request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); f bigint; b bigint; delta bigint;
 prior private.snow_exchanges%rowtype;
 outcome text:='ok';
begin
 if u is null or $1 is null or $2 is null or $2 not between 1 and 9007199254740991 or $3 is null then raise exception 'Invalid exchange';end if;
 select coalesce(p.bubbles,0) into f from public.profiles p where p.id=u and not p.banned for update;
 if not found then raise exception 'Access denied';end if;
 insert into private.crash_wallet(owner) values(u) on conflict do nothing;
 select w.balance into b from private.crash_wallet w where w.owner=u for update;
 select * into prior from private.snow_exchanges e where e.owner=u and e.request_id=$3;
 if found then
   if prior.quantity<>$2 or prior.to_game<>$1 then raise exception 'Request mismatch';end if;
   outcome:='applied';
 elsif ($1 and f<$2) or (not $1 and b<$2) then outcome:='funds';
 else
   delta:=case when $1 then $2 else -$2 end;
   if f-delta>9007199254740991 or b+delta>9007199254740991 then raise exception 'Balance limit';end if;
   insert into private.snow_exchanges(owner,request_id,to_game,quantity) values(u,$3,$1,$2);
   update public.profiles set bubbles=f-delta where id=u;
   update private.crash_wallet set balance=b+delta where owner=u;
   f:=f-delta;
 end if;
 return (select to_jsonb(s) from public.snow_balance s where s.owner=u)
     || jsonb_build_object('flakes',f,'code',outcome);
end $$;
create function public.exchange_snow(to_game boolean,quantity bigint,request_id uuid)
returns jsonb language sql security invoker set search_path='' as $$select private.exchange_snow($1,$2,$3)$$;
revoke all on function private.exchange_snow(boolean,bigint,uuid),public.exchange_snow(boolean,bigint,uuid) from public,anon;
grant execute on function private.exchange_snow(boolean,bigint,uuid),public.exchange_snow(boolean,bigint,uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.snow_crash(cmd text DEFAULT 'status'::text, rid uuid DEFAULT NULL::uuid, amount integer DEFAULT 0, goal integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 result:=private.snow_crash(cmd,rid,amount,goal);
 return result || jsonb_build_object('flakes',(select bubbles from public.profiles where id=(select auth.uid())),'revision',(select revision from public.snow_balance where owner=(select auth.uid())));
end $function$
;