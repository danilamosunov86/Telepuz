alter table public.messages add column edited_at timestamptz;
grant select(edited_at) on public.messages to authenticated;

create function private.edit_chat_message(message_id bigint, expected_body text, new_body text)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  revised text := regexp_replace(new_body, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  changed_at timestamptz;
begin
  if actor is null or revised is null or char_length(revised) not between 1 and 4000
     or expected_body is null or revised = expected_body then
    raise exception 'Invalid edit' using errcode = '22023';
  end if;
  update public.messages m set body = revised, edited_at = clock_timestamp()
  where m.id = message_id and m.sender = actor and m.body = expected_body
    and m.media_path is null and m.media_kind is null and m.story_id is null
    and exists (select 1 from public.profiles where id=actor and not banned)
    and exists (select 1 from public.profiles where id=m.recipient and not banned)
    and not exists (select 1 from public.user_blocks b where
      (b.owner=actor and b.blocked=m.recipient) or (b.owner=m.recipient and b.blocked=actor))
  returning m.edited_at into changed_at;
  if not found then raise exception 'Edit unavailable' using errcode = 'P0002'; end if;
  return changed_at;
end; $$;

create function public.edit_chat_message(message_id bigint, expected_body text, new_body text)
returns timestamptz language sql security invoker set search_path = '' as $$
  select private.edit_chat_message(message_id, expected_body, new_body);
$$;
revoke all on function private.edit_chat_message(bigint,text,text), public.edit_chat_message(bigint,text,text) from public, anon, authenticated;
grant execute on function private.edit_chat_message(bigint,text,text), public.edit_chat_message(bigint,text,text) to authenticated;
