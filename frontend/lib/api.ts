let csrfToken: string | null = null;

export async function apiFetch(path: string, options: RequestInit = {}) {
  const method = options.method || "GET";
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
    if (!csrfToken) {
      const response = await fetch("/api/auth/csrf", { credentials: "include" });
      if (response.ok) csrfToken = (await response.json()).csrfToken;
    }
    if (csrfToken) headers.set("X-CSRF-Token", csrfToken);
    if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, { ...options, method, headers, credentials: "include" });
  if (response.status === 401) {
    if (typeof window !== "undefined" && window.location.pathname !== "/login") window.location.href = "/login";
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({ error: { code: "SERVER_ERROR", message: "Invalid server response", fields: {} } }));
  if (!response.ok) {
    const error = new Error(data.error?.message || "Request failed") as Error & { fields?: Record<string, string>; code?: string };
    error.fields = data.error?.fields || {};
    error.code = data.error?.code;
    throw error;
  }
  if (typeof data?.csrfToken === "string") csrfToken = data.csrfToken;
  return data;
}
