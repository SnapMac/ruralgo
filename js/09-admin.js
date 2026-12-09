// ==========================================
// ⚙️ FICHIER 09 : DASHBOARD ADMIN
// ==========================================
// Version complète avec Design System
// ==========================================

console.log("🔄 [09-admin.js] Chargement du dashboard admin...");


// ==========================================
// 🧭 NAVIGATION ADMIN (depuis le header)
// ==========================================
// Ces fonctions suivent le même pattern que
// showClientStores(), showStoreOrders(), etc.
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

/**
 * Helper interne pour naviguer vers une section admin
 * (évite la duplication de code)
 */
function _navigateToAdminSection(tabName, sectionId) {
  // 1. Cacher toutes les vues
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  // 2. Afficher la vue admin
  const adminView = document.getElementById('view-admin');
  if (!adminView) {
    console.error("❌ [ADMIN] Vue 'view-admin' introuvable");
    return;
  }
  adminView.style.display = 'block';
  adminView.classList.add('active');

  // 3. Cacher toutes les sections admin
  adminView.querySelectorAll('section[id]').forEach(s => s.style.display = 'none');

  // 4. Afficher la section demandée
  const section = document.getElementById(sectionId);
  if (section) {
    section.style.display = 'block';
  } else {
    console.warn(`⚠️ [ADMIN] Section '${sectionId}' introuvable`);
  }

  // 5. Mettre à jour les tabs dans la sidebar (si elle existe)
  document.querySelectorAll('.admin-side li').forEach(li => {
    li.classList.remove('active');
    if (li.getAttribute('data-tab') === tabName) {
      li.classList.add('active');
    }
  });

  // 6. Scroll to top
  window.scrollTo({ top: 0, behavior: 'smooth' });
}



// ==========================================
// 🧭 NAVIGATION ADMIN
// ==========================================

function adminTab(tabName, btnElement) {
  console.log("📑 [ADMIN] Onglet demandé:", tabName);

  if (!window.currentUser || window.currentUser.role !== 'admin') {
    showToast("⚠️ Accès réservé aux administrateurs.");
    return;
  }

  // Cacher toutes les vues
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const adminView = document.getElementById('view-admin');
  if (!adminView) return;
  adminView.style.display = 'block';
  adminView.classList.add('active');

  // Cacher toutes les sections
  adminView.querySelectorAll('section[id]').forEach(s => s.style.display = 'none');

  // Mettre à jour les tabs actifs
  if (btnElement) {
    btnElement.closest('.inventory-tabs')?.querySelectorAll('.inventory-tab').forEach(t => t.classList.remove('active'));
    btnElement.classList.add('active');
  }

  // Afficher la section correspondante
  const sectionMap = {
    'dashboard': 'admin-dashboard-section',
    'orders': 'admin-orders-section',
    'stores': 'admin-stores-section',
    'pending-stores': 'admin-pending-stores-section',
    'clients': 'admin-clients-section',
    'drivers': 'admin-drivers-section',
    'settings': 'admin-settings-section'
  };

  const sectionId = sectionMap[tabName];
  const section = document.getElementById(sectionId);
  if (section) {
    section.style.display = 'block';
  }

  // Charger les données
  switch (tabName) {
    case 'dashboard':
      loadAdminDashboard();
      break;
    case 'orders':
      loadAdminOrders();
      break;
    case 'stores':
      loadAdminStores();
      break;
    case 'pending-stores':
      loadAdminPendingStores();
      break;
    case 'clients':
      loadAdminClients();
      break;
    case 'drivers':
      loadAdminDrivers();
      break;
    case 'settings':
      loadAdminSettings();
      break;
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
    const products = window.appData.products || [];
    const orders = window.appData.orders || [];
    const profiles = window.appData.profiles || [];

    // Calculer les stats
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

    // Mettre à jour les stats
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

    // Charger les commandes récentes
    renderAdminRecentOrders(orders.slice(0, 5));

    // Charger les commerces en attente
    renderAdminPendingStores(pendingStores.slice(0, 3));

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

  if (stores.length === 0) {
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
    in_progress: currentAdminOrders.filter(o => ['confirmed', 'preparing', 'driver_assigned', 'picked_up'].includes(o.status)).length,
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
      filtered = filtered.filter(o => ['confirmed', 'preparing', 'driver_assigned', 'picked_up'].includes(o.status));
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

    // Stats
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
// 🛠️ HELPERS
// ==========================================

function getAdminOrderStatusMeta(status) {
  const statuses = {
    'pending':          { label: '⏳ En attente',     color: '#f59e0b' },
    'confirmed':        { label: '✅ Confirmée',      color: '#3b82f6' },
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

document.addEventListener('app:ready', () => {
  console.log('⚙️ [ADMIN] Module admin prêt');
});

console.log("✅ [09-admin.js] Dashboard admin chargé !");