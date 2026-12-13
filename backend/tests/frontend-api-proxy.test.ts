import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";

async function readFrontend(relativePath: string) {
  return readFile(resolve(process.cwd(), "../frontend", relativePath), "utf8");
}

test("frontend API client uses the same-origin /api path and preserves uploads", async () => {
  const api = await readFrontend("src/lib/api.ts");

  assert.match(api, /const API_BASE_URL = "\/api"/);
  assert.match(api, /credentials: "include"/);
  assert.match(api, /cache: "no-store"/);
  assert.match(api, /body instanceof FormData/);
  assert.match(api, /new XMLHttpRequest/);
  assert.match(api, /request\.upload\.onprogress/);
});

test("Next rewrite forwards /api to the server-only backend URL", async () => {
  const nextConfig = await readFrontend("next.config.ts");

  assert.match(nextConfig, /source:\s*"\/api\/:path\*"/);
  assert.match(nextConfig, /destination:\s*`\$\{backendApiBaseUrl\}\/api\/:path\*`/);
  assert.match(nextConfig, /BACKEND_API_URL/);
  assert.doesNotMatch(nextConfig, /NEXT_PUBLIC_API_URL/);
  assert.match(nextConfig, /Cache-Control/);
  assert.match(nextConfig, /no-store/);
});

test("frontend proxy bypasses API routes and retains page authentication", async () => {
  const proxy = await readFrontend("src/proxy.ts");

  assert.match(proxy, /pathname === "\/api" \|\| pathname\.startsWith\("\/api\/"\)/);
  assert.match(proxy, /NextResponse\.next\(\)/);
  assert.match(proxy, /\/api\/auth\/me/);
  assert.match(proxy, /pathname\.startsWith\("\/admin"\)/);
  assert.match(proxy, /isTrainerWorkspace/);
});
