-- 해율이의 홈워크 캘린더: 푸시 알림 구독 표
-- Supabase 대시보드 → SQL Editor → New query 에 이 파일 내용을 붙여 넣고 Run 을 누르세요.
-- 여러 번 실행해도 괜찮아요. (schema.sql 에도 같은 내용이 들어 있어요)

-- 알림을 받는 기기 하나당 한 줄. role 은 이 기기가 부모님 기기인지 해율이 기기인지.
create table if not exists public.push_subscription (
  endpoint text primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  role text not null check (role in ('parent', 'child')),
  created_at timestamptz not null default now()
);

create index if not exists push_subscription_owner_idx on public.push_subscription (owner);

-- 보안: 로그인한 가족 계정은 자기 가족 기기 구독만 보고 바꿀 수 있다.
alter table public.push_subscription enable row level security;

drop policy if exists "push_select_own" on public.push_subscription;
create policy "push_select_own" on public.push_subscription
  for select to authenticated using ((select auth.uid()) = owner);

drop policy if exists "push_insert_own" on public.push_subscription;
create policy "push_insert_own" on public.push_subscription
  for insert to authenticated with check ((select auth.uid()) = owner);

drop policy if exists "push_update_own" on public.push_subscription;
create policy "push_update_own" on public.push_subscription
  for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

drop policy if exists "push_delete_own" on public.push_subscription;
create policy "push_delete_own" on public.push_subscription
  for delete to authenticated using ((select auth.uid()) = owner);
