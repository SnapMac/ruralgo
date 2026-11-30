// ==========================================
// 🏪 FICHIER 07 : DASHBOARD COMMERCE
// ==========================================
// Rôle : Gestion du commerce (produits, catégories, inventaire)
// ==========================================

console.log("🔄 [07-store.js] Chargement du dashboard commerce...");

// ==========================================
// 🏪 AFFICHAGE DU DASHBOARD COMMERCE
// ==========================================

// ==========================================
// 🧭 NAVIGATION : Aller sur la page "Mon Commerce"
// ==========================================
function goToMyStore() {
  console.log("🧭 [NAV] goToMyStore() appelé");

  // 1. Cacher TOUTES les autres vues possibles
  const allViews = [
    'view-client',
    'view-cart',
    'view-store',
    'stores-section',
    'cart-section'
  ];

  allViews.forEach(viewId => {
    const el = document.getElementById(viewId);
    if (el) el.style.display = 'none';
  });

  // 2. Afficher UNIQUEMENT la vue "Mon Commerce"
  const myStoreView = document.getElementById('view-store');
  if (myStoreView) {
    myStoreView.style.display = 'block';
    console.log("✅ [NAV] view-store affiché");
  }

  // 3. Charger le tableau de bord
  if (typeof showStoreDashboard === 'function') {
    showStoreDashboard();
  }
}

// ==========================================
// 🔙 NAVIGATION : Retourner au tableau de bord Commerce
// ==========================================
function retourAuCommerce() {
  console.log("🔙 [NAV] retourAuCommerce() appelé");

  // 1. Cacher toutes les vues possibles (surtout la Vue Client)
  const allViews = [
    'view-client',
    'view-cart',
    'view-store',
    'stores-section',
    'cart-section',
    'one-store-view'  // Vue détaillée d'un commerce
  ];

  allViews.forEach(viewId => {
    const el = document.getElementById(viewId);
    if (el) el.style.display = 'none';
  });

  // 2. Afficher UNIQUEMENT la vue "Mon Commerce"
  const myStoreView = document.getElementById('view-store');
  if (myStoreView) {
    myStoreView.style.display = 'block';
    console.log("✅ [NAV] Retour au tableau de bord");
  }

  // 3. Recharger le tableau de bord avec les données à jour
  if (typeof showStoreDashboard === 'function') {
    showStoreDashboard();
  }
}


async function showStoreDashboard() {
  console.log("🚀 [DEBUG 1] showStoreDashboard démarré");
  console.log("🚀 [DEBUG 2] currentUser actuel =", currentUser);

  // 1. Cacher les autres sections
  const storesSection = document.getElementById('stores-section');
  if (storesSection) storesSection.style.display = 'none';
  const cartSection = document.getElementById('cart-section');
  if (cartSection) cartSection.style.display = 'none';

  // 🧹 NETTOYAGE : Cacher les anciens compteurs statiques
  const oldCounters = ['store-total-products', 'store-total-categories', 'store-total-orders'];
  oldCounters.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.style.display = 'none';
      if (el.parentElement) el.parentElement.style.display = 'none';
    }
  });

  // 2. Vérification du rôle (CRUCIAL)
  if (!currentUser) {
    console.warn("⚠️ [DEBUG 3] currentUser indisponible pour l'instant, on attend la restauration.");
    return;
  }
  if (currentUser.role !== 'store') {
    showToast("⚠️ Cette page est réservée aux comptes Commerce.");
    return;
  }

  const container = document.getElementById('store-info-content');
  if (!container) {
    console.error("❌ [DEBUG 4] Conteneur 'store-info-content' introuvable dans le HTML");
    return;
  }

  try {
    console.log("🔍 [DEBUG 5] Recherche dans Supabase du commerce où owner_id =", currentUser.id);

    // 3. Récupérer les données du commerce
    const { data: store, error: storeError } = await supabaseClient
      .from('stores')
      .select('*')
      .eq('owner_id', currentUser.id)
      .maybeSingle();

    console.log("📦 [DEBUG 6] Résultat de la recherche Supabase :", store);
    if (storeError) console.error("❌ [DEBUG 7] Erreur Supabase :", storeError);

    // 4. Si aucun commerce n'est trouvé, on affiche un message d'erreur clair
    if (!store) {
      console.warn("⚠️ [DEBUG 8] AUCUN commerce trouvé pour cet owner_id !");
      container.innerHTML = `
        <div style="padding:2rem; text-align:center; background:#fee2e2; border-radius:8px; border: 2px solid #ef4444;">
          <h3 style="color:#991b1b;">⚠️ Commerce introuvable</h3>
          <p style="color:#7f1d1d;">Aucun commerce n'est lié à ton compte utilisateur dans la base de données.</p>
          <hr style="margin: 1rem 0; border-color: #fca5a5;">
          <p style="font-size:0.9rem; color:#991b1b;">
            <strong>Ton ID utilisateur actuel :</strong> <code style="background:white; padding:2px 6px; border-radius:4px;">${currentUser.id}</code>
          </p>
          <p style="font-size:0.9rem; color:#991b1d; margin-top:1rem;">
            👉 <strong>Solution :</strong> Va dans Supabase > Table <code>stores</code> et assure-toi que la colonne <code>owner_id</code> de ton commerce contient exactement cet ID.
          </p>
        </div>`;
      return;
    }

    console.log("✅ [DEBUG 9] SUCCÈS ! Commerce trouvé :", store.name, "| ID du commerce:", store.id);

    // 5. COMPTER LES ÉLÉMENTS EN BASE DE DONNÉES
    const storeIdStr = String(store.id);

    const { data: dbProducts } = await supabaseClient.from('products').select('id').eq('store_id', storeIdStr);
    const nbProducts = dbProducts ? dbProducts.length : 0;

    const { data: dbCategories } = await supabaseClient.from('categories').select('id').eq('store_id', storeIdStr);
    const nbCategories = dbCategories ? dbCategories.length : 0;

    const { data: dbOrders } = await supabaseClient.from('orders').select('id').eq('store_id', storeIdStr);
    const nbOrders = dbOrders ? dbOrders.length : 0;

    console.log(`📊 [DEBUG 10] Compteurs -> Produits: ${nbProducts}, Catégories: ${nbCategories}, Commandes: ${nbOrders}`);

    // 6. Calculer la limite du forfait
    const forfait = (store.forfait || 'essai').toString().toLowerCase().trim();
    let limiteMax = 10;
    if (forfait === 'base') limiteMax = 20;
    else if (forfait === 'croissance') limiteMax = 45;
    else if (forfait.includes('partenaire')) limiteMax = 95;

    // 7. CONSTRUIRE LE HTML
    container.innerHTML = `
      <div style="background:white; padding:1.5rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.1);">
        
        <!-- EN-TÊTE -->
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.5rem; padding-bottom:1rem; border-bottom:2px solid #f5a623;">
          <div>
            <div style="font-size:0.8rem; color:#6b7280; text-transform:uppercase; letter-spacing:0.5px; font-weight:600;">Mon Commerce</div>
            <h2 style="color:#0a1929; margin:0.3rem 0 0 0; font-size:1.5rem;">🏪 ${store.name}</h2>
          </div>
          <button onclick="openStoreDetail('${store.id}')" style="padding:8px 16px; background:#6b7280; color:white; border:none; border-radius:6px; cursor:pointer; font-size:0.85rem;">
            👁️ Voir (Vue Client)
          </button>
        </div>
        
        <!-- COMPTEURS -->
        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:1rem; margin-bottom:1.5rem;">
          <div style="background:#f0fdf4; padding:1rem; border-radius:8px; text-align:center; border:1px solid #bbf7d0;">
            <div style="font-size:1.8rem; font-weight:bold; color:#16a34a;">${nbProducts} / ${limiteMax}</div>
            <div style="font-size:0.85rem; color:#15803d; font-weight:600;">Produits</div>
          </div>
          <div style="background:#eff6ff; padding:1rem; border-radius:8px; text-align:center; border:1px solid #bfdbfe;">
            <div style="font-size:1.8rem; font-weight:bold; color:#2563eb;">${nbCategories}</div>
            <div style="font-size:0.85rem; color:#1d4ed8; font-weight:600;">Catégories</div>
          </div>
          <div style="background:#fff7ed; padding:1rem; border-radius:8px; text-align:center; border:1px solid #fed7aa;">
            <div style="font-size:1.8rem; font-weight:bold; color:#ea580c;">${nbOrders}</div>
            <div style="font-size:0.85rem; color:#c2410c; font-weight:600;">Commandes</div>
          </div>
        </div>

        <!-- SECTION 1 : INFOS DU COMMERCE -->
        <div style="background:#f5f1e8; padding:1.25rem; border-radius:8px; margin-bottom:1.5rem; border-left: 4px solid #f5a623;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
            <h3 style="margin:0; color:#0a1929; font-size:1.1rem;">📋 Informations du commerce</h3>
            <button onclick="openEditStoreInfoModal()" style="background:#0a1929; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer; font-size:0.85rem; display:flex; align-items:center; gap:6px;">
              <span>✏️</span> Modifier
            </button>
          </div>
          <p style="margin:0.4rem 0;"><strong>📍 Adresse :</strong> ${store.address || 'Non spécifiée'}</p>
          <p style="margin:0.4rem 0;"><strong>📞 Téléphone :</strong> ${store.phone || 'Non spécifié'}</p>
          <p style="margin:0.4rem 0;"><strong>📧 Email :</strong> ${store.email || 'Non spécifié'}</p>
          <p style="margin:0.4rem 0;"><strong>📊 Statut :</strong> <span style="color:#10b981; font-weight:bold;">✅ Actif</span> <span style="background:#f5a623; color:#0a1929; padding:2px 8px; border-radius:12px; font-size:0.8rem; font-weight:bold; margin-left:8px;">${forfait.toUpperCase()}</span></p>
        </div>

        <!-- SECTION 2 : INFOS DU RESPONSABLE -->
        <div style="background:#e6f7ff; padding:1.25rem; border-radius:8px; margin-bottom:1.5rem; border-left: 4px solid #2563eb;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
            <h3 style="margin:0; color:#0a1929; font-size:1.1rem;">👤 Responsable</h3>
            <button onclick="openEditOwnerInfoModal()" style="background:#2563eb; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer; font-size:0.85rem; display:flex; align-items:center; gap:6px;">
              <span>✏️</span> Modifier
            </button>
          </div>
          <p style="margin:0.4rem 0;"><strong>Nom :</strong> ${currentUser.name || 'Non spécifié'}</p>
          <p style="margin:0.4rem 0;"><strong>Email :</strong> ${currentUser.email || 'Non spécifié'}</p>
          <p style="margin:0.4rem 0;"><strong>Téléphone :</strong> ${currentUser.phone || 'Non spécifié'}</p>
        </div>

        <hr style="margin:1.5rem 0; border:0; border-top:1px solid #eee;">
        
        <!-- SECTION 3 : INVENTAIRE -->
        <h3 style="color:#0a1929; margin-bottom:1rem;">📦 Mon Inventaire</h3>
        <button onclick="openAddProductModal('${store.id}')" style="padding:10px 20px; background:#10b981; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold; margin-bottom:1rem;">
          ➕ Ajouter un produit
        </button>
        <div id="store-products-list" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap:1rem;">
          <!-- Les produits seront chargés ici -->
        </div>

        <hr style="margin:1.5rem 0; border:0; border-top:1px solid #eee;">


        <h3 style="color:#0a1929; margin-bottom:1rem;">🛒 Dernières commandes</h3>
        <div id="store-dashboard-orders-container" style="display:grid; gap:1rem;">
        </div>
      </div>
    `;

    // 8. Charger la liste des produits
    if (typeof loadStoreProducts === 'function') {
      loadStoreProducts(store.id);
    }
    if (typeof loadDashboardOrders === "function") {
      loadDashboardOrders(store.id, 5);
    }

  } catch (err) {
    console.error("❌ [DASHBOARD] Erreur critique:", err);
    container.innerHTML = `<div style="padding:2rem; color:red; text-align:center;">❌ Erreur : ${err.message}</div>`;
  }
}


