import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ViVu — Lên kèo du lịch chuẩn GenZ",
    short_name: "ViVu",
    description:
      "Lập lịch kéo thả, địa cầu 3D, bản đồ GPS trực tuyến, chia tiền nhóm Splitwise và Trip Recap.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#5B5CE6",
    lang: "vi",
  };
}
