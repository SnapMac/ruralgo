// ==========================================
// 🚀 FICHIER 00 : BOOTSTRAP + TEMPLATE ENGINE
// ==========================================

(function () {
  // ==========================================
  // 🧩 TEMPLATE ENGINE (SANS WRAPPER)
  // ==========================================
  class TemplateEngine {
    constructor() {
      this.registry = new Map();
      this.loading = new Set();
    }

    async load(id, url, containerId = 'app-content', position = 'beforeend', forceReload = false) {
      if (this.loading.has(id)) {
        console.log(`⏳ [TEMPLATE] ${id} déjà en cours, skip`);
        return;
      }
      if (!forceReload && this.registry.has(id)) {
        console.log(`✅ [TEMPLATE] ${id} déjà chargé, skip`);
        return;
      }

      this.loading.add(id);
      try {
        const container = document.getElementById(containerId);
        if (!container) throw new Error(`Conteneur #${containerId} introuvable`);

        const response = await fetch(url + '?v=' + Date.now(), { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status} pour ${url}`);

        const html = await response.text();

        // ✅ INJECTION DIRECTE SANS WRAPPER
        const temp = document.createElement('div');
        temp.innerHTML = html;

        while (temp.firstChild) {
          container.appendChild(temp.firstChild);
        }

        this.registry.set(id, { url, containerId, position, loadedAt: Date.now() });
        console.log(`✅ [TEMPLATE] ${id} injecté (${position})`);
      } catch (error) {
        console.error(`❌ [TEMPLATE] Erreur ${id}:`, error);
        throw error;
      } finally {
        this.loading.delete(id);
      }
    }

    async loadInOrder(templates) {
      for (const t of templates) {
        await this.load(t.id, t.url, t.containerId || 'app-content', t.position || 'beforeend');
      }
    }

    async loadMultiple(templates) {
      await Promise.all(templates.map(t =>
        this.load(t.id, t.url, t.containerId || 'app-content', t.position || 'beforeend')
      ));
    }

    isLoaded(id) { return this.registry.has(id); }
  }

  window.TemplateEngine = TemplateEngine;
  window.templateEngine = new TemplateEngine();
  console.log('✅ [TEMPLATE ENGINE] Initialisé');

  // ==========================================
  // 🎭 SYSTÈME DE NAVIGATION UNIFIÉ
  // ==========================================
  window.switchView = function (viewId, sectionId = null) {
    console.log(`🎭 [NAV] Switch → ${viewId}${sectionId ? '/' + sectionId : ''}`);

    document.querySelectorAll('.view').forEach(v => {
      v.style.display = 'none';
      v.classList.remove('active');
    });

    const targetView = document.getElementById(viewId);
    if (!targetView) {
      console.error(`❌ [NAV] Vue "${viewId}" introuvable`);
      return false;
    }
    targetView.style.display = 'block';
    targetView.classList.add('active');

    if (sectionId) {
      const targetSection = document.getElementById(sectionId);
      if (targetSection) {
        targetSection.style.display = 'block';
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    return true;
  };

  window.goHome = function () {
    console.log('🏠 [NAV] Retour à l\'accueil');

    if (window.currentUser) {
      const roleDashboards = {
        'client': { view: 'view-client', section: 'stores-section' },
        'store': { view: 'view-store', section: 'store-dashboard-section' },
        'driver': { view: 'view-driver', section: 'driver-dashboard-section' },
        'livreur': { view: 'view-driver', section: 'driver-dashboard-section' },
        'admin': { view: 'view-admin', section: null }
      };

      const dashboard = roleDashboards[window.currentUser.role];
      if (dashboard) {
        switchView(dashboard.view, dashboard.section);
      }
    } else {
      switchView('view-landing');
    }
  };

  // ==========================================
  // 🚀 BOOTSTRAP PRINCIPAL
  // ==========================================
  const bootErrors = [];
  let rootHref = new URL("./", window.location.href).href;

  try {
    const bootstrapScript = document.currentScript || document.querySelector('script[src*="00-bootstrap.js"]');
    if (bootstrapScript?.src) rootHref = new URL("../", bootstrapScript.src).href;
  } catch (error) {
    console.warn("[RuralGo] Impossible de déterminer la racine :", error);
  }

  function asset(path) { return new URL(path, rootHref).href; }

  // ✅ ORDRE EXPLICITE AVEC POSITIONS
  const PAGE_FRAGMENTS = [
    { id: 'header', url: 'pages/shared/header.html', position: 'afterbegin' },
    { id: 'landing', url: 'pages/public/landing.html', position: 'beforeend' },
    { id: 'client-view', url: 'pages/client/client.html', position: 'beforeend' },
    { id: 'driver-view', url: 'pages/driver/driver.html', position: 'beforeend' },
    { id: 'store-view', url: 'pages/commerce/dashboard.html', position: 'beforeend' },
    { id: 'store-public', url: 'pages/commerce/public.html', position: 'beforeend' },
    { id: 'admin-view', url: 'pages/admin/admin.html', position: 'beforeend' },
    { id: 'modals', url: 'pages/shared/modals.html', position: 'beforeend' },
    { id: 'footer', url: 'pages/shared/footer.html', position: 'beforeend' }
  ];

  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const configFile = isLocalhost ? "js/local-config.js" : "js/01-config.js";

  const APP_SCRIPTS = [
    configFile, "js/02-data.js", "js/03-utils.js", "js/04-auth.js",
    "js/05-notifications.js", "js/06-client.js", "js/07-store.js",
    "js/08-driver.js", "js/09-admin.js", "js/10-payment.js",
    "js/11-one-store.js", "js/12-init.js", "js/13-commerce-router.js",
    "js/14-commerce-public.js", "js/15-client-order-cards.js",
    "js/16-commerce-dashboard-orders.js", "js/17-session-restore.js","js/18-orders.js"
  ];

  function getLoader() { return document.getElementById("page-loader"); }

  function setLoaderStatus(message, isError = false) {
    const loader = getLoader();
    if (!loader) return;
    let status = document.getElementById("page-loader-status");
    if (!status) {
      status = document.createElement("div");
      status.id = "page-loader-status";
      status.style.cssText = "margin-top: 1rem; font-size: 0.85rem; max-width: 650px; text-align: center; word-break: break-word; padding: 0 1rem;";
      loader.appendChild(status);
    }
    status.style.color = isError ? "#ef4444" : "#6b7280";
    status.textContent = message;
  }

  function showFatal(lines) {
    const errorLines = Array.isArray(lines) ? lines : [String(lines)];
    console.error("[RuralGo] Erreur fatale :", errorLines);
    const loader = getLoader();
    if (!loader) { alert(errorLines.join("\n")); return; }
    loader.style.setProperty("display", "flex", "important");
    loader.innerHTML = `
      <div style="max-width:750px; padding:2rem; text-align:center;">
        <div style="font-size:2.5rem; margin-bottom:1rem;">❌</div>
        <h2 style="color:#ef4444; margin-bottom:1rem;">RuralGo n'a pas pu démarrer</h2>
        <div style="background:white; border:1px solid #fecaca; border-radius:10px; padding:1.25rem; color:#111827; text-align:left;">
          ${errorLines.map(l => `<div style="margin-bottom:0.5rem; font-size:0.9rem;">• ${l}</div>`).join("")}
        </div>
        <button onclick="window.location.reload()" style="margin-top:1.25rem; background:#0a1929; color:white; border:none; padding:10px 18px; border-radius:8px; cursor:pointer; font-weight:bold;">🔄 Recharger</button>
      </div>`;
  }

  window.addEventListener("error", (event) => {
    bootErrors.push(event.message || "Erreur JS inconnue");
    console.error("[RuralGo] Erreur JS :", event);
    setLoaderStatus(`❌ ${event.message}`, true);
  });

  window.addEventListener("unhandledrejection", (event) => {
    const message = event.reason?.message || String(event.reason || "Promise rejetée");
    bootErrors.push(message);
    console.error("[RuralGo] Promise rejetée :", event.reason);
    setLoaderStatus(`❌ ${message}`, true);
  });

  if (window.location.protocol === "file:") {
    showFatal(["RuralGo ne peut pas charger avec file://.", "Utilisez un serveur local (npx serve ou Live Server)."]);
    return;
  }

  async function bootstrap() {
    const appContent = document.getElementById("app-content");
    if (!appContent) {
      showFatal(["Le conteneur #app-content est introuvable dans index.html."]);
      return;
    }

    const engine = window.templateEngine;

    setLoaderStatus("Chargement des fragments HTML...");

    try {
      // Charger les fragments SÉQUENTIELLEMENT
      await engine.loadInOrder(PAGE_FRAGMENTS.map(f => ({
        id: f.id,
        url: asset(f.url),
        position: f.position
      })));

      console.log(`✅ [BOOTSTRAP] ${PAGE_FRAGMENTS.length} fragments chargés dans l'ordre`);

      // ✅ CRITIQUE : Appliquer les styles fixed AU HEADER IMMÉDIATEMENT
      applyHeaderFixedStyles();

      // ✅ CRITIQUE : Marquer le body comme prêt pour le padding-top
      document.body.classList.add('app-ready');

    } catch (error) {
      console.error("[RuralGo] Erreur chargement fragments:", error);
      showFatal([`Erreur chargement : ${error.message}`, "Vérifiez que pages/shared/header.html existe"]);
      return;
    }

    setLoaderStatus("Chargement des scripts JavaScript...");
    for (const scriptPath of APP_SCRIPTS) {
      const src = asset(scriptPath);
      try {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = src;
          script.async = false;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error(`Fichier introuvable: ${scriptPath}`));
          document.head.appendChild(script);
        });
      } catch (error) {
        showFatal([`Le fichier JavaScript n'a pas pu être chargé: ${scriptPath}`, error.message]);
        return;
      }
    }

    // Initialiser l'état par défaut
    initializeDefaultState();

    window.APP_READY = true;
    document.dispatchEvent(new CustomEvent("app:ready", { detail: { bootErrors } }));

    const loader = getLoader();
    if (loader) loader.style.setProperty("display", "none", "important");

    console.log("🚀 [BOOTSTRAP] Application démarrée avec succès");
  }

  /**
 * Applique les styles fixed au header immédiatement après injection
 */
  function applyHeaderFixedStyles() {
    const header = document.querySelector('header');
    if (!header) {
      console.warn('⚠️ [BOOTSTRAP] Header non trouvé, retry...');
      setTimeout(applyHeaderFixedStyles, 100);
      return;
    }

    console.log('✅ [BOOTSTRAP] Application des styles fixed au header');

    // Forcer les styles
    header.style.cssText = `
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    right: 0 !important;
    width: 100% !important;
    z-index: 10000 !important;
    overflow: visible !important;
  `;

    // Appliquer le padding au body
    document.body.style.paddingTop = '85px';
    document.body.classList.add('app-ready');

    // Forcer app-content
    const appContent = document.getElementById('app-content');
    if (appContent) {
      appContent.style.height = 'auto';
      appContent.style.overflow = 'visible';
    }
  }

  function initializeDefaultState() {
    console.log('🎯 [BOOTSTRAP] Initialisation de l\'état par défaut...');

    document.querySelectorAll('.view').forEach(v => {
      v.style.display = 'none';
      v.classList.remove('active');
    });

    const landing = document.getElementById('view-landing');
    if (landing) {
      landing.style.display = 'block';
      landing.classList.add('active');
    }

    ['stores-section', 'store-detail-section', 'cart-section',
      'client-orders-section', 'client-order-detail-section',
      'client-profile-section'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });

    const storesSection = document.getElementById('stores-section');
    if (storesSection) storesSection.style.display = 'block';

    console.log('✅ [BOOTSTRAP] État par défaut initialisé');
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => bootstrap().catch(showFatal));
  } else {
    bootstrap().catch(showFatal);
  }
})();

