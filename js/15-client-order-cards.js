// ==========================================
// 📦 FICHIER 15 : COMMANDES CLIENT — SEARCH / FILTER / GROUP / PAGINATE
// ==========================================
// Remplace le rendu des commandes client par une version enrichie :
//   - Recherche (numéro, commerce, adresse, articles)
//   - Filtres (statut, commerce, période)
//   - Regroupement (aucun / par statut / par commerce / par mois)
//   - Pagination (10 par page)
// ==========================================

(function () {
  'use strict';

  // ==========================================
  // ⚙️ STATE (état de la page commandes)
  // ==========================================
  const state = {
    allOrders: [],          // toutes les commandes chargées (client-side)
    filtered: [],           // après recherche + filtres
    grouped: {},            // après regroupement
    page: 1,
    pageSize: 10,
    search: '',
    statusFilter: 'all',
    storeFilter: 'all',
    dateFilter: 'all',      // all | week | month | year
    groupBy: 'none'         // none | status | store | month
  };

  // ==========================================
  // 🎨 STATUTS (alignés avec 06-client.js)
  // ==========================================
  function getClientOrderStatusMeta(status) {
    const map = {
      'pending':          { key: 'pending',   label: '⏳ En attente',        color: '#f59e0b' },
      'confirmed':        { key: 'active',    label: '✅ Confirmée',         color: '#3b82f6' },
      'searching_driver': { key: 'active',    label: '🔍 Recherche livreur', color: '#8b5cf6' },
      'driver_assigned':  { key: 'active',    label: '🚗 Livreur assigné',   color: '#8b5cf6' },
      'driver_to_store':  { key: 'active',    label: '🛣️ Vers commerce',     color: '#8b5cf6' },
      'at_store':         { key: 'active',    label: '🏪 Au commerce',       color: '#8b5cf6' },
      'picked_up':        { key: 'active',    label: '📦 Récupérée',         color: '#6366f1' },
      'driver_to_client': { key: 'active',    label: '🚗 En route',          color: '#10b981' },
      'delivered':        { key: 'completed', label: '✅ Livrée',            color: '#10b981' },
      'completed':        { key: 'completed', label: '✅ Terminée',          color: '#10b981' },
      'cancelled':        { key: 'cancelled', label: '❌ Annulée',           color: '#ef4444' }
    };
    return map[status] || { key: 'pending', label: '⏳ En attente', color: '#f59e0b' };
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatMonth(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('fr-CA', { year: 'numeric', month: 'long' });
  }

  function monthKey(dateStr) {
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function isInDateRange(dateStr, range) {
    const d = new Date(dateStr);
    const now = new Date();
    if (range === 'all') return true;
    if (range === 'week') {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return d >= weekAgo;
    }
    if (range === 'month') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    if (range === 'year') {
      return d.getFullYear() === now.getFullYear();
    }
    return true;
  }

  // ==========================================
  // 🔍 FILTRAGE + RECHERCHE
  // ==========================================
  function applyFilters() {
    const q = state.search.toLowerCase().trim();
    state.filtered = state.allOrders.filter(o => {
      // Filtre statut
      if (state.statusFilter !== 'all' && o.status !== state.statusFilter) return false;
      // Filtre commerce
      if (state.storeFilter !== 'all' && String(o.store_id) !== state.storeFilter) return false;
      // Filtre période
      if (!isInDateRange(o.createdAt, state.dateFilter)) return false;
      // Recherche textuelle
      if (q) {
        const hay = [
          o.orderNumber || '',
          o.storeName || '',
          o.clientAddress || '',
          (o.items || []).map(i => i.name || '').join(' ')
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    state.page = 1; // reset page on filter change
  }

  // ==========================================
  // 🗂️ REGROUPEMENT
  // ==========================================
  function applyGrouping() {
    state.grouped = {};
    if (state.groupBy === 'none') {
      state.grouped['__all__'] = state.filtered;
      return;
    }
    state.filtered.forEach(o => {
      let key = '';
      if (state.groupBy === 'status') {
        key = getClientOrderStatusMeta(o.status).label;
      } else if (state.groupBy === 'store') {
        key = o.storeName || 'Commerce inconnu';
      } else if (state.groupBy === 'month') {
        key = formatMonth(o.createdAt);
      }
      if (!state.grouped[key]) state.grouped[key] = [];
      state.grouped[key].push(o);
    });
  }

  // ==========================================
  // 🃏 RENDU D'UNE CARTE COMMANDE (safe, data-*)
  // ==========================================
  function renderClientOrderCard(order) {
    const status = getClientOrderStatusMeta(order.status);
    const orderId = String(order.id);
    const canCancel = ['pending', 'confirmed', 'searching_driver'].includes(order.status);

    let remarquesHTML = '';
    if (Array.isArray(order.items)) {
      order.items.forEach((item) => {
        if (item.remarque && String(item.remarque).trim() !== '') {
          remarquesHTML += `
            <div style="background:#fef3c7; padding:0.6rem 0.8rem; border-radius:6px; margin-top:0.5rem; border-left:4px solid #f5a623; font-size:0.9rem;">
              <strong>💬 ${escapeHtml(item.name || 'Produit')} :</strong>
              <span style="color:#92400e;">${escapeHtml(item.remarque)}</span>
            </div>`;
        }
      });
    }

    let actionsHTML = `
      <button class="btn-sm btn-gray order-action" data-action="view-detail" data-order-id="${escapeHtml(orderId)}">🔎 Détails</button>`;
    if (canCancel) {
      actionsHTML += `
      <button class="btn-sm btn-red order-action" data-action="cancel-order" data-order-id="${escapeHtml(orderId)}">❌ Annuler</button>`;
    }

    const itemsHTML = (order.items || []).map((item) => {
      const qty = parseInt(item.qty || 1, 10);
      const price = parseFloat(item.price || 0);
      const lineTotal = qty * price;
      return `<li>${qty} × ${escapeHtml(item.name || 'Produit')} <span style="color:#10b981; font-weight:bold;">(${lineTotal.toFixed(2)} $)</span></li>`;
    }).join('');

    const orderLabel = escapeHtml(order.orderNumber || orderId.slice(0, 8).toUpperCase());
    const dateLabel = escapeHtml(new Date(order.createdAt).toLocaleString('fr-CA'));
    const storeLabel = escapeHtml(order.storeName || 'Commerce');
    const addrLabel = escapeHtml(order.clientAddress || 'Adresse non spécifiée');

    return `
      <div class="order-card" data-status="${status.key}" data-order-id="${escapeHtml(orderId)}"
           style="background:white; padding:1.25rem; border-radius:10px; border:1px solid #e5e7eb; border-left:5px solid ${status.color}; box-shadow:0 2px 4px rgba(0,0,0,0.05); margin-bottom:1rem;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.75rem; flex-wrap:wrap; gap:0.5rem;">
          <div>
            <strong style="font-size:1.1rem; color:#0a1929;">Commande #${orderLabel}</strong>
            <span style="display:block; font-size:0.8rem; color:#6b7280; margin-top:2px;">${dateLabel}</span>
          </div>
          <span style="background:${status.color}; color:white; padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">${status.label}</span>
        </div>
        <div style="font-size:0.9rem; color:#4b5563; margin-bottom:0.75rem; padding:0.75rem; background:#f9fafb; border-radius:6px;">
          <strong style="color:#0a1929;">🏪 Commerce :</strong> ${storeLabel}<br>
          <strong style="color:#0a1929;">📍 Livraison :</strong> ${addrLabel}<br>
          <strong style="color:#0a1929;">🚗 Frais de livraison :</strong> ${(parseFloat(order.deliveryFee || 0)).toFixed(2)} $
        </div>
        <div style="margin-bottom:0.75rem;">
          <strong style="font-size:0.9rem; color:#0a1929;">🛒 Articles (${(order.items || []).length}) :</strong>
          <ul style="margin:0.5rem 0 0 1.2rem; padding:0; font-size:0.85rem; color:#4b5563;">${itemsHTML}</ul>
        </div>
        ${remarquesHTML}
        <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #e5e7eb; padding-top:0.75rem; flex-wrap:wrap; gap:0.5rem;">
          <span style="font-size:1.1rem; font-weight:bold; color:#0a1929;">💰 Total : ${(parseFloat(order.total || 0)).toFixed(2)} $</span>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">${actionsHTML}</div>
        </div>
      </div>`;
  }

  // ==========================================
  // 🧰 BARRE D'OUTILS (recherche + filtres + group)
  // ==========================================
  function renderToolbar() {
    // Liste des commerces uniques (pour le filtre)
    const stores = [...new Set(state.allOrders.map(o => o.storeName).filter(Boolean))];

    return `
      <div id="orders-toolbar" style="background:white; padding:1rem; border-radius:10px; border:1px solid #e5e7eb; margin-bottom:1rem; box-shadow:0 1px 2px rgba(0,0,0,0.04);">
        <div style="display:grid; grid-template-columns: 2fr 1fr 1fr 1fr 1fr; gap:0.75rem; align-items:end;">
          <div>
            <label style="display:block; font-size:0.75rem; color:#6b7280; margin-bottom:0.25rem; font-weight:600;">🔍 Rechercher</label>
            <input type="text" id="order-search" placeholder="N°, commerce, adresse, article..."
              value="${escapeHtml(state.search)}"
              style="width:100%; padding:0.5rem 0.75rem; border:1px solid #d1d5db; border-radius:6px; font-size:0.9rem;">
          </div>
          <div>
            <label style="display:block; font-size:0.75rem; color:#6b7280; margin-bottom:0.25rem; font-weight:600;">Statut</label>
            <select id="order-filter-status" style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:6px; font-size:0.9rem;">
              <option value="all" ${state.statusFilter === 'all' ? 'selected' : ''}>Tous</option>
              <option value="pending" ${state.statusFilter === 'pending' ? 'selected' : ''}>⏳ En attente</option>
              <option value="confirmed" ${state.statusFilter === 'confirmed' ? 'selected' : ''}>✅ Confirmée</option>
              <option value="searching_driver" ${state.statusFilter === 'searching_driver' ? 'selected' : ''}>🔍 Recherche livreur</option>
              <option value="driver_assigned" ${state.statusFilter === 'driver_assigned' ? 'selected' : ''}>🚗 Livreur assigné</option>
              <option value="driver_to_store" ${state.statusFilter === 'driver_to_store' ? 'selected' : ''}>🛣️ Vers commerce</option>
              <option value="at_store" ${state.statusFilter === 'at_store' ? 'selected' : ''}>🏪 Au commerce</option>
              <option value="picked_up" ${state.statusFilter === 'picked_up' ? 'selected' : ''}>📦 Récupérée</option>
              <option value="driver_to_client" ${state.statusFilter === 'driver_to_client' ? 'selected' : ''}>🚚 En route</option>
              <option value="delivered" ${state.statusFilter === 'delivered' ? 'selected' : ''}>✅ Livrée</option>
              <option value="completed" ${state.statusFilter === 'completed' ? 'selected' : ''}>✅ Terminée</option>
              <option value="cancelled" ${state.statusFilter === 'cancelled' ? 'selected' : ''}>❌ Annulée</option>
            </select>
          </div>
          <div>
            <label style="display:block; font-size:0.75rem; color:#6b7280; margin-bottom:0.25rem; font-weight:600;">Commerce</label>
            <select id="order-filter-store" style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:6px; font-size:0.9rem;">
              <option value="all" ${state.storeFilter === 'all' ? 'selected' : ''}>Tous</option>
              ${stores.map(s => `<option value="${escapeHtml(s)}" ${state.storeFilter === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="display:block; font-size:0.75rem; color:#6b7280; margin-bottom:0.25rem; font-weight:600;">Période</label>
            <select id="order-filter-date" style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:6px; font-size:0.9rem;">
              <option value="all" ${state.dateFilter === 'all' ? 'selected' : ''}>Tout</option>
              <option value="week" ${state.dateFilter === 'week' ? 'selected' : ''}>7 derniers jours</option>
              <option value="month" ${state.dateFilter === 'month' ? 'selected' : ''}>Ce mois</option>
              <option value="year" ${state.dateFilter === 'year' ? 'selected' : ''}>Cette année</option>
            </select>
          </div>
          <div>
            <label style="display:block; font-size:0.75rem; color:#6b7280; margin-bottom:0.25rem; font-weight:600;">Regrouper par</label>
            <select id="order-group-by" style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:6px; font-size:0.9rem;">
              <option value="none" ${state.groupBy === 'none' ? 'selected' : ''}>Aucun</option>
              <option value="status" ${state.groupBy === 'status' ? 'selected' : ''}>Statut</option>
              <option value="store" ${state.groupBy === 'store' ? 'selected' : ''}>Commerce</option>
              <option value="month" ${state.groupBy === 'month' ? 'selected' : ''}>Mois</option>
            </select>
          </div>
        </div>
        <div style="margin-top:0.75rem; display:flex; justify-content:space-between; align-items:center; font-size:0.85rem; color:#6b7280;">
          <span id="orders-result-count">—</span>
          <button id="order-reset-filters" class="btn-sm btn-gray" style="padding:0.35rem 0.75rem; font-size:0.8rem;">🔄 Réinitialiser</button>
        </div>
      </div>`;
  }

  // ==========================================
  // 📄 PAGINATION
  // ==========================================
  function renderPagination(totalItems) {
    const totalPages = Math.max(1, Math.ceil(totalItems / state.pageSize));
    if (totalPages <= 1) return '';
    const from = (state.page - 1) * state.pageSize + 1;
    const to = Math.min(state.page * state.pageSize, totalItems);

    return `
      <div id="orders-pagination" style="background:white; padding:0.75rem 1rem; border-radius:10px; border:1px solid #e5e7eb; margin-top:1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
        <span style="font-size:0.9rem; color:#6b7280;">Affichage ${from}–${to} sur ${totalItems}</span>
        <div style="display:flex; gap:0.5rem;">
          <button class="btn-sm btn-gray order-page-btn" data-page="prev" ${state.page === 1 ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>← Précédent</button>
          <span style="padding:0.35rem 0.75rem; font-size:0.9rem; font-weight:600; color:#0a1929;">Page ${state.page} / ${totalPages}</span>
          <button class="btn-sm btn-gray order-page-btn" data-page="next" ${state.page === totalPages ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>Suivant →</button>
        </div>
      </div>`;
  }

  // ==========================================
  // 📋 RENDU PRINCIPAL
  // ==========================================
  async function renderClientOrdersUnified() {
    const list = document.getElementById('client-orders-list');
    if (!list) return;

    const uid = (window.currentUser && window.currentUser.id) || null;
    if (!uid) {
      list.innerHTML = '<div class="empty-state"><p>🔑 Veuillez vous connecter pour voir vos commandes.</p></div>';
      return;
    }

    // Loading state
    list.innerHTML = '<div style="text-align:center; padding:3rem; color:#6b7280;">⏳ Chargement des commandes...</div>';

    try {
      const { data: ordersData, error } = await supabaseClient
        .from('orders')
        .select('*')
        .eq('client_id', uid)
        .order('created_at', { ascending: false });

      if (error) throw error;

      state.allOrders = (ordersData || []).map((o) => ({
        id: o.id,
        orderNumber: o.order_number,
        clientAddress: o.client_address,
        items: o.items || [],
        deliveryFee: o.delivery_fee || 0,
        total: o.total || 0,
        status: o.status,
        store_id: o.store_id,
        storeName: o.store_name || 'Commerce',
        createdAt: o.created_at,
        statusHistory: o.status_history || []
      }));

      window._clientOrders = state.allOrders;

      // Toolbar
      let html = renderToolbar();

      // Apply filters + grouping
      applyFilters();
      applyGrouping();

      // Result count
      const totalFiltered = state.filtered.length;
      html += `<div id="orders-list-body"></div>`;
      html += renderPagination(totalFiltered);

      list.innerHTML = html;

      // Render body (groups or flat list)
      renderBody();

      // Bind toolbar events
      bindToolbar();
      bindPagination(totalFiltered);
      bindOrderCardActions(list);

    } catch (error) {
      console.error('❌ [15-client-order-cards] Erreur :', error);
      list.innerHTML = '<div class="empty-state"><p>Erreur lors du chargement des commandes.</p></div>';
    }
  }

  function renderBody() {
    const body = document.getElementById('orders-list-body');
    if (!body) return;

    if (state.filtered.length === 0) {
      body.innerHTML = `
        <div class="empty-state" style="text-align:center; padding:3rem; background:white; border-radius:10px; border:1px solid #e5e7eb;">
          <div style="font-size:3rem; margin-bottom:0.5rem;">🔍</div>
          <h3 style="color:#0a1929; margin:0 0 0.5rem 0;">Aucune commande trouvée</h3>
          <p style="color:#6b7280;">Essayez de modifier vos filtres ou votre recherche.</p>
        </div>`;
      return;
    }

    // Pagination slice
    const from = (state.page - 1) * state.pageSize;
    const to = from + state.pageSize;

    if (state.groupBy === 'none') {
      const pageOrders = state.filtered.slice(from, to);
      body.innerHTML = pageOrders.map(renderClientOrderCard).join('');
    } else {
      // Render groups in order
      const groupKeys = Object.keys(state.grouped);
      let html = '';
      groupKeys.forEach((key, idx) => {
        const groupOrders = state.grouped[key];
        const pageOrders = groupOrders.slice(from, to);
        if (pageOrders.length === 0) return;
        html += `
          <div style="margin-bottom:1.5rem;">
            <h3 style="margin:0 0 0.75rem 0; padding-bottom:0.5rem; border-bottom:2px solid #f3f4f6; color:#0a1929; font-size:1.05rem; font-weight:700;">
              ${escapeHtml(key)} <span style="color:#6b7280; font-weight:400; font-size:0.9rem;">(${groupOrders.length})</span>
            </h3>
            ${pageOrders.map(renderClientOrderCard).join('')}
          </div>`;
      });
      body.innerHTML = html || '<p style="text-align:center; color:#6b7280; padding:2rem;">Aucun résultat pour cette page.</p>';
    }

    // Update count label
    const countEl = document.getElementById('orders-result-count');
    if (countEl) countEl.textContent = `${state.filtered.length} commande(s) trouvée(s)`;
  }

  // ==========================================
  // 🔗 BINDING : TOOLBAR
  // ==========================================
  function bindToolbar() {
    const searchInput = document.getElementById('order-search');
    const statusSelect = document.getElementById('order-filter-status');
    const storeSelect = document.getElementById('order-filter-store');
    const dateSelect = document.getElementById('order-filter-date');
    const groupSelect = document.getElementById('order-group-by');
    const resetBtn = document.getElementById('order-reset-filters');

    let searchTimer;
    searchInput?.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = e.target.value;
        applyFilters();
        applyGrouping();
        renderBody();
        bindOrderCardActions(document.getElementById('client-orders-list'));
      }, 250);
    });

    statusSelect?.addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      applyFilters();
      applyGrouping();
      renderBody();
      bindOrderCardActions(document.getElementById('client-orders-list'));
    });

    storeSelect?.addEventListener('change', (e) => {
      state.storeFilter = e.target.value;
      applyFilters();
      applyGrouping();
      renderBody();
      bindOrderCardActions(document.getElementById('client-orders-list'));
    });

    dateSelect?.addEventListener('change', (e) => {
      state.dateFilter = e.target.value;
      applyFilters();
      applyGrouping();
      renderBody();
      bindOrderCardActions(document.getElementById('client-orders-list'));
    });

    groupSelect?.addEventListener('change', (e) => {
      state.groupBy = e.target.value;
      state.page = 1;
      applyGrouping();
      renderBody();
      // Re-render pagination (page count may change with grouping)
      const pagEl = document.getElementById('orders-pagination');
      if (pagEl) pagEl.outerHTML = renderPagination(state.filtered.length);
      bindPagination(state.filtered.length);
      bindOrderCardActions(document.getElementById('client-orders-list'));
    });

    resetBtn?.addEventListener('click', () => {
      state.search = '';
      state.statusFilter = 'all';
      state.storeFilter = 'all';
      state.dateFilter = 'all';
      state.groupBy = 'none';
      state.page = 1;
      // Re-render toolbar with reset values
      const toolbar = document.getElementById('orders-toolbar');
      if (toolbar) toolbar.outerHTML = renderToolbar();
      applyFilters();
      applyGrouping();
      renderBody();
      const pagEl = document.getElementById('orders-pagination');
      if (pagEl) pagEl.outerHTML = renderPagination(state.filtered.length);
      bindToolbar();
      bindPagination(state.filtered.length);
      bindOrderCardActions(document.getElementById('client-orders-list'));
    });
  }

  // ==========================================
  // 📄 BINDING : PAGINATION
  // ==========================================
  function bindPagination(totalItems) {
    const totalPages = Math.max(1, Math.ceil(totalItems / state.pageSize));
    document.querySelectorAll('.order-page-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const dir = btn.getAttribute('data-page');
        if (dir === 'prev' && state.page > 1) state.page--;
        else if (dir === 'next' && state.page < totalPages) state.page++;
        else return;
        renderBody();
        const pagEl = document.getElementById('orders-pagination');
        if (pagEl) pagEl.outerHTML = renderPagination(totalItems);
        bindPagination(totalItems);
        bindOrderCardActions(document.getElementById('client-orders-list'));
        // Scroll to top of list
        document.getElementById('client-orders-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // ==========================================
  // 🎯 BINDING : ACTIONS CARTES (délégation)
  // ==========================================
  function bindOrderCardActions(scope) {
    if (!scope) return;
    scope.querySelectorAll('.order-action').forEach((btn) => {
      if (btn.__bound) return;
      btn.__bound = true;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.getAttribute('data-action');
        const id = btn.getAttribute('data-order-id');
        if (action === 'view-detail') {
          if (typeof window.showClientOrderDetail === 'function') window.showClientOrderDetail(id);
        } else if (action === 'cancel-order') {
          if (typeof window.cancelClientOrder === 'function') window.cancelClientOrder(id);
        } else if (action === 'go-stores') {
          if (typeof window.showClientStores === 'function') window.showClientStores();
        }
      });
    });
  }

  // ==========================================
  // 🚀 OVERRIDE + EXPOSITION
  // ==========================================
  window.renderClientOrders = renderClientOrdersUnified;
  window.bindOrderCardActions = bindOrderCardActions;
})();