// ==========================================
// 📦 CHARGER LES PRODUITS DU COMMERCE
// ==========================================
async function loadStoreProducts(store_id) {
  const container = document.getElementById('store-products-list');
  if (!container) return;

  const { data: products, error } = await supabaseClient
    .from('products')
    .select('*')
    .eq('store_id', store_id)
    .order('created_at', { ascending: false });

  if (error) {
    container.innerHTML = `<p style="color:red;">Erreur chargement produits: ${error.message}</p>`;
    return;
  }

  if (!products || products.length === 0) {
    container.innerHTML = '<p style="color:#666; grid-column:1/-1; text-align:center; padding:1rem;">Aucun produit dans votre inventaire pour le moment.</p>';
    return;
  }

  container.innerHTML = products.map(p => `
    <div style="background:#f9f9f9; padding:1rem; border-radius:8px; border:1px solid #eee;">
      <div style="display:flex; justify-content:space-between; align-items:start;">
        <h5 style="margin:0 0 0.5rem 0; color:#0a1929;">${p.name}</h5>
        <span style="color:${p.available ? '#10b981' : '#ef4444'}; font-size:0.8rem; font-weight:bold;">
          ${p.available ? '✅ Dispo' : '❌ Indispo'}
        </span>
      </div>
      <p style="margin:0; color:#10b981; font-weight:bold; font-size:1.2rem;">${p.price} $</p>
      <p style="margin:0.5rem 0 0 0; font-size:0.85rem; color:#666;">${p.description || 'Aucune description'}</p>
      <div style="margin-top:0.5rem; display:flex; gap:0.5rem;">
        <button onclick="toggleProductAvailability(${p.id}, ${!p.available}, '${store_id}')" style="padding:4px 8px; background:#f59e0b; color:white; border:none; border-radius:4px; cursor:pointer; font-size:0.8rem;">
          ${p.available ? 'Désactiver' : 'Activer'}
        </button>
        <button onclick="deleteProduct(${p.id}, '${store_id}')" style="padding:4px 8px; background:#ef4444; color:white; border:none; border-radius:4px; cursor:pointer; font-size:0.8rem;">🗑️</button>
      </div>
    </div>
  `).join('');
}

// ==========================================
// ➕ AJOUTER UN PRODUIT
// ==========================================
async function openAddProductModal(store_id) {
  document.getElementById('prod-modal-title').textContent = '➕ Nouveau Produit';
  document.getElementById('prod-id').value = '';
  document.getElementById('prod-name').value = '';
  document.getElementById('prod-desc').value = '';
  document.getElementById('prod-price').value = '';
  document.getElementById('prod-available').value = 'true';
  selectedProdIcon = '📦';

  const myStore = stores.find(s => String(s.id) === String(store_id));
  document.getElementById('prod-store').innerHTML = `<option value="${myStore.id}" selected>${myStore.icon} ${myStore.name}</option>`;

  const myCats = categories.filter(c => String(c.store_id) === String(myStore.id) || !c.store_id);
  document.getElementById('prod-category').innerHTML = myCats.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');

  buildIconPicker('prod-icon-picker', 'prod-icon');
  openModal('product-modal');
}

