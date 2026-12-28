// ==========================================
// 📦 FICHIER 15 : COMMANDES CLIENT UNIFIÉES
// ==========================================
// Rôle : remplacer le rendu des commandes client
// par des cartes visuelles alignées avec le commerce.
// ==========================================

(function () {
  function getClientOrderStatusMeta(status) {
    if (status === "confirmed" || status === "in_progress") {
      return {
        key: "active",
        label: "🚚 En cours",
        color: "#3b82f6"
      };
    }

    if (status === "delivered" || status === "completed") {
      return {
        key: "completed",
        label: "✅ Livrée",
        color: "#10b981"
      };
    }

    if (status === "cancelled") {
      return {
        key: "cancelled",
        label: "❌ Annulée",
        color: "#ef4444"
      };
    }

    return {
      key: "pending",
      label: "⏳ En attente",
      color: "#f59e0b"
    };
  }

  function renderClientOrderCard(order) {
    const status = getClientOrderStatusMeta(order.status);

    let remarquesHTML = "";

    if (Array.isArray(order.items)) {
      order.items.forEach((item) => {
        if (item.remarque && item.remarque.trim() !== "") {
          remarquesHTML += `
            <div style="background:#fef3c7; padding:0.6rem 0.8rem; border-radius:6px; margin-top:0.5rem; border-left:4px solid #f59e0b; font-size:0.9rem;">
              <strong>💬 ${item.name || "Produit"} :</strong>
              <span style="color:#92400e;">${item.remarque}</span>
            </div>
          `;
        }
      });
    }

    let actionsHTML = `
      <button class="btn-sm btn-gray" onclick="showClientOrderDetail(${order.id})">
        🔎 Détails
      </button>
    `;

    if (order.status === "pending" || order.status === "confirmed") {
      actionsHTML += `
        <button class="btn-sm btn-red" onclick="cancelOrder(${order.id})">
          ❌ Annuler
        </button>
      `;
    }

    const itemsHTML = (order.items || [])
      .map((item) => {
        const qty = parseInt(item.qty || 1);
        const price = parseFloat(item.price || 0);
        const lineTotal = qty * price;

        return `
          <li>
            ${qty} × ${item.name}
            <span style="color:#10b981; font-weight:bold;">
              (${lineTotal.toFixed(2)} $)
            </span>
          </li>
        `;
      })
      .join("");

    return `
      <div
        class="order-card"
        data-status="${status.key}"
        style="
          background:white;
          padding:1.25rem;
          border-radius:10px;
          border:1px solid #e5e7eb;
          border-left:5px solid ${status.color};
          box-shadow:0 2px 4px rgba(0,0,0,0.05);
        "
      >
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.75rem;">
          <div>
            <strong style="font-size:1.1rem; color:#0a1929;">
              Commande #${order.orderNumber || order.id}
            </strong>
            <span style="display:block; font-size:0.8rem; color:#6b7280; margin-top:2px;">
              ${new Date(order.createdAt).toLocaleString("fr-CA")}
            </span>
          </div>

          <span style="background:${status.color}; color:white; padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">
            ${status.label}
          </span>
        </div>

        <div style="font-size:0.9rem; color:#4b5563; margin-bottom:0.75rem; padding:0.75rem; background:#f9fafb; border-radius:6px;">
          <strong style="color:#0a1929;">🏪 Commerce :</strong> ${order.storeName || "Commerce"}<br>
          <strong style="color:#0a1929;">📍 Livraison :</strong> ${order.clientAddress || "Adresse non spécifiée"}<br>
          <strong style="color:#0a1929;">🚗 Frais de livraison :</strong> ${(order.deliveryFee || 0).toFixed(2)} $
        </div>

        <div style="margin-bottom:0.75rem;">
          <strong style="font-size:0.9rem; color:#0a1929;">
            🛒 Articles (${(order.items || []).length}) :
          </strong>

          <ul style="margin:0.5rem 0 0 1.2rem; padding:0; font-size:0.85rem; color:#4b5563;">
            ${itemsHTML}
          </ul>
        </div>

        ${remarquesHTML}

        <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #e5e7eb; padding-top:0.75rem; margin-top:0.75rem; flex-wrap:wrap; gap:0.5rem;">
          <span style="font-size:1.1rem; font-weight:bold; color:#0a1929;">
            💰 Total : ${(order.total || 0).toFixed(2)} $
          </span>

          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            ${actionsHTML}
          </div>
        </div>
      </div>
    `;
  }

  async function renderClientOrdersUnified() {
    const list = document.getElementById("client-orders-list");

    if (!list) return;

    if (!currentUser || !currentUser.id) {
      list.innerHTML = `
        <div class="empty-state">
          <p>🔑 Veuillez vous connecter pour voir vos commandes.</p>
        </div>
      `;
      return;
    }

    try {
      const { data: ordersData, error } = await supabaseClient
        .from("orders")
        .select("*")
        .eq("client_id", currentUser.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      orders = ordersData.map((o) => ({
        id: o.id,
        orderNumber: o.order_number,
        clientId: o.client_id,
        clientName: o.client_name,
        clientPhone: o.client_phone,
        clientAddress: o.client_address,
        clientLat: o.client_lat,
        clientLng: o.client_lng,
        items: o.items || [],
        subtotal: o.subtotal || 0,
        deliveryBaseFee: o.delivery_base_fee || 7,
        deliveryDistanceKm: o.delivery_distance_km || 0,
        deliveryPerKmFee: o.delivery_per_km_fee || 0,
        deliveryFee: o.delivery_fee || 0,
        tax: o.tax || 0,
        total: o.total || 0,
        status: o.status,
        driverId: o.driver_id,
        driverName: o.driver_name,
        store_id: o.store_id,
        storeName: o.store_name,
        createdAt: o.created_at,
        statusHistory: o.status_history || []
      }));

      if (orders.length === 0) {
        list.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">📦</div>
            <p>Aucune commande</p>
            <button class="btn" style="margin-top:1rem" onclick="showClientStores()">
              🛍️ Commencer mes achats
            </button>
          </div>
        `;
        return;
      }

      list.innerHTML = orders.map(renderClientOrderCard).join("");
    } catch (error) {
      console.error("❌ [15-client-order-cards] Erreur :", error);

      list.innerHTML = `
        <div class="empty-state">
          <p>Erreur lors du chargement des commandes.</p>
        </div>
      `;
    }
  }

  // Override the original client order renderer.
  window.renderClientOrders = renderClientOrdersUnified;
})();





// ==========================================
// 🚚 CARTES DE COMMANDE CLIENT — TRACKING
// ==========================================

/**
 * Mapping des statuts → progression, ETA, distance, libellé
 */
function getOrderTrackingMeta(order) {
  const status = order.status;

  // Progression par statut (0 à 100)
  const progressMap = {
    'pending': 10,
    'confirmed': 25,
    'searching_driver': 40,
    'driver_assigned': 50,
    'driver_to_store': 60,
    'at_store': 70,
    'picked_up': 80,
    'driver_to_client': 90,
    'delivered': 100,
    'completed': 100,
    'cancelled': 0
  };

  // Libellé du titre
  const titleMap = {
    'pending': 'Commande en attente',
    'confirmed': 'Commande confirmée',
    'searching_driver': 'Recherche d\'un livreur',
    'driver_assigned': 'Livreur assigné',
    'driver_to_store': 'Livreur en route (commerce)',
    'at_store': 'Livreur au commerce',
    'picked_up': 'Commande récupérée',
    'driver_to_client': 'Livraison en cours',
    'delivered': 'Commande livrée',
    'completed': 'Commande livrée',
    'cancelled': 'Commande annulée'
  };

  // Libellé du statut (footer)
  const statusLabelMap = {
    'pending': 'En attente de confirmation',
    'confirmed': 'Confirmée par le commerce',
    'searching_driver': 'Recherche d\'un livreur...',
    'driver_assigned': 'Livreur assigné',
    'driver_to_store': 'Livreur en route vers le commerce',
    'at_store': 'Livreur en train de récupérer',
    'picked_up': 'Commande récupérée',
    'driver_to_client': 'Livreur en route',
    'delivered': 'Livrée ✅',
    'completed': 'Livrée ✅',
    'cancelled': 'Annulée'
  };

  // Couleur du point de statut
  const dotColorMap = {
    'pending': 'warning',
    'confirmed': 'info',
    'searching_driver': 'info',
    'driver_assigned': 'info',
    'driver_to_store': 'info',
    'at_store': 'warning',
    'picked_up': 'warning',
    'driver_to_client': '', // success (vert par défaut)
    'delivered': 'success',
    'completed': 'success',
    'cancelled': 'error'
  };

  // Icône
  const iconMap = {
    'pending': '⏳',
    'confirmed': '✅',
    'searching_driver': '🔍',
    'driver_assigned': '🚗',
    'driver_to_store': '🚗',
    'at_store': '🏪',
    'picked_up': '📦',
    'driver_to_client': '📦',
    'delivered': '🎉',
    'completed': '🎉',
    'cancelled': '❌'
  };

  return {
    progress: progressMap[status] ?? 50,
    title: titleMap[status] ?? 'Commande',
    statusLabel: statusLabelMap[status] ?? 'En cours',
    dotColor: dotColorMap[status] ?? 'info',
    icon: iconMap[status] ?? '📦'
  };
}

/**
 * Calcule l'ETA (temps estimé restant) en minutes
 */
function calculateOrderETA(order) {
  const status = order.status;

  // Estimation par statut (minutes restantes)
  const etaMap = {
    'pending': 30,
    'confirmed': 25,
    'searching_driver': 20,
    'driver_assigned': 18,
    'driver_to_store': 15,
    'at_store': 10,
    'picked_up': 8,
    'driver_to_client': 12,
    'delivered': 0,
    'completed': 0,
    'cancelled': null
  };

  if (status === 'delivered' || status === 'completed') return 'Livrée';
  if (status === 'cancelled') return '—';

  const minutes = etaMap[status] ?? 15;
  return `${minutes} min`;
}

/**
 * Calcule la distance restante (km)
 */
function calculateRemainingDistance(order) {
  const status = order.status;
  const totalDistance = parseFloat(order.delivery_distance_km || 5.2);

  const distanceMap = {
    'pending': totalDistance,
    'confirmed': totalDistance,
    'searching_driver': totalDistance,
    'driver_assigned': totalDistance,
    'driver_to_store': totalDistance * 0.8,
    'at_store': totalDistance * 0.6,
    'picked_up': totalDistance * 0.5,
    'driver_to_client': totalDistance * 0.3,
    'delivered': 0,
    'completed': 0,
    'cancelled': 0
  };

  const remaining = distanceMap[status] ?? totalDistance;
  return `${remaining.toFixed(1).replace('.', ',')} km`;
}

/**
 * Génère la carte de suivi de commande
 */
function renderClientOrderTrackingCard(order) {
  const meta = getOrderTrackingMeta(order);
  const eta = calculateOrderETA(order);
  const distance = calculateRemainingDistance(order);
  const progress = meta.progress;

  const storeName = order.store?.name || order.store_name || 'Commerce';
  const clientCity = extractCityFromAddress(order.client_address) || 'Chez vous';
  const route = `${storeName} → ${clientCity}`;

  const orderNum = order.order_number || String(order.id).slice(0, 8).toUpperCase();
  const isDelivered = ['delivered', 'completed'].includes(order.status);
  const isCancelled = order.status === 'cancelled';

  // Actions selon le statut
  let actionsHTML = '';
  if (!isDelivered && !isCancelled) {
    actionsHTML = `
      <div class="otc-actions">
        <button class="btn btn-track" onclick="trackOrderOnMap('${order.id}')">
          📍 Suivre sur la carte
        </button>
        <button class="btn btn-details" onclick="showClientOrderDetail('${order.id}')">
          👁️ Détails
        </button>
      </div>
    `;
  } else if (isDelivered) {
    actionsHTML = `
      <div class="otc-actions">
        <button class="btn btn-details" onclick="openOrderInvoiceModal(window._clientOrders.find(o => String(o.id) === String('${order.id}')))">
          🖨️ Facture
        </button>
        <button class="btn btn-track" onclick="reorderFromOrder('${order.id}')">
          🔄 Commander à nouveau
        </button>
      </div>
    `;
  }

  return `
    <div class="order-tracking-card" data-status="${order.status}" data-order-id="${order.id}">
      <div class="otc-header">
        <div class="otc-icon">${meta.icon}</div>
        <div class="otc-title-group">
          <h4 class="otc-title">${meta.title}</h4>
          <p class="otc-route">
            <span>${escapeHtml(route)}</span>
          </p>
        </div>
        <div class="otc-eta">
          <div class="otc-eta-value">${eta}</div>
          <div class="otc-eta-label">#${orderNum}</div>
        </div>
      </div>

      <div class="otc-progress">
        <div class="otc-progress-fill" style="width: ${progress}%"></div>
      </div>

      <div class="otc-footer">
        <div class="otc-status">
          <span class="otc-status-dot ${meta.dotColor}"></span>
          <span>${meta.statusLabel}</span>
        </div>
        <div class="otc-distance">${distance}</div>
      </div>

      ${actionsHTML}
    </div>
  `;
}

/**
 * Rendu de la liste complète des commandes client
 */
function renderClientOrdersList(orders) {
  const container = document.getElementById('client-orders-list');
  if (!container) return;

  // Sauvegarder pour les actions
  window._clientOrders = orders;

  // Séparer les commandes actives et livrées
  const activeOrders = orders.filter(o => !['delivered', 'completed', 'cancelled'].includes(o.status));
  const pastOrders = orders.filter(o => ['delivered', 'completed', 'cancelled'].includes(o.status));

  let html = '';

  if (activeOrders.length > 0) {
    html += `
      <h3 style="margin: 0 0 var(--space-md) 0; color: var(--color-primary); font-size: var(--font-size-xl);">
        🚗 En cours (${activeOrders.length})
      </h3>
      <div class="orders-tracking-list" style="margin-bottom: var(--space-xl);">
        ${activeOrders.map(o => renderClientOrderTrackingCard(o)).join('')}
      </div>
    `;
  }

  if (pastOrders.length > 0) {
    html += `
      <h3 style="margin: 0 0 var(--space-md) 0; color: var(--color-primary); font-size: var(--font-size-xl);">
        📜 Historique (${pastOrders.length})
      </h3>
      <div class="orders-tracking-list">
        ${pastOrders.map(o => renderClientOrderTrackingCard(o)).join('')}
      </div>
    `;
  }

  if (orders.length === 0) {
    html = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <h3>Aucune commande</h3>
        <p>Vos commandes passées apparaîtront ici.</p>
        <button class="btn btn-primary" onclick="showClientStores()" style="margin-top:1rem;">
          🏪 Découvrir les commerces
        </button>
      </div>
    `;
  }

  container.innerHTML = html;
}

// ==========================================
// 🛠️ HELPERS
// ==========================================

/**
 * Extrait la ville d'une adresse (pour le label "route")
 */
function extractCityFromAddress(address) {
  if (!address) return null;
  const parts = address.split(',');
  return parts[parts.length - 1].trim();
}

/**
 * Échappe les caractères HTML (sécurité)
 */
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ==========================================
// 🎯 ACTIONS
// ==========================================

/**
 * Suivre la commande sur la carte (Leaflet)
 */
function trackOrderOnMap(orderId) {
  const order = (window._clientOrders || []).find(o => String(o.id) === String(orderId));
  if (!order) {
    showToast('❌ Commande introuvable');
    return;
  }

  if (!order.client_lat || !order.client_lng) {
    showToast('⚠️ Position du livreur non disponible');
    return;
  }

  // Ouvrir une modale avec la carte Leaflet
  openOrderTrackingMap(order);
}

/**
 * Commander à nouveau (re-remplit le panier)
 */
async function reorderFromOrder(orderId) {
  const order = (window._clientOrders || []).find(o => String(o.id) === String(orderId));
  if (!order || !order.items) {
    showToast('❌ Impossible de reproduire la commande');
    return;
  }

  // Charger le commerce
  window.currentStoreId = order.store_id;
  window.cart = order.items.map(item => ({
    id: item.id || item.product_id,
    name: item.name,
    price: item.price,
    qty: item.qty,
    icon: item.icon,
    store_id: order.store_id
  }));
  window.cart.store_id = order.store_id;

  localStorage.setItem('cart', JSON.stringify(window.cart));

  showToast('🔄 Articles ajoutés au panier');

  // Rediriger vers le commerce
  if (typeof showStoreDetail === 'function') {
    showStoreDetail(order.store_id);
  } else if (typeof goToStore === 'function') {
    goToStore(order.store_id);
  }
}

/**
 * Ouvrir la carte de suivi Leaflet
 */
function openOrderTrackingMap(order) {
  let modal = document.getElementById('order-tracking-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'order-tracking-modal';
  modal.className = 'modal-bg show';
  modal.style.zIndex = '99999';
  modal.innerHTML = `
    <div class="modal" style="max-width: 600px; padding: 0; overflow: hidden;">
      <div style="background: var(--color-primary); color: white; padding: 1rem 1.5rem; display: flex; justify-content: space-between; align-items: center;">
        <h3 style="margin: 0; font-size: 1.1rem;">📍 Suivi commande #${order.order_number || 'N/A'}</h3>
        <button onclick="document.getElementById('order-tracking-modal').remove()" 
                style="background: transparent; border: none; color: white; font-size: 1.5rem; cursor: pointer;">✕</button>
      </div>
      <div id="tracking-map-container" style="height: 350px; width: 100%;"></div>
      <div style="padding: 1rem 1.5rem; background: #f9fafb; border-top: 1px solid var(--color-border);">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <div style="font-weight: 700; color: var(--color-primary);">${order.driver_name || 'Livreur'}</div>
            <div style="font-size: 0.85rem; color: var(--color-text-secondary);">Statut : ${order.status}</div>
          </div>
          ${order.driver_phone ? `
            <a href="tel:${order.driver_phone}" class="btn btn-sm btn-primary">
              📞 Appeler
            </a>
          ` : ''}
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  // Initialiser Leaflet
  setTimeout(() => {
    if (typeof L === 'undefined') {
      document.getElementById('tracking-map-container').innerHTML = 
        '<div style="padding: 2rem; text-align: center; color: #6b7280;">Carte non disponible</div>';
      return;
    }

    const map = L.map('tracking-map-container').setView([order.client_lat, order.client_lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19
    }).addTo(map);

    // Marqueur client
    L.marker([order.client_lat, order.client_lng]).addTo(map)
      .bindPopup('🏠 Destination');

    // Marqueur commerce (si coordonnées disponibles)
    const store = (window.appData.stores || []).find(s => String(s.id) === String(order.store_id));
    if (store?.lat && store?.lng) {
      L.marker([store.lat, store.lng]).addTo(map)
        .bindPopup('🏪 Commerce');

      // Ligne entre les deux
      L.polyline([[store.lat, store.lng], [order.client_lat, order.client_lng]], {
        color: '#f5a623',
        weight: 3,
        dashArray: '8, 8'
      }).addTo(map);
    }
  }, 100);
}

// ==========================================
// 🚀 EXPOSITION GLOBALE
// ==========================================

window.renderClientOrderTrackingCard = renderClientOrderTrackingCard;
window.renderClientOrdersList = renderClientOrdersList;
window.trackOrderOnMap = trackOrderOnMap;
window.reorderFromOrder = reorderFromOrder;
window.openOrderTrackingMap = openOrderTrackingMap;
window.getOrderTrackingMeta = getOrderTrackingMeta;