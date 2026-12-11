// ==========================================
// 🛠️ FICHIER 03 : FONCTIONS UTILITAIRES
// ==========================================
// Rôle : Fonctions réutilisables partout
// ==========================================

console.log("🔄 [03-utils.js] Chargement des utilitaires...");

// ==========================================
// 🔔 TOAST (MESSAGE POPUP)
// ==========================================
function showToast(message, type = 'info', createNotification = true) {
  // 1. Afficher le toast visuel
  const toast = document.getElementById('toast');
  if (toast) {
    toast.textContent = message;
    toast.className = 'toast show';
    setTimeout(() => {
      toast.className = toast.className.replace('show', '');
    }, 3000);
  }
  
  // 2. Créer automatiquement une notification dans la cloche
  if (createNotification && currentUser && currentUser.id) {
    const skipMessages = ['⏳', '🔄', '✅ [', '🔍 [DEBUG'];
    const shouldSkip = skipMessages.some(skip => message.startsWith(skip));
    
    if (!shouldSkip) {
      let notifType = 'info';
      if (message.includes('✅') || message.includes('succès')) notifType = 'success';
      else if (message.includes('❌') || message.includes('erreur')) notifType = 'error';
      else if (message.includes('⚠️')) notifType = 'warning';
      else if (message.includes('📦') || message.includes('commande')) notifType = 'order';
      else if (message.includes('🚗') || message.includes('livraison')) notifType = 'delivery';
      
      if (typeof showNotification === 'function') {
        showNotification('Notification', message, notifType, currentUser.id).catch(err => {
          console.warn('⚠️ Erreur création notification:', err.message);
        });
      }
    }
  }
}

// ==========================================
// 🪟 GESTION DES MODALES
// ==========================================
function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('show');
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.style.display = 'none';
    modal.classList.remove('show');
  }
}

document.querySelectorAll('.modal-bg').forEach(m => {
  m.addEventListener('click', function(e) {
    if (e.target === this) this.classList.remove('show');
  });
});

