/**
 * Servidor HTTP principal de Bambú Venezuela (Capa 2 Backend + Archivos Estáticos).
 * Ejecución: bun run src/server.js
 */
import path from "path";
import { handleApiRequest } from "./routes/api.js";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const PORT = Number(process.env.PORT || 3000);

const CLEAN_ROUTES = new Map([
  ["/", "index.html"],
  ["/index", "index.html"],
  ["/index.html", "index.html"],
  ["/quienes-somos", "quienes-somos.html"],
  ["/quienes-somos.html", "quienes-somos.html"],
  ["/servicios", "servicios.html"],
  ["/servicios.html", "servicios.html"],
  ["/contacto", "contacto.html"],
  ["/contacto.html", "contacto.html"],
  ["/admin", "admin.html"],
  ["/admin.html", "admin.html"],
]);

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function withSecurityHeaders(file) {
  return new Response(file, { headers: SECURITY_HEADERS });
}

async function resolveStaticFile(pathname) {
  // Evitar directory traversal
  const decoded = decodeURIComponent(pathname);
  if (decoded.includes("..")) return null;

  if (CLEAN_ROUTES.has(decoded)) {
    const target = path.join(PUBLIC_DIR, CLEAN_ROUTES.get(decoded));
    const file = Bun.file(target);
    if (await file.exists()) return withSecurityHeaders(file);
  }

  // Servir archivos dentro de public/
  const rel = decoded.replace(/^\/+/, "");
  const publicCandidate = path.join(PUBLIC_DIR, rel);
  if (publicCandidate.startsWith(PUBLIC_DIR)) {
    const file = Bun.file(publicCandidate);
    if (await file.exists()) return withSecurityHeaders(file);
  }

  // Compatibilidad con vista legacy redes.html y su carpeta images/ o logo.jpeg
  if (decoded === "/redes" || decoded === "/redes.html") {
    const legacy = Bun.file(path.join(ROOT_DIR, "redes.html"));
    if (await legacy.exists()) return withSecurityHeaders(legacy);
  }
  if (decoded.startsWith("/images/") || decoded === "/logo.jpeg") {
    const legacyAsset = path.join(ROOT_DIR, rel);
    if (legacyAsset.startsWith(ROOT_DIR)) {
      const file = Bun.file(legacyAsset);
      if (await file.exists()) return withSecurityHeaders(file);
    }
  }

  return null;
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    const pathname = url.pathname;

    if (pathname.startsWith("/api/")) {
      const res = await handleApiRequest(req, pathname);
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
        res.headers.set(k, v);
      }
      return res;
    }

    if (req.method === "GET" || req.method === "HEAD") {
      const staticRes = await resolveStaticFile(pathname);
      if (staticRes) return staticRes;
    }

    return new Response("404 - Recurso no encontrado", {
      status: 404,
      headers: SECURITY_HEADERS,
    });
  },
});

console.log(`🎋 Bambú Venezuela corriendo en http://localhost:${server.port}`);
