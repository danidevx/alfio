# PLAN MAESTRO DE ARQUITECTURA E IMPLEMENTACIÓN DE SOFTWARE: PLATAFORMA WEB Y SISTEMA DE GESTIÓN DE CONTENIDOS — BAMBÚ VENEZUELA

---

## 1. AUDITORÍA INICIAL Y DIAGNÓSTICO DEL ESTADO ACTUAL (PRE-EJECUCIÓN)

Antes de escribir o modificar una sola línea de código fuente, el agente ejecutor deberá realizar un análisis estático y estructural del repositorio actual ubicado en `/home/dani/github/alfio` para establecer la línea base de ingeniería:

1. **Inspección de Topología y Stack Tecnológico Existente:**
   * Listar el árbol de directorios y archivos de configuración (`package.json`, `composer.json`, `requirements.txt`, archivos `.env`, `vite.config.*`, `next.config.*` o estructura Vanilla HTML/CSS/JS/PHP/Node) para determinar el entorno de ejecución, empaquetador y dependencias vigentes.
   * Auditar los activos visuales disponibles en `/run/media/dani/musica/proyectos/alfio` (mediante lectura de metadatos, dimensiones y resolución) para mapear y seleccionar las fotografías idóneas que sustituirán los *placeholders* de los diseños ubicados en `/home/dani/github/alfio/patrones` (`1.0.jpeg` a `4.jpeg`).
   * Verificar la integridad y ruta del isotipo oficial en `/home/dani/github/alfio/logo.jpeg`.
2. **Análisis de Brechas (*Gap Analysis*):**
   * Contrastar los componentes de interfaz existentes contra las vistas de referencia (`1.0` a `4`).
   * Identificar si existe conexión previa a motores de bases de datos MySQL o si debe inicializarse el esquema relacional y la capa de API/Backend desde cero, manteniendo estricta compatibilidad con HTML5, CSS3, JavaScript y el ecosistema ya instalado en el proyecto.
3. **Generación de Hoja de Ruta Delta:**
   * Documentar los archivos a refactorizar, los módulos a crear y las variables de entorno requeridas para la conexión a MySQL y la gestión de sesiones administrativas.

---

## 2. ARQUITECTURA DEL SISTEMA EN TRES CAPAS

El sistema se estructurará bajo una separación estricta de responsabilidades (*Separation of Concerns*) en tres capas desacopladas:

### Capa 1: Presentación y Experiencia de Usuario (Frontend)
* **Tecnologías:** HTML5 semántico, CSS3 moderno (Variables CSS para la paleta corporativa verde bosque `#1B5E20`, oliva `#7E8646` y crema `#F8F9F5`, Flexbox/CSS Grid, animaciones *keyframes* para marquesinas continuas) y JavaScript (ES6+ modular).
* **Navegación Principal (Header Persistente):** Barra superior con el logotipo `/home/dani/github/alfio/logo.jpeg`, cuatro enlaces de enrutamiento (`Inicio`, `Quiénes Somos`, `Servicios`, `Contáctanos`) y el disparador del cajón lateral (*drawer*) del carrito de compras con contador dinámico de ítems.
* **Vista Principal (`Inicio` — Patrones `1.0`, `1.3`, `1.4`, `1.5`):**
  * *Ticker Superior ("Palabra de Vida"):* Marquesina horizontal con desplazamiento continuo e infinito de derecha a izquierda renderizando el texto dinámico almacenado en base de datos.
  * *Hero Carousel Sincronizado:* Carrusel principal de ancho completo sincronizado bidireccionalmente con el submenú central (`Construcciones con bambú`, `Venta de bambú`, `Venta de plantas de bambú`, `Talleres de capacitación`). Al cambiar el *slide* del carrusel o seleccionar una pestaña del submenú, ambos componentes actualizan su estado activo y filtran/renderizan dinámicamente la grilla inferior de ítems.
  * *Feed Social Embebido:* Grilla de 3 tarjetas representando publicaciones sociales de Bambú Venezuela.
  * *Carrusel Continuo "Noticias y Eventos de Bambú Venezuela":* Contenedor de desplazamiento horizontal continuo de derecha a izquierda dividido en 3 subsecciones interactivas (cada una con imagen de fondo, título, descripción corta e hipervínculo `<a>` externo).
  * *Banner CTA Descargable:* Bloque informativo *"Planta Fácil Bambú"* con botón de descarga documental.
  * *Modal de Detalle de Producto (Patrón `1.1`):* Ventana modal superpuesta al hacer clic en cualquier tarjeta de *Venta de plantas de bambú* (o productos del catálogo), mostrando galería interna de imágenes, precio, descripción detallada, especificaciones técnicas (altura, maceta, origen), selector numérico de cantidad (`-` / `+`) y botón `AGREGAR AL CARRITO`.
  * *Drawer del Carrito de Compras y Checkout WhatsApp (Patrón `1.2`):* Panel lateral deslizable que persiste en `localStorage`, calcula subtotales y total general en tiempo real, y posee el botón `Pedir por WhatsApp` / `Enviar pedido a WhatsApp` que serializa el pedido en una URL codificada (`https://wa.me/584165532924?text=...`).
