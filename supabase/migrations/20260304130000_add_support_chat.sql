create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz,
  last_message_preview text,
  unread_for_admin integer not null default 0,
  unread_for_user integer not null default 0,
  closed_at timestamptz
);

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'support_conversations_status_check'
      and conrelid = 'public.support_conversations'::regclass
  ) then
    alter table public.support_conversations
      drop constraint support_conversations_status_check;
  end if;
end $$;

alter table public.support_conversations
  add constraint support_conversations_status_check
  check (status in ('open', 'closed'));

create index if not exists support_conversations_last_message_idx
  on public.support_conversations (coalesce(last_message_at, created_at) desc);

create index if not exists support_conversations_unread_admin_idx
  on public.support_conversations (unread_for_admin)
  where unread_for_admin > 0;

create unique index if not exists support_conversations_user_open_idx
  on public.support_conversations (user_id)
  where status = 'open';

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.support_conversations(id) on delete cascade not null,
  sender_id uuid references auth.users(id) on delete cascade not null,
  sender_role text not null,
  content text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'support_messages_sender_role_check'
      and conrelid = 'public.support_messages'::regclass
  ) then
    alter table public.support_messages
      drop constraint support_messages_sender_role_check;
  end if;
end $$;

alter table public.support_messages
  add constraint support_messages_sender_role_check
  check (sender_role in ('user', 'admin'));

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'support_messages_content_check'
      and conrelid = 'public.support_messages'::regclass
  ) then
    alter table public.support_messages
      drop constraint support_messages_content_check;
  end if;
end $$;

alter table public.support_messages
  add constraint support_messages_content_check
  check (
    char_length(trim(content)) > 0
    and char_length(trim(content)) <= 2000
  );

create index if not exists support_messages_conversation_created_idx
  on public.support_messages (conversation_id, created_at asc);

alter table public.support_conversations enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists "Users can view own support conversations" on public.support_conversations;
drop policy if exists "Users can create own support conversations" on public.support_conversations;
drop policy if exists "Admins can view all support conversations" on public.support_conversations;

create policy "Users can view own support conversations"
  on public.support_conversations
  for select
  using (auth.uid() = user_id);

create policy "Users can create own support conversations"
  on public.support_conversations
  for insert
  with check (auth.uid() = user_id);

create policy "Admins can view all support conversations"
  on public.support_conversations
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

drop policy if exists "Users can view own support messages" on public.support_messages;
drop policy if exists "Admins can view all support messages" on public.support_messages;
drop policy if exists "Users can send support messages" on public.support_messages;
drop policy if exists "Admins can send support messages" on public.support_messages;

create policy "Users can view own support messages"
  on public.support_messages
  for select
  using (
    exists (
      select 1
      from public.support_conversations sc
      where sc.id = support_messages.conversation_id
        and sc.user_id = auth.uid()
    )
  );

create policy "Admins can view all support messages"
  on public.support_messages
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

create policy "Users can send support messages"
  on public.support_messages
  for insert
  with check (
    auth.uid() = sender_id
    and sender_role = 'user'
    and exists (
      select 1
      from public.support_conversations sc
      where sc.id = support_messages.conversation_id
        and sc.user_id = auth.uid()
    )
  );

create policy "Admins can send support messages"
  on public.support_messages
  for insert
  to authenticated
  with check (
    auth.uid() = sender_id
    and sender_role = 'admin'
    and public.has_role(auth.uid(), 'admin'::text)
  );

create or replace function public.handle_support_message_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.support_conversations
  set
    updated_at = now(),
    last_message_at = new.created_at,
    last_message_preview = left(new.content, 180),
    unread_for_admin = case
      when new.sender_role = 'user' then unread_for_admin + 1
      else unread_for_admin
    end,
    unread_for_user = case
      when new.sender_role = 'admin' then unread_for_user + 1
      else unread_for_user
    end,
    status = 'open',
    closed_at = null
  where id = new.conversation_id;

  return new;
end;
$$;

drop trigger if exists support_message_after_insert on public.support_messages;

create trigger support_message_after_insert
after insert on public.support_messages
for each row
execute function public.handle_support_message_insert();

create or replace function public.get_or_create_support_conversation()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  conversation_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sessao indisponivel';
  end if;

  if public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Administradores nao usam este fluxo';
  end if;

  select sc.id
  into conversation_id
  from public.support_conversations sc
  where sc.user_id = auth.uid()
    and sc.status = 'open'
  order by sc.created_at desc
  limit 1;

  if conversation_id is not null then
    return conversation_id;
  end if;

  begin
    insert into public.support_conversations (user_id)
    values (auth.uid())
    returning id into conversation_id;
  exception
    when unique_violation then
      select sc.id
      into conversation_id
      from public.support_conversations sc
      where sc.user_id = auth.uid()
        and sc.status = 'open'
      order by sc.created_at desc
      limit 1;
  end;

  return conversation_id;
end;
$$;

create or replace function public.mark_support_conversation_read(_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  is_admin boolean;
  owns_conversation boolean;
begin
  if auth.uid() is null then
    raise exception 'Sessao indisponivel';
  end if;

  is_admin := public.has_role(auth.uid(), 'admin'::text);

  if not is_admin then
    select exists (
      select 1
      from public.support_conversations sc
      where sc.id = _conversation_id
        and sc.user_id = auth.uid()
    )
    into owns_conversation;

    if not owns_conversation then
      raise exception 'Acesso negado';
    end if;
  end if;

  if is_admin then
    update public.support_conversations
    set
      unread_for_admin = 0,
      updated_at = now()
    where id = _conversation_id;

    update public.support_messages
    set read_at = now()
    where conversation_id = _conversation_id
      and sender_role = 'user'
      and read_at is null;
  else
    update public.support_conversations
    set
      unread_for_user = 0,
      updated_at = now()
    where id = _conversation_id
      and user_id = auth.uid();

    update public.support_messages
    set read_at = now()
    where conversation_id = _conversation_id
      and sender_role = 'admin'
      and read_at is null;
  end if;
end;
$$;

create or replace function public.list_support_conversations()
returns table (
  id uuid,
  user_id uuid,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  last_message_at timestamptz,
  last_message_preview text,
  unread_for_admin integer,
  unread_for_user integer,
  closed_at timestamptz,
  full_name text,
  email text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  return query
  select
    sc.id,
    sc.user_id,
    sc.status,
    sc.created_at,
    sc.updated_at,
    sc.last_message_at,
    sc.last_message_preview,
    sc.unread_for_admin,
    sc.unread_for_user,
    sc.closed_at,
    coalesce(
      nullif(p.full_name, ''),
      nullif(au.raw_user_meta_data->>'full_name', ''),
      nullif(split_part(coalesce(au.email, ''), '@', 1), '')
    )::text as full_name,
    au.email::text as email
  from public.support_conversations sc
  left join public.profiles p on p.user_id = sc.user_id
  left join auth.users au on au.id = sc.user_id
  order by coalesce(sc.last_message_at, sc.created_at) desc;
end;
$$;

grant execute on function public.get_or_create_support_conversation() to authenticated;
grant execute on function public.mark_support_conversation_read(uuid) to authenticated;
grant execute on function public.list_support_conversations() to authenticated;
