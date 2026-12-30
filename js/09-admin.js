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

async function showAdminOrderDetail(orderId) {
  showToast('⏳ Chargement des détails...');
  try {
    // ✅ Fetch directly from DB with explicit joins to avoid PGRST201 and ensure data exists
    const { data: order, error } = await supabaseClient
      .from('orders')
      .select(`
        *,
        store:stores!orders_store_id_fkey(id, name, address, phone),
        billing_store:stores!orders_billing_store_id_fkey(id, name),
        client:profiles!orders_client_id_fkey(id, name, phone, address),
        driver:profiles!orders_driver_id_fkey(id, name, phone)
      `)
      .eq('id', orderId)
      .maybeSingle();

    if (error || !order) {
      throw new Error('Commande introuvable en base de données');
    }

    if (typeof window.openOrderInvoiceModal === 'function') {
      window.openOrderInvoiceModal(order);
    } else {
      console.error('❌ openOrderInvoiceModal non disponible');
      showToast('❌ Fonctionnalité d\'affichage indisponible');
    }
  } catch (err) {
    console.error('❌ Erreur chargement détails:', err);
    showToast('❌ Erreur: ' + err.message);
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
// ⚙️ PARAMÈTRES DE LA PLATEFORME (ADMIN)
// ==========================================
const DEFAULT_SETTINGS = {
  delivery_base_fee: 7.00,
  delivery_per_km_fee: 1.00,
  max_delivery_distance: 80,
  gst_rate: 0.05,
  qst_rate: 0.09975,
  senior_discount_rate: 0.35,
  store_service_fee_rate: 0.12,
  driver_earning_rate: 0.65
};

async function loadAdminSettings() {
  const container = document.getElementById('admin-settings-content');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center;padding:2rem;color:#64748b;">⏳ Chargement des paramètres...</div>';

  // 1. Charger TOUTES les clés (avec valeurs par défaut si absentes)
  const s = { ...DEFAULT_SETTINGS };
  try {
    const { data, error } = await supabaseClient.from('app_settings').select('key, value');
    if (!error && data) {
      data.forEach(row => {
        if (Object.prototype.hasOwnProperty.call(s, row.key)) {
          const v = parseFloat(row.value);
          if (!isNaN(v)) s[row.key] = v;
        }
      });
    }
  } catch (e) {
    console.warn('⚠️ [SETTINGS] Fallback sur les valeurs par défaut', e);
  }

  // Helpers d'affichage : taux en % pour les champs "pourcentage"
  const pct = (v) => (Math.round(v * 10000) / 100).toFixed(2); // 0.09975 -> 9.975

  container.innerHTML = `
    <div style="display:grid; gap:1.5rem;">

      <!-- 💰 FRAIS DE LIVRAISON -->
      <div style="background:white; padding:1.75rem; border-radius:12px; border:1px solid #e2e8f0; box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        <h3 style="margin:0 0 1.25rem 0; color:#0a1929; font-size:1.2rem;">💰 Frais de Livraison</h3>
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:1.25rem;">
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Frais de base ($)</label>
            <input type="number" step="0.01" min="0" id="set-delivery-base-fee" value="${s.delivery_base_fee.toFixed(2)}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">Frais minimum pour toute livraison</small>
          </div>
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Prix par km ($)</label>
            <input type="number" step="0.01" min="0" id="set-delivery-per-km" value="${s.delivery_per_km_fee.toFixed(2)}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">Coût additionnel par kilomètre</small>
          </div>
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Distance maximale (km)</label>
            <input type="number" step="1" min="1" id="set-max-distance" value="${s.max_delivery_distance}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">Au-delà, la livraison est refusée</small>
          </div>
        </div>
      </div>

      <!-- 📊 TAXES -->
      <div style="background:white; padding:1.75rem; border-radius:12px; border:1px solid #e2e8f0; box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        <h3 style="margin:0 0 1.25rem 0; color:#0a1929; font-size:1.2rem;">📊 Taxes (TPS / TVQ)</h3>
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:1.25rem;">
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Taux TPS / GST (%)</label>
            <input type="number" step="0.001" min="0" id="set-gst" value="${pct(s.gst_rate)}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">ex: 5.00 = 5%</small>
          </div>
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Taux TVQ / QST (%)</label>
            <input type="number" step="0.001" min="0" id="set-qst" value="${pct(s.qst_rate)}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">ex: 9.975 = 9.975% (calculée sur prix + TPS)</small>
          </div>
        </div>
      </div>

      <!-- 🎯 RABAIS & COMMISSIONS -->
      <div style="background:white; padding:1.75rem; border-radius:12px; border:1px solid #e2e8f0; box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        <h3 style="margin:0 0 1.25rem 0; color:#0a1929; font-size:1.2rem;">🎯 Rabais &amp; Commissions</h3>
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:1.25rem;">
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Rabais Aîné 65+ (%)</label>
            <input type="number" step="0.01" min="0" max="100" id="set-senior" value="${pct(s.senior_discount_rate)}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">Réduction sur les frais de livraison</small>
          </div>
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Frais de service commerce (%)</label>
            <input type="number" step="0.01" min="0" max="100" id="set-store-fee" value="${pct(s.store_service_fee_rate)}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">Prélevé sur le sous-total des articles</small>
          </div>
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Part du livreur sur livraison (%)</label>
            <input type="number" step="0.01" min="0" max="100" id="set-driver-earning" value="${pct(s.driver_earning_rate)}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">ex: 65 = 65% des frais de livraison</small>
          </div>
        </div>
      </div>

      <div style="display:flex; gap:1rem; align-items:center;">
        <button class="btn btn-primary" onclick="saveAdminSettings(event)" style="padding:12px 28px;background:#f5a623;color:#0a1929;border:none;border-radius:8px;font-weight:700;cursor:pointer;">💾 Enregistrer les paramètres</button>
        <span id="settings-save-status" style="font-size:0.9rem;color:#64748b;"></span>
      </div>
    </div>
  `;
}

async function saveAdminSettings(event) {
  if (event) event.preventDefault();
  const status = document.getElementById('settings-save-status');
  const num = (id) => parseFloat(document.getElementById(id).value);
  const pctToDec = (id) => num(id) / 100;

  // Validation basique
  if (isNaN(num('set-delivery-base-fee')) || isNaN(num('set-delivery-per-km')) || isNaN(num('set-max-distance')) ||
      isNaN(num('set-gst')) || isNaN(num('set-qst')) || isNaN(num('set-senior')) ||
      isNaN(num('set-store-fee')) || isNaN(num('set-driver-earning'))) {
    showToast('❌ Tous les champs doivent être des nombres valides');
    return;
  }
  if (num('set-max-distance') < 1) { showToast('❌ La distance maximale doit être ≥ 1 km'); return; }
  if (num('set-senior') < 0 || num('set-senior') > 100 || num('set-store-fee') < 0 || num('set-store-fee') > 100 || num('set-driver-earning') < 0 || num('set-driver-earning') > 100) {
    showToast('❌ Les pourcentages doivent être entre 0 et 100'); return;
  }

  const updates = [
    { key: 'delivery_base_fee',      value: num('set-delivery-base-fee').toString() },
    { key: 'delivery_per_km_fee',    value: num('set-delivery-per-km').toString() },
    { key: 'max_delivery_distance',  value: num('set-max-distance').toString() },
    { key: 'gst_rate',               value: pctToDec('set-gst').toString() },
    { key: 'qst_rate',               value: pctToDec('set-qst').toString() },
    { key: 'senior_discount_rate',   value: pctToDec('set-senior').toString() },
    { key: 'store_service_fee_rate', value: pctToDec('set-store-fee').toString() },
    { key: 'driver_earning_rate',    value: pctToDec('set-driver-earning').toString() }
  ];

  try {
    if (status) status.textContent = '⏳ Enregistrement...';
    for (const item of updates) {
      const { error } = await supabaseClient.from('app_settings').upsert({ key: item.key, value: item.value });
      if (error) throw error;
    }
    showToast('✅ Paramètres enregistrés');
    if (status) { status.textContent = '✅ Enregistré à ' + new Date().toLocaleTimeString('fr-CA'); status.style.color = '#10b981'; }
    await loadAdminSettings(); // re-render with saved values
  } catch (error) {
    console.error('❌ Erreur saveAdminSettings:', error);
    showToast('❌ Erreur: ' + (error.message || 'Échec'));
    if (status) { status.textContent = '❌ Échec de l\'enregistrement'; status.style.color = '#ef4444'; }
  }
}

window.loadAdminSettings = loadAdminSettings;
window.saveAdminSettings = saveAdminSettings;

// ==========================================
// 🚗 LIVRAISON AUTONOME (ADMIN)
// ==========================================
function toggleBillingStoreField() {
  const terms = document.getElementById('admin-payment-terms').value;
  const billingGroup = document.getElementById('admin-billing-store-group');
  if (billingGroup) billingGroup.style.display = terms === 'periodic_billing' ? 'block' : 'none';
}

async function populateAdminClientDropdown() {
  try {
    const { data: clients } = await supabaseClient
      .from('profiles')
      .select('id, name, email, is_senior, is_first_nation')
      .eq('role', 'client')
      .order('name');
    const select = document.getElementById('admin-client-select');
    if (!select) return;
    select.innerHTML = '<option value="">-- Sélectionner un client --</option>';
    (clients || []).forEach(client => {
      const opt = document.createElement('option');
      opt.value = client.id;
      opt.textContent = `${client.name || 'Client'} (${client.email || ''})`;
      opt.dataset.isSenior = client.is_senior || false;
      opt.dataset.isFirstNation = client.is_first_nation || false;
      select.appendChild(opt);
    });
  } catch (e) {
    console.error("❌ Erreur chargement clients:", e);
  }
}

async function populateAdminStoreDropdown() {
  try {
    const { data: stores } = await supabaseClient
      .from('stores')
      .select('id, name')
      .eq('status', 'active')
      .order('name');
    const select = document.getElementById('admin-billing-store-id');
    if (!select) return;
    select.innerHTML = '<option value="">-- Sélectionner un commerce --</option>';
    (stores || []).forEach(store => {
      const opt = document.createElement('option');
      opt.value = store.id;
      opt.textContent = store.name;
      select.appendChild(opt);
    });
  } catch (e) {
    console.error("❌ Erreur chargement commerces:", e);
  }
}

function loadClientBillingPreferences() {
  const select = document.getElementById('admin-client-select');
  const selected = select.options[select.selectedIndex];
  const seniorCheckbox = document.getElementById('admin-senior');
  const firstNationCheckbox = document.getElementById('admin-first-nation');
  if (selected && selected.value) {
    seniorCheckbox.checked = selected.dataset.isSenior === 'true';
    firstNationCheckbox.checked = selected.dataset.isFirstNation === 'true';
  } else {
    seniorCheckbox.checked = false;
    firstNationCheckbox.checked = false;
  }
}

async function createAdminStandaloneDelivery(event) {
  event.preventDefault();
  try {
    showToast('⏳ Création de la livraison...');
    const clientId = document.getElementById('admin-client-select').value;
    const payload = {
      store_id: null,
      items: [{ name: "Frais de livraison autonome", price: 0, qty: 1 }],
      client_address: document.getElementById('admin-delivery-address').value,
      delivery_distance_km: window.calculatedDeliveryDistance || 5.0,
      tip: 0,
      is_senior: document.getElementById('admin-senior').checked,
      is_first_nation: document.getElementById('admin-first-nation').checked,
      payment_terms: document.getElementById('admin-payment-terms').value,
      billing_store_id: document.getElementById('admin-billing-store-id').value || null,
      client_id: clientId
    };
    const result = await createOrder(payload);
    if (result.order) {
      showToast("✅ Livraison créée");
      if (typeof closeModal === 'function') closeModal('admin-standalone-delivery-modal');
      if (typeof loadAdminOrders === 'function') loadAdminOrders();
    } else {
      throw new Error(result.error?.message || "Échec");
    }
  } catch (error) {
    showToast('❌ Erreur: ' + error.message);
  }
}

// Exposer globalement
window.loadAdminSettings = loadAdminSettings;
window.saveAdminSettings = saveAdminSettings;
window.toggleBillingStoreField = toggleBillingStoreField;
window.populateAdminClientDropdown = populateAdminClientDropdown;
window.populateAdminStoreDropdown = populateAdminStoreDropdown;
window.loadClientBillingPreferences = loadClientBillingPreferences;
window.createAdminStandaloneDelivery = createAdminStandaloneDelivery;


// ==========================================
// 🚨 ADMIN: DISPATCH QUEUE & DRIVER STATUS
// ==========================================

window.loadDispatchQueueAdmin = async function() {
  const container = document.getElementById('dispatch-queue-list');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement...</div>';

  try {
    // ✅ FIX: Use explicit relationship hints to avoid PGRST201 error
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select(`
        id,
        order_number,
        client_name,
        client_address,
        total,
        created_at,
        status,
        store:stores!orders_store_id_fkey(name),
        billing_store:stores!orders_billing_store_id_fkey(name),
        driver_dispatch_queue (
          id,
          driver_id,
          status,
          profiles (id, name)
        )
      `)
      .eq('status', 'searching_driver')
      .order('created_at', { ascending: false });

    if (error) {
      console.error("❌ Erreur chargement file d'attente:", error);
      throw error;
    }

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
      const storeName = order.store?.name || order.billing_store?.name || 'Commerce';
      const date = new Date(order.created_at).toLocaleString('fr-CA', {
        hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short'
      });

      return `
        <div class="dispatch-queue-item" style="background:white; padding:1rem; border-radius:8px; margin-bottom:0.75rem; border-left:4px solid #f59e0b; box-shadow:0 1px 3px rgba(0,0,0,0.1);">
          <div style="display:flex; justify-content:space-between; align-items:start; margin-bottom:0.5rem;">
            <div>
              <div style="font-weight:700; color:#0a1929; font-size:1rem;">📦 ${order.order_number}</div>
              <div style="font-size:0.85rem; color:#64748b;">${date} • ${storeName}</div>
            </div>
            <div style="font-weight:800; color:#f5a623; font-size:1.1rem;">${parseFloat(order.total || 0).toFixed(2)} $</div>
          </div>
          
          <div style="font-size:0.9rem; color:#374151; margin-bottom:0.75rem;">
            <strong>📍 Adresse:</strong> ${order.client_address || 'Non spécifiée'}
          </div>

          <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-top: 0.75rem;">
            <button class="btn btn-sm" onclick="window.openAssignDriverModal('${order.id}')" style="background:#3b82f6; color:white; border:none; padding:6px 12px; border-radius:6px; font-weight:600; cursor:pointer;">
              🚗 Assigner / File d'attente
            </button>
            <button class="btn btn-sm btn-outline" onclick="window.showAdminOrderDetail('${order.id}')" style="padding:6px 12px; border-radius:6px; font-weight:600; cursor:pointer;">
              👁️ Détails
            </button>
          </div>
        </div>
      `;
    }).join('');

  } catch (err) {
    console.error("❌ Erreur loadDispatchQueueAdmin:", err);
    container.innerHTML = `<p style="color:red; text-align:center; padding:2rem;">❌ Erreur de chargement: ${err.message}</p>`;
  }
};

