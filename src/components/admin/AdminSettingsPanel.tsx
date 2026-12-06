"use client";

import React from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Globe,
  Loader2,
  Palette,
  Save,
  Sliders,
  Wrench,
} from "lucide-react";
import { SiteConfig } from "@/lib/adminServices";

interface AdminSettingsPanelProps {
  announcementText: string;
  announcementActive: boolean;
  setAnnouncementText: (v: string) => void;
  setAnnouncementActive: (v: boolean) => void;
  config: SiteConfig;
  setConfig: React.Dispatch<React.SetStateAction<SiteConfig>>;
  saving: boolean;
  saveStatus: { type: "ok" | "warn" | "error"; text: string } | null;
  onSaveAll: () => void;
}

export default function AdminSettingsPanel({
  announcementText,
  announcementActive,
  setAnnouncementText,
  setAnnouncementActive,
  config,
  setConfig,
  saving,
  saveStatus,
  onSaveAll,
}: AdminSettingsPanelProps) {
  const toggleFlag = (
    key:
      | "maintenanceMode"
      | "showGlobe3D"
      | "showHotDestinations"
      | "showFeaturedTrips"
      | "showPhotoWall"
      | "allowNewReviews"
      | "allowPublicTrips"
  ) => {
    setConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-5">
      {/* Save Bar */}
      <div className="clean-card rounded-2xl p-4 bg-gradient-to-r from-[#EEF2FF] via-white to-[#FFF4EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-extrabold text-zinc-900">
            Cấu hình Website &amp; Điều khiển Tính năng Live
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Mọi thay đổi được lưu trực tiếp lên Supabase và áp dụng ngay cho toàn bộ người dùng ViVu.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={onSaveAll}
          className="tactile-btn px-5 py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4A4BD4] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
        >
          {saving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang lưu...
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" /> Lưu toàn bộ cài đặt
            </>
          )}
        </button>
      </div>

      {saveStatus && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-start gap-2 ${
            saveStatus.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : saveStatus.type === "warn"
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {saveStatus.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div>{saveStatus.text}</div>
            {saveStatus.type === "warn" && (
              <code className="block text-[11px] bg-white/80 px-2.5 py-1.5 rounded-lg border border-amber-200 text-zinc-800 select-all">
                alter table public.vivu_settings add column if not exists config jsonb not null default &apos;&#123;&#125;&apos;::jsonb;
              </code>
            )}
          </div>
        </div>
      )}

      {/* 1. Maintenance Mode & Feature Flags */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="clean-card rounded-3xl p-5 bg-white space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-[#FF6B4A]" /> Chế độ Bảo trì (Maintenance)
            </h3>
            <button
              type="button"
              onClick={() => toggleFlag("maintenanceMode")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                config.maintenanceMode
                  ? "bg-red-600 text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              {config.maintenanceMode ? "🚧 ĐANG BẬT BẢO TRÌ" : "Đang hoạt động bình thường"}
            </button>
          </div>
          <p className="text-[11px] text-zinc-500">
            Khi bật, khách truy cập sẽ thấy màn hình bảo trì thân thiện (Admin đăng nhập vẫn vào được bình thường).
          </p>
          <textarea
            rows={2}
            value={config.maintenanceMessage}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, maintenanceMessage: e.target.value }))
            }
            placeholder="Lời nhắn hiển thị khi bảo trì..."
            className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
          />

          <div className="pt-2 border-t border-zinc-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#5B5CE6]" /> Thanh Thông báo đầu trang
              </span>
              <button
                type="button"
                onClick={() => setAnnouncementActive(!announcementActive)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                  announcementActive
                    ? "bg-[#5B5CE6] text-white"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {announcementActive ? "Đang hiện" : "Đang ẩn"}
              </button>
            </div>
            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="VD: 🎉 ViVu vừa ra mắt tính năng dán link Google Maps + xe 3D cực chất!"
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
            />
          </div>
        </div>

        {/* Feature Flags */}
        <div className="clean-card rounded-3xl p-5 bg-white space-y-3">
          <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-[#5B5CE6]" /> Bật / Tắt Tính năng Trang chủ &amp; Cộng đồng
          </h3>
          <div className="space-y-2">
            {(
              [
                {
                  key: "showGlobe3D",
                  label: "🌍 Hiển thị Địa cầu 3D & Xe 3D ở trang chủ",
                },
                {
                  key: "showHotDestinations",
                  label: "🔥 Hiển thị Khối Điểm đến đang Hot theo Vibe",
                },
                {
                  key: "showFeaturedTrips",
                  label: "✨ Hiển thị Lịch trình nổi bật Clone 1 chạm",
                },
                {
                  key: "showPhotoWall",
                  label: "📸 Hiển thị Khoảnh khắc Check-in Cộng đồng",
                },
                {
                  key: "allowNewReviews",
                  label: "💬 Cho phép người dùng đăng Review mới",
                },
                {
                  key: "allowPublicTrips",
                  label: "🌐 Cho phép người dùng Úp chuyến đi công khai",
                },
              ] as const
            ).map((flag) => {
              const on = config[flag.key];
              return (
                <div
                  key={flag.key}
                  className="flex items-center justify-between gap-3 py-1.5 px-3 rounded-xl bg-zinc-50/80 border border-zinc-100"
                >
                  <span className="text-xs font-semibold text-zinc-700">
                    {flag.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFlag(flag.key)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                      on ? "bg-[#5B5CE6]" : "bg-zinc-300"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        on ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-zinc-700">Xe 3D mặc định trên Địa cầu:</span>
            <div className="inline-flex items-center gap-1">
              {(
                [
                  { id: "car", label: "🚐 Camper" },
                  { id: "scooter", label: "🛵 Tay ga" },
                  { id: "moto", label: "🏍️ Mô tô" },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({ ...prev, defaultVehicle: v.id }))
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    config.defaultVehicle === v.id
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Branding, Hero Copy & Social Links */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="clean-card rounded-3xl p-5 bg-white space-y-3">
          <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-[#FF6B4A]" /> Nội dung Hero Trang chủ
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[11px] font-bold text-zinc-600">
              <span>Nhãn nhỏ (Badge)</span>
              <input
                type="text"
                value={config.heroBadge}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, heroBadge: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold text-zinc-600">
              <span>Từ nổi bật (Highlight)</span>
              <input
                type="text"
                value={config.heroHighlight}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, heroHighlight: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
              />
            </label>
          </div>
          <label className="block space-y-1 text-[11px] font-bold text-zinc-600">
            <span>Tiêu đề chính (H1)</span>
            <input
              type="text"
              value={config.heroTitle}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, heroTitle: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
            />
          </label>
          <label className="block space-y-1 text-[11px] font-bold text-zinc-600">
            <span>Mô tả phụ dưới tiêu đề</span>
            <textarea
              rows={2}
              value={config.heroSubtitle}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, heroSubtitle: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
            />
          </label>
        </div>

        {/* Contact, Social & SEO Meta */}
        <div className="clean-card rounded-3xl p-5 bg-white space-y-3">
          <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-[#5B5CE6]" /> Liên hệ, Mạng xã hội &amp; SEO
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[11px] font-bold text-zinc-600">
              <span>Email hỗ trợ</span>
              <input
                type="email"
                value={config.supportEmail}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, supportEmail: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold text-zinc-600">
              <span>Link Facebook / Fanpage</span>
              <input
                type="url"
                value={config.facebookUrl}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, facebookUrl: e.target.value }))
                }
                placeholder="https://facebook.com/..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold text-zinc-600">
              <span>Link TikTok</span>
              <input
                type="url"
                value={config.tiktokUrl}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, tiktokUrl: e.target.value }))
                }
                placeholder="https://tiktok.com/@..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold text-zinc-600">
              <span>Link Instagram</span>
              <input
                type="url"
                value={config.instagramUrl}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, instagramUrl: e.target.value }))
                }
                placeholder="https://instagram.com/..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
              />
            </label>
          </div>
          <label className="block space-y-1 text-[11px] font-bold text-zinc-600">
            <span>SEO Meta Title</span>
            <input
              type="text"
              value={config.seoTitle}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, seoTitle: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
            />
          </label>
          <label className="block space-y-1 text-[11px] font-bold text-zinc-600">
            <span>SEO Meta Description</span>
            <textarea
              rows={2}
              value={config.seoDescription}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, seoDescription: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 font-medium"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