* **Vistas Institucionales Estáticas (`Quiénes Somos` — Patrón `2`, `Servicios` — Patrón `3`):**
  * Maquetación fiel a los diseños: secciones *Nuestra Misión*, *Nuestra Historia*, *Nuestros Valores* (4 tarjetas numeradas) y *Conoce a Nuestro Equipo* en `Quiénes Somos`; grilla 2x2 de tarjetas de servicios (*Paisajismo Sostenible*, *Venta de Bambú de Calidad*, *Instalación y Mantenimiento*, *Consultoría Arquitectónica Verde*) con botones de acción en `Servicios`; y *Footer* corporativo unificado en todas las vistas.
* **Vista de Contacto y Gestión (`Contáctanos` — Patrón `4`):**
  * Formulario público con validación client-side para *Nombre*, *Email*, *Teléfono*, *Asunto*, *Mensaje* y aceptación de *Política de Privacidad*.
  * Tabla administrativa de registros de contacto (visible únicamente bajo sesión autenticada) que lista en tiempo real todos los mensajes captados.
* **Consola Administrativa Autenticada (`/admin` o Modal de Acceso):**
  * Vista de inicio de sesión mediante usuario y contraseña, habilitando los formularios internos CRUD para gestionar: (a) Texto del *Ticker* superior, (b) Las 3 subsecciones de *Noticias y Eventos*, y (c) Visualización/gestión de la tabla de registros del formulario de *Contáctanos*.

### Capa 2: Lógica de Negocio y Controladores (Backend / API REST)
* **Arquitectura de Servicios:** Endpoints RESTful en JSON encargados de la validación de entradas (sanitización contra XSS e inyección SQL mediante sentencias preparadas/parametrizadas), gestión de carga de imágenes locales (almacenando el binario en el servidor y persistiendo su ruta relativa en MySQL) y control de acceso.
* **Seguridad y Autenticación:** Hashing de contraseñas mediante `bcrypt` o `Argon2id`. Gestión de sesiones seguras mediante tokens JWT en cookies `HttpOnly; SameSite=Strict` o sesiones de servidor endurecidas para proteger las rutas de escritura (`POST`, `PUT`, `DELETE`) y la lectura de leads de contacto.
* **Motor de Sincronización UI (Frontend Controller):** Controlador de eventos en JavaScript encargado de mantener el estado único de verdad (*Single Source of Truth*) entre el índice del *Hero Carousel*, la pestaña activa del submenú intermedio y el contenedor de catálogo dinámico, además de gestionar la serialización UTF-8 para la API web de WhatsApp.

