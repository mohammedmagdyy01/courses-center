export function getBackendApiBaseUrl(configuredUrl: string | undefined, environment: string | undefined): string {
  if (!configuredUrl?.trim()) {
    if (environment !== "production") return "http://localhost:4000";
    throw new Error("BACKEND_API_URL is required in production.");
  }

  let url: URL;
  try {
    url = new URL(configuredUrl.trim());
  } catch {
    throw new Error("BACKEND_API_URL must be a valid absolute HTTP(S) URL.");
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:")
    || !url.hostname
    || url.username
    || url.password
    || url.search
    || url.hash
  ) {
    throw new Error("BACKEND_API_URL must be an HTTP(S) URL without credentials, query, or fragment.");
  }

  if (environment === "production" && url.protocol !== "https:") {
    throw new Error("BACKEND_API_URL must use HTTPS in production.");
  }

  return configuredUrl.trim().replace(/\/+$/, "").replace(/\/api$/u, "");
}
