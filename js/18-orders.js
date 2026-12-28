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
// 📦 CRÉATION DE COMMANDE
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
  client_id = null  // For admin creating on behalf of a client
}) {
  console.log("📦 [ORDERS] Création de commande...", { store_id, itemsCount: items?.length });

  const userId = client_id || (window.currentUser && window.currentUser.id);
  const user = client_id 
    ? (window.appData.profiles || []).find(p => p.id === client_id) || window.currentUser
    : window.currentUser;

  if (!userId) return { order: null, error: { message: "Utilisateur non connecté" } };
  if (!items || items.length === 0) return { order: null, error: { message: "Panier vide" } };
  if (!client_address) return { order: null, error: { message: "Adresse de livraison requise" } };

  // Utiliser préférences du profil si non spécifiées
  if (is_senior === null) is_senior = user?.is_senior || false;
  if (is_first_nation === null) is_first_nation = user?.is_first_nation || false;

  const settings = await window.fetchAppSettings();
  const store = store_id ? (window.appData.stores || []).find(s => String(s.id) === String(store_id)) : null;

  const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.price || 0) * parseInt(item.qty || 1)), 0);
  let delivery_fee = 7.00 + (1.00 * parseFloat(delivery_distance_km || 0));

  if (is_senior) delivery_fee = delivery_fee * (1 - settings.senior_discount_rate);

  let gst_amount = 0, qst_amount = 0;
  if (!is_first_nation) {
    gst_amount = subtotal * settings.gst_rate;
    qst_amount = (subtotal + gst_amount) * settings.qst_rate;
  }

  const store_service_fee = subtotal * settings.store_service_fee_rate;
  const driver_earning = delivery_fee * settings.driver_earning_rate;
  const total = subtotal + delivery_fee + gst_amount + qst_amount + parseFloat(tip || 0);

  let orderNumber = "RG-" + Date.now().toString().slice(-6);
  if (typeof generateOrderNumber === 'function') {
    orderNumber = typeof ensureUniqueOrderNumber === 'function'
      ? await ensureUniqueOrderNumber(generateOrderNumber())
      : await generateOrderNumber();
  }

  const orderPayload = {
    id: crypto.randomUUID(),
    order_number: orderNumber,
    client_id: userId,
    store_id: store_id || null,
    driver_id: null,
    subtotal: parseFloat(subtotal.toFixed(2)),
    delivery_base_fee: 7.00,
    delivery_distance_km: parseFloat(delivery_distance_km || 0),
    delivery_per_km_fee: 1.00,
    delivery_fee: parseFloat(delivery_fee.toFixed(2)),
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
    billing_store_id: billing_store_id,
    total: parseFloat(total.toFixed(2)),
    status: 'pending',
    status_history: [{
      status: 'pending',
      time: new Date().toISOString(),
      note: 'Commande créée' + (is_senior ? ' (65+)' : '') + (is_first_nation ? ' (Première Nation)' : '')
    }],
    client_name: user?.name || 'Client',
    client_phone: user?.phone || '',
    client_address: client_address,
    client_lat: client_lat || null,
    client_lng: client_lng || null,
    store_name: store ? (store.name || 'Commerce') : 'Livraison autonome',
    driver_name: null,
    items: items.map(item => ({
      id: item.id || item.product_id,
      name: item.name,
      price: parseFloat(item.price),
      qty: parseInt(item.qty || 1),
      icon: item.icon || '📦',
      remarque: item.remarque || ''
    }))
  };

  try {
    const { data: order, error } = await supabaseClient.from('orders').insert(orderPayload).select().single();
    if (error) throw error;

    if (payment_terms === 'platform' && userId === window.currentUser?.id) {
      const currentBalance = parseFloat(window.currentUser.wallet_balance || 0);
      const newBalance = Math.max(0, currentBalance - total);
      const { error: updateError } = await supabaseClient
        .from('profiles')
        .update({ wallet_balance: newBalance })
        .eq('id', userId);
      if (!updateError) {
        window.currentUser.wallet_balance = newBalance;
        if (typeof updateWalletDisplay === 'function') updateWalletDisplay();
      }
    }

    if (!window.appData.orders) window.appData.orders = [];
    window.appData.orders.unshift(order);
    if (typeof clearCart === 'function') clearCart();
    if (typeof updateCartUI === 'function') updateCartUI();

    return { order, error: null };
  } catch (err) {
    console.error("❌ [ORDERS] Erreur:", err);
    return { order: null, error: { message: err.message || "Erreur inconnue" } };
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