/**
 * Controladores RESTful para Autenticación, Ticker, Noticias/Eventos y Contacto.
 * Todas las consultas SQL emplean sentencias parametrizadas mediante Bun.SQL.
 */
import path from "path";
import { mkdir } from "fs/promises";
import { getDb, isDbConfigured, pingDb } from "../db.js";
import {
  buildLogoutCookie,
  buildSessionCookie,
  getAuthenticatedUser,
  requireAdmin,
  signJwt,
  verifyPassword,
} from "../auth.js";

const ROOT_DIR = path.resolve(import.meta.dir, "..", "..");
const UPLOADS_DIR = path.join(ROOT_DIR, "public", "assets", "img", "uploads");

const ALLOWED_IMAGE_MIMES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/jpg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

function cleanText(val, maxLen = 500) {
  if (typeof val !== "string") return "";
  return val.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

function cleanMultiline(val, maxLen = 4000) {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidUrl(url) {
  if (!url) return false;
  if (url.startsWith("/") || url.startsWith("#")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function readJsonBody(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

function dbUnavailableResponse() {
  return Response.json(
    {
      error: "Base de datos no configurada o inaccesible. Verifica el archivo .env y ejecuta bun run db:init.",
    },
    { status: 503 }
  );
}

export async function handleApiRequest(req, pathname) {
  const method = req.method.toUpperCase();

  // 0. Healthcheck
  if (pathname === "/api/health" && method === "GET") {
    const db = await pingDb();
    return Response.json({
      status: db.ok ? "ok" : "degraded",
      database: db,
      timestamp: new Date().toISOString(),
    });
  }

  // 1. Auth: Login
  if (pathname === "/api/auth/login" && method === "POST") {
    if (!isDbConfigured()) return dbUnavailableResponse();
    const body = await readJsonBody(req);
    const username = cleanText(body?.username, 50);
    const password = typeof body?.password === "string" ? body.password : "";

    if (!username || !password) {
      return Response.json(
        { error: "Usuario y contraseña requeridos." },
        { status: 400 }
      );
    }

    try {
      const db = getDb();
      const rows = await db`
        SELECT u.id_usuario, u.username, u.password_hash, u.activo, r.nombre_rol
        FROM usuarios u
        INNER JOIN roles r ON r.id_rol = u.id_rol
        WHERE u.username = ${username}
        LIMIT 1
      `;

      const user = rows[0];
      if (!user || !user.activo) {
        return Response.json(
          { error: "Credenciales inválidas." },
          { status: 401 }
        );
      }

      const valid = await verifyPassword(password, user.password_hash);
      if (!valid) {
        return Response.json(
          { error: "Credenciales inválidas." },
          { status: 401 }
        );
      }

      const token = await signJwt({
        id: Number(user.id_usuario),
        username: user.username,
        rol: user.nombre_rol,
      });

      return Response.json(
        {
          ok: true,
          user: {
            id: Number(user.id_usuario),
            username: user.username,
            rol: user.nombre_rol,
          },
        },
        {
          status: 200,
          headers: { "Set-Cookie": buildSessionCookie(token) },
        }
      );
    } catch (err) {
      console.error("[POST /api/auth/login]", err);
      return Response.json({ error: "Error interno al autenticar." }, { status: 500 });
    }
  }

  // 2. Auth: Logout
  if (pathname === "/api/auth/logout" && method === "POST") {
    return Response.json(
      { ok: true },
      {
        status: 200,
        headers: { "Set-Cookie": buildLogoutCookie() },
      }
    );
  }

  // 3. Auth: Sesión actual
  if (pathname === "/api/auth/me" && method === "GET") {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return Response.json({ authenticated: false }, { status: 401 });
    }
    return Response.json({
      authenticated: true,
      user: { id: user.id, username: user.username, rol: user.rol },
    });
  }

  // 4. Ticker Superior ("Palabra de Vida")
  if (pathname === "/api/ticker" && method === "GET") {
    if (!isDbConfigured()) return dbUnavailableResponse();
    try {
      const db = getDb();
      const rows = await db`
        SELECT id_ticker, etiqueta, contenido_texto, es_activo, actualizado_en
        FROM banner_ticker
        WHERE es_activo = 1
        ORDER BY id_ticker DESC
        LIMIT 1
      `;
      if (!rows[0]) {
        return Response.json({ error: "No hay ticker activo." }, { status: 404 });
      }
      return Response.json({ ticker: rows[0] });
    } catch (err) {
      console.error("[GET /api/ticker]", err);
      return Response.json({ error: "Error consultando ticker." }, { status: 500 });
    }
  }

  if (pathname === "/api/ticker" && method === "PUT") {
    const auth = await requireAdmin(req);
    if (!auth.ok) return auth.response;
    if (!isDbConfigured()) return dbUnavailableResponse();

    const body = await readJsonBody(req);
    const etiqueta = cleanText(body?.etiqueta || "PALABRA DE VIDA", 40);
    const contenidoTexto = cleanText(body?.contenido_texto, 500);

    if (!etiqueta || !contenidoTexto) {
      return Response.json(
        { error: "La etiqueta y el texto del ticker son obligatorios." },
        { status: 400 }
      );
    }

    try {
      const db = getDb();
      const existing = await db`
        SELECT id_ticker FROM banner_ticker WHERE es_activo = 1 ORDER BY id_ticker DESC LIMIT 1
      `;
      if (existing[0]) {
        await db`
          UPDATE banner_ticker
          SET etiqueta = ${etiqueta},
              contenido_texto = ${contenidoTexto},
              actualizado_por = ${auth.user.id}
          WHERE id_ticker = ${existing[0].id_ticker}
        `;
      } else {
        await db`
          INSERT INTO banner_ticker (etiqueta, contenido_texto, es_activo, actualizado_por)
          VALUES (${etiqueta}, ${contenidoTexto}, 1, ${auth.user.id})
        `;
      }

      const [updated] = await db`
        SELECT id_ticker, etiqueta, contenido_texto, es_activo, actualizado_en
        FROM banner_ticker
        WHERE es_activo = 1
        ORDER BY id_ticker DESC
        LIMIT 1
      `;
      return Response.json({ ok: true, ticker: updated });
    } catch (err) {
      console.error("[PUT /api/ticker]", err);
      return Response.json({ error: "Error actualizando ticker." }, { status: 500 });
    }
  }

  // 5. Noticias y Eventos (3 slots)
  if (pathname === "/api/noticias" && method === "GET") {
    if (!isDbConfigured()) return dbUnavailableResponse();
    try {
      const db = getDb();
      const rows = await db`
        SELECT n.id_noticia, n.titulo, n.descripcion, n.url_destino,
               n.actualizado_en, r.id_imagen, r.ruta_archivo AS imagen_url, r.texto_alt
        FROM noticias_eventos n
        INNER JOIN recursos_imagen r ON r.id_imagen = n.id_imagen
        ORDER BY n.id_noticia ASC
      `;
      return Response.json({ noticias: rows });
    } catch (err) {
      console.error("[GET /api/noticias]", err);
      return Response.json({ error: "Error consultando noticias." }, { status: 500 });
    }
  }

  const noticiaMatch = pathname.match(/^\/api\/noticias\/(\d+)$/);
  if (noticiaMatch && method === "PUT") {
    const auth = await requireAdmin(req);
    if (!auth.ok) return auth.response;
    if (!isDbConfigured()) return dbUnavailableResponse();

    const slotId = Number(noticiaMatch[1]);
    if (![1, 2, 3].includes(slotId)) {
      return Response.json(
        { error: "Slot de noticia inválido (debe ser 1, 2 o 3)." },
        { status: 400 }
      );
    }

    let titulo = "";
    let descripcion = "";
    let urlDestino = "";
    let textoAlt = "";
    let uploadedFile = null;

    const contentType = (req.headers.get("content-type") || "").toLowerCase();
    if (contentType.includes("multipart/form-data")) {
      try {
        const form = await req.formData();
        titulo = cleanText(form.get("titulo"), 100);
        descripcion = cleanText(form.get("descripcion"), 255);
        urlDestino = cleanText(form.get("url_destino"), 500);
        textoAlt = cleanText(form.get("texto_alt"), 150);
        const maybeFile = form.get("imagen");
        if (maybeFile && typeof maybeFile === "object" && maybeFile.size > 0) {
          uploadedFile = maybeFile;
        }
      } catch {
        return Response.json({ error: "Formulario multipart inválido." }, { status: 400 });
      }
    } else {
      const body = await readJsonBody(req);
      titulo = cleanText(body?.titulo, 100);
      descripcion = cleanText(body?.descripcion, 255);
      urlDestino = cleanText(body?.url_destino, 500);
      textoAlt = cleanText(body?.texto_alt, 150);
    }

    if (!titulo || !descripcion || !urlDestino) {
      return Response.json(
        { error: "Título, descripción y URL destino son obligatorios." },
        { status: 400 }
      );
    }
    if (!isValidUrl(urlDestino)) {
      return Response.json(
        { error: "La URL destino debe iniciar con https://, http:// o /." },
        { status: 400 }
      );
    }

    let newImagePath = null;
    if (uploadedFile) {
      const ext = ALLOWED_IMAGE_MIMES.get(uploadedFile.type);
      if (!ext) {
        return Response.json(
          { error: "Formato de imagen no permitido. Usa JPG, PNG o WebP." },
          { status: 400 }
        );
      }
      if (uploadedFile.size > MAX_IMAGE_BYTES) {
        return Response.json(
          { error: "La imagen excede el tamaño máximo de 5 MB." },
          { status: 400 }
        );
      }

      await mkdir(UPLOADS_DIR, { recursive: true });
      const fileName = `noticia-${slotId}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
      const absPath = path.join(UPLOADS_DIR, fileName);
      await Bun.write(absPath, uploadedFile);
      newImagePath = `/assets/img/uploads/${fileName}`;
    }

    try {
      const db = getDb();
      await db.begin(async (tx) => {
        let imageIdToUse = null;

        if (newImagePath) {
          const alt = textoAlt || titulo;
          await tx`
            INSERT INTO recursos_imagen (ruta_archivo, texto_alt)
            VALUES (${newImagePath}, ${alt})
          `;
          const [imgRow] = await tx`
            SELECT id_imagen FROM recursos_imagen WHERE ruta_archivo = ${newImagePath} LIMIT 1
          `;
          imageIdToUse = imgRow.id_imagen;
        } else {
          const [current] = await tx`
            SELECT id_imagen FROM noticias_eventos WHERE id_noticia = ${slotId} LIMIT 1
          `;
          if (!current) {
            throw new Error("NOT_FOUND");
          }
          imageIdToUse = current.id_imagen;
        }

        await tx`
          UPDATE noticias_eventos
          SET titulo = ${titulo},
              descripcion = ${descripcion},
              url_destino = ${urlDestino},
              id_imagen = ${imageIdToUse},
              actualizado_por = ${auth.user.id}
          WHERE id_noticia = ${slotId}
        `;
      });

      const [updated] = await db`
        SELECT n.id_noticia, n.titulo, n.descripcion, n.url_destino,
               n.actualizado_en, r.id_imagen, r.ruta_archivo AS imagen_url, r.texto_alt
        FROM noticias_eventos n
        INNER JOIN recursos_imagen r ON r.id_imagen = n.id_imagen
        WHERE n.id_noticia = ${slotId}
        LIMIT 1
      `;
      return Response.json({ ok: true, noticia: updated });
    } catch (err) {
      if (err.message === "NOT_FOUND") {
        return Response.json({ error: "Noticia no encontrada." }, { status: 404 });
      }
      console.error(`[PUT /api/noticias/${slotId}]`, err);
      return Response.json({ error: "Error actualizando noticia." }, { status: 500 });
    }
  }

  // 6. Formulario de Contacto (POST público / GET autenticado)
  if (pathname === "/api/contacto" && method === "POST") {
    if (!isDbConfigured()) return dbUnavailableResponse();
    const body = await readJsonBody(req);

    const nombre = cleanText(body?.nombre, 120);
    const email = cleanText(body?.email, 150).toLowerCase();
    const telefono = cleanText(body?.telefono, 30);
    const asunto = cleanText(body?.asunto, 150);
    const mensaje = cleanMultiline(body?.mensaje, 4000);
    const aceptoPolitica = body?.acepto_politica === true || body?.acepto_politica === 1;

    if (!nombre || !email || !telefono || !asunto || !mensaje) {
      return Response.json(
        { error: "Todos los campos del formulario son obligatorios." },
        { status: 400 }
      );
    }
    if (!isValidEmail(email)) {
      return Response.json(
        { error: "El correo electrónico ingresado no es válido." },
        { status: 400 }
      );
    }
    if (!aceptoPolitica) {
      return Response.json(
        { error: "Debes aceptar la Política de Privacidad para enviar tu mensaje." },
        { status: 400 }
      );
    }

    try {
      const db = getDb();
      let insertedId = null;

      await db.begin(async (tx) => {
        const existing = await tx`
          SELECT id_remitente FROM remitentes_contacto WHERE email = ${email} LIMIT 1
        `;

        let idRemitente;
        if (existing[0]) {
          idRemitente = existing[0].id_remitente;
          await tx`
            UPDATE remitentes_contacto
            SET nombre_completo = ${nombre}, telefono = ${telefono}
            WHERE id_remitente = ${idRemitente}
          `;
        } else {
          await tx`
            INSERT INTO remitentes_contacto (nombre_completo, email, telefono)
            VALUES (${nombre}, ${email}, ${telefono})
          `;
          const [created] = await tx`
            SELECT id_remitente FROM remitentes_contacto WHERE email = ${email} LIMIT 1
          `;
          idRemitente = created.id_remitente;
        }

        await tx`
          INSERT INTO mensajes_contacto (id_remitente, asunto, cuerpo_mensaje, acepto_politica)
          VALUES (${idRemitente}, ${asunto}, ${mensaje}, 1)
        `;
        const [msgRow] = await tx`SELECT LAST_INSERT_ID() AS id_mensaje`;
        insertedId = Number(msgRow.id_mensaje);
      });

      return Response.json(
        {
          ok: true,
          id_mensaje: insertedId,
          message: "Mensaje registrado exitosamente. Te responderemos pronto.",
        },
        { status: 201 }
      );
    } catch (err) {
      console.error("[POST /api/contacto]", err);
      return Response.json({ error: "Error guardando mensaje de contacto." }, { status: 500 });
    }
  }

  if (pathname === "/api/contacto" && method === "GET") {
    const auth = await requireAdmin(req);
    if (!auth.ok) return auth.response;
    if (!isDbConfigured()) return dbUnavailableResponse();

    try {
      const db = getDb();
      const rows = await db`
        SELECT m.id_mensaje, r.nombre_completo, r.email, r.telefono,
               m.asunto, m.cuerpo_mensaje, m.acepto_politica, m.fecha_envio
        FROM mensajes_contacto m
        INNER JOIN remitentes_contacto r ON r.id_remitente = m.id_remitente
        ORDER BY m.fecha_envio DESC, m.id_mensaje DESC
      `;
      return Response.json({ mensajes: rows });
    } catch (err) {
      console.error("[GET /api/contacto]", err);
      return Response.json({ error: "Error consultando mensajes de contacto." }, { status: 500 });
    }
  }

  return Response.json({ error: "Endpoint no encontrado." }, { status: 404 });
}
