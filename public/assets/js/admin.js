/**
 * Controlador de Consola Administrativa (/admin):
 * - Login / Logout con cookie HttpOnly JWT
 * - Edición del Banner Ticker Superior (PUT /api/ticker)
 * - Edición de las 3 subsecciones de Noticias y Eventos con subida de imagen (PUT /api/noticias/:id)
 * - Tabla en tiempo real de mensajes de contacto (GET /api/contacto)
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setBanner(elId, type, msg) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.className = `alert-banner show ${type}`;
  el.textContent = msg;
}

async function checkSession() {
  const loginBox = document.getElementById("admin-login-section");
  const dashBox = document.getElementById("admin-dashboard-section");
  const userLabel = document.getElementById("admin-user-label");

  try {
    const res = await fetch("/api/auth/me");
    if (!res.ok) {
      loginBox.style.display = "block";
      dashBox.style.display = "none";
      return false;
    }
    const data = await res.json();
    loginBox.style.display = "none";
    dashBox.style.display = "block";
    if (userLabel) userLabel.textContent = data.user.username;
    await Promise.all([loadTickerForm(), loadNoticiasForms(), loadContactMessages()]);
    return true;
  } catch {
    loginBox.style.display = "block";
    dashBox.style.display = "none";
    return false;
  }
}

async function loadTickerForm() {
  try {
    const res = await fetch("/api/ticker");
    if (!res.ok) return;
    const data = await res.json();
    if (data?.ticker) {
      document.getElementById("ticker-etiqueta").value = data.ticker.etiqueta || "PALABRA DE VIDA";
      document.getElementById("ticker-texto").value = data.ticker.contenido_texto || "";
    }
  } catch {
    // ignore
  }
}

async function loadNoticiasForms() {
  const container = document.getElementById("noticias-admin-grid");
  if (!container) return;

  try {
    const res = await fetch("/api/noticias");
    if (!res.ok) return;
    const data = await res.json();
    const list = data?.noticias || [];

    container.innerHTML = list
      .map(
        (n) => `
        <form class="news-admin-card" data-noticia-id="${n.id_noticia}">
          <h3 style="margin:0 0 10px;color:var(--green-deep);">Subsección #${n.id_noticia}</h3>
          <img src="${escapeHtml(n.imagen_url)}" alt="${escapeHtml(n.texto_alt || n.titulo)}" class="news-admin-preview" id="preview-noticia-${n.id_noticia}" />
          <div class="form-field">
            <label>Título</label>
            <input type="text" name="titulo" class="form-control" value="${escapeHtml(n.titulo)}" maxlength="100" required />
          </div>
          <div class="form-field">
            <label>Descripción corta</label>
            <textarea name="descripcion" class="form-control" style="min-height:70px;" maxlength="255" required>${escapeHtml(n.descripcion)}</textarea>
          </div>
          <div class="form-field">
            <label>URL Destino</label>
            <input type="text" name="url_destino" class="form-control" value="${escapeHtml(n.url_destino)}" maxlength="500" required />
          </div>
          <div class="form-field">
            <label>Cambiar imagen de fondo (opcional)</label>
            <input type="file" name="imagen" accept="image/jpeg,image/png,image/webp" class="form-control" />
          </div>
          <button type="submit" class="btn-pill-green" style="width:100%;">Guardar Subsección #${n.id_noticia}</button>
        </form>
      `
      )
      .join("");
  } catch {
    container.innerHTML = `<p style="color:#b91c1c;">Error cargando noticias.</p>`;
  }
}

async function loadContactMessages() {
  const tbody = document.getElementById("admin-msg-tbody");
  if (!tbody) return;
  try {
    const res = await fetch("/api/contacto");
    if (!res.ok) return;
    const data = await res.json();
    const rows = data?.mensajes || [];
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">No hay mensajes registrados todavía.</td></tr>`;
      return;
    }
    tbody.innerHTML = rows
      .map(
        (m) => `
        <tr>
          <td>#${m.id_mensaje}</td>
          <td><strong>${escapeHtml(m.nombre_completo)}</strong></td>
          <td>${escapeHtml(m.email)}</td>
          <td>${escapeHtml(m.telefono)}</td>
          <td>${escapeHtml(m.asunto)}</td>
          <td>${escapeHtml(m.cuerpo_mensaje)}</td>
          <td>${new Date(m.fecha_envio).toLocaleString("es-VE")}</td>
        </tr>
      `
      )
      .join("");
  } catch {
    tbody.innerHTML = `<tr><td colspan="7" style="color:#b91c1c;">Error consultando mensajes.</td></tr>`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  checkSession();

  // Login
  document.getElementById("admin-login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner("login-alert", "error", data?.error || "Credenciales incorrectas.");
        return;
      }
      document.getElementById("login-alert").className = "alert-banner";
      await checkSession();
    } catch {
      setBanner("login-alert", "error", "Error de red al iniciar sesión.");
    }
  });

  // Logout
  document.getElementById("admin-logout-btn")?.addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await checkSession();
  });

  // Tabs internos del dashboard
  document.getElementById("admin-tabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-admin-tab]");
    if (!btn) return;
    const target = btn.dataset.adminTab;
    document.querySelectorAll("[data-admin-tab]").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll("[data-admin-pane]").forEach((pane) => {
      pane.style.display = pane.dataset.adminPane === target ? "block" : "none";
    });
  });

  // Guardar Ticker
  document.getElementById("ticker-admin-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const etiqueta = document.getElementById("ticker-etiqueta").value.trim();
    const contenido_texto = document.getElementById("ticker-texto").value.trim();

    try {
      const res = await fetch("/api/ticker", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ etiqueta, contenido_texto }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner("dash-alert", "error", data?.error || "Error actualizando ticker.");
      } else {
        setBanner("dash-alert", "success", "Banner Ticker actualizado correctamente.");
      }
    } catch {
      setBanner("dash-alert", "error", "Error de conexión.");
    }
  });

  // Guardar Noticias (delegación con FormData para soporte de subida de imagen)
  document.getElementById("noticias-admin-grid")?.addEventListener("submit", async (e) => {
    const form = e.target.closest("form[data-noticia-id]");
    if (!form) return;
    e.preventDefault();

    const id = form.dataset.noticiaId;
    const formData = new FormData(form);

    try {
      const res = await fetch(`/api/noticias/${id}`, {
        method: "PUT",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner("dash-alert", "error", data?.error || `Error actualizando noticia #${id}.`);
      } else {
        setBanner("dash-alert", "success", `Subsección #${id} actualizada correctamente.`);
        if (data?.noticia?.imagen_url) {
          const preview = document.getElementById(`preview-noticia-${id}`);
          if (preview) preview.src = `${data.noticia.imagen_url}?t=${Date.now()}`;
        }
      }
    } catch {
      setBanner("dash-alert", "error", "Error subiendo noticia.");
    }
  });
});
