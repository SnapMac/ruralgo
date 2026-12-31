// ==========================================
// 👤 FICHIER 06 : FONCTIONS CLIENT
// ==========================================
// Rôle : Dashboard, Commerces, Panier, Commandes, Profil
// ==========================================

console.log("🔄 [06-client.js] Chargement des fonctions client...");

// ==========================================
// 🛡️ SAFE DATA ACCESSORS (fixes deploy load-order)
// ==========================================
// window.appData may be undefined on a fresh deploy if 02-data.js
// hasn't populated it yet. Never touch window.appData.X directly.
window.appData = window.appData || {};
window.appData.stores     = window.appData.stores     || window.stores     || [];
window.appData.products   = window.appData.products   || window.products   || [];
window.appData.categories = window.appData.categories || window.categories || [];
window.appData.orders     = window.appData.orders     || window.orders     || [];

const _stores     = () => (window.appData && window.appData.stores)     || window.stores     || [];
const _products   = () => (window.appData && window.appData.products)   || window.products   || [];
const _categories = () => (window.appData && window.appData.categories) || window.categories || [];

// ==========================================
// 🕒 STATUT COMMERCE (Ouvert / Fermé) — SOURCE OF TRUTH
// ==========================================
// Gère les INTERVALLES (Lun-Sam), les LISTES (Lun,Mar,Je),
// "Tous les jours"/"7j/7", les shifts nocturnes, et le statut manuel.
// ==========================================
window.getStoreStatus = function (store) {
  // --- helpers de mapping jour (FR + EN) ---
  const EXACT = {
    'dim':0,'dimanche':0,'sun':0,'sunday':0,
    'lun':1,'lundi':1,'mon':1,'monday':1,
    'mar':2,'mardi':2,'tue':2,'tues':2,'tuesday':2,
    'mer':3,'mercredi':3,'wed':3,'weds':3,'wednesday':3,
    'jeu':4,'je':4,'jeudi':4,'thu':4,'thurs':4,'thursday':4,
    'ven':5,'vendredi':5,'fri':5,'friday':5,
    'sam':6,'samedi':6,'sat':6,'saturday':6
  };
  const PREFIX_ORDER = ['dim','lun','mar','mer','jeu','je','ven','sam'];
  function tokenToDay(tok) {
    const t = String(tok || '').trim().toLowerCase();
    if (!t) return null;
    if (EXACT[t] !== undefined) return EXACT[t];
    for (const a of PREFIX_ORDER) if (t.startsWith(a)) return EXACT[a];
    return null;
  }
  // Convertit open_days en Set d'indices (0=Dim..6=Sam). null = pas de contrainte.
  function openDaySet(raw) {
    const s = String(raw || '').toLowerCase().trim();
    if (!s) return null;
    if (/tous|7j|7\/7|all/.test(s)) return new Set([0,1,2,3,4,5,6]);
    const set = new Set();
    const groups = s.split(/[,;\n]+/).map(g => g.trim()).filter(Boolean);
    for (const g of groups) {
      const parts = g.split(/\s*(?:-|–|—|à|to|au)\s*/).map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const a = tokenToDay(parts[0]);
        const b = tokenToDay(parts[parts.length - 1]);
        if (a !== null && b !== null) {
          if (a <= b) { for (let d = a; d <= b; d++) set.add(d); }
          else { for (let d = a; d <= 6; d++) set.add(d); for (let d = 0; d <= b; d++) set.add(d); }
          continue;
        }
      }
      const single = tokenToDay(g);
      if (single !== null) set.add(single);
    }
    return set.size ? set : null;
  }

  if (!store) return { isOpen: false, color: '#9ca3af', badge: 'Fermé' };

  // 1. Statut manuel (admin)
  if (store.status === 'suspended' || store.status === 'pending' || store.status === 'rejected') {
    return { isOpen: false, color: '#ef4444', badge: 'Fermé' };
  }

  const now = new Date();
  const jsDay = now.getDay(); // 0=Dim ... 6=Sam

  // 2. Jours (avec gestion des intervalles)
  const daySet = openDaySet(store.open_days);
  if (daySet && !daySet.has(jsDay)) {
    return { isOpen: false, color: '#ef4444', badge: 'Fermé' };
  }

  // 3. Horaires
  const parseTime = (s) => {
    if (!s) return null;
    const m = String(s).match(/(\d{1,2})[:h](\d{2})/i);
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  };
  const openMin = parseTime(store.opening_time);
  const closeMin = parseTime(store.closing_time);
  const cur = now.getHours() * 60 + now.getMinutes();

  let isOpen = true;
  if (openMin !== null && closeMin !== null) {
    if (closeMin <= openMin) isOpen = (cur >= openMin || cur < closeMin); // shift nocturne
    else isOpen = (cur >= openMin && cur < closeMin);
  }

  // 🐛 vérification live
  console.log('[STORE STATUS]', store.name, {
    jsDay, daySet: daySet ? [...daySet] : 'all',
    openMin, closeMin, cur, isOpen
  });

  if (isOpen) return { isOpen: true, color: '#10b981', badge: 'Ouvert' };
  const soonOpen = (openMin !== null && cur < openMin && (openMin - cur) <= 60);
  return { isOpen: false, color: soonOpen ? '#f59e0b' : '#ef4444', badge: soonOpen ? 'Bientôt ouvert' : 'Fermé' };
};



// ==========================================
// 🔐 LIVE SESSION GUARD (fixes 401/42501 on deploy)
// ==========================================
window.ensureAuthSession = async function () {
  try {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (user) {
      // Re-sync stale localStorage identity with the real session
      if (window.currentUser) {
        window.currentUser.id = user.id;
        window.currentUser.email = user.email;
        localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
      } else {
        window.currentUser = { id: user.id, email: user.email };
      }
      return user;
    }
  } catch (e) { console.warn('⚠️ ensureAuthSession:', e); }
  return null;
};



// ==========================================
// 📏 DISTANCE PRÉCISE — SOURCE OF TRUTH = ADRESSE
// ==========================================
// On géocode TOUJOURS l'adresse. Si les coordonnées stockées
// (store/client) contredisent leur propre adresse (>2km), on les
// ignore, on utilise le géocodage, et on corrige la base.
// Aucun Haversine de facturation — uniquement l'itinéraire Mapbox.
// ==========================================
window._distanceCache = {};
window._geoCache = {};

// Résout le token Mapbox quel que soit le nom utilisé ailleurs
function _mapboxToken() {
  if (typeof MAPBOX_TOKEN !== 'undefined' && MAPBOX_TOKEN && !MAPBOX_TOKEN.includes('YOUR_MAPBOX')) return MAPBOX_TOKEN;
  if (typeof MAPBOX_ACCESS_TOKEN !== 'undefined' && MAPBOX_ACCESS_TOKEN && !MAPBOX_ACCESS_TOKEN.includes('YOUR_MAPBOX')) return MAPBOX_ACCESS_TOKEN;
  return null;
}

