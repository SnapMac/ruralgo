// ==========================================
// ⚙️ FICHIER 09 : DASHBOARD ADMIN
// ==========================================
// Version complète avec:
// - Statut livreur non-redondant
// - File de dispatch visible + ajout manuel
// - Empty states corrects
// - Quick actions compactes
// ==========================================

console.log("🔄 [09-admin.js] Chargement du dashboard admin...");

// ==========================================
// 🗺️ MAPBOX GEOCODING
// ==========================================
const geoCache = {};

async function getLocalityName(lat, lng) {
  if (!lat || !lng) return 'N/A';
  const key = `${parseFloat(lat).toFixed(3)},${parseFloat(lng).toFixed(3)}`;
  if (geoCache[key]) return geoCache[key];

  if (!MAPBOX_TOKEN) {
    return `${parseFloat(lat).toFixed(4)}, ${parseFloat(lng).toFixed(4)}`;
  }

  try {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${MAPBOX_TOKEN}&types=place,locality,neighborhood,district&limit=1`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Mapbox API error: ${response.status}`);
    const data = await response.json();
    if (data.features && data.features.length > 0) {
      const feature = data.features[0];
      const locality = feature.text || feature.place_name.split(',')[0];
      geoCache[key] = locality;
      return locality;
    }
    geoCache[key] = 'Lieu isolé';
    return 'Lieu isolé';
  } catch (error) {
    console.warn("❌ Erreur géocodage Mapbox:", error);
    return `${parseFloat(lat).toFixed(4)}, ${parseFloat(lng).toFixed(4)}`;
  }
}

// ==========================================
// 🌐 EDGE FUNCTION HELPER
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
// 🧭 NAVIGATION ADMIN
// ==========================================

function showAdminDashboard() {
  console.log("[ADMIN] Navigation vers Dashboard");
  _navigateToAdminSection('dashboard', 'admin-dashboard-section');
  loadAdminDashboard();
  window.setActiveNavItem('nav-admin', 0);
}

function showAdminOrders() {
  console.log("[ADMIN] Navigation vers Commandes");
  _navigateToAdminSection('orders', 'admin-orders-section');
  loadAdminOrders();
  window.setActiveNavItem('nav-admin', 1);
}

function showAdminStores() {
  console.log("[ADMIN] Navigation vers Commerces");
  _navigateToAdminSection('stores', 'admin-stores-section');
  loadAdminStores();
  window.setActiveNavItem('nav-admin', 2);
}

function showAdminClients() {
  console.log("[ADMIN] Navigation vers Clients");
  _navigateToAdminSection('clients', 'admin-clients-section');
  loadAdminClients();
  window.setActiveNavItem('nav-admin', 3);
}

function showAdminDrivers() {
  console.log("[ADMIN] Navigation vers Livreurs");
  _navigateToAdminSection('drivers', 'admin-drivers-section');
  loadAdminDrivers();
  window.setActiveNavItem('nav-admin', 4);
}

function showAdminPendingStores() {
  console.log("[ADMIN] Navigation vers Demandes de commerces");
  _navigateToAdminSection('pending-stores', 'admin-pending-stores-section');
  loadAdminPendingStores();
  window.setActiveNavItem('nav-admin', 5);
}

function showAdminSettings() {
  console.log("[ADMIN] Navigation vers Paramètres");
  _navigateToAdminSection('settings', 'admin-settings-section');
  loadAdminSettings();
  window.setActiveNavItem('nav-admin', 6);
}

function showAdminPayroll() {
  console.log("💰 [ADMIN] Navigation vers Paie des livreurs");
  _navigateToAdminSection('payroll', 'admin-payroll-section');
  window.loadAdminPayroll();
  window.setActiveNavItem('nav-admin', 7);
}