// ==========================================
// ==========================================
// 💾 SAUVEGARDER UN PRODUIT (AVEC LIMITE DE FORFAIT)
// ==========================================
// ==========================================
// 💾 SAUVEGARDER UN PRODUIT (AVEC LIMITE DE FORFAIT & MISE À JOUR COMPTEUR)
// ==========================================
async function saveProduct(event) {
  event.preventDefault();

  const store_id = document.getElementById('prod-store').value;
  const category_id = document.getElementById('prod-category').value;
  const name = document.getElementById('prod-name').value.trim();
  const description = document.getElementById('prod-desc').value.trim();
  const price = parseFloat(document.getElementById('prod-price').value);
  const icon = document.getElementById('prod-icon').value || '📦';
  const available = document.getElementById('prod-available').value === 'true';
  const prod_id = document.getElementById('prod-id').value;

  if (!name || !price || !store_id || !category_id) {
    showToast('❌ Veuillez remplir tous les champs obligatoires');
    return;
  }

  const myStore = stores.find(s => String(s.id) === String(store_id));
  if (!myStore) {
    showToast('❌ Commerce introuvable');
    return;
  }

  // --- MODIFICATION D'UN PRODUIT EXISTANT ---
  if (prod_id) {
    try {
      await supabaseClient.from('products').update({
        store_id: parseInt(store_id),
        category_id: parseInt(category_id),
        name: name,
        description: description,
        price: price,
        icon: icon,
        available: available
      }).eq('id', parseInt(prod_id));

      showToast('✅ Produit modifié !');
      closeModal('product-modal');
      if (typeof loadStoreProducts === 'function') loadStoreProducts(store_id);
      if (typeof renderStoreProducts === 'function') renderStoreProducts();
      return;
    } catch (err) {
      console.error('Erreur modification produit:', err);
      showToast('❌ Erreur : ' + err.message);
      return;
    }
  }

  // --- AJOUT D'UN NOUVEAU PRODUIT ---
  const forfait = (myStore.forfait || 'essai').toString().toLowerCase().trim();
  let limiteMax = 10;
  if (forfait === 'base') limiteMax = 20;
  else if (forfait === 'croissance') limiteMax = 45;
  else if (forfait.includes('partenaire')) limiteMax = 95;

  showToast('⏳ Vérification de votre inventaire...');

  const { data: existingProducts, error: countError } = await supabaseClient
    .from('products')
    .select('id')
    .eq('store_id', store_id);

  if (countError) {
    console.error("❌ Erreur comptage:", countError);
    showToast('❌ Erreur de vérification');
    return;
  }

  const nbProduitsActuels = existingProducts ? existingProducts.length : 0;

  if (nbProduitsActuels >= limiteMax) {
    showToast(`❌ Limite de ${limiteMax} produits atteinte !`);
    alert(`🚫 LIMITE ATTEINTE\n\nForfait : ${forfait.toUpperCase()}\nLimite : ${limiteMax}\nActuels : ${nbProduitsActuels}`);
    closeModal('product-modal');
    return;
  }

  showToast(`⏳ Ajout du produit...`);

  try {
    const { data: newProduct, error } = await supabaseClient.from('products').insert({
      store_id: parseInt(store_id),
      category_id: parseInt(category_id),
      name: name,
      description: description,
      price: price,
      icon: icon,
      available: available
    }).select().single();

    if (error) throw error;

    // 🔥 MISE À JOUR DIRECTE ET FORCÉE DES COMPTEURS EN HAUT DE LA PAGE
    const elProd = document.getElementById('store-total-products');
    const elCat = document.getElementById('store-total-categories');
    const elOrder = document.getElementById('store-total-orders');

    const nouveauTotal = nbProduitsActuels + 1;
    console.log(`✅ SUCCÈS ! Nouveau total produits calculé : ${nouveauTotal} / ${limiteMax}`);

    if (elProd) {
      elProd.textContent = `${nouveauTotal} / ${limiteMax}`;
      // Petit flash vert/orange pour te prouver visuellement que le code a touché l'élément
      elProd.style.color = "#f5a623";
      elProd.style.fontWeight = "bold";
      setTimeout(() => {
        elProd.style.color = "";
        elProd.style.fontWeight = "";
      }, 1500);
    } else {
      console.error("❌ CRITIQUE : L'élément HTML 'store-total-products' est INTRROUVABLE !");
    }

    // Ajouter au tableau en mémoire pour cohérence
    if (typeof products !== 'undefined' && Array.isArray(products)) {
      products.push(newProduct);
    }

    await showNotification('✅ Produit ajouté', `Le produit "${name}" est en ligne. (${nouveauTotal}/${limiteMax})`, 'success', currentUser.id);

    closeModal('product-modal');
    if (typeof loadStoreProducts === 'function') loadStoreProducts(store_id);
    if (typeof renderStoreProducts === 'function') renderStoreProducts();

  } catch (err) {
    console.error('Erreur ajout produit:', err);
    showToast('❌ Erreur : ' + err.message);
  }
}

// ==========================================
// 🔄 TOGGLER DISPONIBILITÉ PRODUIT
// ==========================================
async function toggleProductAvailability(productId, newStatus, store_id) {
  try {
    await supabaseClient.from('products').update({ available: newStatus }).eq('id', productId);
    loadStoreProducts(store_id);
  } catch (err) {
    alert("❌ Erreur : " + err.message);
  }
}

// ==========================================
// 🗑️ SUPPRIMER UN PRODUIT
// ==========================================
async function deleteProduct(productId, store_id) {
  if (!confirm("Supprimer ce produit définitivement ?")) return;
  try {
    await supabaseClient.from('products').delete().eq('id', productId);
    loadStoreProducts(store_id);
  } catch (err) {
    alert("❌ Erreur : " + err.message);
  }
}

// ==========================================
// 📊 RENDU DASHBOARD COMMERCE
// ==========================================
// ==========================================
// 📊 RENDU DASHBOARD COMMERCE (AVEC DONNÉES FRAÎCHES)
// ==========================================
// ==========================================
// 📊 RENDU DU TABLEAU DE BORD COMMERCE (AVEC COMPTEURS FRAIS)
// ==========================================
async function renderStoreDashboard() {
  const myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
  if (!myStore) {
    const container = document.getElementById('store-info-content');
    if (container) {
      container.innerHTML = '<div class="empty-state" style="padding:2rem; text-align:center; background:#fee2e2; border-radius:8px;"><p>⚠️ Aucun commerce associé à votre compte. Veuillez contacter l\'administration.</p></div>';
    }
    return;
  }

  try {
    // 🔥 1. RECHARGER LES DONNÉES DEPUIS LA BASE (pour des compteurs 100% à jour)
    const { data: freshProducts } = await supabaseClient.from('products').select('id').eq('store_id', myStore.id);
    const { data: freshCategories } = await supabaseClient.from('categories').select('id').eq('store_id', myStore.id);
    const { data: freshOrders } = await supabaseClient.from('orders').select('id').eq('store_id', myStore.id);

    // 2. Calculer les totaux (0 si aucune donnée)
    const nbProducts = freshProducts ? freshProducts.length : 0;
    const nbCategories = freshCategories ? freshCategories.length : 0;
    const nbOrders = freshOrders ? freshOrders.length : 0;

    // 🔥 3. CALCULER LA LIMITE DU FORFAIT
    const forfait = (myStore.forfait || 'essai').toString().toLowerCase().trim();
    let limiteMax = 10;
    if (forfait === 'base') limiteMax = 20;
    else if (forfait === 'croissance') limiteMax = 45;
    else if (forfait.includes('partenaire')) limiteMax = 95;

    // 4. Mettre à jour les compteurs en haut de la page
    const elProducts = document.getElementById('store-total-products');
    if (elProducts) elProducts.textContent = `${nbProducts} / ${limiteMax}`;

    const elCategories = document.getElementById('store-total-categories');
    if (elCategories) elCategories.textContent = nbCategories;

    const elOrders = document.getElementById('store-total-orders');
    if (elOrders) elOrders.textContent = nbOrders;

    // 5. Afficher les infos du commerce + LE BOUTON COMMANDES
    const container = document.getElementById('store-info-content');
    if (container) {
      container.innerHTML = `
        <div class="profile-section" style="background:white; padding:1.5rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.05);">
          <div class="profile-header" style="display:flex; gap:1.5rem; align-items:flex-start;">
            <div class="profile-avatar" style="font-size:3rem; flex-shrink:0;">
              ${myStore.logo ? `<img src="${myStore.logo}" style="width:80px;height:80px;border-radius:50%;object-fit:cover">` : (myStore.icon || '🏪')}
            </div>
            <div class="profile-info" style="flex:1;">
              <h2 style="margin:0 0 0.5rem 0; color:#0a1929;">${myStore.name}</h2>
              <p style="margin:0 0 0.25rem 0; color:#4b5563;">${myStore.type || 'Commerce'} • ${myStore.address || 'Adresse non spécifiée'}</p>
              <p style="margin:0 0 0.75rem 0; color:#4b5563;">📞 ${myStore.phone || 'Non spécifié'}</p>
              
              <div style="display:flex; flex-wrap:wrap; gap:0.5rem; margin-bottom:1rem;">
                <span class="badge badge-green" style="background:#10b981; color:white; padding:4px 12px; border-radius:12px; font-size:0.85rem; font-weight:bold;">✅ Actif</span>
                <span class="badge" style="background:#f5a623; color:#0a1929; padding:4px 12px; border-radius:12px; font-size:0.85rem; font-weight:bold;">
                  ${forfait.toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        </div>
      `;
    }

  } catch (err) {
    console.error("❌ Erreur renderStoreDashboard:", err);
  }
}

