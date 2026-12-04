// ==========================================
// 🧭 FICHIER 13 : ROUTER COMMERCE
// ==========================================
// Rôle : détecter le slug d'un commerce
// dans l'URL et exposer des utilitaires slug.
// ==========================================

(function () {
  function slugify(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function getCommerceSlugFromQuery() {
    const params = new URLSearchParams(window.location.search);

    return params.get("slug") || params.get("commerce") || null;
  }

  function getCommerceSlugFromPath() {
    const segments = window.location.pathname.split("/").filter(Boolean);

    const commerceIndex = segments.lastIndexOf("commerce");

    if (commerceIndex === -1) return null;

    const slug = segments[commerceIndex + 1];

    if (!slug) return null;

    // These are reserved routes, not public commerce slugs.
    if (slug === "dashboard" || slug === "public") {
      return null;
    }

    return decodeURIComponent(slug);
  }

  function getCommerceSlug() {
    return getCommerceSlugFromPath() || getCommerceSlugFromQuery();
  }

  window.slugifyCommerceName = slugify;

  window.RuralGoCommerceRouter = {
    slugify,
    getCommerceSlug,
    getCommerceSlugFromPath,
    getCommerceSlugFromQuery
  };
})();


// ==========================================
// 🛒 ROUTEUR COMMERCE PUBLIC (DB)
// ==========================================
async function showStorePublic(store_id) {
  console.log("🏪 [PUBLIC] Affichage du commerce:", store_id);

  // ✅ Charger les données fraîches
  await loadStoresFromDB(true);
  await loadProductsFromDB(true);
  await loadCategoriesFromDB(true);

  const store = window.appData.stores.find(s => String(s.id) === String(store_id));
  if (!store) {
    showToast('❌ Commerce introuvable');
    return;
  }

  // Afficher la vue
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  const publicView = document.getElementById('view-store-public');
  if (publicView) {
    publicView.style.display = 'block';
    publicView.classList.add('active');
  }

  // Remplir les infos
  document.getElementById('store-public-name').textContent = store.name;
  document.getElementById('store-public-type').textContent = store.type || 'Commerce';
  document.getElementById('store-public-address').textContent = store.address || 'Adresse non spécifiée';

  // Charger les produits
  const storeProducts = window.appData.products.filter(p => String(p.store_id) === String(store.id));
  renderPublicProducts(store.id, storeProducts);
}