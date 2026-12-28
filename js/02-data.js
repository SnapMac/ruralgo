// ==========================================
// 📦 FICHIER 02 : DONNÉES PAR DÉFAUT
// ==========================================
// Rôle : Données initiales (commerces, catégories, produits)
// Ces données seront remplacées par Supabase au chargement
// ==========================================

console.log("🔄 [02-data.js] Chargement des données par défaut...");

// ==========================================
// 🛡️ INITIALISATION SÉCURISÉE (À PLACER EN TOUT PREMIER)
// ==========================================

(function initGlobalVariables() {
  // Variables globales legacy (rétrocompatibilité)
  if (typeof window.stores === 'undefined') window.stores = [];
  if (typeof window.products === 'undefined') window.products = [];
  if (typeof window.categories === 'undefined') window.categories = [];
  if (typeof window.orders === 'undefined') window.orders = [];
  if (typeof window.profiles === 'undefined') window.profiles = [];

  // Cache principal
  if (!window.appData) {
    window.appData = {
      stores: window.stores,
      products: window.products,
      categories: window.categories,
      orders: window.orders,
      profiles: window.profiles,
      lastUpdate: 0,
      cacheTTL: 30000,
      initialized: false
    };
  }

  console.log('🛡️ [DATA] Variables globales initialisées');
})();



// ==========================================
// 📂 CATÉGORIES PAR DÉFAUT
// ==========================================
categories = [
  { id: 1, name: 'Fruits et légumes', icon: '🥬' },
  { id: 2, name: 'Produits laitiers', icon: '🥛' },
  { id: 3, name: 'Viandes et poissons', icon: '🥩' },
  { id: 4, name: 'Pain et boulangerie', icon: '🍞' },
  { id: 5, name: 'Épicerie sèche', icon: '🥫' },
  { id: 6, name: 'Boissons', icon: '🥤' },
  { id: 7, name: 'Surgelés', icon: '🧊' },
  { id: 8, name: 'Entretien ménager', icon: '🧹' },
  { id: 10, name: 'Médicaments', icon: '💊' },
  { id: 11, name: 'Soins personnels', icon: '🧴' },
  { id: 12, name: 'Bébés', icon: '👶' },
  { id: 13, name: 'Vitamines', icon: '💉' },
  { id: 15, name: 'Collations', icon: '🍿' },
  { id: 16, name: 'Glaces', icon: '🍦' },
  { id: 17, name: 'Tabac', icon: '🚬' },
  { id: 20, name: 'Plats principaux', icon: '🍲' },
  { id: 21, name: 'Entrées', icon: '🥗' },
  { id: 22, name: 'Desserts', icon: '🍰' },
  { id: 23, name: 'Restauration rapide', icon: '🍟' },
  { id: 25, name: 'Outils', icon: '🔧' },
  { id: 26, name: 'Matériaux', icon: '🪵' },
  { id: 27, name: 'Plomberie', icon: '🚿' },
  { id: 28, name: 'Électricité', icon: '💡' },
  { id: 29, name: 'Jardinage', icon: '🌱' },
  { id: 30, name: 'Peinture', icon: '🎨' }
];

