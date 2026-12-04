// ==========================================
// 🚗 FICHIER 08 : DASHBOARD LIVREUR
// ==========================================
// Version complète avec Order Ready, In Progress, History
// ==========================================

console.log("🔄 [08-driver.js] Chargement du dashboard livreur...");

// ==========================================
// 🛡️ HELPERS SÉCURISÉS
// ==========================================

function getStores() {
  return window.appData?.stores || window.stores || [];
}

function getOrders() {
  return window.appData?.orders || window.orders || [];
}

function getCurrentUser() {
  return window.currentUser;
}

// Variables globales
window.currentDriverHistory = [];
window.currentDriverFilter = 'all';

// ==========================================
// 🧭 NAVIGATION
// ==========================================

function hideAllDriverSections() {
  const view = document.getElementById('view-driver');
  if (!view) return;
  view.querySelectorAll('section[id]').forEach(s => {
    s.style.display = 'none';
  });
}

function showDriverDashboard() {
  console.log("🚗 [DRIVER] showDriverDashboard()");

  if (!getCurrentUser() || !getCurrentUser().id) {
    showToast("🔑 Veuillez vous connecter.");
    if (typeof openLoginModal === 'function') openLoginModal();
    return;
  }

  // Cacher toutes les vues
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const view = document.getElementById('view-driver');
  if (!view) return;
  view.style.display = 'block';
  view.classList.add('active');

  hideAllDriverSections();

  const dashboardSection = document.getElementById('driver-dashboard-section');
  if (dashboardSection) dashboardSection.style.display = 'block';

  window.loadDriverDashboard();
  window.setActiveNavItem('nav-driver', 0);
}

function showDriverHistory() {
  console.log("📜 [DRIVER] showDriverHistory()");

  if (!getCurrentUser() || !getCurrentUser().id) {
    showToast("🔑 Veuillez vous connecter.");
    if (typeof openLoginModal === 'function') openLoginModal();
    return;
  }

  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const view = document.getElementById('view-driver');
  if (!view) return;
  view.style.display = 'block';
  view.classList.add('active');

  hideAllDriverSections();

  const historySection = document.getElementById('driver-history-section');
  if (historySection) historySection.style.display = 'block';
  window.loadDriverHistory();
  window.setActiveNavItem('nav-driver', 1);
}

function showDriverOrderDetail(orderId) {
  console.log("📋 [DRIVER] showDriverOrderDetail:", orderId);

  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const view = document.getElementById('view-driver');
  if (!view) return;
  view.style.display = 'block';
  view.classList.add('active');

  hideAllDriverSections();

  const detailSection = document.getElementById('driver-order-detail-section');
  if (detailSection) detailSection.style.display = 'block';

  window.setActiveNavItem('nav-driver', 2);
  window.renderDriverOrderDetail(orderId);
}

// ==========================================
// 📊 DASHBOARD PRINCIPAL
// ==========================================

window.loadDriverDashboard = async function() {
  console.log("📊 [DRIVER] Chargement du dashboard...");

  try {
    // Charger les données
    await loadStoresFromDB(true);
    await loadOrdersFromDB(getCurrentUser().id, 'driver', true);

    const orders = getOrders().filter(o => String(o.driver_id) === String(getCurrentUser().id));

    // Mettre à jour le nom
    const nameEl = document.getElementById('driver-name');
    if (nameEl) nameEl.textContent = getCurrentUser().name || 'Livreur';

    // Calculer les stats du jour
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayOrders = orders.filter(o => {
      const orderDate = new Date(o.created_at);
      return orderDate >= today && ['delivered', 'completed'].includes(o.status);
    });

    const todayEarnings = todayOrders.reduce((sum, o) => 
      sum + (parseFloat(o.delivery_fee) || 0), 0
    );

    const totalDelivered = orders.filter(o => 
      ['delivered', 'completed'].includes(o.status)
    ).length;

    // Mettre à jour les stats
    const elDeliveries = document.getElementById('d-deliveries');
    if (elDeliveries) elDeliveries.textContent = todayOrders.length;

    const elEarnings = document.getElementById('d-earnings');
    if (elEarnings) elEarnings.textContent = `${todayEarnings.toFixed(2)} $`;

    const elTotal = document.getElementById('d-total');
    if (elTotal) elTotal.textContent = totalDelivered;

    // Séparer les commandes par statut
    const available = orders.filter(o => o.status === 'pending');
    const ready = orders.filter(o => ['driver_assigned', 'ready_for_pickup'].includes(o.status));
    const active = orders.filter(o => ['picked_up', 'driver_to_client', 'delivering'].includes(o.status));

    // Afficher les sections
    window.renderAvailableOrders(available);
    window.renderReadyOrders(ready);
    window.renderActiveOrders(active);

    console.log("✅ [DRIVER] Dashboard chargé");

  } catch (error) {
    console.error("❌ [DRIVER] Erreur loadDriverDashboard:", error);
  }
};

