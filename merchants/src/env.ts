import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// one .env at the repo root for every service; import this first, before anything reads process.env
const file = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(file)) process.loadEnvFile(file);