// ==========================================
// 🛍️ PRODUITS PAR DÉFAUT
// ==========================================
products = [
  { id: 1, store_id: 1, category_id: 2, name: 'Lait 2% 2L', desc: 'Lait frais du Québec', price: 4.99, icon: '🥛', available: true },
  { id: 2, store_id: 1, category_id: 4, name: 'Pain tranché blanc', desc: 'Pain frais du jour', price: 3.49, icon: '🍞', available: true },
  { id: 3, store_id: 1, category_id: 2, name: 'Douzaine d\'œufs', desc: 'Œufs frais gros', price: 5.29, icon: '🥚', available: true },
  { id: 4, store_id: 1, category_id: 2, name: 'Fromage cheddar', desc: 'Bloc 400g', price: 7.99, icon: '🧀', available: true },
  { id: 5, store_id: 1, category_id: 1, name: 'Pommes Gala 3lb', desc: 'Pommes du Québec', price: 6.49, icon: '🍎', available: true },
  { id: 6, store_id: 1, category_id: 1, name: 'Carottes 2lb', desc: 'Carottes fraîches', price: 3.29, icon: '🥕', available: true },
  { id: 7, store_id: 1, category_id: 6, name: 'Jus d\'orange 1.5L', desc: '100% pur jus', price: 5.99, icon: '🍊', available: true },
  { id: 8, store_id: 1, category_id: 5, name: 'Riz basmati 2kg', desc: 'Riz importé', price: 8.49, icon: '🍚', available: true },
  { id: 30, store_id: 1, category_id: 3, name: 'Poitrine de poulet 1kg', desc: 'Fraîche du jour', price: 11.99, icon: '🍗', available: true },
  { id: 31, store_id: 1, category_id: 1, name: 'Bananes (régime)', desc: 'Par livre', price: 0.79, icon: '🍌', available: true },
  { id: 32, store_id: 1, category_id: 1, name: 'Tomates 2lb', desc: 'Tomates de serre', price: 4.49, icon: '🍅', available: true },
  { id: 33, store_id: 1, category_id: 7, name: 'Pizza surgelée', desc: 'Pepperoni', price: 7.99, icon: '🍕', available: true },
  { id: 34, store_id: 1, category_id: 8, name: 'Savon à vaisselle', desc: 'Dawn 739ml', price: 4.49, icon: '🧼', available: true },
  { id: 35, store_id: 1, category_id: 5, name: 'Pâtes spaghetti 500g', desc: 'Pâtes alimentaires', price: 2.29, icon: '🍝', available: true },
  { id: 36, store_id: 1, category_id: 6, name: 'Café régulier 300g', desc: 'Café moulu', price: 9.99, icon: '☕', available: true },
  { id: 9, store_id: 2, category_id: 10, name: 'Acétaminophène 500mg', desc: '24 comprimés', price: 8.99, icon: '💊', available: true },
  { id: 10, store_id: 2, category_id: 11, name: 'Désinfectant mains', desc: '500ml', price: 4.99, icon: '🧴', available: true },
  { id: 11, store_id: 2, category_id: 11, name: 'Savon corporel', desc: '400ml Dove', price: 6.49, icon: '🧼', available: true },
  { id: 12, store_id: 3, category_id: 6, name: 'Coca-Cola 2L', desc: 'Boisson gazeuse', price: 2.99, icon: '🥤', available: true },
  { id: 13, store_id: 3, category_id: 15, name: 'Chips Lay\'s nature', desc: '235g', price: 4.29, icon: '🍟', available: true },
  { id: 14, store_id: 5, category_id: 23, name: 'Hamburger classique', desc: 'Bœuf, laitue, tomate', price: 8.99, icon: '🍔', available: true },
  { id: 15, store_id: 5, category_id: 23, name: 'Hot-dog', desc: 'Classique avec moutarde', price: 4.99, icon: '🌭', available: true },
  { id: 16, store_id: 5, category_id: 23, name: 'Poutine', desc: 'Frites, sauce, fromage', price: 10.99, icon: '🍟', available: true },
  { id: 17, store_id: 4, category_id: 20, name: 'Pizza pepperoni', desc: 'Grand format 16 pouces', price: 18.99, icon: '🍕', available: true },
  { id: 18, store_id: 4, category_id: 20, name: 'Pâtes carbonara', desc: 'Portion généreuse', price: 14.99, icon: '🍝', available: true },
  { id: 19, store_id: 4, category_id: 21, name: 'Salade César', desc: 'Avec poulet grillé', price: 12.99, icon: '🥗', available: true },
  { id: 20, store_id: 6, category_id: 25, name: 'Marteau 16oz', desc: 'Manche en bois', price: 15.99, icon: '🔨', available: true },
  { id: 21, store_id: 6, category_id: 25, name: 'Tournevis set 6 pcs', desc: 'Plat et cruciforme', price: 19.99, icon: '🪛', available: true }
];

// ==========================================
// 🔢 COMPTEURS POUR NOUVEAUX IDs
// ==========================================
// ✅ CORRIGÉ (sans let) :
nextStoreId = 7;
nextCatId = 31;
nextProdId = 100;
// ==========================================
// ✅ FIN DU CHARGEMENT
// ==========================================
console.log("✅ [02-data.js] Données par défaut chargées :");
console.log("   - " + stores.length + " commerces");
console.log("   - " + categories.length + " catégories");
console.log("   - " + products.length + " produits");



