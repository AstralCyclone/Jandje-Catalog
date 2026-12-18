// 1. Supabase Configuration (Safe publishable key only)
const SUPABASE_URL = "https://edqodwbhfhqouvnurloi.supabase.co";
const SUPABASE_KEY = "sb_publishable_mS90S89XPSWlIkEcK4dbnA_agwLMAH4";
const REST_BASE = `${SUPABASE_URL}/rest/v1`;

// 2. Store & Messenger Configuration
const FB_PAGE_URL = "https://www.facebook.com/share/1JtDPgkNf3/";
const HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
};

let allProducts = [];
let activeBrand = "All";
let inquiryBag = JSON.parse(localStorage.getItem("jandje_bag") || "[]");

// 3. Load Products Live from Supabase
async function loadProducts() {
  const grid = document.getElementById("product-grid");
  if (!grid) return;

  grid.innerHTML = `<p style="grid-column: 1/-1; text-align:center;">Loading catalog...</p>`;

  try {
    // Orders by sort_order so Creativ shirts/polos stay above hoodies
    const res = await fetch(
      `${REST_BASE}/products?select=*&order=sort_order.asc,created_at.desc`,
      { headers: HEADERS }
    );

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    allProducts = await res.json();
    renderProducts();
  } catch (err) {
    console.error("Failed to load products:", err);
    grid.innerHTML = `<p style="grid-column: 1/-1; text-align:center; color:#9A5B32;">Unable to load catalog right now. Please refresh or message us on Facebook.</p>`;
  }
}

// 4. Filter & Render Product Cards
function filterBrand(brand) {
  activeBrand = brand;
  document.querySelectorAll("[data-brand-tab]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.brandTab === brand);
  });
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById("product-grid");
  if (!grid) return;

  const filtered =
    activeBrand === "All"
      ? allProducts
      : allProducts.filter((p) => p.brand === activeBrand);

  if (filtered.length === 0) {
    grid.innerHTML = `<p style="grid-column: 1/-1; text-align:center;">No products found for ${activeBrand}.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (p) => `
      <article class="product-card" data-brand="${p.brand}">
        <div class="product-image-wrap">
          <img src="${p.image_url}" alt="${p.name}" loading="lazy" />
          ${!p.in_stock ? `<span class="badge-soldout">Sold Out</span>` : ""}
        </div>
        <div class="product-info">
          <span class="product-meta">${p.brand} • ${p.category}</span>
          <h3 class="product-title">${p.name}</h3>
          ${p.description ? `<p class="product-desc">${p.description}</p>` : ""}
          <p class="product-price">${p.price ? `₱${Number(p.price).toLocaleString()}` : "Inquire for pricing"}</p>
          <div class="product-actions">
            <button
              class="btn-primary"
              ${!p.in_stock ? "disabled" : ""}
              onclick='addToBag(${JSON.stringify({
                id: p.id,
                name: p.name,
                brand: p.brand,
                price: p.price,
              })})'
            >
              ${p.in_stock ? "Add to Inquiry Bag" : "Out of Stock"}
            </button>
            <a
              class="btn-secondary"
              href="${FB_PAGE_URL}"
              target="_blank"
              rel="noopener noreferrer"
              onclick="copyInquiryPrompt('${p.name.replace(/'/g, "\\'")}', '${p.brand}')"
            >
              Inquire on FB
            </a>
          </div>
        </div>
      </article>
    `
    )
    .join("");
}

// 5. Inquiry Bag Logic
function addToBag(item) {
  const existing = inquiryBag.find((i) => i.id === item.id);
  if (existing) {
    existing.qty += 1;
  } else {
    inquiryBag.push({ ...item, qty: 1 });
  }
  saveBag();
  updateBagUI();
}

function updateQty(id, delta) {
  const item = inquiryBag.find((i) => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    inquiryBag = inquiryBag.filter((i) => i.id !== id);
  }
  saveBag();
  updateBagUI();
}

function saveBag() {
  localStorage.setItem("jandje_bag", JSON.stringify(inquiryBag));
}

function updateBagUI() {
  const countEl = document.getElementById("bag-count");
  const listEl = document.getElementById("bag-items");
  const totalQty = inquiryBag.reduce((sum, i) => sum + i.qty, 0);

  if (countEl) countEl.textContent = totalQty;
  if (!listEl) return;

  if (inquiryBag.length === 0) {
    listEl.innerHTML = `<p>Your inquiry bag is empty.</p>`;
    return;
  }

  listEl.innerHTML = inquiryBag
    .map(
      (i) => `
      <div class="bag-row">
        <div>
          <strong>${i.name}</strong>
          <small>${i.brand}</small>
        </div>
        <div class="bag-qty">
          <button onclick="updateQty('${i.id}', -1)">−</button>
          <span>${i.qty}</span>
          <button onclick="updateQty('${i.id}', 1)">+</button>
        </div>
      </div>
    `
    )
    .join("");
}

// 6. Submit Inquiry Straight to Supabase
async function submitInquiry(event) {
  event.preventDefault();
  const form = event.target;
  const statusEl = document.getElementById("inquiry-status");

  const payload = {
    customer_name: form.customer_name.value.trim(),
    contact_info: form.contact_info.value.trim(),
    brand: activeBrand === "All" ? "Multiple / General" : activeBrand,
    items: inquiryBag,
    notes: form.notes.value.trim(),
    status: "new",
  };

  if (statusEl) statusEl.textContent = "Sending inquiry...";

  try {
    const res = await fetch(`${REST_BASE}/inquiries`, {
      method: "POST",
      headers: { ...HEADERS, Prefer: "return=minimal" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    inquiryBag = [];
    saveBag();
    updateBagUI();
    form.reset();
    if (statusEl) {
      statusEl.textContent = "Inquiry sent! We'll reach out via your contact info or Messenger shortly.";
    }
  } catch (err) {
    console.error("Inquiry error:", err);
    if (statusEl) {
      statusEl.textContent = "Could not submit inquiry. Please message us directly on Facebook.";
    }
  }
}

// Copies product name to clipboard for quick pasting into your Messenger AI bot
function copyInquiryPrompt(name, brand) {
  const text = `Hi! I'd like to inquire about ${name} (${brand}).`;
  navigator.clipboard?.writeText(text).catch(() => {});
}

// 7. Initialize on Page Load
document.addEventListener("DOMContentLoaded", () => {
  loadProducts();
  updateBagUI();
  const form = document.getElementById("inquiry-form");
  if (form) form.addEventListener("submit", submitInquiry);
});