// ==========================================
// 📂 CATÉGORIES DU COMMERCE
// ==========================================
function showStoreCategories() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    openLoginModal();
    return;
  }
  switchView('view-store');
  document.getElementById('store-dashboard-section').style.display = 'none';
  document.getElementById('store-categories-section').style.display = 'block';
  document.getElementById('store-products-section').style.display = 'none';
  document.getElementById('store-orders-section').style.display = 'none';
  renderStoreCategories();
}

async function renderStoreCategories() {
  console.log("🔍 [DEBUG] renderStoreCategories démarré");
     const container = document.getElementById('inventory-categories-container');
  if (!container || !currentUser || !currentUser.id) return;

  container.innerHTML = '<p style="text-align:center;padding:2rem;">⏳ Chargement...</p>';

  // 1. Trouver le commerce (Local ou fallback Supabase)
  let myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
  
  if (!myStore) {
    console.log("⚠️ Commerce non trouvé localement, requête Supabase...");
    const { data: dbStore, error } = await supabaseClient
      .from('stores')
      .select('*')
      .eq('owner_id', currentUser.id)
      .maybeSingle();
      
    if (dbStore) {
      myStore = dbStore;
      const idx = stores.findIndex(s => String(s.id) === String(myStore.id));
      if (idx !== -1) stores[idx] = myStore; else stores.push(myStore);
    }
  }

  if (!myStore) {
    console.warn("⚠️ Aucun commerce trouvé pour owner_id =", currentUser.id);
    container.innerHTML = '<div class="empty-state"><p>⚠️ Aucun commerce associé à votre compte.</p></div>';
    return;
  }

  console.log("✅ Commerce trouvé :", myStore.name, "ID:", myStore.id);

  // 2. Charger les catégories depuis Supabase (SANS le .order('created_at'))
  const { data: dbCategories, error } = await supabaseClient
    .from('categories')
    .select('*')
    .eq('store_id', myStore.id); // <-- Clause .order retirée ici

  if (error) {
    console.error("❌ Erreur catégories:", error);
    container.innerHTML = `<p style="color:red;">Erreur: ${error.message}</p>`;
    return;
  }

  if (!dbCategories || dbCategories.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>Aucune catégorie. Ajoutez-en une !</p></div>';
    return;
  }

  // Mise à jour du tableau local pour la cohérence
  const localCats = categories.filter(c => String(c.store_id) !== String(myStore.id));
  categories = [...localCats, ...dbCategories];

  container.innerHTML = `<div class="cat-grid">${dbCategories.map(cat => `
    <div class="cat-card">
      <div class="cat-card-icon">${cat.icon || '📂'}</div>
      <div class="cat-card-name">${cat.name}</div>
      <div class="cat-card-actions">
        <button class="action-btn btn-red" onclick="deleteStoreCategory(${cat.id})">🗑️</button>
      </div>
    </div>
  `).join('')}</div>`;
}

function openStoreCategoryModal() {
  document.getElementById('cat-modal-title').textContent = '➕ Ma Catégorie';
  document.getElementById('cat-id').value = '';
  document.getElementById('cat-name').value = '';
  selectedCatIcon = '';
  
  // 🔥 NOUVEAU : Forcer le formulaire à utiliser la fonction du commerce
  const form = document.querySelector('#category-modal form');
  if (form) {
    form.onsubmit = saveStoreCategory;
  }

  buildIconPicker('cat-icon-picker', 'cat-icon');
  openModal('category-modal');
}

