import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SR Textile", short_name: "SR Textile", start_url: "/dashboard", display: "standalone",
    background_color: "#f1f5f9", theme_color: "#14213d",
    icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png" })),
  };
}
