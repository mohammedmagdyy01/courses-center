import dotenv from "dotenv";
import { resolve } from "node:path";

dotenv.config({
  path: resolve(process.cwd(), ".env"),
  override: false,
  quiet: true,
});

const requiredPostgresUrls = ["DATABASE_URL", "DIRECT_URL"];
const invalidVariables = requiredPostgresUrls.filter((name) => !isPostgresUrl(process.env[name]));

if (invalidVariables.length > 0) {
  console.error(`Migration preflight requires valid PostgreSQL URLs for: ${invalidVariables.join(", ")}`);
  process.exitCode = 1;
}

function isPostgresUrl(value) {
  if (!value || !URL.canParse(value)) return false;

  const parsed = new URL(value);
  return ["postgres:", "postgresql:"].includes(parsed.protocol) &&
    parsed.hostname.length > 0 &&
    parsed.pathname.length > 1;
}