// Haversine — UNIQUEMENT pour vérifier la cohérence coordonnée/adresse (jamais pour facturer)
function _haversineKm(aLat, aLng, bLat, bLng) {
  if (!aLat || !aLng || !bLat || !bLng) return Infinity;
  const R = 6371;
  const dLat = (bLat - aLat) * Math.PI / 180;
  const dLon = (bLng - aLng) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Géocodage basique
async function geocodeAddress(address) {
  if (!address) return null;
  const token = _mapboxToken();
  if (!token) { console.error('❌ [GEOCODE] Mapbox token not configured'); return null; }
  try {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${token}&limit=1&country=ca`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('geocode ' + res.status);
    const data = await res.json();
    if (data.features && data.features.length > 0) {
      const [lng, lat] = data.features[0].center;
      return { lat, lng };
    }
    return null;
  } catch (e) { console.error('❌ [GEOCODE] Error:', e); return null; }
}

// Géocodage avec cache par adresse (24h pour un succès, 1h pour un échec)
async function geocodeAddressCached(address) {
  if (!address) return null;
  const key = address.trim().toLowerCase();
  const cached = window._geoCache[key];
  const ttl = cached && cached.coords ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000;
  if (cached && (Date.now() - cached.ts) < ttl) return cached.coords;
  const coords = await geocodeAddress(address);
  window._geoCache[key] = { coords, ts: Date.now() };
  return coords;
}

// Résout des coordonnées fiables : l'adresse prime sur les coordonnées stockées.
async function resolveCoords({ lat, lng, address, persist }) {
  const geo = await geocodeAddressCached(address);
  if (geo) {
    const storedOk = lat && lng && _haversineKm(parseFloat(lat), parseFloat(lng), geo.lat, geo.lng) <= 2.0;
    if (!storedOk) {
      console.warn('📍 [DISTANCE] Stored coords contradict address — using geocoded:', address);
      if (persist) { try { await persist(geo); } catch (e) { console.warn('⚠️ persist failed:', e); } }
      return geo;
    }
    return { lat: parseFloat(lat), lng: parseFloat(lng) };
  }
  // Pas de géocodage possible : on retombe sur les coordonnées stockées
  if (lat && lng) return { lat: parseFloat(lat), lng: parseFloat(lng) };
  return null;
}

async function calculatePreciseDistance(storeId, clientLat, clientLng, clientAddress = null) {
  console.log('📏 [DISTANCE] start storeId:', storeId);

  const store = (window.appData.stores || []).find(s => String(s.id) === String(storeId));
  if (!store) { console.error('❌ [DISTANCE] Store not found:', storeId); return 0; }

  // 1. Coordonnées COMMERCE fiables (adresse prime, correction persistée)
  const storeCoords = await resolveCoords({
    lat: store.lat, lng: store.lng, address: store.address,
    persist: (g) => supabaseClient.from('stores').update({ lat: g.lat, lng: g.lng }).eq('id', store.id)
  });
  if (!storeCoords) { console.error('❌ [DISTANCE] Could not resolve store coords'); return 0; }

  // 2. Coordonnées CLIENT fiables (adresse prime, cache local)
  const user = window.currentUser || {};
  const clientCoords = await resolveCoords({
    lat: clientLat, lng: clientLng, address: clientAddress || user.address || user.adresse,
    persist: (g) => { if (window.currentUser) { window.currentUser.lat = g.lat; window.currentUser.lng = g.lng; } }
  });
  if (!clientCoords) { console.error('❌ [DISTANCE] Could not resolve client coords'); return 0; }

  console.log('📍 [DISTANCE] store:', storeCoords, '| client:', clientCoords);

  // 3. Cache itinéraire
  const cacheKey = `${storeId}-${storeCoords.lat.toFixed(4)}-${storeCoords.lng.toFixed(4)}-${clientCoords.lat.toFixed(4)}-${clientCoords.lng.toFixed(4)}`;
  const cached = window._distanceCache[cacheKey];
  if (cached && (Date.now() - cached.timestamp) < 10 * 60 * 1000) {
    console.log('📏 [DISTANCE] Cache hit:', cached.distance.toFixed(2), 'km');
    return cached.distance;
  }

  // 4. Mapbox Directions (itinéraire réel)
  const token = _mapboxToken();
  if (!token) { console.error('❌ [DISTANCE] Mapbox token not configured'); return 0; }

  try {
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${storeCoords.lng},${storeCoords.lat};${clientCoords.lng},${clientCoords.lat}?geometries=geojson&access_token=${token}`;
    console.log('📏 [DISTANCE] Calling Mapbox API...');
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Mapbox API error: ${response.status}`);
    const data = await response.json();

    if (data.routes && data.routes.length > 0) {
      const distanceKm = data.routes[0].distance / 1000;
      // Garde-fou : un itinéraire routier ne peut pas être plus court que la ligne droite
      const straight = _haversineKm(storeCoords.lat, storeCoords.lng, clientCoords.lat, clientCoords.lng);
      if (distanceKm < straight) {
        console.warn(`⚠️ [DISTANCE] route ${distanceKm.toFixed(2)} < straight ${straight.toFixed(2)} — coordonnées suspectes`);
      }
      console.log(`📏 [DISTANCE] Mapbox route: ${distanceKm.toFixed(2)} km (straight ${straight.toFixed(2)} km)`);
      window._distanceCache[cacheKey] = { distance: distanceKm, timestamp: Date.now() };
      return distanceKm;
    }
    throw new Error('No routes found');
  } catch (error) {
    console.error('❌ [DISTANCE] Mapbox API failed:', error.message);
    return 0;
  }
}

// ==========================================
// 🏠 NAVIGATION : TABLEAU DE BORD
// ==========================================
async function showClientDashboard() {
  console.log("🏠 [CLIENT] Affichage du tableau de bord...");

  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const clientView = document.getElementById('view-client');
  if (clientView) { clientView.style.display = 'block'; clientView.classList.add('active'); }

  ['stores-section', 'store-detail-section', 'cart-section', 'client-orders-section',
   'client-order-detail-section', 'client-profile-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  const dash = document.getElementById('client-dashboard-section');
  if (dash) dash.style.display = 'block';

  const welcomeEl = document.getElementById('dashboard-welcome');
  if (welcomeEl && window.currentUser) {
    welcomeEl.textContent = `Bonjour ${window.currentUser.name || 'Client'} !`;
  }

  saveViewToHistory('view-client');
  window.setActiveNavItem('nav-client', 0);

  await loadClientDashboard();
}

// ==========================================
// 🏪 NAVIGATION : LISTE DES COMMERCES
// ==========================================
async function showClientStores() {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('session_id') || urlParams.get('payment_success') === 'true') {
    console.log("🛡️ [BLOQUÉ] showClientStores annulé");
    return;
  }

  console.log("🏪 [CLIENT] Affichage de la liste des commerces...");

  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const clientView = document.getElementById('view-client');
  if (clientView) { clientView.style.display = 'block'; clientView.classList.add('active'); }

  ['client-dashboard-section', 'store-detail-section', 'cart-section', 'client-orders-section',
   'client-order-detail-section', 'client-profile-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  const storesSection = document.getElementById('stores-section');
  if (storesSection) storesSection.style.display = 'block';

  saveViewToHistory('view-client');
  window.setActiveNavItem('nav-client', 1);

  await loadStoresFromDB(true);
  await loadProductsFromDB(true);
  await loadCategoriesFromDB(true);

  await renderStoresGrid('stores-grid');
}

// ==========================================
// 🏪 RENDU DE LA GRILLE DE COMMERCES
// ==========================================
async function renderStoresGrid(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '<p style="text-align:center; padding:2rem; color:#6b7280;">⏳ Chargement des commerces...</p>';

  try {
    const stores = window.appData.stores || [];
    const products = window.appData.products || [];

    if (stores.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1/-1; text-align:center; padding:3rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">🏪</div>
          <h3>Aucun commerce trouvé</h3>
          <p style="color:#6b7280;">Les commerces partenaires apparaîtront ici.</p>
        </div>`;
      return;
    }

    container.innerHTML = '<div class="content-grid">' + stores.map(store => {
      const productCount = products.filter(p => String(p.store_id) === String(store.id) && p.available !== false).length;
      // ✅ Utilise le statut fiable défini dans ce fichier
      const status = window.getStoreStatus(store);

      return `
        <div class="store-card" data-store-id="${store.id}"
             style="cursor:pointer; transition:transform 0.2s, box-shadow 0.2s; background:white; border-radius:12px; padding:1.5rem; border:1px solid #e5e7eb;"
             onmouseover="this.style.transform='translateY(-4px)'; this.style.boxShadow='0 12px 24px rgba(0,0,0,0.1)'"
             onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='none'">

          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:1rem;">
            <div style="font-size:2.5rem; background:#f3f4f6; width:60px; height:60px; display:flex; align-items:center; justify-content:center; border-radius:12px;">
              ${store.icon || '🏪'}
            </div>
            <span style="background:${status.color}; color:white; padding:6px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">
              ${status.badge}
            </span>
          </div>

          <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1.25rem; font-weight:700;">${store.name}</h3>
          <p style="margin:0 0 0.5rem 0; color:#4b5563; font-size:0.9rem;">📍 ${store.address || 'Adresse non spécifiée'}</p>
          <p style="margin:0 0 0.5rem 0; color:#4b5563; font-size:0.9rem;">📞 ${store.phone || 'Non spécifié'}</p>
          <p style="margin:0; color:#f5a623; font-size:0.85rem; font-weight:600;">📦 ${productCount} produit(s) disponible(s)</p>

          <div style="margin-top:1rem; padding:8px 12px; border-radius:8px; font-size:0.85rem; color:#6b7280; background:#f9fafb;">
            <span>🕒</span>
            <span style="font-weight:600; color:#374151;">${store.opening_time || '08:00'} - ${store.closing_time || '18:00'}</span>
            <span style="color:#9ca3af;">(${store.open_days || 'Lun-Sam'})</span>
          </div>

          <div style="margin-top:1rem; padding:10px; background:#0a1929; color:white; border-radius:8px; text-align:center; font-weight:600; font-size:0.9rem;">
            Voir le catalogue →
          </div>
        </div>`;
    }).join('') + '</div>';

    container.querySelectorAll('.store-card').forEach(card => {
      card.addEventListener('click', () => {
        const storeId = card.getAttribute('data-store-id');
        openStoreDetail(storeId);
      });
    });

  } catch (error) {
    console.error("❌ [CLIENT] Erreur affichage commerces:", error);
    container.innerHTML = `<div style="text-align:center; padding:2rem; color:#ef4444;">❌ Erreur : ${error.message}</div>`;
  }
}

// ==========================================
// 🏪 DÉTAIL D'UN COMMERCE (Catalog)
// ==========================================
async function openStoreDetail(store_id) {
  console.log("🏪 [CLIENT] Ouverture du catalogue:", store_id);

  const store = (window.appData.stores || []).find(s => String(s.id) === String(store_id));
  if (!store) { showToast('❌ Commerce introuvable'); return; }

  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const clientView = document.getElementById('view-client');
  if (clientView) { clientView.style.display = 'block'; clientView.classList.add('active'); }

  ['client-dashboard-section', 'stores-section', 'cart-section', 'client-orders-section',
   'client-order-detail-section', 'client-profile-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  const detailSection = document.getElementById('store-detail-section');
  if (detailSection) detailSection.style.display = 'block';

  document.getElementById('store-detail-title').textContent = store.name;
  document.getElementById('store-detail-subtitle').textContent = `${store.type || 'Commerce'} • ${store.address || ''}`;

  const { data: storeProducts, error } = await supabaseClient
    .from('products')
    .select('*')
    .eq('store_id', store.id)
    .eq('available', true)
    .order('created_at', { ascending: false });

  const validProducts = storeProducts || [];
  if (error) console.error("❌ Erreur chargement produits:", error);

  const storeCats = [...new Set(validProducts.map(p => p.category_id))]
    .map(cid => (window.appData.categories || []).find(c => String(c.id) === String(cid)))
    .filter(Boolean);

  const storeStatus = window.getStoreStatus(store);

  let html = `
    <div class="store-detail-header" style="display:flex; align-items:center; gap:1.5rem; margin-bottom:1.5rem; padding:1.5rem; background:white; border-radius:12px; border:1px solid #e5e7eb;">
      <div style="font-size:4rem;">${store.icon || '🏪'}</div>
      <div style="flex:1;">
        <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap;">
          <h2 style="margin:0; color:#0a1929;">${store.name}</h2>
          <span style="background:${storeStatus.color}; color:white; padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">${storeStatus.badge}</span>
        </div>
        <p style="margin:0.3rem 0; color:#666;">${store.type || 'Commerce'} • ${store.address || ''}</p>
        <p style="margin:0.3rem 0; color:#10b981; font-weight:bold;">${validProducts.length} produit(s) disponible(s)</p>
      </div>
    </div>`;

  if (storeCats.length > 0) {
    html += `<div class="categories-bar" style="display:flex; gap:0.5rem; overflow-x:auto; padding-bottom:0.5rem; margin-bottom:1rem;">
      <button class="cat-btn active" data-store-id="${store.id}" data-category="all" style="padding:8px 16px; background:#0a1929; color:white; border:none; border-radius:20px; cursor:pointer;">
        🏷️ Tout (${validProducts.length})
      </button>`;
    storeCats.forEach(c => {
      const catCount = validProducts.filter(p => String(p.category_id) === String(c.id)).length;
      html += `<button class="cat-btn" data-store-id="${store.id}" data-category="${c.id}" style="padding:8px 16px; background:#f3f4f6; color:#374151; border:none; border-radius:20px; cursor:pointer;">
        ${c.icon || '📂'} ${c.name} (${catCount})
      </button>`;
    });
    html += `</div>`;
  }

  html += `<div class="products-grid" id="products-grid-detail" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap:1rem;"></div>`;

  html += `<div style="margin-top:2rem; text-align:center; padding-bottom: 2rem;">
    <button id="btn-view-cart" style="background:linear-gradient(135deg, #f5a623 0%, #d48a1b 100%); color:#0a1929; border:none; padding:1rem 2rem; border-radius:10px; font-size:1.1rem; font-weight:700; cursor:pointer;">
      🛒 Voir mon panier et Commander
    </button>
  </div>`;

  document.getElementById('store-detail-content').innerHTML = html;
  window.currentStoreProducts = validProducts;
  renderClientProductsGrid(store.id, 'all', validProducts);
  if (typeof updateInlineCartCount === 'function') updateInlineCartCount();

  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const storeId = btn.getAttribute('data-store-id');
      const category = btn.getAttribute('data-category');
      filterClientProducts(storeId, category, btn, window.currentStoreProducts);
    });
  });

  document.getElementById('btn-view-cart')?.addEventListener('click', scrollToCart);
}

