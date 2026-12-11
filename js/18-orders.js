// ==========================================
// 📦 CRÉATION DE COMMANDE + DÉDUCTION SOLDE (VERSION FINALE)
// ==========================================
async function createOrder({
  store_id,
  items,
  client_address,
  client_lat,
  client_lng,
  delivery_distance_km = 0,
  tip = 0,
  total_amount = 0
}) {
  console.log("📦 [ORDERS] Création de commande...", { store_id, itemsCount: items?.length });

  // 1. VALIDATIONS DE SÉCURITÉ
  if (!window.currentUser || !window.currentUser.id) {
    return { order: null, error: { message: "Utilisateur non connecté" } };
  }
  if (!store_id) return { order: null, error: { message: "Commerce non spécifié" } };
  if (!items || items.length === 0) return { order: null, error: { message: "Panier vide" } };
  if (!client_address) return { order: null, error: { message: "Adresse de livraison requise" } };

  // 2. DONNÉES COMMERCE & FRAIS (Forcés comme demandé)
  const store = (window.appData.stores || []).find(s => String(s.id) === String(store_id));
  if (!store) return { order: null, error: { message: "Commerce introuvable" } };

  // ✅ FRAIS FIXES : 7$ de base + 1$ par km
  const baseFee = 7.00;
  const perKmFee = 1.00;
  const taxRate = 0.14975; // 14.975% (TPS + TVQ)
  const distance = parseFloat(delivery_distance_km || 0);

  // 3. CALCULS DES MONTANTS
  const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.price || 0) * parseInt(item.qty || 1)), 0);
  const delivery_fee = baseFee + (perKmFee * distance);
  const tax = subtotal * taxRate;
  const total = subtotal + delivery_fee + tax + parseFloat(tip || 0);

  // 4. GÉNÉRATION DU NUMÉRO DE COMMANDE
  let orderNumber = "RG-" + Date.now().toString().slice(-6);
  if (typeof generateOrderNumber === 'function') {
    orderNumber = typeof ensureUniqueOrderNumber === 'function' 
      ? await ensureUniqueOrderNumber(generateOrderNumber()) 
      : await generateOrderNumber();
  }

  // 5. CONSTRUCTION DE L'OBJET COMMANDE (Payload Supabase)
  const orderPayload = {
    id: crypto.randomUUID(),
    order_number: orderNumber,
    client_id: window.currentUser.id,
    store_id: store.id,
    driver_id: null,
    subtotal: parseFloat(subtotal.toFixed(2)),
    delivery_base_fee: parseFloat(baseFee.toFixed(2)),
    delivery_distance_km: parseFloat(distance.toFixed(2)),
    delivery_per_km_fee: parseFloat(perKmFee.toFixed(2)),
    delivery_fee: parseFloat(delivery_fee.toFixed(2)),
    tax: parseFloat(tax.toFixed(2)),
    taxes: parseFloat(tax.toFixed(2)),
    total: parseFloat(total.toFixed(2)),
    tip: parseFloat(tip || 0).toFixed(2),
    status: 'pending',
    status_history: [{
      status: 'pending',
      time: new Date().toISOString(),
      note: 'Commande créée et payée par le client'
    }],
    client_name: window.currentUser.name || 'Client',
    client_phone: window.currentUser.phone || '',
    client_address: client_address,
    client_lat: client_lat || null,
    client_lng: client_lng || null,
    store_name: store.name || 'Commerce',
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

  // 6. INSERTION EN BASE DE DONNÉES
  try {
    const { data: order, error } = await supabaseClient
      .from('orders')
      .insert(orderPayload)
      .select()
      .single();

    if (error) {
      console.error("❌ [ORDERS] Erreur insertion:", error);
      return { order: null, error };
    }

    console.log("✅ [ORDERS] Commande créée avec succès:", order.order_number);

    // ==========================================
    // 7. 🚨 DÉDUCTION DU SOLDE DU CLIENT (WALLET)
    // ==========================================
    try {
      const tableName = 'profiles'; 
      const balanceColumn = 'wallet_balance'; 

      const currentBalance = parseFloat(window.currentUser[balanceColumn] || 0);
      const newBalance = Math.max(0, currentBalance - total); // Sécurité : empêche le solde négatif

      const { error: updateError } = await supabaseClient
        .from(tableName)
        .update({ [balanceColumn]: newBalance })
        .eq('id', window.currentUser.id);

      if (updateError) {
        console.error("❌ [ORDERS] Erreur mise à jour solde:", updateError);
        if (typeof showToast === 'function') {
          showToast("⚠️ Commande créée, mais erreur de mise à jour du solde. Contactez le support.");
        }
      } else {
        console.log(`✅ [ORDERS] Solde mis à jour : ${currentBalance}$ -> ${newBalance}$`);
        
        // Mise à jour en mémoire locale pour réactivité immédiate de l'UI
        window.currentUser[balanceColumn] = newBalance;
        if (window.appData.currentUser) {
          window.appData.currentUser[balanceColumn] = newBalance;
        }
        
        if (typeof updateWalletDisplay === 'function') updateWalletDisplay();
      }
    } catch (balanceErr) {
      console.error("❌ [ORDERS] Erreur critique déduction solde:", balanceErr);
    }
    // ==========================================

    // 8. POST-CRÉATION : Nettoyage et UI
    if (!window.appData.orders) window.appData.orders = [];
    window.appData.orders.unshift(order);

    if (typeof clearCart === 'function') clearCart();
    if (typeof updateCartUI === 'function') updateCartUI();
    if (typeof updateNotifBadge === 'function') updateNotifBadge();

    // Notification au commerce (Graceful fallback : ne bloque pas si l'Edge Function échoue)
    try {
      if (typeof showNotification === 'function' && store.owner_id) {
        await showNotification('🛒 Nouvelle commande', `Commande ${order.order_number} reçue`, 'order', store.owner_id);
      }
    } catch (notifErr) {
      console.warn("⚠️ [ORDERS] Notification échouée (non-bloquant, méthode de secours utilisée):", notifErr);
    }

    return { order, error: null };

  } catch (err) {
    console.error("❌ [ORDERS] Erreur critique globale:", err);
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