// ==========================================
// 📜 EFFET HEADER AU SCROLL
// ==========================================
window.addEventListener('scroll', () => {
  const header = document.querySelector('header');
  if (header) {
    if (window.scrollY > 50) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  }
}, { passive: true });

// ==========================================
// 🔝 FORCER LE HEADER FIXED (AVEC TIMEOUT)
// ==========================================
(function forceHeaderFixed() {
  const header = document.querySelector('header');

  if (!header) {
    console.warn('⚠️ [HEADER] Header non trouvé, attente de app:ready...');
    document.addEventListener('app:ready', () => {
      setTimeout(forceHeaderFixed, 100);
    }, { once: true });
    return;
  }

  console.log('✅ [HEADER] Application des styles fixed...');

  header.style.cssText = `
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    right: 0 !important;
    width: 100% !important;
    z-index: 10000 !important;
    overflow: visible !important;
  `;

  document.body.style.paddingTop = '85px';

  const appContent = document.getElementById('app-content');
  if (appContent) {
    appContent.style.height = 'auto';
    appContent.style.overflow = 'visible';
  }

  console.log('✅ [HEADER] Styles fixed appliqués');
})();


  // ==========================================
  // 🎯 ACTIVE STATE NAVIGATION
  // ==========================================
  /**
   * Met en surbrillance l'élément de menu actif dans le header
   * @param {string} navId - ID du nav (nav-client, nav-store, nav-driver, nav-admin)
   * @param {number} index - Index du lien à activer (0-based)
   */
  window.setActiveNavItem = function(navId, index) {
    // Retirer active de tous les liens de tous les navs
    document.querySelectorAll('.nav-menus nav ul li a').forEach(a => {
      a.classList.remove('active');
    });

    // Activer le lien cible
    const nav = document.getElementById(navId);
    if (nav) {
      const links = nav.querySelectorAll('ul li a');
      if (links[index]) {
        links[index].classList.add('active');
      }
    }
  };