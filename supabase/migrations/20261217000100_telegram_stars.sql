create table private.star_wallet(owner uuid primary key references auth.users on delete cascade, balance bigint not null default 0);
create table private.star_order(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete restrict,price integer not null,amount integer not null,created timestamptz not null default clock_timestamp(),payer bigint,checkout text unique,charge text unique,paid timestamptz,refunded timestamptz);
create index star_owner_time on private.star_order(owner,created desc);
alter table private.star_order enable row level security;
alter table private.star_wallet enable row level security;
revoke all on private.star_wallet,private.star_order from public,anon,authenticated;
create function public.star_event(kind text, data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 o private.star_order%rowtype; u uuid; n int; a int; pid bigint; ref text; bal bigint; direction int; nick text;
begin
 if kind='new' then
  u:=(data->>'owner')::uuid;
  select username into nick from public.profiles where id=u and not banned for update;
  if not found or nick is null then raise exception 'profile';end if;
  n:=(data->>'price')::int;
  a:=case n when 50 then 50 when 100 then 110 when 250 then 300 when 500 then 650 when 1000 then 1400 end;
  if a is null then raise exception 'package';end if;
  if (select count(*) from private.star_order where owner=u and created>now()-interval '10 minutes')>=10 then raise exception 'limit';end if;
  insert into private.star_order(owner,price,amount) values(u,n,a) returning * into o;
  return jsonb_build_object('id',o.id,'price',n,'amount',a,'nick',nick);
 end if;
 if kind is null or kind not in ('check','paid','refund') or data->>'currency' is distinct from 'XTR' then return 'false';end if;
 select * into o from private.star_order where id=(data->>'id')::uuid for update;
 if not found or (data->>'price')::int is distinct from o.price then return 'false';end if;
 pid:=(data->>'payer')::bigint;ref:=data->>'ref';
 if pid is null or pid<=0 or coalesce(length(ref),0) not between 1 and 512 then return 'false';end if;
 if kind='check' then
  if o.charge is not null or o.created<clock_timestamp()-interval '30 minutes'
    or (o.checkout is not null and (o.checkout<>ref or o.payer<>pid))
    or not exists(select 1 from public.profiles where id=o.owner and not banned) then return 'false';end if;
  update private.star_order set payer=pid,checkout=ref where id=o.id;
  return 'true';
 end if;
 if o.payer is distinct from pid or o.checkout is null or (o.charge is not null and o.charge<>ref) then return 'false';end if;
 if o.refunded is not null then return 'true';end if;
 if kind='paid' then
   if o.paid is not null then return 'true';end if;
   update private.star_order set charge=ref,paid=clock_timestamp() where id=o.id;direction:=1;
 else
   update private.star_order set charge=ref,refunded=clock_timestamp() where id=o.id;
   if o.paid is null then return 'true';end if;
   direction:=-1;
 end if;
 insert into private.star_wallet as w(owner,balance) values(o.owner,direction*o.amount)
 on conflict(owner) do update set balance=w.balance+excluded.balance returning balance into bal;
 insert into private.winter_log(owner,kind,unit,delta,remaining,detail) values(o.owner,case when direction=1 then 'Пополнение Stars' else 'Возврат Stars' end,'paid',direction*o.amount,bal,o.price||' ⭐ · заказ '||left(o.id::text,8));
 return 'true';
end$$;
revoke all on function public.star_event(text,jsonb) from public,anon,authenticated;
grant execute on function public.star_event(text,jsonb) to service_role;
CREATE OR REPLACE FUNCTION private.winter(cmd text, args jsonb, nonce uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 u uuid:=auth.uid(); dest uuid; p public.profiles%rowtype; other public.profiles%rowtype;
 day_msk date:=(now() at time zone 'Europe/Moscow')::date;
 daily private.winter_daily%rowtype; step int; rewards int[]:=array[5,10,15,20,25,30,50];
 c private.winter_codes%rowtype; codeval text:=upper(btrim(args->>'code'));
 gift private.winter_gifts%rowtype; item private.winter_catalog%rowtype; label text;
 paid_balance bigint; v int; cap int; days int; result jsonb:='{}'; prior private.winter_ops%rowtype;
 creator constant uuid:='db28fab9-cb0c-4407-861a-0c1e0b348e59';
begin
 if u is null or cmd is null or args is null or jsonb_typeof(args)<>'object' or octet_length(args::text)>1000 then raise exception 'Недопустимый запрос';end if;
 select * into p from public.profiles where id=u and not banned;
 if not found then raise exception 'Доступ закрыт';end if;
 if cmd in ('codes','issue','disable') and not (p.admin and u=creator) then raise exception 'Только для создателя';end if;
 if cmd='shelf' then
   dest:=(args->>'target')::uuid;
   if not exists(select 1 from public.profiles where id=dest and not banned) or exists(select 1 from public.user_blocks b where (b.owner=u and b.blocked=dest) or (b.owner=dest and b.blocked=u)) then return '[]';end if;
   return coalesce((select jsonb_agg(jsonb_build_object('sku',g.sku,'title',a.title,'serial',g.serial) order by g.acquired desc) from private.winter_gifts g join private.winter_catalog a using(sku) where g.owner=dest and g.shown),'[]');
 elsif cmd='history' then
   return coalesce((select jsonb_agg(to_jsonb(h) order by h.id desc) from
     (select id,kind,unit,delta,remaining,detail,created from private.winter_log where owner=u and id<coalesce((args->>'before')::bigint,9223372036854775807) order by id desc limit 25) h),'[]');
 elsif cmd='codes' then
   return coalesce((select jsonb_agg(to_jsonb(a) order by created desc) from (select code,reward,capacity,used,expires,enabled,created from private.winter_codes order by created desc limit 100) a),'[]');
 elsif cmd='wallet' then
   select * into daily from private.winter_daily where owner=u;
   step:=case when daily.claimed=day_msk then daily.day_no when daily.claimed=day_msk-1 then daily.day_no%7+1 else 1 end;
   return jsonb_build_object('flakes',p.bubbles,'paid',coalesce((select balance from private.star_wallet where owner=u),0),'day',step,'claimed',coalesce(daily.claimed=day_msk,false),'rewards',rewards,
    'catalog',(select jsonb_agg(to_jsonb(a) order by price) from private.winter_catalog a),
    'gifts',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'sku',g.sku,'serial',g.serial,'shown',g.shown) order by g.acquired desc) from private.winter_gifts g where g.owner=u),'[]'));
 end if;
 if nonce is null or cmd not in ('daily','issue','disable','redeem','buy','give','display','send') then raise exception 'Недопустимое действие';end if;
 dest:=coalesce((args->>'target')::uuid,u);
 if cmd not in ('send','give','buy') and dest<>u then raise exception 'Недопустимый получатель';end if;
 if cmd in ('send','give') and dest=u then raise exception 'Выберите другого пользователя';end if;
 perform 1 from public.profiles where id in (u,dest) order by id for update;
 select * into p from public.profiles where id=u and not banned;
 if not found then raise exception 'Доступ закрыт';end if;
 select * into prior from private.winter_ops o where o.owner=u and o.nonce=$3;
 if found then
   if prior.params<>jsonb_build_array(cmd,args) then raise exception 'Номер операции уже использован';end if;
   return prior.result;
 end if;
 if dest<>u then
   select * into other from public.profiles where id=dest and not banned and username=args->>'username';
   if not found or exists(select 1 from public.user_blocks b where (b.owner=u and b.blocked=dest) or (b.owner=dest and b.blocked=u)) then raise exception 'Получатель недоступен';end if;
 end if;
 if cmd='daily' then
   select * into daily from private.winter_daily where owner=u;
   if daily.claimed=day_msk then raise exception 'Награда сегодня уже получена';end if;
   step:=case when daily.claimed=day_msk-1 then daily.day_no%7+1 else 1 end;
   v:=rewards[step];
   insert into private.winter_daily values(u,day_msk,step) on conflict(owner) do update set claimed=day_msk,day_no=step;
   perform set_config('telepuz.operation','Ежедневная награда',true);
   perform set_config('telepuz.detail','День '||step,true);
   update public.profiles set bubbles=bubbles+v where id=u;
   result:=jsonb_build_object('message','Награда получена · +'||v||' ❄');
 elsif cmd='issue' then
   v:=(args->>'amount')::int;cap:=(args->>'limit')::int;days:=(args->>'days')::int;
   if codeval is null or codeval!~'^[A-Z0-9_-]{4,32}$' or v is null or v not between 1 and 1000000 or cap is null or cap not between 1 and 100000 or days is null or days not between 1 and 365 then raise exception 'Проверьте код, сумму, лимит и срок';end if;
   insert into private.winter_codes(code,reward,capacity,expires,issuer) values(codeval,v,cap,now()+make_interval(days=>days),u) on conflict do nothing;
   if not found then raise exception 'Этот код уже существует';end if;
   result:=jsonb_build_object('message','Создан промокод '||codeval);
 elsif cmd='disable' then
   update private.winter_codes set enabled=false where code=codeval;
   if not found then raise exception 'Код не найден';end if;
   result:='{"message":"Промокод отключён"}';
 elsif cmd='redeem' then
   select * into c from private.winter_codes where code=codeval for update;
   if not found or not c.enabled or c.expires<=clock_timestamp() or c.used>=c.capacity then raise exception 'Промокод недействителен или закончился';end if;
   insert into private.winter_claims values(u,codeval) on conflict do nothing;
   if not found then raise exception 'Вы уже активировали этот код';end if;
   update private.winter_codes set used=used+1 where code=codeval;
   perform set_config('telepuz.operation','Промокод',true);
   perform set_config('telepuz.detail',codeval,true);
   update public.profiles set bubbles=bubbles+c.reward where id=u;
   result:=jsonb_build_object('message','Промокод активирован · +'||c.reward||' ❄');
 elsif cmd='send' then
   v:=(args->>'amount')::int;
   if v is null or v not between 1 and 1000000 then raise exception 'Введите от 1 до 1 000 000 снежинок';end if;
   if p.bubbles<v then raise exception 'Недостаточно снежинок';end if;
   perform set_config('telepuz.operation','Перевод',true);
   perform set_config('telepuz.detail','Для @'||other.username,true);
   update public.profiles set bubbles=bubbles-v where id=u;
   perform set_config('telepuz.detail','От @'||p.username,true);
   update public.profiles set bubbles=bubbles+v where id=dest;
   result:=jsonb_build_object('message','Переведено '||v||' ❄ для @'||other.username);
 elsif cmd='buy' then
   select * into item from private.winter_catalog where sku=args->>'sku' for update;
   if not found or item.issued>=item.edition then raise exception 'Тираж закончился';end if;
   if args->>'source'='paid' then
    update private.star_wallet set balance=balance-item.price where owner=u and balance>=item.price returning balance into paid_balance;
    if not found then raise exception 'Недостаточно покупных снежинок';end if;
   elsif p.bubbles<item.price then raise exception 'Недостаточно снежинок';end if;
   update private.winter_catalog set issued=issued+1 where sku=item.sku returning issued into v;
   insert into private.winter_gifts(sku,serial,owner) values(item.sku,v,dest);
   label:=item.title||' №'||v;
   perform set_config('telepuz.operation','Покупка подарка',true);
   perform set_config('telepuz.detail',label||case when dest=u then '' else ' для @'||other.username end,true);
   if paid_balance is not null then
    insert into private.winter_log(owner,kind,unit,delta,remaining,detail) values(u,'Покупка подарка','paid',-item.price,paid_balance,current_setting('telepuz.detail'));
   else update public.profiles set bubbles=bubbles-item.price where id=u;end if;
   if dest<>u then insert into private.winter_log(owner,kind,unit,delta,detail) values(dest,'Получен подарок','gift',0,label||' от @'||p.username);end if;
   result:=jsonb_build_object('message',label||case when dest=u then ' в коллекции' else ' отправлен для @'||other.username end);
 else
   select * into gift from private.winter_gifts where id=(args->>'gift')::uuid and owner=u for update;
   if not found then raise exception 'Подарок недоступен';end if;
   if cmd='give' then
     select title||' №'||gift.serial into label from private.winter_catalog where sku=gift.sku;
     update private.winter_gifts set owner=dest,acquired=now(),shown=false where id=gift.id;
     insert into private.winter_log(owner,kind,unit,delta,detail) values(u,'Отправлен подарок','gift',0,label||' для @'||other.username),(dest,'Получен подарок','gift',0,label||' от @'||p.username);
     result:=jsonb_build_object('message','Подарок передан для @'||other.username);
   else
     if (args->>'shown')::boolean and not gift.shown and (select count(*) from private.winter_gifts where owner=u and shown)>=6 then raise exception 'В профиле можно показать до шести подарков';end if;
     update private.winter_gifts set shown=(args->>'shown')::boolean where id=gift.id;
     result:='{"message":"Витрина обновлена"}';
   end if;
 end if;
 perform set_config('telepuz.operation','',true);perform set_config('telepuz.detail','',true);
 insert into private.winter_ops values(u,nonce,jsonb_build_array(cmd,args),result);
 return result;
end $function$
;