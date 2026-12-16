create table private.winter_daily(owner uuid primary key references auth.users on delete cascade, claimed date not null, day_no int not null check(day_no between 1 and 7));
create table private.winter_codes(code text primary key, reward int not null, capacity int not null, used int not null default 0, expires timestamptz not null, enabled boolean not null default true, issuer uuid not null, created timestamptz default now());
create table private.winter_claims(owner uuid references auth.users on delete cascade, code text references private.winter_codes, primary key(owner,code));
create table private.winter_catalog(sku text primary key,title text not null,price int not null,edition int not null,issued int not null default 0);
insert into private.winter_catalog(sku,title,price,edition) values
 ('star','Полярная звезда',10,5000),('fox','Северный лис',35,1500),('moon','Лунный кристалл',75,500),('crown','Ледяная корона',150,150);
create table private.winter_gifts(id uuid primary key default gen_random_uuid(),sku text not null references private.winter_catalog,serial int not null,owner uuid not null references auth.users on delete cascade,shown boolean not null default false,acquired timestamptz not null default now(),unique(sku,serial));
create index winter_owner on private.winter_gifts(owner,acquired desc);
create table private.winter_ops(owner uuid references auth.users on delete cascade,nonce uuid,params jsonb not null,result jsonb not null,primary key(owner,nonce));
create table private.winter_log(id bigint generated always as identity primary key,owner uuid not null references auth.users on delete cascade,kind text not null,unit text not null,delta bigint not null,remaining bigint,detail text,created timestamptz default clock_timestamp());
create index winter_history on private.winter_log(owner,id desc);
alter table private.winter_daily enable row level security;
revoke all on private.winter_daily from public,anon,authenticated;
alter table private.winter_codes enable row level security;
revoke all on private.winter_codes from public,anon,authenticated;
alter table private.winter_claims enable row level security;
revoke all on private.winter_claims from public,anon,authenticated;
alter table private.winter_catalog enable row level security;
revoke all on private.winter_catalog from public,anon,authenticated;
alter table private.winter_gifts enable row level security;
revoke all on private.winter_gifts from public,anon,authenticated;
alter table private.winter_ops enable row level security;
revoke all on private.winter_ops from public,anon,authenticated;
alter table private.winter_log enable row level security;
revoke all on private.winter_log from public,anon,authenticated;

create function private.winter_audit() returns trigger language plpgsql security definer set search_path='' as $$
declare k text:=nullif(current_setting('telepuz.operation',true),''); description text:=nullif(current_setting('telepuz.detail',true),''); prev bigint;
begin
 if tg_table_name='profiles' then
   if new.bubbles<>old.bubbles then
     insert into private.winter_log(owner,kind,unit,delta,remaining,detail) values(new.id,coalesce(k,'Администрация'),'flakes',new.bubbles-old.bubbles,new.bubbles,description);
   end if;
 else
   prev:=case when tg_op='INSERT' then 100 else old.balance end;
   if new.balance<>prev then
     if k is null then
       k:=case when tg_op='INSERT' then 'Администрация'
        when new.round_id<>old.round_id then 'Ставка Crash'
        when new.refill_at is distinct from old.refill_at then 'Пополнение Crash'
        when new.state='won' and old.state='live' then 'Выплата Crash'
        else 'Администрация' end;
     end if;
     insert into private.winter_log(owner,kind,unit,delta,remaining,detail) values(new.owner,k,'balls',new.balance-prev,new.balance,description);
   end if;
 end if;
 return new;
end $$;
revoke all on function private.winter_audit() from public,anon,authenticated;
create trigger winter_flakes after update of bubbles on public.profiles for each row execute function private.winter_audit();
create trigger winter_balls after insert or update of balance on private.crash_wallet for each row execute function private.winter_audit();
CREATE OR REPLACE FUNCTION private.exchange_snow(to_game boolean, quantity bigint, request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   perform set_config('telepuz.operation','Обмен',true);
   update public.profiles set bubbles=f-delta where id=u;
   update private.crash_wallet set balance=b+delta where owner=u;
   perform set_config('telepuz.operation','',true);
   f:=f-delta;
 end if;
 return (select to_jsonb(s) from public.snow_balance s where s.owner=u)
     || jsonb_build_object('flakes',f,'code',outcome);
end $function$
;
create function private.winter(cmd text, args jsonb, nonce uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); dest uuid; p public.profiles%rowtype; other public.profiles%rowtype;
 day_msk date:=(now() at time zone 'Europe/Moscow')::date;
 daily private.winter_daily%rowtype; step int; rewards int[]:=array[5,10,15,20,25,30,50];
 c private.winter_codes%rowtype; codeval text:=upper(btrim(args->>'code'));
 gift private.winter_gifts%rowtype; item private.winter_catalog%rowtype; label text;
 v int; cap int; days int; result jsonb:='{}'; prior private.winter_ops%rowtype;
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
   return jsonb_build_object('flakes',p.bubbles,'day',step,'claimed',coalesce(daily.claimed=day_msk,false),'rewards',rewards,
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
   if p.bubbles<item.price then raise exception 'Недостаточно снежинок';end if;
   update private.winter_catalog set issued=issued+1 where sku=item.sku returning issued into v;
   insert into private.winter_gifts(sku,serial,owner) values(item.sku,v,dest);
   label:=item.title||' №'||v;
   perform set_config('telepuz.operation','Покупка подарка',true);
   perform set_config('telepuz.detail',label||case when dest=u then '' else ' для @'||other.username end,true);
   update public.profiles set bubbles=bubbles-item.price where id=u;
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
end $$;
create function public.winter(cmd text,args jsonb default '{}',nonce uuid default null) returns jsonb language sql security invoker set search_path='' as $$select private.winter($1,$2,$3)$$;
revoke all on function private.winter(text,jsonb,uuid),public.winter(text,jsonb,uuid) from public,anon;
grant execute on function private.winter(text,jsonb,uuid),public.winter(text,jsonb,uuid) to authenticated;
