import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://vivuvietnam-fawn.vercel.app";

export const viewport: Viewport = {
  themeColor: "#5B5CE6",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ViVu — Lên kế hoạch du lịch, tối ưu lộ trình & chia tiền nhóm",
    template: "%s | ViVu Travel Planner",
  },
  description:
    "ViVu là web app lên kế hoạch du lịch chuẩn GenZ: lập lịch kéo thả, địa cầu 3D, bản đồ đường phố thật, định vị GPS trực tuyến, chia tiền nhóm đa tiền tệ và Trip Recap.",
  keywords: [
    "ViVu",
    "lên kế hoạch du lịch",
    "lịch trình du lịch",
    "chia tiền nhóm du lịch",
    "tối ưu lộ trình",
    "bản đồ du lịch GPS",
    "trip planner vietnam",
    "du lịch GenZ",
  ],
  authors: [{ name: "ViVu Team" }],
  creator: "ViVu",
  publisher: "ViVu",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: SITE_URL,
    siteName: "ViVu",
    title: "ViVu — Lên kèo du lịch đúng vibe, tối ưu lộ trình & chia tiền nhóm",
    description:
      "Lập lịch kéo thả, bản đồ GPS trực tuyến, chia tiền nhóm kiểu Splitwise, bình chọn nhóm và Trip Recap kiểu Spotify Wrapped.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ViVu — Web App Lên Kế Hoạch Du Lịch Chuẩn GenZ",
    description:
      "Địa cầu 3D, lịch trình kéo thả, bản đồ đường phố thật, GPS trực tuyến & chia tiền nhóm tự động.",
  },
  alternates: {
    canonical: "/",
  },
  verification: {
    google: "v2MePxpmEV_1txXbp9B3QapnLEhFVQgfPk3bYsrbX5s",
  },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "ViVu",
  applicationCategory: "TravelApplication",
  operatingSystem: "Web, iOS, Android (PWA)",
  inLanguage: "vi-VN",
  description:
    "Ứng dụng web lên kế hoạch du lịch thông minh, tối ưu lộ trình, theo dõi GPS trực tuyến và chia tiền nhóm.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "VND",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${plusJakarta.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF8F5] text-[#18181B] font-sans selection:bg-[#FF6B4A]/20 selection:text-[#18181B] overflow-x-hidden">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        {children}
      </body>
    </html>
  );
}