// ==========================================
// 🛒 RENDU DES PRODUITS (Catalog)
// ==========================================
function renderClientProductsGrid(storeId, categoryId, products) {
  const grid = document.getElementById('products-grid-detail');
  if (!grid) return;

  let filtered = products || [];
  if (categoryId && categoryId !== 'all') {
    filtered = filtered.filter(p => String(p.category_id) === String(categoryId));
  }

  if (filtered.length === 0) {
    grid.innerHTML = '<p style="text-align:center; padding:2rem; color:#6b7280;">Aucun produit disponible.</p>';
    return;
  }

  grid.innerHTML = filtered.map(product => {
    const productId = product.id;
    return `
      <div class="product-card" style="background:white; border-radius:10px; overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,0.1); transition:transform 0.2s;">
        <div style="height:120px; background:#f3f4f6; display:flex; align-items:center; justify-content:center; font-size:3rem;">
          ${product.icon || '📦'}
        </div>
        <div style="padding:1rem;">
          <h4 style="margin:0 0 0.5rem 0; color:#0a1929;">${product.name || 'Produit'}</h4>
          <p style="margin:0 0 0.5rem 0; color:#6b7280; font-size:0.85rem;">${product.description || 'Aucune description'}</p>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:1rem;">
            <strong style="color:#f5a623; font-size:1.2rem;">${(product.price || 0).toFixed(2)} $</strong>
            <button class="btn-add-to-cart" data-product-id="${productId}" data-store-id="${storeId}"
              style="padding:8px 16px; background:#10b981; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:0.85rem;">
              🛒 Ajouter
            </button>
          </div>
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.btn-add-to-cart').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const productId = btn.getAttribute('data-product-id');
      const storeId = btn.getAttribute('data-store-id');
      console.log('🛒 Ajout au panier:', productId, 'store:', storeId);
      if (typeof addToCart === 'function') addToCart(productId, storeId);
    });
  });
}

function filterClientProducts(store_id, categoryId, btnElement, allProducts) {
  document.querySelectorAll('.categories-bar .cat-btn').forEach(btn => {
    btn.style.background = '#f3f4f6';
    btn.style.color = '#374151';
  });
  btnElement.style.background = '#0a1929';
  btnElement.style.color = 'white';
  renderClientProductsGrid(store_id, categoryId, allProducts);
}

// ==========================================
// 🛒 PANIER — Chargement initial
// ==========================================
if (typeof window.cart === 'undefined') window.cart = [];

(function loadCartFromStorage() {
  try {
    const savedCart = localStorage.getItem('ruralgo_cart');
    if (savedCart) {
      window.cart = JSON.parse(savedCart);
      console.log(`🛒 [PANIER] ${window.cart.length} articles chargés`);
    }
  } catch (error) {
    console.error('❌ [PANIER] Erreur chargement:', error);
    window.cart = [];
  }
})();

function saveCartToStorage() {
  try { localStorage.setItem('ruralgo_cart', JSON.stringify(window.cart)); }
  catch (e) { console.error('❌ [PANIER] Sauvegarde échouée:', e); }
}

function updateInlineCartCount() {
  const countEl = document.getElementById('inline-cart-count');
  if (countEl && window.cart) {
    countEl.textContent = window.cart.reduce((s, c) => s + (c.qty || 1), 0);
  }
}

function updateCart() {
  if (!Array.isArray(window.cart)) window.cart = [];
  const cartCount = window.cart.reduce((sum, item) => sum + (item.qty || 1), 0);
  const cartTotal = window.cart.reduce((sum, item) => sum + ((item.price || 0) * (item.qty || 1)), 0);

  const countEl = document.getElementById('header-cart-count');
  if (countEl) countEl.textContent = cartCount;

  const totalEl = document.getElementById('cart-total');
  if (totalEl) totalEl.textContent = cartTotal.toFixed(2).replace('.', ',') + ' $';

  const cartItemsEl = document.getElementById('cart-items');
  if (cartItemsEl) renderCartItems(cartItemsEl);

  console.log(`✅ [PANIER] ${cartCount} articles, Total: ${cartTotal.toFixed(2)} $`);
}

function renderCartItems(container) {
  if (!container) return;
  if (window.cart.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="text-align:center; padding:3rem; color:#6b7280;">
        <div style="font-size:3rem; margin-bottom:1rem;">🛒</div>
        <h3 style="margin:0 0 0.5rem 0; color:#0a1929;">Votre panier est vide</h3>
        <p>Ajoutez des produits pour commencer.</p>
        <button id="btn-empty-stores" class="btn btn-primary" style="margin-top:1rem;">🛍️ Voir les commerces</button>
      </div>`;
    const summary = document.getElementById('cart-summary-section');
    if (summary) summary.style.display = 'none';
    document.getElementById('btn-empty-stores')?.addEventListener('click', showClientStores);
    return;
  }
  const summary = document.getElementById('cart-summary-section');
  if (summary) summary.style.display = 'block';

  container.innerHTML = window.cart.map((item, idx) => `
    <div class="cart-item" style="display:flex; align-items:center; gap:1rem; padding:1rem; border-bottom:1px solid #e5e7eb;">
      <div style="font-size:2.5rem;">${item.icon || '📦'}</div>
      <div style="flex:1;">
        <strong style="color:#0a1929;">${item.name}</strong><br>
        <span style="color:#6b7280; font-size:0.85rem;">${(item.price || 0).toFixed(2)} $ × ${item.qty || 1}</span>
      </div>
      <div style="display:flex; align-items:center; gap:0.5rem;">
        <button class="qty-btn" data-action="decrease" data-idx="${idx}" style="width:30px; height:30px; border-radius:50%; border:1px solid #0a1929; background:white; cursor:pointer; font-weight:bold;">−</button>
        <span style="font-weight:bold; min-width:30px; text-align:center;">${item.qty || 1}</span>
        <button class="qty-btn" data-action="increase" data-idx="${idx}" style="width:30px; height:30px; border-radius:50%; border:1px solid #0a1929; background:white; cursor:pointer; font-weight:bold;">+</button>
      </div>
      <strong style="color:#0a1929; min-width:80px; text-align:right;">${((item.price || 0) * (item.qty || 1)).toFixed(2)} $</strong>
      <button class="btn-remove-item" data-idx="${idx}" style="background:none; border:none; color:#ef4444; cursor:pointer; font-size:1.2rem; padding:0.5rem;">🗑️</button>
    </div>`).join('');

  attachCartItemListeners();
}

function attachCartItemListeners() {
  const c = document.getElementById('cart-items');
  if (!c) return;
  c.querySelectorAll('.qty-btn').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const idx = parseInt(b.getAttribute('data-idx'));
    if (b.getAttribute('data-action') === 'increase') window.cart[idx].qty = (window.cart[idx].qty || 1) + 1;
    else { window.cart[idx].qty = (window.cart[idx].qty || 1) - 1; if (window.cart[idx].qty <= 0) window.cart.splice(idx, 1); }
    saveCartToStorage(); updateCart();
    if (typeof updateCartSummary === 'function') updateCartSummary();
  }));
  c.querySelectorAll('.btn-remove-item').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    window.cart.splice(parseInt(b.getAttribute('data-idx')), 1);
    saveCartToStorage(); updateCart();
    if (typeof updateCartSummary === 'function') updateCartSummary();
    showToast('🗑️ Article retiré du panier');
  }));
}

function clearCart() {
  if (window.cart.length === 0) { showToast('🛒 Le panier est déjà vide'); return; }
  if (!confirm('🗑️ Vider complètement le panier ?')) return;
  window.cart = [];
  saveCartToStorage();
  updateCart();
  if (typeof updateInlineCartCount === 'function') updateInlineCartCount();
  showToast('✅ Panier vidé !');
}

