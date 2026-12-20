create schema tp20;
revoke all on schema tp20 from public,anon,authenticated;
create table tp20.posts(id bigint generated always as identity primary key, uid uuid not null references public.profiles on delete cascade, body text not null, photo text, created timestamptz not null default now(), nonce uuid not null, unique(uid,nonce));
create table tp20.replies(id bigint generated always as identity primary key,pid bigint references tp20.posts on delete cascade,uid uuid not null references public.profiles on delete cascade,body text not null, created timestamptz default now());
create table tp20.marks(pid bigint references tp20.posts on delete cascade,uid uuid references public.profiles on delete cascade,kind text,primary key(pid,uid,kind));
create table tp20.follows(uid uuid references public.profiles on delete cascade,target uuid references public.profiles on delete cascade,primary key(uid,target));
create index on tp20.replies(pid,id);
create index on tp20.posts(uid,created);
create index on tp20.replies(uid,created);
revoke all on all tables in schema tp20 from public,anon,authenticated;
create function tp20.visible(v uuid,t uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.profiles p where p.id=t and p.banned=false) and not exists(select from public.user_blocks b where (b.owner=v and b.blocked=t) or (b.owner=t and b.blocked=v))
$$;
revoke all on function tp20.visible(uuid,uuid) from public,anon,authenticated;
create function public.telepuz_social20(op text,a jsonb default '{}') returns jsonb language plpgsql security definer set search_path=pg_catalog,tp20,pg_temp as $$
declare v uuid:=auth.uid(); pid0 bigint:=(a->>'id')::bigint; target0 uuid:=(a->>'target')::uuid; msg text:=btrim(coalesce(a->>'body','')); pic text:=nullif(a->>'photo',''); author0 uuid; staff boolean;
begin
 select (admin is true or head_admin is true or moderator is true) into staff from public.profiles where id=v and banned=false;
 if not found then raise exception 'Вход недоступен';end if;
 if op='feed' then
 return jsonb_build_object('items',coalesce((select jsonb_agg(q order by q.id desc) from (
 select p.id,p.uid,p.created,p.body,p.photo,u.name,u.username,
 exists(select from follows where uid=v and target=p.uid) as following,
 exists(select from marks where uid=v and pid=p.id and kind='like') as liked,
 exists(select from marks where uid=v and pid=p.id and kind='save') as saved,
 (select count(*) from marks m where m.pid=p.id and m.kind='like' and visible(v,m.uid)) as likes,
 (select count(*) from replies r where r.pid=p.id and visible(v,r.uid)) as replies
 from posts p join public.profiles u on u.id=p.uid
 where visible(v,p.uid) and p.id<coalesce((a->>'before')::bigint,9223372036854775807)
 and case a->>'filter' when 'mine' then p.uid=v when 'friends' then exists(select from follows where uid=v and target=p.uid)
 when 'saved' then exists(select from marks where pid=p.id and uid=v and kind='save') else true end
 order by p.id desc limit 5)q),'[]'::jsonb));
 elsif op='post' then
 if length(msg)>1800 or (pic is null and msg='') or length(pic)>300000 or pic not like '/9j/%' or pic ~ '[^a-zA-Z0-9+/=]' then raise exception 'Проверьте текст или фото';end if;
 perform pg_advisory_xact_lock(hashtext(v::text));
 if (select count(*) from posts where uid=v and created>now()-interval '1 minute')>=5 then raise exception 'Подождите минуту';end if;
 insert into posts(uid,body,photo,nonce) values(v,msg,pic,(a->>'nonce')::uuid) on conflict do nothing;
 elsif op='follow' then
 if target0=v or not visible(v,target0) then raise exception 'Профиль недоступен';end if;
 if a->>'on'='true' then insert into follows values(v,target0) on conflict do nothing;else delete from follows where uid=v and target=target0;end if;
 else
 select p.uid into author0 from posts p where p.id=pid0 and visible(v,p.uid);
 if not found then raise exception 'Запись недоступна';end if;
 if op='delete' and (author0=v or staff) then delete from posts where id=pid0;
 elsif op in ('like','save') then
 if a->>'on'='true' then insert into marks values(pid0,v,op) on conflict do nothing;else delete from marks where pid=pid0 and uid=v and kind=op;end if;
 elsif op='comment' and length(msg) between 1 and 600 then
 perform pg_advisory_xact_lock(hashtext(v::text));
 if (select count(*) from replies where uid=v and created>now()-interval '1 minute')>=15 then raise exception 'Подождите минуту';end if;
 insert into replies(pid,uid,body) values(pid0,v,msg);
 elsif op='remove' then delete from replies where pid=pid0 and id=(a->>'comment')::bigint and (uid=v or author0=v or staff);
 elsif op='comments' then return jsonb_build_object('items',(select jsonb_agg(q order by q.id) from (select r.id,r.uid,r.body,p.name,p.username from replies r join public.profiles p on p.id=r.uid where r.pid=pid0 and visible(v,r.uid) order by r.id desc limit 100) q));
 else raise exception 'Действие недоступно';end if;
 end if;
 return '{}'::jsonb;end$$;
revoke all on function public.telepuz_social20(text,jsonb) from public,anon,authenticated;
grant execute on function public.telepuz_social20(text,jsonb) to authenticated;