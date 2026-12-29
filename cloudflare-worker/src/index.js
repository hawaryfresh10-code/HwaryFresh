/**
 * Hawary Accounting API — Cloudflare Worker + D1
 * Auth: Firebase ID tokens, verified server-side. Only hawaryfresh10@gmail.com is allowed.
 * Data: one JSON ledger per authorized Firebase UID, shared by main and daily apps.
 */
const ALLOWED_EMAIL = "hawaryfresh10@gmail.com";
const PROJECT_ID = "hawary-a4a5b";
const CERT_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let certCache = { keys: null, expires: 0 };

function response(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, PUT, OPTIONS",
    "access-control-allow-headers": "Authorization, Content-Type",
    "vary": "Origin"
  }});
}
function decodePart(part) {
  const s = part.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(s.padEnd(Math.ceil(s.length / 4) * 4, "="));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
function decodeJson(part) { return JSON.parse(new TextDecoder().decode(decodePart(part))); }
async function getKeys() {
  if (certCache.keys && certCache.expires > Date.now()) return certCache.keys;
  const r = await fetch(CERT_URL, { cf: { cacheTtl: 3600 } });
  if (!r.ok) throw new Error("تعذر التحقق من شهادة تسجيل الدخول");
  certCache = { keys: (await r.json()).keys, expires: Date.now() + 55 * 60 * 1000 };
  return certCache.keys;
}
async function verifyToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("جلسة غير صالحة");
  const header = decodeJson(parts[0]), claims = decodeJson(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("توقيع غير مدعوم");
  const keyData = (await getKeys()).find(k => k.kid === header.kid);
  if (!keyData) throw new Error("مفتاح التوقيع غير معروف");
  const key = await crypto.subtle.importKey("jwk", keyData, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decodePart(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
  const now = Math.floor(Date.now() / 1000);
  if (!valid || claims.aud !== PROJECT_ID || claims.iss !== "https://securetoken.google.com/" + PROJECT_ID ||
      !claims.sub || claims.exp <= now || claims.iat > now + 60 ||
      claims.email_verified !== true || String(claims.email || "").toLowerCase() !== ALLOWED_EMAIL) {
    throw new Error("هذا الحساب غير مصرح له بالدخول");
  }
  return { uid: claims.sub, email: ALLOWED_EMAIL };
}
async function authenticate(request) {
  const auth = request.headers.get("authorization") || "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new Error("يلزم تسجيل الدخول");
  return verifyToken(match[1]);
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin") || "*";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, PUT, OPTIONS", "access-control-allow-headers": "Authorization, Content-Type", "vary": "Origin" } });
    try {
      const url = new URL(request.url);
      if (!env.DB) return response({ error: "قاعدة D1 غير مربوطة بالـ Worker" }, 503, origin);
      if (url.pathname === "/health" && request.method === "GET") {
        try {
          await env.DB.prepare("SELECT 1 AS ok").first();
          return response({ ok: true, service: "hawary-accounting-api", database: "connected" }, 200, origin);
        } catch (error) {
          return response({ ok: false, service: "hawary-accounting-api", database: "error", detail: error.message }, 503, origin);
        }
      }
      const user = await authenticate(request);
      if (url.pathname === "/api/account" && request.method === "GET") {
        const row = await env.DB.prepare("SELECT data, updated_at FROM account_books WHERE uid = ?").bind(user.uid).first();
        return response(row ? { role: "owner", data: JSON.parse(row.data), updatedAt: row.updated_at } : { role: "owner", data: null, updatedAt: 0 }, 200, origin);
      }
      if (url.pathname === "/api/account" && request.method === "PUT") {
        const body = await request.json();
        if (!body || !body.data || typeof body.data !== "object" || Array.isArray(body.data)) return response({ error: "صيغة بيانات الدفتر غير صحيحة" }, 400, origin);
        const serialized = JSON.stringify(body.data);
        if (serialized.length > 8_000_000) return response({ error: "حجم الدفتر أكبر من الحد المسموح" }, 413, origin);
        const stamp = new Date().toISOString();
        await env.DB.prepare(`INSERT INTO account_books (uid, email, data, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(uid) DO UPDATE SET email=excluded.email, data=excluded.data, updated_at=excluded.updated_at`)
          .bind(user.uid, user.email, serialized, stamp).run();
        return response({ ok: true, role: "owner", updatedAt: stamp }, 200, origin);
      }
      return response({ error: "المسار غير موجود" }, 404, origin);
    } catch (error) {
      const message = error && error.message ? error.message : "حدث خطأ داخلي";
      const status = /مصرح|تسجيل الدخول|جلسة|توقيع|مفتاح/.test(message) ? 401 : 500;
      return response({ error: message }, status, origin);
    }
  }
};