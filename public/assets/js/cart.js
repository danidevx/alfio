/**
 * Controlador global de navegación móvil, notificaciones Toast
 * y Drawer del Carrito de Compras con Checkout hacia WhatsApp (+584165532924).
 */
import { WHATSAPP_NUMBER } from "./data.js";

const STORAGE_KEY = "bambu_cart_v1";

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  updateCartUI();
}

export function addToCart(product, quantity = 1) {
  const qty = Math.max(1, Number(quantity) || 1);
  const cart = loadCart();
  const idx = cart.findIndex((i) => i.id === product.id);
  if (idx >= 0) {
    cart[idx].qty += qty;
  } else {
    cart.push({
      id: product.id,
      title: product.title,
      price: Number(product.price),
      image: product.image,
      qty,
    });
  }
  saveCart(cart);
  showToast(`Agregado al carrito: ${product.title} (${qty})`);
}

export function updateCartQty(id, delta) {
  const cart = loadCart();
  const idx = cart.findIndex((i) => i.id === id);
  if (idx === -1) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) {
    cart.splice(idx, 1);
  }
  saveCart(cart);
}

export function removeFromCart(id) {
  const cart = loadCart().filter((i) => i.id !== id);
  saveCart(cart);
}

export function buildWhatsappUrl(cart) {
  if (!cart.length) return `https://wa.me/${WHATSAPP_NUMBER}`;
  const lines = [
    "¡Hola Bambú Venezuela! Deseo realizar el siguiente pedido:",
    "",
  ];
  let total = 0;
  for (const item of cart) {
    const sub = item.price * item.qty;
    total += sub;
    lines.push(
      `• ${item.title} x${item.qty} ($${item.price.toFixed(2)} c/u) = $${sub.toFixed(2)}`
    );
  }
  lines.push("");
  lines.push(`*Total estimado:* $${total.toFixed(2)}`);
  lines.push("Quedo atento para coordinar el pago y la entrega.");
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function showToast(message) {
  let toast = document.getElementById("global-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "global-toast";
    toast.className = "toast-msg";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(window.__bambuToastTimer);
  window.__bambuToastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function mountCartDrawer() {
  if (document.getElementById("cart-drawer")) return;

  const backdrop = document.createElement("div");
  backdrop.id = "cart-backdrop";
  backdrop.className = "cart-backdrop";

  const drawer = document.createElement("aside");
  drawer.id = "cart-drawer";
  drawer.className = "cart-drawer";
  drawer.setAttribute("aria-label", "Tu Carrito");
  drawer.innerHTML = `
    <div class="cart-drawer-header">
      <h2>Tu Carrito</h2>
      <button type="button" id="cart-close-btn" class="modal-close-btn" aria-label="Cerrar carrito">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
    <div id="cart-items-list" class="cart-items-list"></div>
    <div class="cart-drawer-summary">
      <div class="cart-summary-line">
        <span>Subtotal</span>
        <span id="cart-subtotal-val">$0.00</span>
      </div>
      <div class="cart-summary-total">
        <span>Total:</span>
        <span id="cart-total-val">$0.00</span>
      </div>
      <a id="cart-whatsapp-btn" href="https://wa.me/${WHATSAPP_NUMBER}" target="_blank" rel="noopener noreferrer" class="btn-pill-green whatsapp-checkout-btn">
        <i class="fab fa-whatsapp"></i>
        <span>Enviar pedido a WhatsApp</span>
      </a>
    </div>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  backdrop.addEventListener("click", closeCartDrawer);
  drawer.querySelector("#cart-close-btn").addEventListener("click", closeCartDrawer);

  drawer.querySelector("#cart-items-list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cart-action]");
    if (!btn) return;
    const action = btn.dataset.cartAction;
    const id = btn.dataset.id;
    if (action === "inc") updateCartQty(id, 1);
    if (action === "dec") updateCartQty(id, -1);
    if (action === "rm") removeFromCart(id);
  });

  drawer.querySelector("#cart-whatsapp-btn").addEventListener("click", (e) => {
    const cart = loadCart();
    if (!cart.length) {
      e.preventDefault();
      showToast("Tu carrito está vacío. Agrega un producto primero.");
    }
  });
}

export function openCartDrawer() {
  mountCartDrawer();
  updateCartUI();
  document.getElementById("cart-backdrop").classList.add("open");
  document.getElementById("cart-drawer").classList.add("open");
}

export function closeCartDrawer() {
  document.getElementById("cart-backdrop")?.classList.remove("open");
  document.getElementById("cart-drawer")?.classList.remove("open");
}

export function updateCartUI() {
  const cart = loadCart();
  const totalCount = cart.reduce((acc, item) => acc + item.qty, 0);
  const totalAmount = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  const badge = document.getElementById("cart-count-badge");
  if (badge) {
    badge.textContent = String(totalCount);
    badge.classList.toggle("is-empty", totalCount === 0);
  }

  const listEl = document.getElementById("cart-items-list");
  const subEl = document.getElementById("cart-subtotal-val");
  const totEl = document.getElementById("cart-total-val");
  const waBtn = document.getElementById("cart-whatsapp-btn");

  if (!listEl) return;

  if (!cart.length) {
    listEl.innerHTML = `
      <div class="cart-empty-state">
        <i class="fas fa-shopping-basket" style="font-size: 2.2rem; color: var(--olive); margin-bottom: 10px;"></i>
        <p style="margin:0;">Aún no has agregado productos a tu carrito.</p>
      </div>
    `;
  } else {
    listEl.innerHTML = cart
      .map((item) => {
        const sub = item.price * item.qty;
        return `
          <div class="cart-item-row">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="cart-item-thumb" />
            <div class="cart-item-info">
              <h4 class="cart-item-title">${escapeHtml(item.title)}</h4>
              <div class="cart-item-meta">Cantidad: ${item.qty}</div>
              <div class="cart-item-price-line">
                $${sub.toFixed(2)}
                ${item.qty > 1 ? `<span class="cart-item-price-unit">($${item.price.toFixed(2)} c/u)</span>` : ""}
              </div>
              <div class="cart-item-controls">
                <button type="button" class="cart-mini-btn" data-cart-action="dec" data-id="${escapeHtml(item.id)}" aria-label="Disminuir">-</button>
                <span>${item.qty}</span>
                <button type="button" class="cart-mini-btn" data-cart-action="inc" data-id="${escapeHtml(item.id)}" aria-label="Aumentar">+</button>
                <button type="button" class="cart-remove-btn" data-cart-action="rm" data-id="${escapeHtml(item.id)}">Eliminar</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  if (subEl) subEl.textContent = `$${totalAmount.toFixed(2)}`;
  if (totEl) totEl.textContent = `$${totalAmount.toFixed(2)}`;
  if (waBtn) waBtn.href = buildWhatsappUrl(cart);
}

export function initGlobalShell() {
  mountCartDrawer();
  updateCartUI();

  const trigger = document.getElementById("cart-open-btn");
  if (trigger) {
    trigger.addEventListener("click", openCartDrawer);
  }

  const mobileBtn = document.getElementById("mobile-menu-toggle");
  const nav = document.getElementById("main-nav");
  if (mobileBtn && nav) {
    mobileBtn.addEventListener("click", () => {
      nav.classList.toggle("open");
    });
  }
}

// Auto-inicialización cuando no lo invoca explícitamente otro módulo
if (!window.__bambuShellInitBound) {
  window.__bambuShellInitBound = true;
  document.addEventListener("DOMContentLoaded", initGlobalShell);
}
