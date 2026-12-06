import type { NextConfig } from "next";

const backendOrigin = (
  process.env.BACKEND_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://motocruze-erp.onrender.com"
    : "http://localhost:3001")
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
