-- ============================================================
-- WANDR TRAVEL PLANNER — SUPABASE POSTGRESQL SCHEMA
-- Copy toàn bộ file này dán vào Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

-- 1. Profiles (tự động gắn với auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Wandr Explorer',
  avatar text not null default '😎',
  travel_streak int not null default 1,
  created_at timestamptz not null default now()
);

-- 2. Trips (lưu đầy đủ 4 lớp Ai - Ở đâu - Khi nào - Bao nhiêu + Vote/Chat/Checklist)
create table if not exists public.wandr_trips (
  id text primary key,
  owner_id uuid references auth.users(id) on delete set null,
  title text not null,
  destination text not null,
  is_public boolean not null default true,
  clone_count int not null default 0,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_wandr_trips_owner on public.wandr_trips(owner_id);
create index if not exists idx_wandr_trips_updated on public.wandr_trips(updated_at desc);

-- 3. Reviews riêng của Wandr (chỉ gắn place_id, không sao chép review Google)
create table if not exists public.wandr_reviews (
  id text primary key,
  author_id uuid references auth.users(id) on delete set null,
  place_id text not null,
  place_name text not null,
  destination text not null,
  data jsonb not null,
  likes int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_wandr_reviews_place on public.wandr_reviews(place_id);

-- 4. Bật Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.wandr_trips enable row level security;
alter table public.wandr_reviews enable row level security;

-- Policies cho profiles
create policy "Public read profiles"
  on public.profiles for select using (true);

create policy "Users manage own profile"
  on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

-- Policies cho wandr_trips (hỗ trợ cả khách dùng thử & user đã đăng nhập cộng tác qua link)
create policy "Read public or own trips"
  on public.wandr_trips for select
  using (is_public = true or auth.uid() = owner_id);

create policy "Insert trips"
  on public.wandr_trips for insert
  with check (auth.uid() = owner_id or owner_id is null);

create policy "Update public or own trips"
  on public.wandr_trips for update
  using (is_public = true or auth.uid() = owner_id);

create policy "Delete own trips"
  on public.wandr_trips for delete
  using (auth.uid() = owner_id or owner_id is null);

-- Policies cho wandr_reviews
create policy "Read all reviews"
  on public.wandr_reviews for select using (true);

create policy "Insert reviews"
  on public.wandr_reviews for insert
  with check (auth.uid() = author_id or author_id is null);

create policy "Update review likes"
  on public.wandr_reviews for update using (true);

-- 5. Bật Supabase Realtime cho đồng bộ nhóm tức thì
alter publication supabase_realtime add table public.wandr_trips;
alter publication supabase_realtime add table public.wandr_reviews;