// ==========================================
// 💾 SAUVEGARDER UNE CATÉGORIE (COMMERCE)
// ==========================================
async function saveStoreCategory(event) {
  if (event) event.preventDefault();

  if (!window.currentUser || !window.currentUser.id) {
    showToast('🔑 Veuillez vous connecter.');
    return;
  }

  const name = document.getElementById('cat-name').value.trim();
  const icon = selectedCatIcon || document.getElementById('cat-icon').value || '📂';

  if (!name) {
    showToast('❌ Le nom de la catégorie est obligatoire.');
    return;
  }

  // Trouver le commerce actuel
  let myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
  
  if (!myStore) {
    showToast('❌ Commerce introuvable.');
    return;
  }

  showToast('⏳ Ajout de la catégorie...');

  try {
    // 1. Insérer dans Supabase
    const { data: newCat, error } = await supabaseClient
      .from('categories')
      .insert({
        store_id: myStore.id,
        name: name,
        icon: icon
      })
      .select()
      .single();

    if (error) throw error;

    // 2. Mettre à jour le tableau local pour éviter un rechargement complet
    if (typeof categories !== 'undefined' && Array.isArray(categories)) {
      categories.push(newCat);
    }

    // 3. Fermer la modale et rafraîchir l'interface
    closeModal('category-modal');
    showToast('✅ Catégorie ajoutée avec succès !');
    
    // 🔥 C'est cette ligne qui fait apparaître la catégorie immédiatement
    renderStoreCategories(); 

  } catch (error) {
    console.error('❌ Erreur ajout catégorie:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// 🗑️ SUPPRIMER UNE CATÉGORIE (COMMERCE)
// ==========================================
async function deleteStoreCategory(id) {
  if (!confirm("Voulez-vous vraiment supprimer cette catégorie ?")) return;

  try {
    const { error } = await supabaseClient.from('categories').delete().eq('id', id);
    if (error) throw error;

    // Mettre à jour le tableau local pour la cohérence
    if (typeof categories !== 'undefined') {
      categories = categories.filter(c => c.id !== id);
    }

    showToast('✅ Catégorie supprimée !');
    renderStoreCategories(); // 🔥 Rafraîchir la liste immédiatement

  } catch (error) {
    console.error('❌ Erreur suppression catégorie:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// 🗑️ SUPPRIMER UN PRODUIT (COMMERCE)
// ==========================================
async function deleteStoreProduct(id) {
  if (!confirm("Voulez-vous vraiment supprimer ce produit ?")) return;

  try {
    const { error } = await supabaseClient.from('products').delete().eq('id', id);
    if (error) throw error;

    // Mettre à jour le tableau local pour la cohérence
    if (typeof products !== 'undefined') {
      products = products.filter(p => p.id !== id);
    }

    showToast('✅ Produit supprimé !');
    renderStoreProducts(); // 🔥 Rafraîchir la liste immédiatement

  } catch (error) {
    console.error('❌ Erreur suppression produit:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// 🛍️ PRODUITS DU COMMERCE
// ==========================================
function showStoreProducts() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    openLoginModal();
    return;
  }
  switchView('view-store');
  document.getElementById('store-dashboard-section').style.display = 'none';
  document.getElementById('store-categories-section').style.display = 'none';
  document.getElementById('store-products-section').style.display = 'block';
  document.getElementById('store-orders-section').style.display = 'none';
  renderStoreProducts();
}

function showStoreProducts() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    openLoginModal();
    return;
  }
  switchView('view-store');
  document.getElementById('store-dashboard-section').style.display = 'none';
  document.getElementById('store-categories-section').style.display = 'none';
  document.getElementById('store-products-section').style.display = 'block';
  document.getElementById('store-orders-section').style.display = 'none';
  renderStoreProducts();
}

async function renderStoreProducts() {
  console.log("🔍 [DEBUG] renderStoreProducts démarré");
     const container = document.getElementById('inventory-products-container');
  if (!container || !currentUser || !currentUser.id) return;

  container.innerHTML = '<p style="text-align:center;padding:2rem;">⏳ Chargement de l\'inventaire...</p>';

  // 1. Trouver le commerce (Local ou fallback Supabase)
  let myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));

  if (!myStore) {
    console.log("⚠️ Commerce non trouvé localement, requête Supabase...");
    const { data: dbStore, error } = await supabaseClient
      .from('stores')
      .select('*')
      .eq('owner_id', currentUser.id)
      .maybeSingle();

    if (dbStore) {
      myStore = dbStore;
      const idx = stores.findIndex(s => String(s.id) === String(myStore.id));
      if (idx !== -1) stores[idx] = myStore; else stores.push(myStore);
    }
  }

  if (!myStore) {
    container.innerHTML = '<div class="empty-state"><p>⚠️ Aucun commerce associé à votre compte.</p></div>';
    return;
  }

  console.log("✅ Commerce trouvé :", myStore.name, "ID:", myStore.id);

  // 2. Charger les produits depuis Supabase
  const { data: dbProducts, error } = await supabaseClient
    .from('products')
    .select('*')
    .eq('store_id', myStore.id);

  if (error) {
    console.error("❌ Erreur produits:", error);
    container.innerHTML = `<p style="color:red;">Erreur: ${error.message}</p>`;
    return;
  }

  if (!dbProducts || dbProducts.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>Aucun produit dans votre inventaire.</p></div>';
    return;
  }

  // Mise à jour du tableau local
  const localProds = products.filter(p => String(p.store_id) !== String(myStore.id));
  products = [...localProds, ...dbProducts];

  container.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr><th>Icon</th><th>Nom</th><th>Prix</th><th>Dispo</th><th>Actions</th></tr>
      </thead>
      <tbody>
        ${dbProducts.map(p => `
          <tr>
            <td style="font-size:1.5rem;text-align:center">${p.icon || '📦'}</td>
            <td><strong>${p.name}</strong><br><small style="color:#666">${p.description || ''}</small></td>
            <td><strong>${parseFloat(p.price).toFixed(2)} $</strong></td>
            <td><span class="badge ${p.available ? 'badge-green' : 'badge-red'}">${p.available ? '✅' : '❌'}</span></td>
           <td>
              <div class="action-btns">
                <button class="action-btn btn-blue" onclick="editStoreProduct(${p.id})">✏️</button>
                <button class="action-btn btn-red" onclick="deleteStoreProduct(${p.id})">🗑️</button>
              </div>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function openStoreProductModal() {
  const myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
  if (!myStore) return;

  document.getElementById('prod-modal-title').textContent = '➕ Mon Produit';
  document.getElementById('prod-id').value = '';
  document.getElementById('prod-name').value = '';
  document.getElementById('prod-desc').value = '';
  document.getElementById('prod-price').value = '';
  document.getElementById('prod-available').value = 'true';
  selectedProdIcon = '';

  document.getElementById('prod-store').innerHTML = `<option value="${myStore.id}" selected>${myStore.icon} ${myStore.name}</option>`;

  const myCats = categories.filter(c => String(c.store_id) === String(myStore.id) || !c.store_id);
  document.getElementById('prod-category').innerHTML = myCats.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');

  buildIconPicker('prod-icon-picker', 'prod-icon');
  openModal('product-modal');
}

function editStoreProduct(id) {
  const p = products.find(x => String(x.id) === String(id));
  if (!p) return;

  const myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
  document.getElementById('prod-modal-title').textContent = '✏️ Modifier';
  document.getElementById('prod-id').value = p.id;
  document.getElementById('prod-name').value = p.name;
  document.getElementById('prod-desc').value = p.desc || '';
  document.getElementById('prod-price').value = p.price;
  document.getElementById('prod-available').value = p.available ? 'true' : 'false';
  selectedProdIcon = p.icon;

  document.getElementById('prod-store').innerHTML = `<option value="${myStore.id}" selected>${myStore.icon} ${myStore.name}</option>`;

  const myCats = categories.filter(c => String(c.store_id) === String(myStore.id) || !c.store_id);
  document.getElementById('prod-category').innerHTML = myCats.map(c => `<option value="${c.id}" ${String(c.id) === String(p.category_id) ? 'selected' : ''}>${c.icon} ${c.name}</option>`).join('');

  buildIconPicker('prod-icon-picker', 'prod-icon');

  setTimeout(() => {
    document.querySelectorAll('#prod-icon-picker .icon-option').forEach(o => {
      if (o.dataset.icon === p.icon) o.classList.add('selected');
    });
  }, 50);

  openModal('product-modal');
}

// ==========================================
// 🏪 NAVIGATION COMMERCE
// ==========================================
function goToMyStore() {
  const catSection = document.getElementById('store-categories-section');
  if (catSection) catSection.style.display = 'none';
  const prodSection = document.getElementById('store-products-section');
  if (prodSection) prodSection.style.display = 'none';

  const dashSection = document.getElementById('store-dashboard-section');
  if (dashSection) dashSection.style.display = 'block';

  switchView('view-store');

  if (typeof showStoreDashboard === 'function') {
    showStoreDashboard();
  }
}

// ==========================================
// 🏷️ GESTION DU NOM DU COMMERCE
// ==========================================
function initStoreNameDisplay() {
  if (!window.currentUser || !window.currentUser.id) {
    console.log("ℹ️ initStoreNameDisplay: Pas d'utilisateur connecté");
    return;
  }

  const myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
  const display = document.getElementById('current-store-name-display');

  if (display && myStore) {
    display.textContent = myStore.name;
  } else if (display) {
    display.textContent = 'Mon commerce';
  }
}

function toggleStoreNameEdit(showEdit) {
  const displayMode = document.getElementById('store-name-display');
  const editMode = document.getElementById('store-name-edit-form');

  if (showEdit) {
    if (displayMode) displayMode.style.display = 'none';
    if (editMode) editMode.style.display = 'block';

    const myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
    const input = document.getElementById('store-name-input-pro');
    if (input && myStore) {
      input.value = myStore.name || '';
    }
  } else {
    if (displayMode) displayMode.style.display = 'block';
    if (editMode) editMode.style.display = 'none';
  }
}

async function saveStoreNamePro() {
  const newName = document.getElementById('store-name-input-pro').value.trim();
  if (!newName) {
    showToast('❌ Le nom du commerce ne peut pas être vide.');
    return;
  }

  showToast('⏳ Mise à jour en cours...');

  try {
    const { error } = await supabaseClient
      .from('stores')
      .update({ name: newName })
      .eq('owner_id', currentUser.id);

    if (error) throw error;

    const displayEl = document.getElementById('current-store-name-display');
    if (displayEl) displayEl.textContent = newName;

    showToast('✅ Nom mis à jour !');
    toggleStoreNameEdit(false);
  } catch (err) {
    console.error('Erreur:', err);
    showToast('❌ Erreur : ' + err.message);
  }
}

// ==========================================
// ✅ FIN DU CHARGEMENT
// ==========================================
console.log("✅ [07-store.js] Dashboard commerce chargé !");

// ==========================================
// ✏️ MODIFIER LES INFOS DU COMMERCE
// ==========================================
// ==========================================
// ✏️ MODIFIER LES INFOS DU COMMERCE (AVEC HORAIRES)
// ==========================================
function openEditStoreInfoModal() {
  let modal = document.getElementById('edit-store-info-modal');
  if (modal) modal.remove();
  
  // Récupérer les infos actuelles du commerce
  const myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
  const currentOpenTime = myStore?.opening_time || '08:00';
  const currentCloseTime = myStore?.closing_time || '18:00';
  const currentOpenDays = myStore?.open_days || 'Lun,Mar,Mer,Je,Ven,Sam';
  
  modal = document.createElement('div');
  modal.id = 'edit-store-info-modal';
  modal.className = 'modal-bg show';
  modal.innerHTML = `
    <div class="modal" style="max-width:500px">
      <h2 style="color:#0a1929; margin-bottom:1.5rem;">🏪 Modifier mon commerce</h2>
      <form onsubmit="saveStoreInfo(event)">
        <div class="form-group">
          <label>🏪 Nom du commerce *</label>
          <input type="text" id="esi-name" required value="${currentUser.storeName || ''}">
        </div>
        <div class="form-group">
          <label>📍 Adresse du commerce *</label>
          <div class="autocomplete-wrapper">
            <input type="text" id="esi-address" class="autocomplete-input" oninput="searchAddress(this.value, 'esi-address-suggestions', 'esi-address')" required value="${currentUser.storeAddress || ''}" autocomplete="off">
            <div id="esi-address-suggestions" class="autocomplete-suggestions"></div>
          </div>
          <button type="button" class="autocomplete-gps-btn" onclick="geolocateAddress('esi-address')">📍 Utiliser GPS</button>
        </div>
        <div class="form-group">
          <label>📞 Téléphone</label>
          <input type="tel" id="esi-phone" value="${currentUser.storePhone || ''}">
        </div>
        
        <!-- 🆕 CHAMPS HORAIRES D'OUVERTURE -->
        <div style="background:#f0f9ff; padding:1rem; border-radius:8px; margin:1rem 0; border-left:4px solid #3b82f6;">
          <h3 style="margin:0 0 0.75rem 0; color:#0a1929; font-size:1rem;">🕒 Horaires d'ouverture</h3>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:1rem; margin-bottom:0.75rem;">
            <div>
              <label style="font-size:0.85rem; color:#4b5563;">Heure d'ouverture</label>
              <input type="time" id="esi-open-time" value="${currentOpenTime}" style="width:100%; padding:8px; border:1px solid #d1d5db; border-radius:6px; font-size:0.9rem;">
            </div>
            <div>
              <label style="font-size:0.85rem; color:#4b5563;">Heure de fermeture</label>
              <input type="time" id="esi-close-time" value="${currentCloseTime}" style="width:100%; padding:8px; border:1px solid #d1d5db; border-radius:6px; font-size:0.9rem;">
            </div>
          </div>
          <div>
            <label style="font-size:0.85rem; color:#4b5563;">Jours d'ouverture</label>
            <input type="text" id="esi-open-days" placeholder="Lun,Mar,Mer,Je,Ven,Sam" value="${currentOpenDays}" style="width:100%; padding:8px; border:1px solid #d1d5db; border-radius:6px; font-size:0.9rem;">
            <small style="color:#6b7280; font-size:0.75rem;">Séparez les jours par des virgules (ex: Lun,Mar,Mer,Je,Ven,Sam)</small>
          </div>
        </div>
        
        <div class="modal-actions">
          <button type="button" class="btn-sm btn-gray" onclick="document.getElementById('edit-store-info-modal').remove()">Annuler</button>
          <button type="submit" class="btn-sm btn-green">💾 Enregistrer</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(modal);
}

// ==========================================
// 💾 SAUVEGARDE DES INFOS DU COMMERCE (AVEC GÉOCODAGE AUTO)
// ==========================================
// ==========================================
// 💾 SAUVEGARDE DES INFOS DU COMMERCE (AVEC HORAIRES)
// ==========================================
async function saveStoreInfo(e) {
  e.preventDefault();
  
  const newName = document.getElementById('esi-name').value.trim();
  const newAddress = document.getElementById('esi-address').value.trim();
  const newPhone = document.getElementById('esi-phone').value.trim();
  
  // 🆕 Récupérer les nouveaux horaires
  const newOpenTime = document.getElementById('esi-open-time').value;
  const newCloseTime = document.getElementById('esi-close-time').value;
  const newOpenDays = document.getElementById('esi-open-days').value.trim();
  
  const addressInput = document.getElementById('esi-address');
  let newLat = addressInput?._lat || null;
  let newLng = addressInput?._lng || null;
  
  // 🔥 SI PAS DE GPS, ON DEMANDE À MAPBOX
  if ((!newLat || !newLng) && newAddress && newAddress.length > 5) {
    showToast('🔍 Localisation précise du commerce...');
    const coords = await geocodeAddressMapbox(newAddress);
    if (coords) {
      newLat = coords.lat;
      newLng = coords.lng;
      if (addressInput) { addressInput._lat = newLat; addressInput._lng = newLng; }
      showToast('✅ Commerce localisé avec précision !');
    }
  }
  
  const updateData = {
    name: newName,
    address: newAddress,
    phone: newPhone,
    // 🆕 Ajouter les horaires
    opening_time: newOpenTime,
    closing_time: newCloseTime,
    open_days: newOpenDays
  };
  
  if (newLat && newLng && !isNaN(newLat) && !isNaN(newLng)) {
    updateData.lat = parseFloat(newLat);
    updateData.lng = parseFloat(newLng);
  }
  
  try {
    const { error } = await supabaseClient
      .from('stores')
      .update(updateData)
      .eq('owner_id', currentUser.id);
    
    if (error) throw error;
    
    // Mettre à jour en mémoire
    if (currentUser) {
      currentUser.storeName = newName;
      currentUser.storeAddress = newAddress;
      currentUser.storePhone = newPhone;
      currentUser.storeOpeningTime = newOpenTime;
      currentUser.storeClosingTime = newCloseTime;
      currentUser.storeOpenDays = newOpenDays;
      if (updateData.lat) currentUser.storeLat = parseFloat(updateData.lat);
      if (updateData.lng) currentUser.storeLng = parseFloat(updateData.lng);
      localStorage.setItem('currentUser', JSON.stringify(currentUser));
    }
    
    // Mettre à jour le tableau local
    const storeIndex = stores.findIndex(s => String(s.owner_id) === String(currentUser.id));
    if (storeIndex !== -1) {
      stores[storeIndex] = { ...stores[storeIndex], ...updateData };
    }
    
    const modal = document.getElementById('edit-store-info-modal');
    if (modal) modal.remove();
    
    showToast('✅ Commerce mis à jour avec les nouveaux horaires !');
    
    if (typeof showStoreDashboard === 'function') showStoreDashboard();
    
  } catch (err) {
    console.error("❌ Erreur sauvegarde commerce:", err);
    showToast('❌ Erreur : ' + err.message);
  }
}
// ==========================================
// 👤 MODIFIER LES INFOS DU RESPONSABLE
// ==========================================
function openEditOwnerInfoModal() {
  let modal = document.getElementById('edit-owner-info-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'edit-owner-info-modal';
  modal.className = 'modal-bg show';
  modal.innerHTML = `
    <div class="modal" style="max-width:500px">
      <h2 style="color:#0a1929; margin-bottom:1.5rem;">👤 Modifier mes infos (Responsable)</h2>
      <form onsubmit="saveOwnerInfo(event)">
        <div class="form-group">
          <label>👤 Nom complet *</label>
          <input type="text" id="eoi-name" required value="${currentUser.name || ''}">
        </div>
        <div class="form-group">
          <label>📞 Téléphone</label>
          <input type="tel" id="eoi-phone" value="${currentUser.phone || ''}">
        </div>
        <div class="info-box" style="background:#e6f7ff; border-left:4px solid #2563eb; padding:0.8rem; border-radius:6px; font-size:0.85rem; color:#0050b3;">
          💡 <strong>Note :</strong> L'email de connexion ne peut pas être modifié ici.
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-sm btn-gray" onclick="document.getElementById('edit-owner-info-modal').remove()">Annuler</button>
          <button type="submit" class="btn-sm btn-green">💾 Enregistrer</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(modal);
}

async function saveOwnerInfo(e) {
  e.preventDefault();

  const newName = document.getElementById('eoi-name').value.trim();
  const newPhone = document.getElementById('eoi-phone').value.trim();

  try {
    const { error } = await supabaseClient
      .from('profiles')
      .update({
        name: newName,
        phone: newPhone
      })
      .eq('id', currentUser.id);

    if (error) throw error;

    // Mettre à jour en mémoire
    currentUser.name = newName;
    currentUser.phone = newPhone;
    localStorage.setItem('currentUser', JSON.stringify(currentUser));

    document.getElementById('edit-owner-info-modal').remove();
    showToast('✅ Infos mises à jour !');
    showStoreDashboard();
  } catch (err) {
    showToast('❌ Erreur : ' + err.message);
  }
}

// ==========================================
// 🖨️ MODALE FACTURE IMPRIMABLE (PDF)
// ==========================================
function openOrderInvoiceModal(order) {
  if (!order) {
    alert("Erreur : Impossible de trouver les détails de cette commande.");
    return;
  }

  let modal = document.getElementById('invoice-modal');
  if (modal) modal.remove();

  const subtotal = parseFloat(order.subtotal || 0);
  const delivery = parseFloat(order.delivery_fee || 0);
  const tax = parseFloat(order.tax || 0);
  const total = parseFloat(order.total || 0);
  const dateStr = new Date(order.created_at).toLocaleDateString('fr-CA', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  let itemsHTML = '';
  if (order.items && Array.isArray(order.items)) {
    order.items.forEach(item => {
      const lineTotal = (parseFloat(item.price) * parseInt(item.qty)).toFixed(2);
      const remarqueLine = (item.remarque && item.remarque.trim() !== '')
        ? `<div style="font-size:0.8rem; color:#92400e; font-style:italic; margin-top:4px;">💬 Note: ${item.remarque}</div>`
        : '';

      itemsHTML += `
        <tr style="border-bottom:1px solid #e5e7eb;">
          <td style="padding:12px 8px; vertical-align:top;">
            <strong>${item.name || 'Produit'}</strong>
            ${remarqueLine}
          </td>
          <td style="padding:12px 8px; text-align:center;">${item.qty}</td>
          <td style="padding:12px 8px; text-align:right;">${parseFloat(item.price).toFixed(2)} $</td>
          <td style="padding:12px 8px; text-align:right; font-weight:bold;">${lineTotal} $</td>
        </tr>
      `;
    });
  }

  modal = document.createElement('div');
  modal.id = 'invoice-modal';
  modal.className = 'modal-bg show';
  modal.style.zIndex = '9999';
  modal.innerHTML = `
    <style>
      @media print {
        body * { visibility: hidden; }
        #invoice-print-area, #invoice-print-area * { visibility: visible; }
        #invoice-print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: white; }
        .no-print { display: none !important; }
      }
    </style>

    <div id="invoice-print-area" style="max-width:800px; margin:2rem auto; background:white; padding:2rem; border-radius:12px; box-shadow:0 4px 20px rgba(0,0,0,0.15); font-family: Arial, sans-serif; color:#1f2937;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0a1929; padding-bottom:1rem; margin-bottom:1.5rem;">
        <div>
          <h1 style="margin:0; color:#0a1929; font-size:1.8rem;">🌲 RuralGo</h1>
          <p style="margin:4px 0 0 0; color:#6b7280; font-size:0.9rem;">Livraison en milieu rural</p>
        </div>
        <div style="text-align:right;">
          <h2 style="margin:0; color:#f5a623; font-size:1.5rem;">FACTURE</h2>
          <p style="margin:4px 0 0 0; font-weight:bold;"># ${order.order_number || order.id}</p>
          <p style="margin:4px 0 0 0; color:#6b7280; font-size:0.9rem;">${dateStr}</p>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:2rem; margin-bottom:2rem;">
        <div style="background:#f9fafb; padding:1rem; border-radius:8px;">
          <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1rem;">🏪 Commerce</h3>
          <p style="margin:0; font-weight:bold;">${order.store_name || 'Commerce'}</p>
        </div>
        <div style="background:#f0fdf4; padding:1rem; border-radius:8px;">
          <h3 style="margin:0 0 0.5rem 0; color:#0a1929; font-size:1rem;">👤 Client</h3>
          <p style="margin:0; font-weight:bold;">${order.client_name || 'Client'}</p>
          <p style="margin:4px 0 0 0; font-size:0.9rem; color:#4b5563;">📞 ${order.client_phone || 'Non spécifié'}</p>
          <p style="margin:4px 0 0 0; font-size:0.9rem; color:#4b5563;">📍 ${order.client_address || order.address || 'Non spécifiée'}</p>
        </div>
      </div>

      <table style="width:100%; border-collapse:collapse; margin-bottom:2rem;">
        <thead>
          <tr style="background:#0a1929; color:white;">
            <th style="padding:12px 8px; text-align:left; border-radius:6px 0 0 0;">Produit</th>
            <th style="padding:12px 8px; text-align:center;">Qté</th>
            <th style="padding:12px 8px; text-align:right;">Prix unit.</th>
            <th style="padding:12px 8px; text-align:right; border-radius:0 6px 0 0;">Total</th>
          </tr>
        </thead>
        <tbody>${itemsHTML}</tbody>
      </table>

      <div style="display:flex; justify-content:flex-end; margin-bottom:2rem;">
        <div style="width:250px;">
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #e5e7eb;">
            <span>Sous-total</span><span>${subtotal.toFixed(2)} $</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #e5e7eb;">
            <span>Livraison</span><span>${delivery.toFixed(2)} $</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #e5e7eb;">
            <span>Taxes</span><span>${tax.toFixed(2)} $</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:12px 0; font-size:1.3rem; font-weight:bold; color:#0a1929;">
            <span>TOTAL</span><span>${total.toFixed(2)} $</span>
          </div>
        </div>
      </div>

      <div style="text-align:center; color:#6b7280; font-size:0.85rem; border-top:1px solid #e5e7eb; padding-top:1rem;">
        <p style="margin:0;">Merci de votre confiance ! Pour toute question, contactez le commerce directement.</p>
        <p style="margin:8px 0 0 0;">Généré par <strong>RuralGo Québec</strong></p>
      </div>
    </div>

    <div class="no-print" style="position:fixed; bottom:2rem; right:2rem; display:flex; gap:1rem; z-index:10000;">
      <button onclick="document.getElementById('invoice-modal').remove()" style="padding:12px 24px; background:#ef4444; color:white; border:none; border-radius:8px; cursor:pointer; font-weight:bold; box-shadow:0 4px 12px rgba(0,0,0,0.2);">
        ✖ Fermer
      </button>
      <button onclick="window.print()" style="padding:12px 24px; background:#10b981; color:white; border:none; border-radius:8px; cursor:pointer; font-weight:bold; box-shadow:0 4px 12px rgba(0,0,0,0.2); display:flex; align-items:center; gap:8px;">
        🖨️ Imprimer / PDF
      </button>
    </div>
  `;
  document.body.appendChild(modal);
}// ==========================================
// 📦 COMMANDES DU COMMERCE (INTÉGRÉES)
// ==========================================

function showStoreOrders() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter pour accéder à cette page.");
    openLoginModal();
    return;
  }

  switchView('view-store');
  
  // 🔥 Vérification sécurisée de l'existence des éléments avant de modifier .style
  const dashboard = document.getElementById('store-dashboard-section');
  const inventory = document.getElementById('store-inventory-section');
  const orders = document.getElementById('store-orders-section');

  if (dashboard) dashboard.style.display = 'none';
  if (inventory) inventory.style.display = 'none';
  if (orders) orders.style.display = 'block';

  renderStoreOrders();
  
  // Mettre en surbrillance l'onglet actif (Index 2 = Commandes)
  if (typeof highlightActiveNav === 'function') {
    highlightActiveNav('nav-store', 2);
  }
}

async function renderStoreOrders() {
  if (!window.currentUser || !window.currentUser.id) return; // Sécurité supplémentaire

  const myStore = stores.find(s => String(s.owner_id) === String(currentUser.id));
  const container = document.getElementById('store-orders-container');

  if (!myStore || !container) return;

  container.innerHTML = '<p style="text-align:center; padding:2rem; color:#666;">⏳ Chargement des commandes...</p>';

  try {
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select('*')
      .eq('store_id', String(myStore.id))
      .order('created_at', { ascending: false });

    if (error) throw error;

    window._storeOrders = orders;

    if (!orders || orders.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div style="font-size:3rem; margin-bottom:1rem;">📭</div>
          <h3>Aucune commande reçue</h3>
          <p>Vos nouvelles commandes apparaîtront ici.</p>
        </div>`;
      return;
    }

    // ... (le reste de votre fonction renderStoreOrders reste inchangé) ...
    // Assurez-vous d'utiliser la fonction generateStoreOrderCard que nous avons créée précédemment.
    let html = '<div style="display:grid; gap:1rem;">';
    orders.forEach(order => {
      if (typeof window.generateStoreOrderCard === 'function') {
        html += window.generateStoreOrderCard(order);
      }
    });
    html += '</div>';
    container.innerHTML = html;

  } catch (err) {
    console.error('❌ Erreur renderStoreOrders:', err);
    container.innerHTML = `<div style="text-align:center; padding:2rem; color:red;">❌ Erreur : ${err.message}</div>`;
  }
}
function generateStoreOrderCard(order) {
  let statusClass = 'pending';
  let statusLabel = '⏳ À préparer';
  let statusColor = '#f59e0b';

  if (['confirmed', 'in_progress'].includes(order.status)) {
    statusClass = 'active'; statusLabel = '🧑‍🍳 En cours'; statusColor = '#3b82f6';
  } else if (['delivered', 'completed'].includes(order.status)) {
    statusClass = 'completed'; statusLabel = '✅ Terminée'; statusColor = '#10b981';
  } else if (order.status === 'cancelled') {
    statusClass = 'cancelled'; statusLabel = '❌ Annulée'; statusColor = '#ef4444';
  }

  // Display client remarks if any
  let remarquesHTML = '';
  if (order.items && Array.isArray(order.items)) {
    order.items.forEach(item => {
      if (item.remarque && item.remarque.trim() !== '') {
        remarquesHTML += `
          <div style="background:#fef3c7; padding:0.6rem 0.8rem; border-radius:6px; margin-top:0.5rem; border-left:4px solid #f59e0b; font-size:0.9rem;">
            <strong>💬 ${item.name || 'Produit'} :</strong> <span style="color:#92400e;">${item.remarque}</span>
          </div>
        `;
      }
    });
  }

  // Action buttons based on status
  let actionsHTML = '';
  if (statusClass === 'pending') {
    actionsHTML = `<button class="btn-sm btn-blue" onclick="updateStoreOrderStatus('${order.id}', 'confirmed')">✅ Confirmer & Préparer</button>`;
  } else if (statusClass === 'active') {
    actionsHTML = `<button class="btn-sm btn-green" onclick="updateStoreOrderStatus('${order.id}', 'delivered')">📦 Prête / Livrée</button>`;
  }

  return `
    <div class="order-card" data-status="${statusClass}" style="background:white; padding:1.25rem; border-radius:10px; border:1px solid #e5e7eb; border-left: 5px solid ${statusColor}; box-shadow:0 2px 4px rgba(0,0,0,0.05);">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.75rem;">
        <div>
          <strong style="font-size:1.1rem; color:#0a1929;">Commande #${order.order_number || order.id}</strong>
          <span style="display:block; font-size:0.8rem; color:#6b7280; margin-top:2px;">${new Date(order.created_at).toLocaleString('fr-CA')}</span>
        </div>
        <span style="background:${statusColor}; color:white; padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:bold;">${statusLabel}</span>
      </div>
      
      <div style="font-size:0.9rem; color:#4b5563; margin-bottom:0.75rem; padding:0.75rem; background:#f9fafb; border-radius:6px;">
        <strong style="color:#0a1929;">👤 Client:</strong> ${order.client_name || 'Client'} <br>
        <strong style="color:#0a1929;">📍 Adresse:</strong> ${order.client_address || 'Non spécifiée'} <br>
        <strong style="color:#0a1929;">📞 Téléphone:</strong> ${order.client_phone || 'Non spécifié'}
      </div>

      <div style="margin-bottom:0.75rem;">
        <strong style="font-size:0.9rem; color:#0a1929;">🛒 Articles (${(order.items || []).length}):</strong>
        <ul style="margin:0.5rem 0 0 1.2rem; padding:0; font-size:0.85rem; color:#4b5563;">
          ${(order.items || []).map(item => `<li>${item.qty} × ${item.name} <span style="color:#10b981; font-weight:bold;">(${(item.price * item.qty).toFixed(2)} $)</span></li>`).join('')}
        </ul>
      </div>

      ${remarquesHTML}

      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #e5e7eb; padding-top:0.75rem; margin-top:0.75rem; flex-wrap:wrap; gap:0.5rem;">
        <span style="font-size:1.1rem; font-weight:bold; color:#0a1929;">💰 Total: ${parseFloat(order.total || 0).toFixed(2)} $</span>
        <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
          <button class="btn-sm btn-gray" onclick="openOrderInvoiceModal(window._storeOrders.find(o => String(o.id) === String('${order.id}')))">🖨️ Facture</button>
          ${actionsHTML}
        </div>
      </div>
    </div>
  `;
}

function filterStoreOrders(status) {
  const cards = document.querySelectorAll('#store-orders-list .order-card');
  cards.forEach(card => {
    if (status === 'all') {
      card.style.display = 'block';
    } else {
      card.style.display = card.dataset.status === status ? 'block' : 'none';
    }
  });
}

async function updateStoreOrderStatus(orderId, newStatus) {
  try {
    // Fetch current history to append the new status change
    const { data: orderData } = await supabaseClient.from('orders').select('status_history').eq('id', orderId).single();
    const history = orderData?.status_history || [];
    history.push({ status: newStatus, time: new Date().toISOString(), note: 'Mis à jour par le commerce' });

    // Update the order status and history in Supabase
    await supabaseClient.from('orders').update({
      status: newStatus,
      status_history: history
    }).eq('id', orderId);

    showToast('✅ Commande mise à jour !');
    renderStoreOrders(); // Refresh the list to show the new status
  } catch (err) {
    console.error('Erreur mise à jour statut:', err);
    showToast('❌ Erreur : ' + err.message);
  }
}


// ==========================================
// 📦 DERNIÈRES COMMANDES DANS LE DASHBOARD
// ==========================================

async function loadDashboardOrders(storeId, limit = 5) {
  const container = document.getElementById("store-dashboard-orders-container");

  if (!container) return;

  container.innerHTML = `
    <p style="color:#6b7280; margin:0;">
      ⏳ Chargement des commandes...
    </p>
  `;

  try {
    let query = supabaseClient
      .from("orders")
      .select("*")
      .eq("store_id", String(storeId))
      .order("created_at", { ascending: false });

    if (limit > 0) {
      query = query.limit(limit);
    }

    const { data: dashboardOrders, error } = await query;

    if (error) throw error;

    if (!dashboardOrders || dashboardOrders.length === 0) {
      container.innerHTML = `
        <p style="margin:0; color:#6b7280;">
          📭 Aucune commande pour le moment.
        </p>
      `;
      return;
    }

    // Compatible avec le bouton facture existant
    window._storeOrders = dashboardOrders;

    container.innerHTML = dashboardOrders
      .map(order => generateStoreOrderCard(order))
      .join("");
  } catch (err) {
    console.error("❌ Erreur loadDashboardOrders:", err);

    container.innerHTML = `
      <p style="color:#ef4444; margin:0;">
        ❌ Erreur lors du chargement des commandes : ${err.message}
      </p>
    `;
  }
}

// ==========================================
// 📦 INVENTAIRE TABBED INTERFACE
// ==========================================

function showStoreInventory() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    openLoginModal();
    return;
  }
  
  switchView('view-store');
  document.getElementById('store-dashboard-section').style.display = 'none';
  document.getElementById('store-inventory-section').style.display = 'block';
  document.getElementById('store-orders-section').style.display = 'none';

  // Default to the Products tab
  switchInventoryTab('products');
  
  // Highlight the active nav item (Inventaire is index 1)
  if (typeof highlightActiveNav === 'function') {
    highlightActiveNav('nav-store', 1);
  }
}

function switchInventoryTab(tabName) {
  const prodContent = document.getElementById('inventory-products-content');
  const catContent = document.getElementById('inventory-categories-content');
  const prodBtn = document.getElementById('tab-btn-products');
  const catBtn = document.getElementById('tab-btn-categories');

  if (tabName === 'products') {
    // Show Products, Hide Categories
    prodContent.style.display = 'block';
    catContent.style.display = 'none';
    
    // Style Active Tab
    prodBtn.style.borderBottom = '2px solid #f5a623';
    prodBtn.style.color = '#f5a623';
    catBtn.style.borderBottom = '2px solid transparent';
    catBtn.style.color = '#374151';
    
    renderStoreProducts();
  } else {
    // Show Categories, Hide Products
    prodContent.style.display = 'none';
    catContent.style.display = 'block';
    
    // Style Active Tab
    catBtn.style.borderBottom = '2px solid #f5a623';
    catBtn.style.color = '#f5a623';
    prodBtn.style.borderBottom = '2px solid transparent';
    prodBtn.style.color = '#374151';
    
    renderStoreCategories();
  }
}


async function fetchPendingOrdersCount() {
  if (!window.currentUser || window.currentUser.role !== 'store') return;
  try {
    const { data: storeData } = await supabaseClient
      .from('stores').select('id').eq('owner_id', window.currentUser.id).maybeSingle();
    if (!storeData) return;

    const { count } = await supabaseClient
      .from('orders').select('*', { count: 'exact', head: true })
      .eq('store_id', storeData.id)
      .in('status', ['pending', 'confirmed']);

    const el = document.getElementById('store-pending-count');
    if (el && count !== null) el.textContent = count;
  } catch (err) { console.error('❌ Erreur stats store:', err); }
}