import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// load the single root .env shared by every service
const envFile = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@zekari/shared"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
