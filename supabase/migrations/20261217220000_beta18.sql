create schema b18;
revoke all on schema b18 from public,anon,authenticated;
create table b18.users(
 id uuid primary key references public.profiles on delete cascade,active boolean default true,rights text[] default '{}',
 stars int default 3000 check(stars>=0),snow int default 200 check(snow>=0),premium timestamptz,theme text default 'night',badge text default '✦',frame text default 'none',motion boolean default false,
 muted timestamptz,warns int default 0,pin text,otp text,passkey jsonb,fail int default 0,blocked timestamptz);
insert into b18.users(id) values ('db28fab9-cb0c-4407-861a-0c1e0b348e59');
create table b18.sessions(uid uuid references b18.users on delete cascade,sid uuid,device text,created timestamptz default now(),last_seen timestamptz default now(),revoked boolean default false,verified boolean default false,temp text,challenge text,expires timestamptz,primary key(uid,sid));
create table b18.notes(id bigint generated always as identity primary key,uid uuid,body text,ts timestamptz default now());
create table b18.rooms(id bigint generated always as identity primary key,owner uuid,title text,kind text,members uuid[],pin bigint);
insert into b18.rooms(owner,title,kind) values ('db28fab9-cb0c-4407-861a-0c1e0b348e59','Общая беседа','group');
create table b18.messages(id bigint generated always as identity primary key,room bigint,author uuid,body text,kind text,media text,original uuid,ts timestamptz default now());
create index on b18.messages(room,id desc);
create table b18.reactions(msg bigint,uid uuid,emoji text,primary key(msg,uid));
create table b18.gifts(id bigint generated always as identity primary key,owner uuid,sku int,serial int,unique(sku,serial));
create table b18.offers(id bigint generated always as identity primary key,sender uuid,recipient uuid,give bigint,want bigint,state text default 'open');
create table b18.catalog(id int primary key,title text,emoji text,price int,cap int,issued int default 0);
insert into b18.catalog values(1,'Полярная сова','🦉',50,2027,0),(2,'Снежный шар','🔮',100,500,0),(3,'Ледяной дракон','🐉',200,100,0),(4,'Новогодняя ель','🎄',80,270,0);
create table b18.promos(code text primary key,amount int,expires timestamptz);
insert into b18.promos values('BETA2027',100,'2027-01-15 00:00+03');
create table b18.awards(uid uuid,tag text,primary key(uid,tag));
create table b18.races(id uuid primary key default gen_random_uuid(),uid uuid,started timestamptz default clock_timestamp(),score int,track int[]);
create index on b18.races(uid,started);
create table b18.activity(id bigint generated always as identity primary key,actor uuid,action text,target uuid,detail text,ts timestamptz default now());
create table b18.reports(id bigint generated always as identity primary key,actor uuid,target uuid,reason text,closed boolean default false,ts timestamptz default now());
create table b18.orders(uid uuid,request uuid,primary key(uid,request));
revoke all on all tables in schema b18 from public,anon,authenticated;
create function public.beta18(u uuid,s uuid,cmd text,a jsonb) returns jsonb language plpgsql security definer set search_path=b18,pg_catalog,pg_temp as $$
declare
 boss constant uuid:='db28fab9-cb0c-4407-861a-0c1e0b348e59'; chief boolean:=u=boss;
 me b18.users%rowtype; ss b18.sessions%rowtype; t uuid; n bigint; cost int; amt int; i int; label text; tagname text;
 nowmsk timestamp:=now() at time zone 'Europe/Moscow'; today date:=nowmsk::date; weekstart timestamptz:=date_trunc('week',nowmsk) at time zone 'Europe/Moscow';
 holiday boolean:=today between '2026-12-01' and '2027-01-14'; vip boolean; modok boolean;
 roomrow b18.rooms%rowtype; msg b18.messages%rowtype; item b18.catalog%rowtype; offer b18.offers%rowtype; race b18.races%rowtype;
 result jsonb:='{}'; logit boolean:=false; rights_in text[]; txt text:=btrim(coalesce(a->>'text','')); k text:=coalesce(a->>'kind',''); rid bigint; extra jsonb; lastday int; wins int;
