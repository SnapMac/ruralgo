async function createOrder({
  store_id,
  items,
  client_address,
  client_lat,
  client_lng,
  delivery_distance_km = 0,
  tip = 0
}) {
  console.log("📦 [ORDERS] Création de commande...", { store_id, itemsCount: items?.length });

  // ==========================================
  // 1. VALIDATIONS
  // ==========================================

  if (!window.currentUser || !window.currentUser.id) {
    return { order: null, error: { message: "Utilisateur non connecté" } };
  }

  if (!store_id) {
    return { order: null, error: { message: "Commerce non spécifié" } };
  }

  if (!items || items.length === 0) {
    return { order: null, error: { message: "Panier vide" } };
  }

  if (!client_address) {
    return { order: null, error: { message: "Adresse de livraison requise" } };
  }

  // ==========================================
  // 2. RÉCUPÉRATION DES DONNÉES COMMERCE & SETTINGS
  // ==========================================

  const store = (window.appData.stores || []).find(s => String(s.id) === String(store_id));
  if (!store) {
    return { order: null, error: { message: "Commerce introuvable" } };
  }

  // Paramètres de livraison (fallback sur valeurs par défaut)
  const settings = window.appData.settings || {};
  const baseFee = parseFloat(settings.base_fee ?? 7.00);
  const perKmFee = parseFloat(settings.per_km ?? 1.00);
  const taxRate = parseFloat(settings.tax_rate ?? 0.14975);
  const distance = parseFloat(delivery_distance_km || 0);

  // ==========================================
  // 3. CALCULS
  // ==========================================

  const subtotal = items.reduce((sum, item) => {
    return sum + (parseFloat(item.price || 0) * parseInt(item.qty || 1));
  }, 0);

  const delivery_fee = baseFee + (perKmFee * distance);
  const tax = subtotal * taxRate;
  const total = subtotal + delivery_fee + tax + parseFloat(tip || 0);

  // ==========================================
  // 4. GÉNÉRATION ORDER_NUMBER UNIQUE
  // ==========================================

  const orderNumber = await ensureUniqueOrderNumber(generateOrderNumber());

  // ==========================================
  // 5. CONSTRUCTION DE L'OBJET COMMANDE
  // ==========================================

  const orderPayload = {
    // ✅ UUID v4
    id: crypto.randomUUID(),

    // ✅ CRITIQUE : order_number (colonne NOT NULL)
    order_number: orderNumber,

    // Relations
    client_id: window.currentUser.id,
    store_id: store.id,
    driver_id: null,

    // ✅ Montants (TOUS les champs NOT NULL doivent être remplis)
    subtotal: parseFloat(subtotal.toFixed(2)),
    delivery_base_fee: parseFloat(baseFee.toFixed(2)),       // ✅ Était null
    delivery_distance_km: parseFloat(distance.toFixed(2)),   // ✅ Était null
    delivery_per_km_fee: parseFloat(perKmFee.toFixed(2)),    // ✅ Était null
    delivery_fee: parseFloat(delivery_fee.toFixed(2)),
    tax: parseFloat(tax.toFixed(2)),
    total: parseFloat(total.toFixed(2)),
    tip: parseFloat(tip || 0).toFixed(2),
    taxes: parseFloat(tax.toFixed(2)),  // ✅ Redondant mais présent dans le schema

    // Statut initial
    status: 'pending',
    status_history: [{
      status: 'pending',
      time: new Date().toISOString(),
      note: 'Commande créée par le client'
    }],

    // Infos client (dénormalisées)
    client_name: window.currentUser.name || 'Client',
    client_phone: window.currentUser.phone || '',
    client_address: client_address,
    client_lat: client_lat || null,
    client_lng: client_lng || null,

    // Infos commerce (dénormalisées)
    store_name: store.name || 'Commerce',
    driver_name: null,

    // Articles (JSON)
    items: items.map(item => ({
      id: item.id || item.product_id,
      name: item.name,
      price: parseFloat(item.price),
      qty: parseInt(item.qty || 1),
      icon: item.icon || '📦',
      remarque: item.remarque || ''
    }))
  };

  // ==========================================
  // 6. INSERTION EN BASE
  // ==========================================

  try {
    console.log("📦 [ORDERS] Payload:", orderPayload);

    const { data: order, error } = await supabaseClient
      .from('orders')
      .insert(orderPayload)
      .select()
      .single();

    if (error) {
      console.error("❌ [ORDERS] Erreur insertion:", error);
      return { order: null, error };
    }

    console.log("✅ [ORDERS] Commande créée:", order.order_number);

    // ==========================================
    // 7. POST-CRÉATION
    // ==========================================

    // Ajouter au cache local
    if (!window.appData.orders) window.appData.orders = [];
    window.appData.orders.unshift(order);

    // Vider le panier
    if (typeof clearCart === 'function') {
      clearCart();
    }

    // Notification au commerce (GRACEFUL - ne pas bloquer si échec)
    try {
      if (typeof showNotification === 'function' && store.owner_id) {
        await showNotification(
          '🛒 Nouvelle commande',
          `Commande ${order.order_number} reçue (${order.items.length} articles)`,
          'order',
          store.owner_id
        );
      }
    } catch (notifErr) {
      console.warn("⚠️ [ORDERS] Notification échouée (non-bloquant):", notifErr);
    }

    // Mise à jour UI
    if (typeof updateCartUI === 'function') updateCartUI();
    if (typeof updateNotifBadge === 'function') updateNotifBadge();

    return { order, error: null };

  } catch (err) {
    console.error("❌ [ORDERS] Erreur critique:", err);
    return { order: null, error: { message: err.message } };
  }
}


// ==========================================
// 🆔 GÉNÉRATION ORDER_NUMBER
// ==========================================

/**
 * Génère un order_number lisible et unique
 * Format : RG-YYYYMMDD-XXXX
 * Exemple : RG-20261204-A3F2
 */
function generateOrderNumber() {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, ''); // 20261204
  const random = Math.random().toString(36).substring(2, 6).toUpperCase(); // A3F2
  return `RG-${date}-${random}`;
}

/**
 * Vérifie l'unicité de l'order_number (fallback si collision)
 */
async function ensureUniqueOrderNumber(baseNumber) {
  let orderNumber = baseNumber;
  let attempt = 0;

  while (attempt < 5) {
    const { data: existing, error } = await supabaseClient
      .from('orders')
      .select('id')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (error) {
      console.warn("⚠️ [ORDERS] Erreur vérification unicité:", error.message);
      break; // En cas d'erreur, on utilise le numéro de base
    }

    if (!existing) return orderNumber; // ✅ Unique, on peut l'utiliser

    // Collision : ajouter un suffixe
    orderNumber = `${baseNumber}-${String(attempt + 1).padStart(2, '0')}`;
    attempt++;
  }

  // Fallback ultime : timestamp en base36
  return `RG-${Date.now().toString(36).toUpperCase()}`;
}

// Exposer globalement (utile pour debug)
window.generateOrderNumber = generateOrderNumber;
window.ensureUniqueOrderNumber = ensureUniqueOrderNumber;