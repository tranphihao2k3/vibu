import { NextRequest, NextResponse } from "next/server";

function extractCoordsAndName(urlStr: string): {
  name: string | null;
  lat: number | null;
  lng: number | null;
} {
  let name: string | null = null;
  let lat: number | null = null;
  let lng: number | null = null;

  // 1. Extract place name from /maps/place/<Place+Name>/
  const placeMatch = urlStr.match(/\/maps\/place\/([^/@?]+)/i);
  if (placeMatch?.[1]) {
    try {
      name = decodeURIComponent(placeMatch[1].replace(/\+/g, " ")).trim();
    } catch {
      name = placeMatch[1].replace(/\+/g, " ").trim();
    }
  }

  // 2. Extract exact pin coords !3dLAT!4dLNG (highest accuracy)
  const pinMatch = urlStr.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (pinMatch) {
    lat = Number(pinMatch[1]);
    lng = Number(pinMatch[2]);
  }

  // 3. Fallback: @LAT,LNG in URL
  if (lat === null || lng === null) {
    const atMatch = urlStr.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) {
      lat = Number(atMatch[1]);
      lng = Number(atMatch[2]);
    }
  }

  // 4. Fallback: ?q=LAT,LNG or query=LAT,LNG
  if (lat === null || lng === null) {
    const qMatch = urlStr.match(/[?&](?:q|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (qMatch) {
      lat = Number(qMatch[1]);
      lng = Number(qMatch[2]);
    }
  }

  return { name, lat, lng };
}

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url")?.trim() || "";
  if (!rawUrl || rawUrl.length > 1000) {
    return NextResponse.json({ error: "Link không hợp lệ" }, { status: 400 });
  }

  // Strict allowlist: only Google Maps domains to prevent SSRF
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "URL không đúng định dạng" }, { status: 400 });
  }

  const host = parsed.hostname.toLowerCase();
  const isAllowedHost =
    host === "maps.app.goo.gl" ||
    host === "goo.gl" ||
    host === "maps.google.com" ||
    host === "www.google.com" ||
    host === "google.com" ||
    host.endsWith(".google.com") ||
    host.endsWith(".google.com.vn");

  if (!isAllowedHost) {
    return NextResponse.json(
      { error: "Chỉ hỗ trợ link từ Google Maps" },
      { status: 400 }
    );
  }

  // Try parsing directly first
  let resolvedUrl = rawUrl;
  let extracted = extractCoordsAndName(resolvedUrl);

  // Follow redirects for shortened links (maps.app.goo.gl / goo.gl/maps)
  if (
    extracted.lat === null ||
    extracted.lng === null ||
    host === "maps.app.goo.gl" ||
    host === "goo.gl"
  ) {
    try {
      const res = await fetch(rawUrl, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36",
        },
      });
      if (res.url) {
        resolvedUrl = res.url;
        extracted = extractCoordsAndName(resolvedUrl);
      }
    } catch {
      // Keep direct extraction fallback
    }
  }

  return NextResponse.json({
    resolvedUrl,
    name: extracted.name || "Điểm từ Google Maps",
    lat: extracted.lat,
    lng: extracted.lng,
  });
}
