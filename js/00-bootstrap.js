// ==========================================
// 🚀 BOOTSTRAP RURALGO
// ==========================================
// Moteur de templates : js/00-template-engine.js (ne pas redéfinir)
// Styles du header : css/sections/header.css (aucun forçage JS)
// ==========================================

(function () {
  'use strict';

  // ==========================================
  // 🧭 ÉTAT ACTIF DE LA NAVIGATION
  // Installé en premier : disponible avant tout appel.
  // ==========================================
  if (!window.__ruralGoNavInstalled) {
    window.__ruralGoNavInstalled = true;

    const NAV_SELECTOR = '.nav-menus a, .nav-menus button, header nav a, header nav button, [data-nav], [data-nav-key]';

    const SYNONYMS = {
      stores: ['stores', 'store', 'commerces', 'commerce', 'boutiques', 'shop', 'shops', 'magasins'],
      cart: ['cart', 'panier', 'mycart', 'basket'],
      orders: ['orders', 'order', 'commandes', 'commande', 'mescommandes'],
      profile: ['profile', 'profil', 'monprofil', 'account', 'compte'],
      dashboard: ['dashboard', 'tableau', 'tableaudebord', 'accueil', 'home', 'landing'],
      history: ['history', 'historique'],
      wallet: ['wallet', 'portefeuille', 'solde', 'balance'],
      products: ['products', 'produits', 'inventory', 'inventaire', 'mesproduits'],
      categories: ['categories', 'categorie'],
      drivers: ['drivers', 'driver', 'livreur', 'livreurs', 'livraisons'],
      admin: ['admin', 'administration', 'admins'],
      users: ['users', 'utilisateurs', 'clients', 'user'],
      settings: ['settings', 'parametres', 'reglages'],
      notifications: ['notifications', 'notification', 'notif'],
      tracking: ['tracking', 'suivi', 'map', 'carte']
    };

    let lastKey = null;

    function slug(value) {
      return String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\(.*?\)/g, '')
        .replace(/[^a-z0-9]/g, '');
    }

    function canonical(raw) {
      const key = slug(raw);
      if (!key) return null;
      for (const group in SYNONYMS) {
        if (SYNONYMS[group].indexOf(key) !== -1) return group;
      }
      return key;
    }

    function keysOf(el) {
      const keys = [];
      const push = (v) => { const c = canonical(v); if (c) keys.push(c); };

      push(el.getAttribute('data-nav'));
      push(el.getAttribute('data-nav-key'));
      push(el.getAttribute('data-section'));
      push(el.getAttribute('data-view'));

      const href = el.getAttribute('href');
      if (href && href.charAt(0) === '#') push(href.slice(1));

      const onclick = el.getAttribute('onclick');
      if (onclick) {
        (onclick.match(/[A-Za-z_$][\w$]*\s*\(/g) || [])
          .forEach((fn) => push(fn.replace(/\s*\($/, '').replace(/^show/, '')));
        (onclick.match(/['"][^'"]+['"]/g) || [])
          .forEach((a) => push(a.replace(/['"]/g, '')));
      }

      if (!keys.length) push(el.textContent);
      return keys;
    }

    function siteHeader() {
      return document.querySelector('#app-content > header');
    }

    function navItems() {
      const header = siteHeader();
      if (!header) return [];
      return Array.prototype.filter.call(
        header.querySelectorAll(NAV_SELECTOR),
        (el) => !el.closest('#auth-section') && !el.closest('.user-dropdown')
      );
    }

    function apply(key) {
      const items = navItems();
      if (!items.length) return false;
      const target = canonical(key);
      let matched = false;

      items.forEach((el) => {
        const isMatch = !!target && keysOf(el).indexOf(target) !== -1;
        el.classList.toggle('active', isMatch);
        if (isMatch) {
          el.setAttribute('aria-current', 'page');
          matched = true;
        } else {
          el.removeAttribute('aria-current');
        }
      });
      return matched;
    }

    window.setActiveNavItem = function (key, sectionId) {
      try {
        let requested = key;
        if (requested && typeof requested === 'object' && requested.nodeType === 1) {
          const own = keysOf(requested);
          requested = own.length ? own[0] : null;
        }
        if (sectionId) requested = sectionId;
        if (requested === null || requested === undefined || requested === '') requested = lastKey;
        lastKey = canonical(requested) || lastKey;
        return apply(lastKey);
      } catch (err) {
        console.warn('[NAV] setActiveNavItem ignoré :', err && err.message);
        return false;
      }
    };

    window.RuralGoNav = {
      set: window.setActiveNavItem,
      refresh: () => apply(lastKey),
      current: () => lastKey,
      clear: () => {
        lastKey = null;
        navItems().forEach((el) => {
          el.classList.remove('active');
          el.removeAttribute('aria-current');
        });
      }
    };

    function wrapNav(name) {
      const original = window[name];
      if (typeof original !== 'function' || original.__navWrapped) return;
      const wrapped = function (viewId, sectionId) {
        const result = original.apply(this, arguments);
        window.setActiveNavItem(sectionId || viewId);
        return result;
      };
      wrapped.__navWrapped = true;
      window[name] = wrapped;
    }

    document.addEventListener('click', (event) => {
      const el = event.target.closest && event.target.closest(NAV_SELECTOR);
      if (!el) return;
      const header = siteHeader();
      if (!header || !header.contains(el)) return;
      const keys = keysOf(el);
      if (keys.length) window.setActiveNavItem(keys[0]);
    }, true);

    document.addEventListener('app:ready', () => {
      wrapNav('switchView');
      wrapNav('goHome');
      if (!lastKey) {
        const view = document.querySelector('.view.active');
        lastKey = canonical(view && view.id) || 'stores';
      }
      apply(lastKey);
    }, { once: true });

    console.log('✅ [NAV] setActiveNavItem installé');
  }

  // ==========================================
  // 🎭 NAVIGATION
  // ==========================================
  window.switchView = function (viewId, sectionId = null) {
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
      if (targetSection) targetSection.style.display = 'block';
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    return true;
  };

  window.goHome = function () {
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
        window.switchView(dashboard.view, dashboard.section);
        return;
      }
    }
    window.switchView('view-landing');
  };

window.showConditions = function () {
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });
  const view = document.getElementById('view-conditions');
  if (view) {
    view.style.display = 'block';
    view.classList.add('active');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.showPrivacy = function () {
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  const view = document.getElementById('view-confidentialite');
  if (view) {
    view.style.display = 'block';
    view.classList.add('active');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
   window.showSupport = function () {
     document.querySelectorAll('.view').forEach(v => {
       v.style.display = 'none';
       v.classList.remove('active');
     });
     const view = document.getElementById('view-support');
     if (view) {
       view.style.display = 'block';
       view.classList.add('active');
     }
     window.scrollTo({ top: 0, behavior: 'smooth' });
   };

   window.showTarifs = function () {
     document.querySelectorAll('.view').forEach(v => {
       v.style.display = 'none';
       v.classList.remove('active');
     });
     const view = document.getElementById('view-tarifs');
     if (view) {
       view.style.display = 'block';
       view.classList.add('active');
     }
     window.scrollTo({ top: 0, behavior: 'smooth' });
   };
      window.showForfaitsCommerces = function () {
     document.querySelectorAll('.view').forEach(v => {
       v.style.display = 'none';
       v.classList.remove('active');
     });
     const view = document.getElementById('view-forfaits-commerces');
     if (view) {
       view.style.display = 'block';
       view.classList.add('active');
     }
     window.scrollTo({ top: 0, behavior: 'smooth' });
   };
   window.showDevenirPartenaire = function () {
     document.querySelectorAll('.view').forEach(v => {
       v.style.display = 'none';
       v.classList.remove('active');
     });
     const view = document.getElementById('view-devenir-partenaire');
     if (view) {
       view.style.display = 'block';
       view.classList.add('active');
     }
     window.scrollTo({ top: 0, behavior: 'smooth' });
   };


   window.showCommentCaMarche = function () {
     document.querySelectorAll('.view').forEach(v => {
       v.style.display = 'none';
       v.classList.remove('active');
     });
     const view = document.getElementById('view-comment-ca-marche');
     if (view) {
       view.style.display = 'block';
       view.classList.add('active');
     }
     window.scrollTo({ top: 0, behavior: 'smooth' });
   };

      window.showAvantages = function () {
     document.querySelectorAll('.view').forEach(v => {
       v.style.display = 'none';
       v.classList.remove('active');
     });
     const view = document.getElementById('view-avantages');
     if (view) {
       view.style.display = 'block';
       view.classList.add('active');
     }
     window.scrollTo({ top: 0, behavior: 'smooth' });
   };

   window.showZoneDesservie = function () {
     document.querySelectorAll('.view').forEach(v => {
       v.style.display = 'none';
       v.classList.remove('active');
     });
     const view = document.getElementById('view-zone-desservie');
     if (view) {
       view.style.display = 'block';
       view.classList.add('active');
     }
     window.scrollTo({ top: 0, behavior: 'smooth' });
   };

   window.showDocumentation = function () {
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });
  const view = document.getElementById('view-documentation');
  if (view) {
    view.style.display = 'block';
    view.classList.add('active');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

  // ==========================================
  // 🚀 BOOTSTRAP
  // ==========================================
  const bootErrors = [];
  let rootHref = new URL('./', window.location.href).href;

  try {
    const bootstrapScript = document.currentScript || document.querySelector('script[src*="00-bootstrap.js"]');
    if (bootstrapScript && bootstrapScript.src) rootHref = new URL('../', bootstrapScript.src).href;
  } catch (error) {
    console.warn('[RuralGo] Racine indéterminée :', error);
  }

  function asset(path) { return new URL(path, rootHref).href; }

  const PAGE_FRAGMENTS = [
    { id: 'header', url: 'pages/shared/header.html', position: 'afterbegin' },
    { id: 'landing', url: 'pages/public/landing.html', position: 'beforeend' },
    { id: 'client-view', url: 'pages/client/client.html', position: 'beforeend' },
    { id: 'driver-view', url: 'pages/driver/driver.html', position: 'beforeend' },
    { id: 'store-view', url: 'pages/commerce/dashboard.html', position: 'beforeend' },
    { id: 'store-public', url: 'pages/commerce/public.html', position: 'beforeend' },
    { id: 'admin-view', url: 'pages/admin/admin.html', position: 'beforeend' },
    { id: 'modals', url: 'pages/shared/modals.html', position: 'beforeend' },
    { id: 'conditions', url: 'pages/public/conditions.html', position: 'beforeend' },
    { id: 'confidentialite', url: 'pages/public/confidentialite.html', position: 'beforeend' },
    { id: 'support', url: 'pages/public/support.html', position: 'beforeend' },
    { id: 'documentation', url: 'pages/public/documentation.html', position: 'beforeend' },
    { id: 'tarifs', url: 'pages/public/tarifs.html', position: 'beforeend' },
   { id: 'devenir-partenaire', url: 'pages/public/devenir-partenaire.html', position: 'beforeend' },
   { id: 'forfaits-commerces', url: 'pages/public/forfaits-commerces.html', position: 'beforeend' },
   { id: 'comment-ca-marche', url: 'pages/public/comment-ca-marche.html', position: 'beforeend' },
      { id: 'avantages', url: 'pages/public/avantages.html', position: 'beforeend' },
      { id: 'zone-desservie', url: 'pages/public/zone-desservie.html', position: 'beforeend' },
      { id: 'footer', url: 'pages/shared/footer.html', position: 'beforeend' }
  ];

  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const configFile = isLocalhost ? 'js/local-config.js' : 'js/01-config.js';

  const APP_SCRIPTS = [
    configFile, 'js/02-data.js', 'js/03-utils.js', 'js/04-auth.js',
    'js/05-notifications.js', 'js/06-client.js', 'js/07-store.js',
    'js/08-driver.js', 'js/09-admin.js', 'js/10-payment.js',
    'js/11-one-store.js', 'js/12-init.js', 'js/13-commerce-router.js',
    'js/14-commerce-public.js', 'js/15-client-order-cards.js',
    'js/16-commerce-dashboard-orders.js', 'js/17-session-restore.js',
    'js/18-orders.js', 'js/19-cart.js', 'js/dashboard-banners.js', 'js/random-banners.js', 'js/20-banners.js'
  ];


  function getLoader() { return document.getElementById('page-loader'); }

  function setLoaderStatus(message, isError = false) {
    const loader = getLoader();
    if (!loader) return;
    let status = document.getElementById('page-loader-status');
    if (!status) {
      status = document.createElement('div');
      status.id = 'page-loader-status';
      status.style.cssText = 'margin-top:1rem;font-size:0.85rem;max-width:650px;text-align:center;word-break:break-word;padding:0 1rem;';
      loader.appendChild(status);
    }
    status.style.color = isError ? '#ef4444' : 'rgba(255,255,255,0.72)';
    status.textContent = message;
  }

  function showFatal(lines) {
    const errorLines = Array.isArray(lines) ? lines : [String(lines)];
    console.error('[RuralGo] Erreur fatale :', errorLines);
    const loader = getLoader();
    if (!loader) { alert(errorLines.join('\n')); return; }
    loader.style.setProperty('display', 'flex', 'important');
    loader.innerHTML = `
      <div style="max-width:750px;padding:2rem;text-align:center;">
        <div style="font-size:2.5rem;margin-bottom:1rem;">❌</div>
        <h2 style="color:#ef4444;margin-bottom:1rem;">RuralGo n'a pas pu démarrer</h2>
        <div style="background:white;border:1px solid #fecaca;border-radius:10px;padding:1.25rem;color:#111827;text-align:left;">
          ${errorLines.map(l => `<div style="margin-bottom:0.5rem;font-size:0.9rem;">• ${l}</div>`).join('')}
        </div>
        <button onclick="window.location.reload()" style="margin-top:1.25rem;background:#0a1929;color:white;border:none;padding:10px 18px;border-radius:8px;cursor:pointer;font-weight:bold;">🔄 Recharger</button>
      </div>`;
  }

  window.addEventListener('error', (event) => {
    bootErrors.push(event.message || 'Erreur JS inconnue');
    setLoaderStatus(`❌ ${event.message}`, true);
  });

  window.addEventListener('unhandledrejection', (event) => {
    const message = (event.reason && event.reason.message) || String(event.reason || 'Promise rejetée');
    bootErrors.push(message);
    console.error('[RuralGo] Promise rejetée :', event.reason);
    setLoaderStatus(`❌ ${message}`, true);
  });

  if (window.location.protocol === 'file:') {
    showFatal(['RuralGo ne peut pas charger avec file://.', 'Utilisez un serveur local (npx serve ou Live Server).']);
    return;
  }

  // ==========================================
  // 📐 HEADER : marquage + hauteur mesurée + scroll
  // Aucun style inline n'est forcé.
  // ==========================================
  function tagSiteHeader() {
    const header = document.querySelector('#app-content > header');
    if (!header) return null;
    if (!header.id) header.id = 'app-header';
    header.classList.add('site-header');
    header.setAttribute('role', 'banner');
    return header;
  }

  function syncHeaderHeight(header) {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const h = Math.ceil(header.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty('--header-height', h + 'px');
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };

    measure();

    if ('ResizeObserver' in window) {
      new ResizeObserver(schedule).observe(header);
    } else {
      window.addEventListener('resize', schedule, { passive: true });
    }
    window.addEventListener('orientationchange', schedule, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule).catch(() => {});
  }

  function bindHeaderScroll(header) {
    let ticking = false;
    const update = () => {
      ticking = false;
      header.classList.toggle('scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  // ==========================================
  // ⚡ CHARGEMENT DES SCRIPTS
  // Téléchargement parallèle, exécution ordonnée.
  // ==========================================
  function loadScripts(paths) {
    if (!paths.length) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let remaining = paths.length;
      let failure = null;
      const done = () => {
        remaining -= 1;
        if (remaining === 0) (failure ? reject(failure) : resolve());
      };
      paths.forEach((path) => {
        const script = document.createElement('script');
        script.src = asset(path);
        script.async = false;
        script.onload = done;
        script.onerror = () => {
          if (!failure) failure = new Error(`Fichier introuvable: ${path}`);
          done();
        };
        document.head.appendChild(script);
      });
    });
  }

  function initializeDefaultState() {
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
  }

  async function bootstrap() {
    const appContent = document.getElementById('app-content');
    if (!appContent) {
      showFatal(['Le conteneur #app-content est introuvable dans index.html.']);
      return;
    }

    const engine = window.templateEngine;
    if (!engine || typeof engine.loadInOrder !== 'function' || typeof engine.remove !== 'function') {
      showFatal([
        'Moteur de templates invalide ou dupliqué.',
        'Vérifiez que js/00-template-engine.js (version unifiée) est chargé AVANT js/00-bootstrap.js.'
      ]);
      return;
    }

    setLoaderStatus('Chargement des fragments HTML...');

    try {
      await engine.loadInOrder(PAGE_FRAGMENTS.map(f => ({
        id: f.id,
        url: asset(f.url),
        position: f.position
      })));
    } catch (error) {
      showFatal([`Erreur chargement : ${error.message}`, 'Vérifiez que pages/shared/header.html existe']);
      return;
    }

    const header = tagSiteHeader();
    if (header) {
      syncHeaderHeight(header);
      bindHeaderScroll(header);
    } else {
      console.warn('[RuralGo] Header global absent de #app-content');
    }

    document.body.classList.add('app-ready');

    setLoaderStatus('Chargement des scripts JavaScript...');
    try {
      await loadScripts(APP_SCRIPTS);
    } catch (error) {
      showFatal(['Un fichier JavaScript n’a pas pu être chargé.', error.message]);
      return;
    }

    initializeDefaultState();

    window.APP_READY = true;
    document.dispatchEvent(new CustomEvent('app:ready', { detail: { bootErrors } }));

    const loader = getLoader();
    if (loader) loader.style.setProperty('display', 'none', 'important');

    console.log('🚀 [BOOTSTRAP] Application démarrée');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => bootstrap().catch(showFatal));
  } else {
    bootstrap().catch(showFatal);
  }
})();
