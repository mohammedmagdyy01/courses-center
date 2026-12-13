import type { NextConfig } from "next";
import { getBackendApiBaseUrl } from "./src/lib/api-url";

const backendApiBaseUrl = getBackendApiBaseUrl(process.env.BACKEND_API_URL, process.env.NODE_ENV);

const nextConfig: NextConfig = {
  reactCompiler: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendApiBaseUrl}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate, proxy-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