// ==========================================
// 🟢 COMMANDES DISPONIBLES
// ==========================================

window.renderAvailableOrders = function(orders) {
  const container = document.getElementById('driver-available-orders');
  if (!container) return;

  const countEl = document.getElementById('available-count');
  if (countEl) countEl.textContent = orders.length;

  if (orders.length === 0) {
    container.innerHTML = `
      <div class="driver-empty-state">
        <div class="driver-empty-icon">📭</div>
        <h3>Aucune commande disponible</h3>
        <p>Les nouvelles commandes apparaîtront ici dès qu'elles seront confirmées par les commerces.</p>
        <button class="btn btn-primary" onclick="window.loadDriverDashboard()" style="margin-top:1rem;">
          🔄 Actualiser
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = orders.map(order => window.renderAvailableOrderCard(order)).join('');
};

window.renderAvailableOrderCard = function(order) {
  const store = getStores().find(s => String(s.id) === String(order.store_id));
  const storeName = store?.name || order.store_name || 'Commerce';
  const itemsCount = (order.items || []).reduce((sum, i) => sum + (parseInt(i.qty) || 1), 0);
  const distance = order.distance || '5.2';
  const earnings = order.delivery_fee || 8.50;

  return `
    <div class="available-order-card" data-order-id="${order.id}">
      <div class="available-order-header">
        <div>
          <h4 class="available-order-title">Commande #${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</h4>
          <p class="available-order-store">${storeName}</p>
        </div>
        <div class="available-order-earnings">+ ${parseFloat(earnings).toFixed(2)} $</div>
      </div>

      <div class="available-order-details">
        <div class="available-order-detail">
          <span class="icon">📦</span>
          <span><strong>${itemsCount}</strong> articles</span>
        </div>
        <div class="available-order-detail">
          <span class="icon">💰</span>
          <span>Total: <strong>${(order.total || 0).toFixed(2)} $</strong></span>
        </div>
        <div class="available-order-detail">
          <span class="icon">📍</span>
          <span>Distance: <strong>${distance} km</strong></span>
        </div>
        <div class="available-order-detail">
          <span class="icon">🚗</span>
          <span>Livraison: <strong>${parseFloat(earnings).toFixed(2)} $</strong></span>
        </div>
      </div>

      <div class="available-order-actions">
        <button class="btn btn-accept" onclick="window.acceptDriverOrder('${order.id}')">
          ✅ Accepter
        </button>
        <button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')">
          👁️ Détails
        </button>
      </div>
    </div>
  `;
};

window.acceptDriverOrder = async function(orderId) {
  if (!confirm('Voulez-vous accepter cette commande ?')) return;

  try {
    showToast('⏳ Acceptation en cours...');

    const { error } = await supabaseClient
      .from('orders')
      .update({
        driver_id: getCurrentUser().id,
        status: 'driver_assigned',
        status_history: [{ 
          status: 'driver_assigned', 
          time: new Date().toISOString(), 
          note: 'Acceptée par le livreur' 
        }]
      })
      .eq('id', orderId);

    if (error) throw error;

    showToast('✅ Commande acceptée !');
    window.loadDriverDashboard();

  } catch (error) {
    console.error('❌ Erreur acceptDriverOrder:', error);
    showToast('❌ Erreur : ' + error.message);
  }
};

// ==========================================
// 🟡 COMMANDES PRÊTES À RÉCUPÉRER
// ==========================================

window.renderReadyOrders = function(orders) {
  const container = document.getElementById('driver-ready-orders');
  if (!container) return;

  const countEl = document.getElementById('ready-count');
  if (countEl) countEl.textContent = orders.length;

  if (orders.length === 0) {
    container.innerHTML = `
      <div class="driver-empty-state">
        <div class="driver-empty-icon">⏳</div>
        <h3>Aucune commande prête</h3>
        <p>Les commandes préparées par les commerces apparaîtront ici.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = orders.map(order => window.renderReadyOrderCard(order)).join('');
};

window.renderReadyOrderCard = function(order) {
  const store = getStores().find(s => String(s.id) === String(order.store_id));
  const storeName = store?.name || order.store_name || 'Commerce';
  const storeAddress = store?.address || order.store_address || 'Adresse non fournie';
  const itemsCount = (order.items || []).reduce((sum, i) => sum + (parseInt(i.qty) || 1), 0);
  const earnings = order.delivery_fee || 8.50;

  return `
    <div class="ready-order-card" data-order-id="${order.id}">
      <div class="ready-order-header">
        <div>
          <h4 class="ready-order-title">Commande #${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</h4>
          <p class="ready-order-store">${storeName}</p>
        </div>
        <span class="ready-order-badge">🟡 Prête</span>
      </div>

      <div class="ready-order-details">
        <div class="ready-order-detail">
          <span class="icon">📦</span>
          <span><strong>${itemsCount}</strong> articles</span>
        </div>
        <div class="ready-order-detail">
          <span class="icon">💰</span>
          <span>Gains: <strong>${parseFloat(earnings).toFixed(2)} $</strong></span>
        </div>
        <div class="ready-order-detail" style="grid-column: 1/-1;">
          <span class="icon">📍</span>
          <span>${storeAddress}</span>
        </div>
      </div>

      <div class="ready-order-actions">
        <button class="btn btn-navigate" onclick="window.navigateDriverToStore('${order.id}')">
          🧭 Naviguer
        </button>
        <button class="btn btn-pickup" onclick="window.pickupDriverOrder('${order.id}')">
          📦 Récupérer
        </button>
        <button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')">
          👁️ Détails
        </button>
      </div>
    </div>
  `;
};

window.pickupDriverOrder = async function(orderId) {
  if (!confirm('Confirmez-vous la récupération de cette commande ?')) return;

  try {
    showToast('⏳ Récupération en cours...');

    const { error } = await supabaseClient
      .from('orders')
      .update({
        status: 'picked_up',
        status_history: [{ 
          status: 'picked_up', 
          time: new Date().toISOString(), 
          note: 'Récupérée par le livreur' 
        }]
      })
      .eq('id', orderId);

    if (error) throw error;

    showToast('✅ Commande récupérée !');
    window.loadDriverDashboard();

  } catch (error) {
    console.error('❌ Erreur pickupDriverOrder:', error);
    showToast('❌ Erreur : ' + error.message);
  }
};

window.navigateDriverToStore = function(orderId) {
  const order = getOrders().find(o => String(o.id) === String(orderId));
  if (!order) return;

  const store = getStores().find(s => String(s.id) === String(order.store_id));
  const address = store?.address || order.store_address;

  if (!address) {
    showToast('❌ Adresse du commerce non disponible');
    return;
  }

  const encodedAddress = encodeURIComponent(address);
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodedAddress}`;
  window.open(url, '_blank');
};

// ==========================================
// 🔵 LIVRAISON EN COURS
// ==========================================

window.renderActiveOrders = function(orders) {
  const container = document.getElementById('driver-active-orders');
  if (!container) return;

  const countEl = document.getElementById('active-count');
  if (countEl) countEl.textContent = orders.length;

  if (orders.length === 0) {
    container.innerHTML = `
      <div class="driver-empty-state">
        <div class="driver-empty-icon">🚗</div>
        <h3>Aucune livraison en cours</h3>
        <p>Récupérez une commande prête pour commencer une livraison.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = orders.map(order => window.renderActiveOrderCard(order)).join('');
};

