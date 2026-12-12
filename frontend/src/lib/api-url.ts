const LOCAL_API_BASE_URL = "http://localhost:4000/api";

const configurationMessage =
  "Set NEXT_PUBLIC_API_URL to your backend API base URL before building. This public variable must not contain credentials or secrets.";

export function getApiBaseUrl(configuredUrl: string | undefined, environment: string | undefined): string {
  if (configuredUrl === undefined || configuredUrl.trim() === "") {
    if (environment !== "production") return LOCAL_API_BASE_URL;
    throw new Error(`NEXT_PUBLIC_API_URL is required in production. ${configurationMessage}`);
  }

  let url: URL;
  try {
    url = new URL(configuredUrl.trim());
  } catch {
    throw new Error(`NEXT_PUBLIC_API_URL must be a valid absolute URL. ${configurationMessage}`);
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:")
    || !url.hostname
    || url.username
    || url.password
    || url.search
    || url.hash
  ) {
    throw new Error(`NEXT_PUBLIC_API_URL must be an HTTP(S) URL without credentials, query, or fragment. ${configurationMessage}`);
  }

  if (environment === "production" && url.protocol !== "https:") {
    throw new Error(`NEXT_PUBLIC_API_URL must use HTTPS in production. ${configurationMessage}`);
  }

  return configuredUrl.trim().replace(/\/+$/, "");
}
