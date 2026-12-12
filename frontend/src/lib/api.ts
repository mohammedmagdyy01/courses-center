import { getApiBaseUrl } from "./api-url";

const API_BASE_URL = getApiBaseUrl(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV);

export async function apiFetch<T>(endpoint: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers ?? {});

  if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();

  if (!response.ok) {
    const message = typeof payload === "object" && payload && "message" in payload
      ? String(payload.message)
      : "Request failed";
    throw new Error(message);
  }

  if (response.status === 204 || payload === "") {
    return null as T;
  }

  return payload as T;
}

export function apiUpload<T>(
  endpoint: string,
  body: FormData,
  onProgress: (progress: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `${API_BASE_URL}${endpoint}`);
    request.withCredentials = true;
    request.timeout = 5 * 60 * 1000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onerror = () => reject(new Error("Upload failed due to a network error"));
    request.ontimeout = () => reject(new Error("Upload timed out; please try again"));
    request.onload = () => {
      const contentType = request.getResponseHeader("content-type") ?? "";
      let payload: unknown;
      try {
        payload = contentType.includes("application/json") ? JSON.parse(request.responseText) : request.responseText;
      } catch {
        reject(new Error("The server returned an invalid upload response"));
        return;
      }

      if (request.status < 200 || request.status >= 300) {
        const message = typeof payload === "object" && payload && "message" in payload
          ? String(payload.message)
          : "Upload failed";
        reject(new Error(message));
        return;
      }
      if (typeof payload !== "object" || payload === null) {
        reject(new Error("The server returned an invalid upload response"));
        return;
      }
      resolve(payload as T);
    };
    request.send(body);
  });
}
