create schema winter19;
revoke all on schema winter19 from public,anon,authenticated;
create table winter19.users(
 id uuid primary key references public.profiles on delete cascade,active boolean default true,rights text[] default '{}',
 stars int default 3000 check(stars>=0),snow int default 200 check(snow>=0),premium timestamptz,theme text default 'night',badge text default '✦',frame text default 'none',motion boolean default false,
 muted timestamptz,warns int default 0,pin text,otp text,passkey jsonb,fail int default 0,blocked timestamptz);
insert into winter19.users(id) values ('db28fab9-cb0c-4407-861a-0c1e0b348e59');
create table winter19.sessions(uid uuid references winter19.users on delete cascade,sid uuid,device text,created timestamptz default now(),last_seen timestamptz default now(),revoked boolean default false,verified boolean default false,temp text,challenge text,expires timestamptz,primary key(uid,sid));
create table winter19.notes(id bigint generated always as identity primary key,uid uuid,body text,ts timestamptz default now());
create table winter19.rooms(id bigint generated always as identity primary key,owner uuid,title text,kind text,members uuid[],pin bigint);
insert into winter19.rooms(owner,title,kind) values ('db28fab9-cb0c-4407-861a-0c1e0b348e59','Общая беседа','group');
create table winter19.messages(id bigint generated always as identity primary key,room bigint,author uuid,body text,kind text,media text,original uuid,ts timestamptz default now());
create index on winter19.messages(room,id desc);
create table winter19.reactions(msg bigint,uid uuid,emoji text,primary key(msg,uid));
create table winter19.gifts(id bigint generated always as identity primary key,owner uuid,sku int,serial int,unique(sku,serial));
create table winter19.offers(id bigint generated always as identity primary key,sender uuid,recipient uuid,give bigint,want bigint,state text default 'open');
create table winter19.catalog(id int primary key,title text,emoji text,price int,cap int,issued int default 0);
insert into winter19.catalog values(1,'Полярная сова','🦉',50,2027,0),(2,'Снежный шар','🔮',100,500,0),(3,'Ледяной дракон','🐉',200,100,0),(4,'Новогодняя ель','🎄',80,270,0);
create table winter19.promos(code text primary key,amount int,expires timestamptz);
insert into winter19.promos values('WINTER2027',100,'2027-01-15 00:00+03');
create table winter19.awards(uid uuid,tag text,primary key(uid,tag));
create table winter19.races(id uuid primary key default gen_random_uuid(),uid uuid,started timestamptz default clock_timestamp(),score int,track int[]);
create index on winter19.races(uid,started);
create table winter19.activity(id bigint generated always as identity primary key,actor uuid,action text,target uuid,detail text,ts timestamptz default now());
create table winter19.reports(id bigint generated always as identity primary key,actor uuid,target uuid,reason text,closed boolean default false,ts timestamptz default now());
create table winter19.orders(uid uuid,request uuid,primary key(uid,request));
revoke all on all tables in schema winter19 from public,anon,authenticated;
alter table winter19.users add column photo text, add column photo_rev uuid;
alter table winter19.users add column num bigint generated always as identity, add column bio_text text default '', add column track text default '',add column bday text default '',add column cover text default 'polar',add column color text default 'auto',add column hidden boolean default true,add column xp int default 0,add column tree text default '',add column duty text,add column tint text default '#f7ce85',add column pay int default 0,add column strikes int default 0,add column last_pay date,add column fishing timestamptz;
alter table winter19.messages add column expires timestamptz,add column options text[];
create table winter19.votes(mid bigint references winter19.messages on delete cascade,voter uuid,choice int,primary key(mid,voter));
create table winter19.blocks(uid uuid,target uuid,primary key(uid,target));
create table winter19.lots(id bigint generated always as identity primary key,gift bigint unique references winter19.gifts,seller uuid,price int check(price between 1 and 100000),ends timestamptz,bidder uuid);
create table winter19.duels(id bigint generated always as identity primary key,player uuid,opponent uuid,move int,ends timestamptz default now()+interval '1 day');
create table winter19.santa(uid uuid primary key,surprise text);
create table winter19.calls(uid uuid primary key,room bigint,sid uuid,connection uuid,video boolean,seen timestamptz);
create table winter19.signals(id bigint generated always as identity primary key,source uuid,dest uuid,payload jsonb,ts timestamptz default now());
create index on winter19.signals(dest,id);
create index on winter19.messages(author,ts);
create table winter19.throttle(uid uuid,ts timestamptz);
create index on winter19.throttle(uid,ts);
create table winter19.visits(uid uuid,device text,ts timestamptz default now());
create function winter19.log_session() returns trigger language plpgsql set search_path=winter19,pg_temp as $$begin insert into visits(uid,device) values(new.uid,new.device);return new;end$$;
create trigger session_history after insert on winter19.sessions for each row execute function winter19.log_session();
insert into winter19.visits select uid,device,created from winter19.sessions;
insert into winter19.rooms(owner,title,kind,members) select 'db28fab9-cb0c-4407-861a-0c1e0b348e59','Штаб команды','staff',array(select id from winter19.users where cardinality(rights)>0 or id='db28fab9-cb0c-4407-861a-0c1e0b348e59');
create function winter19.refresh_staff() returns trigger language plpgsql set search_path=winter19,pg_temp as $$begin
 update rooms set members=array(select id from users where active and (cardinality(rights)>0 or id=rooms.owner)) where kind='staff';return null;end$$;
