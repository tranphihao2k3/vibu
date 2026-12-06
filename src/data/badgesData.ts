import { Trip, WandrReview } from "@/types/wandr";

export interface TravelBadge {
  id: string;
  emoji: string;
  title: string;
  location: string;
  group: "vietnam" | "world" | "achievement";
  rarity: "Phổ thông" | "Hiếm" | "Cực hiếm";
  bg: string;
  keywords?: string[]; // Match against trip destinations, stop names, or review destinations
  hint: string;
}

export const TRAVEL_BADGES: TravelBadge[] = [
  // --- 14 HUY HIỆU TỈNH THÀNH & ĐỊA DANH VIỆT NAM ---
  {
    id: "vn-dalat",
    emoji: "🌲",
    title: "Thợ Săn Mây Đà Lạt",
    location: "Đà Lạt · Lâm Đồng",
    group: "vietnam",
    rarity: "Phổ thông",
    bg: "bg-[#ECFDF5] border-emerald-200",
    keywords: ["da lat", "dalat", "lam dong"],
    hint: "Tạo chuyến đi hoặc review Đà Lạt",
  },
  {
    id: "vn-phuquoc",
    emoji: "🏝️",
    title: "Chúa Đảo Phú Quốc",
    location: "Phú Quốc · Kiên Giang",
    group: "vietnam",
    rarity: "Hiếm",
    bg: "bg-[#EFF6FF] border-sky-200",
    keywords: ["phu quoc", "kien giang"],
    hint: "Tạo chuyến đi hoặc review Phú Quốc",
  },
  {
    id: "vn-danang",
    emoji: "🌉",
    title: "Dân Chơi Cầu Rồng",
    location: "Đà Nẵng",
    group: "vietnam",
    rarity: "Phổ thông",
    bg: "bg-[#EEF2FF] border-indigo-200",
    keywords: ["da nang", "danang"],
    hint: "Tạo chuyến đi hoặc review Đà Nẵng",
  },
  {
    id: "vn-hoian",
    emoji: "🏮",
    title: "Phố Cổ Hội An",
    location: "Hội An · Quảng Nam",
    group: "vietnam",
    rarity: "Hiếm",
    bg: "bg-[#FEFCE8] border-amber-200",
    keywords: ["hoi an", "quang nam"],
    hint: "Tạo chuyến đi hoặc review Hội An",
  },
  {
    id: "vn-sapa",
    emoji: "🏔️",
    title: "Nóc Nhà Đông Dương",
    location: "Sa Pa · Lào Cai",
    group: "vietnam",
    rarity: "Hiếm",
    bg: "bg-[#F5F3FF] border-violet-200",
    keywords: ["sa pa", "sapa", "lao cai", "fansipan"],
    hint: "Tạo chuyến đi hoặc review Sa Pa",
  },
  {
    id: "vn-halong",
    emoji: "⛵",
    title: "Kỳ Quan Vịnh Hạ Long",
    location: "Hạ Long · Quảng Ninh",
    group: "vietnam",
    rarity: "Hiếm",
    bg: "bg-[#ECFEFF] border-cyan-200",
    keywords: ["ha long", "quang ninh"],
    hint: "Tạo chuyến đi hoặc review Hạ Long",
  },
  {
    id: "vn-hanoi",
    emoji: "🌸",
    title: "Người Tràng An",
    location: "Hà Nội",
    group: "vietnam",
    rarity: "Phổ thông",
    bg: "bg-[#FDF2F8] border-pink-200",
    keywords: ["ha noi", "hanoi"],
    hint: "Tạo chuyến đi hoặc review Hà Nội",
  },
  {
    id: "vn-hcm",
    emoji: "🏙️",
    title: "Sài Gòn Không Ngủ",
    location: "TP. Hồ Chí Minh",
    group: "vietnam",
    rarity: "Phổ thông",
    bg: "bg-[#FFF4EE] border-orange-200",
    keywords: ["ho chi minh", "sai gon", "tphcm", "saigon"],
    hint: "Tạo chuyến đi hoặc review TP.HCM",
  },
  {
    id: "vn-cantho",
    emoji: "🚣",
    title: "Miền Tây Chợ Nổi",
    location: "Cần Thơ",
    group: "vietnam",
    rarity: "Phổ thông",
    bg: "bg-[#ECFDF5] border-teal-200",
    keywords: ["can tho", "cai rang", "mien tay"],
    hint: "Tạo chuyến đi hoặc review Cần Thơ",
  },
  {
    id: "vn-hue",
    emoji: "🏯",
    title: "Cố Đô Huế Mộng Mơ",
    location: "Thừa Thiên Huế",
    group: "vietnam",
    rarity: "Hiếm",
    bg: "bg-[#FAF5FF] border-purple-200",
    keywords: ["hue", "thua thien hue"],
    hint: "Tạo chuyến đi hoặc review Huế",
  },
  {
    id: "vn-nhatrang",
    emoji: "🏖️",
    title: "Nắng Gió Nha Trang",
    location: "Nha Trang · Khánh Hòa",
    group: "vietnam",
    rarity: "Phổ thông",
    bg: "bg-[#EFF6FF] border-blue-200",
    keywords: ["nha trang", "khanh hoa"],
    hint: "Tạo chuyến đi hoặc review Nha Trang",
  },
  {
    id: "vn-hagiang",
    emoji: "⛰️",
    title: "Phượt Thủ Hà Giang",
    location: "Hà Giang",
    group: "vietnam",
    rarity: "Cực hiếm",
    bg: "bg-[#FEF2F2] border-rose-200",
    keywords: ["ha giang", "dong van", "ma pi leng"],
    hint: "Tạo chuyến đi hoặc review Hà Giang",
  },
  {
    id: "vn-vungtau",
    emoji: "🌊",
    title: "Biển Xanh Vũng Tàu",
    location: "Vũng Tàu",
    group: "vietnam",
    rarity: "Phổ thông",
    bg: "bg-[#ECFEFF] border-sky-200",
    keywords: ["vung tau", "ba ria", "con dao"],
    hint: "Tạo chuyến đi hoặc review Vũng Tàu",
  },
  {
    id: "vn-ninhbinh",
    emoji: "🪨",
    title: "Non Nước Tràng An",
    location: "Ninh Bình",
    group: "vietnam",
    rarity: "Hiếm",
    bg: "bg-[#F0FDF4] border-green-200",
    keywords: ["ninh binh", "trang an", "tam coc"],
    hint: "Tạo chuyến đi hoặc review Ninh Bình",
  },

  // --- 6 HUY HIỆU QUỐC TẾ ---
  {
    id: "world-tokyo",
    emoji: "🗼",
    title: "Otaku Tokyo",
    location: "Tokyo · Nhật Bản",
    group: "world",
    rarity: "Cực hiếm",
    bg: "bg-[#FDF2F8] border-pink-200",
    keywords: ["tokyo", "osaka", "kyoto", "nhat ban", "japan"],
    hint: "Tạo chuyến đi hoặc review Nhật Bản",
  },
  {
    id: "world-seoul",
    emoji: "✨",
    title: "Idol Seoul",
    location: "Seoul · Hàn Quốc",
    group: "world",
    rarity: "Cực hiếm",
    bg: "bg-[#EEF2FF] border-indigo-200",
    keywords: ["seoul", "busan", "jeju", "han quoc", "korea"],
    hint: "Tạo chuyến đi hoặc review Hàn Quốc",
  },
  {
    id: "world-bangkok",
    emoji: "🍜",
    title: "Ăn Sập Bangkok",
    location: "Bangkok · Thái Lan",
    group: "world",
    rarity: "Hiếm",
    bg: "bg-[#FFF4EE] border-orange-200",
    keywords: ["bangkok", "chiang mai", "phuket", "thai lan", "thailand"],
    hint: "Tạo chuyến đi hoặc review Thái Lan",
  },
  {
    id: "world-singapore",
    emoji: "🦁",
    title: "Đảo Quốc Sư Tử",
    location: "Singapore",
    group: "world",
    rarity: "Hiếm",
    bg: "bg-[#FEF2F2] border-red-200",
    keywords: ["singapore"],
    hint: "Tạo chuyến đi hoặc review Singapore",
  },
  {
    id: "world-bali",
    emoji: "🏄",
    title: "Thiên Đường Bali",
    location: "Bali · Indonesia",
    group: "world",
    rarity: "Cực hiếm",
    bg: "bg-[#ECFDF5] border-emerald-200",
    keywords: ["bali", "indonesia"],
    hint: "Tạo chuyến đi hoặc review Bali",
  },
  {
    id: "world-paris",
    emoji: "🥐",
    title: "Kinh Đô Ánh Sáng",
    location: "Paris · Pháp",
    group: "world",
    rarity: "Cực hiếm",
    bg: "bg-[#FEFCE8] border-amber-200",
    keywords: ["paris", "phap", "france"],
    hint: "Tạo chuyến đi hoặc review Paris",
  },

  // --- 4 HUY HIỆU THÀNH TỰU ---
  {
    id: "ach-planner",
    emoji: "🗺️",
    title: "Chủ Kèo Thực Thụ",
    location: "Thành tựu",
    group: "achievement",
    rarity: "Phổ thông",
    bg: "bg-[#EEF2FF] border-indigo-200",
    hint: "Tạo ít nhất 1 chuyến đi",
  },
  {
    id: "ach-checkin",
    emoji: "✅",
    title: "Thánh Check-in",
    location: "Thành tựu",
    group: "achievement",
    rarity: "Hiếm",
    bg: "bg-[#ECFDF5] border-emerald-200",
    hint: "Check-in từ 3 điểm dừng trở lên",
  },
  {
    id: "ach-split",
    emoji: "💸",
    title: "Sòng Phẳng 100%",
    location: "Thành tựu",
    group: "achievement",
    rarity: "Phổ thông",
    bg: "bg-[#FFF4EE] border-orange-200",
    hint: "Ghi ít nhất 1 khoản chi chia nhóm",
  },
  {
    id: "ach-review",
    emoji: "✍️",
    title: "Reviewer Có Tâm",
    location: "Thành tựu",
    group: "achievement",
    rarity: "Phổ thông",
    bg: "bg-[#FEFCE8] border-amber-200",
    hint: "Đăng ít nhất 1 bài review",
  },
];

function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export function evaluateUnlockedBadges(
  trips: Trip[],
  reviews: WandrReview[],
  completedStopsCount: number,
  expensesCount: number
): Set<string> {
  const unlocked = new Set<string>();

  // Build searchable corpus from user's real trips & reviews
  const corpusParts: string[] = [];
  for (const t of trips) {
    corpusParts.push(t.destination, t.country, t.title);
    for (const d of t.days) {
      for (const s of d.stops) {
        corpusParts.push(s.name, s.address);
      }
    }
  }
  for (const r of reviews) {
    corpusParts.push(r.destination, r.placeName);
  }
  const corpus = normalizeText(corpusParts.join(" | "));

  for (const badge of TRAVEL_BADGES) {
    if (badge.keywords && badge.keywords.some((kw) => corpus.includes(kw))) {
      unlocked.add(badge.id);
    }
  }

  if (trips.length >= 1) unlocked.add("ach-planner");
  if (completedStopsCount >= 3) unlocked.add("ach-checkin");
  if (expensesCount >= 1) unlocked.add("ach-split");
  if (reviews.length >= 1) unlocked.add("ach-review");

  return unlocked;
}
