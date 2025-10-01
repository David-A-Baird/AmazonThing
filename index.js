const API_URL = 'https://www.totallyrad.dev/api/v1/products';

const MAX_PRODUCTS = 8;

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function formatPrice(amount) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);
  } catch (e) {
    return `$${(Number(amount) || 0).toFixed(2)}`;
  }
}

function renderStars(rating) {
  const container = document.createElement('span');
  container.className = 'stars';
  container.setAttribute('aria-hidden', 'true');

  const r = clamp(Math.round((Number(rating) || 0) * 2) / 2, 0, 5);

  for (let i = 1; i <= 5; i++) {
    const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    star.setAttribute('viewBox', '0 0 24 24');
    star.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 .587l3.668 7.431L23.4 9.75l-5.7 5.556L19.335 24 12 19.897 4.665 24l1.635-8.694L.6 9.75l7.732-1.732z');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1');

    const pos = i - 1;
    if (r >= i) {
      path.setAttribute('fill', 'currentColor');
    } else if (r >= pos + 0.5) {
      const gid = `half-${Math.random().toString(36).slice(2,8)}`;
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const left = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      left.setAttribute('d', path.getAttribute('d'));
      left.setAttribute('fill', 'currentColor');
      const clipId = `clip-${gid}`;
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      const clip = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
      clip.setAttribute('id', clipId);
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', '0');
      rect.setAttribute('y', '0');
      rect.setAttribute('width', '12');
      rect.setAttribute('height', '24');
      clip.appendChild(rect);
      defs.appendChild(clip);
      star.appendChild(defs);

      left.setAttribute('clip-path', `url(#${clipId})`);
      g.appendChild(left);

      const outline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      outline.setAttribute('d', path.getAttribute('d'));
      outline.setAttribute('fill', 'none');
      outline.setAttribute('stroke', 'currentColor');
      outline.setAttribute('stroke-width', '1');
      g.appendChild(outline);

      star.appendChild(g);
      container.appendChild(star);
      continue;
    } else {
    }

    star.appendChild(path);
    container.appendChild(star);
  }

  return container;
}

function safeText(value, fallback = 'Untitled') {
  if (value == null) return fallback;
  if (typeof value === 'string') return value;
  try {
    return String(value);
  } catch (e) {
    return fallback;
  }
}

function pickImage(item) {
  if (!item) return null;
  const candidates = ['image', 'image_url', 'thumbnail', 'img', 'images'];
  for (const key of candidates) {
    const val = item[key];
    if (!val) continue;
    if (typeof val === 'string') return val;
    if (Array.isArray(val) && val.length) return val[0];
    if (val && typeof val.url === 'string') return val.url;
  }
  return null;
}

function pickTitle(item) {
  if (!item) return 'Untitled';
  return item.title || item.name || item.product_name || 'Untitled';
}

function pickRating(item) {
  if (!item) return 0;
  return item.rating || item.average_rating || item.stars || 0;
}

function createProductCard(item) {
  const title = safeText(pickTitle(item), 'Untitled');
  const img = pickImage(item);
  const rating = pickRating(item) || 0;

  const card = document.createElement('div');
  card.className = 'product-card';

  const imageEl = document.createElement('img');
  imageEl.className = 'product-image';
  imageEl.alt = title;
  if (img) {
    imageEl.src = img;
  } else {
    imageEl.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
  }

  const titleEl = document.createElement('h3');
  titleEl.className = 'product-title';
  titleEl.textContent = title;

  const priceEl = document.createElement('div');
  priceEl.className = 'product-price';
  const rawPrice = item.price ?? item.cost ?? item.amount ?? null;
  priceEl.textContent = rawPrice != null ? formatPrice(rawPrice) : 'Price unavailable';


  const ratingEl = document.createElement('div');
  ratingEl.className = 'rating';
  const starsNode = renderStars(rating);
  ratingEl.appendChild(starsNode);
  const score = document.createElement('span');
  score.className = 'score';
  score.textContent = `${Number(rating).toFixed(1)}/5`;
  ratingEl.appendChild(score);
  ratingEl.setAttribute('aria-label', `Rating ${Number(rating).toFixed(1)} out of 5`);

  card.appendChild(imageEl);
  card.appendChild(titleEl);
  card.appendChild(priceEl);
  card.appendChild(ratingEl);

  // Add to cart button
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'add-to-cart';
  btn.textContent = 'Add to cart';
  btn.addEventListener('click', () => {
    Cart.addItem(normalizeItemForCart(item));
  });
  card.appendChild(btn);

  return card;
}

const CART_KEY = 'mockup_cart_v1';
// expose for other pages/scripts to reuse
try { window.CART_KEY = CART_KEY; } catch (e) {}

function normalizeItemForCart(item) {
  return {
    id: item.id ?? item.sku ?? item._id ?? JSON.stringify(item).slice(0, 12),
    title: safeText(pickTitle(item), 'Untitled'),
    image: pickImage(item),
    price: Number(item.price ?? item.cost ?? item.amount ?? 0) || 0,
    qty: 1,
    raw: item,
  };
}

