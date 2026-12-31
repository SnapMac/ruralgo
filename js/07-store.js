// ==========================================
// 🏪 FICHIER 07 : DASHBOARD COMMERCE
// ==========================================
// Version finale nettoyée - Sans doublons
// ==========================================

console.log("🔄 [07-store.js] Chargement du dashboard commerce...");

// ==========================================
// 🔄 AUTO-REFRESH FOR STORE DASHBOARD
// ==========================================
let storeRefreshInterval = null;
const STORE_REFRESH_INTERVAL_MS = 30000; // 30 seconds

// ==========================================
// 🗺️ GÉOCODAGE AUTO DES ADRESSES (Mapbox)
// ==========================================
// ⚠️ Assurez-vous que MAPBOX_ACCESS_TOKEN est défini (même token que dans 09-admin.js)

async function geocodeAddress(address) {
  if (!address) return null;
  if (!MAPBOX_TOKEN) {
    console.warn("⚠️ Token Mapbox manquant pour le géocodage des commerces.");
    return null;
  }
  try {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${MAPBOX_TOKEN}&limit=1&country=ca`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('geocode ' + res.status);
    const data = await res.json();
    if (data.features && data.features.length > 0) {
      const [lng, lat] = data.features[0].center;
      return { lat, lng };
    }
    return null;
  } catch (e) {
    console.warn("❌ Erreur géocodage:", e);
    return null;
  }
}

// Sauvegarde les coordonnées dans la table stores
async function saveStoreCoords(storeId, lat, lng) {
  try {
    const { error } = await supabaseClient
      .from('stores')
      .update({ lat: parseFloat(lat.toFixed(6)), lng: parseFloat(lng.toFixed(6)) })
      .eq('id', storeId);
    if (error) throw error;
    return true;
  } catch (e) {
    console.error("❌ Erreur sauvegarde coords:", e);
    return false;
  }
}

// ==========================================
// 🌐 EDGE FUNCTION HELPER (Local vs Remote)
// ==========================================
async function callEdgeFunction(functionName, body) {
  const isLocal = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
  if (isLocal) {
    try {
      const res = await fetch(`http://127.0.0.1:54321/functions/v1/${functionName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseClient.auth.session()?.access_token || supabaseClient.supabaseKey}`
        },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      return { data, error: res.status >= 400 ? data : null };
    } catch (e) {
      return { data: null, error: { message: "Local Edge Function not running." } };
    }
  } else {
    return await supabaseClient.functions.invoke(functionName, { body });
  }
}

// ==========================================
// 🛡️ HELPERS SÉCURISÉS
// ==========================================

function getStores() {
  return window.appData?.stores || window.stores || [];
}

function getProducts() {
  return window.appData?.products || window.products || [];
}

function getCategories() {
  return window.appData?.categories || window.categories || [];
}

function getCurrentUser() {
  return window.currentUser;
}

// ==========================================
// 🧭 NAVIGATION PRINCIPALE
// ==========================================

function goToMyStore() {
  console.log("🧭 [NAV] goToMyStore()");
  hideAllViews();
  showView('view-store');
  showSection(
    ['store-dashboard-section', 'store-inventory-section', 'store-orders-section'],
    'store-dashboard-section'
  );
  window.setActiveNavItem('nav-store', 0);
  if (typeof showStoreDashboard === 'function') showStoreDashboard();
}

function showStoreInventory() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    openLoginModal();
    return;
  }
  hideAllViews();
  showView('view-store');
  showSection(
    ['store-dashboard-section', 'store-inventory-section', 'store-orders-section'],
    'store-inventory-section'
  );
  switchInventoryTab('products');
  window.setActiveNavItem('nav-store', 0);
}

function showStoreOrders() {
  console.log("📦 [STORE] showStoreOrders()");

  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    if (typeof openLoginModal === 'function') openLoginModal();
    return;
  }

  hideAllViews();
  showView('view-store');
  showSection(
    ['store-dashboard-section', 'store-inventory-section', 'store-orders-section'],
    'store-orders-section'
  );

  window.currentOrderFilter = 'all';
  const searchInput = document.getElementById('order-search');
  if (searchInput) searchInput.value = '';

  window.setActiveNavItem('nav-store', 2);
  window.loadStoreOrders();
}

function showStoreCategories() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    openLoginModal();
    return;
  }
  hideAllViews();
  showView('view-store');
  showSection(
    ['store-dashboard-section', 'store-inventory-section', 'store-orders-section'],
    'store-inventory-section'
  );
  switchInventoryTab('categories');
}

function showStoreProducts() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    openLoginModal();
    return;
  }
  hideAllViews();
  showView('view-store');
  showSection(
    ['store-dashboard-section', 'store-inventory-section', 'store-orders-section'],
    'store-inventory-section'
  );
  switchInventoryTab('products');
}

// ==========================================
// 🏪 DASHBOARD COMMERCE — DESIGN SYSTEM
// ==========================================

async function showStoreDashboard() {
  console.log("🚀 [STORE] showStoreDashboard (Design System)");

  if (!window.currentUser || window.currentUser.role !== 'store') {
    showToast("⚠️ Cette page est réservée aux comptes Commerce.");
    return;
  }

  try {
    // Older restored sessions may not have profile.status yet.
    if (typeof window.ensureCurrentUserStatus === 'function') {
      await window.ensureCurrentUserStatus();
    }

    // Charger les données fraîches
    await loadStoresFromDB(true);
    await loadProductsFromDB(true);
    await loadCategoriesFromDB(true);
    await loadOrdersFromDB(window.currentUser.id, 'store', true);

    let store = window.appData.stores.find(s => String(s.owner_id) === String(window.currentUser.id));

    // The public catalogue loader filters out pending stores. Fetch the
    // owner's store directly so a pending account is not treated as active.
    if (!store) {
      const { data: ownerStore, error: ownerStoreError } = await supabaseClient
        .from('stores')
        .select('*')
        .eq('owner_id', window.currentUser.id)
        .maybeSingle();

      if (ownerStoreError) {
        console.warn('⚠️ [STORE] Lecture du commerce :', ownerStoreError);
      }

      store = ownerStore || null;
    }

    if (!store) {
      const banner = document.querySelector('.page-banner-hero h1 span');
      if (banner) banner.textContent = 'Commerce introuvable';

      if (window.RuralGoBannerState) {
        window.RuralGoBannerState.sync('store', {
          store: {
            name: window.currentUser.storeName || 'Commerce',
            status: window.currentUser.status || 'pending'
          },
          orders: [],
          status: window.currentUser.status || 'pending'
        });
      }
      return;
    }

    // Mettre à jour le nom dans la bannière
    const nameEl = document.getElementById('dashboard-store-name');
    if (nameEl) nameEl.textContent = store.name || 'Propriétaire';

    // Calculer les stats
    const storeProducts = window.appData.products.filter(p => String(p.store_id) === String(store.id));
    const storeCategories = window.appData.categories.filter(c => String(c.store_id) === String(store.id));
    const storeOrders = window.appData.orders.filter(o => String(o.store_id) === String(store.id));

    // Calculer les revenus du mois
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthlyOrders = storeOrders.filter(o => new Date(o.created_at) >= firstDayOfMonth);
    const monthlyRevenue = monthlyOrders.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);

    // Calculer la limite du forfait
    const forfait = (store.forfait || 'essai').toString().toLowerCase().trim();
    let limiteMax = 10;
    if (forfait === 'base') limiteMax = 20;
    else if (forfait === 'croissance') limiteMax = 45;
    else if (forfait.includes('partenaire')) limiteMax = 95;

    // Mettre à jour les compteurs
    const elProducts = document.getElementById('store-total-products');
    if (elProducts) elProducts.textContent = storeProducts.length;

    const elLimit = document.getElementById('store-products-limit');
    if (elLimit) elLimit.textContent = `/ ${limiteMax} limite`;

    const elCategories = document.getElementById('store-total-categories');
    if (elCategories) elCategories.textContent = storeCategories.length;

    const elOrders = document.getElementById('store-total-orders');
    if (elOrders) elOrders.textContent = storeOrders.length;

    const elPending = document.getElementById('store-pending-count');
    const pendingCount = storeOrders.filter(o => o.status === 'pending').length;
    if (elPending) {
      elPending.textContent = `${pendingCount} en attente`;
      elPending.className = `stat-card-trend ${pendingCount > 0 ? 'warning' : 'up'}`;
    }

    const elRevenue = document.getElementById('store-total-revenue');
    if (elRevenue) elRevenue.textContent = `${monthlyRevenue.toFixed(2)} $`;

    // Charger les commandes récentes (5 dernières)
    if (typeof loadDashboardOrders === 'function') {
      loadDashboardOrders(store.id, 5);
    }

    // Charger les produits récents
    renderRecentProducts(storeProducts.slice(0, 6));

    if (window.RuralGoBannerState) {
      window.RuralGoBannerState.sync('store', {
        store,
        orders: storeOrders,
        status: store.status
      });
    }

    // ✅ Start auto-refresh when dashboard loads
    window.startStoreAutoRefresh();

    console.log("✅ [STORE] Dashboard mis à jour");

  } catch (err) {
    console.error("❌ [STORE] Erreur dashboard:", err);
  }
}