begin
 if s is null or u is null or cmd is null or a is null or jsonb_typeof(a)<>'object' then raise exception 'Недопустимый запрос';end if;
 if cmd in ('swap','accept','give','premium','mute','warn','access','rights') then
  perform pg_advisory_xact_lock(180017);
 end if;
 select b.* into me from b18.users b join public.profiles p on p.id=b.id where p.id=u and b.active and not p.banned and (not chief or p.admin) for update of b;
 if not found then return '{"denied":true}';end if;
 vip:=coalesce(me.premium>now(),false);modok:=chief or 'moderate'=any(me.rights);
 select * into ss from b18.sessions where uid=u and sid=s;
 if not found then
  insert into b18.sessions(uid,sid,device,verified) values(u,s,left(a->>'device',110),me.pin is null and me.otp is null and me.passkey is null) returning * into ss;
  insert into notes(uid,body) values(u,'Новый вход в Beta · '||coalesce(ss.device,'Браузер'));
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
 elsif cmd='state' then
  rid:=coalesce((a->>'room')::bigint,1);
  select * into roomrow from rooms where id=rid and (members is null or u=any(members));
  if not found then rid:=1;end if;
  return jsonb_build_object(
   'id',u,'boss',chief,'rights',me.rights,'vip',vip,'stars',me.stars,'snow',me.snow,'until',me.premium,'muted',me.muted,'day',today,'holiday',holiday,
   'people',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'nick',p.username,'badge',case when b.premium>now() then b.badge end,'frame',b.frame,'motion',b.motion and b.premium>now(),'theme',b.theme,'rights',case when chief then b.rights end,'warnings',case when modok or u=p.id then b.warns end,'active',b.active) order by p.username) from users b join public.profiles p on p.id=b.id where (b.active or chief) and not p.banned),
   'room',rid,'rooms',(select jsonb_agg(r order by r.id) from rooms r where r.members is null or u=any(r.members)),
   'messages',(select jsonb_agg(q order by q.id) from (select m.id,m.body,m.author,m.original,m.ts,m.kind,(select jsonb_object_agg(uid,emoji) from reactions rr where rr.msg=m.id) reacts from messages m where m.room=rid order by m.id desc limit 60)q),
   'pinned',(select body from messages where room=rid and id=(select pin from rooms where id=rid)),
   'catalog',(select jsonb_agg(c order by id) from catalog c),
   'gifts',(select jsonb_agg(g order by id desc) from gifts g where exists(select from users b where b.id=g.owner and b.active)),
   'offers',(select jsonb_agg(o) from offers o where (o.sender=u or o.recipient=u) and o.state='open'),
   'awards',(select jsonb_agg(tag) from awards where uid=u and (tag like 'advent%' or tag='cup'||(weekstart at time zone 'Europe/Moscow')::date or tag like '%'||today::text)),
   'tasks',jsonb_build_array((select count(*) from races where uid=u and score is not null and (started at time zone 'Europe/Moscow')::date=today),(select count(*) from messages where author=u and (ts at time zone 'Europe/Moscow')::date=today),(select count(*) from reactions where uid=u)),
   'best',(select jsonb_agg(q) from (select uid,max(score) points from races where score is not null and started>=weekstart group by uid order by points desc limit 20)q),
   'records',(select jsonb_agg(q) from (select started,score from races where uid=u and score is not null order by started desc limit 10)q),
   'devices',(select jsonb_agg(jsonb_build_object('sid',sid,'device',device,'current',sid=s,'last',last_seen)) from sessions where uid=u and not revoked),
   'pin',me.pin is not null,'otp',me.otp is not null,'bio',me.passkey is not null,
   'notes',(select jsonb_agg(q) from (select id,body,ts from notes where uid=u order by id desc limit 15)q),
   'reports',case when modok then (select jsonb_agg(r order by id desc) from reports r where not closed) end,
   'stats',case when chief or 'audit'=any(me.rights) then (select jsonb_agg(q) from (select actor,count(*) total from activity group by actor)q) end,
   'log',case when chief or 'audit'=any(me.rights) then (select jsonb_agg(q) from (select * from activity order by id desc limit 40)q) end);

 elsif cmd='access' and chief then
  select id into t from public.profiles where lower(username)=lower(ltrim(txt,'@')) and not banned and id<>boss;
  if not found or k not in ('add','remove') then raise exception 'Проверьте ник участника';end if;
  insert into users(id,active) values(t,k='add') on conflict(id) do update set active=k='add',rights=case when k='remove' then '{}'::text[] else users.rights end;
  if k='remove' then update sessions set revoked=true where uid=t;end if;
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
   select m.* into msg from messages m join rooms r on r.id=m.room where m.id=(a->>'msg')::bigint and (r.members is null or u=any(r.members)) and (cmd='forward' or r.id=roomrow.id);
   if not found then raise exception 'Нет сообщения';end if;
  end if;
  if cmd='media' then return jsonb_build_object('url',msg.media);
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
  update races set score=amt where id=race.id;return jsonb_build_object('score',amt);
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
  if not exists(select from users b join public.profiles pr on pr.id=b.id where b.id=t and b.active and not pr.banned) then raise exception 'Выберите участника Beta';end if;
  if cmd='premium' then
   if me.stars<150 then raise exception 'Недостаточно тестовых звёзд';end if;
   update users set stars=stars-150 where id=u;update users set premium=greatest(now(),premium)+interval '30 days' where id=t;
   insert into notes(uid,body) values(t,'Активирован Premium Beta на 30 дней');result:='{"notice":"Premium активирован"}';
  elsif cmd='buy' then
   select * into item from catalog where id=(a->>'sku')::int and issued<cap for update;
   if not found or (item.id=4 and not holiday) then raise exception 'Недоступно';end if;
   cost:=case when holiday then item.price*8/10 else item.price end;
   if me.snow<cost then raise exception 'Недостаточно снежинок Beta';end if;
   update users set snow=snow-cost where id=u;update catalog set issued=issued+1 where id=item.id returning issued into n;
   insert into gifts(owner,sku,serial) values(t,item.id,n);insert into notes(uid,body) values(t,item.title||' №'||n);result:=jsonb_build_object('notice',item.title||' №'||n);
  elsif cmd='rights' and chief and t<>boss then
   rights_in:=array(select jsonb_array_elements_text(a->'rights'));
   if not rights_in<@array['moderate','audit','codes'] then raise exception 'Недопустимые права';end if;
   update users set rights=rights_in where id=t;txt:=array_to_string(rights_in,',');logit:=true;
  elsif cmd in ('warn','mute') and modok and t<>boss and t<>u and length(txt) between 2 and 200 then
   if cmd='warn' then update users set warns=warns+1 where id=t;
   else update users set muted=case when k='off' then null else now()+interval '1 hour' end where id=t;end if;
   insert into notes(uid,body) values(t,(case when cmd='warn' then 'Предупреждение' when k='off' then 'Мут снят' else 'Мут на час' end)||' · '||txt);logit:=true;
  elsif cmd='resolve' and modok then logit:=true;
  elsif cmd='report' and t<>u and length(txt) between 3 and 300 then insert into reports(actor,target,reason) values(u,t,txt);
  elsif cmd='give' and t<>u then
   update gifts set owner=t where owner=u and id=(a->>'give')::bigint;
   if not found then raise exception 'Нет подарка';end if;
   update offers set state='closed' where state='open' and (give=(a->>'give')::bigint or want=(a->>'give')::bigint);
  elsif cmd='swap' and u<>t then
   if not exists(select from gifts where owner=u and id=(a->>'give')::bigint) or not exists(select from gifts where owner=t and id=(a->>'want')::bigint) then raise exception 'Выберите по одному подарку';end if;
   insert into offers(sender,recipient,give,want) values(u,t,(a->>'give')::bigint,(a->>'want')::bigint);
  elsif cmd='accept' then
   update gifts set owner=u where id=offer.give and owner=t;if not found then raise exception 'Подарок сменил владельца';end if;
   update gifts set owner=t where id=offer.want and owner=u;if not found then raise exception 'Обмен устарел';end if;
   update offers set state='closed' where state='open' and (give in (offer.give,offer.want) or want in (offer.give,offer.want));
  else raise exception 'Проверьте права, участника и описание';end if;
 else raise exception 'Нет доступа';end if;
 if cmd in ('pin','bio_set','bio_off','otp_on','otp_off') then update sessions set verified=false where uid=u and sid<>s;end if;
 if logit then insert into activity(actor,action,target,detail) values(u,cmd,t,left(k||' '||txt,220));end if;
 return result;
end$$;
revoke all on function public.beta18(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.beta18(uuid,uuid,text,jsonb) to service_role;
