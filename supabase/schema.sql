-- 해율이의 홈워크 캘린더: Supabase 데이터베이스 설정
-- Supabase 대시보드 → SQL Editor → New query 에 이 파일 내용을 붙여 넣고 Run 을 누르세요.
-- 여러 번 실행해도 괜찮아요.

-- 가족 계정 하나당 한 줄: 앱의 모든 기록(state)을 JSON으로 저장한다.
-- version 은 여러 기기에서 동시에 저장할 때 서로 덮어쓰지 않도록 확인하는 번호.
create table if not exists public.family_state (
  owner uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  state jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- 보안: 로그인한 가족 계정은 자기 기록만 읽고 쓸 수 있다.
alter table public.family_state enable row level security;

drop policy if exists "family_state_select_own" on public.family_state;
create policy "family_state_select_own" on public.family_state
  for select to authenticated
  using ((select auth.uid()) = owner);

drop policy if exists "family_state_insert_own" on public.family_state;
create policy "family_state_insert_own" on public.family_state
  for insert to authenticated
  with check ((select auth.uid()) = owner);

drop policy if exists "family_state_update_own" on public.family_state;
create policy "family_state_update_own" on public.family_state
  for update to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner);

-- 다른 기기에서 바뀐 내용을 바로 받기 위한 실시간(Realtime) 설정
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'family_state'
  ) then
    alter publication supabase_realtime add table public.family_state;
  end if;
end $$;
