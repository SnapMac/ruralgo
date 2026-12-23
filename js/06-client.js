// ==========================================
// 👤 FICHIER 06 : FONCTIONS CLIENT
// ==========================================
// Rôle : Commerces, Panier, Commandes, Profil
// ==========================================

console.log("🔄 [06-client.js] Chargement des fonctions client...");

// ==========================================
// 🏪 AFFICHAGE DE LA LISTE DES COMMERCES (CLIENT)
// ==========================================
async function showClientStores() {
  // 🛡️ Bouclier page de remerciement
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('session_id') || urlParams.get('payment_success') === 'true') {
    console.log("🛡️ [BLOQUÉ] showClientStores annulé");
    return;
  }

  console.log("🏪 [CLIENT] Affichage de la page commerces...");

  // 1. Gestion des vues
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  const clientView = document.getElementById('view-client');
  if (clientView) {
    clientView.style.display = 'block';
    clientView.classList.add('active');
  }

  // Cacher les autres sections
  ['store-detail-section', 'client-orders-section', 'cart-section', 'client-profile-section', 'client-order-detail-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  // Afficher la section stores
  const storesSection = document.getElementById('stores-section');
  if (storesSection) storesSection.style.display = 'block';

  saveViewToHistory('view-client');

  // 2. ✅ CHARGER LES COMMERCES DEPUIS LA DB
  await loadStoresFromDB(true); // forceRefresh = true
  await loadProductsFromDB(true);
  await loadCategoriesFromDB(true);

  // 3. Afficher les commerces
  await afficherCommerces('stores-grid', 'openStoreDetail');
    window.setActiveNavItem('nav-client', 0);
}


// ==========================================
// 🏪 GÉNÉRATION DES CARTES DE COMMERCES (VERSION SÉCURISÉE)
// ==========================================
async function afficherCommerces(containerId, clickAction) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '<p style="text-align:center; padding:2rem; color:#6b7280;">⏳ Chargement des commerces...</p>';

  try {
    // ✅ Utiliser les données du cache DB
    const stores = window.appData.stores;
    
    if (!stores || stores.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1/-1; text-align:center; padding:3rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">🏪</div>
          <h3>Aucun commerce trouvé</h3>
          <p style="color:#ef4444;">Vérifiez que la table 'stores' contient des données actives.</p>
          <button class="btn btn-primary" onclick="showClientStores()" style="margin-top:1rem;">
            🔄 Réessayer
          </button>
        </div>
      `;
      return;
    }

    // Construction du HTML
    let html = '<div class="content-grid">';
    stores.forEach(store => {
      const status = typeof getStoreStatus === 'function' 
        ? getStoreStatus(store) 
        : { isOpen: true, color: '#10b981', badge: '🟢 Ouvert' };

      html += `
        <div class="store-card" onclick="${clickAction}('${store.id}')" 
             style="cursor:pointer; transition:transform 0.2s, box-shadow 0.2s;"
             onmouseover="this.style.transform='translateY(-4px)'; this.style.boxShadow='0 12px 24px rgba(0,0,0,0.1)'" 
             onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='none'">
          
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:1rem;">
            <div style="font-size:2.5rem; background:#f3f4f6; width:60px; height:60px; display:flex; align-items:center; justify-content:center; border-radius:12px;">
              ${store.icon || '🏪'}
            </div>
            <span style="background:${status.color}; color:white; padding:6px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">
              ${status.badge}
            </span>
          </div>
          
          <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1.25rem; font-weight:700;">${store.name}</h3>
          <p style="margin:0 0 0.5rem 0; color:#4b5563; font-size:0.9rem;">📍 ${store.address || 'Adresse non spécifiée'}</p>
          <p style="margin:0; color:#4b5563; font-size:0.9rem;">📞 ${store.phone || 'Non spécifié'}</p>

          <div style="margin-top:1.25rem; padding:8px 12px; border-radius:8px; font-size:0.85rem; color:#6b7280; background:#f9fafb;">
            <span>🕒</span>
            <span style="font-weight:600; color:#374151;">${store.opening_time || '08:00'} - ${store.closing_time || '18:00'}</span>
            <span style="color:#9ca3af;">(${store.open_days || 'Lun-Sam'})</span>
          </div>
        </div>
      `;
    });

    html += '</div>';
    container.innerHTML = html;

  } catch (error) {
    console.error("❌ [CLIENT] Erreur affichage commerces:", error);
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1; text-align:center; padding:2rem; color:#ef4444;">
        <p>❌ Erreur lors du chargement : ${error.message}</p>
        <button class="btn btn-primary" onclick="showClientStores()" style="margin-top:1rem;">
          🔄 Réessayer
        </button>
      </div>
    `;
  }
}


// ==========================================
// 🏪 DÉTAIL D'UN COMMERCE
// ==========================================
async function openStoreDetail(store_id) {
  console.log("🚀 [DEBUG] openStoreDetail called with ID:", store_id);
  
  // ✅ Récupérer le store depuis le cache DB
  const store = window.appData.stores.find(s => String(s.id) === String(store_id));
  
  if (!store) {
    console.error("💥 [DEBUG] Store not found. Available IDs:", window.appData.stores.map(s => s.id));
    showToast('❌ Commerce introuvable');
    return;
  }

  console.log("✅ [DEBUG] Store found:", store.name);

  // Afficher la vue client
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  const clientView = document.getElementById('view-client');
  if (clientView) {
    clientView.style.display = 'block';
    clientView.classList.add('active');
  }

  document.getElementById('stores-section').style.display = 'none';
  const detailSection = document.getElementById('store-detail-section');
  if (detailSection) detailSection.style.display = 'block';

  // ✅ Charger les produits du commerce depuis la DB
  const { data: storeProducts, error } = await supabaseClient
    .from('products')
    .select('*')
    .eq('store_id', store.id)
    .eq('available', true)
    .order('created_at', { ascending: false });

  if (error) console.error("❌ Erreur chargement produits:", error);
  const validProducts = storeProducts || [];

  // Charger les catégories
  const storeCats = [...new Set(validProducts.map(p => p.category_id))]
    .map(cid => window.appData.categories.find(c => String(c.id) === String(cid)))
    .filter(Boolean);

  let html = `<button class="back-btn" onclick="showClientStores()">← Retour aux commerces</button>`;
  html += `<div class="store-detail-header" style="display:flex; align-items:center; gap:1.5rem; margin-bottom:1.5rem; padding:1rem; background:white; border-radius:12px;">
    <div class="store-detail-icon" style="font-size:4rem;">${store.icon || '🏪'}</div>
    <div class="store-detail-info">
      <h2 style="margin:0; color:#0a1929;">${store.name}</h2>
      <p style="margin:0.3rem 0; color:#666;">${store.type || 'Commerce'} • ${store.address || ''}</p>
      <p style="margin:0.3rem 0; color:#10b981; font-weight:bold;">${validProducts.length} produit(s) disponible(s)</p>
    </div>
  </div>`;

  if (storeCats.length > 0) {
    html += `<div class="categories-bar" style="display:flex; gap:0.5rem; overflow-x:auto; padding-bottom:0.5rem; margin-bottom:1rem;">
      <button class="cat-btn active" onclick="filterClientProducts('${store.id}','all',this, window.currentStoreProducts)" style="padding:8px 16px; background:#0a1929; color:white; border:none; border-radius:20px; cursor:pointer;">
        🏷️ Tout (${validProducts.length})
      </button>`;
    storeCats.forEach(c => {
      const catCount = validProducts.filter(p => String(p.category_id) === String(c.id)).length;
      html += `<button class="cat-btn" onclick="filterClientProducts('${store.id}','${c.id}',this, window.currentStoreProducts)" style="padding:8px 16px; background:#f3f4f6; color:#374151; border:none; border-radius:20px; cursor:pointer;">
        ${c.icon || '📂'} ${c.name} (${catCount})
      </button>`;
    });
    html += `</div>`;
  }

  html += `<div class="products-grid" id="products-grid-detail" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap:1rem;"></div>`;

  html += `<div style="margin-top:2rem; text-align:center; padding-bottom: 2rem;">
    <button onclick="showMyCartProperly()" style="background:linear-gradient(135deg, #f5a623 0%, #d48a1b 100%); color:#0a1929; border:none; padding:1rem 2rem; border-radius:10px; font-size:1.1rem; font-weight:700; cursor:pointer;">
      🛒 Voir mon panier et Commander
    </button>
  </div>`;

  document.getElementById('store-detail-content').innerHTML = html;
  window.currentStoreProducts = validProducts;
  renderClientProductsGrid(store.id, 'all', validProducts);
  if (typeof updateInlineCartCount === 'function') updateInlineCartCount();
}




