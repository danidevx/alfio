/**
 * Módulo de seguridad: hashing Argon2id/bcrypt mediante Bun.password
 * y emisión/verificación de JWT HMAC-SHA256 en cookies HttpOnly; SameSite=Strict.
 */

const COOKIE_NAME = "bambu_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 horas

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    // Fallback determinístico únicamente si falta .env en pruebas locales estáticas
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET obligatorio en producción (mínimo 16 caracteres)");
    }
    return "bambu_dev_secret_change_me_in_env_32chars";
  }
  return secret;
}

function toBase64Url(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let str = "";
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function signHmac(data, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return toBase64Url(sig);
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function signJwt(payload) {
  const now = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = toBase64Url(JSON.stringify({ ...payload, iat: now, exp: now + SESSION_TTL_SECONDS }));
  const unsigned = `${header}.${body}`;
  const sig = await signHmac(unsigned, getJwtSecret());
  return `${unsigned}.${sig}`;
}

export async function verifyJwt(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = await signHmac(`${header}.${body}`, getJwtSecret());
  if (!constantTimeEqual(sig, expected)) return null;

  try {
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body)));
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const raw = req.headers.get("cookie") || "";
  const map = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

export function buildSessionCookie(token) {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}${secureFlag}`;
}

export function buildLogoutCookie() {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureFlag}`;
}

export async function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  return await verifyJwt(token);
}

export async function requireAdmin(req) {
  const user = await getAuthenticatedUser(req);
  if (!user || user.rol !== "ADMINISTRADOR") {
    return {
      ok: false,
      response: Response.json(
        { error: "Acceso no autorizado. Se requiere sesión administrativa válida." },
        { status: 401 }
      ),
    };
  }
  return { ok: true, user };
}

export async function hashPassword(plain) {
  return await Bun.password.hash(plain, { algorithm: "argon2id" });
}

export async function verifyPassword(plain, hash) {
  return await Bun.password.verify(plain, hash);
}