### Capa 3: Persistencia Relacional (Base de Datos MySQL — 5FN)
* **Alcance Estricto de Persistencia:** Únicamente se modelarán en MySQL las entidades vinculadas a los formularios requeridos: **Autenticación Administrativa**, **Banner Ticker Superior**, **Subsecciones de Noticias y Eventos**, y **Registros del Formulario de Contacto**. El resto del contenido estático e institucional residirá en estructuras de datos en el frontend.
* **Normalización hasta la Quinta Forma Normal (5FN / PJNF):**
  * **1FN:** Atributos atómicos, sin grupos repetitivos y con clave primaria definida.
  * **2FN:** Eliminación de dependencias parciales; todos los atributos no clave dependen funcionalmente de la totalidad de la clave primaria.
  * **3FN:** Eliminación de dependencias transitivas entre atributos no clave.
  * **FNBC (BCNF):** Todo determinante es una clave candidata.
  * **4FN:** Eliminación de dependencias multivaluadas no triviales (ej. separación de teléfonos o estados si hubiera múltiples, o descomposición de relaciones independientes).
  * **5FN:** Eliminación de dependencias de unión (*Join Dependencies*); cada tabla representa una entidad atómica indivisible que no puede descomponerse en proyecciones más pequeñas sin pérdida de información al recombinarse mediante `JOIN`.

---

## 3. REQUERIMIENTOS FUNCIONALES (RF)

| Código | Módulo | Especificación Funcional |
| :--- | :--- | :--- |
| **RF-01** | Navegación Global | El sistema debe proveer un menú navegacional persistente con 4 rutas (`Inicio`, `Quiénes Somos`, `Servicios`, `Contáctanos`), el logotipo oficial y el acceso al carrito de compras. |
| **RF-02** | Ticker Dinámico Superior | Sobre el carrusel principal de `Inicio` debe renderizarse una franja con desplazamiento continuo de derecha a izquierda mostrando un texto configurable mediante formulario administrativo. |
| **RF-03** | Sincronización Carrusel-Submenú | Al navegar en el *Hero Carousel* superior o hacer clic en cualquiera de las 4 opciones del submenú medio (`Construcciones con bambú`, `Venta de bambú`, `Venta de plantas de bambú`, `Talleres de capacitación`), ambos controles deben sincronizarse simultáneamente y actualizar el catálogo inferior. |
| **RF-04** | Modal de Producto | Al hacer clic sobre un ítem en la sección *Venta de plantas de bambú*, debe desplegarse un modal con detalles, especificaciones técnicas, selector de cantidad y botón de adición al carrito. |
| **RF-05** | Carrito y Checkout WhatsApp | El carrito debe acumular productos, calcular subtotales y totales, y generar un enlace directo hacia WhatsApp (`+584165532924`) con el desglose estructurado del pedido al pulsar el botón de envío. |
| **RF-06** | Banner Noticias y Eventos | La sección *Noticias y Eventos de Bambú Venezuela* debe desplazarse continuamente de derecha a izquierda mostrando 3 subsecciones clicables (hipervínculos), cada una editable vía formulario (título, descripción, imagen de fondo y URL destino). |
| **RF-07** | Vistas Institucionales | Las páginas `Quiénes Somos` y `Servicios` deben replicar fielmente la estructura visual, tipografía y componentes de los patrones `2.jpeg` y `3.jpeg` respectivamente. |
| **RF-08** | Formulario y Tabla de Contacto | La página `Contáctanos` debe capturar *Nombre*, *Email*, *Teléfono*, *Asunto*, *Mensaje* y *Aceptación de Privacidad* en MySQL, y renderizar dichos registros en una tabla administrativa. |
| **RF-09** | Autenticación Administrativa | El sistema debe validar credenciales (usuario y contraseña) para restringir el acceso a los formularios internos de edición del ticker, noticias/eventos y visualización de la tabla de contactos. |

---

## 4. DISEÑO DE BASE DE DATOS RELACIONAL (MYSQL — 5FN)

El modelo se descompone en entidades atómicas para garantizar la **Quinta Forma Normal (5FN)**, evitando anomalías de inserción, actualización o borrado, y separando catálogos de valores, credenciales e historial de registros:

