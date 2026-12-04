// ==========================================
// 🧭 RURALGO — ÉTAT ACTIF DE LA NAVIGATION
// ==========================================
// Source unique de vérité pour window.setActiveNavItem.
// Chargé après 03-utils.js, avant 06-client.js.
// Ne jamais redéfinir cette fonction ailleurs.
// ==========================================

(function () {
  'use strict';

  if (window.__ruralGoNavInstalled) return;
  window.__ruralGoNavInstalled = true;

  const NAV_SELECTOR = [
    '.nav-menus a',
    '.nav-menus button',
    'header nav a',
    'header nav button',
    '[data-nav]',
    '[data-nav-key]'
  ].join(',');

  const SYNONYMS = {
    stores:        ['stores', 'store', 'commerces', 'commerce', 'boutiques', 'magasins', 'shop', 'shops'],
    cart:          ['cart', 'panier', 'mycart', 'basket'],
    orders:        ['orders', 'order', 'commandes', 'commande', 'mescommandes'],
    profile:       ['profile', 'profil', 'monprofil', 'account', 'compte'],
    dashboard:     ['dashboard', 'tableaudebord', 'accueil', 'home', 'landing', 'gohome'],
    history:       ['history', 'historique', 'historiquedeslivraisons'],
    wallet:        ['wallet', 'portefeuille', 'solde', 'balance'],
    products:      ['products', 'produits', 'inventory', 'inventaire', 'mesproduits'],
    categories:    ['categories', 'categorie', 'categoriesproduits'],
    drivers:       ['drivers', 'driver', 'livreur', 'livreurs', 'livraisons'],
    admin:         ['admin', 'administration', 'admins'],
    users:         ['users', 'utilisateurs', 'clients', 'user'],
    settings:      ['settings', 'parametres', 'reglages', 'configuration'],
    notifications: ['notifications', 'notification', 'notif'],
    tracking:      ['tracking', 'suivi', 'suividelivraison', 'map', 'carte']
  };

  let lastKey = null;

  function slug(value) {
    return String(value == null ? '' : value)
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

    let best = null;
    let bestLength = 0;
    for (const group in SYNONYMS) {
      SYNONYMS[group].forEach(function (term) {
        if (term.length >= 4 && key.indexOf(term) !== -1 && term.length > bestLength) {
          best = group;
          bestLength = term.length;
        }
      });
    }

    return best || key;
  }

  function keysOf(el) {
    const keys = [];
    const push = function (value) {
      const c = canonical(value);
      if (c) keys.push(c);
    };

    push(el.getAttribute('data-nav'));
    push(el.getAttribute('data-nav-key'));
    push(el.getAttribute('data-section'));
    push(el.getAttribute('data-view'));

    const href = el.getAttribute('href');
    if (href && href.charAt(0) === '#') push(href.slice(1));

    const onclick = el.getAttribute('onclick');
    if (onclick) {
      const calls = onclick.match(/[A-Za-z_$][\w$]*\s*\(/g) || [];
      calls.forEach(function (fn) {
        const name = fn.replace(/\s*\($/, '');
        push(name);
        push(name.replace(/^(show|go|open|display)/, ''));
      });
      const args = onclick.match(/['"][^'"]+['"]/g) || [];
      args.forEach(function (a) { push(a.replace(/['"]/g, '')); });
    }

    if (!keys.length) push(el.textContent);
    return keys;
  }

  function navItems() {
    const header = document.querySelector('header');
    if (!header) return [];
    return Array.prototype.filter.call(
      header.querySelectorAll(NAV_SELECTOR),
      function (el) {
        return !el.closest('#auth-section') &&
               !el.closest('.auth-buttons') &&
               !el.closest('.user-dropdown');
      }
    );
  }

  function apply(key) {
    const items = navItems();
    if (!items.length) return false;

    const target = canonical(key);
    let matched = false;

    items.forEach(function (el) {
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
      if (requested === null || requested === undefined || requested === '') {
        requested = lastKey;
      }

      const resolved = canonical(requested);
      if (resolved) lastKey = resolved;

      return apply(lastKey);
    } catch (err) {
      console.warn('[NAV] setActiveNavItem ignoré :', err && err.message);
      return false;
    }
  };

  window.RuralGoNav = {
    set: window.setActiveNavItem,
    refresh: function () { return apply(lastKey); },
    current: function () { return lastKey; },
    clear: function () {
      lastKey = null;
      navItems().forEach(function (el) {
        el.classList.remove('active');
        el.removeAttribute('aria-current');
      });
    }
  };

  function wrap(name) {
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

  wrap('switchView');
  wrap('goHome');

  document.addEventListener('click', function (event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const el = target.closest(NAV_SELECTOR);
    if (!el || !el.closest('header')) return;
    const keys = keysOf(el);
    if (keys.length) window.setActiveNavItem(keys[0]);
  }, true);

  const pending = canonical(window.__navPendingKey);
  if (pending) lastKey = pending;
  window.__navPendingKey = null;
  apply(lastKey);

  document.addEventListener('app:ready', function () {
    wrap('switchView');
    wrap('goHome');
    if (!lastKey) {
      const view = document.querySelector('.view.active');
      lastKey = canonical(view && view.id) || 'stores';
    }
    apply(lastKey);
  }, { once: true });

  console.log('✅ [NAV] setActiveNavItem installé');
})();