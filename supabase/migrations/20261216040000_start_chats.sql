-- One authenticated snapshot. Keep the existing inbox RLS and exclude avatar blobs.
create or replace function public.telepuz_start_chats()
returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object(
   'profile',jsonb_build_object('id',p.id,'name',p.name,'username',p.username,
     'bubbles',p.bubbles,'banned',p.banned,'admin',p.admin,'created_at',p.created_at,
     'last_seen',p.last_seen,'premium',p.premium,'moderator',p.moderator,
     'support',p.support,'head_admin',p.head_admin),
   'dialogs',case when p.banned then '[]'::jsonb else
     coalesce((select jsonb_agg(d) from public.telepuz_inbox() as d),'[]'::jsonb) end)
 from public.profiles p where p.id=(select auth.uid())
$$;
revoke all on function public.telepuz_start_chats() from public,anon;
grant execute on function public.telepuz_start_chats() to authenticated;