window.renderActiveOrderCard = function(order) {
  const clientName = order.client_name || 'Client';
  const clientAddress = order.client_address || 'Adresse non fournie';
  const clientPhone = order.client_phone || 'Non spécifié';
  const earnings = order.delivery_fee || 8.50;

  return `
    <div class="active-delivery-card" data-order-id="${order.id}">
      <div class="active-delivery-header">
        <h3 class="active-delivery-title">Commande #${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</h3>
        <span class="active-delivery-status">🔵 En cours</span>
      </div>

      <div class="active-delivery-customer">
        <div class="active-delivery-customer-info">
          <span class="icon">👤</span>
          <strong>${clientName}</strong>
        </div>
        <div class="active-delivery-customer-info">
          <span class="icon">📍</span>
          <span>${clientAddress}</span>
        </div>
        <div class="active-delivery-customer-info">
          <span class="icon">📞</span>
          <a href="tel:${clientPhone}">${clientPhone}</a>
        </div>
        <div class="active-delivery-customer-info">
          <span class="icon">💰</span>
          <span>Gains: <strong>${parseFloat(earnings).toFixed(2)} $</strong></span>
        </div>
      </div>

      <div class="active-delivery-actions">
        <button class="btn btn-navigate" onclick="window.navigateDriverToClient('${order.id}')">
          🧭 Naviguer vers le client
        </button>
        <button class="btn btn-delivered" onclick="window.deliverDriverOrder('${order.id}')">
          ✅ Marquer livrée
        </button>
        <button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')">
          👁️ Détails
        </button>
      </div>
    </div>
  `;
};

