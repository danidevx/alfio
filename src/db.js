/**
 * Pool de conexión MySQL / MariaDB usando Bun.SQL nativo.
 * Mantiene una única instancia reutilizable configurada desde variables de entorno.
 */

let pool = null;

export function getDbConfig() {
  return {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "bambu_venezuela_db",
  };
}

export function isDbConfigured() {
  const cfg = getDbConfig();
  return Boolean(cfg.user && cfg.database);
}

export function buildMysqlUrl(includeDb = true) {
  const cfg = getDbConfig();
  const user = encodeURIComponent(cfg.user);
  const pass = encodeURIComponent(cfg.password);
  const auth = cfg.password ? `${user}:${pass}` : user;
  const dbPart = includeDb ? `/${encodeURIComponent(cfg.database)}` : "";
  return `mysql://${auth}@${cfg.host}:${cfg.port}${dbPart}`;
}

export function getDb() {
  if (!isDbConfigured()) {
    throw new Error("DB_USER no configurado en .env");
  }
  if (!pool) {
    pool = new Bun.SQL(buildMysqlUrl(true));
  }
  return pool;
}

export async function pingDb() {
  if (!isDbConfigured()) {
    return { ok: false, reason: "DB_USER no configurado en .env" };
  }
  try {
    const db = getDb();
    await db`SELECT 1 AS ok`;
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}
