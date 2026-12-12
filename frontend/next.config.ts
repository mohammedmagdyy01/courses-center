import type { NextConfig } from "next";
import { getApiBaseUrl } from "./src/lib/api-url";

getApiBaseUrl(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV);

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
};

export default nextConfig;