function _navigateToAdminSection(tabName, sectionId) {
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const adminView = document.getElementById('view-admin');
  if (!adminView) {
    console.error("❌ [ADMIN] Vue 'view-admin' introuvable");
    return;
  }
  adminView.style.display = 'block';
  adminView.classList.add('active');

  adminView.querySelectorAll('section[id]').forEach(s => s.style.display = 'none');

  const section = document.getElementById(sectionId);
  if (section) {
    section.style.display = 'block';
  } else {
    console.warn(`⚠️ [ADMIN] Section '${sectionId}' introuvable`);
  }

  document.querySelectorAll('.admin-side li').forEach(li => {
    li.classList.remove('active');
    if (li.getAttribute('data-tab') === tabName) {
      li.classList.add('active');
    }
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function adminTab(tabName, btnElement) {
  console.log("📑 [ADMIN] Onglet demandé:", tabName);

  if (!window.currentUser || window.currentUser.role !== 'admin') {
    showToast("⚠️ Accès réservé aux administrateurs.");
    return;
  }

  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const adminView = document.getElementById('view-admin');
  if (!adminView) return;
  adminView.style.display = 'block';
  adminView.classList.add('active');

  adminView.querySelectorAll('section[id]').forEach(s => s.style.display = 'none');

  if (btnElement) {
    btnElement.closest('.inventory-tabs')?.querySelectorAll('.inventory-tab').forEach(t => t.classList.remove('active'));
    btnElement.classList.add('active');
  }

  const sectionMap = {
    'dashboard': 'admin-dashboard-section',
    'orders': 'admin-orders-section',
    'stores': 'admin-stores-section',
    'pending-stores': 'admin-pending-stores-section',
    'clients': 'admin-clients-section',
    'drivers': 'admin-drivers-section',
    'settings': 'admin-settings-section',
    'payroll': 'admin-payroll-section'
  };

  const sectionId = sectionMap[tabName];
  const section = document.getElementById(sectionId);
  if (section) section.style.display = 'block';

  switch (tabName) {
    case 'dashboard': loadAdminDashboard(); break;
    case 'orders': loadAdminOrders(); break;
    case 'stores': loadAdminStores(); break;
    case 'pending-stores': loadAdminPendingStores(); break;
    case 'clients': loadAdminClients(); break;
    case 'drivers': loadAdminDrivers(); break;
    case 'settings': loadAdminSettings(); break;
    case 'payroll': window.loadAdminPayroll(); break;
  }
}

// ==========================================
// 📊 DASHBOARD ADMIN
// ==========================================

async function loadAdminDashboard() {
  console.log("📊 [ADMIN] Chargement du dashboard...");

  try {
    await loadAllData(true);

    const stores = window.appData.stores || [];
    const orders = window.appData.orders || [];
    const profiles = window.appData.profiles || [];

    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthlyOrders = orders.filter(o => new Date(o.created_at) >= firstDayOfMonth);
    const monthlyRevenue = monthlyOrders.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);

    const activeOrders = orders.filter(o => !['delivered', 'completed', 'cancelled'].includes(o.status));
    const pendingOrders = orders.filter(o => o.status === 'pending');

    const activeStores = stores.filter(s => s.status === 'active');
    const pendingStores = stores.filter(s => s.status === 'pending');

    const totalUsers = profiles.length;
    const newUsersThisMonth = profiles.filter(p => new Date(p.created_at) >= firstDayOfMonth).length;

    const elRevenue = document.getElementById('admin-stat-revenue');
    if (elRevenue) elRevenue.textContent = `${monthlyRevenue.toFixed(2)} $`;

    const elOrders = document.getElementById('admin-stat-orders');
    if (elOrders) elOrders.textContent = activeOrders.length;

    const elPendingTrend = document.getElementById('admin-pending-trend');
    if (elPendingTrend) elPendingTrend.textContent = `${pendingOrders.length} en attente`;

    const elStores = document.getElementById('admin-stat-stores');
    if (elStores) elStores.textContent = activeStores.length;

    const elPendingStores = document.getElementById('admin-pending-stores-trend');
    if (elPendingStores) elPendingStores.textContent = `${pendingStores.length} en attente`;

    const elUsers = document.getElementById('admin-stat-users');
    if (elUsers) elUsers.textContent = totalUsers;

    const elUsersTrend = document.getElementById('admin-users-trend');
    if (elUsersTrend) elUsersTrend.textContent = `↑ ${newUsersThisMonth} ce mois`;

    renderAdminRecentOrders(orders.slice(0, 5));
    renderAdminPendingStores(pendingStores.slice(0, 3));

    window.loadDriverStatusAdmin();
    window.loadDispatchQueueAdmin();

    console.log("✅ [ADMIN] Dashboard chargé");

  } catch (error) {
    console.error("❌ [ADMIN] Erreur loadAdminDashboard:", error);
  }
}

function renderAdminRecentOrders(orders) {
  const container = document.getElementById('admin-recent-orders');
  if (!container) return;

  if (orders.length === 0) {
    container.innerHTML = `
      <div class="admin-empty-state">
        <div class="admin-empty-icon">📭</div>
        <h3>Aucune commande</h3>
        <p>Les commandes apparaîtront ici dès qu'elles seront passées.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = orders.map(order => {
    const statusMeta = getAdminOrderStatusMeta(order.status);
    const date = new Date(order.created_at).toLocaleString('fr-CA', {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    return `
      <div class="order-card" data-order-id="${order.id}" style="border-left-color: ${statusMeta.color};">
        <div class="order-card-header">
          <div>
            <h4 style="margin:0; color:var(--color-primary);">Commande #${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</h4>
            <span style="font-size:0.85rem; color:var(--color-text-secondary);">${date}</span>
          </div>
          <span class="badge" style="background:${statusMeta.color}; color:white; padding:6px 12px; border-radius:20px; font-weight:bold;">
            ${statusMeta.label}
          </span>
        </div>

        <div class="order-card-details">
          <div style="margin-bottom:0.5rem;"><strong>👤 Client:</strong> ${order.client_name || 'Client'}</div>
          <div style="margin-bottom:0.5rem;"><strong>🏪 Commerce:</strong> ${order.store_name || 'Commerce'}</div>
          <div><strong>📍 Adresse:</strong> ${order.client_address || 'Non fournie'}</div>
        </div>

        <div class="order-card-actions">
          <div style="font-size:1.1rem; font-weight:bold; color:var(--color-primary);">
            💰 ${(order.total || 0).toFixed(2)} $
          </div>
          <button class="btn btn-sm btn-outline" onclick="showAdminOrderDetail('${order.id}')">
            👁️ Détails
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function renderAdminPendingStores(stores) {
  const container = document.getElementById('admin-pending-stores');
  if (!container) return;

  // ✅ FIX: Empty state correct avec icône et style cohérent
  if (!stores || stores.length === 0) {
    container.innerHTML = `
      <div class="admin-empty-state">
        <div class="admin-empty-icon">✅</div>
        <h3>Aucune demande en attente</h3>
        <p>Toutes les demandes de commerces ont été traitées.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = stores.map(store => renderPendingStoreCard(store)).join('');
}

function renderPendingStoreCard(store) {
  return `
    <div class="pending-store-card" data-store-id="${store.id}">
      <div class="pending-store-header">
        <div>
          <h4 class="pending-store-title">🏪 ${store.name || 'Nouveau Commerce'}</h4>
          <p class="pending-store-owner">Propriétaire: ${store.owner_name || 'Inconnu'}</p>
        </div>
        <span class="pending-store-badge">En attente</span>
      </div>

      <div class="pending-store-contact">
        <div class="pending-store-contact-info">
          <span class="icon">📧</span>
          <span>${store.email || 'Non spécifié'}</span>
        </div>
        <div class="pending-store-contact-info">
          <span class="icon">📞</span>
          <span>${store.phone || 'Non spécifié'}</span>
        </div>
        <div class="pending-store-contact-info">
          <span class="icon">📍</span>
          <span>${store.address || 'Adresse non fournie'}</span>
        </div>
      </div>

      <div class="pending-store-actions">
        <button class="btn btn-approve" onclick="approveStore('${store.id}')">
          ✅ Approuver
        </button>
        <button class="btn btn-reject" onclick="rejectStore('${store.id}')">
          ❌ Refuser
        </button>
      </div>
    </div>
  `;
}

async function approveStore(storeId) {
  if (!confirm('Voulez-vous approuver ce commerce ?')) return;

  try {
    showToast('⏳ Approbation en cours...');

    const { error } = await supabaseClient
      .from('stores')
      .update({ status: 'active', approved_at: new Date().toISOString() })
      .eq('id', storeId);

    if (error) throw error;

    showToast('✅ Commerce approuvé !');
    loadAdminDashboard();

  } catch (error) {
    console.error('❌ Erreur approveStore:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

async function rejectStore(storeId) {
  if (!confirm('Voulez-vous refuser ce commerce ?')) return;

  try {
    showToast('⏳ Refus en cours...');

    const { error } = await supabaseClient
      .from('stores')
      .update({ status: 'rejected', rejected_at: new Date().toISOString() })
      .eq('id', storeId);

    if (error) throw error;

    showToast('❌ Commerce refusé');
    loadAdminDashboard();

  } catch (error) {
    console.error('❌ Erreur rejectStore:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// 📦 GESTION DES COMMANDES
// ==========================================

let currentAdminOrders = [];
let currentAdminOrderFilter = 'all';

async function loadAdminOrders() {
  const container = document.getElementById('admin-orders-table-container');
  if (!container) return;

  container.innerHTML = `
    <div class="admin-empty-state">
      <div class="admin-empty-icon">⏳</div>
      <h3>Chargement...</h3>
    </div>
  `;

  try {
    await loadOrdersFromDB(null, 'admin', true);
    currentAdminOrders = window.appData.orders || [];

    updateAdminOrderCounts();
    applyAdminOrderFilter();

  } catch (error) {
    console.error("❌ [ADMIN] Erreur loadAdminOrders:", error);
    container.innerHTML = `
      <div class="admin-empty-state">
        <div class="admin-empty-icon">❌</div>
        <h3>Erreur de chargement</h3>
        <p>${error.message}</p>
      </div>
    `;
  }
}

function updateAdminOrderCounts() {
  const counts = {
    all: currentAdminOrders.length,
    pending: currentAdminOrders.filter(o => o.status === 'pending').length,
    in_progress: currentAdminOrders.filter(o => ['confirmed', 'preparing', 'driver_assigned', 'picked_up', 'searching_driver'].includes(o.status)).length,
    delivered: currentAdminOrders.filter(o => ['delivered', 'completed'].includes(o.status)).length,
    cancelled: currentAdminOrders.filter(o => o.status === 'cancelled').length
  };

  const map = {
    'admin-orders-count-all': counts.all,
    'admin-orders-count-pending': counts.pending,
    'admin-orders-count-progress': counts.in_progress,
    'admin-orders-count-delivered': counts.delivered,
    'admin-orders-count-cancelled': counts.cancelled
  };

  Object.entries(map).forEach(([id, count]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = count;
  });
}

function applyAdminOrderFilter() {
  const container = document.getElementById('admin-orders-table-container');
  if (!container) return;

  const searchTerm = (document.getElementById('admin-orders-search')?.value || '').toLowerCase().trim();

  let filtered = currentAdminOrders;

  if (currentAdminOrderFilter !== 'all') {
    if (currentAdminOrderFilter === 'in_progress') {
      filtered = filtered.filter(o => ['confirmed', 'preparing', 'driver_assigned', 'picked_up', 'searching_driver'].includes(o.status));
    } else {
      filtered = filtered.filter(o => o.status === currentAdminOrderFilter);
    }
  }

  if (searchTerm) {
    filtered = filtered.filter(order => {
      const orderNum = String(order.order_number || order.id || '').toLowerCase();
      const clientName = String(order.client_name || '').toLowerCase();
      const storeName = String(order.store_name || '').toLowerCase();
      return orderNum.includes(searchTerm) || clientName.includes(searchTerm) || storeName.includes(searchTerm);
    });
  }

  if (currentAdminOrders.length === 0) {
    container.innerHTML = `
      <div class="admin-empty-state">
        <div class="admin-empty-icon">📭</div>
        <h3>Aucune commande</h3>
        <p>Les commandes apparaîtront ici dès qu'elles seront passées.</p>
      </div>
    `;
  } else if (filtered.length === 0) {
    container.innerHTML = `
      <div class="admin-empty-state">
        <div class="admin-empty-icon">🔍</div>
        <h3>Aucun résultat</h3>
        <p>Aucune commande ne correspond à votre recherche.</p>
        <button class="btn btn-outline" onclick="resetAdminOrderFilters()" style="margin-top:1rem;">
          ↩️ Réinitialiser
        </button>
      </div>
    `;
  } else {
    renderAdminOrdersTable(filtered);
  }
}

function renderAdminOrdersTable(orders) {
  const container = document.getElementById('admin-orders-table-container');
  if (!container) return;

  container.innerHTML = `
    <div class="admin-table-container">
      <table class="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Date</th>
            <th>Client</th>
            <th>Commerce</th>
            <th>Statut</th>
            <th>Total</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map(order => {
            const statusMeta = getAdminOrderStatusMeta(order.status);
            const date = new Date(order.created_at).toLocaleDateString('fr-CA');
            return `
              <tr>
                <td><strong>#${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</strong></td>
                <td>${date}</td>
                <td>${order.client_name || 'Client'}</td>
                <td>${order.store_name || 'Commerce'}</td>
                <td><span class="badge" style="background:${statusMeta.color}; color:white; padding:4px 10px; border-radius:12px; font-size:0.75rem;">${statusMeta.label}</span></td>
                <td><strong>${(order.total || 0).toFixed(2)} $</strong></td>
                <td>
                  <button class="btn btn-sm btn-outline" onclick="showAdminOrderDetail('${order.id}')">👁️</button>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function filterAdminOrders(filter) {
  currentAdminOrderFilter = filter;

  document.querySelectorAll('#admin-orders-tabs .inventory-tab').forEach(tab => {
    tab.classList.remove('active');
    if (tab.getAttribute('data-filter') === filter) tab.classList.add('active');
  });

  applyAdminOrderFilter();
}

function searchAdminOrders() {
  applyAdminOrderFilter();
}

function resetAdminOrderFilters() {
  filterAdminOrders('all');
  const searchInput = document.getElementById('admin-orders-search');
  if (searchInput) searchInput.value = '';
}

function showAdminOrderDetail(orderId) {
  const order = currentAdminOrders.find(o => String(o.id) === String(orderId));
  if (!order) {
    showToast('❌ Commande introuvable');
    return;
  }

  if (typeof openOrderInvoiceModal === 'function') {
    openOrderInvoiceModal(order);
  }
}

function exportAdminOrders() {
  if (currentAdminOrders.length === 0) {
    showToast('⚠️ Aucune commande à exporter');
    return;
  }

  const headers = ['ID', 'Date', 'Client', 'Commerce', 'Statut', 'Total'];
  const rows = currentAdminOrders.map(order => [
    order.order_number || String(order.id).slice(0, 8),
    new Date(order.created_at).toLocaleDateString('fr-CA'),
    `"${(order.client_name || '').replace(/"/g, '""')}"`,
    `"${(order.store_name || '').replace(/"/g, '""')}"`,
    order.status,
    (order.total || 0).toFixed(2)
  ].join(','));

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `commandes_admin_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  showToast(`📥 ${currentAdminOrders.length} commandes exportées`);
}

// ==========================================
// 🏪 GESTION DES COMMERCES
// ==========================================

let currentAdminStores = [];
let currentAdminStoreFilter = 'all';

async function loadAdminStores() {
  const container = document.getElementById('admin-stores-grid');
  if (!container) return;

  container.innerHTML = `
    <div class="admin-empty-state" style="grid-column: 1/-1;">
      <div class="admin-empty-icon">⏳</div>
      <h3>Chargement...</h3>
    </div>
  `;

  try {
    await loadStoresFromDB(true);
    currentAdminStores = window.appData.stores || [];

    updateAdminStoreCounts();
    applyAdminStoreFilter();

  } catch (error) {
    console.error("❌ [ADMIN] Erreur loadAdminStores:", error);
  }
}

function updateAdminStoreCounts() {
  const counts = {
    all: currentAdminStores.length,
    active: currentAdminStores.filter(s => s.status === 'active').length,
    pending: currentAdminStores.filter(s => s.status === 'pending').length,
    suspended: currentAdminStores.filter(s => s.status === 'suspended').length
  };

  const map = {
    'admin-stores-count-all': counts.all,
    'admin-stores-count-active': counts.active,
    'admin-stores-count-pending': counts.pending,
    'admin-stores-count-suspended': counts.suspended
  };

  Object.entries(map).forEach(([id, count]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = count;
  });
}

function applyAdminStoreFilter() {
  const container = document.getElementById('admin-stores-grid');
  if (!container) return;

  const searchTerm = (document.getElementById('admin-stores-search')?.value || '').toLowerCase().trim();

  let filtered = currentAdminStores;

  if (currentAdminStoreFilter !== 'all') {
    filtered = filtered.filter(s => s.status === currentAdminStoreFilter);
  }

  if (searchTerm) {
    filtered = filtered.filter(store => {
      const name = String(store.name || '').toLowerCase();
      const email = String(store.email || '').toLowerCase();
      return name.includes(searchTerm) || email.includes(searchTerm);
    });
  }

  if (currentAdminStores.length === 0) {
    container.innerHTML = `
      <div class="admin-empty-state" style="grid-column: 1/-1;">
        <div class="admin-empty-icon">🏪</div>
        <h3>Aucun commerce</h3>
        <p>Les commerces apparaîtront ici dès qu'ils s'inscriront.</p>
      </div>
    `;
  } else if (filtered.length === 0) {
    container.innerHTML = `
      <div class="admin-empty-state" style="grid-column: 1/-1;">
        <div class="admin-empty-icon">🔍</div>
        <h3>Aucun résultat</h3>
        <button class="btn btn-outline" onclick="resetAdminStoreFilters()" style="margin-top:1rem;">↩️ Réinitialiser</button>
      </div>
    `;
  } else {
    container.innerHTML = filtered.map(store => renderAdminStoreCard(store)).join('');
  }
}

function renderAdminStoreCard(store) {
  const statusClass = store.status === 'active' ? 'status-active' : store.status === 'pending' ? 'status-pending' : 'status-suspended';
  const statusBadge = store.status === 'active' ? 'badge-success' : store.status === 'pending' ? 'badge-warning' : 'badge-error';
  const statusLabel = store.status === 'active' ? '✅ Actif' : store.status === 'pending' ? '⏳ En attente' : '⚠️ Suspendu';

  return `
    <div class="store-admin-card ${statusClass}" data-store-id="${store.id}">
      <div class="store-admin-header">
        <div class="store-admin-icon">${store.icon || '🏪'}</div>
        <div class="store-admin-info">
          <h4 class="store-admin-name">${store.name || 'Sans nom'}</h4>
          <p class="store-admin-type">${store.type || 'Commerce'} • ${store.forfait || 'essai'}</p>
        </div>
        <span class="badge ${statusBadge}">${statusLabel}</span>
      </div>

      <div class="store-admin-details">
        <div>📧 ${store.email || 'Non spécifié'}</div>
        <div>📞 ${store.phone || 'Non spécifié'}</div>
        <div>📍 ${store.address || 'Non spécifié'}</div>
      </div>

      <div class="store-admin-actions">
        ${store.status === 'pending' ? `
          <button class="btn btn-approve" onclick="approveStore('${store.id}')">✅ Approuver</button>
          <button class="btn btn-reject" onclick="rejectStore('${store.id}')">❌ Refuser</button>
        ` : store.status === 'active' ? `
          <button class="btn btn-suspend" onclick="suspendStore('${store.id}')">⚠️ Suspendre</button>
          <button class="btn btn-edit" onclick="editStore('${store.id}')">✏️ Modifier</button>
        ` : `
          <button class="btn btn-approve" onclick="activateStore('${store.id}')">✅ Réactiver</button>
        `}
      </div>
    </div>
  `;
}

function filterAdminStores(filter) {
  currentAdminStoreFilter = filter;

  document.querySelectorAll('#admin-stores-tabs .inventory-tab').forEach(tab => {
    tab.classList.remove('active');
    if (tab.getAttribute('data-filter') === filter) tab.classList.add('active');
  });

  applyAdminStoreFilter();
}

function searchAdminStores() {
  applyAdminStoreFilter();
}

function resetAdminStoreFilters() {
  filterAdminStores('all');
  const searchInput = document.getElementById('admin-stores-search');
  if (searchInput) searchInput.value = '';
}

async function suspendStore(storeId) {
  if (!confirm('Voulez-vous suspendre ce commerce ?')) return;

  try {
    const { error } = await supabaseClient
      .from('stores')
      .update({ status: 'suspended' })
      .eq('id', storeId);

    if (error) throw error;

    showToast('⚠️ Commerce suspendu');
    loadAdminStores();

  } catch (error) {
    console.error('❌ Erreur suspendStore:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

async function activateStore(storeId) {
  try {
    const { error } = await supabaseClient
      .from('stores')
      .update({ status: 'active' })
      .eq('id', storeId);

    if (error) throw error;

    showToast('✅ Commerce réactivé');
    loadAdminStores();

  } catch (error) {
    console.error('❌ Erreur activateStore:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

function editStore(storeId) {
  showToast('✏️ Fonctionnalité en développement');
}

function exportAdminStores() {
  if (currentAdminStores.length === 0) {
    showToast('⚠️ Aucun commerce à exporter');
    return;
  }

  const headers = ['ID', 'Nom', 'Type', 'Email', 'Téléphone', 'Adresse', 'Statut', 'Forfait'];
  const rows = currentAdminStores.map(store => [
    store.id,
    `"${(store.name || '').replace(/"/g, '""')}"`,
    store.type || '',
    store.email || '',
    store.phone || '',
    `"${(store.address || '').replace(/"/g, '""')}"`,
    store.status || '',
    store.forfait || ''
  ].join(','));

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `commerces_admin_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  showToast(`📥 ${currentAdminStores.length} commerces exportés`);
}

// ==========================================
// ⏳ DEMANDES DE COMMERCES (PENDING)
// ==========================================

async function loadAdminPendingStores() {
  const container = document.getElementById('admin-pending-stores-list');
  if (!container) return;

  container.innerHTML = `
    <div class="admin-empty-state">
      <div class="admin-empty-icon">⏳</div>
      <h3>Chargement...</h3>
    </div>
  `;

  try {
    await loadStoresFromDB(true);
    const pendingStores = (window.appData.stores || []).filter(s => s.status === 'pending');

    // ✅ FIX: Empty state correct
    if (pendingStores.length === 0) {
      container.innerHTML = `
        <div class="admin-empty-state">
          <div class="admin-empty-icon">✅</div>
          <h3>Aucune demande en attente</h3>
          <p>Toutes les demandes de commerces ont été traitées.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="pending-stores-list">
        ${pendingStores.map(store => renderPendingStoreCard(store)).join('')}
      </div>
    `;

  } catch (error) {
    console.error("❌ [ADMIN] Erreur loadAdminPendingStores:", error);
  }
}

// ==========================================
// 👥 GESTION DES CLIENTS
// ==========================================

let currentAdminClients = [];

async function loadAdminClients() {
  const container = document.getElementById('admin-clients-table-container');
  if (!container) return;

  container.innerHTML = `
    <div class="admin-empty-state">
      <div class="admin-empty-icon">⏳</div>
      <h3>Chargement...</h3>
    </div>
  `;

  try {
    const { data: clients, error } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('role', 'client')
      .order('created_at', { ascending: false });

    if (error) throw error;

    currentAdminClients = clients || [];

    if (currentAdminClients.length === 0) {
      container.innerHTML = `
        <div class="admin-empty-state">
          <div class="admin-empty-icon">👥</div>
          <h3>Aucun client</h3>
          <p>Les clients apparaîtront ici dès qu'ils s'inscriront.</p>
        </div>
      `;
      return;
    }

    renderAdminClientsTable(currentAdminClients);

  } catch (error) {
    console.error("❌ [ADMIN] Erreur loadAdminClients:", error);
  }
}

function renderAdminClientsTable(clients) {
  const container = document.getElementById('admin-clients-table-container');
  if (!container) return;

  container.innerHTML = `
    <div class="admin-table-container">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Nom</th>
            <th>Email</th>
            <th>Téléphone</th>
            <th>Inscrit le</th>
            <th>Solde</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${clients.map(client => `
            <tr>
              <td><strong>${client.name || 'Client'}</strong></td>
              <td>${client.email || 'Non spécifié'}</td>
              <td>${client.phone || 'Non spécifié'}</td>
              <td>${new Date(client.created_at).toLocaleDateString('fr-CA')}</td>
              <td><strong>${(client.wallet_balance || 0).toFixed(2)} $</strong></td>
              <td>
                <button class="btn btn-sm btn-outline" onclick="viewClientDetail('${client.id}')">👁️</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function searchAdminClients() {
  const searchTerm = (document.getElementById('admin-clients-search')?.value || '').toLowerCase().trim();
  
  if (!searchTerm) {
    renderAdminClientsTable(currentAdminClients);
    return;
  }

  const filtered = currentAdminClients.filter(client => {
    const name = String(client.name || '').toLowerCase();
    const email = String(client.email || '').toLowerCase();
    return name.includes(searchTerm) || email.includes(searchTerm);
  });

  renderAdminClientsTable(filtered);
}

function viewClientDetail(clientId) {
  showToast('👁️ Fonctionnalité en développement');
}

function exportAdminClients() {
  if (currentAdminClients.length === 0) {
    showToast('⚠️ Aucun client à exporter');
    return;
  }

  const headers = ['Nom', 'Email', 'Téléphone', 'Inscrit le', 'Solde'];
  const rows = currentAdminClients.map(client => [
    `"${(client.name || '').replace(/"/g, '""')}"`,
    client.email || '',
    client.phone || '',
    new Date(client.created_at).toLocaleDateString('fr-CA'),
    (client.wallet_balance || 0).toFixed(2)
  ].join(','));

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `clients_admin_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  showToast(`📥 ${currentAdminClients.length} clients exportés`);
}

// ==========================================
// 🚗 GESTION DES LIVREURS
// ==========================================

let currentAdminDrivers = [];
let currentAdminDriverFilter = 'all';

async function loadAdminDrivers() {
  const container = document.getElementById('admin-drivers-grid');
  if (!container) return;

  container.innerHTML = `
    <div class="admin-empty-state" style="grid-column: 1/-1;">
      <div class="admin-empty-icon">⏳</div>
      <h3>Chargement...</h3>
    </div>
  `;

  try {
    const { data: drivers, error } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('role', 'driver')
      .order('created_at', { ascending: false });

    if (error) throw error;

    currentAdminDrivers = drivers || [];

    const activeDrivers = currentAdminDrivers.filter(d => d.status === 'active').length;
    const pendingDrivers = currentAdminDrivers.filter(d => d.status === 'pending').length;
    const totalDeliveries = currentAdminDrivers.reduce((sum, d) => sum + (d.total_deliveries || 0), 0);

    const elActive = document.getElementById('admin-drivers-active');
    if (elActive) elActive.textContent = activeDrivers;

    const elPending = document.getElementById('admin-drivers-pending');
    if (elPending) elPending.textContent = pendingDrivers;

    const elDeliveries = document.getElementById('admin-drivers-deliveries');
    if (elDeliveries) elDeliveries.textContent = totalDeliveries;

    updateAdminDriverCounts();
    applyAdminDriverFilter();

  } catch (error) {
    console.error("❌ [ADMIN] Erreur loadAdminDrivers:", error);
  }
}

function updateAdminDriverCounts() {
  const counts = {
    all: currentAdminDrivers.length,
    active: currentAdminDrivers.filter(d => d.status === 'active').length,
    pending: currentAdminDrivers.filter(d => d.status === 'pending').length
  };

  const map = {
    'admin-drivers-count-all': counts.all,
    'admin-drivers-count-active': counts.active,
    'admin-drivers-count-pending': counts.pending
  };

  Object.entries(map).forEach(([id, count]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = count;
  });
}

function applyAdminDriverFilter() {
  const container = document.getElementById('admin-drivers-grid');
  if (!container) return;

  const searchTerm = (document.getElementById('admin-drivers-search')?.value || '').toLowerCase().trim();

  let filtered = currentAdminDrivers;

  if (currentAdminDriverFilter !== 'all') {
    filtered = filtered.filter(d => d.status === currentAdminDriverFilter);
  }

  if (searchTerm) {
    filtered = filtered.filter(driver => {
      const name = String(driver.name || '').toLowerCase();
      const email = String(driver.email || '').toLowerCase();
      return name.includes(searchTerm) || email.includes(searchTerm);
    });
  }

  if (currentAdminDrivers.length === 0) {
    container.innerHTML = `
      <div class="admin-empty-state" style="grid-column: 1/-1;">
        <div class="admin-empty-icon">🚗</div>
        <h3>Aucun livreur</h3>
        <p>Les livreurs apparaîtront ici dès qu'ils s'inscriront.</p>
      </div>
    `;
  } else if (filtered.length === 0) {
    container.innerHTML = `
      <div class="admin-empty-state" style="grid-column: 1/-1;">
        <div class="admin-empty-icon">🔍</div>
        <h3>Aucun résultat</h3>
        <button class="btn btn-outline" onclick="resetAdminDriverFilters()" style="margin-top:1rem;">↩️ Réinitialiser</button>
      </div>
    `;
  } else {
    container.innerHTML = filtered.map(driver => renderAdminDriverCard(driver)).join('');
  }
}

function renderAdminDriverCard(driver) {
  const statusClass = driver.status === 'active' ? 'status-active' : 'status-pending';
  const statusBadge = driver.status === 'active' ? 'badge-success' : 'badge-warning';
  const statusLabel = driver.status === 'active' ? '✅ Actif' : '⏳ En attente';
  const initials = (driver.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return `
    <div class="driver-admin-card ${statusClass}" data-driver-id="${driver.id}">
      <div class="driver-admin-header">
        <div class="driver-admin-avatar">${initials}</div>
        <div class="driver-admin-info">
          <h4 class="driver-admin-name">${driver.name || 'Livreur'}</h4>
          <p class="driver-admin-stats">${driver.total_deliveries || 0} livraisons • ${(driver.rating || 0).toFixed(1)} ⭐</p>
        </div>
        <span class="badge ${statusBadge}">${statusLabel}</span>
      </div>

      <div class="driver-admin-details">
        <div>📧 ${driver.email || 'Non spécifié'}</div>
        <div>📞 ${driver.phone || 'Non spécifié'}</div>
      </div>

      <div class="driver-admin-actions">
        ${driver.status === 'pending' ? `
          <button class="btn btn-approve" onclick="approveDriver('${driver.id}')">✅ Approuver</button>
          <button class="btn btn-reject" onclick="rejectDriver('${driver.id}')">❌ Refuser</button>
        ` : `
          <button class="btn btn-suspend" onclick="suspendDriver('${driver.id}')">⚠️ Suspendre</button>
        `}
      </div>
    </div>
  `;
}

function filterAdminDrivers(filter) {
  currentAdminDriverFilter = filter;

  document.querySelectorAll('#admin-drivers-tabs .inventory-tab').forEach(tab => {
    tab.classList.remove('active');
    if (tab.getAttribute('data-filter') === filter) tab.classList.add('active');
  });

  applyAdminDriverFilter();
}

function searchAdminDrivers() {
  applyAdminDriverFilter();
}

function resetAdminDriverFilters() {
  filterAdminDrivers('all');
  const searchInput = document.getElementById('admin-drivers-search');
  if (searchInput) searchInput.value = '';
}

async function approveDriver(driverId) {
  if (!confirm('Voulez-vous approuver ce livreur ?')) return;

  try {
    const { error } = await supabaseClient
      .from('profiles')
      .update({ status: 'active' })
      .eq('id', driverId);

    if (error) throw error;

    showToast('✅ Livreur approuvé');
    loadAdminDrivers();

  } catch (error) {
    console.error('❌ Erreur approveDriver:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

async function rejectDriver(driverId) {
  if (!confirm('Voulez-vous refuser ce livreur ?')) return;

  try {
    const { error } = await supabaseClient
      .from('profiles')
      .update({ status: 'rejected' })
      .eq('id', driverId);

    if (error) throw error;

    showToast('❌ Livreur refusé');
    loadAdminDrivers();

  } catch (error) {
    console.error('❌ Erreur rejectDriver:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

async function suspendDriver(driverId) {
  if (!confirm('Voulez-vous suspendre ce livreur ?')) return;

  try {
    const { error } = await supabaseClient
      .from('profiles')
      .update({ status: 'suspended' })
      .eq('id', driverId);

    if (error) throw error;

    showToast('⚠️ Livreur suspendu');
    loadAdminDrivers();

  } catch (error) {
    console.error('❌ Erreur suspendDriver:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// ⚙️ PARAMÈTRES
// ==========================================

async function loadAdminSettings() {
  try {
    const { data: settings, error } = await supabaseClient
      .from('platform_settings')
      .select('*')
      .single();

    if (error && error.code !== 'PGRST116') throw error;

    const s = settings || {};

    const fields = {
      'setting-base-fee': s.base_fee || 7.00,
      'setting-per-km': s.per_km || 1.00,
      'setting-max-distance': s.max_distance || 15,
      'setting-tax-rate': s.tax_rate || 0.14975,
      'setting-driver-commission': s.driver_commission || 0.20,
      'setting-platform-commission': s.platform_commission || 0.10,
      'setting-plan-trial': s.plan_trial || 10,
      'setting-plan-base': s.plan_base || 20,
      'setting-plan-growth': s.plan_growth || 45,
      'setting-plan-partner': s.plan_partner || 95
    };

    Object.entries(fields).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) el.value = value;
    });

  } catch (error) {
    console.error("❌ [ADMIN] Erreur loadAdminSettings:", error);
  }
}

async function saveAdminSettings(event) {
  event.preventDefault();

  const settings = {
    base_fee: parseFloat(document.getElementById('setting-base-fee').value),
    per_km: parseFloat(document.getElementById('setting-per-km').value),
    max_distance: parseInt(document.getElementById('setting-max-distance').value),
    tax_rate: parseFloat(document.getElementById('setting-tax-rate').value),
    driver_commission: parseFloat(document.getElementById('setting-driver-commission').value),
    platform_commission: parseFloat(document.getElementById('setting-platform-commission').value),
    plan_trial: parseInt(document.getElementById('setting-plan-trial').value),
    plan_base: parseInt(document.getElementById('setting-plan-base').value),
    plan_growth: parseInt(document.getElementById('setting-plan-growth').value),
    plan_partner: parseInt(document.getElementById('setting-plan-partner').value),
    updated_at: new Date().toISOString()
  };

  try {
    showToast('⏳ Enregistrement...');

    const { error } = await supabaseClient
      .from('platform_settings')
      .upsert({ id: 1, ...settings });

    if (error) throw error;

    showToast('✅ Paramètres enregistrés !');

  } catch (error) {
    console.error('❌ Erreur saveAdminSettings:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// 🚨 ADMIN: DISPATCH QUEUE & DRIVER STATUS
// ==========================================

window.loadDispatchQueueAdmin = async function() {
  const container = document.getElementById('dispatch-queue-list');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement...</div>';

  try {
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select('*, driver_dispatch_queue(*, profiles(id, name)), stores(name)')
      .eq('status', 'searching_driver')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // ✅ FIX: Empty state correct
    if (!orders || orders.length === 0) {
      container.innerHTML = `
        <div class="admin-empty-state">
          <div class="admin-empty-icon">✅</div>
          <h3>Aucune commande en attente de livreur</h3>
          <p>Toutes les commandes ont été assignées ou sont en cours de traitement.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = orders.map(order => {
      const queue = order.driver_dispatch_queue || [];
      const lastOffer = queue.sort((a,b) => new Date(b.offered_at) - new Date(a.offered_at))[0];
      const offeredTo = lastOffer?.profiles?.name || 'Aucun';
      const offerStatus = lastOffer?.status || 'N/A';
      const attempts = queue.length;

      const statusColor = offerStatus === 'pending' ? '#f59e0b' : (offerStatus === 'declined' || offerStatus === 'expired' ? '#ef4444' : '#6b7280');

      // ✅ NOUVEAU: Liste des livreurs dans la file
      const queueDriversHTML = queue.length > 0 ? `
        <div style="margin-top:0.75rem; padding:0.75rem; background:#f9fafb; border-radius:6px;">
          <div style="font-size:0.85rem; font-weight:600; color:#374151; margin-bottom:0.5rem;">👥 Livreurs dans la file (${queue.length}):</div>
          <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
            ${queue.map((q, idx) => {
              const statusIcon = q.status === 'accepted' ? '✅' : q.status === 'pending' ? '⏳' : q.status === 'declined' ? '❌' : '⏰';
              const statusColor = q.status === 'accepted' ? '#10b981' : q.status === 'pending' ? '#f59e0b' : '#ef4444';
              return `<span style="background:white; padding:4px 10px; border-radius:12px; font-size:0.8rem; border:1px solid ${statusColor}; color:${statusColor};">${statusIcon} ${q.profiles?.name || 'Livreur'} <span style="color:#9ca3af;">#${idx + 1}</span></span>`;
            }).join('')}
          </div>
        </div>
      ` : '';

      return `
        <div style="background:white; padding:1rem; border-radius:8px; margin-bottom:1rem; border-left:4px solid #f59e0b; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
            <div>
              <strong style="font-size:1.1rem;">Commande #${order.order_number}</strong>
              <div style="font-size:0.85rem; color:#6b7280;">Client: ${order.client_name} | Total: ${parseFloat(order.total).toFixed(2)}$</div>
              <div style="font-size:0.85rem; color:#6b7280;">Commerce: ${order.stores?.name || 'N/A'} | Tentatives: <strong>${attempts}</strong></div>
            </div>
            <div style="text-align:right;">
              <div>Dernière offre à: <strong>${offeredTo}</strong></div>
              <div style="font-size:0.85rem;">Statut: <span style="color:${statusColor}; font-weight:bold;">${offerStatus}</span></div>
            </div>
          </div>
          ${queueDriversHTML}
          <div style="margin-top:0.75rem; display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button class="btn btn-sm btn-primary" onclick="window.openAddDriverToQueueModal('${order.id}')">➕ Ajouter un livreur</button>
            <button class="btn btn-sm btn-primary" onclick="window.openManualAssignModal('${order.id}')">🛠️ Assigner directement</button>
            <button class="btn btn-sm btn-outline" onclick="window.retryDispatch('${order.id}')">🔁 Relancer le dispatch</button>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error(err);
    container.innerHTML = '<p style="color:red;">❌ Erreur de chargement.</p>';
  }
};

