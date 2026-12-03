-- ============================================================================
-- BAMBÚ VENEZUELA — ESQUEMA RELACIONAL NORMALIZADO HASTA 5FN (MySQL / MariaDB)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS bambu_venezuela_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE bambu_venezuela_db;

-- 1. Entidad de Roles del Sistema (Normalización 3FN/5FN para evitar redundancia textual)
CREATE TABLE IF NOT EXISTS roles (
    id_rol TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- 2. Entidad de Usuarios Administradores (Credenciales desacopladas)
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_rol TINYINT UNSIGNED NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol)
        REFERENCES roles(id_rol) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 3. Entidad de Textos del Banner Ticker Superior
CREATE TABLE IF NOT EXISTS banner_ticker (
    id_ticker INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    etiqueta VARCHAR(40) NOT NULL DEFAULT 'PALABRA DE VIDA',
    contenido_texto VARCHAR(500) NOT NULL,
    es_activo TINYINT(1) NOT NULL DEFAULT 1,
    actualizado_por INT UNSIGNED NOT NULL,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_ticker_usuario FOREIGN KEY (actualizado_por)
        REFERENCES usuarios(id_usuario) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 4. Entidad Atómica de Activos Multimedia (Evita duplicación de rutas de imágenes en 5FN)
CREATE TABLE IF NOT EXISTS recursos_imagen (
    id_imagen INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ruta_archivo VARCHAR(255) NOT NULL UNIQUE,
    texto_alt VARCHAR(150) NOT NULL,
    subido_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 5. Entidad de Subsecciones de Noticias y Eventos (3 slots gestionables)
CREATE TABLE IF NOT EXISTS noticias_eventos (
    id_noticia TINYINT UNSIGNED PRIMARY KEY,
    titulo VARCHAR(100) NOT NULL,
    descripcion VARCHAR(255) NOT NULL,
    url_destino VARCHAR(500) NOT NULL,
    id_imagen INT UNSIGNED NOT NULL,
    actualizado_por INT UNSIGNED NOT NULL,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_slot_noticia CHECK (id_noticia BETWEEN 1 AND 3),
    CONSTRAINT fk_noticia_imagen FOREIGN KEY (id_imagen)
        REFERENCES recursos_imagen(id_imagen) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_noticia_usuario FOREIGN KEY (actualizado_por)
        REFERENCES usuarios(id_usuario) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Entidad de Remitentes de Contacto (Separación 4FN/5FN: un remitente puede enviar múltiples mensajes)
CREATE TABLE IF NOT EXISTS remitentes_contacto (
    id_remitente INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_completo VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    telefono VARCHAR(30) NOT NULL
) ENGINE=InnoDB;

-- 7. Entidad de Mensajes de Contacto (Relación N:1 con remitentes_contacto)
CREATE TABLE IF NOT EXISTS mensajes_contacto (
    id_mensaje INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_remitente INT UNSIGNED NOT NULL,
    asunto VARCHAR(150) NOT NULL,
    cuerpo_mensaje TEXT NOT NULL,
    acepto_politica TINYINT(1) NOT NULL DEFAULT 1,
    fecha_envio TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_politica CHECK (acepto_politica = 1),
    CONSTRAINT fk_mensaje_remitente FOREIGN KEY (id_remitente)
        REFERENCES remitentes_contacto(id_remitente) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Datos Semilla Iniciales de Roles
INSERT IGNORE INTO roles (nombre_rol) VALUES ('ADMINISTRADOR');
