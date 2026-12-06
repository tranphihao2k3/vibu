import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { Trip } from "@/types/wandr";

export interface AdminProfileRow {
  id: string;
  display_name: string;
  avatar: string;
  email?: string | null;
  phone?: string | null;
  username?: string | null;
  role?: string;
  is_banned?: boolean;
  travel_streak: number;
  created_at: string;
}

export interface CuratedTripRow {
  id: string;
  title: string;
  destination: string;
  country: string;
  emoji: string;
  days_count: number;
  budget: number;
  is_active: boolean;
  is_featured: boolean;
  clones: number;
  trip_data: Trip;
  created_at: string;
}

export type AdPlacement = "home_banner" | "planner_card" | "community_banner";

export interface AdRow {
  id: string;
  title: string;
  subtitle: string;
  cta_label: string;
  target_url: string;
  placement: AdPlacement;
  badge: string;
  accent_bg: string;
  is_active: boolean;
  clicks: number;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
}

export interface SiteConfig {
  // Branding & Homepage Hero
  siteName: string;
  heroBadge: string;
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  supportEmail: string;
  facebookUrl: string;
  tiktokUrl: string;
  instagramUrl: string;
  // Maintenance & Feature Flags
  maintenanceMode: boolean;
  maintenanceMessage: string;
  showGlobe3D: boolean;
  defaultVehicle: "car" | "scooter" | "moto";
  showHotDestinations: boolean;
  showFeaturedTrips: boolean;
  showPhotoWall: boolean;
  allowNewReviews: boolean;
  allowPublicTrips: boolean;
  // SEO Meta Overrides
  seoTitle: string;
  seoDescription: string;
  // Audit trail (last 30 admin actions)
  auditLog: AuditLogEntry[];
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  siteName: "ViVu",
  heroBadge: "Ai · Ở đâu · Khi nào · Bao nhiêu",
  heroTitle: "Lên kèo du lịch",
  heroHighlight: "đúng vibe",
  heroSubtitle:
    "Đầy đủ 6 module từ địa cầu 3D, lịch trình kéo thả, bản đồ GPS trực tuyến, chia tiền đa tiền tệ, bình chọn nhóm đến Trip Recap kiểu Spotify Wrapped.",
  supportEmail: "haophi377@gmail.com",
  facebookUrl: "",
  tiktokUrl: "",
  instagramUrl: "",
  maintenanceMode: false,
  maintenanceMessage:
    "ViVu đang nâng cấp máy chủ để mang lại trải nghiệm mượt hơn. Vui lòng quay lại sau ít phút nhé!",
  showGlobe3D: true,
  defaultVehicle: "car",
  showHotDestinations: true,
  showFeaturedTrips: true,
  showPhotoWall: true,
  allowNewReviews: true,
  allowPublicTrips: true,
  seoTitle: "ViVu — Lên kèo du lịch đúng vibe cho GenZ",
  seoDescription:
    "Lập lịch trình du lịch thông minh, ghim Google Maps chuẩn vị trí, chia tiền nhóm đa tiền tệ và khám phá review check-in thật tại Việt Nam & thế giới.",
  auditLog: [],
};

export interface SiteSettingsRow {
  id: string;
  announcement_text: string;
  announcement_active: boolean;
  config?: Partial<SiteConfig> | null;
}

export function mergeSiteConfig(raw?: Partial<SiteConfig> | null): SiteConfig {
  return {
    ...DEFAULT_SITE_CONFIG,
    ...(raw || {}),
    auditLog: Array.isArray(raw?.auditLog) ? raw.auditLog : [],
  };
}

export interface CustomBadgeRow {
  id: string;
  emoji: string;
  title: string;
  location: string;
  badge_group: "vietnam" | "world";
  rarity: "Phổ thông" | "Hiếm" | "Cực hiếm";
  bg: string;
  keywords: string[];
  is_active: boolean;
  created_at: string;
}

export async function fetchActiveBadges(): Promise<CustomBadgeRow[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("vivu_badges")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data as CustomBadgeRow[];
  } catch {
    return [];
  }
}

export async function fetchActiveAds(): Promise<AdRow[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("vivu_ads")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data as AdRow[];
  } catch {
    return [];
  }
}

export async function recordAdClick(ad: AdRow): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    await supabase
      .from("vivu_ads")
      .update({ clicks: (ad.clicks || 0) + 1 })
      .eq("id", ad.id);
  } catch {
    // Ignore click tracking errors
  }
}

export async function fetchActiveCuratedTrips(): Promise<CuratedTripRow[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("vivu_curated_trips")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data as CuratedTripRow[];
  } catch {
    return [];
  }
}

export async function incrementCuratedTripClones(
  row: CuratedTripRow
): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    await supabase
      .from("vivu_curated_trips")
      .update({ clones: (row.clones || 0) + 1 })
      .eq("id", row.id);
  } catch {
    // Ignore
  }
}

export async function fetchSiteSettings(): Promise<SiteSettingsRow | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase
      .from("vivu_settings")
      .select("*")
      .eq("id", "global")
      .single();
    if (error || !data) return null;
    return data as SiteSettingsRow;
  } catch {
    return null;
  }
}

export async function saveGlobalSiteSettings(payload: {
  announcement_text: string;
  announcement_active: boolean;
  config: SiteConfig;
}): Promise<{ ok: boolean; needsConfigColumn?: boolean; error?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: "Supabase chưa được cấu hình" };
  }
  const { error } = await supabase.from("vivu_settings").upsert({
    id: "global",
    announcement_text: payload.announcement_text,
    announcement_active: payload.announcement_active,
    config: payload.config,
    updated_at: new Date().toISOString(),
  });

  if (!error) return { ok: true };

  // Fallback if `config` jsonb column hasn't been added yet in Supabase
  if (error.message?.toLowerCase().includes("config")) {
    const fallback = await supabase.from("vivu_settings").upsert({
      id: "global",
      announcement_text: payload.announcement_text,
      announcement_active: payload.announcement_active,
      updated_at: new Date().toISOString(),
    });
    if (!fallback.error) {
      return {
        ok: true,
        needsConfigColumn: true,
        error:
          "Đã lưu thông báo, nhưng bảng vivu_settings chưa có cột `config`. Hãy chạy thêm 1 dòng SQL để lưu toàn bộ cài đặt nâng cao.",
      };
    }
  }

  return { ok: false, error: error.message };
}
