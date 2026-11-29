/* Twisted Loops — shop page: category tabs + live product grid
   Products arrive from js/store.js (Firestore) via the "tl:products" event.
   Everything from the database is escaped with TL.esc before display. */

document.addEventListener("DOMContentLoaded", () => {
  const grid = document.querySelector(".product-grid");
  const controls = document.querySelector(".shop-controls");
  const nameEl = document.querySelector(".collection-name");
  const noteEl = document.querySelector(".collection-note");
  if (!grid || !controls) return;

  const { esc } = window.TL;
  const brand = (window.TL_CONFIG && window.TL_CONFIG.brand) || {};
  let state = window.TL_STORE || { status: "loading", products: [] };
  let tabs = [];
  let currentId = null;

  // Line icons for each collection (stroke-only, inherit colour)
  const ICONS = {
    all:        '<rect x="7" y="7" width="7.5" height="7.5" rx="1.5"/><rect x="17.5" y="7" width="7.5" height="7.5" rx="1.5"/><rect x="7" y="17.5" width="7.5" height="7.5" rx="1.5"/><rect x="17.5" y="17.5" width="7.5" height="7.5" rx="1.5"/>',
    bags:       '<path d="M7 12h18l-1.6 13H8.6z"/><path d="M11.5 12a4.5 4.5 0 0 1 9 0"/><path d="M10 16.5h12M9.6 20.5h12.8"/>',
    dresses:    '<path d="M12.5 5l1.5 4h4l1.5-4"/><path d="M14 9l-1.5 5h7L18 9"/><path d="M12.5 14L8 26.5h16L19.5 14"/>',
    keychains:  '<circle cx="11" cy="11" r="4.5"/><path d="M14.3 14.3l2.4 2.4"/><path d="M16 18.5l4-4 6 6-4 4z"/><circle cx="21.5" cy="20" r="1"/>',
    stationery: '<rect x="8" y="5.5" width="16" height="21" rx="1.5"/><path d="M12 5.5v21"/><path d="M17 5.5v8l2-1.5 2 1.5v-8"/>',
    home:       '<path d="M6 15L16 7l10 8"/><path d="M9 13v13h14V13"/><path d="M14 26v-6h4v6"/>',
    pouches:    '<path d="M6.5 12h19v10a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4z"/><path d="M6.5 12l2-3.5h15l2 3.5"/><path d="M16 15v4"/><circle cx="16" cy="20.5" r="1.3"/>',
    "hair-accessories": '<path d="M13.5 16 6 10.5v11z"/><path d="M18.5 16 26 10.5v11z"/><circle cx="16" cy="16" r="2.5"/><path d="M14.8 18.3l-2.8 7M17.2 18.3l2.8 7"/>',
    bouquets:   '<circle cx="11" cy="9.5" r="3"/><circle cx="21" cy="9.5" r="3"/><circle cx="16" cy="6.5" r="3"/><path d="M11 12.5l4 6M21 12.5l-4 6M16 9.5v9"/><path d="M9.5 17.5h13l-4.5 9h-4z"/>',
    "greeting-cards": '<rect x="5.5" y="9" width="21" height="15" rx="1.5"/><path d="M5.5 10l10.5 8 10.5-8"/><path d="M16 23s-3-1.9-3-4.2a1.6 1.6 0 0 1 3-.9 1.6 1.6 0 0 1 3 .9c0 2.3-3 4.2-3 4.2z"/>',
    baby:       '<path d="M11.5 6h9l5.5 4.5-3 3.5-2-1.6V26h-10V12.4L9 14l-3-3.5z"/><path d="M13.5 6a2.5 2.5 0 0 0 5 0"/><path d="M14 21.5h4"/>',
    "festive-decor": '<path d="M5 18.5h22"/><path d="M6.5 18.5c.5 4.5 4.5 7 9.5 7s9-2.5 9.5-7"/><path d="M16 15.5c-2.6-2.4-2.2-5.6 0-9.5 2.2 3.9 2.6 7.1 0 9.5z"/>'
  };
  // Brand mark shown in place of a product photo
  const MARK = `<svg viewBox="0 0 64 60" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M32 50C18 41 7 33 7 21.5 7 14 12.5 9 19 9c5.5 0 9.5 3 13 7.5C35.5 12 39.5 9 45 9c6.5 0 12 5 12 12.5C57 33 46 41 32 50Z"/><path d="M12 28c10-7 26-11 42-10M14 38c12-9 26-13 40-12M18 13c4 13 13 25 26 33"/><path d="M46.5 4.5 25.5 50.5"/><path d="M46.5 4.5c1.6-1.4 4-.4 3.6 1.8-.2 1-1.1 1.6-2 1.5"/><path d="M3 55c6-3 11 1 17-1 4-1.3 7-3.4 9.5-5"/></svg>`;

  const iconFor = (id) => `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONS[id] || ICONS.all}</svg>`;
  const products = () => state.products || [];
  const itemsFor = (tab) =>
    tab.id === "all" ? products() : products().filter((p) => (tab.match || []).includes(p.category));

  /* ---------- Tabs ---------- */

  function computeTabs() {
    const list = (window.SHOP_TABS || [{ id: "all", label: "all" }]).map((t) => ({ ...t }));
    const covered = new Set(list.flatMap((t) => t.match || []));
    products().forEach((p) => {
      if (!covered.has(p.category)) {
        covered.add(p.category);
        list.push({ id: p.category, label: window.TL.categoryLabel(p.category), match: [p.category] });
      }
    });
    return list;
  }

  function countLabel(tab) {
    if (state.status === "loading") return "&nbsp;";
    const n = itemsFor(tab).length;
    return n ? `${n} ${n === 1 ? "piece" : "pieces"}` : "coming soon";
  }

  function buildTabs() {
    const scroll = controls.scrollLeft;
    tabs = computeTabs();
    controls.setAttribute("role", "tablist");
    controls.innerHTML = tabs.map((t) => `
      <button class="shop-tab" role="tab" id="tab-${esc(t.id)}" data-tab="${esc(t.id)}"
              aria-selected="false" aria-controls="shop-panel" tabindex="-1">
        <span class="shop-tab-icon">${iconFor(t.id)}</span>
        <span class="shop-tab-label">${esc(t.label)}</span>
        <span class="shop-tab-count">${countLabel(t)}</span>
      </button>`).join("");
    controls.scrollLeft = scroll;
  }
  grid.id = "shop-panel";
  grid.setAttribute("role", "tabpanel");

  /* ---------- Cards ---------- */

  function productCard(p) {
    const name = esc(p.name);
    const media = p.image
      ? `<div class="product-media"><img src="${esc(p.image)}" alt="${name}" loading="lazy" decoding="async" width="800" height="1000"></div>`
      : `<div class="product-media is-placeholder" aria-hidden="true">${MARK}<span>photo coming soon</span></div>`;
    const stock = p.inStock
      ? `<span class="stock-pill is-in">in stock</span>`
      : `<span class="stock-pill is-out">sold out</span>`;
    const action = p.inStock
      ? `<button class="add" data-add="${esc(p.id)}" aria-label="Add ${name} to bag">add to bag</button>`
      : `<button class="add" disabled aria-label="${name} is sold out">sold out</button>`;
    return `
      <article class="product${p.inStock ? "" : " is-sold-out"}" data-id="${esc(p.id)}">
        ${media}
        <div class="product-body">
          <div class="product-meta">
            <span class="product-category">${esc(window.TL.categoryLabel(p.category))}</span>
            ${stock}
          </div>
          <h3>${name}</h3>
          ${p.description ? `<p class="product-desc">${esc(p.description)}</p>` : ""}
          <div class="product-foot">
            <span class="price">${window.formatINR(p.price)}</span>
            ${action}
          </div>
        </div>
      </article>`;
  }

  const skeletons = (n = 6) => Array.from({ length: n }, () => `
      <div class="product is-skeleton" aria-hidden="true">
        <div class="product-media"></div>
        <div class="product-body">
          <span class="sk sk-line sk-short"></span>
          <span class="sk sk-line"></span>
          <span class="sk sk-line sk-mid"></span>
          <div class="product-foot"><span class="sk sk-line sk-short"></span><span class="sk sk-pill"></span></div>
        </div>
      </div>`).join("");

  function emptyState(tab) {
    const wa = brand.whatsapp
      ? `<a class="btn" href="${esc(brand.whatsapp)}?text=${encodeURIComponent("Hi Twisted Loops! I'd love a custom " + tab.label + " piece.")}" target="_blank" rel="noopener">commission a piece</a>`
      : "";
    const ig = brand.instagram
      ? `<a class="btn btn-ghost" href="${esc(brand.instagram)}" target="_blank" rel="noopener">follow for new drops</a>`
      : "";
    const failed = state.status === "error";
    return `
      <div class="shop-empty">
        <div class="eyebrow">${failed ? "a dropped stitch" : "on the hook"}</div>
        <h3>${failed ? "we couldn't load the shop." : `${esc(tab.label)}, coming soon.`}</h3>
        <p>${failed
          ? "Please check your connection and refresh. You can always order on WhatsApp."
          : "We're stitching the first pieces for this collection. Want one made just for you?"}</p>
        <div class="shop-empty-actions">${wa}${ig}</div>
      </div>`;
  }

  /* ---------- Rendering ---------- */

  function select(id, { focus = false, updateHash = true } = {}) {
    const tab = tabs.find((t) => t.id === id) || tabs[0];
    currentId = tab.id;
    controls.querySelectorAll(".shop-tab").forEach((b) => {
      const on = b.dataset.tab === tab.id;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
      if (on && updateHash) b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    });
    grid.setAttribute("aria-labelledby", `tab-${tab.id}`);
    if (nameEl) nameEl.textContent = tab.id === "all" ? "all pieces." : `${tab.label}.`;
    if (noteEl) noteEl.textContent = tab.note || "";

    if (state.status === "loading") {
      grid.classList.remove("is-empty");
      grid.setAttribute("aria-busy", "true");
      grid.innerHTML = skeletons();
    } else {
      const items = itemsFor(tab);
      grid.removeAttribute("aria-busy");
      grid.classList.toggle("is-empty", items.length === 0);
      grid.innerHTML = items.length ? items.map(productCard).join("") : emptyState(tab);
    }

    if (updateHash) {
      history.replaceState(null, "", tab.id === "all" ? location.pathname : `#${tab.id}`);
    }
    updateArrows();
  }

  controls.addEventListener("click", (e) => {
    const btn = e.target.closest(".shop-tab");
    if (btn) select(btn.dataset.tab);
  });

  // Arrow-key navigation between tabs
  controls.addEventListener("keydown", (e) => {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const btns = [...controls.querySelectorAll(".shop-tab")];
    const i = btns.findIndex((b) => b.classList.contains("active"));
    let next = i;
    if (e.key === "ArrowRight") next = (i + 1) % btns.length;
    if (e.key === "ArrowLeft") next = (i - 1 + btns.length) % btns.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = btns.length - 1;
    select(btns[next].dataset.tab, { focus: true });
  });

  // Arrow buttons to scroll the strip (shown only when it overflows)
  const nav = controls.parentElement;
  const arrow = (dir) => {
    const b = document.createElement("button");
    b.className = `shop-scroll shop-scroll-${dir}`;
    b.type = "button";
    b.setAttribute("aria-label", dir === "prev" ? "scroll collections left" : "scroll collections right");
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dir === "prev" ? "M14.5 6l-6 6 6 6" : "M9.5 6l6 6-6 6"}"/></svg>`;
    b.addEventListener("click", () =>
      controls.scrollBy({ left: (dir === "prev" ? -1 : 1) * controls.clientWidth * 0.7, behavior: "smooth" }));
    nav.appendChild(b);
    return b;
  };
  const prevBtn = arrow("prev");
  const nextBtn = arrow("next");
  function updateArrows() {
    const max = controls.scrollWidth - controls.clientWidth;
    nav.classList.toggle("can-prev", controls.scrollLeft > 4);
    nav.classList.toggle("can-next", controls.scrollLeft < max - 4);
    prevBtn.disabled = controls.scrollLeft <= 4;
    nextBtn.disabled = controls.scrollLeft >= max - 4;
  }
  controls.addEventListener("scroll", updateArrows, { passive: true });
  window.addEventListener("resize", updateArrows);

  // Open a tab from the link, e.g. shop.html#keychains
  const ALIASES = { dress: "dresses" };
  const fromHash = () => {
    let id = decodeURIComponent(location.hash.slice(1));
    id = ALIASES[id] || id;
    return tabs.some((t) => t.id === id) ? id : "all";
  };
  window.addEventListener("hashchange", () => select(fromHash(), { updateHash: false }));

  // Re-render whenever the catalogue changes (live from Firestore)
  document.addEventListener("tl:products", (e) => {
    state = e.detail;
    buildTabs();
    const keep = currentId && tabs.some((t) => t.id === currentId) ? currentId : fromHash();
    select(keep, { updateHash: false });
  });

  buildTabs();
  select(fromHash(), { updateHash: false });
});