// ==========================================
// 🛒 RENDU DES PRODUITS (VERSION CORRIGÉE)
// ==========================================
function renderClientProductsGrid(storeId, categoryId, products) {
  const grid = document.getElementById('products-grid-detail');
  if (!grid) return;

  // Filtrer les produits
  let filtered = products || [];
  if (categoryId && categoryId !== 'all') {
    filtered = filtered.filter(p => String(p.category_id) === String(categoryId));
  }

  if (filtered.length === 0) {
    grid.innerHTML = '<p style="text-align:center; padding:2rem; color:#6b7280;">Aucun produit disponible.</p>';
    return;
  }

  grid.innerHTML = filtered.map(product => {
    // ✅ CORRECTION : Entourer l'ID de guillemets simples
    const productId = product.id;
    
    return `
      <div class="product-card" style="
        background:white;
        border-radius:10px;
        overflow:hidden;
        box-shadow:0 2px 8px rgba(0,0,0,0.1);
        transition:transform 0.2s;
      ">
        <div style="
          height:120px;
          background:#f3f4f6;
          display:flex;
          align-items:center;
          justify-content:center;
          font-size:3rem;
        ">
          ${product.icon || '📦'}
        </div>
        <div style="padding:1rem;">
          <h4 style="margin:0 0 0.5rem 0; color:#0a1929;">${product.name || 'Produit'}</h4>
          <p style="margin:0 0 0.5rem 0; color:#6b7280; font-size:0.85rem;">
            ${product.description || 'Aucune description'}
          </p>
          <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            margin-top:1rem;
          ">
            <strong style="color:#f5a623; font-size:1.2rem;">
              ${(product.price || 0).toFixed(2)} $
            </strong>
            <button 
              class="btn-add-to-cart"
              data-product-id="${productId}"
              style="
                padding:8px 16px;
                background:#10b981;
                color:white;
                border:none;
                border-radius:6px;
                cursor:pointer;
                font-weight:bold;
                font-size:0.85rem;
              "
            >
              🛒 Ajouter
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // ✅ ATTACHER LES EVENT LISTENERS APRÈS LE RENDU
  grid.querySelectorAll('.btn-add-to-cart').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const productId = btn.getAttribute('data-product-id');
      console.log('🛒 Ajout au panier:', productId);
      addToCart(productId);
    });
  });
}

function filterClientProducts(store_id, categoryId, btnElement, allProducts) {
  document.querySelectorAll('.categories-bar .cat-btn').forEach(btn => {
    btn.style.background = '#f3f4f6';
    btn.style.color = '#374151';
  });
  btnElement.style.background = '#0a1929';
  btnElement.style.color = 'white';
  renderClientProductsGrid(store_id, categoryId, allProducts);
}


// ✅ Déclarer cart globalement avec une valeur par défaut
if (typeof window.cart === 'undefined') {
  window.cart = [];
}

// Charger le panier depuis localStorage au démarrage
(function loadCartFromStorage() {
  try {
    const savedCart = localStorage.getItem('ruralgo_cart');
    if (savedCart) {
      window.cart = JSON.parse(savedCart);
      console.log(`🛒 [PANIER] ${window.cart.length} articles chargés depuis localStorage`);
    }
  } catch (error) {
    console.error('❌ [PANIER] Erreur chargement localStorage:', error);
    window.cart = [];
  }
})();

// Sauvegarder le panier dans localStorage
function saveCartToStorage() {
  try {
    localStorage.setItem('ruralgo_cart', JSON.stringify(window.cart));
  } catch (error) {
    console.error('❌ [PANIER] Erreur sauvegarde localStorage:', error);
  }
}




// ==========================================
// 🛒 AJOUTER AU PANIER
// ==========================================
function addToCart(productId) {
  console.log('🛒 [PANIER] Ajout produit:', productId);
  
  // Trouver le produit dans les données
  const product = (window.appData.products || []).find(p => String(p.id) === String(productId));
  
  if (!product) {
    console.error('❌ [PANIER] Produit introuvable:', productId);
    showToast('❌ Produit introuvable');
    return;
  }

  // Vérifier si le produit est déjà dans le panier
  const existingItem = window.cart.find(item => String(item.id) === String(productId));
  
  if (existingItem) {
    existingItem.qty = (existingItem.qty || 1) + 1;
    showToast(`✅ ${product.name} ajouté (quantité: ${existingItem.qty})`);
  } else {
    window.cart.push({
      id: product.id,
      name: product.name,
      price: parseFloat(product.price || 0),
      qty: 1,
      icon: product.icon || '📦',
      store_id: storeId,
      store_name: product.store_name || 'Commerce'
    });
    showToast(`✅ ${product.name} ajouté au panier`);
  }

  // Sauvegarder et mettre à jour l'affichage
  saveCartToStorage();
  updateCart();
}

function updateInlineCartCount() {
  const countEl = document.getElementById('inline-cart-count');
  if (countEl && cart) {
    const totalQty = cart.reduce((s, c) => s + c.qty, 0);
    countEl.textContent = totalQty;
  }
}

// ==========================================
// 🛒 METTRE À JOUR L'AFFICHAGE DU PANIER
// ==========================================
function updateCart() {
  console.log('🔄 [PANIER] Mise à jour de l\'affichage...');
  
  // ✅ SÉCURITÉ : Vérifier que cart existe
  if (!window.cart || !Array.isArray(window.cart)) {
    window.cart = [];
  }

  const cartCount = window.cart.reduce((sum, item) => sum + (item.qty || 1), 0);
  const cartTotal = window.cart.reduce((sum, item) => sum + ((item.price || 0) * (item.qty || 1)), 0);

  // Mettre à jour le compteur dans le header
  const countEl = document.getElementById('header-cart-count');
  if (countEl) {
    countEl.textContent = cartCount;
  }

  // Mettre à jour le total dans la barre de panier (si visible)
  const totalEl = document.getElementById('cart-total');
  if (totalEl) {
    totalEl.textContent = cartTotal.toFixed(2) + ' $';
  }

  // Mettre à jour la liste des articles (si la section panier est visible)
  const cartItemsEl = document.getElementById('cart-items');
  if (cartItemsEl) {
    renderCartItems(cartItemsEl);
  }

  console.log(`✅ [PANIER] ${cartCount} articles, Total: ${cartTotal.toFixed(2)} $`);
}



// ==========================================
// 🛒 RENDU DES ARTICLES DU PANIER
// ==========================================
function renderCartItems(container) {
  if (!container) return;

  if (window.cart.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🛒</div>
        <div class="empty-state-title">Votre panier est vide</div>
        <p>Ajoutez des produits pour commencer.</p>
        <button class="btn btn-primary" onclick="showClientStores()" style="margin-top:1rem;">
          🛍️ Voir les commerces
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = window.cart.map(item => `
    <div class="cart-item" style="
      display:flex;
      align-items:center;
      gap:1rem;
      padding:1rem;
      border-bottom:1px solid #e5e7eb;
    ">
      <div style="font-size:2.5rem;">${item.icon || '📦'}</div>
      <div style="flex:1;">
        <strong style="color:#0a1929;">${item.name}</strong>
        <br><span style="color:#6b7280; font-size:0.85rem;">${(item.price || 0).toFixed(2)} $ × ${item.qty || 1}</span>
      </div>
      <div style="display:flex; align-items:center; gap:0.5rem;">
        <button class="qty-btn" data-action="decrease" data-item-id="${item.id}" style="
          width:30px; height:30px;
          border-radius:50%;
          border:1px solid #0a1929;
          background:white;
          cursor:pointer;
          font-weight:bold;
        ">−</button>
        <span style="font-weight:bold; min-width:30px; text-align:center;">${item.qty || 1}</span>
        <button class="qty-btn" data-action="increase" data-item-id="${item.id}" style="
          width:30px; height:30px;
          border-radius:50%;
          border:1px solid #0a1929;
          background:white;
          cursor:pointer;
          font-weight:bold;
        ">+</button>
      </div>
      <strong style="color:#0a1929; min-width:80px; text-align:right;">
        ${((item.price || 0) * (item.qty || 1)).toFixed(2)} $
      </strong>
      <button class="btn-remove-item" data-item-id="${item.id}" style="
        background:none;
        border:none;
        color:#ef4444;
        cursor:pointer;
        font-size:1.2rem;
        padding:0.5rem;
      ">🗑️</button>
    </div>
  `).join('');

  // Attacher les event listeners
  attachCartItemListeners();
}



// ==========================================
// 🎯 EVENT LISTENERS POUR LE PANIER
// ==========================================
function attachCartItemListeners() {
  const container = document.getElementById('cart-items');
  if (!container) return;

  // Boutons + et -
  container.querySelectorAll('.qty-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const action = btn.getAttribute('data-action');
      const itemId = btn.getAttribute('data-item-id');
      
      if (action === 'increase') {
        increaseCartItemQty(itemId);
      } else if (action === 'decrease') {
        decreaseCartItemQty(itemId);
      }
    });
  });

  // Boutons supprimer
  container.querySelectorAll('.btn-remove-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const itemId = btn.getAttribute('data-item-id');
      removeFromCart(itemId);
    });
  });
}

function increaseCartItemQty(itemId) {
  const item = window.cart.find(i => String(i.id) === String(itemId));
  if (item) {
    item.qty = (item.qty || 1) + 1;
    saveCartToStorage();
    updateCart();
  }
}

function decreaseCartItemQty(itemId) {
  const item = window.cart.find(i => String(i.id) === String(itemId));
  if (item) {
    item.qty = (item.qty || 1) - 1;
    if (item.qty <= 0) {
      removeFromCart(itemId);
    } else {
      saveCartToStorage();
      updateCart();
    }
  }
}

function removeFromCart(itemId) {
  window.cart = window.cart.filter(i => String(i.id) !== String(itemId));
  saveCartToStorage();
  updateCart();
  showToast('🗑️ Article retiré du panier');
}





// 🆕 Fonction pour sauvegarder la remarque d'un produit
function updateRemarque(index, value) {
  if (cart[index]) {
    cart[index].remarque = value;
    localStorage.setItem('cart', JSON.stringify(cart));
    console.log("💬 Remarque sauvegardée pour", cart[index].name, ":", value);
  }
}


// ==========================================
// 🗑️ VIDER LE PANIER EN UN CLIC
// ==========================================
function clearCart() {
  if (cart.length === 0) {
    showToast('🛒 Le panier est déjà vide');
    return;
  }

  if (!confirm('🗑️ Vider complètement le panier ?')) return;

  cart = [];
  localStorage.removeItem('cart');
  updateCart();
  if (typeof updateInlineCartCount === 'function') updateInlineCartCount();
  showToast('✅ Panier vidé !');
}

function changeQty(i, d) {
  cart[i].qty += d;
  if (cart[i].qty <= 0) cart.splice(i, 1);
  updateCart();
}

function scrollToCart() {
  switchView('view-client');
  document.getElementById('stores-section').style.display = 'none';
  document.getElementById('store-detail-section').style.display = 'none';
  document.getElementById('client-orders-section').style.display = 'none';
  document.getElementById('client-order-detail-section').style.display = 'none';
  document.getElementById('client-profile-section').style.display = 'none';
  document.getElementById('cart-section').style.display = 'block';
  setTimeout(() => {
    document.getElementById('cart-section').scrollIntoView({ behavior: 'smooth' });
  }, 100);
  window.setActiveNavItem('nav-client', 2);
}

// ==========================================
// 🛒 AFFICHER LE PANIER
// ==========================================
function showMyCartProperly() {
  console.log('🛒 [PANIER] Affichage du panier...');

  // Cacher toutes les vues
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const clientView = document.getElementById('view-client');
  if (!clientView) {
    console.error('❌ [PANIER] Vue client introuvable');
    return;
  }
  clientView.style.display = 'block';
  clientView.classList.add('active');

  // Cacher toutes les sections
  ['stores-section', 'store-detail-section', 'client-orders-section', 
   'client-profile-section', 'client-order-detail-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  // Afficher la section panier
  const cartSection = document.getElementById('cart-section');
  if (!cartSection) {
    console.error('❌ [PANIER] Section cart-section introuvable');
    showToast('❌ Section panier introuvable');
    return;
  }
  cartSection.style.display = 'block';

  // Mettre à jour l'affichage
  updateCart();
}

// ==========================================
// 📦 COMMANDES CLIENT - VERSION FINALE
// ==========================================

function showClientOrders() {
  console.log("📦 [CLIENT] Affichage des commandes...");

  // Cacher toutes les vues
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const clientView = document.getElementById('view-client');
  if (!clientView) {
    console.error("❌ [CLIENT] Vue client introuvable !");
    return;
  }
  clientView.style.display = 'block';
  clientView.classList.add('active');

  // Cacher toutes les sections
  ['stores-section', 'store-detail-section', 'cart-section', 
   'client-profile-section', 'client-order-detail-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  const ordersSection = document.getElementById('client-orders-section');
  if (!ordersSection) {
    console.error("❌ [CLIENT] Section 'client-orders-section' introuvable !");
    return;
  }
  ordersSection.style.display = 'block';

  renderClientOrders();
  window.setActiveNavItem('nav-client', 1);
}

async function renderClientOrders() {
  const list = document.getElementById('client-orders-list');
  
  if (!list) {
    console.error("❌ [CLIENT] Conteneur 'client-orders-list' introuvable !");
    return;
  }

  list.innerHTML = '<div style="text-align:center; padding:2rem;">⏳ Chargement...</div>';

  try {
    if (!window.currentUser || !window.currentUser.id) {
      list.innerHTML = '<div style="text-align:center; padding:2rem;">🔑 Veuillez vous connecter</div>';
      return;
    }

    await loadOrdersFromDB(window.currentUser.id, 'client', true);
    const orders = window.appData.orders || [];

    if (orders.length === 0) {
      list.innerHTML = `
        <div style="text-align:center; padding:3rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">📦</div>
          <h3>Aucune commande</h3>
          <p>Vous n'avez pas encore passé de commande.</p>
          <button class="btn btn-primary" onclick="showClientStores()" style="margin-top:1rem;">
            🛍️ Commencer mes achats
          </button>
        </div>
      `;
      return;
    }

    // ✅ GÉNÉRER LE HTML SANS ONCLICK INLINE
    list.innerHTML = orders.map(order => {
      const statusMeta = getStatusMeta(order.status);
      const date = new Date(order.created_at || order.createdAt);
      const dateStr = date.toLocaleString('fr-CA');
      const orderNum = order.order_number || order.orderNumber || String(order.id).slice(0, 8);
      const canCancel = ['pending', 'confirmed'].includes(order.status);

      return `
        <div class="order-card" data-order-id="${order.id}" style="
          background:white;
          padding:1.25rem;
          border-radius:10px;
          border:1px solid #e5e7eb;
          border-left:5px solid ${statusMeta.color};
          box-shadow:0 2px 4px rgba(0,0,0,0.05);
          margin-bottom:1rem;
          cursor:pointer;
        ">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.75rem;">
            <div>
              <strong style="font-size:1.1rem; color:#0a1929;">Commande #${orderNum}</strong>
              <span style="display:block; font-size:0.8rem; color:#6b7280; margin-top:2px;">${dateStr}</span>
            </div>
            <span style="background:${statusMeta.color}; color:white; padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">
              ${statusMeta.label}
            </span>
          </div>

          <div style="font-size:0.9rem; color:#4b5563; margin-bottom:0.75rem; padding:0.75rem; background:#f9fafb; border-radius:6px;">
            <strong>🏪 Commerce :</strong> ${order.store_name || order.storeName || 'N/A'}<br>
            <strong>📍 Livraison :</strong> ${order.client_address || order.clientAddress || 'N/A'}<br>
            <strong>🚗 Livraison :</strong> ${(order.delivery_fee || order.deliveryFee || 0).toFixed(2)} $
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #e5e7eb; padding-top:0.75rem;">
            <span style="font-size:1.1rem; font-weight:bold; color:#0a1929;">
              💰 Total : ${(order.total || 0).toFixed(2)} $
            </span>
            <div style="display:flex; gap:0.5rem;">
              <button class="btn-view-detail" data-order-id="${order.id}" style="
                padding:6px 12px;
                background:#3b82f6;
                color:white;
                border:none;
                border-radius:6px;
                cursor:pointer;
                font-size:0.85rem;
              ">🔎 Détails</button>
              ${canCancel ? `
                <button class="btn-cancel-order" data-order-id="${order.id}" style="
                  padding:6px 12px;
                  background:#ef4444;
                  color:white;
                  border:none;
                  border-radius:6px;
                  cursor:pointer;
                  font-size:0.85rem;
                ">❌ Annuler</button>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    // ✅ ATTACHER LES EVENT LISTENERS APRÈS LE RENDU
    attachOrderCardListeners();

  } catch (error) {
    console.error("❌ [CLIENT] Erreur renderClientOrders:", error);
    list.innerHTML = `<div style="color:red; text-align:center; padding:2rem;">❌ Erreur : ${error.message}</div>`;
  }
}


// ==========================================
// 📦 COMMANDES CLIENT — STYLE UNIFIÉ COMMERCE
// ==========================================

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

// ==========================================
// 📦 CARTE DE COMMANDE CLIENT (SANS ONCLICK)
// ==========================================
function renderClientOrderCard(order) {
  const statusMeta = getClientOrderStatusMeta(order.status);
  
  const date = new Date(order.created_at || order.createdAt);
  const dateStr = date.toLocaleString('fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const items = order.items || [];
  const itemsHtml = items.map(item => {
    const qty = parseInt(item.qty || 1);
    const price = parseFloat(item.price || 0);
    const lineTotal = qty * price;
    return `
      <li style="margin-bottom:0.25rem;">
        ${qty} × ${item.name || 'Produit'}
        <span style="color:#10b981; font-weight:bold;">(${lineTotal.toFixed(2)} $)</span>
        ${item.remarque ? `<br><em style="color:#92400e; font-size:0.85rem;">💬 ${item.remarque}</em>` : ''}
      </li>
    `;
  }).join('');

  const orderNumber = order.order_number || order.orderNumber || String(order.id).slice(0, 8);
  const canCancel = ['pending', 'confirmed'].includes(order.status);

  return `
    <div class="order-card" 
         data-order-id="${order.id}"
         style="
           background:white;
           padding:1.25rem;
           border-radius:10px;
           border:1px solid #e5e7eb;
           border-left:5px solid ${statusMeta.color};
           box-shadow:0 2px 4px rgba(0,0,0,0.05);
           margin-bottom:1rem;
           cursor:pointer;
           transition:all 0.2s;
         "
         onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'"
         onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.05)'">
      
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.75rem; flex-wrap:wrap; gap:0.5rem;">
        <div>
          <strong style="font-size:1.1rem; color:#0a1929;">
            Commande #${orderNumber}
          </strong>
          <span style="display:block; font-size:0.8rem; color:#6b7280; margin-top:2px;">
            ${dateStr}
          </span>
        </div>
        <span style="background:${statusMeta.color}; color:white; padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">
          ${statusMeta.label}
        </span>
      </div>

      <div style="font-size:0.9rem; color:#4b5563; margin-bottom:0.75rem; padding:0.75rem; background:#f9fafb; border-radius:6px;">
        <strong style="color:#0a1929;">🏪 Commerce :</strong> ${order.store_name || order.storeName || 'Commerce'}<br>
        <strong style="color:#0a1929;">📍 Livraison :</strong> ${order.client_address || order.clientAddress || 'Adresse non spécifiée'}<br>
        <strong style="color:#0a1929;">🚗 Frais de livraison :</strong> ${(order.delivery_fee || order.deliveryFee || 0).toFixed(2)} $
      </div>

      ${items.length > 0 ? `
        <div style="margin-bottom:0.75rem;">
          <strong style="font-size:0.9rem; color:#0a1929;">🛒 Articles (${items.length}) :</strong>
          <ul style="margin:0.5rem 0 0 1.2rem; padding:0; font-size:0.85rem; color:#4b5563;">
            ${itemsHtml}
          </ul>
        </div>
      ` : ''}

      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #e5e7eb; padding-top:0.75rem; margin-top:0.75rem; flex-wrap:wrap; gap:0.5rem;">
        <span style="font-size:1.1rem; font-weight:bold; color:#0a1929;">
          💰 Total : ${(order.total || 0).toFixed(2)} $
        </span>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <button class="btn btn-sm btn-outline" data-action="view-order" data-order-id="${order.id}">
            🔎 Détails
          </button>
          ${canCancel ? `
            <button class="btn btn-sm btn-danger" data-action="cancel-order" data-order-id="${order.id}">
              ❌ Annuler
            </button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 📦 RENDU DES COMMANDES CLIENT (DB)
// ==========================================
async function renderClientOrders() {
  const list = document.getElementById('client-orders-list');
  
  if (!list) {
    console.error("❌ [CLIENT] Conteneur 'client-orders-list' introuvable !");
    return;
  }

  list.innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">⏳</div>
      <div class="empty-state-title">Chargement de vos commandes...</div>
    </div>
  `;

  try {
    if (!window.currentUser || !window.currentUser.id) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔑</div>
          <div class="empty-state-title">Connexion requise</div>
          <p>Veuillez vous connecter pour voir vos commandes.</p>
          <button class="btn btn-primary" onclick="openLoginModal()" style="margin-top:1rem;">
            Se connecter
          </button>
        </div>
      `;
      return;
    }

    await loadOrdersFromDB(window.currentUser.id, 'client', true);

    const orders = window.appData.orders || [];

    if (orders.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📦</div>
          <div class="empty-state-title">Aucune commande</div>
          <p>Vous n'avez pas encore passé de commande.</p>
          <button class="btn btn-primary" onclick="showClientStores()" style="margin-top:1rem;">
            🛍️ Commencer mes achats
          </button>
        </div>
      `;
      return;
    }

    list.innerHTML = orders.map(order => renderClientOrderCard(order)).join('');

    // ✅ ATTACHER LES EVENT LISTENERS APRÈS LE RENDU
    attachOrderCardListeners();

  } catch (error) {
    console.error("❌ [CLIENT] Erreur renderClientOrders:", error);
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">❌</div>
        <div class="empty-state-title">Erreur de chargement</div>
        <p>${error.message}</p>
        <button class="btn btn-primary" onclick="renderClientOrders()" style="margin-top:1rem;">
          🔄 Réessayer
        </button>
      </div>
    `;
  }
}

// ==========================================
// 🎯 EVENT DELEGATION POUR LES CARTES COMMANDE
// ==========================================
function attachOrderCardListeners() {
  const list = document.getElementById('client-orders-list');
  if (!list) return;

  // Boutons "Détails"
  list.querySelectorAll('.btn-view-detail').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const orderId = btn.getAttribute('data-order-id');
      console.log('🔎 Clic sur Détails pour:', orderId);
      showClientOrderDetail(orderId);
    });
  });

  // Boutons "Annuler"
  list.querySelectorAll('.btn-cancel-order').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const orderId = btn.getAttribute('data-order-id');
      console.log('❌ Clic sur Annuler pour:', orderId);
      cancelOrder(orderId);
    });
  });

  // Clic sur la carte entière
  list.querySelectorAll('.order-card').forEach(card => {
    card.addEventListener('click', (e) => {
      // Ignorer si on clique sur un bouton
      if (e.target.closest('button')) return;
      const orderId = card.getAttribute('data-order-id');
      showClientOrderDetail(orderId);
    });
  });
}




// ==========================================
// 📦 DÉTAIL D'UNE COMMANDE
// ==========================================
function showClientOrderDetail(orderId) {
  console.log('📋 Affichage détail commande:', orderId);
  
  const order = (window.appData.orders || []).find(o => String(o.id) === String(orderId));
  if (!order) {
    showToast('❌ Commande introuvable');
    return;
  }

  // Cacher les sections
  ['stores-section', 'store-detail-section', 'cart-section', 
   'client-orders-section', 'client-profile-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  const detailSection = document.getElementById('client-order-detail-section');
  if (!detailSection) {
    console.error("❌ Section 'client-order-detail-section' introuvable");
    return;
  }
  detailSection.style.display = 'block';

  const statusMeta = getStatusMeta(order.status);
  const date = new Date(order.created_at || order.createdAt);
  const dateStr = date.toLocaleString('fr-CA');
  const orderNum = order.order_number || order.orderNumber || String(order.id).slice(0, 8);

  const items = order.items || [];
  const itemsHtml = items.map(item => {
    const qty = parseInt(item.qty || 1);
    const price = parseFloat(item.price || 0);
    const lineTotal = qty * price;
    return `
      <div style="display:flex; align-items:center; gap:1rem; padding:0.8rem; border-bottom:1px solid #eee;">
        <div style="font-size:2rem;">${item.icon || '📦'}</div>
        <div style="flex:1;">
          <strong>${item.name || 'Produit'}</strong>
          <br><span style="color:#666; font-size:0.85rem;">Qté: ${qty} × ${price.toFixed(2)}$</span>
        </div>
        <strong style="color:#0a1929;">${lineTotal.toFixed(2)} $</strong>
      </div>
    `;
  }).join('');

  const content = document.getElementById('client-order-detail-content');
  if (content) {
    content.innerHTML = `
      <button class="btn-back-orders" style="margin-bottom:1rem; padding:8px 16px; background:#6b7280; color:white; border:none; border-radius:6px; cursor:pointer;">
        ← Retour aux commandes
      </button>
      
      <div style="background:white; padding:1.5rem; border-radius:10px; box-shadow:0 2px 8px rgba(0,0,0,0.1); margin-bottom:1.5rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
          <div>
            <h2 style="color:#0a1929; margin:0;">Commande #${orderNum}</h2>
            <p style="color:#6b7280; margin:0.5rem 0 0 0;">${dateStr}</p>
          </div>
          <span style="background:${statusMeta.color}; color:white; padding:6px 14px; border-radius:20px; font-weight:bold;">
            ${statusMeta.label}
          </span>
        </div>
      </div>

      <div style="background:white; padding:1.5rem; border-radius:10px; box-shadow:0 2px 8px rgba(0,0,0,0.1); margin-bottom:1.5rem;">
        <h3 style="color:#0a1929; margin-bottom:1rem;">🛒 Articles</h3>
        ${itemsHtml || '<p style="color:#6b7280;">Aucun article</p>'}
      </div>

      <div style="background:white; padding:1.5rem; border-radius:10px; box-shadow:0 2px 8px rgba(0,0,0,0.1); margin-bottom:1.5rem;">
        <h3 style="color:#0a1929; margin-bottom:1rem;">💰 Facturation</h3>
        <div style="display:grid; gap:0.5rem;">
          <div style="display:flex; justify-content:space-between; padding:0.5rem 0; border-bottom:1px solid #eee;">
            <span>Sous-total</span>
            <strong>${(order.subtotal || 0).toFixed(2)} $</strong>
          </div>
          <div style="display:flex; justify-content:space-between; padding:0.5rem 0; border-bottom:1px solid #eee;">
            <span>Livraison</span>
            <strong>${(order.delivery_fee || order.deliveryFee || 0).toFixed(2)} $</strong>
          </div>
          <div style="display:flex; justify-content:space-between; padding:0.5rem 0; border-bottom:1px solid #eee;">
            <span>Taxes</span>
            <strong>${(order.tax || 0).toFixed(2)} $</strong>
          </div>
          <div style="display:flex; justify-content:space-between; padding:0.75rem 0; font-size:1.2rem; font-weight:bold; color:#0a1929;">
            <span>TOTAL</span>
            <span>${(order.total || 0).toFixed(2)} $</span>
          </div>
        </div>
      </div>

      ${['pending', 'confirmed'].includes(order.status) ? `
        <button class="btn-cancel-detail" data-order-id="${order.id}" style="
          width:100%;
          padding:12px;
          background:#ef4444;
          color:white;
          border:none;
          border-radius:8px;
          cursor:pointer;
          font-size:1rem;
          font-weight:bold;
        ">❌ Annuler la commande</button>
      ` : ''}
    `;

    // Attacher les listeners
    const backBtn = content.querySelector('.btn-back-orders');
    if (backBtn) {
      backBtn.addEventListener('click', showClientOrders);
    }

    const cancelBtn = content.querySelector('.btn-cancel-detail');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        const id = cancelBtn.getAttribute('data-order-id');
        cancelOrder(id);
      });
    }
  }
}

// ==========================================
// 🛒 PASSER LA COMMANDE
// ==========================================
// ==========================================
// 💳 SYSTÈME DE COMMANDE COMPLET ET SÉCURISÉ
// ==========================================

// ==========================================
// 💳 AFFICHAGE DU RÉCAPITULATIF DANS LA PAGE DU PANIER
// ==========================================
function updateCartSummary() {
  const cartItems = window.cart || [];
  const user = window.currentUser;
  
  console.log("🔍 DEBUG PANIER:", cartItems);

  if (!user || cartItems.length === 0) {
    console.log("⚠️ Panier vide ou utilisateur non connecté");
    return;
  }

  // 1. Calcul du sous-total (Nettoyage robuste des prix)
  let subtotal = 0;
  cartItems.forEach(item => {
    const cleanPrice = parseFloat(String(item.price).replace(/[^\d.-]/g, '')) || 0;
    const qty = parseInt(item.qty) || 1;
    subtotal += (cleanPrice * qty);
  });

  // 2. Calcul de la distance et frais de livraison (7$ + 1$/km)
  const baseFee = 7.00;
  const perKmFee = 1.00;
  const taxRate = 0.14975;
  let distance = 5.0; // Valeur par défaut si pas de coordonnées

  const storeId = window.cart?.store_id || window.cart?.storeId || window.currentStoreId || (cartItems[0] ? (cartItems[0].store_id || cartItems[0].storeId) : null);
  
  if (storeId && user.lat && user.lng) {
    const store = (window.appData.stores || []).find(s => String(s.id) === String(storeId));
    if (store && store.lat && store.lng) {
      const R = 6371; 
      const dLat = (store.lat - user.lat) * Math.PI / 180;
      const dLon = (store.lng - user.lng) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(user.lat * Math.PI / 180) * Math.cos(store.lat * Math.PI / 180) *
                Math.sin(dLon/2) * Math.sin(dLon/2);
      distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      console.log(`📏 Distance calculée : ${distance.toFixed(2)} km`);
    }
  }

  const delivery_fee = baseFee + (perKmFee * distance);
  const tax = subtotal * taxRate;
  const total = subtotal + delivery_fee + tax;

  console.log(`💰 Calculs FINAUX: Sous-total=${subtotal.toFixed(2)}$, Livraison=${delivery_fee.toFixed(2)}$, Taxes=${tax.toFixed(2)}$, Total=${total.toFixed(2)}$`);

  // 3. Mise à jour du DOM (ON CIBLE TOUS LES IDS POSSIBLES pour être sûr à 100%)
  const setText = (ids, value) => {
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = value + ' $';
    });
  };

  setText(['cart-subtotal', 'subtotal'], subtotal.toFixed(2));
  setText(['cart-delivery-fee', 'delivery-fee'], delivery_fee.toFixed(2));
  setText(['cart-taxes', 'taxes'], tax.toFixed(2));
  setText(['cart-total', 'total'], total.toFixed(2));

  // Adresse
  const clientAddress = user.address || user.adresse || 'Adresse non spécifiée';
  const elAddress = document.getElementById('cart-delivery-address');
  if (elAddress) elAddress.textContent = clientAddress;

  // Solde
  const currentBalance = parseFloat(user.wallet_balance || 0);
  const elBalance = document.getElementById('cart-wallet-balance');
  if (elBalance) elBalance.textContent = currentBalance.toFixed(2) + ' $';

  // Gestion du bouton
  const btnCheckout = document.getElementById('btn-go-to-checkout');
  const warning = document.getElementById('cart-balance-warning');
  
  if (btnCheckout && warning) {
    if (currentBalance < total) {
      warning.style.display = 'block';
      btnCheckout.disabled = true;
      btnCheckout.style.background = '#cbd5e1';
      btnCheckout.style.cursor = 'not-allowed';
      btnCheckout.textContent = '⚠️ Solde insuffisant';
    } else {
      warning.style.display = 'none';
      btnCheckout.disabled = false;
      btnCheckout.style.background = '#f5a623';
      btnCheckout.style.cursor = 'pointer';
      btnCheckout.textContent = '💳 Passer la commande →';
    }
  }
}

// ==========================================
// 💳 AFFICHER LA PAGE DE CONFIRMATION
// ==========================================
function showCheckoutConfirmation() {
  const cartItems = window.cart || [];
  if (cartItems.length === 0) return showToast("❌ Votre panier est vide");

  const user = window.currentUser;
  if (!user) return showToast("❌ Veuillez vous connecter");

  // 1. Calculs identiques et robustes
  let subtotal = 0;
  cartItems.forEach(item => {
    const cleanPrice = parseFloat(String(item.price).replace(/[^\d.-]/g, '')) || 0;
    const qty = parseInt(item.qty) || 1;
    subtotal += (cleanPrice * qty);
  });

  const baseFee = 7.00;
  const perKmFee = 1.00;
  const taxRate = 0.14975;
  let distance = 5.0;

  const storeId = window.cart?.store_id || window.cart?.storeId || window.currentStoreId || (cartItems[0] ? (cartItems[0].store_id || cartItems[0].storeId) : null);
  
  if (storeId && user.lat && user.lng) {
    const store = (window.appData.stores || []).find(s => String(s.id) === String(storeId));
    if (store && store.lat && store.lng) {
      const R = 6371;
      const dLat = (store.lat - user.lat) * Math.PI / 180;
      const dLon = (store.lng - user.lng) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(user.lat * Math.PI / 180) * Math.cos(store.lat * Math.PI / 180) *
                Math.sin(dLon/2) * Math.sin(dLon/2);
      distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    }
  }

  const delivery_fee = baseFee + (perKmFee * distance);
  const tax = subtotal * taxRate;
  const total = subtotal + delivery_fee + tax;
  const currentBalance = parseFloat(user.wallet_balance || 0);

  // 2. Stockage des données
  window.pendingOrderData = {
    store_id: storeId,
    items: cartItems,
    client_address: user.address || user.adresse || 'Adresse non spécifiée',
    client_lat: user.lat || null,
    client_lng: user.lng || null,
    delivery_distance_km: distance,
    tip: 0,
    total_amount: total
  };

  console.log("✅ [PANIER] Données prêtes pour l'envoi:", window.pendingOrderData);

  // 3. Affichage
  document.getElementById('checkout-confirmation-section').style.display = 'block';
  document.getElementById('checkout-confirm-total').textContent = total.toFixed(2) + ' $';
  document.getElementById('checkout-confirm-remaining').textContent = (currentBalance - total).toFixed(2) + ' $';

  document.getElementById('checkout-confirmation-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function hideCheckoutConfirmation() {
  document.getElementById('checkout-confirmation-section').style.display = 'none';
}

// ==========================================
// 💳 CONFIRMER ET PAYER
// ==========================================
async function confirmAndPay() {
  if (!window.pendingOrderData) {
    showToast("❌ Erreur: Données de commande manquantes");
    return;
  }

  const btnConfirm = document.getElementById('btn-final-confirm');
  if (btnConfirm) {
    btnConfirm.disabled = true;
    btnConfirm.textContent = '⏳ Traitement...';
  }

  console.log("🚀 [PANIER] Envoi des données à createOrder:", window.pendingOrderData);

  const { order, error } = await window.createOrder(window.pendingOrderData);

  if (error) {
    // ✅ CECI VA NOUS DONNER L'ERREUR EXACTE EN TEXTE
    console.error("❌ [PANIER] Erreur détaillée :", JSON.stringify(error, null, 2));
    
    const msg = error.message || (error.error && error.error.message) || "Erreur inconnue";
    showToast("❌ " + msg);
    
    if (btnConfirm) {
      btnConfirm.disabled = false;
      btnConfirm.textContent = '✅ Confirmer et Payer';
    }
    return;
  }

  // SUCCÈS
  showToast(`✅ Commande ${order.order_number} payée avec succès !`);
  window.pendingOrderData = null;

  if (typeof showClientOrders === 'function') showClientOrders();
  else if (typeof goToMyOrders === 'function') goToMyOrders();
}



// ==========================================
// ❌ ANNULER UNE COMMANDE
// ==========================================
async function cancelOrder(orderId) {
  if (!confirm('Voulez-vous vraiment annuler cette commande ?')) return;
  
  const order = (window.appData.orders || []).find(o => String(o.id) === String(orderId));
  if (!order) {
    showToast('❌ Commande introuvable');
    return;
  }

  try {
    showToast('⏳ Annulation en cours...');
    
    const { error } = await supabaseClient
      .from('orders')
      .update({ status: 'cancelled' })
      .eq('id', orderId);

    if (error) throw error;

    order.status = 'cancelled';
    showToast('✅ Commande annulée');
    renderClientOrders();
  } catch (error) {
    console.error('❌ Erreur annulation:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// 👤 PROFIL CLIENT
// ==========================================
// ==========================================
// ✏️ MODIFIER LE PROFIL (TOUS LES RÔLES)
// ==========================================
window.openEditProfileModal = function () {
  if (!window.currentUser || !window.currentUser.id) {
    showToast('🔑 Veuillez vous connecter');
    return;
  }

  const user = window.currentUser;

  // Supprimer l'ancienne modale si elle existe
  const oldModal = document.getElementById('edit-profile-modal');
  if (oldModal) oldModal.remove();

  const modal = document.createElement('div');
  modal.id = 'edit-profile-modal';
  modal.className = 'modal-bg show';
  modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.5); z-index:9999; display:flex; justify-content:center; align-items:center;';
  modal.innerHTML = `
    <div style="background:white; padding:2rem; border-radius:12px; width:90%; max-width:500px; position:relative; max-height:90vh; overflow-y:auto;">
      <button onclick="document.getElementById('edit-profile-modal').remove()" 
              style="position:absolute; top:1rem; right:1rem; background:none; border:none; font-size:1.5rem; cursor:pointer; color:#6b7280;">&times;</button>
      
      <h2 style="margin-bottom:1.5rem; color:#0a1929;">✏️ Modifier mon profil</h2>
      
      <form onsubmit="saveProfile(event)">
        <div style="margin-bottom:1rem;">
          <label style="display:block; font-weight:600; margin-bottom:0.5rem; color:#374151;">Nom complet *</label>
          <input type="text" id="ep-name" required value="${user.name || ''}" 
                 style="width:100%; padding:0.6rem; border:1px solid #d1d5db; border-radius:6px; font-size:0.95rem;">
        </div>
        
        <div style="margin-bottom:1rem;">
          <label style="display:block; font-weight:600; margin-bottom:0.5rem; color:#374151;">Téléphone *</label>
          <input type="tel" id="ep-phone" required value="${user.phone || ''}" 
                 style="width:100%; padding:0.6rem; border:1px solid #d1d5db; border-radius:6px; font-size:0.95rem;">
        </div>
        
        <div style="margin-bottom:1.5rem;">
          <label style="display:block; font-weight:600; margin-bottom:0.5rem; color:#374151;">Adresse</label>
          <input type="text" id="ep-address" value="${user.address || ''}" 
                 style="width:100%; padding:0.6rem; border:1px solid #d1d5db; border-radius:6px; font-size:0.95rem;">
        </div>
        
        <div style="display:flex; gap:0.75rem; justify-content:flex-end;">
          <button type="button" onclick="document.getElementById('edit-profile-modal').remove()" 
                  style="padding:0.6rem 1.2rem; background:#f3f4f6; color:#374151; border:none; border-radius:6px; cursor:pointer; font-weight:600;">
            Annuler
          </button>
          <button type="submit" 
                  style="padding:0.6rem 1.2rem; background:#10b981; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:600;">
            💾 Enregistrer
          </button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);
};

// ==========================================
// 💾 SAUVEGARDE DU PROFIL (TOUS LES RÔLES)
// ==========================================
window.saveProfile = async function (e) {
  if (e) e.preventDefault();

  if (!window.currentUser || !window.currentUser.id) {
    showToast('❌ Vous devez être connecté');
    return;
  }

  const nameField = document.getElementById('ep-name');
  const phoneField = document.getElementById('ep-phone');
  const addrField = document.getElementById('ep-address');

  if (!nameField || !phoneField) {
    showToast('❌ Formulaire invalide');
    return;
  }

  const newName = nameField.value.trim();
  const newPhone = phoneField.value.trim();
  const newAddress = addrField ? addrField.value.trim() : '';

  if (!newName || !newPhone) {
    showToast('❌ Nom et téléphone sont obligatoires');
    return;
  }

  try {
    showToast('⏳ Sauvegarde en cours...');

    const updateData = {
      name: newName,
      phone: newPhone,
      address: newAddress
    };

    const { error } = await supabaseClient
      .from('profiles')
      .update(updateData)
      .eq('id', window.currentUser.id);

    if (error) throw error;

    // Mettre à jour en mémoire
    window.currentUser.name = newName;
    window.currentUser.phone = newPhone;
    window.currentUser.address = newAddress;
    localStorage.setItem('currentUser', JSON.stringify(window.currentUser));

    // Fermer la modale
    const modal = document.getElementById('edit-profile-modal');
    if (modal) modal.remove();

    showToast('✅ Profil mis à jour !');

    // Rafraîchir l'interface
    if (typeof updateAuthUI === 'function') {
      updateAuthUI(window.currentUser);
    }

  } catch (err) {
    console.error('❌ Erreur sauvegarde:', err);
    showToast('❌ Erreur : ' + err.message);
  }
};

// ==========================================
// 🔍 RECHERCHE GLOBALE
// ==========================================
let searchTimeout;
function handleSearch(query) {
  clearTimeout(searchTimeout);
  const suggestionsDiv = document.getElementById('search-suggestions');
  if (!suggestionsDiv) return;
  if (!query || query.length < 2) {
    suggestionsDiv.style.display = 'none';
    return;
  }
  searchTimeout = setTimeout(() => {
    performSearch(query.toLowerCase());
  }, 300);
}

async function performSearch(query) {
  const suggestionsDiv = document.getElementById('search-suggestions');
  if (!suggestionsDiv) return;
  let results = [];

  if (typeof products !== 'undefined' && Array.isArray(products)) {
    const matchingProducts = products.filter(p =>
      p.available && (p.name.toLowerCase().includes(query) || (p.description && p.description.toLowerCase().includes(query)))
    ).slice(0, 5);
    matchingProducts.forEach(p => {
      const store = stores.find(s => String(s.id) === String(p.store_id));
      results.push({
        type: 'product', id: p.id, store_id: p.store_id,
        icon: '🛍️', title: p.name,
        subtitle: `${store ? store.name : 'Commerce'} • ${p.price} $`
      });
    });
  }

  if (typeof stores !== 'undefined' && Array.isArray(stores)) {
    const matchingStores = stores.filter(s =>
      s.name.toLowerCase().includes(query) || (s.type && s.type.toLowerCase().includes(query))
    ).slice(0, 3);
    matchingStores.forEach(s => {
      results.push({
        type: 'store', id: s.id, icon: s.icon || '🏪',
        title: s.name, subtitle: s.type || 'Commerce'
      });
    });
  }

  if (results.length === 0) {
    suggestionsDiv.innerHTML = '<div style="text-align:center; color:#999; padding:1rem;">Aucun résultat</div>';
  } else {
    suggestionsDiv.innerHTML = results.map(r => `
      <div style="padding:0.8rem; cursor:pointer; border-bottom:1px solid #eee; display:flex; align-items:center; gap:1rem;"
           onclick="handleSearchClick('${r.type}', '${r.id}', '${r.store_id || ''}')">
        <div style="font-size:1.5rem;">${r.icon}</div>
        <div style="flex:1;">
          <div style="font-weight:bold; color:#0a1929;">${r.title}</div>
          <div style="font-size:0.85rem; color:#666;">${r.subtitle}</div>
        </div>
      </div>
    `).join('');
  }
  suggestionsDiv.style.display = 'block';
}

function handleSearchClick(type, id, store_id) {
  const suggestionsDiv = document.getElementById('search-suggestions');
  if (suggestionsDiv) suggestionsDiv.style.display = 'none';
  const searchInput = document.getElementById('global-search');
  if (searchInput) searchInput.value = '';

  if (type === 'product') {
    if (typeof openStoreDetail === 'function') openStoreDetail(store_id);
  } else if (type === 'store') {
    if (typeof openStoreDetail === 'function') openStoreDetail(id);
  }
}

// ==========================================
// ✅ FIN DU CHARGEMENT
// ==========================================
// ==========================================
// 🏪 AFFICHAGE DES COMMERCES SUR LA LANDING PAGE
// ==========================================
// ==========================================
// 🏪 AFFICHAGE DES COMMERCES SUR LA LANDING PAGE
// ==========================================
// ✅ NOUVEAU : Filtre par forfait (Croissance + Partenaire Plus)
// ✅ NOUVEAU : Même design que la page "Commerces"
// ==========================================
function renderLandingStores() {
  const g = document.getElementById('landing-stores-grid');
  if (!g) return;

  // 🔥 FILTRE : Seulement les commerces Croissance (3) et Partenaire Plus (4)
  const activeStores = stores.filter(s =>
    s.status === 'active' &&
    (s.forfait === 3 || s.forfait === 4 || s.forfait === '3' || s.forfait === '4')
  );

  if (activeStores.length === 0) {
    g.innerHTML = '<p style="text-align:center; color:#666; grid-column:1/-1; padding:2rem; background:white; border-radius:12px;">🏪 Aucun commerce partenaire disponible pour le moment.</p>';
    return;
  }

  // 🔥 MÊME DESIGN que la page "Commerces" (cartes avec hover)
  g.innerHTML = activeStores.map(s => {
    const count = products.filter(p => String(p.store_id) === String(s.id) && p.available).length;

    // Badge selon le forfait
    const badge = s.forfait === 4 || s.forfait === '4'
      ? '<span style="position:absolute; top:10px; right:10px; background:#f5a623; color:#0a1929; font-size:0.7rem; padding:4px 10px; border-radius:20px; font-weight:bold; box-shadow:0 2px 8px rgba(245,166,35,0.3);">👑 PREMIUM</span>'
      : '<span style="position:absolute; top:10px; right:10px; background:#0a1929; color:white; font-size:0.7rem; padding:4px 10px; border-radius:20px; font-weight:bold; box-shadow:0 2px 8px rgba(10,25,41,0.3);">🚀 CROISSANCE</span>';

    return `
      <div onclick="openStoreFromLanding('${s.id}')" 
        style="background:white; border-radius:12px; padding:1.5rem; border:1px solid #e5e7eb; cursor:pointer; text-align:center; transition: all 0.3s ease; box-shadow: 0 2px 8px rgba(0,0,0,0.05); position:relative; overflow:hidden;"
        onmouseover="this.style.transform='translateY(-5px)'; this.style.boxShadow='0 10px 20px rgba(0,0,0,0.1)'; this.style.borderColor='#f5a623'"
        onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 8px rgba(0,0,0,0.05)'; this.style.borderColor='#e5e7eb'">
        ${badge}
        <div style="font-size:3rem; margin-bottom:1rem;">${s.icon || '🏪'}</div>
        <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1.1rem; font-weight:700;">${s.name}</h3>
        <p style="margin:0 0 0.5rem 0; color:#f5a623; font-size:0.85rem; font-weight:600;">${s.type || 'Commerce'}</p>
        <p style="margin:0 0 1rem 0; color:#6b7280; font-size:0.85rem;">📍 ${s.address || 'Adresse non précisée'}</p>
        <p style="color:#0a1929; font-size:0.85rem; margin-top:0.5rem; font-weight:bold;">📦 ${count} produit(s)</p>
        <div style="padding:0.6rem; background:#0a1929; color:white; border-radius:6px; font-weight:bold; font-size:0.9rem; margin-top:1rem;">
          Voir les produits →
        </div>
      </div>
    `;
  }).join('');

  console.log(`✅ [LANDING] ${activeStores.length} commerces partenaires affichés (Croissance + Premium)`);
}

function openStoreFromLanding(store_id) {
  if (!currentUser) {
    showToast('🔑 Connectez-vous pour voir les commerces');
    setTimeout(() => openChooseTypeModal(), 1000);
    return;
  }
  openStoreDetail(store_id);
}

function openStoreFromLanding(store_id) {
  if (!currentUser) {
    showToast('🔑 Connectez-vous pour voir les commerces');
    setTimeout(() => openChooseTypeModal(), 1000);
    return;
  }
  openStoreDetail(store_id);
}
console.log("✅ [06-client.js] Fonctions client chargées !");




// ==========================================
// 📦 MÉTA STATUT COMMANDE
// ==========================================
function getClientOrderStatusMeta(status) {
  const statuses = {
    'pending':          { label: '⏳ En attente',       color: '#f59e0b' },
    'confirmed':        { label: '✅ Confirmée',        color: '#3b82f6' },
    'in_progress':      { label: '🚚 En préparation',   color: '#3b82f6' },
    'searching_driver': { label: '🔍 Recherche livreur', color: '#8b5cf6' },
    'driver_assigned':  { label: '🚗 Livreur assigné',  color: '#8b5cf6' },
    'driver_to_store':  { label: '🛣️ En route commerce', color: '#8b5cf6' },
    'at_store':         { label: '🏪 Au commerce',      color: '#8b5cf6' },
    'picked_up':        { label: '📦 Récupérée',        color: '#3b82f6' },
    'driver_to_client': { label: '🚗 En route client',  color: '#3b82f6' },
    'delivered':        { label: '✅ Livrée',           color: '#10b981' },
    'completed':        { label: '✅ Terminée',         color: '#10b981' },
    'cancelled':        { label: '❌ Annulée',          color: '#ef4444' }
  };
  return statuses[status] || { label: '❓ Inconnu', color: '#6b7280' };
}



// ==========================================
// 👤 DASHBOARD CLIENT — ENRICHIS
// ==========================================

/**
 * Point d'entrée : charge tout le dashboard client
 * Appelé par showClientStores() / goHome()
 */
async function loadClientDashboard() {
  console.log("👤 [CLIENT] Chargement du dashboard...");

  if (!window.currentUser || !window.currentUser.id) return;

  // Nom dans la bannière
  const nameEl = document.getElementById('client-dashboard-name');
  if (nameEl) nameEl.textContent = window.currentUser.name || 'Client';

  try {
    // Charger les données (fallback autonome si 18-orders.js absent)
    let orders = [];
    if (typeof window.getClientOrders === 'function') {
      const result = await window.getClientOrders(window.currentUser.id);
      orders = result.data || [];
    } else {
      const { data } = await supabaseClient
        .from('orders')
        .select('*')
        .eq('client_id', window.currentUser.id)
        .order('created_at', { ascending: false });
      orders = data || [];
    }

    window._clientOrders = orders;

    // Rendu des 4 blocs
    renderClientActiveDelivery(orders);
    renderClientStats(orders);
    renderClientRecentProducts(orders);
    updateQuickCartCount();

    if (window.RuralGoBannerState) {
      window.RuralGoBannerState.sync('client', { orders });
    }

    console.log("✅ [CLIENT] Dashboard chargé:", orders.length, "commandes");

  } catch (err) {
    console.error("❌ [CLIENT] Erreur dashboard:", err);
  }
}

// ==========================================
// 🚚 1. LIVRAISON EN COURS
// ==========================================

const ACTIVE_STATUSES = [
  'confirmed', 'searching_driver', 'driver_assigned',
  'driver_to_store', 'at_store', 'picked_up', 'driver_to_client'
];

function renderClientActiveDelivery(orders) {
  const container = document.getElementById('client-active-delivery');
  const section = document.getElementById('client-active-delivery-container');
  if (!container) return;

  const active = orders.find(o => ACTIVE_STATUSES.includes(o.status));

  // Masquer la section si aucune commande active
  if (!active) {
    if (section) section.style.display = 'none';
    return;
  }
  if (section) section.style.display = 'block';

  const progress = computeDeliveryProgress(active.status);
  const eta = computeDeliveryETA(active);
  const route = `${active.store_name || 'Commerce'} → ${shortenAddress(active.client_address)}`;
  const statusLabel = getDeliveryStatusLabel(active.status);
  const distance = active.delivery_distance_km ? `${active.delivery_distance_km} km` : '—';

  container.innerHTML = `
    <div class="active-delivery-card" data-order-id="${active.id}">
      <div class="active-delivery-top">
        <div class="active-delivery-icon">📦</div>
        <div class="active-delivery-title-group">
          <h4 class="active-delivery-title">Livraison en cours</h4>
          <p class="active-delivery-route">${route}</p>
        </div>
        <div class="active-delivery-eta">${eta}</div>
      </div>

      <div class="active-delivery-progress">
        <div class="active-delivery-progress-bar" style="width: ${progress}%;"></div>
      </div>

      <div class="active-delivery-bottom">
        <div class="active-delivery-status">
          <span class="active-delivery-status-dot"></span>
          ${statusLabel}
        </div>
        <div class="active-delivery-distance">${distance}</div>
      </div>

      <div class="active-delivery-actions">
        <button class="btn btn-sm btn-outline" onclick="showClientOrderDetail('${active.id}')">
          👁️ Détails
        </button>
        ${active.driver_name ? `
          <a class="btn btn-sm btn-primary" href="tel:${active.client_phone || ''}" style="text-decoration:none;">
            📞 Livreur
          </a>
        ` : ''}
      </div>
    </div>
  `;
}

/**
 * Progression selon le statut (0-100%)
 */
function computeDeliveryProgress(status) {
  const map = {
    'confirmed': 15,
    'searching_driver': 30,
    'driver_assigned': 45,
    'driver_to_store': 60,
    'at_store': 70,
    'picked_up': 80,
    'driver_to_client': 92
  };
  return map[status] || 10;
}

/**
 * ETA estimée (vitesse rurale ~40 km/h + 10 min préparation)
 */
function computeDeliveryETA(order) {
  const km = parseFloat(order.delivery_distance_km || 0);
  const speedKmh = 40;
  const prepMin = order.status === 'driver_to_client' ? 5 : 15;
  const travelMin = Math.round((km / speedKmh) * 60);
  const total = Math.max(1, travelMin + prepMin);
  return `${total} min`;
}

function getDeliveryStatusLabel(status) {
  const map = {
    'confirmed': 'Commande confirmée',
    'searching_driver': 'Recherche d\'un livreur',
    'driver_assigned': 'Livreur assigné',
    'driver_to_store': 'Livreur vers le commerce',
    'at_store': 'Livreur au commerce',
    'picked_up': 'Commande récupérée',
    'driver_to_client': 'Livreur en route'
  };
  return map[status] || 'En cours';
}

function shortenAddress(addr) {
  if (!addr) return 'Destination';
  // Extraire la ville (dernier mot significatif)
  const parts = addr.split(',');
  return parts[parts.length - 1].trim() || addr;
}

// ==========================================
// 📊 2. STATS
// ==========================================

function renderClientStats(orders) {
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // ✅ Toutes les commandes livrées/complétées (tous temps)
  const delivered = orders.filter(o => ['delivered', 'completed'].includes(o.status));
  
  // ✅ Commandes du mois en cours (tous statuts)
  const monthly = orders.filter(o => new Date(o.created_at) >= firstOfMonth);
  
  // ✅ Total dépensé : somme de TOUTES les commandes livrées
  const totalSpent = delivered.reduce((sum, o) => {
    return sum + parseFloat(o.total || 0);
  }, 0);

  // Produits uniques commandés
  const uniqueProducts = new Set();
  delivered.forEach(o => (o.items || []).forEach(i => uniqueProducts.add(i.id || i.name)));

  const wallet = parseFloat(window.currentUser.wallet_balance || 0);

  // Mise à jour des éléments
  setText('client-stat-orders', orders.length);
  setText('client-stat-orders-trend', `${monthly.length} ce mois`);
  setText('client-stat-spent', `${totalSpent.toFixed(2)} $`);
  setText('client-stat-spent-trend', 'Tous temps'); // ✅ Label explicite
  setText('client-stat-wallet', `${wallet.toFixed(2)} $`);
  setText('client-stat-products', uniqueProducts.size);
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ==========================================
// 🛒 3. PRODUITS RÉCEMMENT COMMANDÉS
// ==========================================

function renderClientRecentProducts(orders) {
  const container = document.getElementById('client-recent-products');
  if (!container) return;

  // Agréger les items des commandes livrées, dédupliquer, garder les 8 derniers
  const delivered = orders.filter(o => ['delivered', 'completed'].includes(o.status));
  const seen = new Set();
  const recent = [];

  delivered.forEach(o => {
    (o.items || []).forEach(item => {
      const key = item.id || item.name;
      if (!seen.has(key)) {
        seen.add(key);
        recent.push({ ...item, order_id: o.id, store_id: o.store_id });
      }
    });
  });

  const top = recent.slice(0, 8);

  if (top.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1;">
        <div class="empty-state-icon">🛒</div>
        <h3>Aucun produit commandé</h3>
        <p>Vos produits récemment commandés apparaîtront ici.</p>
        <button class="btn btn-primary" onclick="showClientStores()" style="margin-top:1rem;">
          🏪 Explorer les commerces
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = top.map(item => `
    <div class="recent-product-card" onclick="reorderProduct('${item.id}','${item.store_id}')">
      <div class="recent-product-icon">${item.icon || '📦'}</div>
      <h4 class="recent-product-name">${item.name || 'Produit'}</h4>
      <p class="recent-product-meta">Commandé récemment</p>
      <div class="recent-product-footer">
        <span class="recent-product-price">${(item.price || 0).toFixed(2)} $</span>
        <span class="recent-product-reorder">🔄 Commander</span>
      </div>
    </div>
  `).join('');
}

/**
 * Re-commande rapide d'un produit
 */
async function reorderProduct(productId, storeId) {
  console.log("🔄 [CLIENT] Re-commande:", productId, "store:", storeId);

  // Charger le produit s'il n'est pas en cache
  let product = (window.appData.products || []).find(p => String(p.id) === String(productId));

  if (!product) {
    const { data } = await supabaseClient
      .from('products')
      .select('*')
      .eq('id', productId)
      .maybeSingle();
    product = data;
  }

  if (!product) {
    showToast("❌ Produit introuvable");
    return;
  }

  if (product.available === false) {
    showToast("⚠️ Ce produit n'est plus disponible");
    return;
  }

  // Ajouter au panier
  window.currentStoreId = storeId;
  if (typeof addToCart === 'function') {
    addToCart(product, storeId);
  }

  // Ouvrir le panier
  if (typeof scrollToCart === 'function') {
    scrollToCart();
  }
}

// ==========================================
// 🛒 Quick action : compteur panier
// ==========================================

function updateQuickCartCount() {
  const count = (window.cart || []).reduce((s, i) => s + (parseInt(i.qty || 1)), 0);
  const el = document.getElementById('quick-cart-count');
  if (el) el.textContent = count;
}

// ==========================================
// 🔗 Hook : charger le dashboard à l'ouverture
// ==========================================

// Enrouler showClientStores existant sans casser le code
(function hookClientDashboard() {
  const original = window.showClientStores;
  window.showClientStores = function (...args) {
    const result = original ? original.apply(this, args) : undefined;
    // Charger le dashboard enrichi
    setTimeout(() => loadClientDashboard(), 50);
    return result;
  };
})();

// Exposer
window.loadClientDashboard = loadClientDashboard;
window.reorderProduct = reorderProduct;


function renderClientActiveDelivery(orders) {
  const container = document.getElementById('client-active-delivery');
  const section = document.getElementById('client-active-delivery-container');
  if (!container) return;

  const active = orders.find(o => ACTIVE_STATUSES.includes(o.status));

  if (!active) {
    if (section) section.style.display = 'none';
    return;
  }
  if (section) section.style.display = 'block';

  const progress = computeDeliveryProgress(active.status);
  const eta = computeDeliveryETA(active);
  const route = `${active.store_name || 'Commerce'} → ${shortenAddress(active.client_address)}`;
  const statusLabel = getDeliveryStatusLabel(active.status);
  const distance = active.delivery_distance_km ? `${active.delivery_distance_km} km` : '—';

  // ✅ Classe CSS dynamique selon le statut
  const statusClass = `status-${active.status}`;

  container.innerHTML = `
    <div class="active-delivery-card ${statusClass}" 
         data-order-id="${active.id}"
         onclick="showClientOrderDetail('${active.id}')">
      <div class="active-delivery-top">
        <div class="active-delivery-icon">📦</div>
        <div class="active-delivery-title-group">
          <h4 class="active-delivery-title">Livraison en cours</h4>
          <p class="active-delivery-route">${route}</p>
        </div>
        <div class="active-delivery-eta">${eta}</div>
      </div>

      <div class="active-delivery-progress">
        <div class="active-delivery-progress-bar" style="width: ${progress}%;"></div>
      </div>

      <div class="active-delivery-bottom">
        <div class="active-delivery-status">
          <span class="active-delivery-status-dot"></span>
          ${statusLabel}
        </div>
        <div class="active-delivery-distance">${distance}</div>
      </div>

      <div class="active-delivery-actions">
        ${active.driver_name ? `
          <a class="btn btn-sm btn-primary" 
             href="tel:${active.driver_phone || active.client_phone || ''}" 
             onclick="event.stopPropagation()" 
             style="text-decoration:none;">
            📞 Contacter le livreur
          </a>
        ` : ''}
      </div>
    </div>
  `;
}


// ==========================================
// 📋 DÉTAIL COMMANDE CLIENT
// ==========================================

/**
 * Affiche les détails d'une commande spécifique
 */
async function showClientOrderDetail(orderId) {
  console.log("📋 [CLIENT] Affichage détail commande:", orderId);

  if (!orderId) {
    showToast("❌ ID de commande manquant");
    return;
  }

  // Afficher la section
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const clientView = document.getElementById('view-client');
  if (!clientView) return;
  clientView.style.display = 'block';
  clientView.classList.add('active');

  clientView.querySelectorAll('section[id]').forEach(s => s.style.display = 'none');

  const detailSection = document.getElementById('client-order-detail-section');
  if (detailSection) detailSection.style.display = 'block';

  // Charger les détails
  await renderClientOrderDetail(orderId);

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/**
 * Rendu du détail de commande
 */
async function renderClientOrderDetail(orderId) {
  const container = document.getElementById('client-order-detail-content');
  const subtitle = document.getElementById('client-order-detail-subtitle');
  if (!container) return;

  container.innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">⏳</div>
      <h3>Chargement...</h3>
    </div>
  `;

  try {
    // Récupérer la commande
    let order;
    if (typeof window.getOrderById === 'function') {
      const result = await window.getOrderById(orderId);
      order = result.data;
    } else {
      const { data } = await supabaseClient
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();
      order = data;
    }

    if (!order) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">❌</div>
          <h3>Commande introuvable</h3>
          <button class="btn btn-primary" onclick="showClientOrders()" style="margin-top:1rem;">
            ← Retour aux commandes
          </button>
        </div>
      `;
      return;
    }

    // Mettre à jour le sous-titre
    if (subtitle) {
      subtitle.textContent = `Commande ${order.order_number || order.id.slice(0, 8).toUpperCase()}`;
    }

    // Statut et couleurs
    const statusMeta = getClientOrderStatusMeta(order.status);
    const date = new Date(order.created_at).toLocaleString('fr-CA', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });

    // Articles
    const items = order.items || [];
    const itemsHTML = items.map(item => `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 1rem; border-bottom: 1px solid var(--color-border-light);">
        <div style="display: flex; align-items: center; gap: 1rem; flex: 1;">
          <div style="width: 48px; height: 48px; background: var(--color-bg); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">
            ${item.icon || '📦'}
          </div>
          <div>
            <strong style="color: var(--color-primary);">${item.name || 'Produit'}</strong>
            ${item.remarque ? `<div style="font-size: 0.85rem; color: var(--color-text-secondary); margin-top: 0.25rem;">💬 ${item.remarque}</div>` : ''}
          </div>
        </div>
        <div style="text-align: right;">
          <div style="font-weight: 600;">${item.qty || 1} × ${(item.price || 0).toFixed(2)} $</div>
          <div style="font-weight: 700; color: var(--color-accent); margin-top: 0.25rem;">
            ${((item.price || 0) * (item.qty || 1)).toFixed(2)} $
          </div>
        </div>
      </div>
    `).join('');

    // Historique des statuts
    const history = order.status_history || [];
    const historyHTML = history.map(h => `
      <div style="display: flex; gap: 1rem; padding: 0.75rem 0; border-bottom: 1px solid var(--color-border-light);">
        <div style="width: 32px; height: 32px; background: var(--color-bg); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1rem; flex-shrink: 0;">
          ${getStatusIcon(h.status)}
        </div>
        <div style="flex: 1;">
          <div style="font-weight: 600; color: var(--color-primary);">${getStatusLabel(h.status)}</div>
          <div style="font-size: 0.85rem; color: var(--color-text-secondary); margin-top: 0.25rem;">
            ${new Date(h.time).toLocaleString('fr-CA')}
            ${h.note ? `<br><em>${h.note}</em>` : ''}
          </div>
        </div>
      </div>
    `).join('');

    // Adresse de livraison
    const addressHTML = order.client_address ? `
      <div style="background: var(--color-bg); padding: 1rem; border-radius: 8px; margin-bottom: 1rem;">
        <div style="font-weight: 600; margin-bottom: 0.5rem;">📍 Adresse de livraison</div>
        <div style="color: var(--color-text-secondary);">${order.client_address}</div>
      </div>
    ` : '';

    // Informations livreur (si assigné)
    const driverHTML = order.driver_name ? `
      <div style="background: #eff6ff; padding: 1rem; border-radius: 8px; margin-bottom: 1rem; border-left: 4px solid var(--color-info);">
        <div style="font-weight: 600; margin-bottom: 0.5rem;">🚗 Livreur assigné</div>
        <div style="color: var(--color-text);">${order.driver_name}</div>
        ${order.driver_phone ? `<div style="font-size: 0.85rem; color: var(--color-text-secondary); margin-top: 0.5rem;">📞 ${order.driver_phone}</div>` : ''}
      </div>
    ` : '';

    container.innerHTML = `
      <div style="background: var(--color-white); border-radius: 12px; padding: 1.5rem; box-shadow: var(--shadow-sm); border: 1px solid var(--color-border);">
        
        <!-- En-tête -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 2px solid var(--color-border-light);">
          <div>
            <h2 style="margin: 0 0 0.5rem 0; color: var(--color-primary); font-size: 1.5rem;">
              Commande ${order.order_number || order.id.slice(0, 8).toUpperCase()}
            </h2>
            <div style="font-size: 0.9rem; color: var(--color-text-secondary);">📅 ${date}</div>
          </div>
          <span class="badge" style="background: ${statusMeta.color}; color: white; padding: 0.5rem 1rem; border-radius: 20px; font-weight: 700; font-size: 0.9rem;">
            ${statusMeta.label}
          </span>
        </div>

        <!-- Adresse -->
        ${addressHTML}

        <!-- Livreur -->
        ${driverHTML}

        <!-- Articles -->
        <h3 style="margin: 1.5rem 0 1rem 0; color: var(--color-primary); font-size: 1.1rem;">🛒 Articles commandés</h3>
        <div style="border: 1px solid var(--color-border); border-radius: 8px; overflow: hidden;">
          ${itemsHTML}
        </div>

        <!-- Totaux -->
        <div style="margin-top: 1.5rem; padding-top: 1rem; border-top: 2px solid var(--color-border-light);">
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
            <span style="color: var(--color-text-secondary);">Sous-total</span>
            <span style="font-weight: 600;">${(order.subtotal || 0).toFixed(2)} $</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
            <span style="color: var(--color-text-secondary);">Livraison</span>
            <span style="font-weight: 600;">${(order.delivery_fee || 0).toFixed(2)} $</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
            <span style="color: var(--color-text-secondary);">Taxes</span>
            <span style="font-weight: 600;">${(order.tax || 0).toFixed(2)} $</span>
          </div>
          ${order.tip > 0 ? `
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
              <span style="color: var(--color-text-secondary);">Pourboire</span>
              <span style="font-weight: 600;">${(order.tip || 0).toFixed(2)} $</span>
            </div>
          ` : ''}
          <div style="display: flex; justify-content: space-between; margin-top: 1rem; padding-top: 1rem; border-top: 2px solid var(--color-border-light);">
            <span style="font-size: 1.1rem; font-weight: 700; color: var(--color-primary);">Total</span>
            <span style="font-size: 1.25rem; font-weight: 700; color: var(--color-accent);">${(order.total || 0).toFixed(2)} $</span>
          </div>
        </div>

        <!-- Historique -->
        <h3 style="margin: 1.5rem 0 1rem 0; color: var(--color-primary); font-size: 1.1rem;">📜 Historique</h3>
        <div style="border: 1px solid var(--color-border); border-radius: 8px; padding: 1rem;">
          ${historyHTML || '<div style="color: var(--color-text-secondary); text-align: center; padding: 1rem;">Aucun historique disponible</div>'}
        </div>

        <!-- Actions -->
        <div style="margin-top: 1.5rem; display: flex; gap: 0.5rem;">
          ${['pending', 'confirmed', 'searching_driver'].includes(order.status) ? `
            <button class="btn btn-danger" onclick="cancelClientOrder('${order.id}')">
              ❌ Annuler la commande
            </button>
          ` : ''}
          <button class="btn btn-outline" onclick="showClientOrders()">
            ← Retour aux commandes
          </button>
        </div>

      </div>
    `;

  } catch (error) {
    console.error("❌ [CLIENT] Erreur renderClientOrderDetail:", error);
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">❌</div>
        <h3>Erreur de chargement</h3>
        <p>${error.message}</p>
        <button class="btn btn-primary" onclick="showClientOrders()" style="margin-top:1rem;">
          ← Retour aux commandes
        </button>
      </div>
    `;
  }
}

/**
 * Annulation de commande par le client
 */
async function cancelClientOrder(orderId) {
  if (!confirm('Voulez-vous vraiment annuler cette commande ?')) return;

  try {
    showToast('⏳ Annulation en cours...');

    let result;
    if (typeof window.cancelOrder === 'function') {
      result = await window.cancelOrder(orderId, 'Annulée par le client');
    } else {
      const { error } = await supabaseClient
        .from('orders')
        .update({ status: 'cancelled' })
        .eq('id', orderId);
      result = { success: !error, error };
    }

    if (result.success) {
      showToast('✅ Commande annulée');
      showClientOrders();
    } else {
      showToast('❌ Erreur : ' + (result.error?.message || 'Inconnue'));
    }

  } catch (err) {
    console.error("❌ [CLIENT] Erreur cancelClientOrder:", err);
    showToast('❌ Erreur : ' + err.message);
  }
}

// ==========================================
// HELPERS STATUT
// ==========================================

function getClientOrderStatusMeta(status) {
  const statuses = {
    'pending':          { label: '⏳ En attente',     color: '#f59e0b' },
    'confirmed':        { label: '✅ Confirmée',      color: '#3b82f6' },
    'searching_driver': { label: '🔍 Recherche livreur', color: '#f59e0b' },
    'driver_assigned':  { label: '🚗 Livreur assigné', color: '#8b5cf6' },
    'driver_to_store':  { label: '🚗 Vers commerce',  color: '#8b5cf6' },
    'at_store':         { label: '🏪 Au commerce',    color: '#8b5cf6' },
    'picked_up':        { label: '📦 Récupérée',      color: '#6366f1' },
    'driver_to_client': { label: '🚗 En route',       color: '#10b981' },
    'delivered':        { label: '✅ Livrée',         color: '#10b981' },
    'cancelled':        { label: '❌ Annulée',        color: '#ef4444' }
  };
  return statuses[status] || { label: '❓ Inconnu', color: '#6b7280' };
}

function getStatusIcon(status) {
  const icons = {
    'pending': '⏳',
    'confirmed': '✅',
    'searching_driver': '🔍',
    'driver_assigned': '🚗',
    'driver_to_store': '🚗',
    'at_store': '🏪',
    'picked_up': '📦',
    'driver_to_client': '🚗',
    'delivered': '✅',
    'cancelled': '❌'
  };
  return icons[status] || '📋';
}

function getStatusLabel(status) {
  const labels = {
    'pending': 'En attente',
    'confirmed': 'Confirmée',
    'searching_driver': 'Recherche de livreur',
    'driver_assigned': 'Livreur assigné',
    'driver_to_store': 'Livreur vers le commerce',
    'at_store': 'Livreur au commerce',
    'picked_up': 'Commande récupérée',
    'driver_to_client': 'Livreur en route',
    'delivered': 'Livrée',
    'cancelled': 'Annulée'
  };
  return labels[status] || status;
}

// Exposer globalement
window.showClientOrderDetail = showClientOrderDetail;
window.cancelClientOrder = cancelClientOrder;