create trigger sync_roles after insert or delete or update of rights,active on winter19.users for each statement execute function winter19.refresh_staff();
create function winter19.held() returns trigger language plpgsql set search_path=winter19,pg_temp as $$begin
 if exists(select 1 from lots where gift=old.id) then raise exception 'Подарок выставлен на торги';end if;return new;end$$;
create trigger held before update of owner on winter19.gifts for each row execute function winter19.held();
create function winter19.deny(x uuid,y uuid) returns boolean language sql stable set search_path=winter19,pg_temp as $$select exists(select from blocks where (uid=x and target=y) or (uid=y and target=x))$$;
create function winter19.settle() returns void language plpgsql set search_path=winter19,pg_temp as $$
declare z lots%rowtype;begin
 for z in delete from lots where ends<=now() returning * loop
  if z.bidder is not null then
   update gifts set owner=z.bidder where id=z.gift and owner=z.seller;
   if not found then raise exception 'Изменился владелец';end if;
   update users set snow=snow+z.price where id=z.seller;
   insert into notes(uid,body) values(z.bidder,'Вы выиграли аукцион №'||z.id),(z.seller,'Аукцион №'||z.id||' завершён · +'||z.price||' ❄');
  end if;
 end loop;
end$$;
revoke all on all tables in schema winter19 from public,anon,authenticated;
revoke all on all functions in schema winter19 from public,anon,authenticated;
create or replace function public.winter_season19(u uuid,s uuid,cmd text,a jsonb) returns jsonb language plpgsql security definer set search_path=winter19,pg_catalog,pg_temp as $$
declare
 boss constant uuid:='db28fab9-cb0c-4407-861a-0c1e0b348e59'; chief boolean:=u=boss;
 me winter19.users%rowtype; ss winter19.sessions%rowtype; t uuid; n bigint; cost int; amt int; i int; label text; tagname text;
 nowmsk timestamp:=now() at time zone 'Europe/Moscow'; today date:=nowmsk::date; weekstart timestamptz:=date_trunc('week',nowmsk) at time zone 'Europe/Moscow';
 holiday boolean:=today between '2026-12-01' and '2027-01-14'; vip boolean; modok boolean;
 roomrow winter19.rooms%rowtype; msg winter19.messages%rowtype; item winter19.catalog%rowtype; offer winter19.offers%rowtype; race winter19.races%rowtype;
 result jsonb:='{}'; logit boolean:=false; rights_in text[]; txt text:=btrim(coalesce(a->>'text','')); k text:=coalesce(a->>'kind',''); rid bigint; extra jsonb; lastday int; wins int;lot19 lots%rowtype;info19 text;ready19 timestamptz;
