/*
 * RuralGo dashboard-banner adapter
 *
 * Load AFTER:
 *   1. js/dashboard-banners.js
 *   2. js/random-banners.js
 *
 * Public API:
 *   RuralGoBannerState.welcome(user)       -> fresh login only
 *   RuralGoBannerState.sync(role, context) -> after dashboard data loads
 *   RuralGoBannerState.render(role, state) -> manual/named rendering
 */
(function () {
  'use strict';

  var WELCOME_HOLD_MS = 8000;
  var welcomeTimer = null;
  var freshLogin = null;
  var lastContexts = {};

  var DRIVER_ACTIVE_STATUSES = [
    'assigned',
    'pickup',
    'driver_assigned',
    'ready_for_pickup',
    'picked_up',
    'driver_to_client',
    'delivering'
  ];

  var CLIENT_ACTIVE_STATUSES = [
    'confirmed',
    'searching_driver',
    'driver_assigned',
    'driver_to_store',
    'at_store',
    'picked_up',
    'driver_to_client'
  ];

  function normalizeRole(role) {
    role = String(role || '').toLowerCase();
    if (role === 'livreur') return 'driver';
    return ['client', 'store', 'driver', 'admin'].indexOf(role) !== -1
      ? role
      : null;
  }

  function getHost(role) {
    role = normalizeRole(role);
    if (!role) return null;

    var host = document.querySelector('[data-ruralgo-banner="' + role + '"]');
    if (!host) return null;

    // random-banners.js normally mounts automatically. This is a safe fallback.
    if (!host.banner && window.RuralGoRandomBanners) {
      window.RuralGoRandomBanners.mount(host, role);
    }

    return host.banner ? host : null;
  }

  function ordersFrom(context) {
    return context && Array.isArray(context.orders) ? context.orders : [];
  }

  function currentUser() {
    return window.currentUser || {};
  }

  function isPending(user, context) {
    user = user || {};
    context = context || {};

    var status = context.status ||
      (context.store && context.store.status) ||
      (context.profile && context.profile.status) ||
      user.status;

    return String(status || '').toLowerCase() === 'pending';
  }

  function firstName(name) {
    return String(name || '').trim().split(/\s+/)[0] || '';
  }

  function patch(host, cardId, values) {
    if (!host || !host.banner || !values) return;
    host.banner.updateCard(cardId, values);
  }

  function show(host, state) {
    if (!host || !host.banner) return false;
    host.banner.render(state);
    return true;
  }

  function setDriverAvailability(host, availability, label) {
    if (!host || !window.RuralGoBanners) return;

    window.RuralGoBanners.setAvailability(host, availability);

    if (label) {
      var labelNode = host.querySelector('[data-availability-label]');
      if (labelNode) labelNode.textContent = label;
    }
  }

  function orderRoute(order) {
    if (!order) return '';
    var from = order.store_name || 'Commerce local';
    var to = order.client_address || order.delivery_address || '';
    return to ? from + ' → ' + to : from;
  }

  function progressFor(status) {
    var values = {
      pending: 10,
      confirmed: 25,
      searching_driver: 35,
      driver_assigned: 45,
      ready_for_pickup: 50,
      driver_to_store: 55,
      at_store: 65,
      picked_up: 75,
      driver_to_client: 85,
      delivering: 85,
      delivered: 100,
      completed: 100
    };
    return values[status] || 0;
  }

  function renderWelcome(role, host, user, context) {
    var name = firstName(user && user.name);
    var storeName = (context && context.store && context.store.name) ||
      (user && user.storeName) || '';

    if (role === 'client' && name) {
      patch(host, 'welcome', {
        badge: 'Bienvenue · ' + name,
        title: 'Bonjour ' + name + ',',
        titleAccent: 'bienvenue chez vous'
      });
    }

    if (role === 'store' && storeName) {
      patch(host, 'welcome', {
        badge: 'Bienvenue · ' + storeName,
        title: 'Bienvenue,',
        titleAccent: storeName
      });
    }

    if (role === 'driver' && name) {
      patch(host, 'welcome', {
        badge: 'Bienvenue · ' + name
      });
    }

    if (isPending(user, context)) {
      if (role === 'store') {
        patch(host, 'welcome', {
          badge: 'Dossier commerce · Vérification',
          title: 'Votre commerce est',
          titleAccent: 'en cours de validation',
          subtitle: 'Votre dossier doit être approuvé avant de recevoir des commandes.',
          cardTitle: 'Approbation en attente',
          cardSubtitle: 'Notre équipe vérifie votre dossier',
          cardTime: 'En attente',
          metaPrimary: '● Vérification en cours',
          tag: 'Vous serez avisé après l’approbation'
        });
      }

      if (role === 'driver') {
        patch(host, 'welcome', {
          badge: 'Dossier livreur · Vérification',
          title: 'Votre profil est',
          titleAccent: 'en cours de validation',
          subtitle: 'Votre profil doit être approuvé avant de recevoir des livraisons.',
          cardTitle: 'Approbation en attente',
          cardSubtitle: 'Notre équipe vérifie votre dossier',
          cardTime: 'En attente',
          metaPrimary: '● Vérification en cours',
          tag: 'Aucune course pendant la vérification',
          availability: 'busy'
        });
      }
    }

    show(host, 'welcome');

    if (role === 'driver' && isPending(user, context)) {
      setDriverAvailability(host, 'busy', 'En attente');
    }
  }

  function renderPending(role, host) {
    if (role === 'store') {
      patch(host, 'empty', {
        badge: 'Dossier commerce · Vérification',
        title: 'Votre commerce est',
        titleAccent: 'en cours de validation',
        subtitle: 'Votre dossier doit être approuvé avant de recevoir des commandes.',
        cardTitle: 'Approbation en attente',
        cardSubtitle: 'Notre équipe vérifie votre dossier',
        cardTime: 'En attente',
        metaPrimary: '● Vérification en cours',
        metaSecondary: 'Aucune commande pour le moment',
        tag: 'Vous serez avisé après l’approbation'
      });
      return show(host, 'empty');
    }

    if (role === 'driver') {
      patch(host, 'empty', {
        badge: 'Dossier livreur · Vérification',
        title: 'Votre profil est',
        titleAccent: 'en cours de validation',
        subtitle: 'Votre profil doit être approuvé avant de recevoir des livraisons.',
        cardTitle: 'Approbation en attente',
        cardSubtitle: 'Notre équipe vérifie votre dossier',
        cardTime: 'En attente',
        metaPrimary: '● Vérification en cours',
        metaSecondary: 'Aucune course assignée',
        tag: 'Aucune course pendant la vérification',
        availability: 'busy'
      });
      show(host, 'empty');
      setDriverAvailability(host, 'busy', 'En attente');
      return true;
    }

    return show(host, 'empty');
  }

  function renderClient(host, context) {
    var orders = ordersFrom(context);
    var user = currentUser();
    var name = firstName(user.name);

    if (name) {
      patch(host, 'empty', {
        badge: 'Espace client · ' + name
      });
    }

    if (!orders.length) return show(host, 'empty');

    var active = null;
    for (var i = 0; i < orders.length; i += 1) {
      if (CLIENT_ACTIVE_STATUSES.indexOf(orders[i].status) !== -1) {
        active = orders[i];
        break;
      }
    }

    if (active) {
      var late =
        active.status === 'picked_up' ||
        active.status === 'driver_to_client';

      var cardId = late ? 'default' : 'alt2';
      patch(host, cardId, {
        cardSubtitle: orderRoute(active),
        cardTime: active.eta || active.estimated_time || 'En cours',
        progress: progressFor(active.status),
        metaPrimary: '● ' + (active.status_label || 'Commande en cours'),
        metaSecondary: active.delivery_distance_km
          ? active.delivery_distance_km + ' km'
          : ''
      });
      return show(host, cardId);
    }

    var latest = orders[0];
    if (latest && ['delivered', 'completed'].indexOf(latest.status) !== -1) {
      patch(host, 'alt', {
        cardSubtitle: orderRoute(latest),
        cardTime: 'Livrée',
        progress: 100,
        metaPrimary: '● Livraison confirmée'
      });
      return show(host, 'alt');
    }

    host.banner.random();
    return true;
  }

  function renderStore(host, context) {
    var orders = ordersFrom(context);
    var store = context.store || {};
    var storeName = store.name || currentUser().storeName;

    if (storeName) {
      patch(host, 'empty', {
        badge: 'Espace commerce · ' + storeName
      });
      patch(host, 'alt', {
        cardSubtitle: storeName
      });
    }

    if (isPending(currentUser(), context)) return renderPending('store', host);
    if (!orders.length) return show(host, 'empty');

    var latest = orders[0];

    if (['pending', 'confirmed', 'preparing'].indexOf(latest.status) !== -1) {
      patch(host, 'alt', {
        cardSubtitle: 'Commande #' +
          (latest.order_number || String(latest.id || '').slice(0, 8)),
        cardTime: 'Nouvelle',
        progress: progressFor(latest.status),
        metaPrimary: '● À préparer'
      });
      return show(host, 'alt');
    }

    if (
      ['driver_assigned', 'ready_for_pickup', 'picked_up', 'driver_to_client', 'delivering']
        .indexOf(latest.status) !== -1
    ) {
      patch(host, 'alt2', {
        cardTime: 'Planifiée',
        progress: progressFor(latest.status),
        metaPrimary: '● Cueillette confirmée'
      });
      return show(host, 'alt2');
    }

    host.banner.random();
    return true;
  }

  function renderDriver(host, context) {
    var orders = ordersFrom(context);

    if (isPending(currentUser(), context)) {
      return renderPending('driver', host);
    }

    var active = null;
    for (var i = 0; i < orders.length; i += 1) {
      if (DRIVER_ACTIVE_STATUSES.indexOf(orders[i].status) !== -1) {
        active = orders[i];
        break;
      }
    }

    if (active) {
      patch(host, 'alt', {
        cardSubtitle: orderRoute(active),
        cardTime: 'En cours',
        progress: progressFor(active.status),
        metaPrimary: '● Livraison acceptée',
        availability: 'busy'
      });
      show(host, 'alt');
      setDriverAvailability(host, 'busy', 'Occupé');
      return true;
    }

    if (!orders.length) {
      patch(host, 'empty', {
        availability: 'available'
      });
      show(host, 'empty');
      setDriverAvailability(host, 'available', 'Disponible');
      return true;
    }

    patch(host, 'queue', {
      cardSubtitle: 'En attente d’une livraison',
      cardTime: context.queuePosition
        ? 'Position ' + context.queuePosition
        : 'En file',
      metaPrimary: '● Disponible',
      availability: 'available'
    });
    show(host, 'queue');
    setDriverAvailability(host, 'available', 'Disponible');
    return true;
  }

  function renderAdmin(host, context) {
    var stores = Array.isArray(context.stores) ? context.stores : [];
    var pendingStores = Array.isArray(context.pendingStores)
      ? context.pendingStores
      : stores.filter(function (store) {
          return store.status === 'pending';
        });

    if (pendingStores.length) {
      patch(host, 'alt', {
        cardTitle: pendingStores.length === 1
          ? '1 commerce à vérifier'
          : pendingStores.length + ' commerces à vérifier',
        cardSubtitle: 'Dossiers partenaires en attente',
        cardTime: String(pendingStores.length),
        metaPrimary: '● Vérification requise',
        tag: 'Approbation en attente'
      });
      return show(host, 'alt');
    }

    return show(host, 'empty');
  }

  function applyContext(role, host, context) {
    if (role === 'client') return renderClient(host, context);
    if (role === 'store') return renderStore(host, context);
    if (role === 'driver') return renderDriver(host, context);
    if (role === 'admin') return renderAdmin(host, context);
    return false;
  }

  function welcome(user) {
    user = user || currentUser();

    var role = normalizeRole(user.role);
    var host = getHost(role);
    if (!role || !host) return false;

    freshLogin = {
      role: role,
      user: user
    };

    renderWelcome(role, host, user, lastContexts[role] || {});

    // Keep the welcome visible, then apply the latest real dashboard context.
    clearTimeout(welcomeTimer);
    welcomeTimer = setTimeout(function () {
      freshLogin = null;

      var saved = lastContexts[role];
      var currentHost = getHost(role);
      if (saved && currentHost) {
        applyContext(role, currentHost, saved.context);
      }
    }, WELCOME_HOLD_MS);

    return true;
  }

  function sync(role, context) {
    role = normalizeRole(role);
    var host = getHost(role);
    if (!role || !host) return false;

    context = context || {};
    lastContexts[role] = {
      role: role,
      context: context
    };

    // A refresh/session restore does not create freshLogin, so it goes
    // straight to the current context. A real login keeps its welcome first.
    if (freshLogin && freshLogin.role === role) {
      renderWelcome(role, host, freshLogin.user, context);
      return true;
    }

    return applyContext(role, host, context);
  }

  function render(role, state) {
    var host = getHost(role);
    if (!host || !state) return false;
    return show(host, state);
  }

  window.RuralGoBannerState = {
    welcome: welcome,
    sync: sync,
    render: render
  };
})();