// ✅ NOUVEAU: Modal pour ajouter un livreur à la file
window.openAddDriverToQueueModal = async function(orderId) {
  // Fetch all drivers (not just available ones, since admin is manually adding)
  const { data: drivers } = await supabaseClient
    .from('admin_profiles_view').select('*')
  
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
// 🚗 ADMIN: DRIVER STATUS (Robust Boolean Parsing)
// ==========================================
window.loadDriverStatusAdmin = async function() {
  const container = document.getElementById('admin-driver-status-container');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement des livreurs...</div>';

  try {
    const { data: drivers, error } = await supabaseClient
      .from('admin_profiles_view')
      .select('*')
      .order('is_online', { ascending: false });

    if (error) throw error;

    // 🐛 DEBUG: Check what data we actually got
    console.log('📊 [ADMIN] Raw driver data from DB:', drivers);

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

    // Fetch orders for drivers with active orders
    const orderIds = drivers.map(d => d.current_order_id).filter(Boolean);
    let ordersMap = {};
    if (orderIds.length > 0) {
      const { data: orders } = await supabaseClient
        .from('orders')
        .select('*')
        .in('id', orderIds);
      if (orders) orders.forEach(o => { ordersMap[o.id] = o; });
    }

    // Geocode locations
    const localityPromises = drivers.map(async (d) => {
      if (d.current_lat && d.current_lng) {
        d.locality = await getLocalityName(d.current_lat, d.current_lng);
      } else {
        d.locality = '📍 Position inconnue';
      }
    });
    await Promise.all(localityPromises);

    // Render the table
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
              // ✅ FIX: Use !! to safely coerce DB values (strings/ints/booleans) to true/false
              const isOnline = !!driver.is_online; 
              const isAvailable = !!driver.is_available_for_dispatch;
              const state = driver.driver_state || 'active';
              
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

              let orderCell = '<span style="color:#9ca3af;">—</span>';
              if (driver.current_order_id) {
                const order = ordersMap[driver.current_order_id];
                const orderLabel = order?.order_number || `#${String(driver.current_order_id).slice(0, 8).toUpperCase()}`;
                const orderStatus = order?.status || 'inconnu';
                
                orderCell = `
                  <button type="button" 
                     onclick="window._openOrderById('${driver.current_order_id}')" 
                     style="display:inline-flex; align-items:center; gap:6px; text-decoration:none; color:#1d4ed8; font-weight:600; padding:4px 10px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; font-size:0.85rem; cursor:pointer;">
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
    container.innerHTML = `
      <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:1.5rem; text-align:center;">
        <div style="font-size:2rem; margin-bottom:0.5rem;">❌</div>
        <h3 style="color:#991b1b; margin:0 0 0.5rem 0;">Erreur de chargement</h3>
        <p style="color:#7f1d1d; font-size:0.9rem; margin:0 0 1rem 0; font-family:monospace;">${error.message}</p>
        <button onclick="window.loadDriverStatusAdmin()" style="padding:8px 16px; background:#ef4444; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:600;">
          🔄 Réessayer
        </button>
      </div>
    `;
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
      supabaseClient.from('admin_profiles_view').select('*'),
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
// 🚗 GESTION DE L'ASSIGNATION DES LIVREURS (ADMIN)
// ==========================================

async function openAssignDriverModal(orderId) {
  try {
    // 1. Récupérer les infos de la commande pour l'affichage
    const { data: order } = await supabaseClient
      .from('orders')
      .select('order_number, client_address, store:stores!orders_store_id_fkey(name), billing_store:stores!orders_billing_store_id_fkey(name)')
      .eq('id', orderId)
      .maybeSingle();

    if (!order) throw new Error('Commande introuvable');

    const storeName = order.store?.name || order.billing_store?.name || 'Livraison autonome';
    document.getElementById('assign-driver-order-id').value = orderId;
    document.getElementById('assign-driver-order-info').textContent = 
      `📦 ${order.order_number} | ${storeName} → ${order.client_address}`;

    // 2. Charger tous les livreurs (triés par ceux en ligne en premier)
    const { data: drivers } = await supabaseClient
      .from('profiles')
      .select('id, name, is_online, driver_state')
      .eq('role', 'driver')
      .order('is_online', { ascending: false });

    const select = document.getElementById('assign-driver-select');
    select.innerHTML = '<option value="">-- Choisir un livreur --</option>';
    
    (drivers || []).forEach(driver => {
      let status = '⚪ Hors ligne';
      if (driver.is_online) {
        status = driver.driver_state === 'busy' ? '🟠 Occupé' : '🟢 Disponible';
      }
      
      const opt = document.createElement('option');
      opt.value = driver.id;
      opt.textContent = `${driver.name || 'Livreur sans nom'} (${status})`;
      select.appendChild(opt);
    });

    openModal('admin-assign-driver-modal');
  } catch (err) {
    console.error('❌ Erreur ouverture modal livreur:', err);
    showToast('❌ Erreur: ' + err.message);
  }
}

async function confirmDirectAssign() {
  const orderId = document.getElementById('assign-driver-order-id').value;
  const driverId = document.getElementById('assign-driver-select').value;

  if (!driverId) {
    showToast('⚠️ Veuillez sélectionner un livreur');
    return;
  }

  try {
    showToast('⏳ Assignation en cours...');
    
    // Mettre à jour la commande
    const { error: orderError } = await supabaseClient
      .from('orders')
      .update({ 
        driver_id: driverId, 
        status: 'driver_assigned',
        assigned_at: new Date().toISOString()
      })
      .eq('id', orderId);

    if (orderError) throw orderError;

    // Nettoyer la file d'attente pour cette commande (puisque le livreur est officiellement assigné)
    await supabaseClient.from('driver_dispatch_queue').delete().eq('order_id', orderId);

    showToast('✅ Livreur assigné avec succès !');
    closeModal('admin-assign-driver-modal');
    
    // Rafraîchir les vues administratives
    if (typeof loadDispatchQueueAdmin === 'function') loadDispatchQueueAdmin();
    if (typeof loadDriverStatusAdmin === 'function') loadDriverStatusAdmin();
    if (typeof loadAdminOrders === 'function') loadAdminOrders();

  } catch (err) {
    console.error('❌ Erreur assignation directe:', err);
    showToast('❌ Erreur: ' + err.message);
  }
}

// ==========================================
// 🚗 ADMIN: AJOUTER UN LIVREUR À LA FILE (FIXED)
// ==========================================
async function confirmAddToQueue() {
  const orderId = document.getElementById('assign-driver-order-id').value;
  const driverId = document.getElementById('assign-driver-select').value;

  if (!driverId) {
    showToast('⚠️ Veuillez sélectionner un livreur');
    return;
  }

  try {
    showToast('⏳ Ajout à la file d\'attente...');

    // ✅ FIX: Use 'offered_at' (the real column) instead of 'created_at'
    const { error: queueError } = await supabaseClient
      .from('driver_dispatch_queue')
      .insert({
        order_id: orderId,
        driver_id: driverId,
        status: 'pending',
        offered_at: new Date().toISOString()
      });

    if (queueError) {
      // Duplicate key = driver already in queue for this order
      if (queueError.code === '23505') {
        showToast('⚠️ Ce livreur est déjà dans la file pour cette commande.');
        return;
      }
      throw queueError;
    }

    showToast('✅ Livreur ajouté à la file d\'attente !');
    closeModal('admin-assign-driver-modal');

    if (typeof loadDispatchQueueAdmin === 'function') loadDispatchQueueAdmin();
    if (typeof loadDriverStatusAdmin === 'function') loadDriverStatusAdmin();

  } catch (err) {
    console.error('❌ Erreur ajout à la file:', err);
    showToast('❌ Erreur: ' + (err.message || 'Inconnue'));
  }
}

// Exposer globalement pour les onclick HTML
window.openAssignDriverModal = openAssignDriverModal;
window.confirmDirectAssign = confirmDirectAssign;
window.confirmAddToQueue = confirmAddToQueue;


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