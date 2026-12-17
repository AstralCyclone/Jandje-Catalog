// Optional: Paste your Supabase details once ready
const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";
const FB_PAGE_URL = "https://www.facebook.com/share/1JtDPgkNf3/";

// Fallback products (Creativ shirts/polos ordered before hoodies)
const FALLBACK_PRODUCTS = [
  {
    id: "creativ-1",
    brand: "Creativ",
    category: "Polo Shirts",
    name: "Custom Dri-Fit Polo Shirt",
    description: "Breathable team and corporate uniforms with custom embroidery or sublimation.",
    image_url: "https://placehold.co/600x450?text=Creativ+Polo+Shirt",
    sort_order: 1,
  },
  {
    id: "creativ-2",
    brand: "Creativ",
    category: "Shirts",
    name: "Custom Event & Club Tee",
    description: "Full-sublimation or vinyl print shirts tailored for organizations and events.",
    image_url: "https://placehold.co/600x450?text=Creativ+Custom+Shirt",
    sort_order: 2,
  },
  {
    id: "creativ-3",
    brand: "Creativ",
    category: "Hoodies",
    name: "Custom Heavyweight Hoodie",
    description: "Warm, structured fleece hoodies customized for teams and brands.",
    image_url: "https://placehold.co/600x450?text=Creativ+Hoodie",
    sort_order: 3,
  },
  {
    id: "habi-1",
    brand: "HABI",
    category: "Shirts",
    name: "HABI CORE Classic Tee",
    description: "Minimalist everyday tee cut for comfort and clean layering.",
    image_url: "https://placehold.co/600x450?text=HABI+CORE+Tee",
    sort_order: 4,
  },
  {
    id: "yari-1",
    brand: "YARI del Cuero",
    category: "Bags",
    name: "YARI Shoulder Bag",
    description: "Crafted leather shoulder bag built for daily carry and clean styling.",
    image_url: "https://placehold.co/600x450?text=YARI+Shoulder+Bag",
    sort_order: 5,
  },
];

let products = [...FALLBACK_PRODUCTS];
let activeBrand = "All";
let bag = [];

const productGrid = document.getElementById("productGrid");
const bagCount = document.getElementById("bagCount");
const bagItems = document.getElementById("bagItems");
const bagDrawer = document.getElementById("bagDrawer");
const bagBackdrop = document.getElementById("bagBackdrop");
const selectedItemsField = document.getElementById("selectedItemsField");
const formStatus = document.getElementById("formStatus");

document.getElementById("year").textContent = new Date().getFullYear();

async function loadProducts() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    renderProducts();
    return;
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?in_stock=eq.true&order=sort_order.asc`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (res.ok) {
      const data = await res.json();
      if (data.length) products = data;
    }
  } catch (err) {
    console.warn("Using fallback catalog:", err);
  }
  renderProducts();
}

function renderProducts() {
  const filtered = activeBrand === "All"
    ? products
    : products.filter((p) => p.brand === activeBrand);

  productGrid.innerHTML = filtered
    .map(
      (p) => `
      <article class="card">
        <img class="card-img" src="${p.image_url}" alt="${p.name}" loading="lazy" />
        <div class="card-body">
          <span class="card-meta">${p.brand} • ${p.category}</span>
          <h3 class="card-title">${p.name}</h3>
          <p class="card-desc">${p.description || ""}</p>
          <div class="card-actions">
            <button class="btn btn-primary" onclick="addToBag('${p.id}')">Add to Bag</button>
            <a class="btn btn-outline" href="${FB_PAGE_URL}" target="_blank" rel="noopener">FB Inquire</a>
          </div>
        </div>
      </article>`
    )
    .join("");
}

window.addToBag = function (id) {
  const item = products.find((p) => p.id === id);
  if (!item) return;
  const existing = bag.find((b) => b.id === id);
  if (existing) existing.qty += 1;
  else bag.push({ id: item.id, name: `${item.brand} - ${item.name}`, qty: 1 });
  updateBagUI();
  toggleBag(true);
};

window.removeFromBag = function (id) {
  bag = bag.filter((b) => b.id !== id);
  updateBagUI();
};

function updateBagUI() {
  bagCount.textContent = bag.reduce((sum, i) => sum + i.qty, 0);
  if (!bag.length) {
    bagItems.innerHTML = `<p style="color:#5c5c5c;font-size:0.9rem;">Your Inquiry Bag is empty.</p>`;
    return;
  }
  bagItems.innerHTML = bag
    .map(
      (i) => `
      <div class="bag-item">
        <span>${i.name} (x${i.qty})</span>
        <button class="icon-btn" onclick="removeFromBag('${i.id}')" aria-label="Remove">&times;</button>
      </div>`
    )
    .join("");
}

function toggleBag(open) {
  bagDrawer.classList.toggle("open", open);
  bagBackdrop.classList.toggle("open", open);
}

document.getElementById("bagToggle").addEventListener("click", () => toggleBag(true));
document.getElementById("closeBag").addEventListener("click", () => toggleBag(false));
bagBackdrop.addEventListener("click", () => toggleBag(false));

document.getElementById("proceedInquiry").addEventListener("click", () => {
  selectedItemsField.value = bag.map((i) => `${i.name} (x${i.qty})`).join("\n");
  toggleBag(false);
  document.getElementById("inquiry").scrollIntoView({ behavior: "smooth" });
});

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    activeBrand = tab.dataset.brand;
    renderProducts();
  });
});

document.getElementById("inquiryForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    customer_name: document.getElementById("custName").value.trim(),
    contact_info: document.getElementById("custContact").value.trim(),
    items: bag.length ? bag : [{ name: selectedItemsField.value.trim(), qty: 1 }],
    notes: document.getElementById("custNotes").value.trim(),
  };

  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/inquiries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.error("Inquiry save failed:", err);
    }
  }

  formStatus.textContent = "Inquiry received! We'll reach out shortly (8AM–8PM daily).";
  e.target.reset();
  bag = [];
  updateBagUI();
});

loadProducts();
updateBagUI();
