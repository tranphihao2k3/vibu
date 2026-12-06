"use client";

import React, { useMemo } from "react";
import {
  BarChart3,
  Clock,
  Download,
  FileSpreadsheet,
  Flame,
  HardDriveDownload,
  History,
  Image as ImageIcon,
  TrendingUp,
} from "lucide-react";
import {
  AdRow,
  AdminProfileRow,
  AuditLogEntry,
  CuratedTripRow,
  CustomBadgeRow,
  SiteConfig,
} from "@/lib/adminServices";
import { Trip, WandrReview } from "@/types/wandr";

interface TripRowLite {
  id: string;
  title: string;
  destination: string;
  is_public: boolean;
  updated_at: string;
  data: Trip;
}

interface ReviewRowLite {
  id: string;
  place_name: string;
  destination: string;
  likes: number;
  created_at: string;
  data: WandrReview;
}

interface AdminAnalyticsPanelProps {
  profiles: AdminProfileRow[];
  trips: TripRowLite[];
  reviews: ReviewRowLite[];
  curatedTrips: CuratedTripRow[];
  badges: CustomBadgeRow[];
  ads: AdRow[];
  siteConfig: SiteConfig;
  onLogAction: (action: string, target: string) => void;
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? "").replace(/"/g, '""');
    return `"${s}"`;
  };
  return "\uFEFF" + [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}

