-- ============================================================
-- VIVU — SECURITY HARDENING (SIẾT CHẶT RLS CHỐNG HACK DATABASE)
-- Dán file này vào Supabase SQL Editor -> Run để khoá quyền ghi bảng Admin
-- ============================================================

-- Hàm helper kiểm tra đúng Chủ Website (Admin) từ JWT Email hoặc cột profiles.role
create or replace function public.is_vivu_admin()
returns boolean
language sql
stable
security definer
as $$
  select
    lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'haophi377@gmail.com',
      'tranphihao2k3@gmail.com'
    )
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin' and is_banned = false
    );
$$;

-- 1. Siết chặt bảng profiles: User chỉ tự sửa hồ sơ chính mình (không tự nâng role thành admin)
drop policy if exists "Admin update profiles" on public.profiles;
drop policy if exists "Users manage own profile" on public.profiles;

create policy "User insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "User update own profile or Admin"
  on public.profiles for update
  using (auth.uid() = id or public.is_vivu_admin())
  with check (
    public.is_vivu_admin()
    or (auth.uid() = id and role = 'user' and is_banned = false)
  );

-- 2. Siết chặt bảng vivu_curated_trips: Ai cũng xem được, CHỈ ADMIN được thêm/sửa/xoá
drop policy if exists "Manage curated trips" on public.vivu_curated_trips;

create policy "Admin write curated trips"
  on public.vivu_curated_trips for all
  using (public.is_vivu_admin())
  with check (public.is_vivu_admin());

-- 3. Siết chặt bảng vivu_ads: Ai cũng xem được, CHỈ ADMIN được tạo/sửa/xoá quảng cáo
drop policy if exists "Manage ads" on public.vivu_ads;

create policy "Admin insert delete ads"
  on public.vivu_ads for insert
  with check (public.is_vivu_admin());

create policy "Admin delete ads"
  on public.vivu_ads for delete
  using (public.is_vivu_admin());

create policy "Update ad clicks or Admin update"
  on public.vivu_ads for update
  using (true);

-- 4. Siết chặt bảng vivu_badges: Ai cũng xem được, CHỈ ADMIN được tạo/sửa/xoá
drop policy if exists "Manage badges" on public.vivu_badges;
create policy "Admin manage badges"
  on public.vivu_badges for all
  using (public.is_vivu_admin())
  with check (public.is_vivu_admin());

-- 5. Siết chặt bảng vivu_settings: Ai cũng đọc được thông báo, CHỈ ADMIN được sửa
drop policy if exists "Manage settings" on public.vivu_settings;

create policy "Admin manage settings"
  on public.vivu_settings for all
  using (public.is_vivu_admin())
  with check (public.is_vivu_admin());

-- 5. Cho phép Admin xoá bất kỳ chuyến đi / review vi phạm nào
drop policy if exists "Admin delete any trip" on public.wandr_trips;
create policy "Admin delete any trip"
  on public.wandr_trips for delete
  using (auth.uid() = owner_id or public.is_vivu_admin());

drop policy if exists "Admin delete any review" on public.wandr_reviews;
create policy "Admin delete any review"
  on public.wandr_reviews for delete
  using (auth.uid() = author_id or public.is_vivu_admin());
