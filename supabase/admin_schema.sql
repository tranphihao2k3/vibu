-- ============================================================
-- WANDR / VIVU — ADMIN EXTENSION SQL SCHEMA
-- Copy file này dán vào Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

-- 1. Mở rộng bảng profiles thêm cột kiểm duyệt & thông tin liên hệ để dễ tìm kiếm
alter table public.profiles
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists username text,
  add column if not exists role text not null default 'user',
  add column if not exists is_banned boolean not null default false;

create index if not exists idx_profiles_phone on public.profiles(phone);
create index if not exists idx_profiles_username on public.profiles(username);

-- 2. Bảng Chuyến đi mẫu do Admin soạn sẵn (hiển thị nổi bật ngoài Cộng đồng)
create table if not exists public.vivu_curated_trips (
  id text primary key,
  title text not null,
  destination text not null,
  country text not null default 'Việt Nam',
  emoji text not null default '✨',
  days_count int not null default 3,
  budget bigint not null default 5000000,
  is_active boolean not null default true,
  is_featured boolean not null default true,
  clones int not null default 0,
  trip_data jsonb not null,
  created_at timestamptz not null default now()
);

-- 3. Bảng Quảng cáo & Đối tác tài trợ (có đếm lượt click thật)
create table if not exists public.vivu_ads (
  id text primary key,
  title text not null,
  subtitle text not null,
  cta_label text not null default 'Xem ưu đãi',
  target_url text not null,
  placement text not null default 'home_banner', -- home_banner | planner_card | community_banner
  badge text not null default 'Tài trợ',
  accent_bg text not null default '#FFF4EE',
  is_active boolean not null default true,
  clicks int not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Bảng Huy hiệu do Admin tạo thêm
create table if not exists public.vivu_badges (
  id text primary key,
  emoji text not null default '🏅',
  title text not null,
  location text not null,
  badge_group text not null default 'vietnam', -- vietnam | world
  rarity text not null default 'Hiếm', -- Phổ thông | Hiếm | Cực hiếm
  bg text not null default 'bg-[#EEF2FF] border-indigo-200',
  keywords text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Bảng Cài đặt & Thông báo toàn hệ thống (1 dòng duy nhất id = 'global')
create table if not exists public.vivu_settings (
  id text primary key,
  announcement_text text not null default '',
  announcement_active boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.vivu_settings
  add column if not exists config jsonb not null default '{}'::jsonb;

insert into public.vivu_settings (id, announcement_text, announcement_active, config)
values ('global', '', false, '{}'::jsonb)
on conflict (id) do nothing;

-- 5. Bật RLS & Policies
alter table public.vivu_curated_trips enable row level security;
alter table public.vivu_ads enable row level security;
alter table public.vivu_badges enable row level security;
alter table public.vivu_settings enable row level security;

-- Policies cho profiles (cho phép admin cập nhật kiểm duyệt)
drop policy if exists "Admin update profiles" on public.profiles;
create policy "Admin update profiles"
  on public.profiles for update using (true);

-- Policies cho vivu_curated_trips
drop policy if exists "Public read curated trips" on public.vivu_curated_trips;
create policy "Public read curated trips"
  on public.vivu_curated_trips for select using (true);

drop policy if exists "Manage curated trips" on public.vivu_curated_trips;
create policy "Manage curated trips"
  on public.vivu_curated_trips for all using (true) with check (true);

-- Policies cho vivu_ads
drop policy if exists "Public read ads" on public.vivu_ads;
create policy "Public read ads"
  on public.vivu_ads for select using (true);

drop policy if exists "Manage ads" on public.vivu_ads;
create policy "Manage ads"
  on public.vivu_ads for all using (true) with check (true);

drop policy if exists "Public read badges" on public.vivu_badges;
create policy "Public read badges"
  on public.vivu_badges for select using (true);

drop policy if exists "Manage badges" on public.vivu_badges;
create policy "Manage badges"
  on public.vivu_badges for all using (true) with check (true);

-- Policies cho vivu_settings
drop policy if exists "Public read settings" on public.vivu_settings;
create policy "Public read settings"
  on public.vivu_settings for select using (true);

drop policy if exists "Manage settings" on public.vivu_settings;
create policy "Manage settings"
  on public.vivu_settings for all using (true) with check (true);
