// ==========================================
// ⚙️ FICHIER 09 : DASHBOARD ADMIN
// ==========================================
// Version avec page de détail de commande séparée
// - File de dispatch intégrée aux commandes (plus de section séparée)
// - Page de détail complète avec gestion de file intégrée
// - Dashboard épuré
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
// ⚙️ SETTINGS CACHE (for financial calculations)
// ==========================================
let _adminSettingsCache = null;
let _adminSettingsCacheTs = 0;

async function getAdminSettings() {
  if (_adminSettingsCache && (Date.now() - _adminSettingsCacheTs) < 60000) {
    return _adminSettingsCache;
  }
  try {
    const { data, error } = await supabaseClient.from('app_settings').select('key, value');
    if (error) throw error;
    const settings = {};
    (data || []).forEach(row => {
      const v = parseFloat(row.value);
      settings[row.key] = isNaN(v) ? row.value : v;
    });
    _adminSettingsCache = settings;
    _adminSettingsCacheTs = Date.now();
    return settings;
  } catch (e) {
    console.warn('⚠️ [ADMIN] Fallback settings:', e);
    return {
      gst_rate: 0.05, qst_rate: 0.09975,
      senior_discount_rate: 0.35,
      store_service_fee_rate: 0.12,
      driver_earning_rate: 0.65
    };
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
    'payroll': 'admin-payroll-section',
    'order-detail': 'admin-order-detail-section'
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
// 📊 DASHBOARD ADMIN (ÉPURÉ)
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
          <button onclick="window.showAdminOrderDetailPage('${order.id}')" 
                  class="btn btn-sm btn-primary" 
                  style="margin-left:0.5rem;">
            📋 Voir détails
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function renderAdminPendingStores(stores) {
  const container = document.getElementById('admin-pending-stores');
  if (!container) return;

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

    // Fetch queue counts for all orders
    const orderIds = currentAdminOrders.map(o => o.id);
    let queueCounts = {};
    if (orderIds.length > 0) {
      const { data: queueData } = await supabaseClient
        .from('driver_dispatch_queue')
        .select('order_id, status')
        .in('order_id', orderIds)
        .in('status', ['pending', 'accepted']);
      (queueData || []).forEach(q => { queueCounts[q.order_id] = (queueCounts[q.order_id] || 0) + 1; });
    }

    // Attach queue counts to orders
    currentAdminOrders.forEach(o => { o._queueCount = queueCounts[o.id] || 0; });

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
            <th>File</th>
            <th>Total</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map(order => {
    const statusMeta = getAdminOrderStatusMeta(order.status);
    const date = new Date(order.created_at).toLocaleDateString('fr-CA');
    const queueCount = order._queueCount || 0;
    const needsDriver = order.status === 'searching_driver';

    return `
              <tr style="${needsDriver ? 'background:#fffbeb;' : ''}">
                <td><strong>#${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</strong></td>
                <td>${date}</td>
                <td>${order.client_name || 'Client'}</td>
                <td>${order.store_name || 'Commerce'}</td>
                <td><span class="badge" style="background:${statusMeta.color}; color:white; padding:4px 10px; border-radius:12px; font-size:0.75rem;">${statusMeta.label}</span></td>
                <td>
                  ${queueCount > 0
        ? `<span style="background:#3b82f6; color:white; padding:2px 8px; border-radius:12px; font-size:0.75rem; font-weight:600;">${queueCount} 🚗</span>`
        : needsDriver
          ? `<span style="background:#ef4444; color:white; padding:2px 8px; border-radius:12px; font-size:0.75rem; font-weight:600;">Vide</span>`
          : '<span style="color:#9ca3af; font-size:0.75rem;">—</span>'}
                </td>
                <td><strong>${(order.total || 0).toFixed(2)} $</strong></td>
                <td>
                  <button class="btn btn-sm btn-primary" onclick="window.showAdminOrderDetailPage('${order.id}')" style="padding:4px 10px; font-size:0.75rem;">
                    📋 Détails
                  </button>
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

// ==========================================
// 📋 PAGE DE DÉTAIL COMMANDE
// ==========================================

window._currentOrderDetail = null;

window.showAdminOrderDetailPage = async function (orderId) {
  showToast('⏳ Chargement des détails...');

  try {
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

    window._currentOrderDetail = order;

    // Navigate to detail page
    _navigateToAdminSection('order-detail', 'admin-order-detail-section');

    // Render the detail page
    await renderOrderDetailPage(order);

  } catch (err) {
    console.error('❌ Erreur chargement détails:', err);
    showToast('❌ Erreur: ' + err.message);
  }
};

async function renderOrderDetailPage(order) {
  const container = document.getElementById('order-detail-page-content');
  const titleEl = document.getElementById('order-detail-page-title');
  const subtitleEl = document.getElementById('order-detail-page-subtitle');

  const orderNum = order.order_number || String(order.id).slice(0, 8).toUpperCase();
  titleEl.textContent = `Commande #${orderNum}`;

  const statusMeta = getAdminOrderStatusMeta(order.status);
  const typeMeta = getOrderTypeMeta(order.order_type);
  subtitleEl.innerHTML =
    `<span class="badge" style="background:${statusMeta.color}; color:white; padding:4px 12px; border-radius:20px; font-weight:bold; font-size:0.85rem;">${statusMeta.label}</span> ` +
    `<span class="badge" style="background:${typeMeta.color}; color:white; padding:4px 12px; border-radius:20px; font-weight:bold; font-size:0.85rem;" title="${typeMeta.desc}">${typeMeta.icon} ${typeMeta.label}</span>`;

  const date = new Date(order.created_at).toLocaleString('fr-CA', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  const storeName = order.store?.name || order.billing_store?.name || 'N/A';
  const storeAddress = order.store?.address || 'N/A';
  const storePhone = order.store?.phone || 'N/A';
  const clientName = order.client?.name || order.client_name || 'N/A';
  const clientAddress = order.client?.address || order.client_address || 'N/A';
  const clientPhone = order.client?.phone || 'N/A';
  const clientEmail = order.client?.email || 'N/A';
  const driverName = order.driver?.name || 'Non assigné';
  const driverPhone = order.driver?.phone || '';

  // Load settings
  const settings = await getAdminSettings();
  const gstRate = settings.gst_rate || 0.05;
  const qstRate = settings.qst_rate || 0.09975;
  const seniorRate = settings.senior_discount_rate || 0.35;
  const storeFeeRate = settings.store_service_fee_rate || 0.12;
  const driverRate = settings.driver_earning_rate || 0.65;

  // Financial values
  const subtotal = parseFloat(order.subtotal || 0);
  const deliveryFee = parseFloat(order.delivery_fee || 0);
  const baseFee = parseFloat(order.delivery_base_fee || 0);
  const distanceKm = parseFloat(order.delivery_distance_km || 0);
  const distanceFee = Math.max(0, deliveryFee - baseFee);
  const gst = parseFloat(order.gst_amount || 0);
  const qst = parseFloat(order.qst_amount || 0);
  const tip = parseFloat(order.tip || 0);
  const total = parseFloat(order.total || 0);
  const isSenior = order.is_senior || false;
  const isFirstNation = order.is_first_nation || false;

  // Computed financials
  const storeServiceFee = subtotal * storeFeeRate;
  const storeNet = subtotal - storeServiceFee;
  const driverGain = (deliveryFee * driverRate) + tip;
  const driverBaseGain = baseFee * driverRate;
  const driverDistanceGain = distanceFee * driverRate;
  const appFromDelivery = deliveryFee - (deliveryFee * driverRate);
  const appFromStore = storeServiceFee;
  const appTotal = appFromDelivery + appFromStore;

  // Load queue data
  const { data: queueRows } = await supabaseClient
    .from('driver_dispatch_queue')
    .select('id, driver_id, status, offered_at, responded_at, distance_km, profiles!driver_dispatch_queue_driver_id_fkey(id, name, email, is_online, driver_state)')
    .eq('order_id', order.id)
    .order('offered_at', { ascending: true });

  const queueCount = (queueRows || []).filter(q => q.status === 'pending' || q.status === 'accepted').length;

  const fmt = (n) => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' $';
  const pct = (n) => (Math.round(n * 10000) / 100).toFixed(2); // 0.05 -> 5.00 (no $)

  container.innerHTML = `
    <div style="display:grid; gap:1.5rem;">

      <!-- Info Cards -->
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); gap:1rem;">
        <div style="padding:1.5rem; background:#f0f9ff; border-radius:12px; border-left:4px solid #3b82f6;">
          <div style="font-size:0.85rem; color:#6b7280; margin-bottom:0.5rem;">🏪 Commerce</div>
          <div style="font-weight:600; color:#0a1929; font-size:1.1rem; margin-bottom:0.25rem;">${storeName}</div>
          <div style="font-size:0.9rem; color:#4b5563;">📍 ${storeAddress}</div>
          <div style="font-size:0.9rem; color:#4b5563;">📞 ${storePhone}</div>
        </div>
        <div style="padding:1.5rem; background:#f0fdf4; border-radius:12px; border-left:4px solid #10b981;">
          <div style="font-size:0.85rem; color:#6b7280; margin-bottom:0.5rem;">🚗 Livreur</div>
          <div style="font-weight:600; color:#0a1929; font-size:1.1rem; margin-bottom:0.25rem;">${driverName}</div>
          ${driverPhone ? `<div style="font-size:0.9rem; color:#4b5563;">📞 ${driverPhone}</div>` : ''}
        </div>
      </div>

      <!-- Client Info -->
      <div style="padding:1.5rem; background:#f9fafb; border-radius:12px;">
        <div style="font-size:0.85rem; color:#6b7280; margin-bottom:0.5rem;">👤 Client</div>
        <div style="font-weight:600; color:#0a1929; font-size:1.1rem; margin-bottom:0.5rem;">${clientName}</div>
        <div style="font-size:0.9rem; color:#4b5563; margin-bottom:0.25rem;">📍 ${clientAddress}</div>
        <div style="font-size:0.9rem; color:#4b5563; margin-bottom:0.25rem;">📞 ${clientPhone}</div>
        <div style="font-size:0.9rem; color:#4b5563;">📧 ${clientEmail}</div>
        ${isSenior ? '<div style="margin-top:0.5rem; font-size:0.85rem; color:#1e40af; font-weight:600;">👵 Client aîné (65+)</div>' : ''}
        ${isFirstNation ? '<div style="margin-top:0.5rem; font-size:0.85rem; color:#7c3aed; font-weight:600;">🪶 Première Nation (exonération taxes)</div>' : ''}
      </div>

      <!-- Date -->
      <div style="padding:1rem; background:#f9fafb; border-radius:8px;">
        <div style="font-size:0.85rem; color:#6b7280; margin-bottom:0.25rem;">📅 Date de création</div>
        <div style="font-weight:600; color:#0a1929;">${date}</div>
      </div>

      <!-- Items -->
      ${order.items && order.items.length > 0 ? `
        <div>
          <h3 style="margin:0 0 1rem 0; color:#0a1929; font-size:1.2rem;">🛒 Articles commandés</h3>
          <div style="background:white; border-radius:12px; border:1px solid #e5e7eb; overflow:hidden;">
            ${order.items.map(item => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:1rem; border-bottom:1px solid #e5e7eb;">
                <div>
                  <div style="font-weight:600; color:#0a1929;">${item.qty || 1} × ${item.name || 'Produit'}</div>
                  ${item.remarque ? `<div style="font-size:0.85rem; color:#6b7280; font-style:italic; margin-top:0.25rem;">💬 ${item.remarque}</div>` : ''}
                </div>
                <div style="font-weight:600; color:#0a1929;">${fmt((item.price || 0) * (item.qty || 1))}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <!-- 💰 COMPLETE FINANCIAL BREAKDOWN -->
      <div>
        <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1.2rem;">💰 Répartition financière</h3>
        <p style="margin:0 0 1rem 0; color:#6b7280; font-size:0.9rem;">
          Taux appliqués : TPS ${pct(gstRate)} % · TVQ ${pct(qstRate)} % · Part livreur ${pct(driverRate)} % · Frais service commerce ${pct(storeFeeRate)} %
        </p>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:1rem;">

          <!-- 1. CLIENT BILL -->
          <div style="background:white; border-radius:12px; border:1px solid #e5e7eb; overflow:hidden;">
            <div style="background:#3b82f6; color:white; padding:0.75rem 1rem; font-weight:700; font-size:1rem;">
              👤 Facture client
            </div>
            <div style="padding:1rem;">
              <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                <span style="color:#4b5563;">Sous-total articles</span>
                <span style="font-weight:600;">${fmt(subtotal)}</span>
              </div>
              <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                <span style="color:#4b5563;">Frais de livraison</span>
                <span style="font-weight:600;">${fmt(deliveryFee)}</span>
              </div>
              <div style="padding-left:1rem; font-size:0.85rem; color:#6b7280;">
                <div style="display:flex; justify-content:space-between; padding:0.2rem 0;">
                  <span>• Base</span><span>${fmt(baseFee)}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding:0.2rem 0;">
                  <span>• Distance (${distanceKm.toFixed(1)} km)</span><span>${fmt(distanceFee)}</span>
                </div>
              </div>
              ${isSenior ? `
                <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem; color:#1e40af;">
                  <span>👵 Rabais aîné</span>
                  <span style="font-weight:600;">-${fmt(deliveryFee * seniorRate)}</span>
                </div>
              ` : ''}
              ${!isFirstNation ? `
                <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                  <span style="color:#4b5563;">TPS (GST)</span>
                  <span style="font-weight:600;">${fmt(gst)}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                  <span style="color:#4b5563;">TVQ (QST)</span>
                  <span style="font-weight:600;">${fmt(qst)}</span>
                </div>
              ` : `
                <div style="padding:0.4rem 0; font-size:0.9rem; color:#7c3aed; font-style:italic;">
                  🪶 Exonéré de taxes (Première Nation)
                </div>
              `}
              ${tip > 0 ? `
                <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                  <span style="color:#4b5563;">Pourboire</span>
                  <span style="font-weight:600;">${fmt(tip)}</span>
                </div>
              ` : ''}
              <div style="margin-top:0.75rem; padding-top:0.75rem; border-top:2px solid #e5e7eb; display:flex; justify-content:space-between; font-size:1.1rem;">
                <span style="font-weight:800; color:#0a1929;">TOTAL PAYÉ</span>
                <span style="font-weight:800; color:#3b82f6;">${fmt(total)}</span>
              </div>
            </div>
          </div>

          <!-- 2. COMMERCE BILL -->
          <div style="background:white; border-radius:12px; border:1px solid #e5e7eb; overflow:hidden;">
            <div style="background:#10b981; color:white; padding:0.75rem 1rem; font-weight:700; font-size:1rem;">
              🏪 Revenu commerce
            </div>
            <div style="padding:1rem;">
              <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                <span style="color:#4b5563;">Ventes brutes (articles)</span>
                <span style="font-weight:600;">${fmt(subtotal)}</span>
              </div>
              <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem; color:#ef4444;">
                <span>Frais de service plateforme (${pct(storeFeeRate)} %)</span>
                <span style="font-weight:600;">-${fmt(storeServiceFee)}</span>
              </div>
              <div style="margin-top:0.75rem; padding-top:0.75rem; border-top:2px solid #e5e7eb; display:flex; justify-content:space-between; font-size:1.1rem;">
                <span style="font-weight:800; color:#0a1929;">NET COMMERCE</span>
                <span style="font-weight:800; color:#10b981;">${fmt(storeNet)}</span>
              </div>
              <div style="margin-top:0.75rem; padding:0.75rem; background:#f0fdf4; border-radius:8px; font-size:0.85rem; color:#065f46;">
                ℹ️ Le commerce ne reçoit pas les frais de livraison ni les taxes — ceux-ci sont redistribués au livreur et à l'État.
              </div>
            </div>
          </div>

          <!-- 3. DRIVER GAIN -->
          <div style="background:white; border-radius:12px; border:1px solid #e5e7eb; overflow:hidden;">
            <div style="background:#f59e0b; color:white; padding:0.75rem 1rem; font-weight:700; font-size:1rem;">
              🚗 Gain livreur
            </div>
            <div style="padding:1rem;">
              <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                <span style="color:#4b5563;">Frais de livraison facturés</span>
                <span style="font-weight:600;">${fmt(deliveryFee)}</span>
              </div>
              <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.9rem; color:#6b7280;">
                <span>Part livreur (${pct(driverRate)} %)</span>
                <span style="font-weight:600; color:#0a1929;">${fmt(deliveryFee * driverRate)}</span>
              </div>
              <div style="padding-left:1rem; font-size:0.85rem; color:#6b7280; margin-top:0.5rem;">
                <div style="display:flex; justify-content:space-between; padding:0.2rem 0;">
                  <span>• Sur base (${fmt(baseFee)})</span><span>${fmt(driverBaseGain)}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding:0.2rem 0;">
                  <span>• Sur distance (${fmt(distanceFee)})</span><span>${fmt(driverDistanceGain)}</span>
                </div>
              </div>
              ${tip > 0 ? `
                <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem; color:#10b981;">
                  <span>💰 Pourboire (100%)</span>
                  <span style="font-weight:600;">+${fmt(tip)}</span>
                </div>
              ` : ''}
              <div style="margin-top:0.75rem; padding-top:0.75rem; border-top:2px solid #e5e7eb; display:flex; justify-content:space-between; font-size:1.1rem;">
                <span style="font-weight:800; color:#0a1929;">TOTAL LIVREUR</span>
                <span style="font-weight:800; color:#f59e0b;">${fmt(driverGain)}</span>
              </div>
              <div style="margin-top:0.75rem; padding:0.75rem; background:#fffbeb; border-radius:8px; font-size:0.85rem; color:#92400e;">
                ℹ️ Le gain est calculé sur les frais de livraison réels facturés au client (après rabais aîné si applicable).
              </div>
            </div>
          </div>

          <!-- 4. APP REVENUE -->
          <div style="background:white; border-radius:12px; border:1px solid #e5e7eb; overflow:hidden;">
            <div style="background:#8b5cf6; color:white; padding:0.75rem 1rem; font-weight:700; font-size:1rem;">
              🌲 Revenu plateforme RuralGo
            </div>
            <div style="padding:1rem;">
              <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                <span style="color:#4b5563;">Part livraison (${pct(100 - driverRate * 100)} %)</span>
                <span style="font-weight:600;">${fmt(appFromDelivery)}</span>
              </div>
              <div style="display:flex; justify-content:space-between; padding:0.4rem 0; font-size:0.95rem;">
                <span style="color:#4b5563;">Frais service commerce (${pct(storeFeeRate)} %)</span>
                <span style="font-weight:600;">${fmt(appFromStore)}</span>
              </div>
              <div style="margin-top:0.75rem; padding-top:0.75rem; border-top:2px solid #e5e7eb; display:flex; justify-content:space-between; font-size:1.1rem;">
                <span style="font-weight:800; color:#0a1929;">TOTAL PLATEFORME</span>
                <span style="font-weight:800; color:#8b5cf6;">${fmt(appTotal)}</span>
              </div>
              <div style="margin-top:0.75rem; padding:0.75rem; background:#f5f3ff; border-radius:8px; font-size:0.85rem; color:#5b21b6;">
                ℹ️ Revenu = (frais livraison × part plateforme) + (sous-total × frais service commerce)
              </div>
            </div>
          </div>

        </div>

        <!-- Summary flow -->
        <div style="margin-top:1rem; padding:1rem; background:#f9fafb; border-radius:8px; border-left:4px solid #0a1929;">
          <div style="font-weight:700; color:#0a1929; margin-bottom:0.5rem;">📊 Flux de la commande</div>
          <div style="display:flex; flex-wrap:wrap; gap:1rem; font-size:0.9rem; color:#4b5563;">
            <div>💰 Client paie : <strong style="color:#3b82f6;">${fmt(total)}</strong></div>
            <div>→ 🏪 Commerce reçoit : <strong style="color:#10b981;">${fmt(storeNet)}</strong></div>
            <div>→ 🚗 Livreur reçoit : <strong style="color:#f59e0b;">${fmt(driverGain)}</strong></div>
            <div>→ 🌲 Plateforme : <strong style="color:#8b5cf6;">${fmt(appTotal)}</strong></div>
            <div>→ 🏛️ État (taxes) : <strong style="color:#6b7280;">${fmt(gst + qst)}</strong></div>
          </div>
        </div>
      </div>

      <!-- Queue Management Section -->
      <div style="background:white; padding:1.5rem; border-radius:12px; border:1px solid #e5e7eb;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
          <h3 style="margin:0; color:#0a1929; font-size:1.2rem;">
            🚗 File de dispatch
            <span style="background:${queueCount > 0 ? '#3b82f6' : '#ef4444'}; color:white; padding:4px 12px; border-radius:12px; font-size:0.85rem; margin-left:0.5rem;">
              ${queueCount} livreur(s)
            </span>
          </h3>
          <button onclick="window.autoQueueNearbyDrivers('${order.id}', false)" class="btn btn-sm" style="background:#10b981; color:white; border:none; padding:8px 16px; border-radius:6px; font-weight:600; cursor:pointer;">
            🤖 Auto-remplir (proximité)
          </button>
        </div>

        <div id="order-detail-queue-list" style="margin-bottom:1.5rem;">
          ${renderQueueListHTML(order.id, queueRows || [])}
        </div>

        <div style="border-top:2px solid #e5e7eb; padding-top:1.5rem;">
          <h4 style="margin:0 0 1rem 0; color:#0a1929; font-size:1rem;">➕ Ajouter des livreurs</h4>
          
          <div id="order-detail-driver-checkboxes" style="max-height:250px; overflow-y:auto; background:#f9fafb; border:1px solid #d1d5db; border-radius:8px; padding:0.75rem; margin-bottom:1rem;">
            <p style="color:#6b7280; text-align:center;">⏳ Chargement...</p>
          </div>

          <div style="display:flex; gap:0.5rem; margin-bottom:1rem;">
            <button onclick="selectAllOrderDetailDrivers()" class="btn btn-sm btn-outline" style="flex:1;">✅ Tout sélectionner</button>
            <button onclick="deselectAllOrderDetailDrivers()" class="btn btn-sm btn-outline" style="flex:1;">↩️ Tout désélectionner</button>
          </div>

          <button onclick="addSelectedToOrderDetailQueue('${order.id}')" class="btn btn-primary" style="width:100%; padding:12px; font-weight:600;">
            ➕ Ajouter la sélection à la file
          </button>
        </div>
      </div>
    </div>
    <br>
${buildOrderLogsHTML(order)}
  `;

  // Load driver checkboxes
  await loadOrderDetailDriverCheckboxes(order.id, queueRows || []);
}

// ==========================================
// 🧾 GENERATE CLIENT INVOICE (Printable / PDF)
// ==========================================
window.generateClientInvoice = async function (orderId) {
  showToast('⏳ Génération de la facture...');
  try {
    const { data: order, error } = await supabaseClient
      .from('orders')
      .select(`
        *,
        store:stores!orders_store_id_fkey(id, name, address, phone, email),
        billing_store:stores!orders_billing_store_id_fkey(id, name),
        client:profiles!orders_client_id_fkey(id, name, phone, address, email),
        driver:profiles!orders_driver_id_fkey(id, name, phone)
      `)
      .eq('id', orderId).maybeSingle();
    if (error || !order) throw new Error('Commande introuvable');

    const orderNum = order.order_number || String(order.id).slice(0, 8).toUpperCase();
    const date = new Date(order.created_at).toLocaleString('fr-CA', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const storeName = order.store?.name || order.billing_store?.name || 'RuralGo';
    const storeAddress = order.store?.address || '';
    const storePhone = order.store?.phone || '';
    const clientName = order.client?.name || order.client_name || 'Client';
    const clientAddress = order.client?.address || order.client_address || '';
    const clientPhone = order.client?.phone || '';
    const clientEmail = order.client?.email || '';
    const driverName = order.driver?.name || 'Non assigné';
    const subtotal = parseFloat(order.subtotal || 0);
    const deliveryFee = parseFloat(order.delivery_fee || 0);
    const gst = parseFloat(order.gst_amount || 0);
    const qst = parseFloat(order.qst_amount || 0);
    const tip = parseFloat(order.tip || 0);
    const total = parseFloat(order.total || 0);
    const fmt = (n) => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' $';
    const typeMeta = getOrderTypeMeta(order.order_type);

    // Real RuralGo mark, recolored for white paper (navy road instead of white)
    const brandIcon = rgLogo('h', 35, 46, '#0a1929');
    const invoiceHTML = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Facture ${orderNum} - RuralGo</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937;padding:2rem;max-width:800px;margin:0 auto}
        .header{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:1.5rem;border-bottom:3px solid #f5a623;margin-bottom:2rem}
        .brand{display:flex;align-items:center;gap:.75rem}
        .brand-text .name{font-size:1.7rem;font-weight:800;color:#0a1929;line-height:1}
        .brand-text .name span{color:#f5a623}
        .brand-text .tagline{font-size:.8rem;color:#6b7280;margin-top:.2rem;letter-spacing:.02em}
        .invoice-info{text-align:right}.invoice-info h1{font-size:1.5rem;color:#0a1929;margin-bottom:.5rem}
        .invoice-info p{font-size:.9rem;color:#6b7280}
        .meta-chips{display:flex;gap:.4rem;justify-content:flex-end;margin-top:.5rem;flex-wrap:wrap}
        .chip{font-size:.75rem;color:#0a1929;background:#f1f5f9;padding:3px 10px;border-radius:12px;font-weight:600}
        .parties{display:grid;grid-template-columns:1fr 1fr;gap:2rem;margin-bottom:2rem}
        .party{padding:1rem;background:#f9fafb;border-radius:8px;border-left:4px solid #f5a623}
        .party h3{font-size:.85rem;color:#6b7280;text-transform:uppercase;margin-bottom:.5rem}
        .party p{font-size:.95rem;line-height:1.5}.party strong{color:#0a1929}
        table{width:100%;border-collapse:collapse;margin-bottom:1.5rem}
        th{background:#0a1929;color:#fff;padding:.75rem 1rem;text-align:left;font-size:.85rem;text-transform:uppercase}
        td{padding:.75rem 1rem;border-bottom:1px solid #e5e7eb}td:last-child,th:last-child{text-align:right}
        .totals{margin-left:auto;width:300px}
        .totals-row{display:flex;justify-content:space-between;padding:.4rem 0;font-size:.95rem}
        .totals-row.total{border-top:2px solid #0a1929;margin-top:.5rem;padding-top:.75rem;font-size:1.2rem;font-weight:800;color:#0a1929}
        .totals-row.total span:last-child{color:#f5a623}
        .footer{margin-top:3rem;padding-top:1rem;border-top:1px solid #e5e7eb;text-align:center;font-size:.85rem;color:#6b7280}
        .foot-brand{display:inline-flex;align-items:center;gap:.5rem;font-weight:800;color:#0a1929}
        .foot-brand span{color:#f5a623}
        .no-print{margin-bottom:1rem;text-align:right}
        @media print{body{padding:1rem}.no-print{display:none}}
      </style></head><body>
      <div class="no-print"><button onclick="window.print()" style="padding:10px 20px;background:#f5a623;color:#0a1929;border:none;border-radius:6px;font-weight:700;cursor:pointer;font-size:.95rem;">🖨️ Imprimer / Sauvegarder PDF</button></div>
      <div class="header">
        <div class="brand">${brandIcon}<div class="brand-text"><div class="name">Rural<span>Go</span></div><div class="tagline">Grandir le Rural</div></div></div>
        <div class="invoice-info"><h1>FACTURE</h1><p><strong>N° ${orderNum}</strong></p><p>${date}</p>
          <div class="meta-chips"><span class="chip">${typeMeta.icon} ${typeMeta.label}</span></div>
        </div>
      </div>
      <div class="parties">
        <div class="party"><h3>De (Commerce)</h3><p><strong>${storeName}</strong><br>${storeAddress}<br>${storePhone}</p></div>
        <div class="party"><h3>À (Client)</h3><p><strong>${clientName}</strong><br>${clientAddress}<br>${clientPhone}<br>${clientEmail}</p></div>
      </div>
      <table><thead><tr><th>Description</th><th>Qté</th><th>Prix unit.</th><th>Total</th></tr></thead><tbody>
        ${(order.items || []).map(it => `<tr><td>${it.name || 'Produit'}${it.remarque ? `<br><em style="color:#6b7280;font-size:.85rem;">${it.remarque}</em>` : ''}</td><td>${it.qty || 1}</td><td>${fmt(it.price || 0)}</td><td>${fmt((it.price || 0) * (it.qty || 1))}</td></tr>`).join('')}
        <tr><td colspan="3" style="color:#6b7280;">Frais de livraison</td><td>${fmt(deliveryFee)}</td></tr>
        ${tip > 0 ? `<tr><td colspan="3" style="color:#6b7280;">Pourboire</td><td>${fmt(tip)}</td></tr>` : ''}
      </tbody></table>
      <div class="totals">
        <div class="totals-row"><span>Sous-total</span><span>${fmt(subtotal)}</span></div>
        <div class="totals-row"><span>TPS (5%)</span><span>${fmt(gst)}</span></div>
        <div class="totals-row"><span>TVQ (9.975%)</span><span>${fmt(qst)}</span></div>
        <div class="totals-row total"><span>TOTAL PAYÉ</span><span>${fmt(total)}</span></div>
      </div>
      <div class="footer">
        <p>Merci de votre confiance !</p>
        <div class="foot-brand">${rgLogo('f', 18, 24, '#0a1929')}<span style="font-size:1rem;">Rural<span>Go</span></span></div>
        <p style="margin-top:.3rem;">Grandir le Rural · info@ruralgo.ca · 1-800-RURALGO</p>
        <p style="margin-top:.5rem;font-size:.8rem;">Livreur assigné : ${driverName}</p>
      </div>
      </body></html>`;

    const w = window.open('', '_blank', 'width=820,height=920');
    w.document.write(invoiceHTML); w.document.close(); w.focus();
  } catch (err) {
    console.error('❌ Erreur génération facture:', err);
    showToast('❌ Erreur: ' + err.message);
  }
};

function renderQueueListHTML(orderId, rows) {
  if (rows.length === 0) {
    return '<p style="color:#6b7280; text-align:center; padding:1rem;">Aucun livreur dans la file</p>';
  }

  const statusMeta = {
    pending: { label: '⏳ En attente', color: '#f59e0b', bg: '#fffbeb' },
    accepted: { label: '✅ Acceptée', color: '#10b981', bg: '#f0fdf4' },
    declined: { label: '❌ Refusée', color: '#ef4444', bg: '#fef2f2' },
    expired: { label: '⏰ Expirée', color: '#6b7280', bg: '#f3f4f6' }
  };

  const sorted = [...rows].sort((a, b) => {
    if (a.status === 'accepted') return -1;
    if (b.status === 'accepted') return 1;
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (b.status === 'pending' && a.status !== 'pending') return 1;
    return new Date(a.offered_at) - new Date(b.offered_at);
  });

  return sorted.map((row, idx) => {
    const meta = statusMeta[row.status] || statusMeta.pending;
    const driver = row.profiles;
    const driverName = driver?.name || 'Inconnu';
    const isAssigned = row.status === 'accepted';
    const offeredTime = new Date(row.offered_at).toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' });
    const onlineDot = driver?.is_online ? '#10b981' : '#9ca3af';

    return `
      <div style="display:flex; align-items:center; gap:0.75rem; padding:0.75rem; background:${meta.bg}; border-radius:8px; margin-bottom:0.5rem; border-left:4px solid ${meta.color};">
        <div style="width:32px; height:32px; background:${isAssigned ? '#10b981' : '#e5e7eb'}; color:${isAssigned ? 'white' : '#374151'}; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:0.9rem; flex-shrink:0;">
          ${idx + 1}
        </div>
        <div style="width:10px; height:10px; border-radius:50%; background:${onlineDot}; flex-shrink:0;"></div>
        <div style="flex:1; min-width:0;">
          <div style="font-weight:600; color:#0a1929; font-size:0.95rem;">
            ${driverName} ${isAssigned ? '<span style="color:#10b981; font-size:0.8rem;">👑 Assigné</span>' : ''}
          </div>
          <div style="font-size:0.8rem; color:#6b7280;">
            ${meta.label} • ${offeredTime}${row.distance_km ? ' • ' + row.distance_km.toFixed(1) + ' km' : ''}
          </div>
        </div>
        ${row.status === 'pending' ? `
          <button onclick="removeDriverFromQueueDetail('${row.id}', '${orderId}')" 
            style="padding:4px 10px; background:#ef4444; color:white; border:none; border-radius:6px; font-size:0.75rem; cursor:pointer; font-weight:600;">
            Retirer
          </button>
        ` : (row.status === 'declined' || row.status === 'expired') ? `
          <button onclick="resetDeclinedDriverInQueue('${row.id}', '${orderId}')" 
            style="padding:4px 10px; background:#3b82f6; color:white; border:none; border-radius:6px; font-size:0.75rem; cursor:pointer; font-weight:600;">
            🔄 Remettre
          </button>
        ` : ''}
      </div>
    `;
  }).join('');
}

async function loadOrderDetailDriverCheckboxes(orderId, queueRows) {
  const container = document.getElementById('order-detail-driver-checkboxes');
  if (!container) return;

  const { data: drivers } = await supabaseClient
    .from('profiles')
    .select('id, name, email, is_online, driver_state, current_order_id')
    .eq('role', 'driver')
    .order('is_online', { ascending: false })
    .order('name');

  const inQueueIds = new Set((queueRows || []).map(q => q.driver_id));
  const activeInQueue = new Set((queueRows || []).filter(q => q.status === 'pending' || q.status === 'accepted').map(q => q.driver_id));

  const driversList = drivers || [];

  if (driversList.length === 0) {
    container.innerHTML = '<p style="color:#6b7280; text-align:center;">Aucun livreur enregistré</p>';
    return;
  }

  container.innerHTML = driversList.map(d => {
    const inQueue = inQueueIds.has(d.id);
    const isActive = activeInQueue.has(d.id);
    const checked = inQueue ? 'checked' : '';
    const disabled = isActive ? 'disabled' : '';
    const onlineDot = d.is_online ? '#10b981' : '#9ca3af';
    const busyTag = d.current_order_id ? ' 🔒' : '';
    const stateLabel = d.driver_state === 'busy' ? '🟠' : d.is_online ? '🟢' : '⚫';

    return `
      <label style="display:flex; align-items:center; gap:0.75rem; padding:0.6rem 0.75rem; border-radius:6px; cursor:${isActive ? 'not-allowed' : 'pointer'}; background:${inQueue ? '#f0f9ff' : 'transparent'}; border:1px solid ${inQueue ? '#bfdbfe' : 'transparent'}; margin-bottom:0.25rem;">
        <input type="checkbox" class="order-detail-driver-checkbox" value="${d.id}" ${checked} ${disabled} 
               style="width:18px; height:18px; cursor:${isActive ? 'not-allowed' : 'pointer'};">
        <span style="width:10px; height:10px; border-radius:50%; background:${onlineDot}; flex-shrink:0;"></span>
        <span style="flex:1; font-size:0.9rem; color:#0a1929;">
          <strong>${d.name || 'Livreur'}</strong>${busyTag}
          <span style="font-size:0.75rem; color:#6b7280; margin-left:0.5rem;">${stateLabel} ${d.driver_state || '—'}</span>
        </span>
        ${inQueue ? '<span style="font-size:0.7rem; color:#3b82f6; font-weight:600;">✓ Dans la file</span>' : ''}
      </label>
    `;
  }).join('');
}

async function addSelectedToOrderDetailQueue(orderId) {
  const checkboxes = document.querySelectorAll('.order-detail-driver-checkbox:checked:not(:disabled)');

  if (checkboxes.length === 0) {
    showToast('⚠️ Sélectionnez au moins un livreur');
    return;
  }

  const driverIds = Array.from(checkboxes).map(cb => cb.value);
  const now = new Date().toISOString();

  try {
    showToast(`⏳ Ajout de ${driverIds.length} livreur(s)...`);

    const rows = driverIds.map(driverId => ({
      order_id: orderId,
      driver_id: driverId,
      status: 'pending',
      offered_at: now
    }));

    const { error } = await supabaseClient
      .from('driver_dispatch_queue')
      .insert(rows)
      .select();

    if (error && error.code !== '23505') throw error;

    // Refresh the detail page
    await window.showAdminOrderDetailPage(orderId);
    showToast(`✅ ${driverIds.length} livreur(s) ajouté(s)`);
  } catch (err) {
    console.error('❌ Erreur ajout:', err);
    showToast('❌ Erreur: ' + err.message);
  }
}

async function removeDriverFromQueueDetail(queueRowId, orderId) {
  if (!confirm('Retirer ce livreur de la file ?')) return;

  try {
    const { error } = await supabaseClient
      .from('driver_dispatch_queue')
      .delete()
      .eq('id', queueRowId);

    if (error) throw error;

    await window.showAdminOrderDetailPage(orderId);
    showToast('✅ Livreur retiré de la file');
  } catch (err) {
    console.error('❌ Erreur retrait:', err);
    showToast('❌ Erreur: ' + err.message);
  }
}

// ==========================================
// 🔄 RESET DECLINED DRIVER IN QUEUE
// ==========================================
async function resetDeclinedDriverInQueue(queueRowId, orderId) {
  if (!confirm('Remettre ce livreur dans la file ?\n\nIl recevra une nouvelle offre et le compte à rebours redémarrera.')) return;

  try {
    showToast('⏳ Remise en file...');

    const { error } = await supabaseClient
      .from('driver_dispatch_queue')
      .update({
        status: 'pending',
        offered_at: new Date().toISOString(), // Reset timer so driver gets a fresh countdown
        responded_at: null                     // Clear the decline timestamp
      })
      .eq('id', queueRowId);

    if (error) throw error;

    showToast('✅ Livreur remis dans la file');

    // Refresh the detail page to show the updated status
    await window.showAdminOrderDetailPage(orderId);

  } catch (err) {
    console.error('❌ Erreur resetDeclinedDriverInQueue:', err);
    showToast('❌ Erreur: ' + err.message);
  }
}

function selectAllOrderDetailDrivers() {
  document.querySelectorAll('.order-detail-driver-checkbox:not(:disabled)').forEach(cb => cb.checked = true);
}

function deselectAllOrderDetailDrivers() {
  document.querySelectorAll('.order-detail-driver-checkbox').forEach(cb => cb.checked = false);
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
  driver_earning_rate: 0.65,
  default_driver_radius_km: 10
};

async function loadAdminSettings() {
  const container = document.getElementById('admin-settings-content');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center;padding:2rem;color:#64748b;">⏳ Chargement des paramètres...</div>';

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

  const pct = (v) => (Math.round(v * 10000) / 100).toFixed(2);

  container.innerHTML = `
    <div style="display:grid; gap:1.5rem;">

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

      <div style="background:white; padding:1.75rem; border-radius:12px; border:1px solid #e2e8f0; box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        <h3 style="margin:0 0 1.25rem 0; color:#0a1929; font-size:1.2rem;">🤖 Dispatch &amp; Recherche Livreurs</h3>
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:1.25rem;">
          <div>
            <label style="display:block;font-weight:600;margin-bottom:0.4rem;color:#374151;">Rayon de recherche livreur (km)</label>
            <input type="number" step="1" min="1" max="200" id="set-driver-radius" value="${s.default_driver_radius_km}" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
            <small style="color:#94a3b8;">Distance max. pour l'auto-remplissage de la file</small>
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

  if (isNaN(num('set-delivery-base-fee')) || isNaN(num('set-delivery-per-km')) || isNaN(num('set-max-distance')) ||
    isNaN(num('set-gst')) || isNaN(num('set-qst')) || isNaN(num('set-senior')) ||
    isNaN(num('set-store-fee')) || isNaN(num('set-driver-earning')) || isNaN(num('set-driver-radius'))) {
    showToast('❌ Tous les champs doivent être des nombres valides');
    return;
  }
  if (num('set-max-distance') < 1) { showToast('❌ La distance maximale doit être ≥ 1 km'); return; }
  if (num('set-senior') < 0 || num('set-senior') > 100 || num('set-store-fee') < 0 || num('set-store-fee') > 100 || num('set-driver-earning') < 0 || num('set-driver-earning') > 100) {
    showToast('❌ Les pourcentages doivent être entre 0 et 100'); return;
  }
  if (num('set-driver-radius') < 1 || num('set-driver-radius') > 200) {
    showToast('❌ Le rayon de recherche doit être entre 1 et 200 km'); return;
  }

  const updates = [
    { key: 'delivery_base_fee', value: num('set-delivery-base-fee').toString() },
    { key: 'delivery_per_km_fee', value: num('set-delivery-per-km').toString() },
    { key: 'max_delivery_distance', value: num('set-max-distance').toString() },
    { key: 'gst_rate', value: pctToDec('set-gst').toString() },
    { key: 'qst_rate', value: pctToDec('set-qst').toString() },
    { key: 'senior_discount_rate', value: pctToDec('set-senior').toString() },
    { key: 'store_service_fee_rate', value: pctToDec('set-store-fee').toString() },
    { key: 'driver_earning_rate', value: pctToDec('set-driver-earning').toString() },
    { key: 'default_driver_radius_km', value: num('set-driver-radius').toString() }
  ];

  try {
    if (status) status.textContent = '⏳ Enregistrement...';
    for (const item of updates) {
      const { error } = await supabaseClient.from('app_settings').upsert({ key: item.key, value: item.value });
      if (error) throw error;
    }
    showToast('✅ Paramètres enregistrés');
    if (status) { status.textContent = '✅ Enregistré à ' + new Date().toLocaleTimeString('fr-CA'); status.style.color = '#10b981'; }
    await loadAdminSettings();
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
      order_type: 'standard',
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

window.loadAdminSettings = loadAdminSettings;
window.saveAdminSettings = saveAdminSettings;
window.toggleBillingStoreField = toggleBillingStoreField;
window.populateAdminClientDropdown = populateAdminClientDropdown;
window.populateAdminStoreDropdown = populateAdminStoreDropdown;
window.loadClientBillingPreferences = loadClientBillingPreferences;
window.createAdminStandaloneDelivery = createAdminStandaloneDelivery;


// ==========================================
// 🤖 AUTO-QUEUE: FIND NEARBY DRIVERS
// ==========================================

function _getDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 9999;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

window.autoQueueNearbyDrivers = async function (orderId, silent = false) {
  if (!silent) showToast('🤖 Recherche des livreurs à proximité...');

  try {
    const { data: order, error: orderErr } = await supabaseClient
      .from('orders')
      .select('id, store_id, store_lat, store_lng, store:stores!orders_store_id_fkey(lat, lng, address)')
      .eq('id', orderId)
      .maybeSingle();

    if (orderErr || !order) throw new Error('Commande introuvable');

    let storeLat = order.store_lat || order.store?.lat;
    let storeLng = order.store_lng || order.store?.lng;

    if (!storeLat || !storeLng) {
      if (!silent) showToast('⚠️ Coordonnées du commerce manquantes.');
      return;
    }

    let radiusKm = 10;
    const { data: setting } = await supabaseClient
      .from('app_settings')
      .select('value')
      .eq('key', 'default_driver_radius_km')
      .maybeSingle();

    if (setting && setting.value) {
      const parsed = parseFloat(setting.value);
      if (!isNaN(parsed)) radiusKm = parsed;
    }

    const { data: drivers, error: driversErr } = await supabaseClient
      .from('profiles')
      .select('id, name, current_lat, current_lng, is_online, driver_state')
      .eq('role', 'driver')
      .eq('is_online', true)
      .neq('driver_state', 'busy');

    if (driversErr) throw driversErr;

    if (!drivers || drivers.length === 0) {
      if (!silent) showToast('⚠️ Aucun livreur en ligne et disponible.');
      return;
    }

    const nearbyDrivers = drivers.filter(d => {
      if (!d.current_lat || !d.current_lng) return false;
      const dist = _getDistanceKm(storeLat, storeLng, d.current_lat, d.current_lng);
      return dist <= radiusKm;
    });

    if (nearbyDrivers.length === 0) {
      if (!silent) showToast(`⚠️ Aucun livreur dans un rayon de ${radiusKm} km.`);
      return;
    }

    const now = new Date().toISOString();
    const queueRows = nearbyDrivers.map(d => ({
      order_id: orderId,
      driver_id: d.id,
      status: 'pending',
      offered_at: now,
      distance_km: _getDistanceKm(storeLat, storeLng, d.current_lat, d.current_lng)
    }));

    const { error: insertErr } = await supabaseClient
      .from('driver_dispatch_queue')
      .upsert(queueRows, { onConflict: 'order_id,driver_id', ignoreDuplicates: true });

    if (insertErr) throw insertErr;

    if (!silent) {
      showToast(`✅ ${nearbyDrivers.length} livreur(s) ajouté(s) (rayon: ${radiusKm} km)`);
      // Refresh the detail page if we're on it
      if (window._currentOrderDetail?.id === orderId) {
        await window.showAdminOrderDetailPage(orderId);
      }
    } else {
      console.log(`🤖 [AUTO-QUEUE] Added ${nearbyDrivers.length} drivers to order ${orderId}`);
    }

  } catch (err) {
    console.error('❌ Erreur autoQueueNearbyDrivers:', err);
    if (!silent) showToast('❌ Erreur: ' + err.message);
  }
};


// ==========================================
// 🚗 ADMIN: DRIVER STATUS
// ==========================================
window.loadDriverStatusAdmin = async function () {
  const container = document.getElementById('admin-driver-status-container');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement des livreurs...</div>';

  try {
    const { data: drivers, error } = await supabaseClient
      .from('admin_profiles_view')
      .select('*')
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

    const orderIds = drivers.map(d => d.current_order_id).filter(Boolean);
    let ordersMap = {};
    if (orderIds.length > 0) {
      const { data: orders } = await supabaseClient
        .from('orders')
        .select('*')
        .in('id', orderIds);
      if (orders) orders.forEach(o => { ordersMap[o.id] = o; });
    }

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
                     onclick="window.showAdminOrderDetailPage('${driver.current_order_id}')" 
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
// 🗺️ ADMIN: GÉOCODAGE EN MASSE DES COMMERCES
// ==========================================
window.geocodeAllStores = async function () {
  if (!confirm('Voulez-vous géocoder toutes les adresses de commerces manquantes ?\n\nCela peut prendre quelques secondes.')) return;

  showToast('📍 Récupération des commerces...');

  try {
    const { data: stores, error } = await supabaseClient
      .from('stores')
      .select('id, name, address, lat, lng')
      .is('lat', null);

    if (error) throw error;
    if (!stores || stores.length === 0) {
      showToast('✅ Tous les commerces ont déjà des coordonnées !');
      return;
    }

    showToast(`📍 Géocodage de ${stores.length} commerce(s)...`);
    let success = 0, failed = 0;

    for (const store of stores) {
      if (!store.address) { failed++; continue; }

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

window.loadAdminPayroll = async function () {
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

window.saveEarningsSettings = async function (event) {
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

window.processDriverPayout = async function (driverId, amount) {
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
    'pending': { label: '⏳ En attente', color: '#f59e0b' },
    'confirmed': { label: '✅ Confirmée', color: '#3b82f6' },
    'searching_driver': { label: '🔍 Recherche livreur', color: '#8b5cf6' },
    'preparing': { label: '🔥 En préparation', color: '#3b82f6' },
    'driver_assigned': { label: '🚗 Livreur assigné', color: '#8b5cf6' },
    'picked_up': { label: '📦 Récupérée', color: '#8b5cf6' },
    'delivered': { label: '✅ Livrée', color: '#10b981' },
    'completed': { label: '✅ Terminée', color: '#10b981' },
    'cancelled': { label: '❌ Annulée', color: '#ef4444' }
  };
  return statuses[status] || { label: '❓ Inconnu', color: '#6b7280' };
}

// ==========================================
// 🏷️ ORDER TYPE META
// ==========================================
const ORDER_TYPE_META = {
  standard: { label: 'Standard', icon: '📦', color: '#3b82f6', desc: 'Commande plateforme par défaut' },
  scheduled: { label: 'Planifiée', icon: '🗓️', color: '#8b5cf6', desc: 'Livraison programmée' },
  subscription: { label: 'Abonnement', icon: '🔁', color: '#10b981', desc: 'Livraison récurrente' },
  on_demand: { label: 'À la demande', icon: '⚡', color: '#f59e0b', desc: 'Course immédiate' },
  pickup: { label: 'Retrait comptoir', icon: '🏬', color: '#0ea5e9', desc: 'Sans livraison' }
};
function getOrderTypeMeta(type) {
  const k = (type || 'standard');
  return ORDER_TYPE_META[k] || { label: k, icon: '🏷️', color: '#6b7280', desc: 'Type personnalisé' };
}

// ==========================================
// 🌲 REAL RURALGO LOGO (inline SVG, id-namespaced)
// ==========================================
// innerColor: navy on light bg (invoice), white on dark bg (header chip)
function rgLogo(suffix, w, h, innerColor = '#0a1929') {
  const og = 'rg-og-' + suffix;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="18 13 48 66" aria-label="RuralGo">
    <defs>
      <linearGradient id="${og}" x1="0" y1="16" x2="0" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#f5a623"/>
        <stop offset="1" stop-color="#f7ab24"/>
      </linearGradient>
    </defs>
    <g fill="url(#${og})" fill-rule="evenodd">
      <path d="M48.88,63.70C48.73,63.53 48.56,63.20 48.51,62.98C48.45,62.69 48.32,62.51 48.08,62.40C47.62,62.17 47.55,61.95 47.39,60.12C47.24,58.43 47.23,56.72 47.36,54.91C47.43,53.88 47.47,53.73 47.79,53.40C48.06,53.11 48.18,52.81 48.33,51.99C48.43,51.41 48.63,50.72 48.77,50.46C48.90,50.20 49.07,49.67 49.13,49.28C49.23,48.69 49.33,48.50 49.74,48.12C50.09,47.80 50.25,47.54 50.31,47.18C50.56,45.66 51.14,44.21 51.96,43.05C52.26,42.63 52.50,42.21 52.50,42.13C52.50,42.05 52.64,41.68 52.81,41.30C53.57,39.65 53.74,37.09 53.27,34.60C53.04,33.37 52.54,31.95 52.18,31.50C52.10,31.40 51.99,31.18 51.94,31.03C51.89,30.87 51.58,30.43 51.25,30.05C50.91,29.67 50.60,29.19 50.56,28.98C50.51,28.78 50.33,28.52 50.15,28.41C49.80,28.19 49.15,27.68 48.62,27.20C48.32,26.92 45.62,25.97 44.72,25.82C43.22,25.57 41.64,25.52 40.38,25.70C39.65,25.80 38.87,25.94 38.64,26.02C37.76,26.30 36.41,27.03 35.38,27.75C34.80,28.16 34.20,28.50 34.05,28.50C33.74,28.50 33.57,28.67 33.43,29.12C33.38,29.30 33.04,29.77 32.67,30.19C32.30,30.60 32.00,31.02 32.00,31.13C32.00,31.24 31.95,31.38 31.88,31.44C31.74,31.59 30.95,33.72 30.75,34.50C30.54,35.28 30.54,38.72 30.74,39.94C31.01,41.63 31.59,43.23 32.14,43.86C32.43,44.19 32.69,44.65 32.77,44.97C32.85,45.28 33.09,45.79 33.31,46.11C33.62,46.56 33.74,46.88 33.80,47.51C33.94,48.81 33.61,49.41 31.80,51.15C31.00,51.93 30.12,52.86 29.85,53.22C29.59,53.58 29.18,54.06 28.95,54.29C28.72,54.52 28.46,54.83 28.38,54.98C28.19,55.34 27.82,55.32 27.65,54.94C27.57,54.77 27.34,54.55 27.14,54.45C26.65,54.19 24.97,51.75 24.79,51.03C24.64,50.39 24.24,49.58 24.00,49.41C23.72,49.22 23.43,48.48 23.20,47.38C23.11,46.93 22.88,46.31 22.70,46.00C22.52,45.69 22.38,45.28 22.38,45.09C22.38,44.89 22.21,44.33 22.01,43.84C21.47,42.51 21.41,42.23 21.18,40.31C20.80,37.18 21.10,33.15 21.80,31.69C22.28,30.70 22.75,29.42 22.75,29.10C22.75,28.56 23.70,26.78 24.09,26.58C24.36,26.44 24.55,26.16 24.82,25.49C25.10,24.78 25.31,24.48 25.82,24.04C26.25,23.66 26.51,23.32 26.61,23.00C26.72,22.62 26.95,22.37 27.67,21.83C28.18,21.45 28.62,21.06 28.66,20.96C28.76,20.71 31.47,18.91 32.67,18.29C33.26,17.99 34.03,17.71 34.50,17.63C34.95,17.55 35.66,17.31 36.09,17.11C36.51,16.91 37.08,16.67 37.36,16.57C38.16,16.29 40.15,16.10 42.56,16.08C45.01,16.06 46.08,16.22 47.31,16.80C47.66,16.97 48.39,17.22 48.94,17.37C49.94,17.64 51.61,18.41 52.31,18.93C52.52,19.08 52.87,19.28 53.10,19.37C53.72,19.62 55.14,20.71 55.39,21.13C55.52,21.33 55.77,21.53 55.96,21.58C56.46,21.69 57.09,22.33 57.32,22.95C57.46,23.31 57.64,23.53 57.88,23.63C58.32,23.81 59.13,24.84 59.56,25.76C59.74,26.13 60.06,26.72 60.27,27.06C60.94,28.14 61.14,28.53 61.69,29.81C62.34,31.35 62.31,31.25 62.65,33.00C62.90,34.24 62.93,34.80 62.92,37.06C62.90,40.46 62.66,42.21 62.05,43.46C61.81,43.95 61.57,44.63 61.51,44.96C61.45,45.29 61.29,45.83 61.14,46.17C61.00,46.50 60.88,46.85 60.88,46.94C60.88,47.20 60.24,48.50 60.11,48.50C59.98,48.50 59.53,49.41 59.12,50.49C58.91,51.03 58.59,51.53 58.16,52.01C57.80,52.40 57.50,52.79 57.50,52.87C57.50,52.95 57.34,53.37 57.14,53.79C56.95,54.22 56.74,54.70 56.69,54.88C56.64,55.05 56.41,55.38 56.18,55.62C55.81,56.02 55.41,56.61 54.78,57.68C54.66,57.89 54.36,58.25 54.11,58.50C53.64,58.97 52.89,60.06 52.41,60.99C51.99,61.82 50.82,63.36 50.35,63.70C49.83,64.09 49.25,64.09 48.88,63.70Z"/>
    </g>
    <g fill="${innerColor}" fill-rule="evenodd">
      <path d="M41.07,76.35C40.96,76.19 40.88,76.02 40.88,75.96C40.88,75.82 40.08,74.54 39.47,73.71C39.21,73.36 39.00,73.01 39.00,72.93C39.00,72.86 38.81,72.57 38.59,72.30C38.36,72.03 38.02,71.56 37.83,71.25C37.64,70.94 37.18,70.24 36.81,69.70C36.43,69.16 36.12,68.60 36.12,68.47C36.12,68.34 36.27,67.93 36.44,67.57C36.62,67.20 36.84,66.45 36.93,65.91C37.12,64.87 37.46,63.66 37.65,63.42C37.71,63.34 37.86,62.92 37.99,62.48C38.11,62.04 38.36,61.40 38.53,61.06C38.70,60.72 38.91,60.14 39.00,59.77C39.08,59.41 39.28,58.96 39.44,58.77C39.60,58.58 39.85,58.13 39.98,57.77C40.12,57.41 40.37,56.93 40.53,56.71C40.70,56.49 40.90,56.12 40.98,55.88C41.06,55.63 41.29,55.18 41.50,54.88C41.71,54.57 41.87,54.20 41.87,54.06C41.88,53.68 42.23,53.17 43.37,51.94C43.94,51.32 44.83,50.31 45.36,49.69C46.79,48.01 48.24,46.63 49.33,45.90C50.35,45.21 50.66,45.14 50.73,45.59C50.78,45.93 50.01,47.28 49.40,47.91L48.95,48.37L48.86,49.31L48.77,50.25L48.33,51.16C48.08,51.65 47.79,52.44 47.69,52.91C47.59,53.37 47.38,53.99 47.24,54.27L46.98,54.78L46.81,56.48L46.64,58.19L46.76,60.12C46.95,63.16 47.03,63.54 48.01,65.72C48.34,66.45 48.32,66.63 47.84,67.25C47.62,67.55 47.24,68.09 47.00,68.45C46.76,68.81 46.25,69.52 45.86,70.02C45.48,70.53 45.09,71.08 45.00,71.25C44.91,71.42 44.67,71.79 44.47,72.06C43.75,73.05 43.23,73.92 42.09,75.99L41.75,76.62L41.50,76.62C41.37,76.62 41.18,76.50 41.07,76.35Z"/>
      <path d="M32.46,63.75C32.28,63.61 32.10,63.37 32.06,63.22C32.01,63.06 31.77,62.63 31.53,62.25C31.28,61.87 30.84,61.20 30.55,60.75C29.55,59.20 28.75,57.74 28.75,57.44C28.75,57.28 28.94,56.90 29.18,56.60C29.42,56.31 29.77,55.81 29.96,55.50C30.14,55.19 30.47,54.73 30.68,54.48C30.89,54.22 31.32,53.70 31.62,53.31C33.04,51.53 36.00,48.78 37.81,47.56C38.57,47.05 39.33,46.52 39.50,46.38C39.67,46.24 39.87,46.13 39.95,46.13C40.02,46.13 40.47,45.87 40.95,45.57C41.42,45.26 41.90,45.00 42.00,45.00C42.10,45.00 42.51,44.81 42.90,44.57C43.29,44.34 43.96,44.05 44.39,43.94C44.83,43.83 45.30,43.67 45.44,43.58C45.57,43.48 46.11,43.27 46.62,43.09C47.14,42.92 47.79,42.68 48.06,42.56C48.84,42.22 49.86,42.01 50.70,42.00L51.47,42.00L51.61,42.17C51.83,42.44 51.66,42.70 51.09,42.95C50.80,43.08 50.40,43.33 50.19,43.51C49.98,43.69 49.33,44.11 48.75,44.44C47.19,45.32 46.79,45.61 45.88,46.45C45.43,46.86 44.50,47.68 43.81,48.25C43.12,48.83 42.51,49.36 42.44,49.43C42.15,49.73 41.32,50.80 40.90,51.43C40.64,51.80 39.91,52.65 39.27,53.32C38.63,53.99 37.96,54.76 37.78,55.02L37.46,55.51L37.60,55.97L37.74,56.43L37.41,56.94C37.23,57.21 36.85,57.72 36.56,58.06C36.27,58.41 36.00,58.85 35.95,59.05C35.90,59.25 35.69,59.66 35.49,59.96C35.28,60.25 35.04,60.72 34.94,61.00C34.84,61.28 34.60,61.74 34.40,62.03C34.20,62.32 34.00,62.76 33.95,62.99C33.91,63.23 33.79,63.55 33.68,63.71L33.49,64.00L33.14,64.00C32.94,64.00 32.64,63.89 32.46,63.75Z"/>
    </g>
  </svg>`;
}

// ==========================================
// ⏱️ DURATION FORMATTER (for order logs)
// ==========================================
function formatDuration(ms) {
  if (!ms || ms < 0) return '0 s';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${s % 60} s`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}

// ==========================================
// 📜 ORDER LOGS (timeline + time breakdown)
// ==========================================
function buildOrderLogsHTML(order) {
  let history = Array.isArray(order.status_history) && order.status_history.length
    ? order.status_history
    : [{ status: order.status || 'pending', time: order.created_at, note: 'Créée' }];

  // Normalize + sort by time
  history = history
    .map(h => ({ ...h, _t: h.time ? new Date(h.time).getTime() : null }))
    .sort((a, b) => (a._t || 0) - (b._t || 0));

  const first = history[0]?._t;
  const last = history[history.length - 1]?._t;
  const totalMs = first && last ? last - first : 0;

  const rows = history.map((h, i) => {
    const meta = getAdminOrderStatusMeta(h.status);
    const ts = h._t ? new Date(h._t).toLocaleString('fr-CA', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit'
    }) : '—';
    const prev = i > 0 ? history[i - 1]._t : null;
    const elapsed = prev && h._t ? formatDuration(h._t - prev) : null;
    return `
      <div style="display:flex; gap:0.9rem; padding:0.75rem 0; border-bottom:1px solid #f3f4f6;">
        <div style="display:flex; flex-direction:column; align-items:center; flex-shrink:0;">
          <span style="width:12px; height:12px; border-radius:50%; background:${meta.color}; box-shadow:0 0 0 3px ${meta.color}22;"></span>
          ${i < history.length - 1 ? `<span style="flex:1; width:2px; background:#e5e7eb; margin-top:2px;"></span>` : ''}
        </div>
        <div style="flex:1; min-width:0;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <span style="font-weight:600; color:#0a1929; font-size:0.95rem;">${meta.label}</span>
            <span style="font-size:0.8rem; color:#6b7280;">${ts}</span>
          </div>
          <div style="display:flex; gap:0.5rem; align-items:center; margin-top:0.25rem; flex-wrap:wrap;">
            ${h.note ? `<span style="font-size:0.85rem; color:#4b5563; font-style:italic;">💬 ${h.note}</span>` : ''}
            ${elapsed ? `<span style="font-size:0.75rem; color:#0a1929; background:#f1f5f9; padding:2px 8px; border-radius:10px; font-weight:600;">⏱ +${elapsed}</span>` : ''}
          </div>
        </div>
      </div>`;
  }).join('');

  return `
    <div style="background:white; padding:1.5rem; border-radius:12px; border:1px solid #e5e7eb;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
        <h3 style="margin:0; color:#0a1929; font-size:1.2rem;">📜 Journal de la commande</h3>
        ${totalMs > 0 ? `<span style="font-size:0.85rem; color:#6b7280;">Durée totale : <strong style="color:#0a1929;">${formatDuration(totalMs)}</strong></span>` : ''}
      </div>
      ${rows}
    </div>`;
}

// ==========================================
// 🚀 INITIALISATION
// ==========================================

let adminRefreshInterval = null;

document.addEventListener('app:ready', () => {
  console.log('⚙️ [ADMIN] Module admin prêt');

  if (window.currentUser?.role === 'admin') {
    window.loadDriverStatusAdmin();

    if (adminRefreshInterval) clearInterval(adminRefreshInterval);
    adminRefreshInterval = setInterval(() => {
      const adminView = document.getElementById('view-admin');
      if (adminView && adminView.style.display !== 'none') {
        window.loadDriverStatusAdmin();
      }
    }, 30000);
  }
});

// ==========================================
// 🚀 EXPOSITION GLOBALE
// ==========================================
window.showAdminOrderDetailPage = window.showAdminOrderDetailPage;
window.generateClientInvoice = window.generateClientInvoice;
window.addSelectedToOrderDetailQueue = addSelectedToOrderDetailQueue;
window.removeDriverFromQueueDetail = removeDriverFromQueueDetail;
window.resetDeclinedDriverInQueue = resetDeclinedDriverInQueue;
window.selectAllOrderDetailDrivers = selectAllOrderDetailDrivers;
window.deselectAllOrderDetailDrivers = deselectAllOrderDetailDrivers;
window.autoQueueNearbyDrivers = window.autoQueueNearbyDrivers;

console.log("✅ [09-admin.js] Dashboard admin chargé !");