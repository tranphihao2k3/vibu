"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, MapPin, Search } from "lucide-react";

const POPULAR_CITIES = [
  // Điểm du lịch hot nhất
  "Đà Lạt (Lâm Đồng)",
  "Phú Quốc (Kiên Giang)",
  "Hội An (Quảng Nam)",
  "Sa Pa (Lào Cai)",
  "Hạ Long (Quảng Ninh)",
  "Nha Trang (Khánh Hòa)",
  "Vũng Tàu (Bà Rịa - Vũng Tàu)",
  "Quy Nhơn (Bình Định)",
  "Phan Thiết (Bình Thuận)",
  "Côn Đảo (Bà Rịa - Vũng Tàu)",
  "Mộc Châu (Sơn La)",
  "Măng Đen (Kon Tum)",
  // Đầy đủ 63 tỉnh, thành phố Việt Nam
  "An Giang",
  "Bà Rịa - Vũng Tàu",
  "Bắc Giang",
  "Bắc Kạn",
  "Bạc Liêu",
  "Bắc Ninh",
  "Bến Tre",
  "Bình Định",
  "Bình Dương",
  "Bình Phước",
  "Bình Thuận",
  "Cà Mau",
  "Cần Thơ",
  "Cao Bằng",
  "Đà Nẵng",
  "Đắk Lắk",
  "Đắk Nông",
  "Điện Biên",
  "Đồng Nai",
  "Đồng Tháp",
  "Gia Lai",
  "Hà Giang",
  "Hà Nam",
  "Hà Nội",
  "Hà Tĩnh",
  "Hải Dương",
  "Hải Phòng",
  "Hậu Giang",
  "Hòa Bình",
  "Hưng Yên",
  "Khánh Hòa",
  "Kiên Giang",
  "Kon Tum",
  "Lai Châu",
  "Lâm Đồng",
  "Lạng Sơn",
  "Lào Cai",
  "Long An",
  "Nam Định",
  "Nghệ An",
  "Ninh Bình",
  "Ninh Thuận",
  "Phú Thọ",
  "Phú Yên",
  "Quảng Bình",
  "Quảng Nam",
  "Quảng Ngãi",
  "Quảng Ninh",
  "Quảng Trị",
  "Sóc Trăng",
  "Sơn La",
  "Tây Ninh",
  "Thái Bình",
  "Thái Nguyên",
  "Thanh Hóa",
  "Thừa Thiên Huế",
  "Tiền Giang",
  "TP. Hồ Chí Minh",
  "Trà Vinh",
  "Tuyên Quang",
  "Vĩnh Long",
  "Vĩnh Phúc",
  "Yên Bái",
  // Điểm đến quốc tế phổ biến
  "Tokyo (Nhật Bản)",
  "Osaka (Nhật Bản)",
  "Kyoto (Nhật Bản)",
  "Seoul (Hàn Quốc)",
  "Busan (Hàn Quốc)",
  "Jeju (Hàn Quốc)",
  "Bangkok (Thái Lan)",
  "Chiang Mai (Thái Lan)",
  "Phuket (Thái Lan)",
  "Singapore",
  "Bali (Indonesia)",
  "Đài Bắc (Đài Loan)",
  "Kuala Lumpur (Malaysia)",
  "Paris (Pháp)",
  "London (Anh)",
  "Sydney (Úc)",
];

function normalizeVN(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

interface CitySearchSelectProps {
  value: string;
  onChange: (city: string) => void;
  placeholder?: string;
}

export default function CitySearchSelect({
  value,
  onChange,
  placeholder = "Chọn hoặc tìm thành phố...",
}: CitySearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = normalizeVN(query.trim());
    if (!q) return POPULAR_CITIES;
    return POPULAR_CITIES.filter((c) => normalizeVN(c).includes(q));
  }, [query]);

  const handleSelect = (city: string) => {
    onChange(city);
    setQuery("");
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 hover:bg-white border border-zinc-200 focus:border-[#5B5CE6] text-xs text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-[#5B5CE6] shrink-0" />
          <span
            className={`truncate ${
              value ? "text-zinc-900 font-semibold" : "text-zinc-400"
            }`}
          >
            {value || placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl bg-white border border-zinc-200 shadow-xl overflow-hidden">
          <div className="p-2 border-b border-zinc-100">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Gõ tên thành phố (có dấu hoặc không dấu)..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />
            </div>
          </div>

          <div className="max-h-52 overflow-y-auto p-1 space-y-0.5">
            {filtered.map((city) => {
              const selected = value === city;
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => handleSelect(city)}
                  className={`w-full px-3 py-2 rounded-xl text-xs text-left flex items-center justify-between cursor-pointer transition-colors ${
                    selected
                      ? "bg-[#EEF2FF] text-[#5B5CE6] font-bold"
                      : "text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  <span>{city}</span>
                  {selected && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })}

            {query.trim().length > 0 &&
              !filtered.some(
                (c) => normalizeVN(c) === normalizeVN(query.trim())
              ) && (
                <button
                  type="button"
                  onClick={() => handleSelect(query.trim())}
                  className="w-full px-3 py-2 rounded-xl text-xs text-left text-[#5B5CE6] font-bold hover:bg-[#EEF2FF] cursor-pointer"
                >
                  + Dùng &ldquo;{query.trim()}&rdquo;
                </button>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
