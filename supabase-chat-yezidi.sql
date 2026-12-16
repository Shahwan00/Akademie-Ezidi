-- Run this file in Supabase Dashboard > SQL Editor.
create table if not exists public.yezidi_dictionary (
 id uuid primary key default gen_random_uuid(), yezidi_word text not null, meaning_yezidi text not null,
 created_by uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(),
 constraint yezidi_word_not_empty check(length(trim(yezidi_word))>0),
 constraint yezidi_meaning_not_empty check(length(trim(meaning_yezidi))>0)
);
create index if not exists yezidi_dictionary_word_idx on public.yezidi_dictionary(yezidi_word);
alter table public.yezidi_dictionary enable row level security;
drop policy if exists "Signed-in users can read Yezidi dictionary" on public.yezidi_dictionary;
create policy "Signed-in users can read Yezidi dictionary" on public.yezidi_dictionary for select to authenticated using(true);
drop policy if exists "Signed-in users can add Yezidi words" on public.yezidi_dictionary;
create policy "Signed-in users can add Yezidi words" on public.yezidi_dictionary for insert to authenticated with check(auth.uid()=created_by);
drop policy if exists "Authors can update their Yezidi words" on public.yezidi_dictionary;
create policy "Authors can update their Yezidi words" on public.yezidi_dictionary for update to authenticated using(auth.uid()=created_by) with check(auth.uid()=created_by);
drop policy if exists "Authors can delete their Yezidi words" on public.yezidi_dictionary;
create policy "Authors can delete their Yezidi words" on public.yezidi_dictionary for delete to authenticated using(auth.uid()=created_by);
create table if not exists public.yezidi_chat_messages (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in('user','assistant')), content text not null, created_at timestamptz not null default now()
);
create index if not exists yezidi_chat_messages_user_created_idx on public.yezidi_chat_messages(user_id,created_at);
alter table public.yezidi_chat_messages enable row level security;
drop policy if exists "Users can read their own Yezidi chat" on public.yezidi_chat_messages;
create policy "Users can read their own Yezidi chat" on public.yezidi_chat_messages for select to authenticated using(auth.uid()=user_id);
drop policy if exists "Users can add to their own Yezidi chat" on public.yezidi_chat_messages;
create policy "Users can add to their own Yezidi chat" on public.yezidi_chat_messages for insert to authenticated with check(auth.uid()=user_id);