/**
 * Afficher les produits récents dans le dashboard
 */
function renderRecentProducts(products) {
  const container = document.getElementById('store-products-list');
  if (!container) return;

  if (products.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1; padding: var(--space-2xl);">
        <div class="empty-state-icon">📦</div>
        <h3>Aucun produit</h3>
        <p>Commencez par ajouter votre premier produit.</p>
        <button class="btn btn-primary" onclick="openStoreProductModal()">➕ Ajouter un produit</button>
      </div>
    `;
    return;
  }

  container.innerHTML = products.map(product => `
    <div class="product-card">
      <div class="product-image-area">${product.icon || '📦'}</div>
      <div class="product-details">
        <h4 class="product-name">${product.name || 'Sans nom'}</h4>
        <div class="product-footer">
          <span class="product-price">${(product.price || 0).toFixed(2)} $</span>
          <span class="badge ${product.available !== false ? 'badge-success' : 'badge-error'}">
            ${product.available !== false ? '✅' : '❌'}
          </span>
        </div>
      </div>
    </div>
  `).join('');
}

// ==========================================
// 📦 COMMANDES — VERSION FINALE UNIQUE
// ==========================================

window.currentStoreOrders = [];
window.currentStoreId = null;
window.currentOrderFilter = 'all';

/**
 * Charger les commandes du commerce depuis la DB
 * ✅ Version autonome (ne dépend pas de 18-orders.js)
 */
async function loadStoreOrders() {
  const container = document.getElementById('store-orders-container');
  if (!container) {
    console.error("❌ [STORE] Conteneur 'store-orders-container' introuvable");
    return;
  }

  container.innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">⏳</div>
      <h3>Chargement...</h3>
      <p>Récupération de vos commandes</p>
    </div>
  `;

  try {
    // 1. Trouver le store_id
    if (!window.currentStoreId && window.currentUser) {
      const { data: store, error: storeError } = await supabaseClient
        .from('stores')
        .select('id')
        .eq('owner_id', window.currentUser.id)
        .maybeSingle();

      if (storeError) throw storeError;

      if (!store) {
        renderNoStoreState();
        return;
      }

      window.currentStoreId = store.id;
      console.log("✅ [STORE] Store ID:", window.currentStoreId);
    }

    // 2. Charger les commandes DIRECTEMENT depuis Supabase
    // ✅ FIX: Destructure both data AND error
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select(`
        *,
        store:stores!orders_store_id_fkey(id, name),
        billing_store:stores!orders_billing_store_id_fkey(id, name)
      `)
      .or(`store_id.eq.${window.currentStoreId},billing_store_id.eq.${window.currentStoreId}`)
      .order('created_at', { ascending: false });

    // ✅ FIX: Check error first, then data
    if (error) throw error;
    if (!orders) throw new Error('Aucune commande retournée');

    window.currentStoreOrders = orders || [];
    window._storeOrders = window.currentStoreOrders; // Pour la facture

    console.log(`✅ [STORE] ${window.currentStoreOrders.length} commandes chargées`);

    // 3. Mettre à jour les compteurs des tabs
    updateOrderTabCounts();

    // 4. Afficher
    applyOrderFilter();

  } catch (err) {
    // ✅ FIX: Use 'err' (the catch parameter) instead of 'error'
    console.error("❌ [STORE] Erreur loadStoreOrders:", err);
    container.innerHTML = `
      <div class="empty-state no-results">
        <div class="empty-state-icon">❌</div>
        <h3>Erreur de chargement</h3>
        <p>${err.message || 'Erreur inconnue'}</p>
        <button class="btn btn-primary" onclick="loadStoreOrders()" style="margin-top:1rem;">
          🔄 Réessayer
        </button>
      </div>
    `;
  }
}

window.updateOrderTabCounts = function () {
  const counts = {
    all: window.currentStoreOrders.length,
    pending: window.currentStoreOrders.filter(o => o.status === 'pending').length,
    confirmed: window.currentStoreOrders.filter(o => ['confirmed', 'preparing', 'in_progress'].includes(o.status)).length,
    ready_for_pickup: window.currentStoreOrders.filter(o => ['ready_for_pickup', 'picked_up'].includes(o.status)).length,
    delivered: window.currentStoreOrders.filter(o => ['delivered', 'completed'].includes(o.status)).length,
    cancelled: window.currentStoreOrders.filter(o => o.status === 'cancelled').length
  };

  const map = {
    'tab-count-all': counts.all,
    'tab-count-pending': counts.pending,
    'tab-count-confirmed': counts.confirmed,
    'tab-count-ready': counts.ready_for_pickup,
    'tab-count-delivered': counts.delivered,
    'tab-count-cancelled': counts.cancelled
  };

  Object.entries(map).forEach(([id, count]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = count;
  });

  const pendingTab = document.querySelector('.inventory-tab[data-status="pending"]');
  if (pendingTab) pendingTab.classList.toggle('has-urgent', counts.pending > 0);
};

window.applyOrderFilter = function () {
  const container = document.getElementById('store-orders-container');
  if (!container) return;

  const searchTerm = (document.getElementById('order-search')?.value || '').toLowerCase().trim();

  let filtered = window.currentStoreOrders;
  if (window.currentOrderFilter !== 'all') {
    if (window.currentOrderFilter === 'confirmed') {
      filtered = filtered.filter(o => ['confirmed', 'preparing', 'in_progress'].includes(o.status));
    } else if (window.currentOrderFilter === 'ready_for_pickup') {
      filtered = filtered.filter(o => ['ready_for_pickup', 'picked_up'].includes(o.status));
    } else if (window.currentOrderFilter === 'delivered') {
      filtered = filtered.filter(o => ['delivered', 'completed'].includes(o.status));
    } else {
      filtered = filtered.filter(o => o.status === window.currentOrderFilter);
    }
  }

  if (searchTerm) {
    filtered = filtered.filter(order => {
      const orderNum = String(order.order_number || order.id || '').toLowerCase();
      const clientName = String(order.client_name || '').toLowerCase();
      const clientAddress = String(order.client_address || '').toLowerCase();
      const clientPhone = String(order.client_phone || '').toLowerCase();
      return orderNum.includes(searchTerm) || clientName.includes(searchTerm) ||
        clientAddress.includes(searchTerm) || clientPhone.includes(searchTerm);
    });
  }

  if (window.currentStoreOrders.length === 0) {
    window.renderFilteredEmptyState(window.currentOrderFilter);
  } else if (filtered.length === 0 && searchTerm) {
    window.renderNoResultsState(searchTerm);
  } else if (filtered.length === 0) {
    window.renderFilteredEmptyState(window.currentOrderFilter);
  } else {
    container.innerHTML = filtered.map(order => window.generateStoreOrderCard(order)).join('');
  }
};

window.filterStoreOrders = function (status) {
  console.log("🔍 [STORE] Filtre commandes:", status);
  window.currentOrderFilter = status;

  const tabs = document.querySelectorAll('#orders-tabs .inventory-tab');
  tabs.forEach(tab => {
    tab.classList.remove('active');
    if (tab.getAttribute('data-status') === status) {
      tab.classList.add('active');
      console.log("✅ Tab activé:", tab.textContent.trim());
    }
  });

  window.applyOrderFilter();
};

window.searchStoreOrders = function () {
  window.applyOrderFilter();
};

window.resetOrderFilters = function () {
  window.filterStoreOrders('all');
  const searchInput = document.getElementById('order-search');
  if (searchInput) searchInput.value = '';
};

window.exportStoreOrders = function () {
  if (window.currentStoreOrders.length === 0) {
    showToast('⚠️ Aucune commande à exporter');
    return;
  }

  const headers = ['Numéro', 'Date', 'Client', 'Téléphone', 'Adresse', 'Articles', 'Sous-total', 'Livraison', 'Taxes', 'Total', 'Statut'];
  const rows = window.currentStoreOrders.map(order => {
    const itemsCount = (order.items || []).reduce((sum, i) => sum + (parseInt(i.qty) || 1), 0);
    return [
      order.order_number || String(order.id).slice(0, 8),
      new Date(order.created_at).toLocaleDateString('fr-CA'),
      `"${(order.client_name || '').replace(/"/g, '""')}"`,
      order.client_phone || '',
      `"${(order.client_address || '').replace(/"/g, '""')}"`,
      itemsCount,
      (order.subtotal || 0).toFixed(2),
      (order.delivery_fee || 0).toFixed(2),
      (order.tax || 0).toFixed(2),
      (order.total || 0).toFixed(2),
      order.status || ''
    ].join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `commandes_${window.currentStoreId}_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  showToast(`📥 ${window.currentStoreOrders.length} commandes exportées`);
};

// ==========================================
// 📭 EMPTY STATES
// ==========================================

window.renderNoStoreState = function () {
  const container = document.getElementById('store-orders-container');
  if (!container) return;
  container.innerHTML = `
    <div class="empty-state no-results">
      <div class="empty-state-icon">⚠️</div>
      <h3>Aucun commerce associé</h3>
      <p>Contactez l'administration.</p>
    </div>
  `;
};

window.renderFilteredEmptyState = function (status) {
  const container = document.getElementById('store-orders-container');
  if (!container) return;

  const statusMeta = window.getStoreOrderStatusMeta(status);
  const emoji = statusMeta.label.split(' ')[0];
  const label = statusMeta.label.replace(/^[^\s]+\s/, '').toLowerCase();

  const messages = {
    'pending': "Les nouvelles commandes apparaîtront ici dès qu'un client passera commande.",
    'confirmed': "Confirmez les commandes en attente pour les faire apparaître ici.",
    'ready_for_pickup': "Marquez les commandes préparées comme 'prêtes' pour les voir ici.",
    'delivered': "Les commandes terminées apparaîtront ici une fois livrées.",
    'cancelled': "Les commandes annulées apparaîtront ici."
  };

  container.innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">${emoji}</div>
      <h3>Aucune commande ${label}</h3>
      <p>${messages[status] || 'Aucune commande dans ce statut.'}</p>
      <div style="display:flex; gap:0.5rem; justify-content:center; margin-top:1rem; flex-wrap:wrap;">
        <button class="btn btn-outline btn-sm" onclick="window.filterStoreOrders('all')">↩️ Voir toutes</button>
        <button class="btn btn-primary btn-sm" onclick="window.loadStoreOrders()">🔄 Actualiser</button>
      </div>
    </div>
  `;
};

window.renderNoResultsState = function (searchTerm) {
  const container = document.getElementById('store-orders-container');
  if (!container) return;
  container.innerHTML = `
    <div class="empty-state no-results">
      <div class="empty-state-icon">🔍</div>
      <h3>Aucun résultat</h3>
      <p>Aucune commande ne correspond à "<strong>${searchTerm}</strong>"</p>
      <button class="btn btn-outline" onclick="window.resetOrderFilters()" style="margin-top:1rem;">↩️ Réinitialiser</button>
    </div>
  `;
};

// ==========================================
// 📦 CARTE DE COMMANDE
// ==========================================

window.getStoreOrderStatusMeta = function (status) {
  const statuses = {
    'pending': { label: '⏳ En attente', color: '#f59e0b' },
    'confirmed': { label: '✅ Confirmée', color: '#3b82f6' },
    'searching_driver': { label: '🔍 Recherche livreur', color: '#8b5cf6' },
    'driver_assigned': { label: '🚗 Livreur assigné', color: '#8b5cf6' },
    'preparing': { label: '🔥 En préparation', color: '#3b82f6' },
    'in_progress': { label: '🔥 En préparation', color: '#3b82f6' },
    'ready_for_pickup': { label: '📦 Prête', color: '#8b5cf6' },
    'picked_up': { label: '🚗 Récupérée', color: '#8b5cf6' },
    'delivered': { label: '🎉 Livrée', color: '#10b981' },
    'completed': { label: '🎉 Terminée', color: '#10b981' },
    'cancelled': { label: '❌ Annulée', color: '#ef4444' }
  };
  return statuses[status] || { label: '❓ Inconnu', color: '#6b7280' };
};

window.generateStoreOrderCard = function (order) {
  const statusMeta = window.getStoreOrderStatusMeta(order.status);
  const date = new Date(order.created_at).toLocaleString('fr-CA', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });

  const items = order.items || [];
  const totalItems = items.reduce((sum, i) => sum + (parseInt(i.qty) || 1), 0);
  const orderNum = order.order_number || String(order.id).slice(0, 8).toUpperCase();

  let remarquesHTML = '';
  items.forEach(item => {
    if (item.remarque && item.remarque.trim() !== '') {
      remarquesHTML += `
        <div style="background:#fef3c7; padding:0.6rem 0.8rem; border-radius:6px; margin-top:0.5rem; border-left:4px solid #f59e0b; font-size:0.9rem;">
          <strong>💬 ${item.name || 'Produit'} :</strong> <span style="color:#92400e;">${item.remarque}</span>
        </div>
      `;
    }
  });

  let actionsHTML = '';
  if (order.status === 'pending') {
    actionsHTML = `
      <button class="btn btn-sm btn-success" onclick="window.updateStoreOrderStatus('${order.id}', 'confirmed')">✅ Confirmer</button>
      <button class="btn btn-sm btn-outline" onclick="window.updateStoreOrderStatus('${order.id}', 'cancelled')">❌ Refuser</button>
    `;
  } else if (['confirmed', 'preparing', 'in_progress'].includes(order.status)) {
    actionsHTML = `
      <button class="btn btn-sm btn-primary" onclick="window.updateStoreOrderStatus('${order.id}', 'ready_for_pickup')">📦 Marquer prête</button>
    `;
  } else if (order.status === 'ready_for_pickup') {
    actionsHTML = `<span class="badge badge-info">⏳ En attente du livreur</span>`;
  } else if (['picked_up', 'delivered', 'completed'].includes(order.status)) {
    actionsHTML = `<span class="badge badge-success">🎉 Terminée</span>`;
  }

  return `
    <div class="order-card" data-status="${order.status}" data-order-id="${order.id}">
      <div class="order-card-header">
        <div>
          <h4 style="margin:0; color:var(--color-primary); font-size:1.1rem;">Commande #${orderNum}</h4>
          <span style="font-size:0.85rem; color:var(--color-text-secondary);">📅 ${date}</span>
        </div>
        <span class="badge" style="background:${statusMeta.color}; color:white; padding:6px 12px; border-radius:20px; font-weight:bold;">
          ${statusMeta.label}
        </span>
      </div>

      <div class="order-card-details">
        <div style="margin-bottom:0.5rem;">
          <strong>👤 Client :</strong> ${order.client_name || 'Client'} 
          ${order.client_phone ? `<span style="color:var(--color-text-secondary);">(${order.client_phone})</span>` : ''}
        </div>
        <div>
          <strong>📍 Adresse :</strong> ${order.client_address || 'Non fournie'}
        </div>
      </div>

      <div style="margin-bottom:1rem;">
        <strong style="font-size:0.9rem;">🛒 Articles (${totalItems}) :</strong>
        <ul style="margin:0.5rem 0 0 1.2rem; padding:0; font-size:0.9rem; color:var(--color-text);">
          ${items.map(item => `
            <li style="margin-bottom:0.25rem;">
              ${item.qty || 1} × ${item.name || 'Produit'} 
              <span style="color:var(--color-text-secondary);">(${((item.price || 0) * (item.qty || 1)).toFixed(2)} $)</span>
            </li>
          `).join('')}
        </ul>
      </div>

      ${remarquesHTML}

      <div class="order-card-actions">
        <div style="font-size:1.2rem; font-weight:bold; color:var(--color-primary);">
          💰 Total: ${(order.total || 0).toFixed(2)} $
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <button class="btn btn-sm btn-outline" onclick="window.openOrderInvoiceModal(window._storeOrders.find(o => String(o.id) === String('${order.id}')))">🖨️ Facture</button>
          ${actionsHTML}
        </div>
      </div>
    </div>
  `;
};

// ==========================================
// 🔄 MISE À JOUR DU STATUT D'UNE COMMANDE (Commerce)
// ==========================================
window.updateStoreOrderStatus = async function (orderId, newStatus, note = '') {
  // 🛡️ Garde-fou : ne jamais envoyer un statut inconnu à la base
  const ALLOWED = [
    'pending', 'confirmed', 'searching_driver', 'driver_assigned',
    'preparing', 'in_progress', 'ready_for_pickup', 'picked_up',
    'driver_to_client', 'delivering', 'delivered', 'completed', 'cancelled'
  ];
  if (!ALLOWED.includes(newStatus)) {
    console.error('❌ Statut non autorisé:', newStatus);
    return showToast('❌ Statut invalide : ' + newStatus);
  }

  const labels = {
    'confirmed': 'confirmer',
    'searching_driver': 'confirmer et rechercher un livreur',
    'ready_for_pickup': 'marquer comme prête',
    'cancelled': 'annuler'
  };
  if (!confirm(`Voulez-vous ${labels[newStatus] || 'changer le statut de'} cette commande ?`)) return;

  try {
    showToast('⏳ Mise à jour...');

    // 1. Récupérer l'historique actuel + driver_id
    const { data: orderData, error: selectError } = await supabaseClient
      .from('orders')
      .select('status_history, driver_id, client_id')
      .eq('id', orderId)
      .maybeSingle();

    if (selectError) {
      console.error('❌ Erreur lecture commande:', selectError);
      showToast('❌ Erreur : ' + selectError.message);
      return;
    }

    if (!orderData) {
      showToast('❌ Commande introuvable');
      return;
    }

    const history = Array.isArray(orderData.status_history) ? orderData.status_history : [];
    history.push({
      status: newStatus,
      time: new Date().toISOString(),
      note: note || 'Mis à jour par le commerce'
    });

    // Quand on confirme, on passe réellement en 'searching_driver' pour déclencher le dispatch
    const actualStatus = newStatus === 'confirmed' ? 'searching_driver' : newStatus;

    // 2. Mettre à jour le statut et l'historique
    const { error: updateError } = await supabaseClient
      .from('orders')
      .update({ status: actualStatus, status_history: history })
      .eq('id', orderId);

    if (updateError) {
      console.error('❌ Erreur mise à jour:', updateError);
      showToast('❌ Erreur : ' + updateError.message);
      return;
    }

    // 3. 🚨 Déclencher la recherche de livreur (si confirmé)
    if (newStatus === 'confirmed') {
      try {
        if (typeof callEdgeFunction === 'function') {
          const { error: dispatchErr } = await callEdgeFunction('dispatch-next-driver', { order_id: orderId });
          if (dispatchErr) {
            console.warn('⚠️ Erreur dispatch Edge Function:', dispatchErr);
            showToast('✅ Confirmée. ⚠️ Recherche de livreur en erreur (voir console).');
          } else {
            showToast('✅ Confirmée. Recherche de livreur en cours...');
          }
        } else {
          console.warn('⚠️ callEdgeFunction non disponible, dispatch manuel requis');
          showToast('✅ Commande confirmée.');
        }
      } catch (dispatchCatchErr) {
        console.warn('⚠️ Dispatch échoué (CORS local probable):', dispatchCatchErr.message || dispatchCatchErr);
        showToast('✅ Commande confirmée. (Dispatch en attente)');
      }
    } else {
      showToast('✅ Statut mis à jour : ' + actualStatus);
    }

    // 4. 🆕 Notifier le livreur assigné quand la commande est prête
    if (newStatus === 'ready_for_pickup' && orderData.driver_id) {
      try {
        await supabaseClient.from('notifications').insert({
          user_id: orderData.driver_id,
          title: '📦 Commande prête à récupérer',
          message: 'Le commerce a préparé votre commande. Rendez-vous sur place.',
          type: 'success',
          is_read: false
        });
        console.log('✅ Notification envoyée au livreur:', orderData.driver_id);
      } catch (notifErr) {
        console.warn('⚠️ Notification échouée:', notifErr.message || notifErr);
      }
    }

    // 5. 🆕 Notifier le client quand la commande est confirmée
    if (newStatus === 'confirmed' && orderData.client_id) {
      try {
        await supabaseClient.from('notifications').insert({
          user_id: orderData.client_id,
          title: '✅ Commande confirmée',
          message: 'Votre commande a été confirmée par le commerce.',
          type: 'success',
          is_read: false
        });
      } catch (notifErr) {
        console.warn('⚠️ Notification client échouée:', notifErr.message || notifErr);
      }
    }

    // 6. Recharger la liste des commandes avec un petit délai pour la cohérence DB
    setTimeout(async () => {
      try {
        if (typeof window.loadStoreOrders === 'function') {
          await window.loadStoreOrders();
        }
      } catch (reloadErr) {
        console.error('❌ Erreur rechargement commandes:', reloadErr);
        console.warn('⚠️ Tentative de rechargement complet...');
        if (typeof window.showStoreOrders === 'function') {
          window.showStoreOrders();
        }
      }
    }, 300);

  } catch (error) {
    console.error('❌ Erreur updateStoreOrderStatus:', error);
    showToast('❌ Erreur : ' + (error.message || 'Inconnue'));
  }
};

async function loadDashboardOrders(storeId, limit = 5) {
  const container = document.getElementById("store-dashboard-orders-container");
  if (!container) return;

  container.innerHTML = '<div style="text-align:center; padding:2rem; color:var(--color-text-secondary);">⏳ Chargement...</div>';

  try {
    let query = supabaseClient
      .from("orders")
      .select("*")
      .eq("store_id", String(storeId))
      .order("created_at", { ascending: false });

    if (limit > 0) query = query.limit(limit);

    const { data: dashboardOrders, error } = await query;
    if (error) throw error;

    if (!dashboardOrders || dashboardOrders.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: var(--space-2xl);">
          <div class="empty-state-icon">📭</div>
          <h3>Aucune commande</h3>
          <p>Les nouvelles commandes apparaîtront ici.</p>
        </div>
      `;
      return;
    }

    window._storeOrders = dashboardOrders;
    container.innerHTML = dashboardOrders.map(order =>
      renderOrderProcessingCard(order)
    ).join("");
  } catch (err) {
    console.error("❌ Erreur loadDashboardOrders:", err);
    container.innerHTML = `
      <div class="empty-state no-results" style="padding: var(--space-2xl);">
        <div class="empty-state-icon">❌</div>
        <h3>Erreur de chargement</h3>
        <p>${err.message}</p>
      </div>
    `;
  }
}

// ==========================================
// 📦 INVENTAIRE — TABS PRODUITS/CATÉGORIES
// ==========================================

function switchInventoryTab(tabName) {
  console.log(`🔄 [INVENTORY] Switch vers ${tabName}`);

  document.querySelectorAll('.inventory-tab').forEach(tab => {
    tab.classList.remove('active');
    if (tab.getAttribute('data-tab') === tabName) {
      tab.classList.add('active');
    }
  });

  const productsContent = document.getElementById('inventory-products-content');
  const categoriesContent = document.getElementById('inventory-categories-content');

  if (tabName === 'products') {
    if (productsContent) productsContent.style.display = 'block';
    if (categoriesContent) categoriesContent.style.display = 'none';
    renderProductsTable();
  } else if (tabName === 'categories') {
    if (productsContent) productsContent.style.display = 'none';
    if (categoriesContent) categoriesContent.style.display = 'block';
    renderCategoriesTable();
  }
}

async function renderProductsTable() {
  const container = document.getElementById('products-table-container');
  if (!container) return;

  container.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement...</div>';

  try {
    await loadProductsFromDB(true);
    await loadCategoriesFromDB(true);

    if (!window.currentStoreId && window.currentUser) {
      const { data: store } = await supabaseClient
        .from('stores')
        .select('id')
        .eq('owner_id', window.currentUser.id)
        .maybeSingle();
      if (store) window.currentStoreId = store.id;
    }

    const allProducts = window.appData.products || [];
    const allCategories = window.appData.categories || [];

    const products = window.currentStoreId
      ? allProducts.filter(p => String(p.store_id) === String(window.currentStoreId))
      : allProducts;

    const countEl = document.getElementById('product-count');
    if (countEl) countEl.textContent = products.length;

    if (products.length === 0) {
      container.innerHTML = `
        <div class="empty-inventory" style="text-align:center; padding:3rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">📦</div>
          <h3>Aucun produit</h3>
          <p>Commencez par ajouter votre premier produit.</p>
          <button class="btn btn-primary" onclick="openStoreProductModal()">➕ Ajouter un produit</button>
        </div>
      `;
      return;
    }

    let html = `
      <table class="modern-table">
        <thead>
          <tr>
            <th>Produit</th>
            <th>Catégorie</th>
            <th>Prix</th>
            <th>Statut</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
    `;

    products.forEach(product => {
      const category = allCategories.find(c => String(c.id) === String(product.category_id));
      const isAvailable = product.available !== false;

      html += `
        <tr data-product-id="${product.id}">
          <td>
            <div class="product-cell">
              <div class="product-cell-icon">${product.icon || '📦'}</div>
              <div class="product-cell-info">
                <div class="product-cell-name">${product.name || 'Sans nom'}</div>
              </div>
            </div>
          </td>
          <td>${category ? category.name : '—'}</td>
          <td class="price-cell">${(product.price || 0).toFixed(2)} $</td>
          <td>
            <span class="badge ${isAvailable ? 'badge-success' : 'badge-error'}">
              ${isAvailable ? '✅ Disponible' : '❌ Indisponible'}
            </span>
          </td>
          <td>
            <div class="action-buttons">
              <button class="action-btn edit" onclick="editProduct('${product.id}')" title="Modifier">✏️</button>
              <button class="action-btn toggle" onclick="toggleProductAvailability('${product.id}')" title="${isAvailable ? 'Rendre indisponible' : 'Rendre disponible'}">
                ${isAvailable ? '👁️' : '🚫'}
              </button>
              <button class="action-btn delete" onclick="deleteProduct('${product.id}')" title="Supprimer">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;

  } catch (error) {
    console.error('❌ Erreur renderProductsTable:', error);
    container.innerHTML = `<div style="color:red; text-align:center; padding:2rem;">❌ Erreur : ${error.message}</div>`;
  }
}

async function renderCategoriesTable() {
  const container = document.getElementById('categories-table-container');
  if (!container) return;

  container.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement...</div>';

  try {
    await loadCategoriesFromDB(true);
    await loadProductsFromDB(true);

    const allCategories = window.appData.categories || [];
    const allProducts = window.appData.products || [];

    const categories = window.currentStoreId
      ? allCategories.filter(c => String(c.store_id) === String(window.currentStoreId))
      : allCategories;

    const countEl = document.getElementById('category-count');
    if (countEl) countEl.textContent = categories.length;

    if (categories.length === 0) {
      container.innerHTML = `
        <div class="empty-inventory" style="text-align:center; padding:3rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">📂</div>
          <h3>Aucune catégorie</h3>
          <p>Créez votre première catégorie pour organiser vos produits.</p>
          <button class="btn btn-primary" onclick="openStoreCategoryModal()">➕ Ajouter une catégorie</button>
        </div>
      `;
      return;
    }

    let html = `
      <table class="modern-table">
        <thead>
          <tr>
            <th>Catégorie</th>
            <th>Produits</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
    `;

    categories.forEach(category => {
      const productCount = allProducts.filter(p => String(p.category_id) === String(category.id)).length;

      html += `
        <tr data-category-id="${category.id}">
          <td>
            <div class="category-cell">
              <div class="category-cell-icon">${category.icon || '📂'}</div>
              <div class="category-cell-name">${category.name || 'Sans nom'}</div>
            </div>
          </td>
          <td>
            <span class="category-count">${productCount} produit${productCount > 1 ? 's' : ''}</span>
          </td>
          <td>
            <div class="action-buttons">
              <button class="action-btn edit" onclick="editCategory('${category.id}')" title="Modifier">✏️</button>
              <button class="action-btn delete" onclick="deleteCategory('${category.id}')" title="Supprimer">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;

  } catch (error) {
    console.error('❌ Erreur renderCategoriesTable:', error);
    container.innerHTML = `<div style="color:red; text-align:center; padding:2rem;">❌ Erreur : ${error.message}</div>`;
  }
}

function filterProducts() {
  const searchTerm = document.getElementById('product-search')?.value.toLowerCase() || '';
  const rows = document.querySelectorAll('#products-table-container tbody tr');

  rows.forEach(row => {
    const productName = row.querySelector('.product-cell-name')?.textContent.toLowerCase() || '';
    const categoryName = row.cells[1]?.textContent.toLowerCase() || '';
    row.style.display = (productName.includes(searchTerm) || categoryName.includes(searchTerm)) ? '' : 'none';
  });
}

function filterCategories() {
  const searchTerm = document.getElementById('category-search')?.value.toLowerCase() || '';
  const rows = document.querySelectorAll('#categories-table-container tbody tr');

  rows.forEach(row => {
    const categoryName = row.querySelector('.category-cell-name')?.textContent.toLowerCase() || '';
    row.style.display = categoryName.includes(searchTerm) ? '' : 'none';
  });
}

function editProduct(productId) {
  console.log('✏️ [INVENTORY] Modifier produit:', productId);
  if (typeof openStoreProductModal === 'function') {
    openStoreProductModal(productId);
  }
}

async function toggleProductAvailability(productId) {
  const product = (window.appData.products || []).find(p => String(p.id) === String(productId));
  if (!product) return;

  try {
    const newStatus = product.available !== false;
    const { error } = await supabaseClient
      .from('products')
      .update({ available: newStatus })
      .eq('id', productId);

    if (error) throw error;

    product.available = newStatus;
    showToast(newStatus ? '✅ Produit disponible' : '⏸️ Produit indisponible');
    renderProductsTable();
  } catch (error) {
    console.error('❌ Erreur toggle:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

async function deleteProduct(productId) {
  if (!confirm('Voulez-vous vraiment supprimer ce produit ?')) return;

  try {
    const { error } = await supabaseClient
      .from('products')
      .delete()
      .eq('id', productId);

    if (error) throw error;

    window.appData.products = window.appData.products.filter(p => String(p.id) !== String(productId));
    showToast('🗑️ Produit supprimé');
    renderProductsTable();
  } catch (error) {
    console.error('❌ Erreur suppression:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

function editCategory(categoryId) {
  console.log('✏️ [INVENTORY] Modifier catégorie:', categoryId);
  if (typeof openStoreCategoryModal === 'function') {
    openStoreCategoryModal(categoryId);
  }
}

async function deleteCategory(categoryId) {
  const productCount = (window.appData.products || []).filter(p => String(p.category_id) === String(categoryId)).length;

  if (productCount > 0) {
    if (!confirm(`Cette catégorie contient ${productCount} produit(s). Voulez-vous vraiment la supprimer ?`)) return;
  } else {
    if (!confirm('Voulez-vous vraiment supprimer cette catégorie ?')) return;
  }

  try {
    const { error } = await supabaseClient
      .from('categories')
      .delete()
      .eq('id', categoryId);

    if (error) throw error;

    window.appData.categories = window.appData.categories.filter(c => String(c.id) !== String(categoryId));
    showToast('🗑️ Catégorie supprimée');
    renderCategoriesTable();
  } catch (error) {
    console.error('❌ Erreur suppression:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

function exportProducts() {
  const products = window.appData.products || [];
  const csv = [
    ['ID', 'Nom', 'Catégorie', 'Prix', 'Disponible'].join(','),
    ...products.map(p => [
      p.id,
      `"${p.name}"`,
      p.category_id,
      p.price,
      p.available !== false
    ].join(','))
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `produits_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('📥 Export CSV téléchargé');
}

// ==========================================
// 📦 MODALES PRODUIT & CATÉGORIE
// ==========================================

function openStoreProductModal(productId = null) {
  const myStore = getStores().find(s => String(s.owner_id) === String(getCurrentUser()?.id));
  if (!myStore) {
    showToast('❌ Commerce introuvable');
    return;
  }

  document.getElementById('prod-modal-title').textContent = productId ? '✏️ Modifier Produit' : '➕ Nouveau Produit';
  document.getElementById('prod-id').value = productId || '';
  document.getElementById('prod-name').value = '';
  document.getElementById('prod-desc').value = '';
  document.getElementById('prod-price').value = '';
  document.getElementById('prod-available').value = 'true';

  document.getElementById('prod-store').innerHTML = `<option value="${myStore.id}" selected>${myStore.icon || '🏪'} ${myStore.name}</option>`;

  const myCats = window.appData.categories.filter(c => String(c.store_id) === String(myStore.id));
  document.getElementById('prod-category').innerHTML = myCats.map(c => `<option value="${c.id}">${c.icon || '📂'} ${c.name}</option>`).join('');

  if (productId) {
    const p = window.appData.products.find(x => String(x.id) === String(productId));
    if (p) {
      document.getElementById('prod-name').value = p.name || '';
      document.getElementById('prod-desc').value = p.description || '';
      document.getElementById('prod-price').value = p.price || '';
      document.getElementById('prod-available').value = p.available !== false ? 'true' : 'false';

      setTimeout(() => {
        const catSelect = document.getElementById('prod-category');
        if (catSelect) catSelect.value = p.category_id || '';
      }, 100);
    }
  }

  if (typeof buildIconPicker === 'function') buildIconPicker('prod-icon-picker', 'prod-icon');
  if (typeof openModal === 'function') openModal('product-modal');
}

function openStoreCategoryModal(categoryId = null) {
  document.getElementById('cat-modal-title').textContent = categoryId ? '✏️ Modifier Catégorie' : '➕ Nouvelle Catégorie';
  document.getElementById('cat-id').value = categoryId || '';
  document.getElementById('cat-name').value = '';

  const form = document.querySelector('#category-modal form');
  if (form) form.onsubmit = saveStoreCategory;

  if (typeof buildIconPicker === 'function') buildIconPicker('cat-icon-picker', 'cat-icon');
  if (typeof openModal === 'function') openModal('category-modal');

  if (categoryId) {
    const c = window.appData.categories.find(x => String(x.id) === String(categoryId));
    if (c) {
      document.getElementById('cat-name').value = c.name || '';
    }
  }
}

async function saveStoreCategory(event) {
  if (event) event.preventDefault();

  if (!window.currentUser || !window.currentUser.id) {
    showToast('🔑 Veuillez vous connecter.');
    return;
  }

  const name = document.getElementById('cat-name').value.trim();
  const icon = document.getElementById('cat-icon')?.value || '📂';
  const catId = document.getElementById('cat-id').value;

  if (!name) {
    showToast('❌ Le nom de la catégorie est obligatoire.');
    return;
  }

  const myStore = window.appData.stores.find(s => String(s.owner_id) === String(window.currentUser.id));
  if (!myStore) {
    showToast('❌ Commerce introuvable.');
    return;
  }

  try {
    if (catId) {
      const { error } = await supabaseClient
        .from('categories')
        .update({ name, icon })
        .eq('id', catId);
      if (error) throw error;
      showToast('✅ Catégorie modifiée !');
    } else {
      const { error } = await supabaseClient
        .from('categories')
        .insert({ store_id: myStore.id, name, icon });
      if (error) throw error;
      showToast('✅ Catégorie ajoutée !');
    }

    if (typeof closeModal === 'function') closeModal('category-modal');
    renderCategoriesTable();
  } catch (error) {
    console.error('❌ Erreur catégorie:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// 🖨️ FACTURE
// ==========================================

window.openOrderInvoiceModal = function (order) {
  if (!order) {
    alert("Erreur : Impossible de trouver les détails de cette commande.");
    return;
  }

  let modal = document.getElementById('invoice-modal');
  if (modal) modal.remove();

  const subtotal = parseFloat(order.subtotal || 0);
  const delivery = parseFloat(order.delivery_fee || 0);
  const tax = parseFloat(order.tax || 0);
  const total = parseFloat(order.total || 0);
  const dateStr = new Date(order.created_at).toLocaleDateString('fr-CA', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  let itemsHTML = '';
  if (order.items && Array.isArray(order.items)) {
    order.items.forEach(item => {
      const lineTotal = ((parseFloat(item.price) || 0) * parseInt(item.qty || 1)).toFixed(2);
      itemsHTML += `
        <tr style="border-bottom:1px solid #e5e7eb;">
          <td style="padding:12px 8px; vertical-align:top;"><strong>${item.name || 'Produit'}</strong></td>
          <td style="padding:12px 8px; text-align:center;">${item.qty || 1}</td>
          <td style="padding:12px 8px; text-align:right;">${(item.price || 0).toFixed(2)} $</td>
          <td style="padding:12px 8px; text-align:right; font-weight:bold;">${lineTotal} $</td>
        </tr>
      `;
    });
  }

  modal = document.createElement('div');
  modal.id = 'invoice-modal';
  modal.className = 'modal-bg show';
  modal.style.zIndex = '9999';
  modal.innerHTML = `
    <style>
      @media print {
        body * { visibility: hidden; }
        #invoice-print-area, #invoice-print-area * { visibility: visible; }
        #invoice-print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: white; }
        .no-print { display: none !important; }
      }
    </style>
    <div id="invoice-print-area" style="max-width:800px; margin:2rem auto; background:white; padding:2rem; border-radius:12px; box-shadow:0 4px 20px rgba(0,0,0,0.15); font-family: Arial, sans-serif; color:#1f2937;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0a1929; padding-bottom:1rem; margin-bottom:1.5rem;">
        <div>
          <h1 style="margin:0; color:#0a1929; font-size:1.8rem;">🌲 RuralGo</h1>
          <p style="margin:4px 0 0 0; color:#6b7280; font-size:0.9rem;">Livraison en milieu rural</p>
        </div>
        <div style="text-align:right;">
          <h2 style="margin:0; color:#f5a623; font-size:1.5rem;">FACTURE</h2>
          <p style="margin:4px 0 0 0; font-weight:bold;"># ${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</p>
          <p style="margin:4px 0 0 0; color:#6b7280; font-size:0.9rem;">${dateStr}</p>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:2rem; margin-bottom:2rem;">
        <div style="background:#f9fafb; padding:1rem; border-radius:8px;">
          <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1rem;">🏪 Commerce</h3>
          <p style="margin:0; font-weight:bold;">${order.store_name || 'Commerce'}</p>
        </div>
        <div style="background:#f0fdf4; padding:1rem; border-radius:8px;">
          <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1rem;">👤 Client</h3>
          <p style="margin:0; font-weight:bold;">${order.client_name || 'Client'}</p>
          <p style="margin:4px 0 0 0; font-size:0.9rem; color:#4b5563;">📞 ${order.client_phone || 'Non spécifié'}</p>
          <p style="margin:4px 0 0 0; font-size:0.9rem; color:#4b5563;">📍 ${order.client_address || 'Non spécifiée'}</p>
        </div>
      </div>

      <table style="width:100%; border-collapse:collapse; margin-bottom:2rem;">
        <thead>
          <tr style="background:#0a1929; color:white;">
            <th style="padding:12px 8px; text-align:left; border-radius:6px 0 0 0;">Produit</th>
            <th style="padding:12px 8px; text-align:center;">Qté</th>
            <th style="padding:12px 8px; text-align:right;">Prix unit.</th>
            <th style="padding:12px 8px; text-align:right; border-radius:0 6px 0 0;">Total</th>
          </tr>
        </thead>
        <tbody>${itemsHTML}</tbody>
      </table>

      <div style="display:flex; justify-content:flex-end; margin-bottom:2rem;">
        <div style="width:250px;">
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #e5e7eb;">
            <span>Sous-total</span><span>${subtotal.toFixed(2)} $</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #e5e7eb;">
            <span>Livraison</span><span>${delivery.toFixed(2)} $</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #e5e7eb;">
            <span>Taxes</span><span>${tax.toFixed(2)} $</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:12px 0; font-size:1.3rem; font-weight:bold; color:#0a1929;">
            <span>TOTAL</span><span>${total.toFixed(2)} $</span>
          </div>
        </div>
      </div>
    </div>

    <div class="no-print" style="position:fixed; bottom:2rem; right:2rem; display:flex; gap:1rem; z-index:10000;">
      <button onclick="document.getElementById('invoice-modal').remove()" style="padding:12px 24px; background:#ef4444; color:white; border:none; border-radius:8px; cursor:pointer; font-weight:bold;">✖ Fermer</button>
      <button onclick="window.print()" style="padding:12px 24px; background:#10b981; color:white; border:none; border-radius:8px; cursor:pointer; font-weight:bold;">🖨️ Imprimer / PDF</button>
    </div>
  `;
  document.body.appendChild(modal);
};

// ==========================================
// ✏️ MODIFICATION INFOS COMMERCE
// ==========================================

function openEditStoreInfoModal() {
  let modal = document.getElementById('edit-store-info-modal');
  if (modal) modal.remove();

  const myStore = window.appData.stores.find(s => String(s.owner_id) === String(window.currentUser?.id));
  const currentOpenTime = myStore?.opening_time || '08:00';
  const currentCloseTime = myStore?.closing_time || '18:00';
  const currentOpenDays = myStore?.open_days || 'Lun,Mar,Mer,Je,Ven,Sam';

  modal = document.createElement('div');
  modal.id = 'edit-store-info-modal';
  modal.className = 'modal-bg show';
  modal.innerHTML = `
    <div class="modal" style="max-width:500px">
      <h2 style="color:#0a1929; margin-bottom:1.5rem;">🏪 Modifier mon commerce</h2>
      <form onsubmit="saveStoreInfo(event)">
        <div class="form-group">
          <label>🏪 Nom du commerce *</label>
          <input type="text" id="esi-name" required value="${myStore?.name || ''}">
        </div>
        <div class="form-group">
          <label>📍 Adresse *</label>
          <input type="text" id="esi-address" required value="${myStore?.address || ''}">
        </div>
        <div class="form-group">
          <label>📞 Téléphone</label>
          <input type="tel" id="esi-phone" value="${myStore?.phone || ''}">
        </div>
        <div class="form-group">
          <label>📧 Email</label>
          <input type="email" id="esi-email" value="${myStore?.email || ''}">
        </div>
        
        <div style="background:#f0f9ff; padding:1rem; border-radius:8px; margin:1rem 0; border-left:4px solid #3b82f6;">
          <h3 style="margin:0 0 0.75rem 0; color:#0a1929; font-size:1rem;">🕒 Horaires d'ouverture</h3>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:1rem; margin-bottom:0.75rem;">
            <div>
              <label style="font-size:0.85rem; color:#4b5563;">Heure d'ouverture</label>
              <input type="time" id="esi-open-time" value="${currentOpenTime}" style="width:100%; padding:8px; border:1px solid #d1d5db; border-radius:6px;">
            </div>
            <div>
              <label style="font-size:0.85rem; color:#4b5563;">Heure de fermeture</label>
              <input type="time" id="esi-close-time" value="${currentCloseTime}" style="width:100%; padding:8px; border:1px solid #d1d5db; border-radius:6px;">
            </div>
          </div>
          <div>
            <label style="font-size:0.85rem; color:#4b5563;">Jours d'ouverture</label>
            <input type="text" id="esi-open-days" placeholder="Lun,Mar,Mer,Je,Ven,Sam" value="${currentOpenDays}" style="width:100%; padding:8px; border:1px solid #d1d5db; border-radius:6px;">
          </div>
        </div>
        
        <div class="modal-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('edit-store-info-modal').remove()">Annuler</button>
          <button type="submit" class="btn btn-primary btn-sm">💾 Enregistrer</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(modal);
}

async function saveStoreInfo(e) {
  e.preventDefault();

  const updateData = {
    name: document.getElementById('esi-name').value.trim(),
    address: document.getElementById('esi-address').value.trim(),
    phone: document.getElementById('esi-phone').value.trim(),
    email: document.getElementById('esi-email').value.trim(),
    opening_time: document.getElementById('esi-open-time').value,
    closing_time: document.getElementById('esi-close-time').value,
    open_days: document.getElementById('esi-open-days').value.trim()
  };

  try {
    // 1. Sauvegarder les infos du commerce
    const { error } = await supabaseClient
      .from('stores')
      .update(updateData)
      .eq('owner_id', window.currentUser.id);
    if (error) throw error;

    // 2. 🆕 Géocoder automatiquement la nouvelle adresse
    if (updateData.address) {
      showToast('📍 Géocodage de l\'adresse...');
      const coords = await geocodeAddress(updateData.address);
      if (coords) {
        await saveStoreCoords(
          (window.appData.stores.find(s => String(s.owner_id) === String(window.currentUser.id)) || {}).id,
          coords.lat, coords.lng
        );
        showToast('✅ Commerce mis à jour + coordonnées enregistrées !');
      } else {
        showToast('⚠️ Commerce mis à jour, mais adresse introuvable sur la carte.');
      }
    } else {
      showToast('✅ Commerce mis à jour !');
    }

    const modal = document.getElementById('edit-store-info-modal');
    if (modal) modal.remove();
    showStoreDashboard();
  } catch (err) {
    console.error("❌ Erreur sauvegarde commerce:", err);
    showToast('❌ Erreur : ' + err.message);
  }
}

// ==========================================
// 📊 STATS HEADER DROPDOWN
// ==========================================

async function fetchPendingOrdersCount() {
  if (!window.currentUser || window.currentUser.role !== 'store') return;
  try {
    const { data: storeData } = await supabaseClient
      .from('stores').select('id').eq('owner_id', window.currentUser.id).maybeSingle();
    if (!storeData) return;

    const { count } = await supabaseClient
      .from('orders').select('*', { count: 'exact', head: true })
      .eq('store_id', storeData.id)
      .in('status', ['pending', 'confirmed']);

    const el = document.getElementById('store-pending-count');
    if (el && count !== null) el.textContent = count;
  } catch (err) { console.error('❌ Erreur stats store:', err); }
}

// ==========================================
// 🛍️ PRODUCT MANAGEMENT CARD
// ==========================================
function renderProductManagementCard(product) {
  const isAvailable = product.available !== false;
  const category = (window.appData.categories || []).find(
    c => String(c.id) === String(product.category_id)
  );
  const categoryName = category ? category.name : 'Non catégorisé';

  return `
    <div class="product-management-card" data-product-id="${product.id}">
      <div class="product-management-header">
        <div class="product-management-icon">${product.icon || '📦'}</div>
        <div class="product-management-info">
          <h4 class="product-management-name">${product.name || 'Sans nom'}</h4>
          <p class="product-management-category">${categoryName}</p>
        </div>
        <span class="product-management-badge ${isAvailable ? 'available' : 'unavailable'}">
          ${isAvailable ? 'Disponible' : 'Indisponible'}
        </span>
      </div>
      <div class="product-management-footer">
        <div class="product-management-price">${(product.price || 0).toFixed(2)} $</div>
        <div class="product-management-actions">
          <button class="btn-edit" onclick="editProduct('${product.id}')">
            ✏️ Modifier
          </button>
          <button class="btn-delete" onclick="deleteProduct('${product.id}')" title="Supprimer">
            🗑️
          </button>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 📦 ORDER PROCESSING CARD
// ==========================================

function renderOrderProcessingCard(order) {
  const statusMap = {
    'pending': { label: 'À préparer', class: 'pending' },
    'confirmed': { label: 'Confirmée', class: 'confirmed' },
    'searching_driver': { label: 'Recherche livreur', class: 'confirmed' },
    'driver_assigned': { label: 'Livreur assigné', class: 'confirmed' },
    'preparing': { label: 'En préparation', class: 'confirmed' },
    'in_progress': { label: 'En préparation', class: 'confirmed' },
    'ready_for_pickup': { label: 'Prête', class: 'ready' },
    'picked_up': { label: 'Récupérée', class: 'ready' },
    'delivered': { label: 'Livrée', class: 'completed' },
    'completed': { label: 'Terminée', class: 'completed' },
    'cancelled': { label: 'Annulée', class: 'cancelled' }
  };

  const status = statusMap[order.status] || { label: 'Inconnue', class: 'pending' };
  const items = order.items || [];
  const orderNum = order.order_number || String(order.id).slice(0, 8).toUpperCase();

  let actionsHTML = '';
  if (order.status === 'pending') {
    actionsHTML = `
      <button class="btn btn-success" onclick="window.updateStoreOrderStatus('${order.id}', 'confirmed')">✅ Confirmer</button>
      <button class="btn btn-outline" onclick="window.updateStoreOrderStatus('${order.id}', 'cancelled')">❌ Refuser</button>
      <button class="btn btn-outline" onclick="window.openOrderInvoiceModal(window._storeOrders.find(o => String(o.id) === String('${order.id}')))">🖨️ Facture</button>
    `;
  } else if (['confirmed', 'searching_driver', 'driver_assigned', 'preparing', 'in_progress'].includes(order.status)) {
    actionsHTML = `
      <button class="btn btn-success" onclick="window.updateStoreOrderStatus('${order.id}', 'ready_for_pickup')">📦 Prête</button>
      <button class="btn btn-outline" onclick="window.openOrderInvoiceModal(window._storeOrders.find(o => String(o.id) === String('${order.id}')))">🖨️ Facture</button>
    `;
  } else if (order.status === 'ready_for_pickup') {
    actionsHTML = `
      <span style="color:var(--color-text-secondary); font-size:0.9rem;">⏳ En attente du livreur</span>
      <button class="btn btn-outline" onclick="window.openOrderInvoiceModal(window._storeOrders.find(o => String(o.id) === String('${order.id}')))">🖨️ Facture</button>
    `;
  } else if (['picked_up', 'delivered', 'completed'].includes(order.status)) {
    actionsHTML = `
      <span style="color:var(--color-success); font-size:0.9rem; font-weight:600;">✅ Terminée</span>
      <button class="btn btn-outline" onclick="window.openOrderInvoiceModal(window._storeOrders.find(o => String(o.id) === String('${order.id}')))">🖨️ Facture</button>
    `;
  } else if (order.status === 'cancelled') {
    actionsHTML = `
      <span style="color:var(--color-danger, #ef4444); font-size:0.9rem; font-weight:600;">❌ Annulée</span>
      <button class="btn btn-outline" onclick="window.openOrderInvoiceModal(window._storeOrders.find(o => String(o.id) === String('${order.id}')))">🖨️ Facture</button>
    `;
  }

  return `
    <div class="order-processing-card" data-order-id="${order.id}">
      <div class="order-processing-header">
        <h3 class="order-processing-title">Commande #${orderNum}</h3>
        <span class="order-processing-status ${status.class}">${status.label}</span>
      </div>
      <div class="order-processing-customer">
        <div class="order-processing-customer-info"><span class="icon">👤</span><strong>${order.client_name || 'Client'}</strong></div>
        <div class="order-processing-customer-info"><span class="icon">📍</span><span>${order.client_address || 'Adresse non fournie'}</span></div>
        <div class="order-processing-customer-info"><span class="icon">📞</span><span>${order.client_phone || 'Non spécifié'}</span></div>
      </div>
      <div>
        <strong style="color:var(--color-primary); font-size:var(--font-size-base);">Articles:</strong>
        <ul class="order-processing-items">
          ${items.map(item => `<li><strong>${item.qty || 1} × ${item.name || 'Produit'}</strong> (${((item.price || 0) * (item.qty || 1)).toFixed(2)} $)</li>`).join('')}
        </ul>
      </div>
      <div class="order-processing-footer">
        <div class="order-processing-total">Total: <span>${(order.total || 0).toFixed(2)} $</span></div>
        <div class="order-processing-actions">${actionsHTML}</div>
      </div>
    </div>
  `;
}

// ==========================================
// 🔄 MISE À JOUR DES RENDUS EXISTANTS
// ==========================================

// Remplacer generateStoreOrderCard par la nouvelle version
window.generateStoreOrderCard = function (order) {
  return renderOrderProcessingCard(order);
};

// Fonction pour afficher les produits dans le dashboard
function renderRecentProducts(products) {
  const container = document.getElementById('store-products-list');
  if (!container) return;

  if (products.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1; padding: var(--space-2xl);">
        <div class="empty-state-icon">📦</div>
        <h3>Aucun produit</h3>
        <p>Commencez par ajouter votre premier produit.</p>
        <button class="btn btn-primary" onclick="openStoreProductModal()">➕ Ajouter un produit</button>
      </div>
    `;
    return;
  }

  container.innerHTML = products.map(product =>
    renderProductManagementCard(product)
  ).join('');
}

// ==========================================
// 🔄 STORE DASHBOARD AUTO-REFRESH
// ==========================================
window.startStoreAutoRefresh = function() {
  // Clear any existing interval to prevent duplicates
  if (storeRefreshInterval) {
    clearInterval(storeRefreshInterval);
  }

  console.log(`⏱️ [STORE] Auto-refresh started (every ${STORE_REFRESH_INTERVAL_MS / 1000}s)`);

  storeRefreshInterval = setInterval(() => {
    // Only refresh if the store view is currently visible
    const storeViewVisible = document.getElementById('view-store')?.style.display === 'block';
    
    if (storeViewVisible) {
      if (typeof window.loadStoreOrders === 'function') {
        window.loadStoreOrders();
      }
      if (typeof loadDashboardOrders === 'function' && window.currentStoreId) {
        loadDashboardOrders(window.currentStoreId, 5);
      }
      if (typeof fetchPendingOrdersCount === 'function') {
        fetchPendingOrdersCount();
      }
    } else {
      // Auto-stop when leaving store view
      window.stopStoreAutoRefresh();
    }
  }, STORE_REFRESH_INTERVAL_MS);
};

window.stopStoreAutoRefresh = function() {
  if (storeRefreshInterval) {
    clearInterval(storeRefreshInterval);
    storeRefreshInterval = null;
    console.log('⏸️ [STORE] Auto-refresh stopped');
  }
};

window.manualRefreshStoreOrders = async function() {
  const btn = document.getElementById('btn-refresh-store-orders');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Rafraîchissement...';
  }
  
  try {
    if (typeof window.loadStoreOrders === 'function') {
      await window.loadStoreOrders();
    }
    if (typeof loadDashboardOrders === 'function' && window.currentStoreId) {
      await loadDashboardOrders(window.currentStoreId, 5);
    }
    showToast('✅ Commandes rafraîchies');
  } catch (err) {
    console.error('❌ Erreur refresh:', err);
    showToast('❌ Erreur de rafraîchissement');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔄 Rafraîchir';
    }
  }
};

// ==========================================
// 🚀 EXPOSITION GLOBALE
// ==========================================
window.goToMyStore = goToMyStore;
window.showStoreInventory = showStoreInventory;
window.showStoreOrders = showStoreOrders;
window.showStoreCategories = showStoreCategories;
window.showStoreProducts = showStoreProducts;
window.showStoreDashboard = showStoreDashboard;
window.loadStoreOrders = loadStoreOrders;
window.loadDashboardOrders = loadDashboardOrders;
window.switchInventoryTab = switchInventoryTab;
window.renderProductsTable = renderProductsTable;
window.renderCategoriesTable = renderCategoriesTable;
window.filterProducts = filterProducts;
window.filterCategories = filterCategories;
window.editProduct = editProduct;
window.toggleProductAvailability = toggleProductAvailability;
window.deleteProduct = deleteProduct;
window.editCategory = editCategory;
window.deleteCategory = deleteCategory;
window.exportProducts = exportProducts;
window.openStoreProductModal = openStoreProductModal;
window.openStoreCategoryModal = openStoreCategoryModal;
window.saveStoreCategory = saveStoreCategory;
window.openEditStoreInfoModal = openEditStoreInfoModal;
window.saveStoreInfo = saveStoreInfo;
window.fetchPendingOrdersCount = fetchPendingOrdersCount;
window.renderProductManagementCard = renderProductManagementCard;
window.renderOrderProcessingCard = renderOrderProcessingCard;
window.startStoreAutoRefresh = window.startStoreAutoRefresh;
window.stopStoreAutoRefresh = window.stopStoreAutoRefresh;
window.manualRefreshStoreOrders = window.manualRefreshStoreOrders;

// ==========================================
// 🚀 INITIALISATION
// ==========================================
document.addEventListener('app:ready', () => {
  console.log('🏪 [STORE] Module commerce prêt');
});

console.log("✅ [07-store.js] Dashboard commerce chargé !");