// ==========================================
// 🔄 CHANGEMENT DE VUE
// ==========================================
function switchView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById(id);
  if (target) {
    target.classList.add('active');
    target.style.display = 'block';
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================
// 📏 CALCUL DE DISTANCE (Formule Haversine)
// ==========================================
function calculateDistance(lat1, lng1, lat2, lng2) {
  if (!lat1 || !lng1 || !lat2 || !lng2) return null;
  const R = 6371; // Rayon de la Terre en km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + 
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
            Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ==========================================
// 💰 CALCUL DES FRAIS DE LIVRAISON
// ==========================================
function calculateDeliveryFee(storeLat, storeLng, clientLat, clientLng) {
  if (!storeLat || !storeLng || !clientLat || !clientLng) {
    return {
      baseFee: platformSettings.deliveryBaseFee,
      distanceKm: 5,
      perKmFee: platformSettings.deliveryPerKm * 5,
      totalFee: platformSettings.deliveryBaseFee + (platformSettings.deliveryPerKm * 5)
    };
  }
  const distanceKm = calculateDistance(storeLat, storeLng, clientLat, clientLng);
  const baseFee = platformSettings.deliveryBaseFee;
  const perKmFee = platformSettings.deliveryPerKm * distanceKm;
  const totalFee = baseFee + perKmFee;
  return { baseFee, distanceKm, perKmFee, totalFee };
}

// ==========================================
// 🏪 RÉCUPÉRER LE COMMERCE ACTUEL (PANIER)
// ==========================================
function getCurrentStore() {
  if (cart.length === 0) return null;
  const firstProductId = cart[0].productId;
  const product = products.find(p => p.id === firstProductId);
  if (!product) return null;
  return stores.find(s => s.id === product.store_id);
}

// ==========================================
// 🎨 SÉLECTEUR D'ICÔNES
// ==========================================
function buildIconPicker(containerId, hiddenId) {
  const c = document.getElementById(containerId);
  if (!c) return;
  
  // ✅ Liste de secours si allIcons n'est pas défini
  const iconsToUse = typeof allIcons !== 'undefined' ? allIcons : 
    ['🏪', '🛒', '💊', '🍽️', '🏬', '📦', '🚗', '🏠', '📱', '💻', '🍔', '🍕', '🥖', '🥩', '🍎', '🥦', '🧀', '🍺', '☕', '🧁', '🎁', '🛠️', '👕', '💐', '🍰'];

  c.innerHTML = iconsToUse.map(ic => 
    `<div class="icon-option" data-icon="${ic}" onclick="pickIcon('${containerId}','${hiddenId}',this)">${ic}</div>`
  ).join('');
}

function pickIcon(containerId, hiddenId, el) {
  document.querySelectorAll('#' + containerId + ' .icon-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  document.getElementById(hiddenId).value = el.dataset.icon;
  if (containerId === 'store-icon-picker') selectedStoreIcon = el.dataset.icon;
  if (containerId === 'cat-icon-picker') selectedCatIcon = el.dataset.icon;
  if (containerId === 'prod-icon-picker') selectedProdIcon = el.dataset.icon;
}

// ==========================================
// 🕐 FORMATAGE DE L'HEURE (MANIWAKI)
// ==========================================
function formatTime(iso) {
  const d = new Date(iso);
  const now = new Date();
  const diff = (now - d) / 1000;
  if (diff < 60) return 'À l\'instant';
  if (diff < 3600) return Math.floor(diff/60) + ' min';
  if (diff < 86400) return Math.floor(diff/3600) + ' h';
  return d.toLocaleDateString('fr-CA');
}

function formatHeureManiwaki(dateString) {
  if (!dateString) return "À l'instant";
  const isoString = dateString.endsWith('Z') ? dateString : dateString + 'Z';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return "Date invalide";
  const options = {
    timeZone: 'America/Montreal',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false
  };
  return date.toLocaleString('fr-CA', options).replace(',', ' à');
}

// ==========================================
// 💰 FORMATAGE MONÉTAIRE
// ==========================================
function formatMoney(amount) {
  if (amount === null || amount === undefined) return '0.00 $';
  return parseFloat(amount).toFixed(2) + ' $';
}

// ==========================================
// 📍 HISTORIQUE DE NAVIGATION
// ==========================================
function saveViewToHistory(viewId) {
  history.pushState({ view: viewId }, '', '#' + viewId);
}

// ==========================================
// 🏠 NAVIGATION
// ==========================================
function goHome() {
  if (currentUser) {
    if (currentUser.role === 'client') {
      if (typeof showClientStores === 'function') showClientStores();
    } else if (currentUser.role === 'driver' || currentUser.role === 'livreur') {
      if (typeof showDriverDashboard === 'function') showDriverDashboard();
    } else {
      switchView('view-admin');
      if (typeof adminTab === 'function') adminTab('dashboard', document.querySelector('.admin-side li'));
    }
  } else {
    switchView('view-landing');
  }
}

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth' });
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
}

// ==========================================
// 📍 AFFICHAGE ADRESSE DE LIVRAISON
// ==========================================
function updateDeliveryAddress() {
  const d = document.getElementById('delivery-address-display');
  if (!d) return;
  if (currentUser && currentUser.role === 'client') {
    d.innerHTML = `<div class="delivery-address-box">
      <h4>📍 Adresse de livraison</h4>
      <p><strong>${currentUser.name}</strong><br>${currentUser.address}<br>📞 ${currentUser.phone}</p>
    </div>`;
  } else {
    d.innerHTML = '';
  }
}

function getFormattedOrderAddress(order) {
  if (!order) return "Adresse non disponible";
  const name = order.client_name || "Client inconnu";
  const phone = order.client_phone || "Pas de téléphone";
  const address = order.client_address || "Adresse non fournie";
  return `
    <div style="font-size: 0.9rem; line-height: 1.4;">
      <strong>👤 ${name}</strong><br>
      <strong>📞 ${phone}</strong><br>
      <strong>📍 ${address}</strong>
      ${order.client_lat && order.client_lng ? `<br><span style="color:#666; font-size:0.8rem;">(GPS: ${order.client_lat}, ${order.client_lng})</span>` : ''}
    </div>
  `;
}

// ==========================================
// 🔐 MOT DE PASSE
// ==========================================
function correctPassword(pass) {
  return typeof pass === 'string' ? pass : String(pass);
}

// ==========================================
// 🎟️ NOM DU FORFAIT
// ==========================================
function getPlanName(planId) {
  if (planId === 1) return '🌱 Essai (0$)';
  if (planId === 2) return '🏪 Base (7.99$)';
  if (planId === 3) return '🚀 Croissance (29.99$)';
  if (planId === 4) return '👑 Partenaire Plus (89.99$)';
  return 'Non spécifié';
}

// ==========================================
// 🔍 RECHERCHE D'ADRESSE AVEC MAPBOX (Précis pour le Québec)
// ==========================================
// ==========================================
// 🔍 RECHERCHE D'ADRESSE AVEC MAPBOX (Optimisé pour Maniwaki/Québec)
// ==========================================
async function searchAddress(query, suggestionsId, inputId) {
  const suggestions = document.getElementById(suggestionsId);
  
  // 🔥 CHANGEMENT 1 : Attendre au moins 4 caractères pour éviter les recherches trop vagues ("100")
  if (!suggestions || query.length < 4) {
    if (suggestions) suggestions.style.display = 'none';
    return;
  }
  
  try {
    // 🔥 CHANGEMENT 2 : Ajouter &proximity=-75.9653,46.3767 (Longitude, Latitude de Maniwaki)
    // Cela force Mapbox à prioriser les résultats autour de cette zone.
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${MAPBOX_TOKEN}&country=ca&language=fr&limit=5&types=address,place&proximity=-75.9653,46.3767`;
    
    const response = await fetch(url);
    const data = await response.json();
    
    if (!data.features || data.features.length === 0) {
      suggestions.innerHTML = '<div style="padding:1rem; color:#666; text-align:center;">Aucune adresse trouvée. Essayez d\'ajouter "Maniwaki"</div>';
      suggestions.style.display = 'block';
      return;
    }
    
    suggestions.innerHTML = data.features.map((feature, index) => {
      const mainText = feature.text || '';
      const placeName = feature.place_name || '';
      return `
        <div class="autocomplete-item" onclick="selectAddressMapbox('${inputId}', '${suggestionsId}', ${index})" 
             style="padding:0.8rem; cursor:pointer; border-bottom:1px solid #eee; display:flex; align-items:center; gap:0.8rem;"
             onmouseover="this.style.background='#f5f1e8'" onmouseout="this.style.background='white'">
          <div style="font-size:1.3rem;">📍</div>
          <div style="flex:1;">
            <div style="font-weight:600; color:#0a1929;">${mainText}</div>
            <div style="font-size:0.8rem; color:#6b7280;">${placeName}</div>
          </div>
        </div>
      `;
    }).join('');
    
    suggestions._data = data.features.map(f => ({
      display_name: f.place_name,
      lat: f.center[1],
      lng: f.center[0]
    }));
    suggestions.style.display = 'block';
  } catch (error) {
    console.error("❌ Erreur Mapbox:", error);
  }
}

// ==========================================
// 📍 QUAND ON CLIQUE SUR UNE ADRESSE MAPBOX
// ==========================================
function selectAddressMapbox(inputId, suggestionsId, index) {
  const suggestions = document.getElementById(suggestionsId);
  const input = document.getElementById(inputId);
  const data = suggestions._data;
  
  if (!data || !data[index]) return;
  
  const item = data[index];
  input.value = item.display_name;
  
  // ✅ ON FORCE LES NOMBRES (pas de texte !)
  input._lat = parseFloat(item.lat);
  input._lng = parseFloat(item.lng);
  
  suggestions.style.display = 'none';
  showToast('✅ Adresse précise sélectionnée !');
  
  if (currentUser && currentUser.role === 'client' && typeof updateCart === 'function') {
    updateCart();
  }
}

// ==========================================
// 🗺️ GÉOCODAGE AUTOMATIQUE (Si on tape Entrée sans cliquer)
// ==========================================
async function geocodeAddressMapbox(address) {
  if (!address || address.length < 5) return null;
  try {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address + ', Québec, Canada')}.json?access_token=${MAPBOX_TOKEN}&country=ca&language=fr&limit=1&types=address`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.features && data.features.length > 0) {
      return { 
        lat: parseFloat(data.features[0].center[1]), 
        lng: parseFloat(data.features[0].center[0]) 
      };
    }
    return null;
  } catch (err) {
    return null;
  }
}

// ==========================================
// ✅ FIN DU CHARGEMENT
// ==========================================
console.log("✅ [03-utils.js] Utilitaires chargés avec succès !");
// ==========================================
// 🕒 GESTION DES HORAIRES D'OUVERTURE
// ==========================================
function getStoreStatus(store) {
  if (!store || !store.open_days || !store.opening_time || !store.closing_time) {
    return { isOpen: true, statusText: "Horaires non spécifiés", color: "#6b7280", badge: "⚪ Horaires inconnus" };
  }
  
  const now = new Date();
  const daysMap = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
  const currentDay = daysMap[now.getDay()];
  
  const openDaysArray = store.open_days.split(',').map(d => d.trim());
  const isDayOpen = openDaysArray.includes(currentDay);
  
  if (!isDayOpen) {
    return { isOpen: false, statusText: `Fermé (Ouvre: ${store.open_days})`, color: "#ef4444", badge: "🔴 Fermé" };
  }
  
  const currentTime = now.getHours() * 60 + now.getMinutes();
  const [openH, openM] = store.opening_time.split(':').map(Number);
  const [closeH, closeM] = store.closing_time.split(':').map(Number);
  const openMinutes = openH * 60 + openM;
  const closeMinutes = closeH * 60 + closeM;
  
  if (currentTime >= openMinutes && currentTime <= closeMinutes) {
    return { isOpen: true, statusText: `Ouvert (Ferme à ${store.closing_time})`, color: "#10b981", badge: "🟢 Ouvert" };
  } else {
    return { isOpen: false, statusText: `Fermé (Ouvre à ${store.opening_time})`, color: "#ef4444", badge: "🔴 Fermé" };
  }
}

// ==========================================
// 🎯 HELPERS DE NAVIGATION STANDARDISÉS
// ==========================================

/**
 * Cache toutes les vues de l'application
 */
function hideAllViews() {
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });
}