export default function AdminAnalyticsPanel({
  profiles,
  trips,
  reviews,
  curatedTrips,
  badges,
  ads,
  siteConfig,
  onLogAction,
}: AdminAnalyticsPanelProps) {
  // 1. Top 8 destinations across trips & reviews
  const topDestinations = useMemo(() => {
    const counts = new Map<string, { label: string; trips: number; reviews: number }>();
    const add = (raw: string, kind: "trips" | "reviews") => {
      const clean = raw?.trim();
      if (!clean) return;
      const key = clean
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      const entry = counts.get(key) || { label: clean, trips: 0, reviews: 0 };
      entry[kind] += 1;
      counts.set(key, entry);
    };
    trips.forEach((t) => add(t.destination, "trips"));
    reviews.forEach((r) => add(r.destination, "reviews"));

    return Array.from(counts.values())
      .map((v) => ({ ...v, total: v.trips + v.reviews }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [trips, reviews]);

  const maxDestTotal = Math.max(1, ...topDestinations.map((d) => d.total));

  // 2. 7-day activity chart
  const last7Days = useMemo(() => {
    const days: { dateKey: string; label: string; trips: number; reviews: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().slice(0, 10);
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      days.push({ dateKey, label, trips: 0, reviews: 0 });
    }
    const map = new Map(days.map((d) => [d.dateKey, d]));
    trips.forEach((t) => {
      const k = t.updated_at?.slice(0, 10);
      const hit = map.get(k);
      if (hit) hit.trips += 1;
    });
    reviews.forEach((r) => {
      const k = r.created_at?.slice(0, 10);
      const hit = map.get(k);
      if (hit) hit.reviews += 1;
    });
    return days;
  }, [trips, reviews]);

  const maxDaily = Math.max(1, ...last7Days.map((d) => d.trips + d.reviews));

  // 3. Health ratios
  const publicTripPct =
    trips.length > 0
      ? Math.round((trips.filter((t) => t.is_public).length / trips.length) * 100)
      : 0;
  const photoReviewCount = reviews.filter((r) => Boolean(r.data?.photoUrl)).length;
  const photoReviewPct =
    reviews.length > 0 ? Math.round((photoReviewCount / reviews.length) * 100) : 0;
  const avgDaysPerTrip =
    trips.length > 0
      ? (
          trips.reduce((s, t) => s + (t.data?.days?.length || 1), 0) / trips.length
        ).toFixed(1)
      : "0";
  const totalAdClicks = ads.reduce((s, a) => s + (a.clicks || 0), 0);
  const totalCuratedClones = curatedTrips.reduce((s, c) => s + (c.clones || 0), 0);

  // Export handlers
  const handleExportFullBackup = () => {
    const dump = {
      exportedAt: new Date().toISOString(),
      source: "ViVu Admin Studio",
      counts: {
        profiles: profiles.length,
        trips: trips.length,
        reviews: reviews.length,
        curatedTrips: curatedTrips.length,
        badges: badges.length,
        ads: ads.length,
      },
      data: { profiles, trips, reviews, curatedTrips, badges, ads, siteConfig },
    };
    downloadFile(
      JSON.stringify(dump, null, 2),
      `vivu-full-backup-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json"
    );
    onLogAction("Xuất Full Backup JSON", `${trips.length} trips, ${reviews.length} reviews`);
  };

  const handleExportUsersCsv = () => {
    const csv = toCsv(
      ["ID", "Tên hiển thị", "Email", "Vai trò", "Trạng thái", "Streak", "Ngày tạo"],
      profiles.map((p) => [
        p.id,
        p.display_name,
        p.email || "",
        p.role || "user",
        p.is_banned ? "Đã khoá" : "Hoạt động",
        p.travel_streak,
        p.created_at,
      ])
    );
    downloadFile(
      csv,
      `vivu-users-${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8"
    );
    onLogAction("Xuất CSV Người dùng", `${profiles.length} tài khoản`);
  };

  const handleExportTripsCsv = () => {
    const csv = toCsv(
      ["ID", "Tên chuyến đi", "Địa danh", "Số ngày", "Công khai", "Cập nhật"],
      trips.map((t) => [
        t.id,
        t.title,
        t.destination,
        t.data?.days?.length || 0,
        t.is_public ? "Có" : "Riêng tư",
        t.updated_at,
      ])
    );
    downloadFile(
      csv,
      `vivu-trips-${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8"
    );
    onLogAction("Xuất CSV Chuyến đi", `${trips.length} chuyến đi`);
  };

  const handleExportReviewsCsv = () => {
    const csv = toCsv(
      ["ID", "Địa điểm", "Thành phố", "Người đăng", "Có ảnh", "Lượt thích", "Nội dung", "Ngày tạo"],
      reviews.map((r) => [
        r.id,
        r.place_name,
        r.destination,
        r.data?.authorName || "",
        r.data?.photoUrl ? "Có" : "Không",
        r.likes,
        r.data?.comment || "",
        r.created_at,
      ])
    );
    downloadFile(
      csv,
      `vivu-reviews-${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8"
    );
    onLogAction("Xuất CSV Review", `${reviews.length} bài review`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Engagement Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="clean-card rounded-2xl p-4 bg-white">
          <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#5B5CE6]" /> Tỉ lệ chuyến công khai
          </div>
          <div className="font-display text-2xl font-extrabold text-zinc-900 mt-1">
            {publicTripPct}%
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            Trung bình {avgDaysPerTrip} ngày / chuyến
          </div>
        </div>

        <div className="clean-card rounded-2xl p-4 bg-white">
          <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-emerald-600" /> Review có ảnh thật
          </div>
          <div className="font-display text-2xl font-extrabold text-zinc-900 mt-1">
            {photoReviewPct}%
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            {photoReviewCount}/{reviews.length} bài có ảnh
          </div>
        </div>

        <div className="clean-card rounded-2xl p-4 bg-white">
          <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#FF6B4A]" /> Lượt Clone chính thức
          </div>
          <div className="font-display text-2xl font-extrabold text-zinc-900 mt-1">
            {totalCuratedClones}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            Từ {curatedTrips.length} lịch trình chính thức
          </div>
        </div>

        <div className="clean-card rounded-2xl p-4 bg-white">
          <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-amber-500" /> Tổng click Quảng cáo
          </div>
          <div className="font-display text-2xl font-extrabold text-zinc-900 mt-1">
            {totalAdClicks}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            Trên {ads.length} chiến dịch đối tác
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Destinations */}
        <div className="clean-card rounded-3xl p-5 bg-white space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#FF6B4A]" /> Top Địa danh Hot nhất trên ViVu
            </h3>
            <span className="text-[11px] text-zinc-400 font-semibold">
              Trips + Reviews
            </span>
          </div>

          {topDestinations.length === 0 ? (
            <p className="text-xs text-zinc-400 py-6 text-center">
              Chưa có dữ liệu địa danh nào.
            </p>
          ) : (
            <div className="space-y-2.5">
              {topDestinations.map((d) => {
                const pct = Math.max(8, Math.round((d.total / maxDestTotal) * 100));
                return (
                  <div key={d.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-800 truncate">
                        📍 {d.label}
                      </span>
                      <span className="text-[11px] text-zinc-500 font-semibold shrink-0">
                        {d.trips} chuyến · {d.reviews} review
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#5B5CE6] to-[#FF6B4A]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 7-Day Activity */}
        <div className="clean-card rounded-3xl p-5 bg-white space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#5B5CE6]" /> Hoạt động 7 ngày gần nhất
            </h3>
            <div className="flex items-center gap-2.5 text-[10px] font-bold">
              <span className="inline-flex items-center gap-1 text-[#5B5CE6]">
                <span className="w-2 h-2 rounded-full bg-[#5B5CE6]" /> Trips
              </span>
              <span className="inline-flex items-center gap-1 text-[#FF6B4A]">
                <span className="w-2 h-2 rounded-full bg-[#FF6B4A]" /> Reviews
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
            {last7Days.map((day) => {
              const total = day.trips + day.reviews;
              const hTrips = Math.round((day.trips / maxDaily) * 110);
              const hRevs = Math.round((day.reviews / maxDaily) * 110);
              return (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center justify-end gap-1.5 h-full"
                >
                  <span className="text-[10px] font-bold text-zinc-500">
                    {total > 0 ? total : ""}
                  </span>
                  <div className="w-full max-w-[30px] flex flex-col justify-end rounded-t-lg overflow-hidden bg-zinc-100 min-h-[6px]">
                    {day.reviews > 0 && (
                      <div
                        className="w-full bg-[#FF6B4A]"
                        style={{ height: `${Math.max(4, hRevs)}px` }}
                      />
                    )}
                    {day.trips > 0 && (
                      <div
                        className="w-full bg-[#5B5CE6]"
                        style={{ height: `${Math.max(4, hTrips)}px` }}
                      />
                    )}
                  </div>
                  <span className="text-[10px] font-semibold text-zinc-500">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Data Export & Backup Center */}
      <div className="clean-card rounded-3xl p-5 bg-white space-y-3.5">
        <div>
          <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
            <HardDriveDownload className="w-4 h-4 text-emerald-600" /> Trung tâm Sao lưu &amp; Xuất báo cáo
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Tải về toàn bộ dữ liệu hệ thống định dạng JSON để backup hoặc xuất CSV chuẩn UTF-8 mở trực tiếp bằng Excel / Google Sheets.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={handleExportFullBackup}
            className="tactile-btn py-2.5 px-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Full Backup JSON
          </button>
          <button
            type="button"
            onClick={handleExportUsersCsv}
            className="py-2.5 px-3.5 rounded-2xl bg-[#EEF2FF] hover:bg-indigo-100 text-[#5B5CE6] border border-indigo-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Users CSV
          </button>
          <button
            type="button"
            onClick={handleExportTripsCsv}
            className="py-2.5 px-3.5 rounded-2xl bg-[#FFF4EE] hover:bg-orange-100 text-[#E04E2E] border border-orange-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Trips CSV
          </button>
          <button
            type="button"
            onClick={handleExportReviewsCsv}
            className="py-2.5 px-3.5 rounded-2xl bg-[#ECFDF5] hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Reviews CSV
          </button>
        </div>
      </div>

      {/* Admin Audit Log */}
      <div className="clean-card rounded-3xl p-5 bg-white space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
            <History className="w-4 h-4 text-[#5B5CE6]" /> Nhật ký thao tác Quản trị (Audit Log)
          </h3>
          <span className="text-[11px] text-zinc-400 font-semibold">
            {siteConfig.auditLog.length} hành động gần nhất
          </span>
        </div>

        {siteConfig.auditLog.length === 0 ? (
          <p className="text-xs text-zinc-400 py-4 text-center">
            Chưa có lịch sử thao tác nào được ghi lại. Các thay đổi cài đặt, kiểm duyệt hoặc sao lưu sẽ tự động hiển thị tại đây.
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 max-h-64 overflow-y-auto">
            {siteConfig.auditLog.map((log: AuditLogEntry) => (
              <div
                key={log.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-bold text-zinc-900">{log.action}</span>
                  {log.target && (
                    <span className="text-zinc-500"> · {log.target}</span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400 flex items-center gap-2 shrink-0">
                  <span>{log.actor}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(log.timestamp).toLocaleString("vi-VN")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
