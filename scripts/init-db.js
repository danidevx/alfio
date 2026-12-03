/**
 * Script de inicialización de Base de Datos (Fase 1.4).
 * Crea el esquema 5FN en MySQL/MariaDB y siembra el usuario administrador,
 * el texto inicial del Ticker y las 3 subsecciones de Noticias y Eventos.
 *
 * Uso: bun run scripts/init-db.js
 */
import path from "path";
import { buildMysqlUrl, getDbConfig, isDbConfigured } from "../src/db.js";
import { hashPassword } from "../src/auth.js";

const ROOT_DIR = path.resolve(import.meta.dir, "..");

async function main() {
  if (!isDbConfigured()) {
    console.error("❌ Falta configurar DB_USER y DB_NAME en .env (puedes copiar .env.example a .env).");
    process.exit(1);
  }

  const cfg = getDbConfig();
  const adminUser = (process.env.ADMIN_USER || "admin").trim();
  const adminPass = process.env.ADMIN_PASSWORD || "";

  if (!adminPass) {
    console.error("❌ Define ADMIN_PASSWORD en .env antes de inicializar.");
    process.exit(1);
  }

  console.log(`🔌 Conectando a MySQL/MariaDB en ${cfg.host}:${cfg.port}...`);
  const pwHash = await hashPassword(adminPass);

  // 1. Conectar sin seleccionar base de datos para asegurar CREATE DATABASE
  const bootstrapDb = new Bun.SQL(buildMysqlUrl(false));
  try {
    await bootstrapDb.unsafe(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database.replace(/`/g, "")}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await bootstrapDb.close();
  }

  // 2. Conectar a la base de datos objetivo y ejecutar DDL 5FN
  const db = new Bun.SQL(buildMysqlUrl(true));
  try {
    const schemaPath = path.join(ROOT_DIR, "database", "schema.sql");
    const rawSql = await Bun.file(schemaPath).text();

    // Omitir CREATE DATABASE / USE ya ejecutados y dividir sentencias limpiamente
    const statements = rawSql
      .split(";")
      .map((s) => s.trim())
      .filter(
        (s) =>
          s.length > 0 &&
          !s.toUpperCase().startsWith("CREATE DATABASE") &&
          !s.toUpperCase().startsWith("USE ")
      );

    for (const stmt of statements) {
      await db.unsafe(stmt);
    }
    console.log("📐 Esquema DDL 5FN verificado.");

    // 3. Sembrar Rol ADMINISTRADOR y Usuario Admin con Argon2id
    await db`INSERT IGNORE INTO roles (nombre_rol) VALUES ('ADMINISTRADOR')`;
    const [role] = await db`SELECT id_rol FROM roles WHERE nombre_rol = 'ADMINISTRADOR' LIMIT 1`;

    const existingAdmin = await db`SELECT id_usuario FROM usuarios WHERE username = ${adminUser} LIMIT 1`;
    let adminId;

    if (existingAdmin[0]) {
      adminId = existingAdmin[0].id_usuario;
      await db`
        UPDATE usuarios SET password_hash = ${pwHash}, activo = 1, id_rol = ${role.id_rol}
        WHERE id_usuario = ${adminId}
      `;
    } else {
      await db`
        INSERT INTO usuarios (id_rol, username, password_hash, activo)
        VALUES (${role.id_rol}, ${adminUser}, ${pwHash}, 1)
      `;
      const [created] = await db`SELECT id_usuario FROM usuarios WHERE username = ${adminUser} LIMIT 1`;
      adminId = created.id_usuario;
    }

    // 4. Sembrar Ticker Inicial si no existe ninguno activo
    const existingTicker = await db`SELECT id_ticker FROM banner_ticker WHERE es_activo = 1 LIMIT 1`;
    if (!existingTicker[0]) {
      await db`
        INSERT INTO banner_ticker (etiqueta, contenido_texto, es_activo, actualizado_por)
        VALUES (
          'PALABRA DE VIDA',
          '"PORQUE TODA CASA TIENE SU CONSTRUCTOR, PERO EL CONSTRUCTOR DE TODO ES DIOS." - HEBREOS 3:4  •  BIENVENIDOS A BAMBÚ VENEZUELA: CONSTRUCCIÓN SOSTENIBLE Y CULTIVO DE BAMBÚ',
          1,
          ${adminId}
        )
      `;
    }

    // 5. Sembrar Activos de Imagen y las 3 Subsecciones de Noticias y Eventos
    const defaultNoticias = [
      {
        id: 1,
        titulo: "PRÓXIMO CURSO",
        descripcion: "Aprende a construir con bambú, ¡inscríbete hoy!",
        url_destino: "/contacto.html?asunto=Inscripción+Próximo+Curso+de+Bambú",
        ruta: "/assets/img/noticias/noticia-1.jpg",
        alt: "Participantes en taller práctico de construcción con bambú",
      },
      {
        id: 2,
        titulo: "BAMBÚ EN EL MUNDO",
        descripcion: "La revolución sostenible del bambú en el mundo",
        url_destino: "/servicios.html",
        ruta: "/assets/img/noticias/noticia-2.jpg",
        alt: "Domo geodésico sostenible construido con bambú",
      },
      {
        id: 3,
        titulo: "BAMBÚ NACIONAL",
        descripcion: "Impulsando el cultivo de bambú a nivel nacional",
        url_destino: "/quienes-somos.html",
        ruta: "/assets/img/noticias/noticia-3.jpg",
        alt: "Plantación de bambú en Venezuela",
      },
    ];

    for (const n of defaultNoticias) {
      await db`
        INSERT IGNORE INTO recursos_imagen (ruta_archivo, texto_alt)
        VALUES (${n.ruta}, ${n.alt})
      `;
      const [img] = await db`
        SELECT id_imagen FROM recursos_imagen WHERE ruta_archivo = ${n.ruta} LIMIT 1
      `;

      await db`
        INSERT IGNORE INTO noticias_eventos (
          id_noticia, titulo, descripcion, url_destino, id_imagen, actualizado_por
        ) VALUES (
          ${n.id}, ${n.titulo}, ${n.descripcion}, ${n.url_destino}, ${img.id_imagen}, ${adminId}
        )
      `;
    }

    console.log("✅ Base de datos bambu_venezuela_db (5FN) inicializada y sembrada con éxito.");
    console.log(`👤 Administrador listo: ${adminUser}`);
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error("❌ Error inicializando base de datos:", err);
  process.exit(1);
});