// ==========================================
// 🏪 CHARGEMENT DES COMMERCES (DB)
// ==========================================
async function loadStoresFromDB(forceRefresh = false) {
  if (!window.appData) {
    window.appData = { stores: [], products: [], categories: [], orders: [], profiles: [], lastUpdate: 0, cacheTTL: 30000 };
  }

  const now = Date.now();

  if (!forceRefresh && window.appData.stores.length > 0 && (now - window.appData.lastUpdate) < window.appData.cacheTTL) {
    return window.appData.stores;
  }

  try {
    const { data: dbStores, error } = await supabaseClient
      .from('stores')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const filteredStores = (dbStores || []).filter(s =>
      !s.status || s.status === 'active' || s.status === 'approved'
    );

    // ✅ SYNC : Mettre à jour les DEUX sources
    window.appData.stores = filteredStores;
    window.stores = filteredStores;  // Rétrocompatibilité

    window.appData.lastUpdate = now;
    window.appData.initialized = true;
    console.log(`✅ [DATA] ${filteredStores.length} commerces chargés`);

    return filteredStores;
  } catch (error) {
    console.error("❌ [DATA] Erreur loadStoresFromDB:", error);
    return window.appData.stores;
  }
}

async function loadProductsFromDB(forceRefresh = false) {
  if (!window.appData) {
    window.appData = { stores: [], products: [], categories: [], orders: [], profiles: [], lastUpdate: 0, cacheTTL: 30000 };
  }

  const now = Date.now();

  if (!forceRefresh && window.appData.products.length > 0 && (now - window.appData.lastUpdate) < window.appData.cacheTTL) {
    return window.appData.products;
  }

  try {
    const { data: dbProducts, error } = await supabaseClient
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const filteredProducts = (dbProducts || []).filter(p => {
      if ('available' in p) return p.available === true;
      if ('status' in p) return p.status === 'active' || p.status === 'published';
      return true;
    });

    // ✅ SYNC
    window.appData.products = filteredProducts;
    window.products = filteredProducts;

    console.log(`✅ [DATA] ${filteredProducts.length} produits chargés`);
    return filteredProducts;
  } catch (error) {
    console.error("❌ [DATA] Erreur loadProductsFromDB:", error);
    return window.appData.products;
  }
}




// ==========================================
// 🛍️ CHARGEMENT DES PRODUITS (DB)
// ==========================================
async function loadProductsFromDB(forceRefresh = false) {
  // ✅ Sécurité
  if (!window.appData) {
    window.appData = {
      stores: [],
      products: [],
      categories: [],
      orders: [],
      profiles: [],
      lastUpdate: 0,
      cacheTTL: 30000,
      initialized: false
    };
  }

  const now = Date.now();

  if (!forceRefresh &&
    window.appData.products.length > 0 &&
    (now - window.appData.lastUpdate) < window.appData.cacheTTL) {
    console.log("⚡ [DATA] Produits chargés depuis le cache");
    return window.appData.products;
  }

  try {
    console.log("🔄 [DATA] Chargement des produits depuis Supabase...");

    // ✅ CORRECTION : Ne pas filtrer sur 'available' si la colonne n'existe pas
    // Charger tous les produits, puis filtrer côté client si nécessaire
    const { data: dbProducts, error } = await supabaseClient
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error("❌ [DATA] Erreur Supabase products:", error);
      throw error;
    }

    // ✅ Filtrage côté client : vérifier si la colonne existe
    const filteredProducts = (dbProducts || []).filter(p => {
      // Si la colonne 'available' existe, l'utiliser
      if ('available' in p) {
        return p.available === true;
      }
      // Si la colonne 'status' existe, l'utiliser
      if ('status' in p) {
        return p.status === 'active' || p.status === 'published';
      }
      // Sinon, accepter tous les produits
      return true;
    });

    window.appData.products = filteredProducts;
    window.products = filteredProducts;  // ✅ Synchronisation sécurisée

    console.log(`✅ [DATA] ${window.appData.products.length} produits chargés`);
    return window.appData.products;

  } catch (error) {
    console.error("❌ [DATA] Erreur loadProductsFromDB:", error);
    return window.appData.products;
  }
}

// ==========================================
// 📂 CHARGEMENT DES CATÉGORIES (DB)
// ==========================================
async function loadCategoriesFromDB(forceRefresh = false) {
  if (!window.appData) {
    window.appData = { stores: [], products: [], categories: [], orders: [], profiles: [], lastUpdate: 0, cacheTTL: 30000 };
  }

  const now = Date.now();

  if (!forceRefresh && window.appData.categories.length > 0 && (now - window.appData.lastUpdate) < window.appData.cacheTTL) {
    return window.appData.categories;
  }

  try {
    const { data: dbCategories, error } = await supabaseClient
      .from('categories')
      .select('*')
      .order('name');

    if (error) throw error;

    // ✅ SYNC
    window.appData.categories = dbCategories || [];
    window.categories = window.appData.categories;

    console.log(`✅ [DATA] ${window.appData.categories.length} catégories chargées`);
    return window.appData.categories;
  } catch (error) {
    console.error("❌ [DATA] Erreur loadCategoriesFromDB:", error);
    return window.appData.categories;
  }
}