async function scrollToCart() {
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const clientView = document.getElementById('view-client');
  if (clientView) { clientView.style.display = 'block'; clientView.classList.add('active'); }

  ['client-dashboard-section', 'stores-section', 'store-detail-section',
   'client-orders-section', 'client-order-detail-section', 'client-profile-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  document.getElementById('cart-section').style.display = 'block';
  updateCart();

  if (typeof updateCartSummary === 'function') await updateCartSummary();

  setTimeout(() => document.getElementById('cart-section').scrollIntoView({ behavior: 'smooth' }), 100);
  window.setActiveNavItem('nav-client', 2);
}

// ==========================================
// 📦 COMMANDES CLIENT
// ==========================================
function showClientOrders() {
  console.log("📦 [CLIENT] Affichage des commandes...");

  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const clientView = document.getElementById('view-client');
  if (clientView) { clientView.style.display = 'block'; clientView.classList.add('active'); }

  ['client-dashboard-section', 'stores-section', 'store-detail-section', 'cart-section',
   'client-profile-section', 'client-order-detail-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  document.getElementById('client-orders-section').style.display = 'block';
  renderClientOrders();
  window.setActiveNavItem('nav-client', 3);
}

async function renderClientOrders() {
  const list = document.getElementById('client-orders-list');
  if (!list) return;

  list.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement...</div>';

  try {
    if (!window.currentUser || !window.currentUser.id) {
      list.innerHTML = '<div style="text-align:center; padding:2rem;">🔑 Veuillez vous connecter</div>';
      return;
    }

    await loadOrdersFromDB(window.currentUser.id, 'client', true);
    const orders = window.appData.orders || [];

    if (orders.length === 0) {
      list.innerHTML = `
        <div style="text-align:center; padding:3rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">📦</div>
          <h3>Aucune commande</h3>
          <p>Vous n'avez pas encore passé de commande.</p>
          <button id="btn-empty-orders-stores" class="btn btn-primary" style="margin-top:1rem;">🛍️ Commencer mes achats</button>
        </div>`;
      document.getElementById('btn-empty-orders-stores')?.addEventListener('click', showClientStores);
      return;
    }

    list.innerHTML = orders.map(order => {
      const statusMeta = getClientOrderStatusMeta(order.status);
      const date = new Date(order.created_at || order.createdAt);
      const dateStr = date.toLocaleString('fr-CA');
      const orderNum = order.order_number || order.orderNumber || String(order.id).slice(0, 8);
      const canCancel = ['pending', 'confirmed'].includes(order.status);

      return `
        <div class="order-card" data-order-id="${order.id}" style="background:white; padding:1.25rem; border-radius:10px; border:1px solid #e5e7eb; border-left:5px solid ${statusMeta.color}; box-shadow:0 2px 4px rgba(0,0,0,0.05); margin-bottom:1rem; cursor:pointer;"
             onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'"
             onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.05)'">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.75rem; flex-wrap:wrap; gap:0.5rem;">
            <div>
              <strong style="font-size:1.1rem; color:#0a1929;">Commande #${orderNum}</strong>
              <span style="display:block; font-size:0.8rem; color:#6b7280; margin-top:2px;">${dateStr}</span>
            </div>
            <span style="background:${statusMeta.color}; color:white; padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">${statusMeta.label}</span>
          </div>
          <div style="font-size:0.9rem; color:#4b5563; margin-bottom:0.75rem; padding:0.75rem; background:#f9fafb; border-radius:6px;">
            <strong>🏪 Commerce :</strong> ${order.store_name || order.storeName || 'N/A'}<br>
            <strong>📍 Livraison :</strong> ${order.client_address || order.clientAddress || 'N/A'}<br>
            <strong>🚗 Livraison :</strong> ${(order.delivery_fee || order.deliveryFee || 0).toFixed(2)} $
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #e5e7eb; padding-top:0.75rem; flex-wrap:wrap; gap:0.5rem;">
            <span style="font-size:1.1rem; font-weight:bold; color:#0a1929;">💰 Total : ${(order.total || 0).toFixed(2)} $</span>
            <div style="display:flex; gap:0.5rem;">
              <button class="btn-view-detail" data-order-id="${order.id}" style="padding:6px 12px; background:#3b82f6; color:white; border:none; border-radius:6px; cursor:pointer; font-size:0.85rem;">🔎 Détails</button>
              ${canCancel ? `<button class="btn-cancel-order" data-order-id="${order.id}" style="padding:6px 12px; background:#ef4444; color:white; border:none; border-radius:6px; cursor:pointer; font-size:0.85rem;">❌ Annuler</button>` : ''}
            </div>
          </div>
        </div>`;
    }).join('');

    attachOrderCardListeners();
  } catch (error) {
    console.error("❌ [CLIENT] Erreur renderClientOrders:", error);
    list.innerHTML = `<div style="color:red; text-align:center; padding:2rem;">❌ Erreur : ${error.message}</div>`;
  }
}

function attachOrderCardListeners() {
  const list = document.getElementById('client-orders-list');
  if (!list) return;

  list.querySelectorAll('.btn-view-detail').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      showClientOrderDetail(btn.getAttribute('data-order-id'));
    });
  });
  list.querySelectorAll('.btn-cancel-order').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      cancelClientOrder(btn.getAttribute('data-order-id'));
    });
  });
}

