import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// load the single root .env shared by every service
const envFile = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** @type {import('next').NextConfig} */
// Hosting on one public URL (Render): the browser calls /gw/..., Next forwards it to the gateway inside the container.
// Build with NEXT_PUBLIC_GATEWAY_URL=/gw and GATEWAY_PROXY=http://127.0.0.1:4000. Unset locally, nothing changes.
const GATEWAY_PROXY = process.env.GATEWAY_PROXY?.replace(/\/+$/, "");

const nextConfig = {
  transpilePackages: ["@zekari/shared"],
  images: {
    unoptimized: true,
  },
  // gzip buffers responses, which would hold back the /gw/audit/stream SSE feed
  ...(GATEWAY_PROXY && {
    compress: false,
    async rewrites() {
      return [{ source: "/gw/:path*", destination: `${GATEWAY_PROXY}/:path*` }];
    },
  }),
};

export default nextConfig;