// ✅ NOUVEAU: Modal pour ajouter un livreur à la file
window.openAddDriverToQueueModal = async function(orderId) {
  // Fetch all drivers (not just available ones, since admin is manually adding)
  const { data: drivers } = await supabaseClient
    .from('profiles')
    .select('id, name, is_online, driver_state, current_lat, current_lng')
    .eq('role', 'driver');
  
  // Fetch existing queue to exclude drivers already in it
  const { data: existingQueue } = await supabaseClient
    .from('driver_dispatch_queue')
    .select('driver_id')
    .eq('order_id', orderId);
  
  const existingDriverIds = new Set((existingQueue || []).map(q => q.driver_id));
  const availableDrivers = (drivers || []).filter(d => !existingDriverIds.has(d.id));

  let modal = document.getElementById('add-driver-queue-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'add-driver-queue-modal';
  modal.className = 'modal-bg show';
  modal.style.zIndex = '10000';
  modal.innerHTML = `
    <div class="modal" style="max-width:500px;">
      <h2 style="color:#0a1929; margin-bottom:1rem;">➕ Ajouter un livreur à la file</h2>
      <p style="color:#6b7280; font-size:0.9rem; margin-bottom:1rem;">Sélectionnez un livreur à ajouter à la file d'attente de cette commande.</p>
      <select id="add-driver-select" style="width:100%; padding:10px; margin-bottom:1rem; border-radius:6px; border:1px solid #d1d5db;">
        <option value="">-- Sélectionnez un livreur --</option>
        ${(availableDrivers || []).map(d => {
          const statusText = d.is_online ? (d.driver_state === 'busy' ? '🟠 Occupé' : '⚪ Disponible') : '⚫ Hors ligne';
          return `<option value="${d.id}">${d.name} (${statusText})</option>`;
        }).join('')}
      </select>
      <div style="display:flex; gap:1rem;">
        <button class="btn btn-outline" style="flex:1;" onclick="document.getElementById('add-driver-queue-modal').remove()">Annuler</button>
        <button class="btn btn-primary" style="flex:1;" onclick="window.confirmAddDriverToQueue('${orderId}')">➕ Ajouter à la file</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
};

window.confirmAddDriverToQueue = async function(orderId) {
  const driverId = document.getElementById('add-driver-select').value;
  if (!driverId) return showToast('⚠️ Sélectionnez un livreur');

  try {
    showToast('⏳ Ajout à la file...');
    
    // Insert into queue with status 'pending'
    const { error } = await supabaseClient.from('driver_dispatch_queue').insert({
      order_id: orderId,
      driver_id: driverId,
      status: 'pending',
      offered_at: new Date().toISOString()
    });

    if (error) throw error;

    document.getElementById('add-driver-queue-modal').remove();
    showToast('✅ Livreur ajouté à la file');
    window.loadDispatchQueueAdmin();
  } catch (err) {
    showToast('❌ Erreur: ' + err.message);
  }
};

window.retryDispatch = async function(orderId) {
  try {
    showToast('🔁 Relance du dispatch...');
    const { error } = await callEdgeFunction('dispatch-next-driver', { order_id: orderId });
    if (error) {
      console.error("Dispatch Error:", error);
      showToast('❌ Erreur: ' + (error.message || 'Edge Function failed'));
    } else {
      showToast('✅ Dispatch relancé');
      window.loadDispatchQueueAdmin();
    }
  } catch (err) {
    showToast('❌ Erreur: ' + err.message);
  }
};

window.openManualAssignModal = async function(orderId) {
  const { data: drivers } = await supabaseClient
    .from('profiles')
    .select('id, name')
    .eq('role', 'driver');
  
  let modal = document.getElementById('manual-assign-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'manual-assign-modal';
  modal.className = 'modal-bg show';
  modal.style.zIndex = '10000';
  modal.innerHTML = `
    <div class="modal" style="max-width:400px;">
      <h2 style="color:#0a1929;">🛠️ Assigner un livreur</h2>
      <select id="manual-driver-select" style="width:100%; padding:10px; margin:1rem 0; border-radius:6px; border:1px solid #d1d5db;">
        ${(drivers || []).map(d => `<option value="${d.id}">${d.name}</option>`).join('')}
      </select>
      <div style="display:flex; gap:1rem;">
        <button class="btn btn-outline" style="flex:1;" onclick="document.getElementById('manual-assign-modal').remove()">Annuler</button>
        <button class="btn btn-primary" style="flex:1;" onclick="window.confirmManualAssign('${orderId}')">Confirmer</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
};

window.confirmManualAssign = async function(orderId) {
  const driverId = document.getElementById('manual-driver-select').value;
  if (!driverId) return showToast('⚠️ Sélectionnez un livreur');

  try {
    showToast('⏳ Assignation en cours...');
    await supabaseClient.from('orders').update({ 
      driver_id: driverId, 
      status: 'driver_assigned',
      status_history: [{ status: 'driver_assigned', time: new Date().toISOString(), note: 'Assigné manuellement par Admin' }]
    }).eq('id', orderId);
    
    await supabaseClient.from('driver_dispatch_queue').update({ status: 'expired' }).eq('order_id', orderId).eq('status', 'pending');

    document.getElementById('manual-assign-modal').remove();
    showToast('✅ Livreur assigné avec succès');
    window.loadDispatchQueueAdmin();
  } catch (err) {
    showToast('❌ Erreur: ' + err.message);
  }
};

// ==========================================
// 🚗 ADMIN: DRIVER STATUS WITH WORKING ORDER LINKS
// ==========================================
window.loadDriverStatusAdmin = async function() {
  const container = document.getElementById('admin-driver-status-container');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement des livreurs et de leurs localisations...</div>';

  try {
    const { data: drivers, error } = await supabaseClient
      .from('profiles')
      .select('id, name, email, is_online, driver_state, current_order_id, current_lat, current_lng, is_available_for_dispatch')
      .eq('role', 'driver')
      .order('is_online', { ascending: false });

    if (error) throw error;

    if (!drivers || drivers.length === 0) {
      container.innerHTML = `
        <div class="admin-empty-state">
          <div class="admin-empty-icon">🚗</div>
          <h3>Aucun livreur enregistré</h3>
          <p>Les livreurs apparaîtront ici dès qu'ils s'inscriront.</p>
        </div>
      `;
      return;
    }

    // 🆕 Fetch actual orders to get RG-XXXX numbers AND full order data
    const orderIds = drivers.map(d => d.current_order_id).filter(Boolean);
    let ordersMap = {};
    if (orderIds.length > 0) {
      const { data: orders } = await supabaseClient
        .from('orders')
        .select('*') // Fetch ALL fields so invoice modal works
        .in('id', orderIds);
      if (orders) orders.forEach(o => { ordersMap[o.id] = o; });
    }

    // Pré-fetcher les localités via Mapbox
    const localityPromises = drivers.map(async (d) => {
      if (d.current_lat && d.current_lng) {
        d.locality = await getLocalityName(d.current_lat, d.current_lng);
      } else {
        d.locality = '📍 Position inconnue';
      }
    });
    await Promise.all(localityPromises);

    container.innerHTML = `
      <div style="overflow-x:auto;">
        <table style="width:100%; border-collapse:collapse; background:white; border-radius:8px; overflow:hidden; box-shadow:0 1px 3px rgba(0,0,0,0.1);">
          <thead>
            <tr style="background:#f9fafb; border-bottom:2px solid #e5e7eb;">
              <th style="padding:12px; text-align:left; font-weight:600;">Livreur</th>
              <th style="padding:12px; text-align:left; font-weight:600;">📊 Statut</th>
              <th style="padding:12px; text-align:left; font-weight:600;">Commande</th>
              <th style="padding:12px; text-align:left; font-weight:600;">📍 Localisation</th>
            </tr>
          </thead>
          <tbody>
            ${drivers.map(driver => {
              const isOnline = driver.is_online === true;
              const state = driver.driver_state || 'active';
              const isAvailable = driver.is_available_for_dispatch === true;
              
              let statusHTML = '';
              if (!isOnline) {
                statusHTML = `<span style="display:inline-flex; align-items:center; gap:6px; color:#9ca3af;"><span style="width:10px; height:10px; border-radius:50%; background:#9ca3af;"></span> Hors ligne</span>`;
              } else if (state === 'busy') {
                statusHTML = `<span style="display:inline-flex; align-items:center; gap:6px; color:#f59e0b; font-weight:600;"><span style="width:10px; height:10px; border-radius:50%; background:#f59e0b;"></span> 🟠 Occupé (en course)</span>`;
              } else if (isAvailable) {
                statusHTML = `<span style="display:inline-flex; align-items:center; gap:6px; color:#10b981; font-weight:600;"><span style="width:10px; height:10px; border-radius:50%; background:#10b981;"></span> ⚪ Disponible</span>`;
              } else {
                statusHTML = `<span style="display:inline-flex; align-items:center; gap:6px; color:#f59e0b;"><span style="width:10px; height:10px; border-radius:50%; background:#f59e0b;"></span> ⚠️ En ligne mais indisponible</span>`;
              }

              // 🆕 FIX: Use a button (no href) that directly opens the invoice modal
              let orderCell = '<span style="color:#9ca3af;">—</span>';
              if (driver.current_order_id) {
                const order = ordersMap[driver.current_order_id];
                const orderLabel = order?.order_number || `#${String(driver.current_order_id).slice(0, 8).toUpperCase()}`;
                const orderStatus = order?.status || 'inconnu';
                
                // Encode order data as JSON for direct modal opening
                const orderDataStr = order 
                  ? encodeURIComponent(JSON.stringify(order))
                  : '';
                
                orderCell = `
                  <button type="button" 
                     onclick="${orderDataStr ? `window._openOrderFromDriverStatus('${orderDataStr}')` : `window._openOrderById('${driver.current_order_id}')`}" 
                     style="display:inline-flex; align-items:center; gap:6px; text-decoration:none; color:#1d4ed8; font-weight:600; padding:4px 10px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; font-size:0.85rem; cursor:pointer; transition:all 0.2s;"
                     onmouseover="this.style.background='#dbeafe'"
                     onmouseout="this.style.background='#eff6ff'">
                    📦 ${orderLabel}
                    <span style="font-size:0.7rem; opacity:0.7;">(${orderStatus})</span>
                  </button>
                `;
              }

              return `
                <tr style="border-bottom:1px solid #e5e7eb;">
                  <td style="padding:12px;">
                    <strong>${driver.name || 'Livreur'}</strong>
                    <div style="font-size:0.8rem; color:#6b7280;">${driver.email || ''}</div>
                  </td>
                  <td style="padding:12px;">${statusHTML}</td>
                  <td style="padding:12px;">${orderCell}</td>
                  <td style="padding:12px; font-size:0.9rem; color:#374151;">
                    <strong>${driver.locality}</strong>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (error) {
    console.error('❌ Erreur loadDriverStatusAdmin:', error);
    container.innerHTML = `<p style="color:red; text-align:center; padding:2rem;">❌ Erreur de chargement: ${error.message}</p>`;
  }
};

// ==========================================
// 🆕 Helper: Open order modal directly from encoded data
// ==========================================
window._openOrderFromDriverStatus = function(encodedData) {
  try {
    const order = JSON.parse(decodeURIComponent(encodedData));
    if (typeof window.openOrderInvoiceModal === 'function') {
      window.openOrderInvoiceModal(order);
    } else {
      console.error('❌ openOrderInvoiceModal not found');
      showToast('❌ Fonctionnalité indisponible');
    }
  } catch (e) {
    console.error('❌ Erreur parsing order:', e);
    showToast('❌ Erreur: ' + e.message);
  }
};

// ==========================================
// 🆕 Fallback: Fetch order by ID if not in cache
// ==========================================
window._openOrderById = async function(orderId) {
  try {
    showToast('⏳ Chargement de la commande...');
    const { data: order, error } = await supabaseClient
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();
    
    if (error) throw error;
    if (!order) throw new Error('Commande introuvable');
    
    if (typeof window.openOrderInvoiceModal === 'function') {
      window.openOrderInvoiceModal(order);
    } else {
      console.error('❌ openOrderInvoiceModal not found');
      showToast('❌ Fonctionnalité indisponible');
    }
  } catch (e) {
    console.error('❌ Erreur:', e);
    showToast('❌ Erreur: ' + e.message);
  }
};


// ==========================================
// 🗺️ ADMIN: GÉOCODAGE EN MASSE DES COMMERCES
// ==========================================
window.geocodeAllStores = async function() {
  if (!confirm('Voulez-vous géocoder toutes les adresses de commerces manquantes ?\n\nCela peut prendre quelques secondes.')) return;
  
  showToast('📍 Récupération des commerces...');
  
  try {
    const { data: stores, error } = await supabaseClient
      .from('stores')
      .select('id, name, address, lat, lng')
      .is('lat', null); // Seulement ceux sans coordonnées

    if (error) throw error;
    if (!stores || stores.length === 0) {
      showToast('✅ Tous les commerces ont déjà des coordonnées !');
      return;
    }

    showToast(`📍 Géocodage de ${stores.length} commerce(s)...`);
    let success = 0, failed = 0;

    for (const store of stores) {
      if (!store.address) { failed++; continue; }
      
      // Petit délai pour respecter les limites de l'API Mapbox
      await new Promise(r => setTimeout(r, 300));
      
      const coords = await geocodeAddress(store.address);
      if (coords) {
        const ok = await saveStoreCoords(store.id, coords.lat, coords.lng);
        if (ok) success++; else failed++;
      } else {
        failed++;
      }
    }

    showToast(`✅ Terminé : ${success} géocodé(s), ${failed} échoué(s)`);
    if (typeof loadAdminStores === 'function') loadAdminStores();
  } catch (err) {
    console.error("❌ Erreur géocodage en masse:", err);
    showToast('❌ Erreur: ' + err.message);
  }
};

// ==========================================
// 💰 ADMIN PAYROLL MANAGEMENT
// ==========================================

window.loadAdminPayroll = async function() {
  const container = document.getElementById('admin-payroll-content');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center; padding:3rem;"><div style="font-size:3rem; margin-bottom:1rem;">⏳</div><h3>Chargement...</h3></div>';

  try {
    const [
      { data: drivers },
      { data: settings },
      { data: allEarnings },
      { data: allPayouts }
    ] = await Promise.all([
      supabaseClient.from('profiles').select('id, name, email').eq('role', 'driver'),
      supabaseClient.from('earnings_settings').select('*').eq('is_active', true),
      supabaseClient.from('driver_earnings').select('driver_id, total_earning, status, created_at'),
      supabaseClient.from('payouts').select('*').order('payout_date', { ascending: false }).limit(50)
    ]);

    const driverStats = {};
    (allEarnings || []).forEach(e => {
      if (!driverStats[e.driver_id]) {
        driverStats[e.driver_id] = { pending: 0, paid: 0, pendingCount: 0, paidCount: 0 };
      }
      if (e.status === 'pending') {
        driverStats[e.driver_id].pending += parseFloat(e.total_earning);
        driverStats[e.driver_id].pendingCount++;
      } else {
        driverStats[e.driver_id].paid += parseFloat(e.total_earning);
        driverStats[e.driver_id].paidCount++;
      }
    });

    const currentSettings = settings?.[0] || {
      base_fee: 7.00, per_km_fee: 1.00, min_order_fee: 5.00,
      max_order_fee: 50.00, bonus_threshold_orders: 10, bonus_amount: 5.00
    };

    container.innerHTML = `
      <div style="display:grid; gap:2rem;">
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap:1rem;">
          <div style="background:white; padding:1.5rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.1); border-left:4px solid #f59e0b;">
            <div style="font-size:0.9rem; color:#6b7280; margin-bottom:0.5rem;">💵 Total en attente</div>
            <div style="font-size:2rem; font-weight:bold; color:#f59e0b;">${(drivers || []).reduce((sum, d) => sum + (driverStats[d.id]?.pending || 0), 0).toFixed(2)} $</div>
            <div style="font-size:0.85rem; color:#6b7280; margin-top:0.5rem;">${(drivers || []).reduce((sum, d) => sum + (driverStats[d.id]?.pendingCount || 0), 0)} course(s)</div>
          </div>
          <div style="background:white; padding:1.5rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.1); border-left:4px solid #10b981;">
            <div style="font-size:0.9rem; color:#6b7280; margin-bottom:0.5rem;">✅ Total payé</div>
            <div style="font-size:2rem; font-weight:bold; color:#10b981;">${(drivers || []).reduce((sum, d) => sum + (driverStats[d.id]?.paid || 0), 0).toFixed(2)} $</div>
            <div style="font-size:0.85rem; color:#6b7280; margin-top:0.5rem;">${(drivers || []).reduce((sum, d) => sum + (driverStats[d.id]?.paidCount || 0), 0)} course(s)</div>
          </div>
          <div style="background:white; padding:1.5rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.1); border-left:4px solid #3b82f6;">
            <div style="font-size:0.9rem; color:#6b7280; margin-bottom:0.5rem;">👥 Livreurs actifs</div>
            <div style="font-size:2rem; font-weight:bold; color:#3b82f6;">${(drivers || []).length}</div>
            <div style="font-size:0.85rem; color:#6b7280; margin-top:0.5rem;">Total enregistré(s)</div>
          </div>
        </div>

        <div style="background:white; padding:2rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.1);">
          <h3 style="margin:0 0 1.5rem 0; color:#0a1929; font-size:1.3rem;">⚙️ Formule de rémunération</h3>
          <form onsubmit="window.saveEarningsSettings(event)">
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:1.5rem;">
              <div><label style="display:block; margin-bottom:0.5rem; font-weight:600; color:#374151;">Frais de base ($)</label><input type="number" step="0.01" id="es-base-fee" value="${currentSettings.base_fee}" style="width:100%; padding:10px; border:1px solid #d1d5db; border-radius:8px; font-size:1rem;" required></div>
              <div><label style="display:block; margin-bottom:0.5rem; font-weight:600; color:#374151;">Par kilomètre ($)</label><input type="number" step="0.01" id="es-per-km-fee" value="${currentSettings.per_km_fee}" style="width:100%; padding:10px; border:1px solid #d1d5db; border-radius:8px; font-size:1rem;" required></div>
              <div><label style="display:block; margin-bottom:0.5rem; font-weight:600; color:#374151;">Minimum par course ($)</label><input type="number" step="0.01" id="es-min-fee" value="${currentSettings.min_order_fee}" style="width:100%; padding:10px; border:1px solid #d1d5db; border-radius:8px; font-size:1rem;" required></div>
              <div><label style="display:block; margin-bottom:0.5rem; font-weight:600; color:#374151;">Maximum par course ($)</label><input type="number" step="0.01" id="es-max-fee" value="${currentSettings.max_order_fee}" style="width:100%; padding:10px; border:1px solid #d1d5db; border-radius:8px; font-size:1rem;" required></div>
              <div><label style="display:block; margin-bottom:0.5rem; font-weight:600; color:#374151;">Seuil bonus (courses)</label><input type="number" id="es-bonus-threshold" value="${currentSettings.bonus_threshold_orders}" style="width:100%; padding:10px; border:1px solid #d1d5db; border-radius:8px; font-size:1rem;" required></div>
              <div><label style="display:block; margin-bottom:0.5rem; font-weight:600; color:#374151;">Montant bonus ($)</label><input type="number" step="0.01" id="es-bonus-amount" value="${currentSettings.bonus_amount}" style="width:100%; padding:10px; border:1px solid #d1d5db; border-radius:8px; font-size:1rem;" required></div>
            </div>
            <button type="submit" class="btn btn-primary" style="margin-top:1.5rem; padding:12px 24px; font-size:1rem;">💾 Enregistrer la formule</button>
          </form>
        </div>

        <div style="background:white; padding:2rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.1);">
          <h3 style="margin:0 0 1.5rem 0; color:#0a1929; font-size:1.3rem;">👥 Gestion des paiements</h3>
          ${drivers && drivers.length > 0 ? `
            <table style="width:100%; border-collapse:collapse;">
              <thead><tr style="background:#f9fafb; border-bottom:2px solid #e5e7eb;"><th style="padding:12px; text-align:left; font-weight:600;">Livreur</th><th style="padding:12px; text-align:right; font-weight:600;">En attente</th><th style="padding:12px; text-align:right; font-weight:600;">Total payé</th><th style="padding:12px; text-align:center; font-weight:600;">Actions</th></tr></thead>
              <tbody>
                ${drivers.map(driver => {
                  const stats = driverStats[driver.id] || { pending: 0, paid: 0, pendingCount: 0, paidCount: 0 };
                  return `
                    <tr style="border-bottom:1px solid #e5e7eb;">
                      <td style="padding:12px;"><strong>${driver.name || 'Livreur'}</strong><div style="font-size:0.85rem; color:#6b7280;">${driver.email || ''}</div></td>
                      <td style="padding:12px; text-align:right;"><div style="color:#f59e0b; font-weight:bold; font-size:1.1rem;">${stats.pending.toFixed(2)} $</div><div style="font-size:0.85rem; color:#6b7280;">${stats.pendingCount} course(s)</div></td>
                      <td style="padding:12px; text-align:right;"><div style="color:#10b981; font-weight:600;">${stats.paid.toFixed(2)} $</div><div style="font-size:0.85rem; color:#6b7280;">${stats.paidCount} course(s)</div></td>
                      <td style="padding:12px; text-align:center;"><button class="btn btn-sm btn-success" onclick="window.processDriverPayout('${driver.id}', ${stats.pending})" ${stats.pending === 0 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>💳 Payer ${stats.pending.toFixed(2)}$</button></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          ` : '<p style="color:#6b7280; text-align:center; padding:2rem;">Aucun livreur enregistré</p>'}
        </div>

        <div style="background:white; padding:2rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.1);">
          <h3 style="margin:0 0 1.5rem 0; color:#0a1929; font-size:1.3rem;">💳 Historique des paiements récents</h3>
          ${allPayouts && allPayouts.length > 0 ? `
            <table style="width:100%; border-collapse:collapse;">
              <thead><tr style="background:#f9fafb; border-bottom:2px solid #e5e7eb;"><th style="padding:12px; text-align:left; font-weight:600;">Date</th><th style="padding:12px; text-align:left; font-weight:600;">Livreur</th><th style="padding:12px; text-align:right; font-weight:600;">Montant</th><th style="padding:12px; text-align:left; font-weight:600;">Méthode</th><th style="padding:12px; text-align:center; font-weight:600;">Statut</th></tr></thead>
              <tbody>
                ${allPayouts.slice(0, 20).map(p => {
                  const driver = drivers?.find(d => d.id === p.driver_id);
                  return `<tr style="border-bottom:1px solid #e5e7eb;"><td style="padding:12px;">${new Date(p.payout_date).toLocaleDateString('fr-CA')}</td><td style="padding:12px;">${driver?.name || 'Livreur'}</td><td style="padding:12px; text-align:right; font-weight:bold; color:#10b981;">${parseFloat(p.amount).toFixed(2)} $</td><td style="padding:12px;">${p.payment_method}</td><td style="padding:12px; text-align:center;"><span class="badge badge-success">✅ ${p.status}</span></td></tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : '<p style="color:#6b7280; text-align:center; padding:2rem;">Aucun paiement effectué</p>'}
        </div>
      </div>
    `;
  } catch (error) {
    console.error("❌ Erreur loadAdminPayroll:", error);
    container.innerHTML = `<div style="color:red; text-align:center; padding:2rem;">❌ Erreur: ${error.message}</div>`;
  }
};

window.saveEarningsSettings = async function(event) {
  event.preventDefault();
  try {
    showToast('⏳ Enregistrement...');
    const { error } = await supabaseClient.from('earnings_settings').update({
      base_fee: parseFloat(document.getElementById('es-base-fee').value),
      per_km_fee: parseFloat(document.getElementById('es-per-km-fee').value),
      min_order_fee: parseFloat(document.getElementById('es-min-fee').value),
      max_order_fee: parseFloat(document.getElementById('es-max-fee').value),
      bonus_threshold_orders: parseInt(document.getElementById('es-bonus-threshold').value),
      bonus_amount: parseFloat(document.getElementById('es-bonus-amount').value),
      updated_at: new Date().toISOString()
    }).eq('is_active', true);

    if (error) throw error;
    showToast('✅ Formule de rémunération mise à jour');
    window.loadAdminPayroll();
  } catch (error) {
    console.error('❌ Erreur:', error);
    showToast('❌ Erreur: ' + error.message);
  }
};

window.processDriverPayout = async function(driverId, amount) {
  if (amount <= 0) {
    showToast('⚠️ Aucun montant à payer');
    return;
  }
  if (!confirm(`Confirmer le paiement de ${amount.toFixed(2)}$ à ce livreur ?`)) return;

  try {
    showToast('⏳ Traitement du paiement...');
    const { error } = await supabaseClient.functions.invoke('process-payout', {
      body: {
        driver_id: driverId,
        amount: amount,
        admin_id: window.currentUser.id
      }
    });
    if (error) throw error;
    showToast('✅ Paiement effectué avec succès');
    window.loadAdminPayroll();
  } catch (error) {
    console.error('❌ Erreur:', error);
    showToast('❌ Erreur: ' + error.message);
  }
};

// ==========================================
// 🛠️ HELPERS
// ==========================================

function getAdminOrderStatusMeta(status) {
  const statuses = {
    'pending':          { label: '⏳ En attente',     color: '#f59e0b' },
    'confirmed':        { label: '✅ Confirmée',      color: '#3b82f6' },
    'searching_driver': { label: '🔍 Recherche livreur', color: '#8b5cf6' },
    'preparing':        { label: '🔥 En préparation', color: '#3b82f6' },
    'driver_assigned':  { label: '🚗 Livreur assigné', color: '#8b5cf6' },
    'picked_up':        { label: '📦 Récupérée',      color: '#8b5cf6' },
    'delivered':        { label: '✅ Livrée',         color: '#10b981' },
    'completed':        { label: '✅ Terminée',       color: '#10b981' },
    'cancelled':        { label: '❌ Annulée',        color: '#ef4444' }
  };
  return statuses[status] || { label: '❓ Inconnu', color: '#6b7280' };
}

// ==========================================
// 🚀 INITIALISATION
// ==========================================

let adminRefreshInterval = null;

document.addEventListener('app:ready', () => {
  console.log('⚙️ [ADMIN] Module admin prêt');
  
  if (window.currentUser?.role === 'admin') {
    window.loadDispatchQueueAdmin();
    window.loadDriverStatusAdmin();
    
    if (adminRefreshInterval) clearInterval(adminRefreshInterval);
    adminRefreshInterval = setInterval(() => {
      const adminView = document.getElementById('view-admin');
      if (adminView && adminView.style.display !== 'none') {
        window.loadDispatchQueueAdmin();
        window.loadDriverStatusAdmin();
      }
    }, 30000);
  }
});

console.log("✅ [09-admin.js] Dashboard admin chargé !");