/**
 * Affiche une vue spécifique
 * @param {string} viewId - ID de la vue à afficher
 * @returns {HTMLElement|null}
 */
function showView(viewId) {
  const view = document.getElementById(viewId);
  if (!view) {
    console.warn(`⚠️ [ROUTER] Vue introuvable: ${viewId}`);
    return null;
  }
  view.style.display = 'block';
  view.classList.add('active');
  return view;
}

/**
 * Gère l'affichage des sections à l'intérieur d'une vue
 * @param {string[]} sectionIds - Liste des IDs de sections
 * @param {string} activeId - ID de la section à afficher
 */
function showSection(sectionIds, activeId) {
  if (!sectionIds || sectionIds.length === 0) return;
  
  sectionIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.style.display = (id === activeId) ? 'block' : 'none';
    }
  });
}

/**
 * Cache toutes les sections admin
 */
function hideAllAdminSections() {
  document.querySelectorAll('.admin-section').forEach(el => {
    el.style.display = 'none';
  });
}

/**
 * Affiche une section admin spécifique
 * @param {string} tabName - Nom de l'onglet (dashboard, orders, etc.)
 */
function showAdminSection(tabName) {
  const section = document.getElementById(`admin-${tabName}`);
  if (section) {
    section.style.display = 'block';
  } else {
    console.warn(`⚠️ [ADMIN] Section introuvable: admin-${tabName}`);
  }
}