window.navigateDriverToClient = function(orderId) {
  const order = getOrders().find(o => String(o.id) === String(orderId));
  if (!order || !order.client_address) {
    showToast('❌ Adresse client non disponible');
    return;
  }

  const encodedAddress = encodeURIComponent(order.client_address);
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodedAddress}`;
  window.open(url, '_blank');
};

window.deliverDriverOrder = async function(orderId) {
  if (!confirm('Confirmez-vous la livraison de cette commande ?')) return;

  try {
    showToast('⏳ Livraison en cours...');

    const { error } = await supabaseClient
      .from('orders')
      .update({
        status: 'delivered',
        delivered_at: new Date().toISOString(),
        status_history: [{ 
          status: 'delivered', 
          time: new Date().toISOString(), 
          note: 'Livrée au client' 
        }]
      })
      .eq('id', orderId);

    if (error) throw error;

    showToast('✅ Commande livrée !');
    window.loadDriverDashboard();

  } catch (error) {
    console.error('❌ Erreur deliverDriverOrder:', error);
    showToast('❌ Erreur : ' + error.message);
  }
};

// ==========================================
// 📋 DÉTAIL COMMANDE
// ==========================================

window.renderDriverOrderDetail = function(orderId) {
  const order = getOrders().find(o => String(o.id) === String(orderId));
  if (!order) {
    showToast('❌ Commande introuvable');
    showDriverDashboard();
    return;
  }

  const container = document.getElementById('driver-order-detail-content');
  if (!container) return;

  const store = getStores().find(s => String(s.id) === String(order.store_id));
  const items = order.items || [];
  const date = new Date(order.created_at).toLocaleString('fr-CA');

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:1.5rem;">
      <div class="page-header-info">
        <h2 class="page-title">Commande #${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</h2>
        <p class="page-subtitle">${date}</p>
      </div>
      <span class="badge" style="background:#3b82f6; color:white; padding:6px 14px; border-radius:20px; font-weight:bold;">
        ${order.status}
      </span>
    </div>

    <div class="page-body" style="margin-bottom:1.5rem;">
      <h3 style="color:#0a1929; margin-bottom:1rem;">🏪 Commerce</h3>
      <div style="background:#f9fafb; padding:1rem; border-radius:8px;">
        <div style="font-size:1.1rem; font-weight:bold; color:#0a1929;">${store?.name || order.store_name || 'Commerce'}</div>
        <div style="color:#6b7280; margin-top:0.5rem;">📍 ${store?.address || order.store_address || 'Adresse non fournie'}</div>
        <div style="color:#6b7280; margin-top:0.25rem;">📞 ${store?.phone || 'Non spécifié'}</div>
      </div>
    </div>

    <div class="page-body" style="margin-bottom:1.5rem;">
      <h3 style="color:#0a1929; margin-bottom:1rem;">👤 Client</h3>
      <div style="background:#eff6ff; padding:1rem; border-radius:8px;">
        <div style="font-size:1.1rem; font-weight:bold; color:#0a1929;">${order.client_name || 'Client'}</div>
        <div style="color:#6b7280; margin-top:0.5rem;">📍 ${order.client_address || 'Adresse non fournie'}</div>
        <div style="color:#6b7280; margin-top:0.25rem;">📞 ${order.client_phone || 'Non spécifié'}</div>
      </div>
    </div>

    <div class="page-body" style="margin-bottom:1.5rem;">
      <h3 style="color:#0a1929; margin-bottom:1rem;">🛒 Articles (${items.length})</h3>
      ${items.map(item => `
        <div style="display:flex; align-items:center; gap:1rem; padding:0.8rem; border-bottom:1px solid #eee;">
          <div style="font-size:2rem;">${item.icon || '📦'}</div>
          <div style="flex:1;">
            <strong>${item.name || 'Produit'}</strong>
            <br><span style="color:#666; font-size:0.85rem;">Qté: ${item.qty || 1} × ${(item.price || 0).toFixed(2)}$</span>
            ${item.remarque ? `<br><em style="color:#92400e; font-size:0.85rem;">💬 ${item.remarque}</em>` : ''}
          </div>
          <strong style="color:#0a1929;">${((item.price || 0) * (item.qty || 1)).toFixed(2)} $</strong>
        </div>
      `).join('') || '<p style="color:#6b7280;">Aucun article</p>'}
    </div>

    <div class="page-body" style="margin-bottom:1.5rem;">
      <h3 style="color:#0a1929; margin-bottom:1rem;">💰 Rémunération</h3>
      <div style="display:grid; gap:0.5rem;">
        <div style="display:flex; justify-content:space-between; padding:0.5rem 0; border-bottom:1px solid #eee;">
          <span>Total commande</span>
          <strong>${(order.total || 0).toFixed(2)} $</strong>
        </div>
        <div style="display:flex; justify-content:space-between; padding:0.75rem 0; font-size:1.2rem; font-weight:bold; color:#10b981;">
          <span>Vos gains</span>
          <span>${(order.delivery_fee || 0).toFixed(2)} $</span>
        </div>
      </div>
    </div>

    <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
      <button class="btn btn-primary" style="flex:1;" onclick="window.navigateDriverToClient('${order.id}')">
        🧭 Naviguer
      </button>
      ${order.status === 'picked_up' || order.status === 'driver_to_client' ? `
        <button class="btn btn-success" style="flex:1;" onclick="window.deliverDriverOrder('${order.id}')">
          ✅ Marquer livrée
        </button>
      ` : ''}
    </div>
  `;
};

