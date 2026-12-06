"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Coffee,
  CreditCard,
  Crosshair,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Radio,
  Route,
  Store,
} from "lucide-react";
import type * as LeafletNS from "leaflet";
import { Stop, Trip } from "@/types/wandr";
import {
  formatCompactVND,
  getDayTotalDistance,
  getDistanceKm,
} from "@/lib/routeUtils";

interface TripMapCanvasProps {
  trip: Trip;
}

interface DayRouteStats {
  distanceKm: number;
  durationMin: number;
  isRoadRoute: boolean;
}

interface GpsPoint {
  lat: number;
  lng: number;
  accuracy: number;
  updatedAt: string;
}

export default function TripMapCanvas({ trip }: TripMapCanvasProps) {
  const [filterDayIdx, setFilterDayIdx] = useState<number | "all">("all");
  const [activeStop, setActiveStop] = useState<Stop | null>(
    trip.days[0]?.stops[0] || null
  );
  const [routeStats, setRouteStats] = useState<Record<string, DayRouteStats>>(
    {}
  );
  const [isLoadingRoutes, setIsLoadingRoutes] = useState(false);

  // Live GPS Tracking state
  const [isTrackingGps, setIsTrackingGps] = useState(false);
  const [gpsPoint, setGpsPoint] = useState<GpsPoint | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<LeafletNS.Map | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const routeLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const gpsLayerRef = useRef<LeafletNS.LayerGroup | null>(null);

  const visibleDays = useMemo(() => {
    if (filterDayIdx === "all") return trip.days;
    return trip.days[filterDayIdx] ? [trip.days[filterDayIdx]] : [];
  }, [trip.days, filterDayIdx]);

  // 1. Initialize Leaflet Map once on client
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      const container = mapContainerRef.current;
      if (!container || mapInstanceRef.current) return;

      const L = await import("leaflet");
      if (cancelled || !mapContainerRef.current) return;

      leafletRef.current = L;
      const map = L.map(container, {
        center: [trip.lat, trip.lng],
        zoom: 13,
        zoomControl: true,
      });

      // CARTO Voyager basemap tiles with user's API key (5M free reqs/month)
      const cartoKey = process.env.NEXT_PUBLIC_CARTO_API_KEY;
      const tileUrl = cartoKey
        ? `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${cartoKey}`
        : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

      L.tileLayer(tileUrl, {
        attribution: "&copy; OpenStreetMap &copy; CARTO",
        maxZoom: 19,
      }).addTo(map);

      routeLayerRef.current = L.layerGroup().addTo(map);
      gpsLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [trip.lat, trip.lng]);

  // 2. Render Markers & Fetch Real Street Routes via OSRM (Free)
  useEffect(() => {
    let aborted = false;

    async function drawRoutesAndMarkers() {
      // Wait briefly if Leaflet is still initializing
      let tries = 0;
      while (!mapInstanceRef.current && tries < 20) {
        await new Promise((r) => setTimeout(r, 100));
        tries++;
      }

      const map = mapInstanceRef.current;
      const L = leafletRef.current;
      const layer = routeLayerRef.current;
      if (!map || !L || !layer || aborted) return;

      layer.clearLayers();
      setIsLoadingRoutes(true);

      const allCoords: [number, number][] = [];
      const nextStats: Record<string, DayRouteStats> = {};

      for (const day of visibleDays) {
        if (day.stops.length === 0) continue;

        // Add numbered pins for each stop
        day.stops.forEach((stop, idx) => {
          allCoords.push([stop.lat, stop.lng]);
          const isSelected = activeStop?.stopId === stop.stopId;

          const icon = L.divIcon({
            className: "wandr-map-pin",
            html: `<div style="
              width:${isSelected ? 32 : 26}px;
              height:${isSelected ? 32 : 26}px;
              border-radius:9999px;
              background:${isSelected ? day.color : "#ffffff"};
              color:${isSelected ? "#ffffff" : "#0f172a"};
              border:3px solid ${day.color};
              display:flex;
              align-items:center;
              justify-content:center;
              font-weight:800;
              font-size:12px;
              box-shadow:0 2px 6px rgba(15,23,42,0.25);
              cursor:pointer;
            ">${idx + 1}</div>`,
            iconSize: [isSelected ? 32 : 26, isSelected ? 32 : 26],
            iconAnchor: [isSelected ? 16 : 13, isSelected ? 16 : 13],
          });

          const marker = L.marker([stop.lat, stop.lng], { icon }).addTo(layer);
          marker.bindTooltip(`${stop.name} (${stop.startTime})`, {
            direction: "top",
            offset: [0, -14],
          });
          marker.on("click", () => setActiveStop(stop));
        });

        // Draw street route using free OSRM public API
        if (day.stops.length >= 2) {
          const coordString = day.stops
            .map((s) => `${s.lng},${s.lat}`)
            .join(";");
          try {
            const res = await fetch(
              `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`
            );
            if (res.ok && !aborted) {
              const data = await res.json();
              const route = data.routes?.[0];
              if (route?.geometry?.coordinates?.length) {
                const latLngs: [number, number][] = route.geometry.coordinates.map(
                  (c: [number, number]) => [c[1], c[0]]
                );
                L.polyline(latLngs, {
                  color: day.color,
                  weight: 4,
                  opacity: 0.9,
                }).addTo(layer);

                nextStats[day.id] = {
                  distanceKm: Math.round((route.distance / 1000) * 10) / 10,
                  durationMin: Math.max(1, Math.round(route.duration / 60)),
                  isRoadRoute: true,
                };
                continue;
              }
            }
          } catch {
            // Fallback to straight dashed line if OSRM is unreachable
          }

          if (!aborted) {
            const fallbackPts: [number, number][] = day.stops.map((s) => [
              s.lat,
              s.lng,
            ]);
            L.polyline(fallbackPts, {
              color: day.color,
              weight: 3,
              dashArray: "6 6",
              opacity: 0.8,
            }).addTo(layer);

            const km = getDayTotalDistance(day.stops);
            nextStats[day.id] = {
              distanceKm: km,
              durationMin: Math.round((km / 28) * 60),
              isRoadRoute: false,
            };
          }
        }
      }

      if (!aborted) {
        setRouteStats(nextStats);
        setIsLoadingRoutes(false);
        if (allCoords.length > 0) {
          map.fitBounds(L.latLngBounds(allCoords), { padding: [45, 45] });
        }
      }
    }

    drawRoutesAndMarkers();

    return () => {
      aborted = true;
    };
  }, [visibleDays, activeStop?.stopId]);

  // 3. Render Live GPS Marker on Leaflet when gpsPoint updates
  useEffect(() => {
    const L = leafletRef.current;
    const layer = gpsLayerRef.current;
    if (!L || !layer) return;

    layer.clearLayers();
    if (!gpsPoint) return;

    L.circle([gpsPoint.lat, gpsPoint.lng], {
      radius: Math.min(gpsPoint.accuracy, 250),
      color: "#0284c7",
      fillColor: "#0284c7",
      fillOpacity: 0.12,
      weight: 1,
    }).addTo(layer);

    const gpsIcon = L.divIcon({
      className: "wandr-gps-icon",
      html: `<div class="gps-live-dot"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    L.marker([gpsPoint.lat, gpsPoint.lng], { icon: gpsIcon })
      .addTo(layer)
      .bindTooltip(`Vị trí GPS của bạn (±${Math.round(gpsPoint.accuracy)}m)`);
  }, [gpsPoint]);

  // Cleanup GPS watcher on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const toggleLiveGps = () => {
    setGpsError(null);
    if (isTrackingGps) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setIsTrackingGps(false);
      return;
    }

    if (!("geolocation" in navigator)) {
      setGpsError("Trình duyệt này không hỗ trợ GPS.");
      return;
    }

    setIsTrackingGps(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next: GpsPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          updatedAt: new Date().toLocaleTimeString("vi-VN"),
        };
        setGpsPoint(next);
        setGpsError(null);
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([next.lat, next.lng], 15, {
            duration: 0.8,
          });
        }
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? "Bạn chưa cấp quyền truy cập vị trí GPS cho trình duyệt."
            : "Không lấy được tín hiệu GPS lúc này."
        );
        setIsTrackingGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
    );
  };

  const centerOnGps = () => {
    if (gpsPoint && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([gpsPoint.lat, gpsPoint.lng], 16, {
        duration: 0.6,
      });
    }
  };

  const distanceFromUserKm =
    gpsPoint && activeStop
      ? getDistanceKm(gpsPoint.lat, gpsPoint.lng, activeStop.lat, activeStop.lng)
      : null;

  const googleMapsDirectionsUrl = activeStop
    ? gpsPoint
      ? `https://www.google.com/maps/dir/?api=1&origin=${gpsPoint.lat},${gpsPoint.lng}&destination=${activeStop.lat},${activeStop.lng}&travelmode=driving`
      : `https://www.google.com/maps/search/?api=1&query=${activeStop.lat},${activeStop.lng}`
    : "#";

  return (
    <div className="space-y-4">
      {/* Top Controls: Day Filter + Free Live GPS Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilterDayIdx("all")}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
              filterDayIdx === "all"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
            }`}
          >
            Tất cả các ngày
          </button>
          {trip.days.map((d, idx) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setFilterDayIdx(idx)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border flex items-center gap-1.5 ${
                filterDayIdx === idx
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: d.color }}
              />
              Ngày {d.dayNumber}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {gpsPoint && (
            <button
              type="button"
              onClick={centerOnGps}
              title="Về vị trí của tôi"
              className="p-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0284c7] cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleLiveGps}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
              isTrackingGps
                ? "bg-[#0284c7] text-white border-[#0284c7]"
                : "bg-white hover:bg-slate-50 text-slate-800 border-slate-200"
            }`}
          >
            {isTrackingGps ? (
              <Radio className="w-3.5 h-3.5 animate-pulse" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5 text-[#0284c7]" />
            )}
            {isTrackingGps ? "Đang theo dõi GPS" : "Bật GPS trực tuyến (Free)"}
          </button>
        </div>
      </div>

      {/* GPS Status / Error Strip */}
      {(gpsError || gpsPoint) && (
        <div
          className={`px-4 py-2.5 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2 border ${
            gpsError
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-sky-50 border-sky-200 text-sky-900"
          }`}
        >
          {gpsError ? (
            <span>{gpsError}</span>
          ) : (
            <>
              <span className="font-medium flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#0284c7] animate-pulse" />
                GPS trực tuyến: {gpsPoint!.lat.toFixed(5)},{" "}
                {gpsPoint!.lng.toFixed(5)} (±{Math.round(gpsPoint!.accuracy)}m)
              </span>
              <span className="text-sky-700">
                Cập nhật lúc {gpsPoint!.updatedAt}
              </span>
            </>
          )}
        </div>
      )}

      {/* Main Map + Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 relative rounded-3xl overflow-hidden border border-slate-200 bg-[#F1F5F9] h-[340px] sm:h-[480px]">
          <div ref={mapContainerRef} className="w-full h-full z-0" />

          {/* Route calculation badge */}
          {isLoadingRoutes && (
            <div className="absolute top-3 right-3 z-[400] px-3 py-1.5 rounded-full bg-white/95 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5 shadow-xs">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0284c7]" />
              Đang vẽ lộ trình đường phố...
            </div>
          )}

          {/* Bottom Real Route Stats Legend */}
          <div className="absolute bottom-3 left-3 right-3 z-[400] flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white/95 backdrop-blur-xs border border-slate-200 text-[11px] text-slate-600 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              {visibleDays.map((d) => {
                const st = routeStats[d.id];
                return (
                  <span
                    key={d.id}
                    className="flex items-center gap-1.5 font-semibold text-slate-800"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                    Ngày {d.dayNumber}:{" "}
                    {st
                      ? `${st.distanceKm} km · ~${st.durationMin}p`
                      : `${getDayTotalDistance(d.stops)} km`}
                  </span>
                );
              })}
            </div>
            <span className="text-slate-400 inline-flex items-center gap-1">
              <Route className="w-3 h-3" /> OpenStreetMap + OSRM Free
            </span>
          </div>
        </div>

        {/* Right Panel: Selected Stop + Distance from GPS + Directions */}
        <div className="lg:col-span-4 space-y-4">
          <AnimatePresence mode="wait">
            {activeStop ? (
              <motion.div
                key={activeStop.stopId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="clean-card rounded-2xl p-5 space-y-4"
              >
                <div>
                  <h4 className="font-bold text-base text-slate-900 leading-snug">
                    {activeStop.name}
                  </h4>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    {activeStop.address}
                  </p>
                </div>

                {distanceFromUserKm !== null && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center justify-between">
                    <span className="font-medium">Cách vị trí GPS của bạn</span>
                    <strong className="text-[#0284c7]">
                      {distanceFromUserKm} km
                    </strong>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-slate-500 text-[11px]">Giờ mở cửa</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {activeStop.openHours}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-slate-500 text-[11px]">Dự kiến chi</div>
                    <div className="font-bold text-[#0284c7] mt-0.5">
                      {activeStop.estimatedCost === 0
                        ? "Miễn phí"
                        : formatCompactVND(activeStop.estimatedCost)}
                    </div>
                  </div>
                </div>

                <a
                  href={googleMapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Mở chỉ đường Google Maps
                  <ExternalLink className="w-3 h-3 opacity-80" />
                </a>

                {/* Real nearby lookup links around active stop coordinates */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900">
                    Tìm tiện ích thật xung quanh điểm này
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {[
                      {
                        label: "Quán cafe gần đây",
                        query: "cafe",
                        icon: <Coffee className="w-3.5 h-3.5 text-amber-600" />,
                      },
                      {
                        label: "Cây ATM / Ngân hàng",
                        query: "ATM",
                        icon: <CreditCard className="w-3.5 h-3.5 text-[#0284c7]" />,
                      },
                      {
                        label: "Cửa hàng tiện lợi / WC",
                        query: "convenience store",
                        icon: <Store className="w-3.5 h-3.5 text-emerald-600" />,
                      },
                    ].map((item) => (
                      <a
                        key={item.query}
                        href={`https://www.google.com/maps/search/${encodeURIComponent(
                          item.query
                        )}/@${activeStop.lat},${activeStop.lng},16z`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors"
                      >
                        <span className="flex items-center gap-2 text-slate-700 font-medium">
                          {item.icon}
                          {item.label}
                        </span>
                        <span className="text-[#5B5CE6] font-semibold inline-flex items-center gap-1">
                          Xem <ExternalLink className="w-3 h-3" />
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="clean-card rounded-2xl p-6 text-center text-xs text-slate-500">
                Chọn một điểm trên bản đồ để xem chi tiết và chỉ đường.
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
