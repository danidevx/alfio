/**
 * Suite de verificación automatizada para el Plan Maestro de Bambú Venezuela:
 * - Rutas estáticas y documentos descargables
 * - Guardias de seguridad HTTP 401 sin autenticación (QA-SEC-01)
 * - Si .env + MariaDB están activos, valida QA-DB-01, QA-SEC-01 CRUD y QA-FORM-01
 *
 * Uso: bun run tests/qa-verify.js
 */
import assert from "node:assert/strict";
import { pingDb, getDb } from "../src/db.js";

const PORT = 3457;
const BASE = `http://127.0.0.1:${PORT}`;

const serverProc = Bun.spawn(["bun", "run", "src/server.js"], {
  env: { ...process.env, PORT: String(PORT) },
  stdout: "pipe",
  stderr: "pipe",
});

async function waitForServer() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      await Bun.sleep(100);
    }
  }
  throw new Error("El servidor no respondió a tiempo");
}

try {
  const health = await waitForServer();
  console.log("🟢 Servidor HTTP activo:", health);

  // 1. Verificar rutas estáticas y activos críticos
  const staticPaths = [
    "/",
    "/quienes-somos.html",
    "/servicios.html",
    "/contacto.html",
    "/admin.html",
    "/redes.html",
    "/assets/css/styles.css",
    "/assets/js/data.js",
    "/assets/js/cart.js",
    "/assets/js/home.js",
    "/assets/js/contacto.js",
    "/assets/js/admin.js",
    "/assets/img/logo.jpeg",
    "/assets/docs/planta-facil-bambu-2022.docx",
  ];

  for (const p of staticPaths) {
    const res = await fetch(`${BASE}${p}`);
    assert.equal(res.status, 200, `Ruta ${p} debe responder 200`);
  }
  console.log(`✅ [PASS] ${staticPaths.length} rutas estáticas y activos devuelven HTTP 200.`);

  // 2. Verificar protección 401 sin sesión (QA-SEC-01)
  const unauthTicker = await fetch(`${BASE}/api/ticker`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ etiqueta: "X", contenido_texto: "Y" }),
  });
  assert.equal(unauthTicker.status, 401, "PUT /api/ticker sin sesión debe responder 401");

  const unauthNoticia = await fetch(`${BASE}/api/noticias/1`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ titulo: "X", descripcion: "Y", url_destino: "/" }),
  });
  assert.equal(unauthNoticia.status, 401, "PUT /api/noticias/1 sin sesión debe responder 401");

  const unauthContacto = await fetch(`${BASE}/api/contacto`);
  assert.equal(unauthContacto.status, 401, "GET /api/contacto sin sesión debe responder 401");

  console.log("✅ [PASS] QA-SEC-01 (401 Unauthorized sin sesión) verificado en /api/ticker, /api/noticias/1 y /api/contacto.");

  // 3. Si la DB está conectada, ejecutar pruebas en vivo de BD, CRUD y Formulario
  const dbStatus = await pingDb();
  if (!dbStatus.ok) {
    console.log(`⚠️ [SKIP DB] Base de datos no conectada aún (${dbStatus.reason}). Configura .env y ejecuta 'bun run db:init' para completar QA-DB-01 y QA-FORM-01.`);
  } else {
    const db = getDb();
    const tables = await db`SHOW TABLES`;
    assert.ok(tables.length >= 7, `Se esperaban 7 tablas 5FN, encontradas: ${tables.length}`);
    console.log(`✅ [PASS] QA-DB-01: ${tables.length} tablas presentes en bambu_venezuela_db.`);

    // Login con credenciales de .env
    const adminUser = process.env.ADMIN_USER || "admin";
    const adminPass = process.env.ADMIN_PASSWORD || "";
    const loginRes = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: adminUser, password: adminPass }),
    });
    assert.equal(loginRes.status, 200, "Login administrativo debe responder 200");
    const cookieHeader = loginRes.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookieHeader, "Debe emitir cookie de sesión HttpOnly");
    console.log("✅ [PASS] Login administrativo y cookie HttpOnly verificados.");

    // QA-FORM-01 & 5FN (dos mensajes del mismo correo -> 1 remitente, 2 mensajes)
    const testEmail = `qa_${Date.now()}@bambuvzla.test`;
    for (let i = 1; i <= 2; i++) {
      const cRes = await fetch(`${BASE}/api/contacto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: "Usuario Prueba QA",
          email: testEmail,
          telefono: "04165532924",
          asunto: `Prueba QA #${i}`,
          mensaje: `Mensaje de prueba automatizada #${i}`,
          acepto_politica: true,
        }),
      });
      assert.equal(cRes.status, 201, `POST /api/contacto #${i} debe responder 201`);
    }

    const remitentes = await db`SELECT id_remitente FROM remitentes_contacto WHERE email = ${testEmail}`;
    assert.equal(remitentes.length, 1, "5FN: mismo correo debe crear exactamente 1 registro en remitentes_contacto");
    const msgs = await db`SELECT id_mensaje FROM mensajes_contacto WHERE id_remitente = ${remitentes[0].id_remitente}`;
    assert.equal(msgs.length, 2, "5FN: deben existir 2 mensajes vinculados en mensajes_contacto");

    const getContact = await fetch(`${BASE}/api/contacto`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(getContact.status, 200, "GET /api/contacto autenticado debe responder 200");
    const contactJson = await getContact.json();
    assert.ok(contactJson.mensajes.some((m) => m.email === testEmail), "Tabla administrativa debe incluir el mensaje enviado");

    // Limpiar registros sintéticos de prueba
    await db`DELETE FROM mensajes_contacto WHERE id_remitente = ${remitentes[0].id_remitente}`;
    await db`DELETE FROM remitentes_contacto WHERE id_remitente = ${remitentes[0].id_remitente}`;

    console.log("✅ [PASS] QA-DB-01 (5FN remitentes/mensajes) y QA-FORM-01 verificados y limpiados.");
  }
} finally {
  serverProc.kill();
}
