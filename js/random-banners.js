
(function (global) {
  'use strict';

  var DATA = {
  "client": {
    "badge": "Espace client · Maniwaki & environs",
    "title": "Vos essentiels,",
    "titleAccent": "livrés chez vous",
    "subtitle": "Commandez auprès de vos commerces locaux et suivez votre livraison en temps réel, où que vous soyez dans la région.",
    "primaryLabel": "Commander maintenant",
    "secondaryLabel": "Mes commandes",
    "icon": "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z\"/><path d=\"m4 7.5 8 4.5 8-4.5M12 12v9\"/></svg>",
    "actions": {
      "primary": {
        "name": "showClientStores"
      },
      "secondary": {
        "name": "showClientOrders"
      }
    },
    "cards": [
      {
        "id": "default",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-client.jpg",
        "cardTitle": "Livraison en cours",
        "cardSubtitle": "Maniwaki → Kazabazua",
        "cardTime": "12 min",
        "progress": 68,
        "metaPrimary": "● Livreur en route",
        "metaSecondary": "12 min · 4,2 km",
        "tag": "Tarif transparent · 7$ + 1$/km"
      },
      {
        "id": "alt",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-client-alt.jpg",
        "cardTitle": "Commande livrée",
        "cardSubtitle": "Remise confirmée à Kazabazua",
        "cardTime": "Livrée",
        "progress": 100,
        "metaPrimary": "● Livraison confirmée",
        "metaSecondary": "4,2 km",
        "tag": "Merci d’avoir choisi local"
      },
      {
        "id": "alt2",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-client-alt2.jpg",
        "cardTitle": "Commande confirmée",
        "cardSubtitle": "Préparation chez le commerce",
        "cardTime": "Confirmée",
        "progress": 42,
        "metaPrimary": "● Commande acceptée",
        "metaSecondary": "12 min · 4,2 km",
        "tag": "Suivi en temps réel"
      },
      {
        "id": "welcome",
        "context": "welcome",
        "operational": false,
        "background": "images/banners/bg-client-welcome.jpg",
        "cardTitle": "Compte activé",
        "cardSubtitle": "Vos préférences sont enregistrées",
        "cardTime": "Prêt",
        "progress": 100,
        "metaPrimary": "● Connexion réussie",
        "metaSecondary": "Maniwaki & environs",
        "tag": "Bienvenue dans le réseau local",
        "badge": "Bienvenue · Espace client",
        "title": "Bienvenue dans",
        "titleAccent": "votre espace client",
        "subtitle": "Votre compte est prêt. Commandez auprès des commerces locaux et suivez chaque livraison depuis un seul endroit.",
        "primaryLabel": "Découvrir les commerces",
        "secondaryLabel": "Mes commandes",
        "actions": {
          "primary": {
            "name": "showClientStores"
          },
          "secondary": {
            "name": "showClientOrders"
          }
        }
      },
      {
        "id": "empty",
        "context": "empty",
        "operational": false,
        "background": "images/banners/bg-client-empty.jpg",
        "cardTitle": "Aucune commande",
        "cardSubtitle": "Votre historique est vide",
        "cardTime": "0",
        "progress": 0,
        "metaPrimary": "● Prêt à commander",
        "metaSecondary": "Commerces à proximité",
        "tag": "Tarif transparent · 7$ + 1$/km",
        "badge": "Espace client · Première commande",
        "title": "Votre prochaine",
        "titleAccent": "livraison commence ici",
        "subtitle": "Vous n’avez pas encore de commande. Explorez les commerces locaux et choisissez vos essentiels.",
        "primaryLabel": "Découvrir les commerces",
        "secondaryLabel": "Mes commandes",
        "actions": {
          "primary": {
            "name": "showClientStores"
          },
          "secondary": {
            "name": "showClientOrders"
          }
        }
      }
    ]
  },
  "store": {
    "badge": "Espace commerce · Réseau local",
    "title": "Vos produits,",
    "titleAccent": "livrés plus loin",
    "subtitle": "Gérez vos commandes et votre inventaire pendant que RuralGo s’occupe de la cueillette et de la livraison.",
    "primaryLabel": "Voir mes commandes",
    "secondaryLabel": "Mon inventaire",
    "icon": "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 10v9h16v-9M3 10l2-6h14l2 6a3 3 0 0 1-5 1.7A3 3 0 0 1 12 11a3 3 0 0 1-4 .7A3 3 0 0 1 3 10Z\"/><path d=\"M9 19v-5h6v5\"/></svg>",
    "actions": {
      "primary": {
        "name": "showStoreOrders"
      },
      "secondary": {
        "name": "showStoreInventory"
      }
    },
    "cards": [
      {
        "id": "default",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-store.jpg",
        "cardTitle": "Commandes",
        "cardSubtitle": "Cueillette et livraison incluses",
        "cardTime": "1$/livraison",
        "progress": 100,
        "metaPrimary": "● Commerce partenaire",
        "metaSecondary": "1$/livraison",
        "tag": "Membre du réseau local"
      },
      {
        "id": "alt",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-store-alt.jpg",
        "cardTitle": "Nouvelle commande",
        "cardSubtitle": "2 articles · commande #1042",
        "cardTime": "2 min",
        "progress": 25,
        "metaPrimary": "● À préparer",
        "metaSecondary": "Cueillette à 16 h 30",
        "tag": "Prête pour la cueillette"
      },
      {
        "id": "alt2",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-store-alt2.jpg",
        "cardTitle": "Cueillette confirmée",
        "cardSubtitle": "Livreur en route vers le commerce",
        "cardTime": "8 min",
        "progress": 72,
        "metaPrimary": "● Cueillette planifiée",
        "metaSecondary": "16 h 30",
        "tag": "Commande #1042 prête"
      },
      {
        "id": "welcome",
        "context": "welcome",
        "operational": false,
        "background": "images/banners/bg-store-welcome.jpg",
        "cardTitle": "Commerce actif",
        "cardSubtitle": "Prêt à recevoir des commandes",
        "cardTime": "Actif",
        "progress": 100,
        "metaPrimary": "● Connexion réussie",
        "metaSecondary": "Réseau local",
        "tag": "Bienvenue parmi nos partenaires",
        "badge": "Bienvenue · Espace commerce",
        "title": "Bienvenue dans",
        "titleAccent": "votre espace commerce",
        "subtitle": "Votre commerce est connecté. Préparez vos commandes pendant que RuralGo coordonne la cueillette et la livraison.",
        "primaryLabel": "Voir mes commandes",
        "secondaryLabel": "Mon inventaire",
        "actions": {
          "primary": {
            "name": "showStoreOrders"
          },
          "secondary": {
            "name": "showStoreInventory"
          }
        }
      },
      {
        "id": "empty",
        "context": "empty",
        "operational": false,
        "background": "images/banners/bg-store-empty.jpg",
        "cardTitle": "Aucune commande",
        "cardSubtitle": "Nouvelles commandes à venir",
        "cardTime": "0",
        "progress": 0,
        "metaPrimary": "● Commerce prêt",
        "metaSecondary": "Réseau local",
        "tag": "Prêt pour la première commande",
        "badge": "Espace commerce · Nouvelle vitrine",
        "title": "Votre vitrine est",
        "titleAccent": "prête à recevoir",
        "subtitle": "Aucune commande n’est en cours. Les nouvelles commandes apparaîtront ici dès qu’un client choisira vos produits.",
        "primaryLabel": "Voir mes commandes",
        "secondaryLabel": "Mon inventaire",
        "actions": {
          "primary": {
            "name": "showStoreOrders"
          },
          "secondary": {
            "name": "showStoreInventory"
          }
        }
      }
    ]
  },
  "driver": {
    "badge": "Espace livreur · La Vallée-de-la-Gatineau",
    "title": "Vos livraisons,",
    "titleAccent": "bien organisées",
    "subtitle": "Consultez vos livraisons et votre historique, puis servez votre communauté un arrêt à la fois.",
    "primaryLabel": "Mes livraisons",
    "secondaryLabel": "Mon historique",
    "icon": "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 6h11v10H3zM14 10h4l3 3v3h-7z\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/><circle cx=\"18\" cy=\"18\" r=\"2\"/></svg>",
    "actions": {
      "primary": {
        "name": "showDriverDashboard"
      },
      "secondary": {
        "name": "showDriverHistory"
      }
    },
    "cards": [
      {
        "id": "default",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-driver.jpg",
        "cardTitle": "Prochaine livraison",
        "cardSubtitle": "Maniwaki → Kazabazua",
        "cardTime": "12 min",
        "progress": 35,
        "metaPrimary": "● Itinéraire prêt",
        "metaSecondary": "12 min · 40 km",
        "tag": "Rayon de service · 40 km",
        "availability": "available"
      },
      {
        "id": "alt",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-driver-alt.jpg",
        "cardTitle": "Livraison acceptée",
        "cardSubtitle": "Cueillette · commerce local",
        "cardTime": "8 min",
        "progress": 18,
        "metaPrimary": "● En route vers le commerce",
        "metaSecondary": "3,1 km",
        "tag": "Navigation prête",
        "availability": "busy"
      },
      {
        "id": "alt2",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-driver-alt2.jpg",
        "cardTitle": "Livraison terminée",
        "cardSubtitle": "Remise confirmée à Kazabazua",
        "cardTime": "Terminée",
        "progress": 100,
        "metaPrimary": "● Preuve de livraison",
        "metaSecondary": "4,2 km",
        "tag": "Merci · 5/5",
        "availability": "available"
      },
      {
        "id": "queue",
        "context": "queue",
        "operational": false,
        "background": "images/banners/bg-driver-queue.jpg",
        "cardTitle": "File d’attente",
        "cardSubtitle": "En attente d’une livraison",
        "cardTime": "Position 3",
        "progress": 35,
        "metaPrimary": "● Disponible",
        "metaSecondary": "3 livreurs devant vous",
        "tag": "Notification dès l’assignation",
        "badge": "Espace livreur · File d’attente",
        "title": "Votre prochaine",
        "titleAccent": "livraison se prépare",
        "subtitle": "Vous êtes dans la file des livreurs disponibles. Vous serez notifié dès qu’une course vous est assignée.",
        "primaryLabel": "Mes livraisons",
        "secondaryLabel": "Mon historique",
        "actions": {
          "primary": {
            "name": "showDriverDashboard"
          },
          "secondary": {
            "name": "showDriverHistory"
          }
        },
        "availability": "available"
      },
      {
        "id": "welcome",
        "context": "welcome",
        "operational": false,
        "background": "images/banners/bg-driver-welcome.jpg",
        "cardTitle": "Prêt à livrer",
        "cardSubtitle": "Votre profil livreur est actif",
        "cardTime": "Prêt",
        "progress": 100,
        "metaPrimary": "● Connexion réussie",
        "metaSecondary": "La Vallée-de-la-Gatineau",
        "tag": "Bonne route et bonne journée",
        "badge": "Bienvenue · Espace livreur",
        "title": "Bienvenue sur",
        "titleAccent": "la route",
        "subtitle": "Votre espace livreur est prêt. Consultez vos courses, votre disponibilité et votre historique avant de prendre la route.",
        "primaryLabel": "Voir mes livraisons",
        "secondaryLabel": "Mon historique",
        "actions": {
          "primary": {
            "name": "showDriverDashboard"
          },
          "secondary": {
            "name": "showDriverHistory"
          }
        },
        "availability": "available"
      },
      {
        "id": "empty",
        "context": "empty",
        "operational": false,
        "background": "images/banners/bg-driver-empty.jpg",
        "cardTitle": "Aucune livraison",
        "cardSubtitle": "Les courses apparaîtront ici",
        "cardTime": "Libre",
        "progress": 0,
        "metaPrimary": "● Disponible",
        "metaSecondary": "Prêt à recevoir une course",
        "tag": "Notifications activées",
        "badge": "Espace livreur · Aucune course",
        "title": "Votre route est",
        "titleAccent": "prête pour la suite",
        "subtitle": "Aucune livraison ne vous est assignée pour le moment. Restez disponible : les nouvelles courses apparaîtront ici.",
        "primaryLabel": "Voir les livraisons",
        "secondaryLabel": "Mon historique",
        "actions": {
          "primary": {
            "name": "showDriverDashboard"
          },
          "secondary": {
            "name": "showDriverHistory"
          }
        },
        "availability": "available"
      }
    ]
  },
  "admin": {
    "badge": "Administration · Vue d’ensemble",
    "title": "Pilotez RuralGo,",
    "titleAccent": "en toute clarté",
    "subtitle": "Suivez l’activité des clients, commerces et livreurs depuis un seul tableau de bord.",
    "primaryLabel": "Ouvrir le tableau de bord",
    "secondaryLabel": "Mon profil",
    "icon": "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z\"/><path d=\"m9 12 2 2 4-4\"/></svg>",
    "actions": {
      "primary": {
        "name": "adminTab",
        "args": [
          "dashboard"
        ],
        "target": ".admin-side li"
      },
      "secondary": {
        "name": "showProfile"
      }
    },
    "cards": [
      {
        "id": "default",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-admin.jpg",
        "cardTitle": "Activité du réseau",
        "cardSubtitle": "Clients · Commerces · Livreurs",
        "cardTime": "En direct",
        "progress": 82,
        "metaPrimary": "● Plateforme active",
        "metaSecondary": "Maniwaki",
        "tag": "40 km de couverture"
      },
      {
        "id": "alt",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-admin-alt.jpg",
        "cardTitle": "Nouveau commerce",
        "cardSubtitle": "Dossier partenaire #024",
        "cardTime": "2 min",
        "progress": 45,
        "metaPrimary": "● Vérification requise",
        "metaSecondary": "Maniwaki",
        "tag": "Approbation en attente"
      },
      {
        "id": "alt2",
        "context": "operational",
        "operational": true,
        "background": "images/banners/bg-admin-alt2.jpg",
        "cardTitle": "Dossier approuvé",
        "cardSubtitle": "Nouveau partenaire activé",
        "cardTime": "Approuvé",
        "progress": 100,
        "metaPrimary": "● Commerce vérifié",
        "metaSecondary": "Maniwaki",
        "tag": "Dossier #024 complété"
      },
      {
        "id": "welcome",
        "context": "welcome",
        "operational": false,
        "background": "images/banners/bg-admin-welcome.jpg",
        "cardTitle": "Bienvenue",
        "cardSubtitle": "Accès admin sécurisé",
        "cardTime": "En direct",
        "progress": 100,
        "metaPrimary": "● Connexion réussie",
        "metaSecondary": "Maniwaki",
        "tag": "Vue d’ensemble du réseau",
        "badge": "Bienvenue · Administration",
        "title": "Bienvenue dans",
        "titleAccent": "votre centre de contrôle",
        "subtitle": "Votre session est ouverte. Suivez l’activité du réseau et traitez les priorités depuis un seul tableau de bord.",
        "primaryLabel": "Ouvrir le tableau de bord",
        "secondaryLabel": "Mon profil",
        "actions": {
          "primary": {
            "name": "adminTab",
            "args": [
              "dashboard"
            ],
            "target": ".admin-side li"
          },
          "secondary": {
            "name": "showProfile"
          }
        }
      },
      {
        "id": "empty",
        "context": "empty",
        "operational": false,
        "background": "images/banners/bg-admin-empty.jpg",
        "cardTitle": "Aucun dossier",
        "cardSubtitle": "Nouvelles demandes à venir",
        "cardTime": "À jour",
        "progress": 100,
        "metaPrimary": "● File de vérification vide",
        "metaSecondary": "Réseau local",
        "tag": "Aucune action requise",
        "badge": "Administration · File de vérification",
        "title": "La file est",
        "titleAccent": "claire et à jour",
        "subtitle": "Aucun dossier n’attend de vérification. Les nouvelles demandes apparaîtront ici.",
        "primaryLabel": "Ouvrir le tableau de bord",
        "secondaryLabel": "Mon profil",
        "actions": {
          "primary": {
            "name": "adminTab",
            "args": [
              "dashboard"
            ],
            "target": ".admin-side li"
          },
          "secondary": {
            "name": "showProfile"
          }
        }
      }
    ]
  }
};

  function resolve(target) {
    if (typeof target === 'string') return document.querySelector(target);
    return target || null;
  }

  function isOperational(card) {
    return !!card && card.operational !== false;
  }

  function operationalIndices(cards) {
    var indices = [];
    for (var i = 0; i < cards.length; i += 1) {
      if (isOperational(cards[i])) indices.push(i);
    }
    return indices;
  }

  function randomOperationalIndex(cards, except) {
    var indices = operationalIndices(cards);
    if (!indices.length) return -1;
    var position = Math.floor(Math.random() * indices.length);
    if (indices[position] === except && indices.length > 1) {
      position = (position + 1) % indices.length;
    }
    return indices[position];
  }

  function resolveIndex(cards, index) {
    if (typeof index === 'string') {
      for (var i = 0; i < cards.length; i += 1) {
        if (cards[i].id === index) return i;
      }
      return -1;
    }
    index = Number(index);
    if (!isFinite(index) || index < 0 || index >= cards.length) return -1;
    return Math.floor(index);
  }

  function invoke(action) {
    if (!action || !action.name || typeof global[action.name] !== 'function') return;
    var args = (action.args || []).slice();
    if (action.target) args.push(document.querySelector(action.target));
    global[action.name].apply(global, args);
  }

  function valueFor(data, card, key) {
    return card[key] !== undefined ? card[key] : data[key];
  }

  function actionsFor(instance) {
    var card = instance.cards[instance.currentIndex] || {};
    var overrides = card.actions || {};
    var defaults = instance.data.actions || {};
    return {
      primary: overrides.primary || defaults.primary,
      secondary: overrides.secondary || defaults.secondary
    };
  }

  function payloadFor(data, card) {
    return {
      badge: valueFor(data, card, 'badge'),
      title: valueFor(data, card, 'title'),
      titleAccent: valueFor(data, card, 'titleAccent'),
      subtitle: valueFor(data, card, 'subtitle'),
      primaryLabel: valueFor(data, card, 'primaryLabel'),
      secondaryLabel: valueFor(data, card, 'secondaryLabel'),
      background: card.background,
      cardTitle: card.cardTitle,
      cardSubtitle: card.cardSubtitle,
      cardTime: card.cardTime,
      progress: card.progress,
      metaPrimary: card.metaPrimary,
      metaSecondary: card.metaSecondary,
      tag: card.tag,
      availability: card.availability,
      ariaLabel: valueFor(data, card, 'badge')
    };
  }

  function build(root, role, data) {
    root.className = 'page-banner page-banner-hero page-banner-' + role;
    root.setAttribute('data-banner', '');
    root.setAttribute('data-role', role);
    root.setAttribute('aria-label', data.badge);

    var driverStatus = role === 'driver'
      ? '<span class="rg-driver-status" data-driver-status data-field="availability" data-status="available" role="status" aria-live="polite" aria-label="Livreur disponible"><span data-availability-label>Disponible</span></span>'
      : '';

    root.innerHTML =
      '<div class="hero-decoration" aria-hidden="true"></div>' +
      '<div class="page-banner-content">' +
      '<div class="page-banner-badges">' +
      '<span class="hero-badge" data-field="badge"></span>' + driverStatus +
      '</div>' +
      '<h1><span data-field="title"></span> <span class="rg-dash-accent" data-field="titleAccent"></span></h1>' +
      '<p class="hero-subtitle" data-field="subtitle"></p>' +
      '<div class="hero-actions">' +
      '<button type="button" class="rg-dash-btn rg-dash-btn-primary" data-action="primary"><span data-field="primaryLabel"></span> <span aria-hidden="true">→</span></button>' +
      '<button type="button" class="rg-dash-btn rg-dash-btn-ghost" data-action="secondary"><span data-field="secondaryLabel"></span></button>' +
      '</div>' +
      '<aside class="rg-dash-card" data-banner-card>' +
      '<div class="rg-dash-card-top">' +
      '<span class="rg-dash-ico">' + data.icon + '</span>' +
      '<div><b data-field="cardTitle"></b><small data-field="cardSubtitle"></small></div>' +
      '<span class="rg-dash-time" data-field="cardTime"></span>' +
      '</div>' +
      '<div class="rg-dash-progress" data-field="progress" role="progressbar" aria-label="Progression" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>' +
      '<div class="rg-dash-meta"><span data-field="metaPrimary"></span><span data-field="metaSecondary"></span></div>' +
      '<span class="rg-dash-tag" data-field="tag"></span>' +
      '</aside>' +
      '</div>';
  }

  function render(instance, index) {
    var cards = instance.cards;
    if (!cards.length) return instance;
    var resolved = resolveIndex(cards, index);
    if (resolved < 0) resolved = 0;
    var card = cards[resolved];
    var root = instance.element;

    instance.currentIndex = resolved;
    root.setAttribute('data-variant', card.id || String(resolved));
    root.setAttribute('data-background', card.background);
    if (instance.role === 'driver') {
      root.setAttribute('data-availability', card.availability || 'available');
    } else {
      root.removeAttribute('data-availability');
    }

    if (!global.RuralGoBanners || typeof global.RuralGoBanners.render !== 'function') {
      throw new Error('dashboard-banners.js must be loaded before random-banners.js');
    }
    global.RuralGoBanners.render(root, payloadFor(instance.data, card));

    var cardNode = root.querySelector('[data-banner-card]');
    if (cardNode) cardNode.setAttribute('aria-label', card.cardTitle);

    root.dispatchEvent(new CustomEvent('ruralgo:banner-render', {
      bubbles: true,
      detail: { role: instance.role, index: resolved, card: card, banner: instance }
    }));
    return instance;
  }

  function mount(target, role, options) {
    var host = resolve(target);
    if (!host) return null;
    role = role || host.getAttribute('data-ruralgo-banner');
    var source = DATA[role];
    if (!source) throw new Error('Unknown RuralGo banner type: ' + role);
    options = options || {};
    // Each host owns an independent array: three operational cards plus
    // named contextual states (welcome/empty and driver queue).
    var data = JSON.parse(JSON.stringify(source));

    // The host div itself becomes the banner, matching the requested markup.
    var root = host;
    build(root, role, data);

    var instance = {
      element: root,
      host: host,
      role: role,
      data: data,
      cards: data.cards,
      currentIndex: -1,
      operationalCards: function () {
        return instance.cards.filter(isOperational);
      },
      render: function (index) { return render(instance, index); },
      random: function () {
        var index = randomOperationalIndex(instance.cards, instance.currentIndex);
        return index < 0 ? instance : render(instance, index);
      },
      refresh: function () { return render(instance, instance.currentIndex); },
      updateCard: function (index, patch) {
        var resolved = resolveIndex(instance.cards, index);
        if (resolved < 0) return null;
        Object.keys(patch || {}).forEach(function (key) {
          instance.cards[resolved][key] = patch[key];
        });
        if (resolved === instance.currentIndex) render(instance, resolved);
        return instance.cards[resolved];
      },
      setCards: function (cards) {
        if (!Array.isArray(cards) || !cards.length) {
          throw new Error('setCards expects a non-empty array of card objects');
        }
        instance.cards = cards;
        instance.data.cards = cards;
        host.cards = cards;
        if (instance.currentIndex >= cards.length) instance.currentIndex = 0;
        return render(instance, instance.currentIndex);
      }
    };

    host.banner = instance;
    host.bannerData = data;
    host.cards = instance.cards;

    root.querySelector('[data-action="primary"]').addEventListener('click', function () {
      invoke(actionsFor(instance).primary);
    });
    root.querySelector('[data-action="secondary"]').addEventListener('click', function () {
      invoke(actionsFor(instance).secondary);
    });

    var initial = options.index;
    if (initial === undefined && host.getAttribute('data-index') !== null) {
      var requested = host.getAttribute('data-index');
      initial = /^\d+$/.test(requested) ? Number(requested) : requested;
    }
    if (initial === undefined && options.random !== false) {
      initial = randomOperationalIndex(instance.cards, -1);
    }
    if (initial === undefined || initial < 0) initial = 0;
    render(instance, initial);
    return instance;
  }

  function mountAll(scope) {
    var root = scope || document;
    var hosts = root.querySelectorAll('[data-ruralgo-banner], [data-user-type]');
    Array.prototype.forEach.call(hosts, function (host) {
      if (host.banner) return;
      var role = host.getAttribute('data-ruralgo-banner') || host.getAttribute('data-user-type');
      mount(host, role);
    });
  }

  global.RuralGoBannerData = DATA;
  global.RuralGoRandomBanners = {
    data: DATA,
    mount: mount,
    mountAll: mountAll
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountAll(); });
  } else {
    mountAll();
  }
})(typeof window !== 'undefined' ? window : this);