const Cart = (function () {
  let state = { items: [] };

  function load() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (!raw) return;
      state = JSON.parse(raw);
    } catch (e) {
      console.warn('Failed to parse cart from localStorage', e);
    }
  }

  function save() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(state));
      renderCartCount();
      // also update header badge if present on the page
      try { if (window.headerUpdateCartCount) window.headerUpdateCartCount(); } catch (e) {}
    } catch (e) {
      console.warn('Failed to save cart', e);
    }
  }

  function findIndex(id) {
    return state.items.findIndex(i => i.id === id);
  }

  function addItem(item) {
    const idx = findIndex(item.id);
    if (idx >= 0) {
      state.items[idx].qty += item.qty || 1;
    } else {
      state.items.push(item);
    }
    save();
    renderCartItems();
    openCart();
  }

  function removeItem(id) {
    state.items = state.items.filter(i => i.id !== id);
    save();
    renderCartItems();
  }

  function clear() {
    state.items = [];
    save();
    renderCartItems();
  }

  function totalCount() {
    return state.items.reduce((s, it) => s + (it.qty || 0), 0);
  }

  function totalPrice() {
    return state.items.reduce((s, it) => s + (it.qty || 0) * (it.price || 0), 0);
  }

  function getState() { return state; }

  load();
  return { addItem, removeItem, clear, totalCount, totalPrice, getState };
})();

function renderCartCount() {
  const el = document.getElementById('cart-count');
  if (!el) return;
  el.textContent = String(Cart.totalCount() || 0);
}

function renderCartItems() {
  const wrap = document.getElementById('cart-items');
  const totalCountEl = document.getElementById('cart-total-count');
  if (!wrap) return;
  wrap.innerHTML = '';

  const items = Cart.getState().items || [];
  if (items.length === 0) {
    wrap.textContent = 'Your cart is empty.';
  }

  for (const it of items) {
    const row = document.createElement('div');
    row.className = 'cart-item';

    const img = document.createElement('img');
    img.src = it.image || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
    img.alt = it.title;

    const meta = document.createElement('div');
    meta.className = 'meta';
    const t = document.createElement('div');
    t.textContent = it.title;
    const q = document.createElement('div');
    q.innerHTML = `<span class="qty">Qty: ${it.qty}</span> <small style="color:#666; margin-left:8px;">$${(it.price||0).toFixed(2)}</small>`;
    meta.appendChild(t);
    meta.appendChild(q);

    const removeBtn = document.createElement('button');
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', () => Cart.removeItem(it.id));

    row.appendChild(img);
    row.appendChild(meta);
    row.appendChild(removeBtn);

    wrap.appendChild(row);
  }

  if (totalCountEl) {
    totalCountEl.textContent = `${Cart.totalCount()} items • $${Cart.totalPrice().toFixed(2)}`;
  }

  renderCartCount();
}

function openCart() {
  document.body.classList.add('cart-open');
  const toggle = document.getElementById('cart-toggle');
  if (toggle) toggle.setAttribute('aria-expanded', 'true');
}

function closeCart() {
  document.body.classList.remove('cart-open');
  const toggle = document.getElementById('cart-toggle');
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
}

function initCartControls() {
  const toggle = document.getElementById('cart-toggle');
  const overlay = document.getElementById('cart-overlay');
  const closeBtn = document.getElementById('cart-close');
  const clearBtn = document.getElementById('cart-clear');
  const checkoutBtn = document.getElementById('cart-checkout');

  if (toggle) toggle.addEventListener('click', () => {
    if (document.body.classList.contains('cart-open')) closeCart(); else openCart();
    renderCartItems();
  });
  if (overlay) overlay.addEventListener('click', closeCart);
  if (closeBtn) closeBtn.addEventListener('click', closeCart);
  if (clearBtn) clearBtn.addEventListener('click', () => { Cart.clear(); });
  if (checkoutBtn) checkoutBtn.addEventListener('click', () => { alert('Checkout is a demo — no real payments.'); });
}

document.addEventListener('DOMContentLoaded', () => {
  renderCartItems();
  initCartControls();
});

async function fetchAndRenderProducts() {
  try {
    const resp = await fetch(API_URL);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();

    let items = [];
    if (Array.isArray(data)) items = data;
    else if (data && Array.isArray(data.products)) items = data.products;
    else if (data && typeof data === 'object') items = [data];

    const container = document.getElementById('products');
    if (!container) return items[0] ?? null;

    container.innerHTML = '';

    const toRender = items.slice(0, MAX_PRODUCTS);
    if (toRender.length === 0) {
      container.textContent = 'No products available.';
      return null;
    }

    for (const p of toRender) {
      const card = createProductCard(p);
      container.appendChild(card);
    }

    return toRender[0];
  } catch (err) {
    console.error('Failed to load products', err);
    const container = document.getElementById('products');
    if (container) container.textContent = 'Error loading products.';
    return null;
  }
}

fetchAndRenderProducts();