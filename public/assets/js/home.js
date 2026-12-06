/**
 * Controlador de la Vista Principal (Inicio):
 * - Carga dinámica del Ticker superior (GET /api/ticker)
 * - Carga dinámica de las 3 subsecciones de Noticias y Eventos (GET /api/noticias)
 * - Máquina de estados bidireccional entre Hero Carousel, Submenú Central y Grilla
 * - Modal de Detalle de Producto (Patrón 1.1) conectado al Carrito
 */
import { CATEGORIES, FALLBACK_NOTICIAS, FALLBACK_TICKER, SOCIAL_REELS } from "./data.js";
import { addToCart, openCartDrawer } from "./cart.js";

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const state = {
  activeCategoryIndex: 0,
  modalProduct: null,
  modalGalleryIndex: 0,
  modalQty: 1,
};

function resolveInitialCategory() {
  const params = new URLSearchParams(window.location.search);
  const catParam = params.get("categoria");
  if (!catParam) return 0;
  const idx = CATEGORIES.findIndex((c) => c.id === catParam);
  return idx >= 0 ? idx : 0;
}

async function loadTicker() {
  const badgeEl = document.getElementById("ticker-badge");
  const trackEl = document.getElementById("ticker-track");
  if (!badgeEl || !trackEl) return;

  let ticker = FALLBACK_TICKER;
  try {
    const res = await fetch("/api/ticker");
    if (res.ok) {
      const data = await res.json();
      if (data?.ticker?.contenido_texto) {
        ticker = data.ticker;
      }
    }
  } catch {
    // Usar fallback si API/DB no está disponible aún
  }

  badgeEl.textContent = ticker.etiqueta || "PALABRA DE VIDA";
  const safeText = escapeHtml(ticker.contenido_texto);
  trackEl.innerHTML = `
    <span class="ticker-item">${safeText}</span>
    <span class="ticker-item" aria-hidden="true">${safeText}</span>
  `;
}

const NEWS_ICONS = ["fa-calendar-alt", "fa-globe-americas", "fa-map-marked-alt"];

async function loadNoticias() {
  const trackEl = document.getElementById("news-marquee-track");
  if (!trackEl) return;

  let noticias = FALLBACK_NOTICIAS;
  try {
    const res = await fetch("/api/noticias");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.noticias) && data.noticias.length > 0) {
        noticias = data.noticias;
      }
    }
  } catch {
    // Fallback estático
  }

  const renderCard = (n, idx) => {
    const icon = NEWS_ICONS[idx % NEWS_ICONS.length];
    const isExternal = /^https?:\/\//i.test(n.url_destino);
    const targetAttrs = isExternal ? 'target="_blank" rel="noopener noreferrer"' : "";
    return `
      <a href="${escapeHtml(n.url_destino)}" ${targetAttrs} class="news-slot-card">
        <img src="${escapeHtml(n.imagen_url)}" alt="${escapeHtml(n.texto_alt || n.titulo)}" class="news-slot-bg" />
        <div class="news-slot-scrim"></div>
        <div class="news-slot-icon"><i class="fas ${icon}"></i></div>
        <div class="news-slot-content">
          <h3>${escapeHtml(n.titulo)}</h3>
          <p>${escapeHtml(n.descripcion)}</p>
        </div>
      </a>
    `;
  };

  // Duplicar pista para desplazamiento continuo sin saltos (QA-UI-02)
  const cardsHtml = noticias.map(renderCard).join("");
  trackEl.innerHTML = cardsHtml + cardsHtml;
}

function renderHeroAndTabs() {
  const slidesEl = document.getElementById("hero-slides");
  const dotsEl = document.getElementById("hero-dots");
  const tabsEl = document.getElementById("category-tabs-bar");
  if (!slidesEl || !dotsEl || !tabsEl) return;

  slidesEl.innerHTML = CATEGORIES.map(
    (cat, idx) => `
      <div class="hero-slide ${idx === state.activeCategoryIndex ? "active" : ""}" data-slide-index="${idx}">
        <img src="${escapeHtml(cat.heroImage)}" alt="${escapeHtml(cat.heroTitle)}" />
        <div class="hero-overlay">
          <h1>${escapeHtml(cat.heroTitle)}</h1>
          <p>${escapeHtml(cat.heroSubtitle)}</p>
        </div>
      </div>
    `
  ).join("");

  dotsEl.innerHTML = CATEGORIES.map(
    (cat, idx) => `
      <button type="button" class="hero-dot ${idx === state.activeCategoryIndex ? "active" : ""}" data-dot-index="${idx}" aria-label="Ir a ${escapeHtml(cat.tabLabel)}"></button>
    `
  ).join("");

  tabsEl.innerHTML = CATEGORIES.map(
    (cat, idx) => `
      <button type="button" class="category-tab-btn ${idx === state.activeCategoryIndex ? "active" : ""}" data-tab-index="${idx}">
        ${escapeHtml(cat.tabLabel)}
      </button>
    `
  ).join("");
}