begin
 if s is null or u is null or cmd is null or a is null or jsonb_typeof(a)<>'object' then raise exception 'Недопустимый запрос';end if;
 if cmd in ('state','market19','season19','duel19','job19','call19','swap','accept','give','premium','mute','warn','access','rights','credit') then
  perform pg_advisory_xact_lock(190019);
 end if;
 if cmd in ('state','lock') and not exists(select from users where id=u) then
   insert into users(id) select id from public.profiles where id=u and not banned on conflict do nothing;
 end if;
 select b.* into me from winter19.users b join public.profiles p on p.id=b.id where p.id=u and b.active and not p.banned and (not chief or p.admin) for update of b;
 if not found then return '{"denied":true}';end if;
 vip:=coalesce(me.premium>now(),false);modok:=chief or 'moderate'=any(me.rights);
 select * into ss from winter19.sessions where uid=u and sid=s;
 if not found then
  insert into winter19.sessions(uid,sid,device,verified) values(u,s,left(a->>'device',110),me.pin is null and me.otp is null and me.passkey is null) returning * into ss;
  insert into notes(uid,body) values(u,'Новый вход в сезоне · '||coalesce(ss.device,'Браузер'));
 end if;
 if ss.revoked then return '{"revoked":true}';end if;
 if cmd='lock' and (me.pin is not null or me.otp is not null or me.passkey is not null) then
  update sessions set verified=false where uid=u and sid=s;ss.verified:=false;
 end if;
 if cmd='lock' and ss.verified then return '{}';end if;
 if cmd='security_info' then
  return jsonb_build_object('verified',ss.verified,'otp',me.otp,'passkey',me.passkey,'challenge',case when ss.expires>now() then ss.challenge end,'temp',case when ss.expires>now() then ss.temp end,'pin',me.pin is not null);
 end if;
 if cmd='challenge' then
  update sessions set challenge=a->>'challenge',expires=now()+interval '3 minutes' where uid=u and sid=s;return '{}';
 end if;
 if cmd='unlock' then
  if me.blocked>now() then return '{"error":"Подождите 5 минут после неудачных попыток"}';end if;
  if (coalesce(me.pin=extensions.crypt(a->>'pin',me.pin),false) or (me.pin is null and me.passkey is null) or (me.passkey is not null and ss.challenge=a->>'validChallenge' and ss.expires>now())) and (me.otp is null or (me.otp=a->>'validOtp')) then
    update sessions set verified=true,challenge=null where uid=u and sid=s;update users set fail=0,blocked=null where id=u;return '{"ok":true}';
  end if;
  update users set fail=(fail+1)%5,blocked=case when fail>=4 then now()+interval '5 minutes' end where id=u;return '{"error":"Проверьте PIN и одноразовый код"}';
 end if;
 if not ss.verified then return jsonb_build_object('locked',true,'pin',me.pin is not null,'otp',me.otp is not null,'bio',me.passkey is not null);end if;
 if ss.last_seen<now()-interval '1 minute' then update sessions set last_seen=now() where uid=u and sid=s;end if;
 if cmd in ('send','poll19','timed19','forward','room','duel19','report','swap') then
  delete from throttle where ts<now()-interval '10 seconds';
  if (select count(*) from throttle where uid=u)>=6 then raise exception 'Слишком часто. Повторите через 10 секунд';end if;
  insert into throttle values(u,now());
  if me.muted>now() or (select count(*) from messages where author=u and ts>now()-interval '10 seconds' and ts<=now())>=6 or (cmd='timed19' and (select count(*) from messages where author=u and ts>now())>=20) then raise exception 'Пауза перед отправкой или достигнут лимит';end if;
 end if;
 if cmd='otp_start' then update sessions set temp=a->>'secret',expires=now()+interval '10 minutes' where uid=u and sid=s;return '{}';
 elsif cmd='otp_on' then
  if ss.temp is null or ss.expires<=now() or ss.temp is distinct from a->>'validOtp' or me.otp is not null then raise exception 'Код не подошёл';end if;
  update users set otp=ss.temp where id=u;update sessions set temp=null where uid=u and sid=s;
 elsif cmd='otp_off' then
  if me.otp is null or me.otp is distinct from a->>'validOtp' then raise exception 'Нужен код из приложения';end if;
  update users set otp=null where id=u;
 elsif cmd='pin' then
  if me.blocked>now() then return '{"error":"Подождите 5 минут"}';end if;
  if me.pin is not null and me.pin is distinct from extensions.crypt(a->>'old',me.pin) then
   update users set fail=(fail+1)%5,blocked=case when fail>=4 then now()+interval '5 minutes' end where id=u;return '{"error":"Неверный текущий PIN"}';end if;
  if txt!~'^[0-9]{6}$' and txt<>'' then raise exception 'Введите шесть цифр';end if;
  update users set pin=case when txt<>'' then extensions.crypt(txt,extensions.gen_salt('bf',10)) end,passkey=case when txt<>'' then passkey end where id=u;
 elsif cmd='bio_set' then
  if me.pin is null or ss.challenge is null or ss.challenge is distinct from a->>'validChallenge' or ss.expires<=now() then raise exception 'Сначала задайте PIN';end if;
  update users set passkey=a->'key' where id=u;update sessions set challenge=null where uid=u and sid=s;
 elsif cmd='bio_off' then update users set passkey=null where id=u;
 elsif cmd='revoke' then
  update sessions set revoked=true where uid=u and sid<>s and sid=(a->>'sid')::uuid;
 elsif cmd='avatar' then
  if k='remove' then
   update users set photo=null,photo_rev=null where id=u;
  elsif k='set' then
   if length(txt) not between 100 and 65536 or txt !~ '^/9j/[A-Za-z0-9+/]*={0,2}$' then raise exception 'Выберите другое фото';end if;
   if right(encode(decode(txt,'base64'),'hex'),4)<>'ffd9' then raise exception 'Ошибка формата фото';end if;
   update users set photo=txt,photo_rev=gen_random_uuid() where id=u;
  else raise exception 'Неизвестное действие';end if;
 elsif cmd='photos' then
  select jsonb_object_agg(b.photo_rev,b.photo) into extra from users b join public.profiles p on b.id=p.id
  where b.photo_rev in (select value::uuid from jsonb_array_elements_text(a->'keys') limit 24)
  and (b.active or chief) and not p.banned;
  return jsonb_build_object('photos',coalesce(extra,'{}'::jsonb));
 elsif cmd='state' then
  perform winter19.settle();
  delete from messages where expires<=now();
  select * into me from users where id=u;
  rid:=coalesce((a->>'room')::bigint,1);
  select * into roomrow from rooms where id=rid and (members is null or u=any(members));
  if not found then rid:=1;end if;
  return jsonb_build_object(
   'id',u,'boss',chief,'rights',me.rights,'vip',vip,'stars',me.stars,'snow',me.snow,'until',me.premium,'muted',me.muted,'day',today,'holiday',holiday,
   'blockedIds',(select jsonb_agg(target) from blocks where uid=u),
   'visits',(select jsonb_agg(q) from (select device,ts from visits where uid=u order by ts desc limit 12)q),
   'lots',(select jsonb_agg(l order by id desc) from lots l where not winter19.deny(u,l.seller)),
   'duels',(select jsonb_agg(jsonb_build_object('id',id,'player',player,'opponent',opponent)) from duels where u in(player,opponent) and ends>now() and not winter19.deny(player,opponent)),
   'santa',(select case when surprise is null then 'done' else 'waiting' end from santa where uid=u),
   'queued',(select jsonb_agg(jsonb_build_object('id',id,'body',body,'ts',ts)) from messages where author=u and room=rid and ts>now()),
   'people',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'nick',p.username,'num',b.num,'about',b.bio_text,'track',b.track,'bday',b.bday,'cover',b.cover,'xp',b.xp,'tree',b.tree,'color',case when b.premium>now() then b.color end,'hidden',b.hidden,'last',case when not b.hidden and not winter19.deny(u,b.id) then (select max(last_seen) from sessions where uid=b.id and not revoked) end,'duty',b.duty,'tint',b.tint,'job',case when chief or u=b.id then jsonb_build_object('pay',b.pay,'strikes',b.strikes,'last',b.last_pay) end,'photoRev',b.photo_rev,'badge',case when b.premium>now() then b.badge end,'frame',b.frame,'motion',b.motion and b.premium>now(),'theme',b.theme,'rights',case when chief then b.rights end,'creator',p.id=boss,'muteUntil',case when modok then b.muted end,'wallet',case when chief then jsonb_build_object('stars',b.stars,'snow',b.snow) end,'warnings',case when modok or u=p.id then b.warns end,'active',b.active) order by p.username) from users b join public.profiles p on p.id=b.id where (b.active or chief) and not p.banned),
   'room',rid,'rooms',(select jsonb_agg(r order by r.id) from rooms r where r.members is null or u=any(r.members)),
   'messages',(select jsonb_agg(q order by q.ts,q.id) from (select m.id,m.body,m.author,m.original,m.ts,m.kind,m.expires,m.options,(select jsonb_object_agg(choice,total) from (select choice,count(*) total from votes where mid=m.id group by choice) v) counts,(select choice from votes where mid=m.id and voter=u) voted,(select jsonb_object_agg(uid,emoji) from reactions rr where rr.msg=m.id) reacts from messages m where m.room=rid and m.ts<=now() and not winter19.deny(u,m.author) order by m.ts desc,m.id desc limit 60)q),
   'pinned',(select body from messages where room=rid and not winter19.deny(u,author) and ts<=now() and id=(select pin from rooms where id=rid)),
   'catalog',(select jsonb_agg(c order by id) from catalog c),
   'gifts',(select jsonb_agg(g order by id desc) from gifts g where exists(select from users b where b.id=g.owner and b.active)),
   'offers',(select jsonb_agg(o) from offers o where (o.sender=u or o.recipient=u) and o.state='open' and not winter19.deny(o.sender,o.recipient)),
   'awards',(select jsonb_agg(tag) from awards where uid=u and (tag like 'pass19_%' or tag like 'advent%' or tag='cup'||(weekstart at time zone 'Europe/Moscow')::date or tag like '%'||today::text)),
   'tasks',jsonb_build_array((select count(*) from races where uid=u and score is not null and (started at time zone 'Europe/Moscow')::date=today),(select count(*) from messages where author=u and ts<=now() and (ts at time zone 'Europe/Moscow')::date=today),(select count(*) from reactions where uid=u)),
   'best',(select jsonb_agg(q) from (select uid,max(score) points from races where score is not null and started>=weekstart group by uid order by points desc limit 20)q),
   'records',(select jsonb_agg(q) from (select started,score from races where uid=u and score is not null order by started desc limit 10)q),
   'devices',(select jsonb_agg(jsonb_build_object('sid',sid,'device',device,'current',sid=s,'last',last_seen)) from sessions where uid=u and not revoked),
   'pin',me.pin is not null,'otp',me.otp is not null,'bio',me.passkey is not null,
   'notes',(select jsonb_agg(q) from (select id,body,ts from notes where uid=u order by id desc limit 15)q),
   'reports',case when modok then (select jsonb_agg(r order by id desc) from reports r where not closed) end,
   'stats',case when chief or 'audit'=any(me.rights) then (select jsonb_agg(q) from (select actor,count(*) total from activity group by actor)q) end,
   'log',case when chief or 'audit'=any(me.rights) then (select jsonb_agg(q) from (select * from activity order by id desc limit 40)q) end);

 elsif cmd='profile19' then
  if length(txt)>180 or length(coalesce(a->>'track',''))>70 or k not in ('polar','rose','forest','sky') or coalesce(a->>'color','auto') not in ('auto','mint','peach','lilac') then raise exception 'Проверьте поля';end if;
  if coalesce(a->>'bday','')<>'' then perform ('2000-'||(a->>'bday'))::date;if (a->>'bday')!~'^[01][0-9]-[0-3][0-9]$' then raise exception 'Дата в формате ММ-ДД';end if;end if;
  update users set bio_text=txt,track=left(a->>'track',70),bday=a->>'bday',cover=k,color=case when vip then a->>'color' else 'auto' end where id=u;
 elsif cmd='privacy19' then update users set hidden=coalesce((a->>'hidden')::boolean,true) where id=u;
 elsif cmd='block19' then
  t:=(a->>'target')::uuid;if t=u or not exists(select from users where id=t) then raise exception 'Нет участника';end if;
  if k='on' then delete from calls where uid=u;insert into blocks values(u,t) on conflict do nothing;else delete from blocks where uid=u and target=t;end if;
 elsif cmd='job19' and chief then
  t:=(a->>'target')::uuid;amt:=coalesce((a->>'pay')::int,0);
  if t=boss or length(txt)>32 or amt not between 0 and 5000 or coalesce(a->>'tint','')!~'^#[a-fA-F0-9]{6}$' then raise exception 'Проверьте должность';end if;
  if k='appoint' then
   update users set duty=nullif(txt,''),tint=a->>'tint',pay=case when txt='' then 0 else amt end where id=t and active;
   info19:=case when txt='' then 'Должность снята' else 'Новая должность · '||txt end;
  elsif k='pay' then
   update users set last_pay=today,snow=snow+pay where id=t and active and pay>0 and (last_pay is null or last_pay<=today-7) returning pay into amt;
   info19:='Зарплата · +'||amt||' ❄';
  elsif k in ('strike','pardon') and length(txt)>1 then
   update users set strikes=strikes+case when k='strike' then 1 else -1 end where id=t and active and (strikes>0 or k='strike');
   info19:=case when k='strike' then 'Выговор · ' else 'Снят выговор · ' end||txt;
  else raise exception 'Проверьте действие';end if;
  if not found then raise exception 'Проверьте сотрудника, сумму и дату выплаты';end if;
  insert into notes(uid,body) values(t,info19);txt:=info19;logit:=true;
 elsif cmd='market19' then
  perform winter19.settle();
  amt:=coalesce((a->>'price')::int,0);
  if k in ('sale','auction') then
   n:=(a->>'gift')::bigint;
   if amt not between 1 and 100000 or not exists(select from gifts where id=n and owner=u) or exists(select from lots where gift=n) then raise exception 'Проверьте подарок и цену';end if;
   insert into lots(gift,seller,price,ends) values(n,u,amt,case when k='auction' then now()+interval '1 hour' end);
   update offers set state='closed' where state='open' and (give=n or want=n);
  else
   select * into lot19 from lots where id=(a->>'lot')::bigint for update;
   if not found then return '{"notice":"Торги завершены"}';end if;
   if k='cancel' and lot19.seller=u and lot19.bidder is null then delete from lots where id=lot19.id;
   elsif lot19.seller<>u and not winter19.deny(u,lot19.seller) then
    if k='take' and lot19.ends is null then amt:=lot19.price;
    elsif k='bid' and lot19.ends is not null and lot19.bidder is distinct from u and amt between lot19.price+1 and 100000 then
     update users set snow=snow+lot19.price where id=lot19.bidder;
    else raise exception 'Обновите лот и проверьте сумму';end if;
    update users set snow=snow-amt where id=u and snow>=amt;if not found then raise exception 'Недостаточно снежинок';end if;
    if k='take' then
     delete from lots where id=lot19.id;update gifts set owner=u where id=lot19.gift and owner=lot19.seller;
     if not found then raise exception 'Подарок недоступен';end if;
     update users set snow=snow+amt where id=lot19.seller;
     insert into notes(uid,body) values(lot19.seller,'Продан подарок · +'||amt||' ❄');
    else update lots set bidder=u,price=amt where id=lot19.id;end if;
   else raise exception 'Действие недоступно';end if;
  end if;
 elsif cmd='season19' then
  if k='cast' then
   if me.fishing>now()-interval '5 seconds' then raise exception 'Подождите перед забросом';end if;
   amt:=1800+floor(random()*3500)::int;update users set fishing=clock_timestamp()+amt*interval '1 millisecond' where id=u;return jsonb_build_object('wait',amt);
  elsif k='catch' then
   if me.fishing is null then raise exception 'Забросьте удочку';end if;
   update users set fishing=null where id=u;
   if clock_timestamp() not between me.fishing and me.fishing+interval '3 seconds' then return '{"notice":"Рыба ушла"}';end if;
   amt:=1+floor(random()*5)::int;
   insert into awards values(u,'fish'||today) on conflict do nothing;
   if found then update users set xp=xp+20,snow=snow+10 where id=u;info19:=' · +20 XP и 10 ❄';end if;
   return jsonb_build_object('notice','Улов · '||(array['Окунь','Судак','Щука','Форель','Лосось'])[amt]||coalesce(info19,''));
  elsif k='daily' then
   insert into awards values(u,'daily'||today) on conflict do nothing;if not found then raise exception 'Сегодня уже получено';end if;
   update users set xp=xp+10,snow=snow+15 where id=u;
  elsif k='pass' and holiday then
   amt:=coalesce((a->>'tier')::int,0);
   if amt not between 1 and least(10,me.xp/40) then raise exception 'Наберите больше опыта';end if;
   insert into awards values(u,'pass19_'||amt) on conflict do nothing;if not found then raise exception 'Уже получено';end if;
   update users set snow=snow+amt*10 where id=u;
  elsif k='tree' and holiday and length(txt)<=12 and txt!~'[^12345]' then update users set tree=txt where id=u;
  elsif k='santa' and holiday and txt in ('🎁','🧸','🎅','🦌','🛷') then
   insert into santa values(u,txt) on conflict do nothing;if not found then raise exception 'Вы уже участвовали';end if;
   select uid,surprise into t,info19 from santa where uid<>u and surprise is not null and not winter19.deny(u,uid) and uid in (select id from users where active) order by random() limit 1;
   if found then
    insert into notes(uid,body) values(t,'Тайный Санта · '||txt||' +30 ❄'),(u,'Тайный Санта · '||info19||' +30 ❄');
    update users set snow=snow+30 where id in(u,t);update santa set surprise=null where uid in(u,t);
   else return '{"notice":"Ищем пару для обмена"}';end if;
  else raise exception 'Недоступно';end if;
 elsif cmd='duel19' then
  amt:=coalesce((a->>'move')::int,-1);
  if amt not between 0 and 2 or me.muted>now() then raise exception 'Действие недоступно';end if;
  if k='challenge' then
   t:=(a->>'target')::uuid;
   if t=u or not exists(select from users where id=t and active) or winter19.deny(u,t) or exists(select from duels where player=u and ends>now()) then raise exception 'Проверьте игрока или завершите вызов';end if;
   insert into duels(player,opponent,move) values(u,t,amt);insert into notes(uid,body) values(t,'Вас вызвали на снежную дуэль');
  elsif k='answer' then
   delete from duels where id=(a->>'id')::bigint and opponent=u and ends>now() and not winter19.deny(u,player) returning player,move into t,n;
   if not found then raise exception 'Вызов закрыт';end if;
   info19:=case when n=amt then 'Ничья' when (amt-n+3)%3=1 then 'Победа' else 'Поражение' end;
   insert into notes(uid,body) values(u,'Дуэль · '||info19),(t,'Дуэль · '||case info19 when 'Победа' then 'Поражение' when 'Ничья' then 'Ничья' else 'Победа' end);
   insert into awards select z,'duel'||today from unnest(array[u,t]) z on conflict do nothing;
   return jsonb_build_object('notice',info19);
  else delete from duels where id=(a->>'id')::bigint and u in(player,opponent);end if;
 elsif cmd='call19' then
  rid:=(a->>'room')::bigint;
  if not exists(select from rooms where id=rid and kind<>'channel' and (members is null or u=any(members))) or me.muted>now() then raise exception 'Комната недоступна';end if;
  delete from calls where seen<now()-interval '24 seconds';delete from signals where ts<now()-interval '45 seconds';
  if k='leave' then delete from calls where uid=u and connection=(a->>'connection')::uuid;return '{}';end if;
  if k='join' then
   if (select count(*) from calls where room=rid and uid<>u)>=6 or exists(select from calls where room=rid and winter19.deny(u,uid)) then raise exception 'Комната недоступна или заполнена';end if;
   delete from calls where uid=u;insert into calls values(u,rid,s,gen_random_uuid(),(a->>'video')::boolean,now()) returning connection into t;
  else
   update calls set seen=now() where uid=u and sid=s and room=rid and connection=(a->>'connection')::uuid returning connection into t;
   if not found then raise exception 'Сеанс звонка завершён';end if;
  end if;
  if k='signal' then
   if length(a->>'payload')>64000 or not exists(select from calls where room=rid and connection=(a->>'to')::uuid and not winter19.deny(u,uid)) then raise exception 'Нет соединения';end if;
   insert into signals(source,dest,payload) values(t,(a->>'to')::uuid,a->'payload');return '{}';
  end if;
  return jsonb_build_object('connection',t,'peers',(select jsonb_agg(jsonb_build_object('uid',uid,'conn',connection,'video',video)) from calls where room=rid and uid<>u and not winter19.deny(u,uid)),'signals',(select jsonb_agg(jsonb_build_object('id',id,'src',source,'payload',payload) order by id) from signals where dest=t and id>coalesce((a->>'since')::bigint,0)));
 elsif cmd in ('poll19','vote19','timed19','unschedule19') then
  rid:=(a->>'room')::bigint;
  select * into roomrow from rooms where id=rid and (members is null or u=any(members));
  if not found or me.muted>now() or (roomrow.kind='channel' and roomrow.owner<>u and cmd<>'vote19') then raise exception 'Недоступно';end if;
  if cmd='vote19' then
   select * into msg from messages where id=(a->>'msg')::bigint and room=rid and kind='poll' and not winter19.deny(u,author);
   amt:=coalesce((a->>'choice')::int,0);
   if not found or amt not between 1 and cardinality(msg.options) then raise exception 'Нет ответа';end if;
   insert into votes values(msg.id,u,amt) on conflict(mid,voter) do update set choice=excluded.choice;
  elsif cmd='unschedule19' then
   delete from messages where author=u and ts>now() and id=(a->>'msg')::bigint;
  elsif length(txt) between 1 and 1800 then
   if cmd='poll19' then
    rights_in:=array(select distinct trim(value) from jsonb_array_elements_text(a->'options') where length(trim(value)) between 1 and 90);
    if cardinality(rights_in) not between 2 and 6 then raise exception 'Нужно от 2 до 6 разных ответов';end if;
    insert into messages(room,author,body,kind,options) values(rid,u,txt,'poll',rights_in);
   else
    ready19:=coalesce((a->>'when')::timestamptz,now());amt:=coalesce((a->>'ttl')::int,0);
    if ready19 not between now()-interval '1 minute' and now()+interval '30 days' or amt not in (0,60,3600,86400) then raise exception 'Проверьте время отправки';end if;
    insert into messages(room,author,body,kind,ts,expires) values(rid,u,txt,'text',greatest(ready19,now()),case when amt>0 then greatest(ready19,now())+amt*interval '1 second' end);
   end if;
  else raise exception 'Введите текст';end if;
 elsif cmd='credit' and chief then
  t:=(a->>'target')::uuid;
  amt:=(a->>'amount')::int;
  if k not in ('stars','snow') or coalesce(amt,0) not between 1 and 10000 or length(txt) not between 2 and 150 or a->>'nonce' is null then raise exception 'Проверьте валюту, сумму и причину';end if;
  insert into orders values(u,(a->>'nonce')::uuid) on conflict do nothing;
  if not found then return '{"notice":"Уже начислено"}';end if;
  update users set stars=stars+case when k='stars' then amt else 0 end,snow=snow+case when k='snow' then amt else 0 end where id=t and active;
  if not found then raise exception 'Участник недоступен';end if;
  txt:='+'||amt||case when k='stars' then ' ☆' else ' ❄' end||' · '||txt;
  insert into notes(uid,body) values(t,'Начисление в сезоне · '||txt);
  k:='';logit:=true;
 elsif cmd='access' and chief then
  select id into t from public.profiles where lower(username)=lower(ltrim(txt,'@')) and not banned and id<>boss;
  if not found or k not in ('add','remove') then raise exception 'Проверьте ник участника';end if;
  insert into users(id,active) values(t,k='add') on conflict(id) do update set active=k='add',rights=case when k='remove' then '{}'::text[] else users.rights end;
  if k='remove' then delete from calls where uid=t;delete from messages where author=t and ts>now();update users set duty=null,pay=0 where id=t;update sessions set revoked=true where uid=t;end if;
  logit:=true;
 elsif cmd='room' then
  if length(txt) not between 1 and 54 or k not in ('group','channel') then raise exception 'Проверьте название';end if;
  insert into rooms(owner,title,kind,members) values(u,txt,k,case when a->>'privacy'='closed' then array(select id from users where active and (id=u or (a->'members') ? id::text)) end) returning id into rid;
  return jsonb_build_object('room',rid);
 elsif cmd in ('send','forward','react','pin_msg','media') then
  select * into roomrow from rooms where id=(a->>'room')::bigint and (members is null or u=any(members));
  if not found then raise exception 'Нет доступа к беседе';end if;
  if cmd<>'media' and me.muted>now() then raise exception 'Действует мут';end if;
  if cmd<>'send' then
   select m.* into msg from messages m join rooms r on r.id=m.room where m.ts<=now() and (m.expires is null or m.expires>now()) and not winter19.deny(u,m.author) and m.id=(a->>'msg')::bigint and (r.members is null or u=any(r.members)) and (cmd='forward' or r.id=roomrow.id);
   if not found then raise exception 'Нет сообщения';end if;
  end if;
  if cmd='forward' and exists(select from rooms where id=msg.room and members is not null) then raise exception 'Закрытая беседа';end if; if cmd in ('forward','pin_msg') and (msg.kind='poll' or msg.expires is not null) then raise exception 'Нельзя переслать или закрепить';end if; if cmd='media' then return jsonb_build_object('url',msg.media);
  elsif cmd='react' then
   if txt not in ('❤️','🔥','👍','😂','❄️') then raise exception 'Неизвестная реакция';end if;
   delete from reactions r where r.msg=msg.id and r.uid=u and r.emoji=txt;
   if not found then insert into reactions values(msg.id,u,txt) on conflict on constraint reactions_pkey do update set emoji=excluded.emoji;end if;
  elsif cmd='pin_msg' then
   if roomrow.owner<>u and not modok then raise exception 'Нет прав';end if;
   update rooms set pin=case when pin=msg.id then null else msg.id end where id=roomrow.id;
  else
   if roomrow.kind='channel' and roomrow.owner<>u then raise exception 'Публикует только автор канала';end if;
   if cmd='forward' then insert into messages(room,author,body,kind,media,original) values(roomrow.id,u,msg.body,msg.kind,msg.media,coalesce(msg.original,msg.author));
   else
    if k='text' and length(txt) between 1 and 1800 then insert into messages(room,author,body,kind) values(roomrow.id,u,txt,k);
    elsif k in ('audio','video') and length(a->>'url') between 10 and 2800000 and (a->>'url')~('^data:'||k||'/(webm|mp4|ogg);base64,') then
     insert into messages(room,author,body,kind,media) values(roomrow.id,u,case when k='audio' then 'Голосовое' else 'Видеокружок' end,k,a->>'url');
    else raise exception 'Проверьте сообщение или размер записи';end if;
   end if;
  end if;
 elsif cmd='start' then
  insert into races(uid,track) values(u,array(select floor(random()*3)::int from generate_series(1,12))) returning * into race;
  return jsonb_build_object('id',race.id,'track',race.track);
 elsif cmd='finish' then
  select * into race from races where uid=u and id=(a->>'id')::uuid and score is null and clock_timestamp()-started between interval '10 seconds' and interval '60 seconds' for update;
  if not found or txt!~'^[012]{12}$' then raise exception 'Заезд завершён или истёк';end if;
  amt:=0;
  for i in 1..12 loop if substr(txt,i,1)::int=race.track[i] then amt:=amt+10;end if;end loop;
  insert into awards values(u,'raceXp'||today) on conflict do nothing;if found then update users set xp=xp+20 where id=u;end if;update races set score=amt where id=race.id;return jsonb_build_object('score',amt);
 elsif cmd in ('task','calendar','promo','tournament') then
  tagname:=k||today;
  if cmd='promo' then
   select amount into amt from promos where code=upper(txt) and expires>now();
   if not found then raise exception 'Код не найден или истёк';end if;tagname:='code:'||upper(txt);
  elsif cmd='calendar' and holiday then amt:=15+5*(extract(day from today)::int%5);tagname:='advent'||today;
  elsif cmd='task' and ((k='race' and exists(select from races where uid=u and score is not null and (started at time zone 'Europe/Moscow')::date=today)) or (k='chat' and exists(select from messages where author=u and (ts at time zone 'Europe/Moscow')::date=today))) then amt:=25;
  elsif cmd='tournament' and exists(select from races where uid=u and started>=weekstart and score>=90) then amt:=100;tagname:='cup'||(weekstart at time zone 'Europe/Moscow')::date;
  else raise exception 'Условие пока не выполнено';end if;
  insert into awards values(u,tagname) on conflict do nothing;
  if not found then raise exception 'Награда уже получена';end if;
  update users set snow=snow+amt where id=u;result:=jsonb_build_object('notice','+'||amt||' ❄');
 elsif cmd='code' and (chief or 'codes'=any(me.rights)) then
  if upper(txt)!~'^[A-Z0-9_-]{4,24}$' or coalesce((a->>'amount')::int,0) not between 1 and 1000 or coalesce((a->>'days')::int,0) not between 1 and 30 then raise exception 'Код 4–24 знака, до 1000 ❄ и 30 дней';end if;
  insert into promos values(upper(txt),(a->>'amount')::int,now()+make_interval(days=>(a->>'days')::int));logit:=true;
 elsif cmd='look' then
  if k not in ('night','ice','berry') or (not vip and k<>'night') or txt not in ('✦','👑','💎','🌙') or coalesce(a->>'frame','') not in ('none','frost','gold') then raise exception 'Проверьте настройки Premium';end if;
  update users set theme=k,badge=txt,motion=vip and coalesce((a->>'motion')::boolean,false),frame=a->>'frame' where id=u;
 elsif cmd in ('buy','premium','give','rights','warn','mute','report','resolve','swap','accept','cancel') then
  if cmd in ('buy','premium','give','swap','accept') then insert into orders values(u,(a->>'nonce')::uuid) on conflict do nothing;if not found then return '{"notice":"Уже выполнено"}';end if;end if;
  if cmd in ('accept','cancel') then
   select * into offer from offers where id=(a->>'offer')::bigint and state='open' and (recipient=u or sender=u) for update;
   if not found then raise exception 'Обмен закрыт';end if;
   if cmd='cancel' then update offers set state='closed' where id=offer.id;return '{}';end if;
   if offer.recipient<>u then raise exception 'Подтверждает получатель';end if;
   t:=offer.sender;
  elsif cmd='resolve' and modok then
   update reports set closed=true where id=(a->>'report')::bigint and not closed returning target into t;
   if not found then raise exception 'Жалоба закрыта';end if;
  else t:=(a->>'target')::uuid;end if;
  if not exists(select from users b join public.profiles pr on pr.id=b.id where b.id=t and b.active and not pr.banned) then raise exception 'Выберите участника сезона';end if;
  if cmd in ('give','swap','premium','buy','accept') and winter19.deny(u,t) then raise exception 'Недоступно';end if; if cmd='premium' then
   if me.stars<150 then raise exception 'Недостаточно сезонных звёзд';end if;
   update users set stars=stars-150 where id=u;update users set premium=greatest(now(),premium)+interval '30 days' where id=t;
   insert into notes(uid,body) values(t,'Активирован Premium сезона на 30 дней');result:='{"notice":"Premium активирован"}';
  elsif cmd='buy' then
   select * into item from catalog where id=(a->>'sku')::int and issued<cap for update;
   if not found or (item.id=4 and not holiday) then raise exception 'Недоступно';end if;
   cost:=case when holiday then item.price*8/10 else item.price end;
   if me.snow<cost then raise exception 'Недостаточно снежинок сезона';end if;
   update users set snow=snow-cost where id=u;update catalog set issued=issued+1 where id=item.id returning issued into n;
   insert into gifts(owner,sku,serial) values(t,item.id,n);insert into notes(uid,body) values(t,item.title||' №'||n);result:=jsonb_build_object('notice',item.title||' №'||n);
  elsif cmd='rights' and chief and t<>boss then
   rights_in:=array(select jsonb_array_elements_text(a->'rights'));
   if not rights_in<@array['moderate','audit','codes'] then raise exception 'Недопустимые права';end if;
   update users set rights=rights_in where id=t;if cardinality(rights_in)=0 then delete from calls where uid=t and room in(select id from rooms where kind='staff');delete from messages where author=t and ts>now() and room in(select id from rooms where kind='staff');end if;txt:=array_to_string(rights_in,',');logit:=true;
  elsif cmd in ('warn','mute') and modok and t<>boss and t<>u and length(txt) between 2 and 200 then
   if cmd='mute' and k='on' then delete from messages where author=t and ts>now();delete from calls where uid=t;end if; if cmd='warn' then update users set warns=warns+1 where id=t;
   else update users set muted=case when k='off' then null else now()+interval '1 hour' end where id=t;end if;
   insert into notes(uid,body) values(t,(case when cmd='warn' then 'Предупреждение' when k='off' then 'Мут снят' else 'Мут на час' end)||' · '||txt);logit:=true;
  elsif cmd='resolve' and modok then logit:=true;
  elsif cmd='report' and t<>u and length(txt) between 3 and 300 then insert into reports(actor,target,reason) values(u,t,txt);
  elsif cmd='give' and t<>u then
   update gifts set owner=t where owner=u and id=(a->>'give')::bigint;
   if not found then raise exception 'Нет подарка';end if;
   update offers set state='closed' where state='open' and (give=(a->>'give')::bigint or want=(a->>'give')::bigint);
  elsif cmd='swap' and u<>t then
   if exists(select from lots where gift in ((a->>'give')::bigint,(a->>'want')::bigint)) then raise exception 'Подарок выставлен на торги';end if; if not exists(select from gifts where owner=u and id=(a->>'give')::bigint) or not exists(select from gifts where owner=t and id=(a->>'want')::bigint) then raise exception 'Выберите по одному подарку';end if;
   insert into offers(sender,recipient,give,want) values(u,t,(a->>'give')::bigint,(a->>'want')::bigint);
  elsif cmd='accept' then
   update gifts set owner=u where id=offer.give and owner=t;if not found then raise exception 'Подарок сменил владельца';end if;
   update gifts set owner=t where id=offer.want and owner=u;if not found then raise exception 'Обмен устарел';end if;
   update offers set state='closed' where state='open' and (give in (offer.give,offer.want) or want in (offer.give,offer.want));
  else raise exception 'Проверьте права, участника и описание';end if;
 else raise exception 'Нет доступа';end if;
 if cmd in ('pin','bio_set','bio_off','otp_on','otp_off') then update sessions set verified=false where uid=u and sid<>s;end if;
 if cmd in ('task','calendar') then update users set xp=xp+15 where id=u;end if; if logit then insert into activity(actor,action,target,detail) values(u,cmd,t,left(k||' '||txt,220));end if;
 return result;
end$$;
revoke all on function public.winter_season19(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.winter_season19(uuid,uuid,text,jsonb) to service_role;
