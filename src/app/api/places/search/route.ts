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
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const nearLat = req.nextUrl.searchParams.get("lat");
  const nearLng = req.nextUrl.searchParams.get("lng");

  if (!q || q.length < 2) {
    return NextResponse.json({ results: [], source: "empty" });
  }

  try {
    const params = new URLSearchParams({
      q,
      format: "jsonv2",
      addressdetails: "1",
      limit: "8",
      "accept-language": "vi,en",
    });

    // Bias search around current trip destination if available
    if (nearLat && nearLng) {
      const lat = Number(nearLat);
      const lng = Number(nearLng);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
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
          "User-Agent": "WandrTravelPlanner/1.0 (contact@wandr.local)",
          Accept: "application/json",
        },
        next: { revalidate: 300 },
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
