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

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  devIndicators: false,
  // Next's development websocket checks need to accept the LAN hostname used by the Android WebView.
  allowedDevOrigins: process.env.KINYO_DEV_HOST ? [process.env.KINYO_DEV_HOST] : [],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The dashboard is never embedded. Storefront pages are: the editor and brand pages preview them in a frame.
      { source: "/dash/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
    ];
  },
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  images: {
    remotePatterns: [...mediaPatterns, { protocol: "https", hostname: "**.supabase.co", pathname: "/**" }],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 3600,
  },
};

export default nextConfig;