/**
 * Switch de vue (rétro-compatible)
 * @param {string} viewId
 */
function switchView(viewId) {
  hideAllViews();
  showView(viewId);
}

// ==========================================
// 🗺️ MAPBOX UNIVERSEL + AUTO-DÉTECTION
// ==========================================

// 1. La fonction de base (pour un champ précis)
window.initMapboxAutocomplete = function(inputId, suggestionsId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  if (input._mapboxReady) return; // Évite les doublons
  input._mapboxReady = true;

  let list = document.getElementById(suggestionsId);
  if (!list) {
    list = document.createElement('div');
    list.id = suggestionsId;
    list.style.cssText = 'position:absolute;top:100%;left:0;right:0;background:#fff;border:1px solid #e2e8f0;border-radius:8px;box-shadow:0 8px 20px rgba(0,0,0,.12);z-index:99999;max-height:240px;overflow-y:auto;display:none;';
    input.parentNode.style.position = 'relative';
    input.parentNode.appendChild(list);
  }

  let timer = null;

  input.addEventListener('input', function() {
    const query = input.value.trim();
    input._lat = null;
    input._lng = null;

    clearTimeout(timer);
    if (query.length < 3) {
      list.style.display = 'none';
      return;
    }

    timer = setTimeout(async function() {
      try {
        const token = window.MAPBOX_TOKEN || (typeof mapboxgl !== 'undefined' ? mapboxgl.accessToken : '');
        if (!token) {
          console.warn('⚠️ Token Mapbox manquant');
          return;
        }
        
const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${token}&autocomplete=true&limit=8&language=fr&country=ca&proximity=-75.98,46.38&bbox=-77.5,45.5,-75.0,47.0&types=address,place,postcode,neighborhood,locality`;        
        const res = await fetch(url);
        const data = await res.json();

        if (!data.features || data.features.length === 0) {
          list.style.display = 'none';
          return;
        }

        list.innerHTML = data.features.map(feature => {
          const [lng, lat] = feature.center;
          const label = feature.place_name.replace(/"/g, '&quot;');
          return `<div class="mapbox-suggestion-item" data-lat="${lat}" data-lng="${lng}" data-label="${label}"
            style="padding:10px 12px;cursor:pointer;border-bottom:1px solid #f1f5f9;font-size:.9rem;color:#0a1929;transition:background .2s;">
            📍 ${feature.place_name}
          </div>`;
        }).join('');
        
        list.style.display = 'block';

        list.querySelectorAll('.mapbox-suggestion-item').forEach(item => {
          item.onmouseenter = () => item.style.background = '#fff7ed';
          item.onmouseleave = () => item.style.background = '#fff';
          item.onclick = function() {
            input.value = this.dataset.label;
            input._lat = parseFloat(this.dataset.lat);
            input._lng = parseFloat(this.dataset.lng);
            list.style.display = 'none';
            console.log('✅ GPS capturé :', input._lat, input._lng);
          };
        });
      } catch (err) {
        console.error('❌ Erreur Mapbox :', err);
        list.style.display = 'none';
      }
    }, 300);
  });

  document.addEventListener('click', function(e) {
    if (e.target !== input && !list.contains(e.target)) {
      list.style.display = 'none';
    }
  });

  console.log('✅ Mapbox activé sur :', inputId);
};

// 2. 🎯 AUTO-DÉTECTION : active Mapbox sur TOUS les champs d'adresse de la page
window.autoInitAllAddresses = function() {
  // Liste des IDs connus pour les champs d'adresse
  const knownIds = [
    // Inscription
    'rc-address', 'rs-address', 'rd-address',
    // Admin
    'admin-store-address', 'admin-client-address', 'admin-driver-address',
    'store-addr', 'client-addr', 'driver-addr',
    // Autres
    'address', 'user-address', 'profile-address'
  ];

  let count = 0;

  // A. Initialiser les IDs connus
  knownIds.forEach(id => {
    const input = document.getElementById(id);
    if (input && !input._mapboxReady) {
      const suggestionsId = id + '-suggestions';
      window.initMapboxAutocomplete(id, suggestionsId);
      count++;
    }
  });

  // B. Détecter automatiquement les inputs avec "address" ou "addr" dans l'ID ou la classe
  const allInputs = document.querySelectorAll('input[type="text"], input:not([type])');
  allInputs.forEach(input => {
    if (input._mapboxReady) return;
    
    const id = (input.id || '').toLowerCase();
    const name = (input.name || '').toLowerCase();
    const placeholder = (input.placeholder || '').toLowerCase();
    const classes = (input.className || '').toLowerCase();
    
    const isAddress = 
      id.includes('address') || id.includes('addr') ||
      name.includes('address') || name.includes('addr') ||
      placeholder.includes('adresse') || placeholder.includes('address') ||
      classes.includes('address') || classes.includes('addr');
    
    if (isAddress) {
      const suggestionsId = (input.id || 'addr-' + Math.random().toString(36).substr(2, 9)) + '-suggestions';
      window.initMapboxAutocomplete(input.id, suggestionsId);
      count++;
    }
  });

  if (count > 0) {
    console.log(`🗺️ Mapbox auto-initialisé sur ${count} champ(s) d'adresse`);
  }
};

// 3. 🚀 Lancer l'auto-détection au bon moment
// Au chargement initial
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(window.autoInitAllAddresses, 500);
});

// À chaque changement de vue (quand on ouvre une modale ou change de page)
const originalOpenModal = window.openModal;
if (typeof originalOpenModal === 'function') {
  window.openModal = function(modalId) {
    const result = originalOpenModal(modalId);
    setTimeout(window.autoInitAllAddresses, 200);
    return result;
  };
}

// Observer les changements dans le DOM (pour les vues qui changent dynamiquement)
const observer = new MutationObserver(function() {
  clearTimeout(window._mapboxObserverTimer);
  window._mapboxObserverTimer = setTimeout(window.autoInitAllAddresses, 300);
});
observer.observe(document.body, { childList: true, subtree: true });

console.log('🗺️ Système Mapbox universel chargé');