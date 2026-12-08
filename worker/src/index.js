const API_VERSION = "1.0.0";
const WORLD_IDS = ["genesis", "neon-city", "red-frontier", "azure"];
const WORLD_INDEX_URL = "https://raw.githubusercontent.com/Reaccionador2Jeje/ETERYNX/main/public/worlds/index.json";
const WORLD_BASE_URL = "https://raw.githubusercontent.com/Reaccionador2Jeje/ETERYNX/main/public/worlds/";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200 ? "public, max-age=60, s-maxage=300" : "no-store",
      "x-eterynx-api-version": API_VERSION,
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function error(code, message, status) {
  return json({ ok: false, error: { code, message } }, status, { "cache-control": "no-store" });
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { "accept": "application/json", "user-agent": "ETERYNX-World-API/1.0" },
    cf: { cacheTtl: 300, cacheEverything: true },
  });
  if (!response.ok) throw new Error(`Upstream returned ${response.status}`);
  return response.json();
}

async function handleApi(request, url) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== "GET") {
    return error("METHOD_NOT_ALLOWED", "Only GET requests are supported by this API.", 405);
  }

  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/api" || path === "/api/") {
    return json({
      name: "ETERYNX World API",
      version: API_VERSION,
      status: "online",
      endpoints: ["/api/health", "/api/worlds", "/api/worlds/:id"],
      documentation: "https://github.com/Reaccionador2Jeje/ETERYNX",
    });
  }

  if (path === "/api/health") {
    return json({
      ok: true,
      service: "eterynx-api",
      status: "healthy",
      version: API_VERSION,
      timestamp: new Date().toISOString(),
    }, 200, { "cache-control": "no-store" });
  }

  if (path === "/api/worlds") {
    try {
      const worlds = await fetchJson(WORLD_INDEX_URL);
      return json({
        ok: true,
        count: worlds.length,
        worlds: worlds.map(({ id, name, description, category, color }) => ({
          id, name, description, category, color,
          endpoint: `/api/worlds/${encodeURIComponent(id)}`,
        })),
      });
    } catch {
      return error("WORLD_CATALOG_UNAVAILABLE", "The world catalog could not be loaded. Please try again later.", 503);
    }
  }

  const match = path.match(/^\/api\/worlds\/([a-z0-9-]+)$/);
  if (match) {
    const id = match[1];
    if (!WORLD_IDS.includes(id)) return error("WORLD_NOT_FOUND", "No world exists with that identifier.", 404);
    try {
      const world = await fetchJson(`${WORLD_BASE_URL}${id}.etx`);
      if (world?.format !== "eternyx-world" || world?.version !== 1 || world?.world?.name == null) {
        return error("INVALID_WORLD_DATA", "The requested world has an invalid data format.", 502);
      }
      return json({ ok: true, id, world });
    } catch {
      return error("WORLD_UNAVAILABLE", "The requested world could not be loaded.", 503);
    }
  }

  return error("NOT_FOUND", "This API route does not exist.", 404);
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/") && url.pathname !== "/api") {
      return error("NOT_FOUND", "Use the /api endpoints.", 404);
    }
    return handleApi(request, url);
  },
};
