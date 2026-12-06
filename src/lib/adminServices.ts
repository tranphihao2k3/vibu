import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { Trip } from "@/types/wandr";

export interface AdminProfileRow {
  id: string;
  display_name: string;
  avatar: string;
  email?: string | null;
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

export interface SiteSettingsRow {
  id: string;
  announcement_text: string;
  announcement_active: boolean;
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
