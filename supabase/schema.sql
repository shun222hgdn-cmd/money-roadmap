-- Money Roadmap 同期用テーブル（1ユーザー1行・中身は端末側で暗号化済み）
create table if not exists public.money_roadmap (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  payload text not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.money_roadmap enable row level security;

drop policy if exists "own row select" on public.money_roadmap;
drop policy if exists "own row insert" on public.money_roadmap;
drop policy if exists "own row update" on public.money_roadmap;
drop policy if exists "own row delete" on public.money_roadmap;
create policy "own row select" on public.money_roadmap for select to authenticated using (user_id = auth.uid());
create policy "own row insert" on public.money_roadmap for insert to authenticated with check (user_id = auth.uid());
create policy "own row update" on public.money_roadmap for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own row delete" on public.money_roadmap for delete to authenticated using (user_id = auth.uid());

revoke all on public.money_roadmap from anon;
grant select, insert, update, delete on public.money_roadmap to authenticated;

-- 2段階認証（認証アプリのコード）まで済んだログインでなければ、行を読めず書けない
drop policy if exists "require 2fa" on public.money_roadmap;
create policy "require 2fa" on public.money_roadmap as restrictive for all to authenticated
  using ((auth.jwt() ->> 'aal') = 'aal2')
  with check ((auth.jwt() ->> 'aal') = 'aal2');
