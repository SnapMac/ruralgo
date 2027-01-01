// ==========================================
// ⚙️ GLOBAL SETTINGS FETCHER (Key-Value)
// ==========================================
window.fetchAppSettings = async function () {
  const defaults = {
    delivery_base_fee: 7.00,
    delivery_per_km_fee: 1.00,
    max_delivery_distance: 80,
    gst_rate: 0.05,
    qst_rate: 0.09975,
    senior_discount_rate: 0.35,
    store_service_fee_rate: 0.12,
    driver_earning_rate: 0.65
  };
  try {
    const { data, error } = await supabaseClient
      .from('app_settings').select('key, value');
    if (!error && Array.isArray(data)) {
      data.forEach(row => {
        const v = parseFloat(row.value);
        if (!isNaN(v) && Object.prototype.hasOwnProperty.call(defaults, row.key)) {
          defaults[row.key] = v;
        }
      });
    }
  } catch (e) {
    console.warn('⚠️ [SETTINGS] Fallback aux valeurs par défaut', e);
  }
  return defaults;
};

// ==========================================
// ⚙️ GLOBAL SETTINGS FETCHER (Key-Value)
// ==========================================
window.fetchAppSettings = async function () {
  const defaults = {
    delivery_base_fee: 7.00,
    delivery_per_km_fee: 1.00,
    max_delivery_distance: 80,
    gst_rate: 0.05,
    qst_rate: 0.09975,
    senior_discount_rate: 0.35,
    store_service_fee_rate: 0.12,
    driver_earning_rate: 0.65
  };
  try {
    const { data, error } = await supabaseClient.from('app_settings').select('key, value');
    if (!error && Array.isArray(data)) {
      data.forEach(row => {
        const v = parseFloat(row.value);
        if (!isNaN(v) && Object.prototype.hasOwnProperty.call(defaults, row.key)) {
          defaults[row.key] = v;
        }
      });
    }
  } catch (e) {
    console.warn('⚠️ [SETTINGS] Fallback aux valeurs par défaut', e);
  }
  return defaults;
};

