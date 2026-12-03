/**
 * Controlador de la Vista Contáctanos (Patrón 4):
 * - Validación client-side y envío transaccional a POST /api/contacto
 * - Pre-llenado de asunto si llega por query string (?asunto=...)
 * - Renderizado automático de la tabla administrativa si existe sesión activa (GET /api/contacto)
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showAlert(type, message) {
  const box = document.getElementById("contact-alert");
  if (!box) return;
  box.className = `alert-banner show ${type}`;
  box.textContent = message;
}

async function loadAdminContactTable() {
  const wrapper = document.getElementById("admin-contacts-wrapper");
  const tbody = document.getElementById("admin-contacts-tbody");
  if (!wrapper || !tbody) return;

  try {
    const authRes = await fetch("/api/auth/me");
    if (!authRes.ok) {
      wrapper.style.display = "none";
      return;
    }

    const res = await fetch("/api/contacto");
    if (!res.ok) {
      wrapper.style.display = "none";
      return;
    }

    const data = await res.json();
    const rows = data?.mensajes || [];
    wrapper.style.display = "block";

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">No hay mensajes registrados aún.</td></tr>`;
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
    wrapper.style.display = "none";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("contact-form");
  const params = new URLSearchParams(window.location.search);
  const asuntoParam = params.get("asunto");
  if (asuntoParam) {
    const asuntoInput = document.getElementById("asunto");
    if (asuntoInput) asuntoInput.value = asuntoParam;
  }

  loadAdminContactTable();

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("contact-submit-btn");

    const payload = {
      nombre: document.getElementById("nombre").value.trim(),
      email: document.getElementById("email").value.trim(),
      telefono: document.getElementById("telefono").value.trim(),
      asunto: document.getElementById("asunto").value.trim(),
      mensaje: document.getElementById("mensaje").value.trim(),
      acepto_politica: document.getElementById("acepto_politica").checked,
    };

    if (!payload.nombre || !payload.email || !payload.telefono || !payload.asunto || !payload.mensaje) {
      showAlert("error", "Por favor completa todos los campos requeridos.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
      showAlert("error", "Ingresa un correo electrónico válido.");
      return;
    }
    if (!payload.acepto_politica) {
      showAlert("error", "Debes aceptar la Política de Privacidad.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Enviando...";

    try {
      const res = await fetch("/api/contacto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showAlert("error", data?.error || "No se pudo enviar el mensaje.");
      } else {
        showAlert("success", data?.message || "Mensaje enviado correctamente.");
        form.reset();
        await loadAdminContactTable();
      }
    } catch {
      showAlert("error", "Error de conexión con el servidor.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Enviar Mensaje";
    }
  });
});