// ==========================================
// 📋 DÉTAIL COMMANDE
// ==========================================
async function showClientOrderDetail(orderId) {
  console.log("📋 [CLIENT] Ouverture détail commande:", orderId);
  if (!orderId) {
    showToast("❌ ID de commande manquant");
    return;
  }

  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const clientView = document.getElementById('view-client');
  if (clientView) { clientView.style.display = 'block'; clientView.classList.add('active'); }

  ['client-dashboard-section', 'stores-section', 'store-detail-section', 'cart-section',
   'client-orders-section', 'client-profile-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  const detailSection = document.getElementById('client-order-detail-section');
  if (detailSection) detailSection.style.display = 'block';

  await renderClientOrderDetail(orderId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function renderClientOrderDetail(orderId) {
  const container = document.getElementById('client-order-detail-content');
  const subtitle = document.getElementById('client-order-detail-subtitle');
  if (!container) return;

  container.innerHTML = '<div style="text-align:center; padding:3rem; color:#6b7280;"><div style="font-size:2rem; margin-bottom:1rem;">⏳</div><h3>Chargement des détails...</h3></div>';

  try {
    const { data: order, error } = await supabaseClient
      .from('orders')
      .select(`
        *,
        store:stores!orders_store_id_fkey(name),
        billing_store:stores!orders_billing_store_id_fkey(name)
      `)
      .eq('id', orderId)
      .maybeSingle();

    if (error || !order) {
      container.innerHTML = `
        <div style="text-align:center; padding:3rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">❌</div>
          <h3 style="color:#0a1929;">Commande introuvable</h3>
          <p style="color:#6b7280; margin-bottom:1.5rem;">Cette commande n'existe pas ou vous n'y avez pas accès.</p>
          <button id="btn-fallback-dashboard" class="btn btn-outline" style="padding:10px 20px; margin:0 0.5rem;">🏠 Tableau de bord</button>
          <button id="btn-fallback-orders" class="btn btn-primary" style="padding:10px 20px; margin:0 0.5rem;">← Retour aux commandes</button>
        </div>`;

      document.getElementById('btn-fallback-dashboard')?.addEventListener('click', showClientDashboard);
      document.getElementById('btn-fallback-orders')?.addEventListener('click', showClientOrders);
      return;
    }

    if (subtitle) subtitle.textContent = `Commande ${order.order_number || order.id.slice(0, 8).toUpperCase()}`;

    const statusMeta = getClientOrderStatusMeta(order.status);
    const date = new Date(order.created_at).toLocaleString('fr-CA', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    const items = order.items || [];
    const itemsHTML = items.map(item => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:1rem; border-bottom:1px solid #f3f4f6;">
        <div style="display:flex; align-items:center; gap:1rem; flex:1;">
          <div style="width:48px; height:48px; background:#f9fafb; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:1.5rem;">${item.icon || '📦'}</div>
          <div>
            <strong style="color:#0a1929; display:block;">${item.name || 'Produit'}</strong>
            ${item.remarque ? `<span style="font-size:0.85rem; color:#6b7280; font-style:italic;">💬 ${item.remarque}</span>` : ''}
          </div>
        </div>
        <div style="text-align:right; min-width:100px;">
          <div style="font-weight:600; color:#0a1929;">${item.qty || 1} × ${(item.price || 0).toFixed(2)} $</div>
          <div style="font-weight:700; color:#f5a623; font-size:1.05rem;">${((item.price || 0) * (item.qty || 1)).toFixed(2)} $</div>
        </div>
      </div>`).join('');

    const history = order.status_history || [];
    const historyHTML = history.map(h => `
      <div style="display:flex; gap:1rem; padding:0.75rem 0; border-bottom:1px solid #f3f4f6;">
        <div style="width:32px; height:32px; background:#f3f4f6; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:1rem; flex-shrink:0;">${getStatusIcon(h.status)}</div>
        <div style="flex:1;">
          <div style="font-weight:600; color:#0a1929;">${getStatusLabel(h.status)}</div>
          <div style="font-size:0.85rem; color:#6b7280; margin-top:0.25rem;">${new Date(h.time).toLocaleString('fr-CA')}${h.note ? `<br><em style="color:#9ca3af;">${h.note}</em>` : ''}</div>
        </div>
      </div>`).join('');

    const addressHTML = order.client_address ? `
      <div style="background:#f9fafb; padding:1rem; border-radius:8px; margin-bottom:1rem; border-left:4px solid #f5a623;">
        <div style="font-size:0.75rem; color:#6b7280; text-transform:uppercase; font-weight:700; margin-bottom:0.25rem;">📍 Adresse de livraison</div>
        <div style="color:#0a1929; font-weight:500;">${order.client_address}</div>
      </div>` : '';

    const driverHTML = order.driver_name ? `
      <div style="background:#eff6ff; padding:1rem; border-radius:8px; margin-bottom:1rem; border-left:4px solid #3b82f6;">
        <div style="font-size:0.75rem; color:#6b7280; text-transform:uppercase; font-weight:700; margin-bottom:0.25rem;">🚗 Livreur assigné</div>
        <div style="color:#0a1929; font-weight:600;">${order.driver_name}</div>
        ${order.driver_phone ? `<div style="font-size:0.85rem; color:#3b82f6; margin-top:0.25rem;">📞 ${order.driver_phone}</div>` : ''}
      </div>` : '';

    const subtotal = parseFloat(order.subtotal || 0);
    const deliveryFee = parseFloat(order.delivery_fee || 0);
    const baseFee = parseFloat(order.delivery_base_fee || 0);
    const distFee = Math.max(0, deliveryFee - baseFee);
    const gst = parseFloat(order.gst_amount || 0);
    const qst = parseFloat(order.qst_amount || 0);
    const tip = parseFloat(order.tip || 0);
    const total = parseFloat(order.total || 0);

    let seniorDiscountHTML = '';
    if (order.is_senior) {
      const originalDelivery = baseFee + distFee;
      const discount = originalDelivery - deliveryFee;
      if (discount > 0) {
        seniorDiscountHTML = `
          <div style="display:flex; justify-content:space-between; padding:0.4rem 0; color:#1e40af; font-size:0.9rem;">
            <span style="padding-left:1rem;">👵 Rabais aîné (65+)</span>
            <span style="font-weight:600;">- ${discount.toFixed(2)} $</span>
          </div>`;
      }
    }

    container.innerHTML = `
      <div style="background:white; border-radius:12px; padding:1.5rem; box-shadow:0 4px 6px -1px rgba(0,0,0,0.1); border:1px solid #e5e7eb; max-width:800px; margin:0 auto;">

        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:1.5rem; padding-bottom:1rem; border-bottom:2px solid #f3f4f6; flex-wrap:wrap; gap:1rem;">
          <div>
            <h2 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1.5rem; font-weight:800;">
              Commande ${order.order_number || order.id.slice(0, 8).toUpperCase()}
            </h2>
            <div style="font-size:0.9rem; color:#6b7280;">📅 ${date}</div>
            ${order.store_name ? `<div style="font-size:0.9rem; color:#6b7280; margin-top:0.25rem;">🏪 ${order.store_name}</div>` : ''}
          </div>
          <span style="background:${statusMeta.color}; color:white; padding:0.5rem 1rem; border-radius:999px; font-weight:700; font-size:0.85rem; white-space:nowrap;">
            ${statusMeta.label}
          </span>
        </div>

        ${addressHTML}
        ${driverHTML}

        <h3 style="margin:1.5rem 0 1rem 0; color:#0a1929; font-size:1.1rem; font-weight:700;">🛒 Articles commandés</h3>
        <div style="border:1px solid #e5e7eb; border-radius:8px; overflow:hidden; background:white;">
          ${itemsHTML || '<div style="padding:1rem; color:#6b7280; text-align:center;">Aucun article</div>'}
        </div>

        <h3 style="margin:1.5rem 0 1rem 0; color:#0a1929; font-size:1.1rem; font-weight:700;">💰 Facturation détaillée</h3>
        <div style="background:#f9fafb; border-radius:8px; padding:1.25rem; border:1px solid #e5e7eb;">
          <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
            <span style="color:#4b5563;">Sous-total articles</span>
            <span style="font-weight:600; color:#0a1929;">${subtotal.toFixed(2)} $</span>
          </div>

          <div style="margin-top:0.5rem; padding-top:0.5rem; border-top:1px dashed #d1d5db;">
            <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.9rem; color:#4b5563;">
              <span>Frais de livraison</span>
              <span style="font-weight:600;">${deliveryFee.toFixed(2)} $</span>
            </div>
            <div style="display:flex; justify-content:space-between; padding:0.2rem 0 0.2rem 1rem; font-size:0.8rem; color:#9ca3af;">
              <span>• Frais de base (forfait)</span>
              <span>${baseFee.toFixed(2)} $</span>
            </div>
            <div style="display:flex; justify-content:space-between; padding:0.2rem 0 0.2rem 1rem; font-size:0.8rem; color:#9ca3af;">
              <span>• Distance (${order.delivery_distance_km || 0} km)</span>
              <span>${distFee.toFixed(2)} $</span>
            </div>
            ${seniorDiscountHTML}
          </div>

          <div style="margin-top:0.5rem; padding-top:0.5rem; border-top:1px dashed #d1d5db;">
            <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.9rem; color:#4b5563;">
              <span>Taxes</span>
              <span style="font-weight:600;">${(gst + qst).toFixed(2)} $</span>
            </div>
            <div style="display:flex; justify-content:space-between; padding:0.2rem 0 0.2rem 1rem; font-size:0.8rem; color:#9ca3af;">
              <span>• TPS (GST)</span>
              <span>${gst.toFixed(2)} $</span>
            </div>
            <div style="display:flex; justify-content:space-between; padding:0.2rem 0 0.2rem 1rem; font-size:0.8rem; color:#9ca3af;">
              <span>• TVQ (QST)</span>
              <span>${qst.toFixed(2)} $</span>
            </div>
          </div>

          ${tip > 0 ? `
          <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.9rem; color:#4b5563;">
            <span>Pourboire</span>
            <span style="font-weight:600;">${tip.toFixed(2)} $</span>
          </div>` : ''}

          <div style="display:flex; justify-content:space-between; margin-top:1rem; padding-top:1rem; border-top:2px solid #d1d5db; font-size:1.25rem; font-weight:800; color:#0a1929;">
            <span>TOTAL PAYÉ</span>
            <span style="color:#f5a623;">${total.toFixed(2)} $</span>
          </div>
        </div>

        <h3 style="margin:1.5rem 0 1rem 0; color:#0a1929; font-size:1.1rem; font-weight:700;">📜 Historique des statuts</h3>
        <div style="border:1px solid #e5e7eb; border-radius:8px; padding:1rem; background:white;">
          ${historyHTML || '<div style="color:#6b7280; text-align:center; padding:1rem;">Aucun historique disponible</div>'}
        </div>

        <div style="margin-top:1.5rem; display:flex; gap:0.75rem; flex-wrap:wrap; justify-content:flex-end;">
          ${['pending', 'confirmed', 'searching_driver'].includes(order.status) ?
            `<button id="btn-cancel-order" data-order-id="${order.id}" class="btn" style="padding:10px 20px; background:#ef4444; color:white; border:none; border-radius:8px; cursor:pointer; font-weight:600; font-size:0.95rem;">❌ Annuler la commande</button>` : ''}
          <button id="btn-back-orders" class="btn" style="padding:10px 20px; background:white; color:#4b5563; border:1px solid #d1d5db; border-radius:8px; cursor:pointer; font-weight:600; font-size:0.95rem;">← Retour aux commandes</button>
          <button id="btn-back-dashboard" class="btn" style="padding:10px 20px; background:#0a1929; color:white; border:none; border-radius:8px; cursor:pointer; font-weight:600; font-size:0.95rem;">🏠 Tableau de bord</button>
        </div>

      </div>`;

    const btnCancel = document.getElementById('btn-cancel-order');
    if (btnCancel) {
      btnCancel.addEventListener('click', () => cancelClientOrder(btnCancel.getAttribute('data-order-id')));
    }

    document.getElementById('btn-back-orders')?.addEventListener('click', showClientOrders);
    document.getElementById('btn-back-dashboard')?.addEventListener('click', showClientDashboard);

  } catch (error) {
    console.error("❌ [CLIENT] Erreur critique renderClientOrderDetail:", error);
    container.innerHTML = `
      <div style="text-align:center; padding:3rem; color:#ef4444;">
        <div style="font-size:3rem; margin-bottom:1rem;">⚠️</div>
        <h3 style="color:#0a1929;">Erreur de chargement</h3>
        <p style="color:#6b7280; margin-bottom:1.5rem; font-family:monospace; font-size:0.85rem;">${error.message}</p>
        <button id="btn-error-dashboard" class="btn btn-outline" style="padding:10px 20px; margin:0 0.5rem;">🏠 Tableau de bord</button>
        <button id="btn-error-orders" class="btn btn-primary" style="padding:10px 20px; margin:0 0.5rem;">← Retour aux commandes</button>
      </div>`;

    document.getElementById('btn-error-dashboard')?.addEventListener('click', showClientDashboard);
    document.getElementById('btn-error-orders')?.addEventListener('click', showClientOrders);
  }
}

async function cancelClientOrder(orderId) {
  if (!confirm('Voulez-vous vraiment annuler cette commande ?')) return;
  try {
    showToast('⏳ Annulation en cours...');
    const { error } = await supabaseClient.from('orders').update({ status: 'cancelled' }).eq('id', orderId);
    if (error) throw error;
    showToast('✅ Commande annulée');
    showClientOrders();
  } catch (err) {
    console.error("❌ [CLIENT] Erreur cancelClientOrder:", err);
    showToast('❌ Erreur : ' + err.message);
  }
}

// ==========================================
// 💳 MISE À JOUR DU PANIER (avec distance précise)
// ==========================================
async function updateCartSummary() {
  console.log('📏 [CART] updateCartSummary called');
  const cartItems = window.cart || [];
  const user = window.currentUser;

  if (!user || cartItems.length === 0) {
    const summary = document.getElementById('cart-summary-section');
    if (summary) summary.style.display = 'none';
    return;
  }

  const summary = document.getElementById('cart-summary-section');
  if (summary) summary.style.display = 'block';

  // 1. Paramètres
  const settings = (window._appSettingsCache || window.appSettings || {});
  const baseFee = Number(settings.delivery_base_fee) || 7.00;
  const perKm = Number(settings.delivery_per_km_fee) || 1.00;
  const gstRate = Number(settings.gst_rate) || 0.05;
  const qstRate = Number(settings.qst_rate) || 0.09975;
  const seniorRate = Number(settings.senior_discount_rate) || 0.35;

  // 2. Sous-total
  let subtotal = 0;
  cartItems.forEach(item => {
    const cleanPrice = parseFloat(String(item.price).replace(/[^\d.-]/g, '')) || 0;
    const qty = parseInt(item.qty) || 1;
    subtotal += (cleanPrice * qty);
  });

  // 3. Distance précise
  const storeId = cartItems[0] ? (cartItems[0].store_id || cartItems[0].storeId) : null;
  let distance = 0;

  if (storeId) {
    const clientAddress = user.address || user.adresse || null;
    distance = await calculatePreciseDistance(storeId, user.lat, user.lng, clientAddress);

    if (distance === 0) {
      console.error('❌ [CART] Distance calculation failed');
      const cartVisible = document.getElementById('cart-section')?.style.display === 'block';
      if (cartVisible) showToast('⚠️ Impossible de calculer la distance. Vérifiez votre adresse.');
      return;
    }
  } else {
    console.error('❌ [CART] Missing store ID');
    const cartVisible = document.getElementById('cart-section')?.style.display === 'block';
    if (cartVisible) showToast('⚠️ Commerce non spécifié');
    return;
  }

  window.currentDeliveryDistance = distance;

  const is_senior = user.is_senior || false;
  const is_first_nation = user.is_first_nation || false;

  let delivery_fee = baseFee + (perKm * distance);
  const seniorSaving = is_senior ? (delivery_fee * seniorRate) : 0;
  if (is_senior) delivery_fee = delivery_fee - seniorSaving;

  let gst_amount = 0, qst_amount = 0;
  if (!is_first_nation) {
    gst_amount = subtotal * gstRate;
    qst_amount = (subtotal + gst_amount) * qstRate;
  }

  const total = subtotal + delivery_fee + gst_amount + qst_amount;
  const fmt = (n) => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' $';

  // 4. Adresse de ramassage
  const store = storeId ? (window.appData.stores || []).find(s => String(s.id) === String(storeId)) : null;
  const pickupAddrEl = document.getElementById('cart-pickup-address');
  if (pickupAddrEl) {
    pickupAddrEl.textContent = store ? (store.address || 'Adresse du commerce non disponible') : 'Commerce non spécifié';
  }

  // 5. Adresse de livraison
  const clientAddress = user.address || user.adresse || 'Adresse non spécifiée';
  const elAddress = document.getElementById('cart-delivery-address');
  if (elAddress) {
    elAddress.textContent = clientAddress;
    elAddress.style.cursor = 'pointer';
    elAddress.onclick = function() {
      if (typeof window.openEditProfileModal === 'function') window.openEditProfileModal();
    };
  }

  // 6. UI
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  setText('cart-subtotal', fmt(subtotal));
  setText('cart-distance', `~ ${distance.toFixed(1)} km`);
  setText('cart-delivery-fee', fmt(delivery_fee));
  setText('cart-taxes', fmt(gst_amount + qst_amount));
  setText('cart-total', fmt(total));

  const bd = document.getElementById('cart-fee-breakdown');
  if (bd) {
    let rows = `<div style="display:flex; justify-content:space-between; margin-bottom:0.25rem;"><span>Frais de base</span><span>${fmt(baseFee)}</span></div>`;
    rows += `<div style="display:flex; justify-content:space-between; margin-bottom:0.25rem;"><span>Distance (${distance.toFixed(1)} km × ${fmt(perKm)})</span><span>${fmt(perKm * distance)}</span></div>`;
    if (is_senior) rows += `<div style="display:flex; justify-content:space-between; margin-bottom:0.25rem; color:#1e40af;"><span>Rabais aîné 65+</span><span>− ${fmt(seniorSaving)}</span></div>`;
    bd.innerHTML = rows;
  }

  const tb = document.getElementById('cart-tax-breakdown');
  if (tb) {
    let taxRows = `<div style="display:flex; justify-content:space-between; margin-bottom:0.25rem;"><span>TPS (GST)</span><span>${fmt(gst_amount)}</span></div>`;
    taxRows += `<div style="display:flex; justify-content:space-between; margin-bottom:0.25rem;"><span>TVQ (QST)</span><span>${fmt(qst_amount)}</span></div>`;
    tb.innerHTML = taxRows;
  }

  // 7. Solde & bouton
  const currentBalance = parseFloat(user.wallet_balance || 0);
  const elBalance = document.getElementById('cart-wallet-balance');
  if (elBalance) elBalance.textContent = fmt(currentBalance);

  const btnCheckout = document.getElementById('btn-go-to-checkout');
  const warning = document.getElementById('cart-balance-warning');

  if (btnCheckout && warning) {
    if (currentBalance < total) {
      warning.style.display = 'block';
      btnCheckout.disabled = true;
      btnCheckout.style.background = '#cbd5e1';
      btnCheckout.style.cursor = 'not-allowed';
      btnCheckout.textContent = '⚠️ Solde insuffisant';
    } else {
      warning.style.display = 'none';
      btnCheckout.disabled = false;
      btnCheckout.style.background = '#f5a623';
      btnCheckout.style.cursor = 'pointer';
      btnCheckout.textContent = '💳 Passer la commande →';
    }
  }

  console.log('✅ [CART] Summary updated:', { distance: distance.toFixed(2) + ' km', delivery_fee: delivery_fee.toFixed(2) + ' $', total: total.toFixed(2) + ' $' });
}

function showCheckoutConfirmation() {
  const cartItems = window.cart || [];
  if (cartItems.length === 0) return showToast("❌ Votre panier est vide");

  const user = window.currentUser;
  if (!user) return showToast("❌ Veuillez vous connecter");

  const settings = (window._appSettingsCache || {});
  const baseFee = Number(settings.delivery_base_fee) || 7.00;
  const perKm = Number(settings.delivery_per_km_fee) || 1.00;
  const gstRate = Number(settings.gst_rate) || 0.05;
  const qstRate = Number(settings.qst_rate) || 0.09975;
  const seniorRate = Number(settings.senior_discount_rate) || 0.35;

  let subtotal = 0;
  cartItems.forEach(item => {
    const cleanPrice = parseFloat(String(item.price).replace(/[^\d.-]/g, '')) || 0;
    const qty = parseInt(item.qty) || 1;
    subtotal += (cleanPrice * qty);
  });

  let distance = parseFloat(window.currentDeliveryDistance || 0);
  const storeId = cartItems[0] ? (cartItems[0].store_id || cartItems[0].storeId) : null;

  if (distance === 0) {
    console.error('❌ [CHECKOUT] No distance available — cart summary must run first');
    showToast('⚠️ Distance non calculée. Retournez au panier.');
    return;
  }

  const is_senior = user.is_senior || false;
  const is_first_nation = user.is_first_nation || false;

  let delivery_fee = baseFee + (perKm * distance);
  if (is_senior) delivery_fee = delivery_fee * (1 - seniorRate);

  let gst_amount = 0, qst_amount = 0;
  if (!is_first_nation) {
    gst_amount = subtotal * gstRate;
    qst_amount = (subtotal + gst_amount) * qstRate;
  }

  const total = subtotal + delivery_fee + gst_amount + qst_amount;
  const currentBalance = parseFloat(user.wallet_balance || 0);

  window.pendingOrderData = {
    store_id: storeId,
    items: cartItems,
    client_address: user.address || user.adresse || 'Adresse non spécifiée',
    client_lat: user.lat || null,
    client_lng: user.lng || null,
    delivery_distance_km: distance,
    tip: 0,
    is_senior: is_senior,
    is_first_nation: is_first_nation,
    total_amount: total
  };

  console.log("✅ [PANIER] Données prêtes pour l'envoi:", window.pendingOrderData);

  document.getElementById('checkout-confirmation-section').style.display = 'block';
  document.getElementById('checkout-confirm-total').textContent = total.toFixed(2).replace('.', ',') + ' $';
  document.getElementById('checkout-confirm-remaining').textContent = Math.max(0, currentBalance - total).toFixed(2).replace('.', ',') + ' $';

  document.getElementById('checkout-confirmation-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function hideCheckoutConfirmation() {
  document.getElementById('checkout-confirmation-section').style.display = 'none';
}

async function confirmAndPay() {
  if (!window.pendingOrderData) {
    showToast("❌ Erreur: Données de commande manquantes");
    return;
  }

  if (typeof window.createOrder !== 'function') {
    console.error("❌ [PANIER] window.createOrder n'est pas défini. 18-orders.js a-t-il chargé ?");
    showToast("❌ Module de commande indisponible. Rechargez la page.");
    return;
  }

  const uid = (window.currentUser && window.currentUser.id) || null;
  if (!uid) {
    try {
      const { data: sess } = await supabaseClient.auth.getUser();
      if (sess?.user?.id) {
        window.currentUser = { ...(window.currentUser || {}), id: sess.user.id };
        localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
      }
    } catch (e) {}
  }
  if (!window.currentUser?.id) {
    showToast("❌ Session expirée, reconnectez-vous.");
    return;
  }

  const btnConfirm = document.getElementById('btn-final-confirm');
  if (btnConfirm) { btnConfirm.disabled = true; btnConfirm.textContent = '⏳ Traitement...'; }

  try {
    console.log("🚀 [PANIER] Envoi des données à createOrder:", window.pendingOrderData);

    const result = await window.createOrder(window.pendingOrderData);

    if (!result || typeof result !== 'object') {
      throw new Error("createOrder a retourné undefined (voir console)");
    }

    const { order, error } = result;

    if (error || !order) {
      const msg = (error && (error.message || (error.error && error.error.message))) || "Erreur inconnue";
      console.error("❌ [PANIER] Erreur détaillée :", error);
      showToast("❌ " + msg);
      if (btnConfirm) { btnConfirm.disabled = false; btnConfirm.textContent = '✅ Confirmer et Payer'; }
      return;
    }

    showToast(`✅ Commande ${order.order_number} payée avec succès !`);
    window.pendingOrderData = null;

    if (typeof showClientOrders === 'function') showClientOrders();
    else if (typeof showClientDashboard === 'function') showClientDashboard();

  } catch (err) {
    console.error("❌ [PANIER] Exception confirmAndPay:", err);
    showToast("❌ " + (err.message || "Erreur inattendue"));
    if (btnConfirm) { btnConfirm.disabled = false; btnConfirm.textContent = '✅ Confirmer et Payer'; }
  }
}

// ==========================================
// 🔍 RECHERCHE GLOBALE
// ==========================================
let searchTimeout;
function handleSearch(query) {
  clearTimeout(searchTimeout);
  const suggestionsDiv = document.getElementById('search-suggestions');
  if (!suggestionsDiv) return;
  if (!query || query.length < 2) {
    suggestionsDiv.style.display = 'none';
    return;
  }
  searchTimeout = setTimeout(() => {
    performSearch(query.toLowerCase());
  }, 300);
}

async function performSearch(query) {
  const suggestionsDiv = document.getElementById('search-suggestions');
  if (!suggestionsDiv) return;

  const stores = window.appData.stores || [];
  const products = window.appData.products || [];
  let results = [];

  const matchingProducts = products.filter(p =>
    p.available !== false && (p.name && p.name.toLowerCase().includes(query) || (p.description && p.description.toLowerCase().includes(query)))
  ).slice(0, 5);
  matchingProducts.forEach(p => {
    const store = stores.find(s => String(s.id) === String(p.store_id));
    results.push({
      type: 'product', id: p.id, store_id: p.store_id,
      icon: '🛍️', title: p.name,
      subtitle: `${store ? store.name : 'Commerce'} • ${p.price} $`
    });
  });

  const matchingStores = stores.filter(s =>
    s.name && s.name.toLowerCase().includes(query) || (s.type && s.type.toLowerCase().includes(query))
  ).slice(0, 3);
  matchingStores.forEach(s => {
    results.push({
      type: 'store', id: s.id, icon: s.icon || '🏪',
      title: s.name, subtitle: s.type || 'Commerce'
    });
  });

  if (results.length === 0) {
    suggestionsDiv.innerHTML = '<div style="text-align:center; color:#999; padding:1rem;">Aucun résultat</div>';
  } else {
    suggestionsDiv.innerHTML = results.map((r, idx) => `
      <div class="search-result-item" data-type="${r.type}" data-id="${r.id}" data-store-id="${r.store_id || ''}" style="padding:0.8rem; cursor:pointer; border-bottom:1px solid #eee; display:flex; align-items:center; gap:1rem;">
        <div style="font-size:1.5rem;">${r.icon}</div>
        <div style="flex:1;">
          <div style="font-weight:bold; color:#0a1929;">${r.title}</div>
          <div style="font-size:0.85rem; color:#666;">${r.subtitle}</div>
        </div>
      </div>
    `).join('');

    suggestionsDiv.querySelectorAll('.search-result-item').forEach(item => {
      item.addEventListener('click', () => {
        const type = item.getAttribute('data-type');
        const id = item.getAttribute('data-id');
        const store_id = item.getAttribute('data-store-id');
        handleSearchClick(type, id, store_id);
      });
    });
  }
  suggestionsDiv.style.display = 'block';
}

function handleSearchClick(type, id, store_id) {
  const suggestionsDiv = document.getElementById('search-suggestions');
  if (suggestionsDiv) suggestionsDiv.style.display = 'none';
  const searchInput = document.getElementById('global-search');
  if (searchInput) searchInput.value = '';

  if (type === 'product') {
    if (typeof openStoreDetail === 'function') openStoreDetail(store_id);
  } else if (type === 'store') {
    if (typeof openStoreDetail === 'function') openStoreDetail(id);
  }
}

// ==========================================
// 🏪 LANDING PAGE STORES
// ==========================================
function renderLandingStores() {
  const g = document.getElementById('landing-stores-grid');
  if (!g) return;

  const stores = window.appData.stores || [];
  const products = window.appData.products || [];

  const activeStores = stores.filter(s =>
    s.status === 'active' &&
    (s.forfait === 3 || s.forfait === 4 || s.forfait === '3' || s.forfait === '4')
  );

  if (activeStores.length === 0) {
    g.innerHTML = '<p style="text-align:center; color:#666; grid-column:1/-1; padding:2rem; background:white; border-radius:12px;">🏪 Aucun commerce partenaire disponible pour le moment.</p>';
    return;
  }

  g.innerHTML = activeStores.map(s => {
    const count = products.filter(p => String(p.store_id) === String(s.id) && p.available !== false).length;
    const badge = s.forfait === 4 || s.forfait === '4'
      ? '<span style="position:absolute; top:10px; right:10px; background:#f5a623; color:#0a1929; font-size:0.7rem; padding:4px 10px; border-radius:20px; font-weight:bold; box-shadow:0 2px 8px rgba(245,166,35,0.3);">👑 PREMIUM</span>'
      : '<span style="position:absolute; top:10px; right:10px; background:#0a1929; color:white; font-size:0.7rem; padding:4px 10px; border-radius:20px; font-weight:bold; box-shadow:0 2px 8px rgba(10,25,41,0.3);">🚀 CROISSANCE</span>';

    return `
      <div class="landing-store-card" data-store-id="${s.id}"
        style="background:white; border-radius:12px; padding:1.5rem; border:1px solid #e5e7eb; cursor:pointer; text-align:center; transition: all 0.3s ease; box-shadow: 0 2px 8px rgba(0,0,0,0.05); position:relative; overflow:hidden;"
        onmouseover="this.style.transform='translateY(-5px)'; this.style.boxShadow='0 10px 20px rgba(0,0,0,0.1)'; this.style.borderColor='#f5a623'"
        onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 8px rgba(0,0,0,0.05)'; this.style.borderColor='#e5e7eb'">
        ${badge}
        <div style="font-size:3rem; margin-bottom:1rem;">${s.icon || '🏪'}</div>
        <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1.1rem; font-weight:700;">${s.name}</h3>
        <p style="margin:0 0 0.5rem 0; color:#f5a623; font-size:0.85rem; font-weight:600;">${s.type || 'Commerce'}</p>
        <p style="margin:0 0 1rem 0; color:#6b7280; font-size:0.85rem;">📍 ${s.address || 'Adresse non précisée'}</p>
        <p style="color:#0a1929; font-size:0.85rem; margin-top:0.5rem; font-weight:bold;">📦 ${count} produit(s)</p>
        <div style="padding:0.6rem; background:#0a1929; color:white; border-radius:6px; font-weight:bold; font-size:0.9rem; margin-top:1rem;">
          Voir les produits →
        </div>
      </div>
    `;
  }).join('');

  g.querySelectorAll('.landing-store-card').forEach(card => {
    card.addEventListener('click', () => {
      const storeId = card.getAttribute('data-store-id');
      openStoreFromLanding(storeId);
    });
  });

  console.log(`✅ [LANDING] ${activeStores.length} commerces partenaires affichés`);
}

function openStoreFromLanding(store_id) {
  if (!window.currentUser) {
    showToast('🔑 Connectez-vous pour voir les commerces');
    setTimeout(() => { if (typeof openChooseTypeModal === 'function') openChooseTypeModal(); }, 1000);
    return;
  }
  openStoreDetail(store_id);
}

// ==========================================
// 👤 DASHBOARD CLIENT
// ==========================================
async function loadClientDashboard() {
  console.log("👤 [CLIENT] Chargement du dashboard...");
  if (!window.currentUser || !window.currentUser.id) return;

  const nameEl = document.getElementById('client-dashboard-name');
  if (nameEl) nameEl.textContent = window.currentUser.name || 'Client';

  try {
    let orders = [];
    if (typeof window.getClientOrders === 'function') {
      const result = await window.getClientOrders(window.currentUser.id);
      orders = result.data || [];
    } else {
      const { data } = await supabaseClient
        .from('orders')
        .select('*')
        .eq('client_id', window.currentUser.id)
        .order('created_at', { ascending: false });
      orders = data || [];
    }

    window._clientOrders = orders;

    renderClientActiveDelivery(orders);
    renderClientStats(orders);
    renderClientRecentProducts(orders);
    await renderFeaturedStores();
    updateQuickCartCount();

    if (window.RuralGoBannerState) {
      window.RuralGoBannerState.sync('client', { orders });
    }

    console.log("✅ [CLIENT] Dashboard chargé:", orders.length, "commandes");
  } catch (err) {
    console.error("❌ [CLIENT] Erreur dashboard:", err);
  }
}

const ACTIVE_STATUSES = [
  'confirmed', 'searching_driver', 'driver_assigned',
  'driver_to_store', 'at_store', 'picked_up', 'driver_to_client'
];

function renderClientActiveDelivery(orders) {
  const container = document.getElementById('client-active-delivery');
  const section = document.getElementById('client-active-delivery-container');
  if (!container) return;

  const active = (orders || []).filter(o => ACTIVE_STATUSES.includes(o.status));

  const titleEl = document.querySelector('#client-active-delivery-container .section-title');
  if (titleEl) {
    titleEl.textContent = active.length > 0
      ? `🚗 Livraisons en cours (${active.length})`
      : '🚗 Livraisons en cours';
  }

  if (active.length === 0) {
    if (section) section.style.display = 'none';
    container.innerHTML = '';
    return;
  }
  if (section) section.style.display = 'block';

  container.innerHTML = active.map(buildActiveCard).join('');

  container.querySelectorAll('.active-delivery-card').forEach(card => {
    if (card.__bound) return; card.__bound = true;
    card.addEventListener('click', (e) => {
      if (e.target.closest('.btn-detail-view')) return;
      showClientOrderDetail(card.getAttribute('data-order-id'));
    });
  });
  container.querySelectorAll('.btn-detail-view').forEach(btn => {
    if (btn.__bound) return; btn.__bound = true;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showClientOrderDetail(btn.getAttribute('data-order-id'));
    });
  });
}

function buildActiveCard(order) {
  const progress = computeDeliveryProgress(order.status);
  const eta = computeDeliveryETA(order);
  const statusMeta = getClientOrderStatusMeta(order.status);
  const statusColor = statusMeta.color || '#3b82f6';
  const statusLabel = getDeliveryStatusLabel(order.status);
  const distance = order.delivery_distance_km ? `${order.delivery_distance_km} km` : '—';
  const storeName = order.store_name || 'Livraison autonome';
  const fullAddress = order.client_address || 'Adresse non spécifiée';
  const safeId = String(order.id).replace(/"/g, '&quot;');
  const safeStore = (storeName || '').replace(/</g, '&lt;');
  const safeAddr = (fullAddress || '').replace(/</g, '&lt;');

  return `
    <div class="active-delivery-card" data-order-id="${safeId}"
         style="background:white; padding:1.25rem; border-radius:12px; margin-bottom:0.85rem;
                border-left:4px solid ${statusColor}; box-shadow:0 2px 8px rgba(0,0,0,0.05); cursor:pointer;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.75rem; gap:1rem;">
        <div style="flex:1; min-width:0;">
          <h4 style="margin:0 0 0.35rem 0; color:#0a1929; font-size:1rem;">📦 ${safeStore}</h4>
          <p style="margin:0; color:#6b7280; font-size:0.9rem; line-height:1.4; word-break:break-word;">
            📍 ${safeAddr}
          </p>
        </div>
        <div style="font-weight:700; color:${statusColor}; white-space:nowrap;">${eta}</div>
      </div>
      <div style="background:#e5e7eb; border-radius:8px; height:8px; overflow:hidden; margin-bottom:0.75rem;">
        <div style="background:${statusColor}; height:100%; width:${progress}%; transition:width 0.5s;"></div>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
        <span style="font-size:0.85rem; color:#6b7280;">${statusLabel} • ${distance}</span>
        <button class="btn-detail-view" data-order-id="${safeId}"
                style="padding:6px 12px; background:#f1f5f9; border:1px solid #d1d5db; border-radius:6px; cursor:pointer; font-size:0.85rem; white-space:nowrap;">👁️ Détails</button>
      </div>
    </div>`;
}

function computeDeliveryProgress(status) {
  const map = { 'confirmed': 15, 'searching_driver': 30, 'driver_assigned': 45, 'driver_to_store': 60, 'at_store': 70, 'picked_up': 80, 'driver_to_client': 92 };
  return map[status] || 10;
}

function computeDeliveryETA(order) {
  const km = parseFloat(order.delivery_distance_km || 0);
  const speedKmh = 40;
  const prepMin = order.status === 'driver_to_client' ? 5 : 15;
  const travelMin = Math.round((km / speedKmh) * 60);
  return `${Math.max(1, travelMin + prepMin)} min`;
}

function getDeliveryStatusLabel(status) {
  const map = { 'confirmed': 'Commande confirmée', 'searching_driver': 'Recherche d\'un livreur', 'driver_assigned': 'Livreur assigné', 'driver_to_store': 'Livreur vers le commerce', 'at_store': 'Livreur au commerce', 'picked_up': 'Commande récupérée', 'driver_to_client': 'Livreur en route' };
  return map[status] || 'En cours';
}

function shortenAddress(addr) {
  if (!addr) return 'Destination';
  const parts = addr.split(',');
  return parts[parts.length - 1].trim() || addr;
}

function renderClientStats(orders) {
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const delivered = orders.filter(o => ['delivered', 'completed'].includes(o.status));
  const monthly = orders.filter(o => new Date(o.created_at) >= firstOfMonth);
  const totalSpent = delivered.reduce((sum, o) => sum + parseFloat(o.total || 0), 0);
  const uniqueProducts = new Set();
  delivered.forEach(o => (o.items || []).forEach(i => uniqueProducts.add(i.id || i.name)));
  const wallet = parseFloat(window.currentUser.wallet_balance || 0);

  setText('client-stat-orders', orders.length);
  setText('client-stat-orders-trend', `${monthly.length} ce mois`);
  setText('client-stat-spent', `${totalSpent.toFixed(2)} $`);
  setText('client-stat-wallet', `${wallet.toFixed(2)} $`);
  setText('client-stat-products', uniqueProducts.size);
}

function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

function renderClientRecentProducts(orders) {
  const container = document.getElementById('client-recent-products');
  if (!container) return;

  const delivered = orders.filter(o => ['delivered', 'completed'].includes(o.status));
  const seen = new Set();
  const recent = [];
  delivered.forEach(o => {
    (o.items || []).forEach(item => {
      const key = item.id || item.name;
      if (!seen.has(key)) { seen.add(key); recent.push({ ...item, order_id: o.id, store_id: o.store_id }); }
    });
  });

  const top = recent.slice(0, 8);
  if (top.length === 0) {
    container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:2rem; color:#6b7280;"><div style="font-size:2rem; margin-bottom:0.5rem;">🛒</div><h3>Aucun produit commandé</h3><p>Vos produits récemment commandés apparaîtront ici.</p><button id="btn-recent-stores" class="btn btn-primary" style="margin-top:1rem;">🏪 Explorer les commerces</button></div>`;
    document.getElementById('btn-recent-stores')?.addEventListener('click', showClientStores);
    return;
  }

  container.innerHTML = top.map(item => `
    <div class="recent-product-card" data-product-id="${item.id}" data-store-id="${item.store_id}" style="background:white; border-radius:10px; padding:1rem; border:1px solid #e5e7eb; cursor:pointer; transition:transform 0.2s;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">
      <div style="font-size:2rem; margin-bottom:0.5rem;">${item.icon || '📦'}</div>
      <h4 style="margin:0 0 0.3rem 0; color:#0a1929; font-size:0.95rem;">${item.name || 'Produit'}</h4>
      <p style="margin:0; color:#6b7280; font-size:0.8rem;">Commandé récemment</p>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.75rem;">
        <span style="font-weight:700; color:#f5a623;">${(item.price || 0).toFixed(2)} $</span>
        <span style="font-size:0.8rem; color:#3b82f6; font-weight:600;">🔄 Commander</span>
      </div>
    </div>`).join('');

  container.querySelectorAll('.recent-product-card').forEach(card => {
    card.addEventListener('click', () => {
      const productId = card.getAttribute('data-product-id');
      const storeId = card.getAttribute('data-store-id');
      reorderProduct(productId, storeId);
    });
  });
}

async function reorderProduct(productId, storeId) {
  console.log("🔄 [CLIENT] Re-commande:", productId, "store:", storeId);
  let product = (window.appData.products || []).find(p => String(p.id) === String(productId));
  if (!product) {
    const { data } = await supabaseClient.from('products').select('*').eq('id', productId).maybeSingle();
    product = data;
  }
  if (!product) { showToast("❌ Produit introuvable"); return; }
  if (product.available === false) { showToast("⚠️ Ce produit n'est plus disponible"); return; }
  window.currentStoreId = storeId;
  if (typeof addToCart === 'function') addToCart(product, storeId);
  scrollToCart();
}

function updateQuickCartCount() {
  const count = (window.cart || []).reduce((s, i) => s + (parseInt(i.qty || 1)), 0);
  const el = document.getElementById('quick-cart-count');
  if (el) el.textContent = count;
}

// ==========================================
// 🏪 COMMERCES EN VEDETTE (Dashboard teaser)
// ==========================================
async function renderFeaturedStores() {
  const container = document.getElementById('featured-stores-grid');
  if (!container) return;

  // ✅ Self-heal: if stores not loaded yet (fresh deploy), load them now
  let stores = _stores();
  if (stores.length === 0 && typeof loadStoresFromDB === 'function') {
    try { await loadStoresFromDB(true); stores = _stores(); }
    catch (e) { console.warn('⚠️ [FEATURED] loadStoresFromDB failed:', e); }
  }

  const allActive = stores.filter(s => s.status === 'active');
  const withStatus = allActive.map(s => ({ store: s, status: window.getStoreStatus(s) }));
  withStatus.sort((a, b) => (b.status.isOpen ? 1 : 0) - (a.status.isOpen ? 1 : 0));
  const featured = withStatus.slice(0, 3);

  const products = _products();

  if (featured.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:#6b7280; grid-column:1/-1; padding:2rem;">Aucun commerce partenaire pour le moment.</p>';
    return;
  }

  const stripEmoji = (str) => String(str || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
    .trim();

  container.innerHTML = '<div class="content-grid">' + featured.map(({ store: s, status }) => {
    const count = products.filter(p => String(p.store_id) === String(s.id) && p.available !== false).length;
    const badgeText = stripEmoji(status.badge) || (status.isOpen ? 'Ouvert' : 'Fermé');

    return `
      <div onclick="openStoreDetail('${s.id}')"
           style="background:white; border-radius:12px; padding:1.5rem; border:1px solid #e5e7eb; cursor:pointer; text-align:center; transition:all 0.3s ease; box-shadow:0 2px 8px rgba(0,0,0,0.05); position:relative; overflow:hidden;"
           onmouseover="this.style.transform='translateY(-5px)'; this.style.boxShadow='0 10px 20px rgba(0,0,0,0.1)'; this.style.borderColor='#f5a623'"
           onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 8px rgba(0,0,0,0.05)'; this.style.borderColor='#e5e7eb'">

        <span style="position:absolute; top:12px; right:12px; background:${status.color}; color:white; padding:4px 10px; border-radius:20px; font-size:0.75rem; font-weight:bold; box-shadow:0 2px 4px rgba(0,0,0,0.1); z-index:2;">
          ${badgeText}
        </span>

        <div style="font-size:3rem; margin-bottom:1rem;">${s.icon || '🏪'}</div>
        <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1.1rem; font-weight:700;">${s.name}</h3>
        <p style="margin:0 0 0.5rem 0; color:#f5a623; font-size:0.85rem; font-weight:600;">${s.type || 'Commerce'}</p>
        <p style="margin:0 0 1rem 0; color:#6b7280; font-size:0.85rem;">📍 ${s.address || 'Adresse non précisée'}</p>
        <p style="color:#0a1929; font-size:0.85rem; margin-top:0.5rem; font-weight:bold;">📦 ${count} produit(s)</p>
        <div style="padding:0.6rem; background:#0a1929; color:white; border-radius:6px; font-weight:bold; font-size:0.9rem; margin-top:1rem;">Voir le catalogue →</div>
      </div>`;
  }).join('') + '</div>';
}

// ==========================================
// 📦 HELPERS STATUT COMMANDE
// ==========================================
function getClientOrderStatusMeta(status) {
  const statuses = {
    'pending':          { label: '⏳ En attente',        color: '#f59e0b' },
    'confirmed':        { label: '✅ Confirmée',         color: '#3b82f6' },
    'searching_driver': { label: '🔍 Recherche livreur', color: '#8b5cf6' },
    'driver_assigned':  { label: '🚗 Livreur assigné',   color: '#8b5cf6' },
    'driver_to_store':  { label: '🛣️ Vers commerce',     color: '#8b5cf6' },
    'at_store':         { label: '🏪 Au commerce',       color: '#8b5cf6' },
    'picked_up':        { label: '📦 Récupérée',         color: '#6366f1' },
    'driver_to_client': { label: '🚗 En route',          color: '#10b981' },
    'delivered':        { label: '✅ Livrée',            color: '#10b981' },
    'completed':        { label: '✅ Terminée',          color: '#10b981' },
    'cancelled':        { label: '❌ Annulée',           color: '#ef4444' }
  };
  return statuses[status] || { label: '❓ Inconnu', color: '#6b7280' };
}

function getStatusIcon(status) {
  const icons = { 'pending': '⏳', 'confirmed': '✅', 'searching_driver': '🔍', 'driver_assigned': '🚗', 'driver_to_store': '🚗', 'at_store': '🏪', 'picked_up': '📦', 'driver_to_client': '🚗', 'delivered': '✅', 'cancelled': '❌' };
  return icons[status] || '📋';
}

function getStatusLabel(status) {
  const labels = { 'pending': 'En attente', 'confirmed': 'Confirmée', 'searching_driver': 'Recherche de livreur', 'driver_assigned': 'Livreur assigné', 'driver_to_store': 'Livreur vers le commerce', 'at_store': 'Livreur au commerce', 'picked_up': 'Commande récupérée', 'driver_to_client': 'Livreur en route', 'delivered': 'Livrée', 'cancelled': 'Annulée' };
  return labels[status] || status;
}

// ==========================================
// 🚀 EXPOSITION GLOBALE
// ==========================================
window.showClientDashboard = showClientDashboard;
window.showClientStores = showClientStores;
window.openStoreDetail = openStoreDetail;
window.filterClientProducts = filterClientProducts;
window.scrollToCart = scrollToCart;
window.showClientOrders = showClientOrders;
window.showClientOrderDetail = showClientOrderDetail;
window.cancelClientOrder = cancelClientOrder;
window.reorderProduct = reorderProduct;
window.handleSearch = handleSearch;
window.handleSearchClick = handleSearchClick;
window.loadClientDashboard = loadClientDashboard;
window.updateCartSummary = updateCartSummary;
window.showCheckoutConfirmation = showCheckoutConfirmation;
window.hideCheckoutConfirmation = hideCheckoutConfirmation;
window.confirmAndPay = confirmAndPay;
window.clearCart = clearCart;
window.renderLandingStores = renderLandingStores;
window.openStoreFromLanding = openStoreFromLanding;
window.calculatePreciseDistance = calculatePreciseDistance;
window.geocodeAddress = geocodeAddress;
window.getStoreStatus = window.getStoreStatus;
window.renderFeaturedStores = renderFeaturedStores;
window.renderStoresGrid = renderStoresGrid;

console.log("✅ [06-client.js] Fonctions client chargées !");