function renderCatalogGrid() {
  const gridEl = document.getElementById("catalog-grid");
  if (!gridEl) return;

  const category = CATEGORIES[state.activeCategoryIndex];
  const isWorkshop = category.id === "talleres";
  const isClickableCard = true;

  gridEl.innerHTML = category.items
    .map((item) => {
      const btnClass = "btn-pill-green";
      const priceHtml =
        typeof item.price === "number"
          ? `<span class="catalog-price">$${item.price.toFixed(2)}</span>`
          : "";
      const footerClass = priceHtml ? "catalog-card-footer" : "catalog-card-footer end-only";

      return `
        <article class="catalog-card ${isWorkshop ? "is-workshop" : ""} ${isClickableCard ? "is-clickable" : ""}" data-item-id="${escapeHtml(item.id)}">
          <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="catalog-card-img" />
          <h3 class="catalog-card-title">${escapeHtml(item.title)}</h3>
          <p class="catalog-card-desc">${escapeHtml(item.description)}</p>
          <div class="${footerClass}">
            ${priceHtml}
            <button type="button" class="${btnClass} catalog-card-btn" data-action="${escapeHtml(category.buttonType)}" data-item-id="${escapeHtml(item.id)}">
              ${escapeHtml(item.buttonLabel)}
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

function setActiveCategory(newIndex) {
  const total = CATEGORIES.length;
  state.activeCategoryIndex = ((newIndex % total) + total) % total;

  document.querySelectorAll(".hero-slide").forEach((el, idx) => {
    el.classList.toggle("active", idx === state.activeCategoryIndex);
  });
  document.querySelectorAll(".hero-dot").forEach((el, idx) => {
    el.classList.toggle("active", idx === state.activeCategoryIndex);
  });
  document.querySelectorAll(".category-tab-btn").forEach((el, idx) => {
    el.classList.toggle("active", idx === state.activeCategoryIndex);
  });

  renderCatalogGrid();
}

function openDetailModal(item, isProject = false) {
  state.modalProduct = item;
  state.modalGalleryIndex = 0;
  state.modalQty = 1;

  const modalBackdrop = document.getElementById("product-modal-backdrop");
  if (!modalBackdrop) return;

  const priceEl = document.getElementById("modal-detail-price");
  const stepperEl = modalBackdrop.querySelector(".qty-stepper");
  const addBtnEl = document.getElementById("modal-add-cart-btn");

  document.getElementById("modal-top-title").textContent = item.title;
  document.getElementById("modal-detail-title").textContent = item.title;
  document.getElementById("modal-detail-desc").textContent =
    (isProject && item.extendedDescription) ? item.extendedDescription : item.description;

  if (isProject) {
    if (priceEl) priceEl.style.display = "none";
    if (stepperEl) stepperEl.style.display = "none";
    if (addBtnEl) addBtnEl.style.display = "none";

    const specsList = item.specsList || [];
    document.getElementById("modal-specs-list").innerHTML = specsList
      .map((s) => `<li><strong>${escapeHtml(s.label)}:</strong> ${escapeHtml(s.value)}</li>`)
      .join("");
  } else {
    if (priceEl) {
      priceEl.style.display = "";
      priceEl.textContent = `$${Number(item.price).toFixed(2)}`;
    }
    if (stepperEl) stepperEl.style.display = "";
    if (addBtnEl) addBtnEl.style.display = "";

    const specs = item.specs || {
      altura: "Consultar disponibilidad",
      maceta: "Empaque estándar Bambú Venezuela",
      origen: "Vivero Bambú Venezuela",
    };
    document.getElementById("modal-specs-list").innerHTML = `
      <li><strong>Altura aproximada:</strong> ${escapeHtml(specs.altura)}</li>
      <li><strong>Presentación / Maceta:</strong> ${escapeHtml(specs.maceta)}</li>
      <li><strong>Origen:</strong> ${escapeHtml(specs.origen)}</li>
    `;
  }

  document.getElementById("modal-qty-val").textContent = "1";
  renderModalGallery();
  modalBackdrop.classList.add("open");
}

function renderModalGallery() {
  const product = state.modalProduct;
  if (!product) return;
  const images = product.gallery?.length ? product.gallery : [product.image];
  const idx = ((state.modalGalleryIndex % images.length) + images.length) % images.length;
  state.modalGalleryIndex = idx;

  const imgEl = document.getElementById("modal-gallery-img");
  const dotsEl = document.getElementById("modal-gallery-dots");
  imgEl.src = images[idx];
  imgEl.alt = `${product.title} - Vista ${idx + 1}`;

  dotsEl.innerHTML = images
    .map(
      (_, i) => `
        <button type="button" class="modal-gallery-dot ${i === idx ? "active" : ""}" data-modal-dot="${i}" aria-label="Imagen ${i + 1}"></button>
      `
    )
    .join("");
}

function closeProductModal() {
  document.getElementById("product-modal-backdrop")?.classList.remove("open");
  state.modalProduct = null;
}

function bindEvents() {
  document.getElementById("hero-prev-btn")?.addEventListener("click", () => {
    setActiveCategory(state.activeCategoryIndex - 1);
  });
  document.getElementById("hero-next-btn")?.addEventListener("click", () => {
    setActiveCategory(state.activeCategoryIndex + 1);
  });

  document.getElementById("hero-dots")?.addEventListener("click", (e) => {
    const dot = e.target.closest("[data-dot-index]");
    if (dot) setActiveCategory(Number(dot.dataset.dotIndex));
  });

  document.getElementById("category-tabs-bar")?.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-tab-index]");
    if (tab) setActiveCategory(Number(tab.dataset.tabIndex));
  });

  document.getElementById("catalog-grid")?.addEventListener("click", (e) => {
    const category = CATEGORIES[state.activeCategoryIndex];
    const btn = e.target.closest("[data-action]");
    const card = e.target.closest("[data-item-id]");
    if (!card) return;

    const item = category.items.find((i) => i.id === card.dataset.itemId);
    if (!item) return;

    if (btn) {
      e.stopPropagation();
      const action = btn.dataset.action;
      if (action === "cart") {
        addToCart(item, 1);
        openCartDrawer();
      } else {
        openDetailModal(item, true);
      }
      return;
    }

    // Clic sobre la tarjeta abre el modal de detalle (con carrito solo para productos)
    openDetailModal(item, category.buttonType !== "cart");
  });

  // Controles del Modal de Producto
  const modalBackdrop = document.getElementById("product-modal-backdrop");
  modalBackdrop?.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeProductModal();
  });
  document.getElementById("modal-close-btn")?.addEventListener("click", closeProductModal);

  document.getElementById("modal-gallery-prev")?.addEventListener("click", () => {
    state.modalGalleryIndex -= 1;
    renderModalGallery();
  });
  document.getElementById("modal-gallery-next")?.addEventListener("click", () => {
    state.modalGalleryIndex += 1;
    renderModalGallery();
  });
  document.getElementById("modal-gallery-dots")?.addEventListener("click", (e) => {
    const dot = e.target.closest("[data-modal-dot]");
    if (dot) {
      state.modalGalleryIndex = Number(dot.dataset.modalDot);
      renderModalGallery();
    }
  });

  document.getElementById("modal-qty-dec")?.addEventListener("click", () => {
    state.modalQty = Math.max(1, state.modalQty - 1);
    document.getElementById("modal-qty-val").textContent = String(state.modalQty);
  });
  document.getElementById("modal-qty-inc")?.addEventListener("click", () => {
    state.modalQty += 1;
    document.getElementById("modal-qty-val").textContent = String(state.modalQty);
  });
  document.getElementById("modal-add-cart-btn")?.addEventListener("click", () => {
    if (!state.modalProduct) return;
    addToCart(state.modalProduct, state.modalQty);
    closeProductModal();
    openCartDrawer();
  });
}

function renderSocialReels() {
  const gridEl = document.getElementById("social-feed-grid");
  if (!gridEl) return;

  gridEl.innerHTML = SOCIAL_REELS.map((reel) => {
    // Repetir el primer post al final para giro infinito hacia arriba sin saltos
    const frames = [...reel.posts, reel.posts[0]];
    const itemsHtml = frames
      .map(
        (post, idx) => `
          <div class="social-post-item" ${idx === frames.length - 1 ? 'aria-hidden="true"' : ""}>
            <div class="social-card-head">
              <img src="/assets/img/logo.jpeg" alt="Bambú Venezuela" class="social-avatar" />
              <div class="social-meta">
                <div class="social-author">${escapeHtml(reel.author)}</div>
                <div class="social-handle">${escapeHtml(reel.handle)}</div>
              </div>
              <i class="${escapeHtml(reel.iconClass)} social-network-icon"></i>
            </div>
            <p class="social-copy">${escapeHtml(post.copy)}</p>
            <img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.alt)}" class="social-photo" />
            <div class="social-card-foot">
              <span class="social-actions-left">${post.footLeft}</span>
              ${post.footRight}
            </div>
          </div>
        `
      )
      .join("");

    return `
      <a href="${escapeHtml(reel.href)}" target="_blank" rel="noopener noreferrer" class="social-card ${escapeHtml(reel.reelClass)}">
        <div class="social-reel-track">
          ${itemsHtml}
        </div>
      </a>
    `;
  }).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  state.activeCategoryIndex = resolveInitialCategory();
  renderSocialReels();
  renderHeroAndTabs();
  renderCatalogGrid();
  bindEvents();
  loadTicker();
  loadNoticias();
});