```sql
CREATE DATABASE IF NOT EXISTS bambu_venezuela_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE bambu_venezuela_db;

-- 1. Entidad de Roles del Sistema (Normalización 3FN/5FN para evitar redundancia textual)
CREATE TABLE roles (
    id_rol TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- 2. Entidad de Usuarios Administradores (Credenciales desacopladas)
CREATE TABLE usuarios (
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
CREATE TABLE banner_ticker (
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
CREATE TABLE recursos_imagen (
    id_imagen INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ruta_archivo VARCHAR(255) NOT NULL UNIQUE,
    texto_alt VARCHAR(150) NOT NULL,
    subido_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 5. Entidad de Subsecciones de Noticias y Eventos (3 slots gestionables)
CREATE TABLE noticias_eventos (
    id_noticia TINYINT UNSIGNED PRIMARY KEY, -- Valores restringidos a 1, 2, 3 (las 3 subsecciones)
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
CREATE TABLE remitentes_contacto (
    id_remitente INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_completo VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    telefono VARCHAR(30) NOT NULL
) ENGINE=InnoDB;

-- 7. Entidad de Mensajes de Contacto (Relación N:1 con remitentes_contacto)
CREATE TABLE mensajes_contacto (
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

-- Datos Semilla Iniciales
INSERT INTO roles (nombre_rol) VALUES ('ADMINISTRADOR');
```

### Justificación de Cardinalidad y 5FN:
* **`roles` (1) $\rightarrow$ (N) `usuarios`:** Un rol administrativo puede pertenecer a uno o varios usuarios; cada usuario posee exactamente un rol.
* **`usuarios` (1) $\rightarrow$ (N) `banner_ticker` y `noticias_eventos`:** Trazabilidad de auditoría sobre qué administrador modificó el contenido.
* **`recursos_imagen` (1) $\rightarrow$ (N) `noticias_eventos`:** Desacopla el almacenamiento físico del archivo respecto a los metadatos de la noticia, eliminando dependencias de unión redundantes.
* **`remitentes_contacto` (1) $\rightarrow$ (N) `mensajes_contacto`:** Evita repetir `nombre_completo` y `telefono` si el mismo `email` envía múltiples consultas, cumpliendo estrictamente con 3FN, FNBC, 4FN y 5FN.

---

## 5. PLAN DE EJECUCIÓN POR FASES

### Fase 1: Auditoría, Curaduría de Activos y Preparación del Entorno
* **Acciones:**
  1. Ejecutar inventario técnico en `/home/dani/github/alfio` y verificar el stack existente.
  2. Copiar `/home/dani/github/alfio/logo.jpeg` al directorio público de activos (`public/assets/img/logo.jpeg`).
  3. Inspeccionar el banco de imágenes en `/run/media/dani/musica/proyectos/alfio`, seleccionar las fotografías de mayor nitidez y relación de aspecto acorde a cada contenedor de los patrones `/home/dani/github/alfio/patrones/*.jpeg`, y copiarlas optimizadas a `public/assets/img/catalogo/` y `public/assets/img/noticias/`.
  4. Desplegar el esquema `bambu_venezuela_db` en MySQL y crear el usuario administrador inicial con contraseña encriptada.

### Fase 2: Implementación de la Capa de Datos y Backend API
* **Acciones:**
  1. Configurar el pool de conexiones a MySQL mediante variables de entorno (`.env`).
  2. Desarrollar los endpoints RESTful:
     * `POST /api/auth/login` y `POST /api/auth/logout` (verificación de hash y emisión de sesión/cookie).
     * `GET /api/ticker` y `PUT /api/ticker` (lectura pública y actualización autenticada).
     * `GET /api/noticias` y `PUT /api/noticias/:id` (lectura pública y actualización autenticada con soporte `multipart/form-data` para la imagen de fondo).
     * `POST /api/contacto` (inserción transaccional en `remitentes_contacto` y `mensajes_contacto`) y `GET /api/contacto` (consulta autenticada mediante `INNER JOIN` para poblar la tabla administrativa).

