import { NextRequest, NextResponse } from "next/server";
import { PlaceCandidate } from "@/types/wandr";

interface NominatimResult {
  place_id: number;
  osm_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  class?: string;
  type?: string;
}

// In-memory Rate Limiter (25 req / minute / IP) + Response Cache (10 minutes)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQ = 25;
const CACHE_TTL_MS = 10 * 60_000;

const ipBuckets = new Map<string, { count: number; resetAt: number }>();
const searchCache = new Map<
  string,
  { results: PlaceCandidate[]; expiresAt: number }
>();

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  // Prune old buckets occasionally to avoid memory growth
  if (ipBuckets.size > 2000) {
    for (const [key, val] of ipBuckets.entries()) {
      if (val.resetAt <= now) ipBuckets.delete(key);
    }
  }

  const bucket = ipBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (bucket.count >= RATE_LIMIT_MAX_REQ) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function mapCategory(
  osmClass?: string,
  osmType?: string
): PlaceCandidate["category"] {
  if (osmType === "cafe" || osmType === "coffee_shop") return "cafe";
  if (
    osmType === "restaurant" ||
    osmType === "fast_food" ||
    osmType === "food_court"
  ) {
    return "food";
  }
  if (osmType === "hotel" || osmType === "hostel" || osmType === "guest_house") {
    return "hotel";
  }
  if (osmClass === "shop") return "shopping";
  if (osmType === "bar" || osmType === "nightclub" || osmType === "pub") {
    return "nightlife";
  }
  return "sightseeing";
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        results: [],
        source: "rate_limited",
        error: "Bạn tìm kiếm quá nhanh, vui lòng thử lại sau ít giây.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  const rawQ = req.nextUrl.searchParams.get("q")?.trim() || "";
  // Sanitize & cap query length to prevent abuse
  const q = rawQ.slice(0, 120);
  const nearLat = req.nextUrl.searchParams.get("lat");
  const nearLng = req.nextUrl.searchParams.get("lng");

  if (q.length < 2) {
    return NextResponse.json({ results: [], source: "empty" });
  }

  const cacheKey = `${q.toLowerCase()}|${nearLat || ""}|${nearLng || ""}`;
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ results: cached.results, source: "cache" });
  }

  try {
    const params = new URLSearchParams({
      q,
      format: "jsonv2",
      addressdetails: "1",
      limit: "8",
      "accept-language": "vi,en",
    });

    if (nearLat && nearLng) {
      const lat = Number(nearLat);
      const lng = Number(nearLng);
      if (
        !Number.isNaN(lat) &&
        !Number.isNaN(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        const delta = 0.45;
        params.set(
          "viewbox",
          `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`
        );
      }
    }

    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      {
        headers: {
          "User-Agent": "ViVuTravelPlanner/1.0 (contact@vivu.local)",
          Accept: "application/json",
        },
        next: { revalidate: 600 },
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { results: [], source: "osm_error", error: `HTTP ${res.status}` },
        { status: 200 }
      );
    }

    const data = (await res.json()) as NominatimResult[];
    const results: PlaceCandidate[] = data.map((item) => {
      const parts = item.display_name.split(",").map((s) => s.trim());
      const title = item.name || parts[0] || q;
      const address = parts.slice(1, 4).join(", ") || item.display_name;
      const category = mapCategory(item.class, item.type);

      return {
        id: `osm-${item.place_id}`,
        placeId: `osm_${item.osm_id}`,
        name: title,
        category,
        address,
        lat: Number(item.lat),
        lng: Number(item.lon),
        openHours: "08:00 - 21:00",
        estimatedCost: category === "food" || category === "cafe" ? 80000 : 0,
        durationMin: 75,
        ratingGoogle: 4.5,
        ratingWandr: 4.6,
        vibeScore: 4.5,
        tags: [item.type ? item.type.replace(/_/g, " ") : "Địa điểm thật", "OSM"],
        emoji: "📍",
      };
    });

    if (searchCache.size > 500) {
      searchCache.clear();
    }
    searchCache.set(cacheKey, {
      results,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return NextResponse.json({ results, source: "openstreetmap" });
  } catch (err) {
    return NextResponse.json(
      {
        results: [],
        source: "error",
        error: err instanceof Error ? err.message : "Search failed",
      },
      { status: 200 }
    );
  }
}