// ==========================================
// 📦 CRÉATION DE COMMANDE (VERSION ROBUSTE)
// ==========================================
async function createOrder({
  store_id,
  items,
  client_address,
  client_lat,
  client_lng,
  delivery_distance_km = 0,
  tip = 0,
  is_senior = null,
  is_first_nation = null,
  payment_terms = 'platform',
  billing_store_id = null,
  client_id = null  // Admin : créer au nom d'un autre client
}) {
  console.log("📦 [ORDERS] Création de commande...", { store_id, itemsCount: items?.length });

  // ==========================================
  // 1. RÉSOLUTION FIABLE DE L'ACHETEUR
  // ==========================================
  let userId = client_id || (window.currentUser && window.currentUser.id) || null;

  // Si toujours undefined → rafraîchir la session Supabase
  if (!userId) {
    try {
      const { data: sess } = await supabaseClient.auth.getUser();
      if (sess?.user?.id) {
        userId = sess.user.id;
        window.currentUser = { ...(window.currentUser || {}), id: userId };
        localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
        console.log("🔄 [ORDERS] Session rafraîchie, userId =", userId);
      }
    } catch (e) {
      console.warn("⚠️ [ORDERS] Impossible de rafraîchir la session", e);
    }
  }

  if (!userId) {
    return { order: null, error: { message: "Session expirée, veuillez vous reconnecter." } };
  }
  if (!items || items.length === 0) {
    return { order: null, error: { message: "Panier vide" } };
  }
  if (!client_address) {
    return { order: null, error: { message: "Adresse de livraison requise" } };
  }

  // Résolution de l'objet user (pour nom/téléphone/préférences)
  const user = client_id
    ? (window.appData.profiles || []).find(p => p.id === client_id) || window.currentUser
    : window.currentUser;

  // ==========================================
  // 2. PRÉFÉRENCES PROFIL (fallback)
  // ==========================================
  if (is_senior === null) is_senior = !!(user && user.is_senior);
  if (is_first_nation === null) is_first_nation = !!(user && user.is_first_nation);

  // ==========================================
  // 3. VALIDATION payment_terms (CHECK constraint)
  // ==========================================
  const validTerms = ['platform', 'on_delivery', 'periodic_billing'];
  if (!validTerms.includes(payment_terms)) {
    console.warn("⚠️ [ORDERS] payment_terms invalide, fallback 'platform'");
    payment_terms = 'platform';
  }

  // ==========================================
  // 4. PARAMÈTRES DYNAMIQUES
  // ==========================================
  const settings = await window.fetchAppSettings();

  const baseFee = Number(settings.delivery_base_fee) || 7.00;
  const perKm = Number(settings.delivery_per_km_fee) || 1.00;
  const maxDist = Number(settings.max_delivery_distance) || 80;
  const gstRate = Number(settings.gst_rate) || 0.05;
  const qstRate = Number(settings.qst_rate) || 0.09975;
  const seniorRate = Number(settings.senior_discount_rate) || 0.35;
  const storeFeeRate = Number(settings.store_service_fee_rate) || 0.12;
  const driverRate = Number(settings.driver_earning_rate) || 0.65;

  const store = store_id
    ? (window.appData.stores || []).find(s => String(s.id) === String(store_id))
    : null;

  // ==========================================
  // 5. CALCULS FINANCIERS
  // ==========================================
  const subtotal = items.reduce(
    (sum, item) => sum + (parseFloat(item.price || 0) * parseInt(item.qty || 1)),
    0
  );

  const distance = parseFloat(delivery_distance_km || 0);

  // 🚫 Garde-fou : distance maximale
  if (distance > maxDist) {
    return {
      order: null,
      error: { message: `Distance trop longue (max ${maxDist} km). Adresse hors zone de livraison.` }
    };
  }

  // Frais de livraison (dynamiques + rabais aîné)
  let delivery_fee = baseFee + (perKm * distance);
  if (is_senior) delivery_fee = delivery_fee * (1 - seniorRate);

  // Taxes séparées (TPS / TVQ) — exonération Première Nation
  let gst_amount = 0;
  let qst_amount = 0;
  if (!is_first_nation) {
    gst_amount = subtotal * gstRate;
    qst_amount = (subtotal + gst_amount) * qstRate; // TVQ sur (prix + TPS)
  }

  // Frais de service commerce & gain livreur
  const store_service_fee = subtotal * storeFeeRate;
  const driver_earning = delivery_fee * driverRate;

  // Total final
  const total = subtotal + delivery_fee + gst_amount + qst_amount + parseFloat(tip || 0);

  // ==========================================
  // 6. NUMÉRO DE COMMANDE
  // ==========================================
  let orderNumber = "RG-" + Date.now().toString().slice(-6);
  if (typeof generateOrderNumber === 'function') {
    orderNumber = (typeof ensureUniqueOrderNumber === 'function')
      ? await ensureUniqueOrderNumber(generateOrderNumber())
      : await generateOrderNumber();
  }

  // ==========================================
  // 7. PAYLOAD (avec champs d'audit)
  // ==========================================
  const orderPayload = {
    id: crypto.randomUUID(),
    order_number: orderNumber,
    client_id: userId,
    store_id: store_id || null,
    driver_id: null,
    subtotal: parseFloat(subtotal.toFixed(2)),
    delivery_base_fee: parseFloat(baseFee.toFixed(2)),
    delivery_distance_km: parseFloat(distance.toFixed(2)),
    delivery_per_km_fee: parseFloat(perKm.toFixed(2)),
    delivery_fee: parseFloat(delivery_fee.toFixed(2)),
    gst_rate_used: gstRate,
    qst_rate_used: qstRate,
    gst_amount: parseFloat(gst_amount.toFixed(2)),
    qst_amount: parseFloat(qst_amount.toFixed(2)),
    tax: parseFloat((gst_amount + qst_amount).toFixed(2)),
    taxes: parseFloat((gst_amount + qst_amount).toFixed(2)),
    tip: parseFloat(tip || 0).toFixed(2),
    store_service_fee: parseFloat(store_service_fee.toFixed(2)),
    driver_earning: parseFloat(driver_earning.toFixed(2)),
    is_senior: !!is_senior,
    is_first_nation: !!is_first_nation,
    payment_terms: payment_terms,
    billing_store_id: billing_store_id || null,
    order_type: payload.order_type || 'standard',
    total: parseFloat(total.toFixed(2)),
    status: 'pending',
    status_history: [{
      status: 'pending',
      time: new Date().toISOString(),
      note: 'Commande créée' + (is_senior ? ' (65+)' : '') + (is_first_nation ? ' (Première Nation)' : '')
    }],
    client_name: (user && user.name) || 'Client',
    client_phone: (user && user.phone) || '',
    client_address: client_address,
    client_lat: client_lat || null,
    client_lng: client_lng || null,
    store_name: store ? (store.name || 'Commerce') : 'Livraison autonome',
    driver_name: null,
    items: items.map(item => ({
      id: item.id || item.product_id,
      name: item.name || 'Article',
      price: parseFloat(item.price || 0),
      qty: parseInt(item.qty || 1),
      icon: item.icon || '📦',
      remarque: item.remarque || ''
    }))
  };

  // ==========================================
  // 8. INSERTION EN BASE
  // ==========================================
  try {
    const { data: order, error } = await supabaseClient
      .from('orders')
      .insert(orderPayload)
      .select()
      .single();

    if (error) {
      console.error("❌ [ORDERS] Erreur INSERT:", error);
      return { order: null, error: { message: error.message || "Erreur d'insertion" } };
    }

    console.log("✅ [ORDERS] Commande créée:", order.order_number);

    // ==========================================
    // 9. DÉDUCTION WALLET (uniquement si paiement plateforme ET client = utilisateur courant)
    // ==========================================
    if (payment_terms === 'platform' && userId === (window.currentUser && window.currentUser.id)) {
      try {
        const currentBalance = parseFloat(window.currentUser.wallet_balance || 0);
        const newBalance = Math.max(0, currentBalance - total);

        const { error: updateError } = await supabaseClient
          .from('profiles')
          .update({ wallet_balance: newBalance })
          .eq('id', userId);

        if (updateError) {
          console.error("❌ [ORDERS] Erreur mise à jour solde:", updateError);
        } else {
          window.currentUser.wallet_balance = newBalance;
          localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
          if (typeof updateWalletDisplay === 'function') updateWalletDisplay();
        }
      } catch (balanceErr) {
        console.error("❌ [ORDERS] Erreur critique déduction solde:", balanceErr);
      }
    }

    // ==========================================
    // 10. MISE À JOUR CACHE LOCAL
    // ==========================================
    if (!window.appData.orders) window.appData.orders = [];
    window.appData.orders.unshift(order);

    if (typeof clearCart === 'function') clearCart();
    if (typeof updateCartUI === 'function') updateCartUI();

    return { order, error: null };

  } catch (err) {
    console.error("❌ [ORDERS] Erreur critique:", err);
    return { order: null, error: { message: err.message || "Erreur inconnue" } };
  }
}

// ==========================================
// 🚀 EXPOSITION GLOBALE (CRITIQUE)
// ==========================================
window.createOrder = createOrder;
window.fetchAppSettings = window.fetchAppSettings || fetchAppSettings;

console.log("✅ [18-orders.js] createOrder exposé globalement");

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