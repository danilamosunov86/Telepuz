create table private.crash_wallet (
 owner uuid primary key references auth.users(id) on delete cascade,
 balance bigint not null default 100 check(balance>=0),
 round_id uuid not null default gen_random_uuid(),
 state text not null default 'idle' check(state in ('idle','live','won','lost')),
 stake integer not null default 0,
 started timestamptz, stop_at integer, target integer not null default 0,
 paid bigint not null default 0, final_x integer, refill_at timestamptz,
 history jsonb not null default '[]'
);
alter table private.crash_wallet enable row level security;
revoke all on private.crash_wallet from public,anon,authenticated;

create function private.snow_crash(cmd text, rid uuid, amount integer, goal integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); w private.crash_wallet%rowtype;
 ts timestamptz; mult int:=100; code text:='ok'; seed bytea; r double precision;
begin
 if u is null or not exists(select 1 from public.profiles where id=u and not banned) then raise exception 'Access denied';end if;
 if cmd is null or cmd not in ('status','start','cash','refill') then raise exception 'Invalid action';end if;
 insert into private.crash_wallet(owner) values(u) on conflict do nothing;
 select * into w from private.crash_wallet where owner=u for update;
 ts:=clock_timestamp();
 if w.state='live' then
   mult:=floor(100*exp(least(4.0,greatest(0.0,extract(epoch from ts-w.started)/7.0))))::integer;
   if w.target>0 and w.target<w.stop_at and mult>=w.target then
     w.final_x:=w.target;w.state:='won';
   elsif mult>=w.stop_at then
     w.final_x:=w.stop_at;w.state:='lost';
   elsif cmd='cash' and rid=w.round_id then
     w.final_x:=mult;w.state:='won';
   end if;
   if w.state<>'live' then
     w.paid:=case when w.state='won' then w.stake::bigint*w.final_x/100 else 0 end;
     w.balance:=w.balance+w.paid;
     w.history:=(jsonb_build_array(jsonb_build_object('x',w.final_x,'paid',w.paid,'stake',w.stake))||w.history)-5;
   end if;
 end if;
 if cmd<>'status' and rid is distinct from w.round_id then code:='stale';
 elsif cmd='start' then
   if w.state='live' then code:='busy';
   elsif amount is null or amount<10 or amount>1000000 or goal is null or (goal<>0 and goal not between 101 and 2499) then code:='invalid';
   elsif amount>w.balance then code:='funds';
   else
     seed:=extensions.gen_random_bytes(4);
     r:=(get_byte(seed,0)::bigint*16777216+get_byte(seed,1)*65536+get_byte(seed,2)*256+get_byte(seed,3)+1)/4294967296.0;
     w.stop_at:=greatest(101,floor(least(2500.0,100.0/r))::integer);
     w.round_id:=gen_random_uuid(); w.balance:=w.balance-amount; w.stake:=amount;
     w.started:=ts; w.state:='live'; w.paid:=0; w.final_x:=null; w.target:=goal; mult:=100;
   end if;
 elsif cmd='refill' then
   if w.state='live' or w.balance>=10 or w.refill_at>ts-interval '24 hours' then code:='unavailable';
   else w.balance:=100; w.refill_at:=ts; end if;
 end if;
 if w.state<>'live' or cmd='start' then
   update private.crash_wallet as oldrow set balance=w.balance,round_id=w.round_id,state=w.state,stake=w.stake,
    started=w.started,stop_at=w.stop_at,target=w.target,paid=w.paid,final_x=w.final_x,history=w.history,refill_at=w.refill_at
   where owner=u and oldrow is distinct from w;
 end if;
 return jsonb_build_object('code',code,'rid',w.round_id,'balance',w.balance,'state',w.state,
   'stake',w.stake,'x',coalesce(w.final_x,mult),'goal',w.target,'paid',w.paid,'history',w.history,
   'elapsed',case when w.state='live' then floor(extract(epoch from ts-w.started)*1000) else 0 end,
   'refill',w.refill_at+interval '24 hours');
end $$;
create function public.snow_crash(cmd text default 'status',rid uuid default null,amount integer default 0,goal integer default 0)
returns jsonb language sql security invoker set search_path='' as $$select private.snow_crash(cmd,rid,amount,goal)$$;
revoke all on function private.snow_crash(text,uuid,integer,integer),public.snow_crash(text,uuid,integer,integer) from public,anon;
grant execute on function private.snow_crash(text,uuid,integer,integer),public.snow_crash(text,uuid,integer,integer) to authenticated;
