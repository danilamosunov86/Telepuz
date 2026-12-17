create table private.treasury_gifts(
 id uuid primary key, recipient bigint not null check(recipient>0), label text not null,
 sku text not null, title text not null, price int not null check(price>0),
 state text not null default 'pending' check(state in ('pending','sent','failed','unknown')),
 created timestamptz not null default now());
alter table private.treasury_gifts enable row level security;
revoke all on private.treasury_gifts from public,anon,authenticated;
create index treasury_created on private.treasury_gifts(created desc);
create or replace function public.treasury_op(actor uuid,op text,p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 local_time timestamp:=now() at time zone 'Europe/Moscow'; k uuid; rid bigint; row_id uuid;
begin
 if actor is distinct from 'db28fab9-cb0c-4407-861a-0c1e0b348e59'::uuid or not exists(select 1 from public.profiles where id=actor and admin and not banned) then raise exception 'Forbidden';end if;
 if op='report' then
 return (with events as (
 select id,owner,price delta,paid at_time from private.star_order where paid is not null
 union all select id,owner,-price,refunded from private.star_order where refunded is not null and paid is not null
 ),stats as (
 select period,coalesce(sum(delta) filter(where delta>0),0) income,coalesce(-sum(delta) filter(where delta<0),0) refunds
 from (values('day',date_trunc('day',local_time)),('week',date_trunc('week',local_time)),('month',date_trunc('month',local_time)),('all','-infinity'::timestamp)) v(period,since)
 left join events on at_time >= (since at time zone 'Europe/Moscow') group by period
 )
 select jsonb_build_object('totals',(select jsonb_object_agg(period,jsonb_build_object('gross',income,'refunds',refunds)) from stats),
 'payments',coalesce((select jsonb_agg(q order by q.at_time desc) from
 (select e.at_time,e.delta,left(e.id::text,8) code,pr.username from events e left join public.profiles pr on pr.id=e.owner order by e.at_time desc,e.id limit 25) q),'[]'),
 'gifts',coalesce((select jsonb_agg(g order by g.created desc) from (select * from private.treasury_gifts order by created desc limit 25) g),'[]'),
 'spent',coalesce((select sum(price) from private.treasury_gifts where state='sent'),0)));
 end if;
 k:=(p->>'id')::uuid;
 if op='reserve' then
  rid:=(p->>'recipient')::bigint;
  perform pg_advisory_xact_lock(rid);
  if exists(select from private.treasury_gifts where recipient=rid and sku=p->>'sku' and (state in ('pending','unknown') or (state='sent' and created>now()-interval '1 minute'))) then return 'false';end if;
  insert into private.treasury_gifts(id,recipient,label,sku,title,price)
  values(k,rid,p->>'label',p->>'sku',p->>'title',(p->>'price')::int) on conflict do nothing returning id into row_id;
 elsif op='finish' and p->>'state' in ('sent','failed','unknown') then
  update private.treasury_gifts set state=p->>'state' where id=k and state='pending' returning id into row_id;
 else raise exception 'Unknown operation';end if;
 return to_jsonb(row_id is not null);
end$$;
revoke all on function public.treasury_op(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.treasury_op(uuid,text,jsonb) to service_role;