// ==========================================
// 📜 HISTORIQUE
// ==========================================

window.loadDriverHistory = async function() {
  const container = document.getElementById('driver-history-list');
  if (!container) return;

  container.innerHTML = `
    <div class="driver-empty-state">
      <div class="driver-empty-icon">⏳</div>
      <h3>Chargement...</h3>
      <p>Récupération de votre historique</p>
    </div>
  `;

  try {
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select('*')
      .eq('driver_id', getCurrentUser().id)
      .in('status', ['delivered', 'completed', 'cancelled'])
      .order('created_at', { ascending: false });

    if (error) throw error;

    window.currentDriverHistory = orders || [];

    // Stats historique
    const totalDelivered = window.currentDriverHistory.filter(o => 
      ['delivered', 'completed'].includes(o.status)
    ).length;

    const totalEarnings = window.currentDriverHistory
      .filter(o => ['delivered', 'completed'].includes(o.status))
      .reduce((sum, o) => sum + (parseFloat(o.delivery_fee) || 0), 0);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthCount = window.currentDriverHistory.filter(o => 
      new Date(o.created_at) >= startOfMonth && ['delivered', 'completed'].includes(o.status)
    ).length;

    const elHistoryTotal = document.getElementById('d-history-total');
    if (elHistoryTotal) elHistoryTotal.textContent = totalDelivered;

    const elHistoryEarnings = document.getElementById('d-history-earnings');
    if (elHistoryEarnings) elHistoryEarnings.textContent = `${totalEarnings.toFixed(2)} $`;

    const elHistoryMonth = document.getElementById('d-history-month');
    if (elHistoryMonth) elHistoryMonth.textContent = monthCount;

    window.updateDriverHistoryCounts();
    window.applyDriverHistoryFilter();

  } catch (error) {
    console.error("❌ [DRIVER] Erreur loadDriverHistory:", error);
    container.innerHTML = `
      <div class="driver-empty-state">
        <div class="driver-empty-icon">❌</div>
        <h3>Erreur de chargement</h3>
        <p>${error.message}</p>
        <button class="btn btn-primary" onclick="window.loadDriverHistory()" style="margin-top:1rem;">
          🔄 Réessayer
        </button>
      </div>
    `;
  }
};

