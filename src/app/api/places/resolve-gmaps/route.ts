import { NextRequest, NextResponse } from "next/server";

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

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
      const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, " ")).trim();
      // Skip if it's just raw coordinates like "11.9404,108.4583"
      if (decoded && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(decoded)) {
        name = decoded;
      }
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

function extractNameFromHtml(html: string): { name: string | null; address: string | null } {
  let name: string | null = null;
  let address: string | null = null;

  const ogTitle =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)?.[1];

  const rawTitle =
    ogTitle || html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || "";

  if (rawTitle) {
    const cleaned = decodeHtmlEntities(rawTitle)
      .replace(/\s*[-–·]\s*Google Maps\s*$/i, "")
      .trim();
    if (cleaned && cleaned.toLowerCase() !== "google maps") {
      // Often formatted as "Place Name · Address"
      const parts = cleaned.split("·").map((s) => s.trim());
      name = parts[0] || cleaned;
      if (parts.length > 1) {
        address = parts.slice(1).join(", ");
      }
    }
  }

  if (!address) {
    const ogDesc =
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i)?.[1];
    if (ogDesc) {
      address = decodeHtmlEntities(ogDesc);
    }
  }

  return { name, address };
}

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url")?.trim() || "";
  if (!rawUrl || rawUrl.length > 1000) {
    return NextResponse.json({ error: "Link không hợp lệ" }, { status: 400 });
  }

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

  let resolvedUrl = rawUrl;
  let extracted = extractCoordsAndName(resolvedUrl);
  let htmlAddress: string | null = null;

  // Always follow shortened links or fetch page metadata when name/coords are missing
  if (
    !extracted.name ||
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
          "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
        },
      });
      if (res.url) {
        resolvedUrl = res.url;
        const fromFinalUrl = extractCoordsAndName(resolvedUrl);
        extracted = {
          name: fromFinalUrl.name || extracted.name,
          lat: fromFinalUrl.lat ?? extracted.lat,
          lng: fromFinalUrl.lng ?? extracted.lng,
        };
      }

      if (!extracted.name || extracted.lat === null) {
        const html = await res.text();
        const fromHtml = extractNameFromHtml(html);
        if (!extracted.name && fromHtml.name) {
          extracted.name = fromHtml.name;
        }
        if (fromHtml.address) {
          htmlAddress = fromHtml.address;
        }
        if (extracted.lat === null || extracted.lng === null) {
          const htmlCoords = extractCoordsAndName(html);
          extracted.lat = extracted.lat ?? htmlCoords.lat;
          extracted.lng = extracted.lng ?? htmlCoords.lng;
        }
      }
    } catch {
      // Keep whatever was extracted
    }
  }

  return NextResponse.json({
    resolvedUrl,
    name: extracted.name || "Điểm từ Google Maps",
    address: htmlAddress,
    lat: extracted.lat,
    lng: extracted.lng,
  });
}
