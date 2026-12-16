-- Respect the same RLS policies as direct reads. No avatar payload on the critical path.
create or replace function public.telepuz_inbox()
returns setof jsonb language sql stable security invoker set search_path = '' as $$
  with recent as (
    select distinct on (peer_id) peer_id,id,left(body,120) as preview
    from (
      select case when sender=(select auth.uid()) then recipient else sender end as peer_id,
             id,body
      from public.messages
      where sender=(select auth.uid()) or recipient=(select auth.uid())
    ) mine order by peer_id,id desc
  )
  select jsonb_build_object('id',p.id,'name',p.name,'username',p.username,
    'premium',p.premium,'admin',p.admin,'last_seen',p.last_seen,'banned',p.banned,
    'moderator',p.moderator,'support',p.support,'head_admin',p.head_admin,
    'preview',r.preview)
  from recent r join public.profiles p on p.id=r.peer_id
  order by r.id desc
$$;
revoke all on function public.telepuz_inbox() from public,anon;
grant execute on function public.telepuz_inbox() to authenticated;