window.updateDriverHistoryCounts = function() {
  const counts = {
    all: window.currentDriverHistory.length,
    delivered: window.currentDriverHistory.filter(o => 
      ['delivered', 'completed'].includes(o.status)
    ).length,
    cancelled: window.currentDriverHistory.filter(o => 
      o.status === 'cancelled'
    ).length
  };

  const map = {
    'history-count-all': counts.all,
    'history-count-delivered': counts.delivered,
    'history-count-cancelled': counts.cancelled
  };

  Object.entries(map).forEach(([id, count]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = count;
  });
};

window.applyDriverHistoryFilter = function() {
  const container = document.getElementById('driver-history-list');
  if (!container) return;

  const searchTerm = (document.getElementById('history-search')?.value || '').toLowerCase().trim();

  let filtered = window.currentDriverHistory;

  if (window.currentDriverFilter !== 'all') {
    if (window.currentDriverFilter === 'delivered') {
      filtered = filtered.filter(o => ['delivered', 'completed'].includes(o.status));
    } else if (window.currentDriverFilter === 'cancelled') {
      filtered = filtered.filter(o => o.status === 'cancelled');
    }
  }

  if (searchTerm) {
    filtered = filtered.filter(order => {
      const orderNum = String(order.order_number || order.id || '').toLowerCase();
      const storeName = String(order.store_name || '').toLowerCase();
      return orderNum.includes(searchTerm) || storeName.includes(searchTerm);
    });
  }

  if (window.currentDriverHistory.length === 0) {
    container.innerHTML = `
      <div class="driver-empty-state">
        <div class="driver-empty-icon">📭</div>
        <h3>Aucun historique</h3>
        <p>Vos livraisons passées apparaîtront ici.</p>
      </div>
    `;
  } else if (filtered.length === 0 && searchTerm) {
    container.innerHTML = `
      <div class="driver-empty-state">
        <div class="driver-empty-icon">🔍</div>
        <h3>Aucun résultat</h3>
        <p>Aucune commande ne correspond à "<strong>${searchTerm}</strong>"</p>
        <button class="btn btn-outline" onclick="window.resetDriverHistoryFilters()" style="margin-top:1rem;">
          ↩️ Réinitialiser
        </button>
      </div>
    `;
  } else if (filtered.length === 0) {
    container.innerHTML = `
      <div class="driver-empty-state">
        <div class="driver-empty-icon">📭</div>
        <h3>Aucune commande dans ce filtre</h3>
        <button class="btn btn-outline" onclick="window.filterDriverHistory('all')" style="margin-top:1rem;">
          ↩️ Voir toutes
        </button>
      </div>
    `;
  } else {
    container.innerHTML = filtered.map(order => window.renderHistoryOrderCard(order)).join('');
  }
};