### Fase 3: Maquetación Frontend Fiel a los Patrones Visuales
* **Acciones:**
  1. Implementar el sistema de diseño global (variables CSS, tipografía *sans-serif* geométrica, botones redondeados tipo píldora `#1B5E20` y `#8C914B`, bordes suaves `border-radius: 16px`).
  2. Construir el *Header* y *Footer* reutilizables en todas las vistas.
  3. Maquetar la vista `Inicio` (`1.0`, `1.3`, `1.4`, `1.5`): ticker superior, carrusel hero, tarjetas sociales, carrusel continuo de 3 subsecciones de noticias, banner CTA y cuadrícula dinámica de 4 categorías.
  4. Maquetar las vistas `Quiénes Somos` (`2.jpeg`), `Servicios` (`3.jpeg`) y `Contáctanos` (`4.jpeg`).

### Fase 4: Lógica Interactiva, Carrito WhatsApp y Panel de Gestión
* **Acciones:**
  1. Programar la máquina de estados en JavaScript que sincroniza bidireccionalmente el índice del *Hero Carousel* con el submenú de 4 pestañas (`Construcciones con bambú`, `Venta de bambú`, `Venta de plantas de bambú`, `Talleres de capacitación`).
  2. Implementar el modal de detalle de producto (`1.1.jpeg`) y el *drawer* del carrito (`1.2.jpeg`) con persistencia en `localStorage` y formateo del mensaje hacia `https://wa.me/584165532924`.
  3. Integrar la interfaz de Login y los formularios internos conectados a los endpoints de la Fase 2, incluyendo la tabla de visualización de mensajes en `Contáctanos`.

---

## 6. PROTOCOLO DE PRUEBAS Y CRITERIOS DE ACEPTACIÓN (QA)

El agente ejecutor deberá validar cada caso de prueba antes de dar por concluida la implementación:

1. **Test de Integridad Relacional y 5FN (`QA-DB-01`):**
   * Verificar mediante `SHOW CREATE TABLE` y consultas `EXPLAIN` que las 7 tablas existen en `bambu_venezuela_db`, que las claves foráneas rechazan inserciones huérfanas y que enviar dos mensajes desde el mismo correo electrónico crea un único registro en `remitentes_contacto` y dos registros vinculados en `mensajes_contacto`.
2. **Test de Sincronización Carrusel-Submenú (`QA-UI-01`):**
   * Al pulsar la flecha siguiente en el carrusel principal (ej. pasando de *Construcciones con bambú* a *Venta de bambú*), la píldora activa del submenú intermedio debe desplazarse automáticamente a *Venta de bambú* y renderizar las 6 tarjetas correspondientes al patrón `1.4.jpeg`, y viceversa.
3. **Test de Marquesinas Continuas (`QA-UI-02`):**
   * Comprobar que tanto el banner superior (*Palabra de Vida*) como el bloque *Noticias y Eventos de Bambú Venezuela* ejecutan una traslación fluida de derecha a izquierda sin saltos bruscos, pausándose opcionalmente al hacer *hover* para permitir el clic en los hipervínculos de cada subsección.
4. **Test E2E de Modal y Checkout WhatsApp (`QA-ECOM-01`):**
   * Seleccionar una planta en *Venta de plantas de bambú*, abrir el modal (`1.1.jpeg`), incrementar la cantidad a `2`, añadir al carrito, abrir el panel lateral (`1.2.jpeg`), verificar que el cálculo `Subtotal` y `Total` sea exacto y confirmar que el botón `Enviar pedido a WhatsApp` abre `https://wa.me/584165532924` con el detalle legible de los productos, cantidades y monto total.
5. **Test de Seguridad y Flujo CRUD Administrativo (`QA-SEC-01`):**
   * Intentar realizar peticiones `PUT /api/ticker`, `PUT /api/noticias/1` y `GET /api/contacto` sin token de sesión: el servidor debe responder `HTTP 401 Unauthorized`.
   * Iniciar sesión con credenciales válidas, actualizar el texto del ticker y una tarjeta de noticias (incluyendo subida de imagen), recargar `Inicio` y verificar la actualización inmediata en el DOM.
6. **Test de Captura y Tabla en Contáctanos (`QA-FORM-01`):**
   * Enviar un mensaje desde el formulario público de `Contáctanos` (`4.jpeg`), iniciar sesión como administrador y comprobar que la fila recién insertada aparece en la tabla de registros con todos sus campos íntegros.