// ==========================================
// 📦 CHARGEMENT DES COMMANDES (DB)
// ==========================================
async function loadOrdersFromDB(userId = null, role = null, forceRefresh = false) {
  if (!window.appData) {
    window.appData = {
      stores: [], products: [], categories: [],
      orders: [], profiles: [],
      lastUpdate: 0, cacheTTL: 30000, initialized: false
    };
  }

  const now = Date.now();

  if (!forceRefresh &&
    window.appData.orders.length > 0 &&
    (now - window.appData.lastUpdate) < window.appData.cacheTTL) {
    return window.appData.orders;
  }

  try {
    let query = supabaseClient.from('orders').select('*');

    if (role === 'client' && userId) {
      query = query.eq('client_id', userId);
    } else if (role === 'store' && userId) {
      const { data: orders, error } = await supabaseClient
        .from('orders')
        .select(`
    *,
    store:stores!orders_store_id_fkey(id, name, icon, address),
    billing_store:stores!orders_billing_store_id_fkey(id, name)
  `)
        .order('created_at', { ascending: false });

      if (store) {
        query = query.eq('store_id', store.id);
      }
    } else if (role === 'driver' && userId) {
      query = query.eq('driver_id', userId);
    }

    query = query.order('created_at', { ascending: false });

    const { data: dbOrders, error } = await query;
    if (error) throw error;

    window.appData.orders = dbOrders || [];
    window.orders = window.appData.orders;  // ✅ Synchronisation sécurisée

    console.log(`✅ [DATA] ${window.appData.orders.length} commandes chargées`);
    return window.appData.orders;

  } catch (error) {
    console.error("❌ [DATA] Erreur loadOrdersFromDB:", error);
    return window.appData.orders;
  }
}

// ==========================================
// 🔄 CHARGEMENT COMPLET (TOUTES LES DONNÉES)
// ==========================================
async function loadAllData(forceRefresh = false) {
  console.log("🔄 [DATA] Chargement complet des données...");

  if (!window.appData) {
    window.appData = {
      stores: [], products: [], categories: [],
      orders: [], profiles: [],
      lastUpdate: 0, cacheTTL: 30000, initialized: false
    };
  }

  try {
    await Promise.all([
      loadStoresFromDB(forceRefresh),
      loadProductsFromDB(forceRefresh),
      loadCategoriesFromDB(forceRefresh)
    ]);

    console.log("✅ [DATA] Toutes les données chargées avec succès");
    return true;
  } catch (error) {
    console.error("❌ [DATA] Erreur chargement complet:", error);
    return false;
  }
}

// ==========================================
// 🔄 RAFFRAÎCHISSEMENT PÉRIODIQUE
// ==========================================
let dataRefreshInterval = null;

function startDataRefresh(interval = 60000) {
  // ✅ Éviter les doubles intervalles
  if (dataRefreshInterval) {
    clearInterval(dataRefreshInterval);
  }

  console.log(`⏱️ [DATA] Rafraîchissement automatique toutes les ${interval / 1000}s`);

  dataRefreshInterval = setInterval(async () => {
    if (document.visibilityState === 'visible') {
      // ✅ Sécurité : vérifier que appData existe avant de rafraîchir
      if (window.appData) {
        await loadAllData(true);
      } else {
        console.warn("⚠️ [DATA] appData non initialisé, skip refresh");
      }
    }
  }, interval);
}

// ==========================================
// 🚀 INITIALISATION AU CHARGEMENT
// ==========================================
document.addEventListener('app:ready', async () => {
  console.log("🚀 [DATA] Initialisation des données...");

  // ✅ Sécurité : réinitialiser appData si nécessaire
  if (!window.appData) {
    window.appData = {
      stores: [],
      products: [],
      categories: [],
      orders: [],
      profiles: [],
      lastUpdate: 0,
      cacheTTL: 30000,
      initialized: false
    };
  }

  await loadAllData(true);
  startDataRefresh(60000); // Rafraîchir toutes les 60s
});

console.log("✅ [02-data.js] Module de données chargé !");