window.filterDriverHistory = function(filter) {
  console.log("🔍 [DRIVER] Filtre historique:", filter);
  window.currentDriverFilter = filter;

  const tabs = document.querySelectorAll('#history-tabs .history-tab');
  tabs.forEach(tab => {
    tab.classList.remove('active');
    if (tab.getAttribute('data-filter') === filter) {
      tab.classList.add('active');
    }
  });

  window.applyDriverHistoryFilter();
};

window.searchDriverHistory = function() {
  window.applyDriverHistoryFilter();
};

window.resetDriverHistoryFilters = function() {
  window.filterDriverHistory('all');
  const searchInput = document.getElementById('history-search');
  if (searchInput) searchInput.value = '';
};

window.renderHistoryOrderCard = function(order) {
  const isDelivered = ['delivered', 'completed'].includes(order.status);
  const statusClass = isDelivered ? 'delivered' : 'cancelled';
  const statusLabel = isDelivered ? '✅ Livrée' : '❌ Annulée';
  const earnings = isDelivered ? (order.delivery_fee || 0) : 0;
  const date = new Date(order.created_at).toLocaleDateString('fr-CA', {
    year: 'numeric', month: 'short', day: 'numeric'
  });

  return `
    <div class="history-order-card" data-order-id="${order.id}" onclick="showDriverOrderDetail('${order.id}')">
      <div class="history-order-info">
        <h4 class="history-order-title">Commande #${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</h4>
        <p class="history-order-meta">${order.store_name || 'Commerce'} • ${date}</p>
      </div>
      <span class="history-order-status ${statusClass}">${statusLabel}</span>
      <div class="history-order-earnings">+ ${parseFloat(earnings).toFixed(2)} $</div>
    </div>
  `;
};

window.exportDriverHistory = function() {
  if (window.currentDriverHistory.length === 0) {
    showToast('⚠️ Aucun historique à exporter');
    return;
  }

  const headers = ['Numéro', 'Date', 'Commerce', 'Client', 'Total', 'Frais livraison', 'Statut'];
  const rows = window.currentDriverHistory.map(order => {
    const isDelivered = ['delivered', 'completed'].includes(order.status);
    return [
      order.order_number || String(order.id).slice(0, 8),
      new Date(order.created_at).toLocaleDateString('fr-CA'),
      `"${(order.store_name || '').replace(/"/g, '""')}"`,
      `"${(order.client_name || '').replace(/"/g, '""')}"`,
      (order.total || 0).toFixed(2),
      (order.delivery_fee || 0).toFixed(2),
      isDelivered ? 'Livrée' : 'Annulée'
    ].join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `historique_livreur_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  showToast(`📥 ${window.currentDriverHistory.length} commandes exportées`);
};

// ==========================================
// 🚀 INITIALISATION
// ==========================================
document.addEventListener('app:ready', () => {
  console.log('🚗 [DRIVER] Module livreur prêt');
});

console.log("✅ [08-driver.js] Dashboard livreur chargé !");