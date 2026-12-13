import type { NextConfig } from "next";

const mediaPatterns = [process.env.API_URL, process.env.NEXT_PUBLIC_API_URL].flatMap((value) => {
  if (!value) return [];
  try {
    const url = new URL(value);
    return [{ protocol: url.protocol.slice(0, -1) as "http" | "https", hostname: url.hostname, port: url.port, pathname: "/**" }];
  } catch {
    return [];
  }
});

const nextConfig: NextConfig = {
  devIndicators: false,
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  images: {
    remotePatterns: [...mediaPatterns, { protocol: "https", hostname: "**.supabase.co", pathname: "/**" }],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 3600,
  },
};

export default nextConfig;
