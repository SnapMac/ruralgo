// ==========================================
// 🚗 FICHIER 08 : DASHBOARD LIVREUR
// ==========================================
// Version complète: Dispatch Queue, Carte Leaflet,
// Géocodage Mapbox (route store/client), Statuts localisés
// ==========================================
console.log("🔄 [08-driver.js] Chargement du dashboard livreur...");

// ==========================================
// 🛡️ HELPERS & GLOBALS
// ==========================================
function getStores() { return window.appData?.stores || window.stores || []; }
function getOrders() { return window.appData?.orders || window.orders || []; }
function getCurrentUser() { return window.currentUser; }

window.currentDriverHistory = [];
window.currentDriverFilter = 'all';
window.activeOfferTimers = {};
window.dispatchTimeoutSeconds = 30;

// ⚠️ REMPLACEZ par votre token Mapbox PUBLIC (commence par 'pk.')
const MAPBOX_ACCESS_TOKEN = 'pk.YOUR_MAPBOX_PUBLIC_TOKEN_HERE';

// Map variables
let driverMap = null;
let driverMarker = null;
let destMarker = null;
let routeLine = null;
let driverCurrentLat = null;
let driverCurrentLng = null;

// Géocodage cache (adresse -> {lat,lng})
const addressGeoCache = {};

// ==========================================
// 🌐 EDGE FUNCTION HELPER (Local vs Remote)
// ==========================================
async function callEdgeFunction(functionName, body) {
  const isLocal = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
  if (isLocal) {
    try {
      const res = await fetch(`http://127.0.0.1:54321/functions/v1/${functionName}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${supabaseClient.auth.session()?.access_token || supabaseClient.supabaseKey}` },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      return { data, error: res.status >= 400 ? data : null };
    } catch (e) { return { data: null, error: { message: "Local Edge Function not running." } }; }
  } else {
    return await supabaseClient.functions.invoke(functionName, { body });
  }
}

// ==========================================
// 📊 STATUTS LOCALISÉS (FIX badge "driver_assigned")
// ==========================================
function getDriverStatusMeta(status) {
  const statuses = {
    'pending':          { label: '⏳ En attente',       color: '#f59e0b' },
    'confirmed':        { label: '✅ Confirmée',        color: '#3b82f6' },
    'searching_driver': { label: '🔍 Recherche livreur', color: '#8b5cf6' },
    'driver_assigned':  { label: '🚗 Assignée à vous',  color: '#8b5cf6' },
    'ready_for_pickup': { label: '📦 Prête à récupérer', color: '#f59e0b' },
    'picked_up':        { label: '🚚 En route client',  color: '#3b82f6' },
    'driver_to_client': { label: '🚚 En route client',  color: '#3b82f6' },
    'delivering':       { label: '🚚 En cours',         color: '#3b82f6' },
    'delivered':        { label: '✅ Livrée',           color: '#10b981' },
    'completed':        { label: '✅ Terminée',         color: '#10b981' },
    'cancelled':        { label: '❌ Annulée',          color: '#ef4444' }
  };
  return statuses[status] || { label: '❓ ' + (status || 'Inconnu'), color: '#6b7280' };
}

// ==========================================
// 🗺️ GÉOCODAGE MAPBOX (adresse -> coordonnées)
// ==========================================
async function getCoordsFromAddress(address) {
  if (!address) return null;
  const key = address.trim().toLowerCase();
  if (addressGeoCache[key] !== undefined) return addressGeoCache[key];
  if (!MAPBOX_ACCESS_TOKEN || MAPBOX_ACCESS_TOKEN.includes('YOUR_MAPBOX')) {
    addressGeoCache[key] = null;
    return null;
  }
  try {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${MAPBOX_ACCESS_TOKEN}&limit=1&country=ca`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('geocode ' + res.status);
    const data = await res.json();
    if (data.features && data.features.length > 0) {
      const [lng, lat] = data.features[0].center;
      const coords = { lat, lng };
      addressGeoCache[key] = coords;
      return coords;
    }
    addressGeoCache[key] = null;
    return null;
  } catch (e) { console.warn("❌ Erreur géocodage:", e); addressGeoCache[key] = null; return null; }
}

async function resolveStoreCoords(order) {
  const store = getStores().find(s => String(s.id) === String(order.store_id));
  let lat = store?.lat || order.store_lat;
  let lng = store?.lng || order.store_lng;
  if (lat && lng) return { lat: parseFloat(lat), lng: parseFloat(lng), name: store?.name || order.store_name || 'Commerce', address: store?.address || order.store_address || '' };
  const addr = store?.address || order.store_address;
  if (addr) { const g = await getCoordsFromAddress(addr); if (g) return { ...g, name: store?.name || order.store_name || 'Commerce', address: addr }; }
  return null;
}

async function resolveClientCoords(order) {
  let lat = order.client_lat, lng = order.client_lng;
  if (lat && lng) return { lat: parseFloat(lat), lng: parseFloat(lng), name: order.client_name || 'Client', address: order.client_address || '' };
  if (order.client_address) { const g = await getCoordsFromAddress(order.client_address); if (g) return { ...g, name: order.client_name || 'Client', address: order.client_address }; }
  return null;
}

// ---------- Haversine (distance à vol d'oiseau, pour le badge) ----------
function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// ---------- Initialisation carte ----------
window.initDriverMap = function() {
  const mapContainer = document.getElementById('driver-map');
  if (!mapContainer) return;
  if (mapContainer.clientHeight === 0) mapContainer.style.height = '400px';
  if (driverMap) { setTimeout(() => driverMap.invalidateSize(), 100); return; }
  if (typeof L === 'undefined') { mapContainer.innerHTML = '<div style="padding:2rem;text-align:center;">❌ Leaflet non chargé</div>'; return; }
  driverMap = L.map('driver-map', { center: [46.3653, -76.0086], zoom: 12 });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(driverMap);
  setTimeout(() => driverMap.invalidateSize(), 200);
};

// ---------- Position du livreur ----------
window.updateDriverMapPosition = function(lat, lng) {
  driverCurrentLat = lat; driverCurrentLng = lng;
  const coordsDisplay = document.getElementById('driver-coords');
  if (coordsDisplay) coordsDisplay.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  if (!driverMap) window.initDriverMap();
  if (!driverMap) return;
  if (driverMarker) driverMarker.setLatLng([lat, lng]);
  else driverMarker = L.marker([lat, lng]).addTo(driverMap).bindPopup('<b>🚗 Vous êtes ici</b>');
  window.updateActiveRoute();
};

// ---------- 🆕 Route RÉELLE via OSRM (suivi des routes) ----------
async function fetchOSRMRoute(origin, destination) {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM ' + res.status);
    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      return {
        distanceKm: route.distance / 1000,
        durationMin: Math.round(route.duration / 60),
        geometry: route.geometry // GeoJSON LineString
      };
    }
    return null;
  } catch (e) {
    console.warn("⚠️ OSRM indisponible, fallback ligne droite:", e);
    return null;
  }
}

// ---------- Mise à jour de la route active ----------
window.updateActiveRoute = async function() {
  if (!driverMap || !driverCurrentLat || !driverCurrentLng) return;
  const user = getCurrentUser();
  const activeOrder = window.orders?.find(o =>
    ['driver_assigned', 'ready_for_pickup', 'picked_up', 'driver_to_client', 'delivering'].includes(o.status) &&
    String(o.driver_id) === String(user?.id)
  );
  const badge = document.getElementById('driver-distance-display');
  const navButtons = document.getElementById('driver-nav-buttons');
  const destLabel = document.getElementById('nav-destination-label');

  // Nettoyer si aucune commande active
  if (!activeOrder) {
    if (badge) badge.textContent = 'Aucune commande active';
    if (navButtons) navButtons.style.display = 'none';
    if (destMarker) { driverMap.removeLayer(destMarker); destMarker = null; }
    if (routeLine) { driverMap.removeLayer(routeLine); routeLine = null; }
    currentDestination = null;
    return;
  }

  // Choisir destination selon le statut
  const goingToStore = ['driver_assigned', 'ready_for_pickup'].includes(activeOrder.status);
  const coords = goingToStore ? await resolveStoreCoords(activeOrder) : await resolveClientCoords(activeOrder);
  const destType = goingToStore ? 'store' : 'client';
  const destEmoji = goingToStore ? '🏪' : '👤';
  const destLabelShort = goingToStore ? 'Commerce' : 'Client';

  if (!coords) {
    if (badge) badge.textContent = `📍 ${destLabelShort} introuvable`;
    if (navButtons) navButtons.style.display = 'none';
    if (destMarker) { driverMap.removeLayer(destMarker); destMarker = null; }
    if (routeLine) { driverMap.removeLayer(routeLine); routeLine = null; }
    currentDestination = null;
    return;
  }

  // Sauvegarder pour les boutons de partage
  currentDestination = { lat: coords.lat, lng: coords.lng, name: coords.name, address: coords.address, type: destType };
  if (destLabel) destLabel.textContent = `${destEmoji} ${coords.name}${coords.address ? ' — ' + coords.address : ''}`;

  // 🆕 Afficher la barre de boutons
  if (navButtons) navButtons.style.display = 'block';

  // Distance à vol d'oiseau (badge)
  const dist = getDistanceFromLatLonInKm(driverCurrentLat, driverCurrentLng, coords.lat, coords.lng);
  if (badge) badge.textContent = `${destEmoji} ${destLabelShort} à ${dist.toFixed(1)} km`;

  // Marqueur destination
  if (destMarker) destMarker.setLatLng([coords.lat, coords.lng]);
  else destMarker = L.marker([coords.lat, coords.lng]).addTo(driverMap).bindPopup(`<b>${destEmoji} ${coords.name}</b><br>${coords.address || ''}`);

  // 🆕 Route réelle via OSRM (au lieu de ligne droite)
  if (routeLine) { driverMap.removeLayer(routeLine); routeLine = null; }
  const osrmRoute = await fetchOSRMRoute(
    { lat: driverCurrentLat, lng: driverCurrentLng },
    { lat: coords.lat, lng: coords.lng }
  );

  if (osrmRoute) {
    // Route suivie (bleue, épaisse)
    routeLine = L.geoJSON(osrmRoute.geometry, {
      style: { color: '#3b82f6', weight: 5, opacity: 0.85 }
    }).addTo(driverMap);
    // Mettre à jour le badge avec la distance réelle de la route
    if (badge) badge.textContent = `${destEmoji} ${destLabelShort} : ${osrmRoute.distanceKm.toFixed(1)} km • ~${osrmRoute.durationMin} min`;
  } else {
    // Fallback : ligne droite
    routeLine = L.polyline(
      [[driverCurrentLat, driverCurrentLng], [coords.lat, coords.lng]],
      { color: '#3b82f6', weight: 4, dashArray: '10, 10', opacity: 0.8 }
    ).addTo(driverMap);
  }

  driverMap.fitBounds(L.latLngBounds([[driverCurrentLat, driverCurrentLng], [coords.lat, coords.lng]]), { padding: [60, 60] });
};

// ---------- 🆕 Boutons de navigation multi-apps ----------

window.openInGoogleMaps = function() {
  if (!currentDestination || !driverCurrentLat) return showToast('📍 Position non disponible');
  const url = `https://www.google.com/maps/dir/?api=1&origin=${driverCurrentLat},${driverCurrentLng}&destination=${currentDestination.lat},${currentDestination.lng}&travelmode=driving`;
  window.open(url, '_blank');
};

window.openInAppleMaps = function() {
  if (!currentDestination || !driverCurrentLat) return showToast('📍 Position non disponible');
  const url = `http://maps.apple.com/?saddr=${driverCurrentLat},${driverCurrentLng}&daddr=${currentDestination.lat},${currentDestination.lng}&dirflg=d`;
  window.open(url, '_blank');
};

window.openInWaze = function() {
  if (!currentDestination) return showToast('📍 Destination non disponible');
  const url = `https://waze.com/ul?ll=${currentDestination.lat},${currentDestination.lng}&navigate=yes`;
  window.open(url, '_blank');
};

window.openInNewWindow = function() {
  // Ouvre Google Maps dans un nouvel onglet dédié
  window.openInGoogleMaps();
};

window.shareItinerary = async function() {
  if (!currentDestination) return showToast('📍 Destination non disponible');
  const shareData = {
    title: `Itinéraire vers ${currentDestination.name}`,
    text: `Rendez-vous : ${currentDestination.name}\n${currentDestination.address || ''}\nhttps://www.google.com/maps/search/?api=1&query=${currentDestination.lat},${currentDestination.lng}`,
    url: `https://www.google.com/maps/search/?api=1&query=${currentDestination.lat},${currentDestination.lng}`
  };
  try {
    if (navigator.share) {
      await navigator.share(shareData); // Ouvre le sélecteur natif (SMS, WhatsApp, Mail, etc.)
    } else {
      // Fallback : copier dans le presse-papier
      await navigator.clipboard.writeText(shareData.text);
      showToast('📋 Itinéraire copié dans le presse-papier');
    }
  } catch (e) {
    if (e.name !== 'AbortError') {
      console.warn('Partage annulé ou erreur:', e);
    }
  }
};

window.centerMapOnDriver = function() {
  if (driverMap && driverCurrentLat && driverCurrentLng) driverMap.setView([driverCurrentLat, driverCurrentLng], 15);
};

// ==========================================
// 📍 SUIVI GPS AUTO
// ==========================================
let positionWatchId = null;
window.startDriverPositionTracking = function() {
  const user = getCurrentUser();
  if (!user || user.role !== 'driver' || !navigator.geolocation) return;
  
  // Clear any existing watcher to prevent duplicates
  if (positionWatchId) {
    navigator.geolocation.clearWatch(positionWatchId);
    positionWatchId = null;
  }

  const update = (pos) => {
    const { latitude, longitude } = pos.coords;
    supabaseClient.from('profiles').update({ current_lat: latitude, current_lng: longitude }).eq('id', user.id);
    window.updateDriverMapPosition(latitude, longitude);
  };

  // Unified error handler to prevent console spam and provide fallback
  const handleError = (e, isInit = false) => {
    const context = isInit ? 'Géo init' : 'Géo watch';
    
    if (e.code === 2) {
      // POSITION_UNAVAILABLE: Device has no GPS or OS location services are off.
      console.warn(`⚠️ [${context}] Position indisponible (Code 2). Utilisation de la position par défaut (Maniwaki).`);
      window.updateDriverMapPosition(46.3767, -75.9653); // Fallback to MANIWAKI_CENTER
      
      // Stop watching to prevent infinite error loops on desktops
      if (!isInit && positionWatchId) {
        navigator.geolocation.clearWatch(positionWatchId);
        positionWatchId = null;
      }
    } else if (e.code === 1) {
      // PERMISSION_DENIED: User clicked "Block" on the location prompt.
      console.warn(`⚠️ [${context}] Accès à la géolocalisation refusé par l'utilisateur.`);
    } else {
      // TIMEOUT or other errors
      console.warn(`⚠️ [${context}] Erreur géolocalisation:`, e.message);
    }
  };

  // Initial fetch
  navigator.geolocation.getCurrentPosition(
    update, 
    (e) => handleError(e, true), 
    { enableHighAccuracy: true, timeout: 10000 }
  );

  // Continuous watching (only if supported and not on a GPS-less desktop)
  positionWatchId = navigator.geolocation.watchPosition(
    update, 
    (e) => handleError(e, false), 
    { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 }
  );
};

// ==========================================
// 🟢 STATUT LIVREUR
// ==========================================
window.toggleDriverOnlineStatus = async function() {
  const user = getCurrentUser(); if (!user || user.role !== 'driver') return;
  const newStatus = !user.is_online;
  try {
    showToast(newStatus ? '🟢 Passage en ligne...' : '🔴 Passage hors ligne...');
    const { error } = await supabaseClient.from('profiles').update({ is_online: newStatus, is_available_for_dispatch: newStatus, driver_state: newStatus ? 'active' : user.driver_state }).eq('id', user.id);
    if (error) throw error;
    user.is_online = newStatus; user.is_available_for_dispatch = newStatus;
    if (newStatus) { user.driver_state = 'active'; window.startDriverPositionTracking(); } else window.stopDriverPositionTracking();
    showToast(newStatus ? '✅ En ligne' : '✅ Hors ligne');
    window.loadDriverDashboard();
  } catch (e) { console.error(e); showToast('❌ ' + e.message); }
};
window.updateDriverState = async function(newState, orderId = null) {
  const user = getCurrentUser(); if (!user || user.role !== 'driver') return;
  try { await supabaseClient.from('profiles').update({ driver_state: newState, current_order_id: orderId }).eq('id', user.id); user.driver_state = newState; user.current_order_id = orderId; } catch (e) { console.error(e); }
};
async function loadDispatchSettings() {
  try { const { data } = await supabaseClient.from('app_settings').select('value').eq('key', 'driver_dispatch_timeout_seconds').single(); if (data) window.dispatchTimeoutSeconds = parseInt(data.value) || 30; } catch (e) {}
}

// ==========================================
// 🧭 NAVIGATION
// ==========================================
function hideAllDriverSections() { const view = document.getElementById('view-driver'); if (view) view.querySelectorAll('section[id]').forEach(s => s.style.display = 'none'); }
function showDriverDashboard() {
  if (!getCurrentUser()?.id) { showToast('🔑 Connectez-vous.'); if (typeof openLoginModal === 'function') openLoginModal(); return; }
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const view = document.getElementById('view-driver'); if (view) { view.style.display = 'block'; view.classList.add('active'); }
  hideAllDriverSections();
  const s = document.getElementById('driver-dashboard-section'); if (s) s.style.display = 'block';
  window.loadDriverDashboard(); window.setActiveNavItem('nav-driver', 0);
  setTimeout(() => { window.initDriverMap(); window.startDriverPositionTracking(); }, 300);
}
function showDriverHistory() {
  if (!getCurrentUser()?.id) return showToast('🔑 Connectez-vous.');
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const view = document.getElementById('view-driver'); if (view) { view.style.display = 'block'; view.classList.add('active'); }
  hideAllDriverSections(); const s = document.getElementById('driver-history-section'); if (s) s.style.display = 'block';
  window.loadDriverHistory(); window.setActiveNavItem('nav-driver', 1);
}
function showDriverOrderDetail(orderId) {
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const view = document.getElementById('view-driver'); if (view) { view.style.display = 'block'; view.classList.add('active'); }
  hideAllDriverSections(); const s = document.getElementById('driver-order-detail-section'); if (s) s.style.display = 'block';
  window.setActiveNavItem('nav-driver', 2); window.renderDriverOrderDetail(orderId);
}
function showDriverEarnings() {
  if (!getCurrentUser()?.id) return showToast('🔑 Connectez-vous.');
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const view = document.getElementById('view-driver'); if (view) { view.style.display = 'block'; view.classList.add('active'); }
  hideAllDriverSections(); const s = document.getElementById('driver-earnings-section'); if (s) s.style.display = 'block';
  window.loadDriverEarnings(); window.setActiveNavItem('nav-driver', 3);
}

// ==========================================
// 📊 DASHBOARD PRINCIPAL
// ==========================================
window.loadDriverDashboard = async function() {
  try {
    const user = getCurrentUser(); if (!user?.id) return;
    await loadDispatchSettings(); await loadStoresFromDB(true);
    const { data: profileData } = await supabaseClient.from('profiles').select('is_online, driver_state, current_order_id, current_lat, current_lng').eq('id', user.id).single();
    if (profileData) { user.is_online = profileData.is_online; user.driver_state = profileData.driver_state; user.current_order_id = profileData.current_order_id; if (profileData.current_lat && profileData.current_lng) window.updateDriverMapPosition(profileData.current_lat, profileData.current_lng); }

    const { data: myOrders, error: err1 } = await supabaseClient.from('orders').select('*').eq('driver_id', user.id).order('created_at', { ascending: false });
    const { data: myQueueEntries, error: errQueue } = await supabaseClient.from('driver_dispatch_queue').select('order_id, status, offered_at, distance_km').eq('driver_id', user.id).in('status', ['pending', 'accepted']);
    if (err1 || errQueue) throw new Error(err1?.message || errQueue?.message);

    const queuedOrderIds = myQueueEntries ? myQueueEntries.map(q => q.order_id) : [];
    let availableOrders = []; let queueInfo = {};
    if (queuedOrderIds.length > 0) {
      const { data: orders } = await supabaseClient.from('orders').select('*').in('id', queuedOrderIds).is('driver_id', null).in('status', ['confirmed', 'preparing', 'in_progress', 'searching_driver']);
      if (orders) availableOrders = orders;
      const { data: allQueueData } = await supabaseClient.from('driver_dispatch_queue').select('order_id, driver_id, status, offered_at').in('order_id', queuedOrderIds).in('status', ['pending', 'accepted']).order('offered_at', { ascending: true });
      if (allQueueData) allQueueData.forEach(item => { if (!queueInfo[item.order_id]) queueInfo[item.order_id] = []; queueInfo[item.order_id].push(item); });
    }

    window.appData.orders = [...(myOrders || []), ...availableOrders]; window.orders = window.appData.orders;

    const statusContainer = document.getElementById('driver-status-container');
    if (statusContainer) {
      const isOnline = user.is_online; const state = user.driver_state || 'active';
      statusContainer.innerHTML = `<div style="display:flex;align-items:center;gap:1rem;padding:1rem;background:${isOnline?'#f0fdf4':'#f9fafb'};border-radius:12px;margin-bottom:1rem;">
        <button class="btn ${isOnline?'btn-success':'btn-outline'}" onclick="window.toggleDriverOnlineStatus()" style="flex:0 0 auto;min-width:150px;font-weight:bold;">${isOnline?'🟢 EN LIGNE':'🔴 HORS LIGNE'}</button>
        <div style="flex:1;"><div style="font-size:0.9rem;color:#6b7280;">État actuel:</div>
        <div style="font-size:1.1rem;font-weight:bold;color:${isOnline?(state==='busy'?'#f59e0b':'#10b981'):'#9ca3af'};">${!isOnline?'Hors ligne':(state==='busy'?'🟠 OCCUPÉ (En course)':'⚪ ACTIF (Disponible)')}</div>
        ${state==='busy'&&user.current_order_id?`<div style="font-size:0.85rem;color:#6b7280;margin-top:0.25rem;">Commande en cours: #${String(user.current_order_id).slice(0,8).toUpperCase()}</div>`:''}</div>
        <button class="btn btn-sm btn-outline" onclick="window.updateMyPosition()">📍 Ma position</button></div>`;
    }

    const nameEl = document.getElementById('dashboard-driver-name') || document.getElementById('driver-name'); if (nameEl) nameEl.textContent = user.name || 'Livreur';
    const today = new Date(); today.setHours(0,0,0,0);
    const todayDelivered = (myOrders || []).filter(o => new Date(o.created_at) >= today && ['delivered','completed'].includes(o.status));
    const todayEarnings = todayDelivered.reduce((s,o)=>s+(parseFloat(o.delivery_fee)||0),0);
    const totalDelivered = (myOrders || []).filter(o => ['delivered','completed'].includes(o.status)).length;
    const elDeliveries = document.getElementById('d-deliveries'); if (elDeliveries) elDeliveries.textContent = todayDelivered.length;
    const elEarnings = document.getElementById('d-earnings'); if (elEarnings) elEarnings.textContent = `${todayEarnings.toFixed(2)} $`;
    const elTotal = document.getElementById('d-total'); if (elTotal) elTotal.textContent = totalDelivered;

    let activeQueueCount = 0, bestPosition = null;
    availableOrders.forEach(o => { const info = window.getDriverQueueInfo(o.id, queueInfo[o.id] || []); if (info.status==='pending'||info.status==='accepted'){ activeQueueCount++; if (info.position>0 && (bestPosition===null||info.position<bestPosition)) bestPosition=info.position; } });
    const elQueuePos = document.getElementById('d-queue-position'); const elQueueLabel = document.getElementById('d-queue-label');
    if (elQueuePos && elQueueLabel) { if (activeQueueCount>0){ elQueuePos.textContent = bestPosition?`#${bestPosition}`:'En file'; elQueuePos.style.color = bestPosition===1?'#10b981':'#f59e0b'; elQueueLabel.textContent = `${activeQueueCount} commande(s)`; } else { elQueuePos.textContent='—'; elQueuePos.style.color='var(--color-primary)'; elQueueLabel.textContent='Aucune commande'; } }

    const ready = (myOrders || []).filter(o => ['driver_assigned','ready_for_pickup'].includes(o.status));
    const active = (myOrders || []).filter(o => ['picked_up','driver_to_client','delivering'].includes(o.status));
    const inProgressEl = document.getElementById('in-progress-count'); if (inProgressEl) inProgressEl.textContent = active.length;

    window.renderAvailableOrders(availableOrders, queueInfo);
    window.renderReadyOrders(ready);
    window.renderActiveOrders(active);
    window.updateActiveRoute(); // 🆕 rafraîchir la route
  } catch (error) { console.error('❌ dashboard:', error); showToast('❌ Erreur de chargement'); }
};

// ==========================================
// 🟢 QUEUE LOGIC
// ==========================================
window.getDriverQueueInfo = function(orderId, queue) {
  const user = getCurrentUser(); if (!user?.id) return { position:0, isActive:false, status:'unknown' };
  const activeOffers = queue.filter(i => i.status !== 'expired');
  const myOffer = activeOffers.find(i => i.driver_id === user.id);
  if (!myOffer) return { position:0, isActive:false, status:'not_in_queue' };
  if (myOffer.status === 'accepted') return { position:1, isActive:true, status:'accepted', offeredAt:myOffer.offered_at };
  if (myOffer.status === 'pending') {
    const pendingOffers = activeOffers.filter(o=>o.status==='pending').sort((a,b)=>new Date(a.offered_at)-new Date(b.offered_at));
    const firstPending = pendingOffers[0]; const isActive = firstPending && firstPending.driver_id===user.id;
    const position = pendingOffers.findIndex(o=>o.driver_id===user.id)+1;
    return { position: position>0?position:pendingOffers.length, isActive, status:'pending', offeredAt: isActive?myOffer.offered_at:null };
  }
  return { position:0, isActive:false, status:myOffer.status };
};

window.renderAvailableOrders = function(orders, queueInfo = {}) {
  const container = document.getElementById('driver-available-orders'); if (!container) return;
  const countEl = document.getElementById('available-count'); if (countEl) countEl.textContent = orders.length;
  Object.keys(window.activeOfferTimers).forEach(k => { clearInterval(window.activeOfferTimers[k]); delete window.activeOfferTimers[k]; });
  if (orders.length === 0) { container.innerHTML = `<div class="driver-empty-state"><div class="driver-empty-icon">📡</div><h3>Aucune offre en attente</h3><p>Vous ne verrez ici que les commandes qui vous sont proposées.</p><button class="btn btn-primary" onclick="window.loadDriverDashboard()" style="margin-top:1rem;">🔄 Actualiser</button></div>`; return; }
  container.innerHTML = orders.map(o => window.renderAvailableOrderCard(o, queueInfo[o.id] || [])).join('');
  orders.forEach(o => { const info = window.getDriverQueueInfo(o.id, queueInfo[o.id] || []); if (info.isActive && info.offeredAt) window.startCountdownTimer(o.id, info.offeredAt); });
};

window.startCountdownTimer = function(orderId, offeredAt) {
  const offeredTime = new Date(offeredAt).getTime(); const timeoutMs = window.dispatchTimeoutSeconds * 1000;
  if (window.activeOfferTimers[orderId]) clearInterval(window.activeOfferTimers[orderId]);
  const tick = () => { const remaining = Math.max(0, Math.floor((timeoutMs-(Date.now()-offeredTime))/1000)); const el = document.getElementById(`countdown-${orderId}`); if (el){ el.textContent=remaining; if(remaining<=10){el.style.color='#ef4444';el.style.fontWeight='bold';} } if (remaining<=0){ clearInterval(window.activeOfferTimers[orderId]); delete window.activeOfferTimers[orderId]; window.autoDeclineOrder(orderId); } };
  tick(); window.activeOfferTimers[orderId] = setInterval(tick, 1000);
};
window.autoDeclineOrder = async function(orderId) { await window.declineAvailableOrder(orderId, true); };

window.renderAvailableOrderCard = function(order, queue = []) {
  const store = getStores().find(s => String(s.id) === String(order.store_id));
  const storeName = store?.name || order.store_name || 'Commerce';
  const itemsCount = (order.items || []).reduce((s,i)=>s+(parseInt(i.qty)||1),0);
  const earnings = order.delivery_fee || 8.50;
  const orderNum = order.order_number || String(order.id).slice(0,8).toUpperCase();
  const info = window.getDriverQueueInfo(order.id, queue);
  let positionText='', actionsHTML='', cardStyle='';
  if (info.isActive && info.status==='pending') { positionText='🔔 <strong>C\'est à votre tour !</strong>'; cardStyle='border-left:4px solid #10b981;'; actionsHTML=`<button class="btn btn-accept" onclick="window.acceptDriverOrder('${order.id}')" style="flex:1;">✅ Accepter (<span id="countdown-${order.id}">${window.dispatchTimeoutSeconds}</span>s)</button><button class="btn btn-decline" onclick="window.declineAvailableOrder('${order.id}')" style="flex:1;">❌ Refuser</button>`; }
  else if (info.status==='pending' && !info.isActive) { positionText=`⏳ Position <strong>#${info.position}</strong> dans la file`; cardStyle='border-left:4px solid #f59e0b;'; actionsHTML=`<button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')" style="flex:1;">👁️ Voir détails</button>`; }
  else if (info.status==='accepted') { positionText='✅ Offre acceptée'; cardStyle='border-left:4px solid #10b981;'; actionsHTML=`<button class="btn btn-primary" onclick="window.loadDriverDashboard()" style="flex:1;">📦 Voir mes commandes</button>`; }
  else if (info.status==='declined') { positionText='❌ Vous avez refusé cette offre'; cardStyle='border-left:4px solid #ef4444;opacity:0.7;'; actionsHTML=`<button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')" style="flex:1;">👁️ Voir détails</button>`; }
  else { positionText='📡 En attente d\'assignation'; actionsHTML=`<button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')" style="flex:1;">👁️ Voir détails</button>`; }
  return `<div class="available-order-card" data-order-id="${order.id}" style="${cardStyle}">
    <div class="available-order-header"><div><h4 class="available-order-title">Commande #${orderNum}</h4><p class="available-order-store">${storeName}</p><p class="available-order-position">${positionText}</p></div><div class="available-order-earnings">+ ${parseFloat(earnings).toFixed(2)} $</div></div>
    <div class="available-order-details"><div class="available-order-detail"><span class="icon">📦</span><span><strong>${itemsCount}</strong> articles</span></div><div class="available-order-detail"><span class="icon">💰</span><span>Total: <strong>${(order.total||0).toFixed(2)} $</strong></span></div></div>
    <div class="available-order-actions">${actionsHTML}</div></div>`;
};

window.acceptDriverOrder = async function(orderId) {
  if (!confirm('Accepter cette commande ?')) return;
  try { showToast('⏳ Acceptation...'); if (window.activeOfferTimers[orderId]){clearInterval(window.activeOfferTimers[orderId]);delete window.activeOfferTimers[orderId];}
    const user = getCurrentUser();
    await supabaseClient.from('driver_dispatch_queue').update({ status:'accepted', responded_at:new Date().toISOString() }).eq('order_id',orderId).eq('driver_id',user.id).eq('status','pending');
    const { data: cur } = await supabaseClient.from('orders').select('status_history').eq('id',orderId).single();
    let hist = Array.isArray(cur?.status_history)?cur.status_history:[]; hist.push({status:'driver_assigned',time:new Date().toISOString(),note:'Acceptée par le livreur'});
    const { error } = await supabaseClient.from('orders').update({ driver_id:user.id, status:'driver_assigned', status_history:hist }).eq('id',orderId);
    if (error) throw error; await window.updateDriverState('busy', orderId); showToast('✅ Commande acceptée !'); window.loadDriverDashboard();
  } catch (e) { console.error(e); showToast('❌ '+e.message); }
};
window.declineAvailableOrder = async function(orderId, isAuto=false) {
  showToast(isAuto?'⏰ Expiration auto':'⏳ Refus...');
  try { const user = getCurrentUser();
    await supabaseClient.from('driver_dispatch_queue').update({ status:'declined', responded_at:new Date().toISOString() }).eq('order_id',orderId).eq('driver_id',user.id).eq('status','pending');
    if (window.activeOfferTimers[orderId]){clearInterval(window.activeOfferTimers[orderId]);delete window.activeOfferTimers[orderId];}
    await callEdgeFunction('dispatch-next-driver', { order_id:orderId, declined_driver_id:user.id });
    if (!isAuto) showToast('📭 Refusée → prochain livreur'); window.loadDriverDashboard();
  } catch (e) { console.error(e); showToast('❌ '+e.message); }
};

// ==========================================
// 🟡 PRÊTES & 🔵 EN COURS
// ==========================================
window.renderReadyOrders = function(orders) {
  const container = document.getElementById('driver-ready-orders'); if (!container) return;
  const countEl = document.getElementById('ready-count'); if (countEl) countEl.textContent = orders.length;
  if (orders.length===0){ container.innerHTML=`<div class="driver-empty-state"><div class="driver-empty-icon">⏳</div><h3>Aucune commande prête</h3></div>`; return; }
  container.innerHTML = orders.map(o=>window.renderReadyOrderCard(o)).join('');
};
window.renderReadyOrderCard = function(order) {
  const store = getStores().find(s=>String(s.id)===String(order.store_id)); const orderNum = order.order_number||String(order.id).slice(0,8).toUpperCase(); const isReady = order.status==='ready_for_pickup'; const sm = getDriverStatusMeta(order.status);
  return `<div class="ready-order-card" data-order-id="${order.id}">
    <div class="ready-order-header"><div><h4 class="ready-order-title">Commande #${orderNum}</h4><p class="ready-order-store">${store?.name||order.store_name}</p></div><span class="ready-order-badge" style="background:${sm.color};color:white;">${sm.label}</span></div>
    <div class="ready-order-details"><div class="ready-order-detail"><span class="icon">📍</span><span>${store?.address||order.store_address}</span></div><div class="ready-order-detail"><span class="icon">💰</span><span>Gains: <strong>${parseFloat(order.delivery_fee||8.50).toFixed(2)} $</strong></span></div></div>
    <div class="ready-order-actions"><button class="btn btn-navigate" onclick="window.navigateDriverToStore('${order.id}')">🧭 Naviguer</button>${isReady?`<button class="btn btn-pickup" onclick="window.pickupDriverOrder('${order.id}')">📦 Récupérer</button>`:`<span style="color:#6b7280;font-size:0.9rem;">⏳ En attente préparation</span>`}<button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')">👁️ Détails</button></div></div>`;
};
window.pickupDriverOrder = async function(orderId) {
  if (!confirm('Confirmer la récupération ?')) return;
  try { const { data: cur } = await supabaseClient.from('orders').select('status_history').eq('id',orderId).single(); let hist=Array.isArray(cur?.status_history)?cur.status_history:[]; hist.push({status:'picked_up',time:new Date().toISOString(),note:'Récupérée'});
    await supabaseClient.from('orders').update({ status:'picked_up', status_history:hist }).eq('id',orderId); showToast('✅ Récupérée !'); window.loadDriverDashboard(); } catch(e){ showToast('❌ '+e.message); }
};
window.navigateDriverToStore = function(orderId) {
  const order = getOrders().find(o=>String(o.id)===String(orderId)); const store = getStores().find(s=>String(s.id)===String(order.store_id)); const address = store?.address||order?.store_address; if (address) window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`,'_blank');
};
window.renderActiveOrders = function(orders) {
  const container = document.getElementById('driver-active-orders'); if (!container) return;
  if (orders.length===0){ container.innerHTML=`<div class="driver-empty-state"><div class="driver-empty-icon">🚗</div><h3>Aucune livraison en cours</h3></div>`; return; }
  container.innerHTML = orders.map(o=>window.renderActiveOrderCard(o)).join('');
};
window.renderActiveOrderCard = function(order) {
  const orderNum = order.order_number||String(order.id).slice(0,8).toUpperCase(); const sm = getDriverStatusMeta(order.status);
  return `<div class="active-delivery-card" data-order-id="${order.id}">
    <div class="active-delivery-header"><h3 class="active-delivery-title">Commande #${orderNum}</h3><span class="active-delivery-status" style="background:${sm.color};color:white;">${sm.label}</span></div>
    <div class="active-delivery-customer"><div class="active-delivery-customer-info"><span class="icon">👤</span><strong>${order.client_name||'Client'}</strong></div><div class="active-delivery-customer-info"><span class="icon">📍</span><span>${order.client_address||'Adresse non fournie'}</span></div><div class="active-delivery-customer-info"><span class="icon">📞</span><a href="tel:${order.client_phone}">${order.client_phone||'Non spécifié'}</a></div><div class="active-delivery-customer-info"><span class="icon">💰</span><span>Gains: <strong>${parseFloat(order.delivery_fee||8.50).toFixed(2)} $</strong></span></div></div>
    <div class="active-delivery-actions"><button class="btn btn-navigate" onclick="window.navigateDriverToClient('${order.id}')">🧭 Naviguer</button><button class="btn btn-delivered" onclick="window.deliverDriverOrder('${order.id}')">✅ Marquer livrée</button><button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')">👁️ Détails</button></div></div>`;
};
window.navigateDriverToClient = function(orderId) { const order = getOrders().find(o=>String(o.id)===String(orderId)); if (order?.client_address) window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.client_address)}`,'_blank'); };
window.deliverDriverOrder = async function(orderId) {
  if (!confirm('Confirmer la livraison ?')) return;
  try { showToast('⏳ Livraison...'); const { data: cur } = await supabaseClient.from('orders').select('status_history').eq('id',orderId).single(); let hist=Array.isArray(cur?.status_history)?cur.status_history:[]; hist.push({status:'delivered',time:new Date().toISOString(),note:'Livrée au client'});
    const { error } = await supabaseClient.from('orders').update({ status:'delivered', status_history:hist }).eq('id',orderId); if (error) throw error; await window.updateDriverState('active', null); showToast('✅ Livrée !'); window.loadDriverDashboard(); } catch(e){ console.error(e); showToast('❌ '+e.message); }
};

// ==========================================
// 📋 DÉTAIL COMMANDE (FIX badge localisé)
// ==========================================
window.renderDriverOrderDetail = function(orderId) {
  const order = getOrders().find(o=>String(o.id)===String(orderId)); if (!order) return showDriverDashboard();
  const container = document.getElementById('driver-order-detail-content'); const store = getStores().find(s=>String(s.id)===String(order.store_id)); const items = order.items || []; const date = new Date(order.created_at).toLocaleString('fr-CA'); const sm = getDriverStatusMeta(order.status);
  container.innerHTML = `
    <div class="page-header" style="margin-bottom:1.5rem;"><div class="page-header-info"><h2 class="page-title">Commande #${order.order_number||String(order.id).slice(0,8).toUpperCase()}</h2><p class="page-subtitle">${date}</p></div>
    <span class="badge" style="background:${sm.color};color:white;padding:6px 14px;border-radius:20px;font-weight:bold;">${sm.label}</span></div>
    <div class="page-body" style="margin-bottom:1.5rem;"><h3>🏪 Commerce</h3><div style="background:#f9fafb;padding:1rem;border-radius:8px;"><strong>${store?.name||order.store_name}</strong><br>${store?.address||order.store_address}<br>📞 ${store?.phone||'N/A'}</div></div>
    <div class="page-body" style="margin-bottom:1.5rem;"><h3>👤 Client</h3><div style="background:#eff6ff;padding:1rem;border-radius:8px;"><strong>${order.client_name}</strong><br>${order.client_address}<br>📞 ${order.client_phone}</div></div>
    <div class="page-body" style="margin-bottom:1.5rem;"><h3>🛒 Articles (${items.length})</h3>${items.map(item=>`<div style="display:flex;align-items:center;gap:1rem;padding:0.8rem;border-bottom:1px solid #eee;"><div style="font-size:2rem;">${item.icon||'📦'}</div><div style="flex:1;"><strong>${item.name||'Produit'}</strong><br><span style="color:#666;font-size:0.85rem;">Qté: ${item.qty||1} × ${(item.price||0).toFixed(2)}$</span>${item.remarque?`<br><em style="color:#92400e;font-size:0.85rem;">💬 ${item.remarque}</em>`:''}</div><strong>${((item.price||0)*(item.qty||1)).toFixed(2)} $</strong></div>`).join('')||'<p style="color:#6b7280;">Aucun article</p>'}</div>
    <div class="page-body" style="margin-bottom:1.5rem;"><h3>💰 Rémunération</h3><div style="display:flex;justify-content:space-between;padding:0.75rem 0;font-size:1.2rem;font-weight:bold;color:#10b981;"><span>Vos gains</span><span>${(order.delivery_fee||0).toFixed(2)} $</span></div></div>
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;"><button class="btn btn-primary" style="flex:1;" onclick="window.navigateDriverToClient('${order.id}')">🧭 Naviguer</button>${['picked_up','driver_to_client','delivering'].includes(order.status)?`<button class="btn btn-success" style="flex:1;" onclick="window.deliverDriverOrder('${order.id}')">✅ Marquer livrée</button>`:''}</div>`;
};

// ==========================================
// 📜 HISTORIQUE
// ==========================================
window.loadDriverHistory = async function() {
  const container = document.getElementById('driver-history-list'); if (!container) return;
  container.innerHTML = `<div class="driver-empty-state"><div class="driver-empty-icon">⏳</div><h3>Chargement...</h3></div>`;
  try { const { data: orders, error } = await supabaseClient.from('orders').select('*').eq('driver_id',getCurrentUser().id).in('status',['delivered','completed','cancelled']).order('created_at',{ascending:false}); if (error) throw error; window.currentDriverHistory = orders||[];
    const totalDelivered = window.currentDriverHistory.filter(o=>['delivered','completed'].includes(o.status)).length; const totalEarnings = window.currentDriverHistory.filter(o=>['delivered','completed'].includes(o.status)).reduce((s,o)=>s+(parseFloat(o.delivery_fee)||0),0);
    const el1=document.getElementById('d-history-total'); if(el1) el1.textContent=totalDelivered; const el2=document.getElementById('d-history-earnings'); if(el2) el2.textContent=`${totalEarnings.toFixed(2)} $`;
    window.updateDriverHistoryCounts(); window.applyDriverHistoryFilter(); } catch(e){ container.innerHTML=`<div class="driver-empty-state"><div class="driver-empty-icon">❌</div><h3>Erreur</h3><p>${e.message}</p></div>`; }
};
window.updateDriverHistoryCounts = function() { const counts={ all:window.currentDriverHistory.length, delivered:window.currentDriverHistory.filter(o=>['delivered','completed'].includes(o.status)).length, cancelled:window.currentDriverHistory.filter(o=>o.status==='cancelled').length }; Object.entries({'history-count-all':counts.all,'history-count-delivered':counts.delivered,'history-count-cancelled':counts.cancelled}).forEach(([id,c])=>{const el=document.getElementById(id);if(el)el.textContent=c;}); };
window.applyDriverHistoryFilter = function() {
  const container=document.getElementById('driver-history-list'); if(!container) return; const term=(document.getElementById('history-search')?.value||'').toLowerCase().trim();
  let filtered = window.currentDriverFilter==='all'?window.currentDriverHistory:window.currentDriverHistory.filter(o=>o.status===window.currentDriverFilter);
  if (term) filtered=filtered.filter(o=>String(o.order_number||o.id).toLowerCase().includes(term)||String(o.store_name||'').toLowerCase().includes(term));
  if (filtered.length===0){ container.innerHTML=`<div class="driver-empty-state"><div class="driver-empty-icon">📭</div><h3>Aucun résultat</h3></div>`; }
  else { container.innerHTML=filtered.map(o=>{ const d=['delivered','completed'].includes(o.status); return `<div class="history-order-card" onclick="showDriverOrderDetail('${o.id}')"><div class="history-order-info"><h4 class="history-order-title">Commande #${o.order_number||String(o.id).slice(0,8).toUpperCase()}</h4><p class="history-order-meta">${o.store_name||'Commerce'} • ${new Date(o.created_at).toLocaleDateString('fr-CA')}</p></div><span class="history-order-status ${d?'delivered':'cancelled'}">${d?'✅ Livrée':'❌ Annulée'}</span><div class="history-order-earnings">+ ${(o.delivery_fee||0).toFixed(2)} $</div></div>`; }).join(''); }
};
window.filterDriverHistory = function(f){ window.currentDriverFilter=f; document.querySelectorAll('#history-tabs .history-tab').forEach(t=>t.classList.toggle('active',t.getAttribute('data-filter')===f)); window.applyDriverHistoryFilter(); };
window.searchDriverHistory = function(){ window.applyDriverHistoryFilter(); };
window.resetDriverHistoryFilters = function(){ window.filterDriverHistory('all'); const s=document.getElementById('history-search'); if(s)s.value=''; };
window.exportDriverHistory = function(){ if(!window.currentDriverHistory.length) return showToast('⚠️ Rien à exporter'); const h=['Numéro','Date','Commerce','Total','Statut']; const r=window.currentDriverHistory.map(o=>[o.order_number||String(o.id).slice(0,8),new Date(o.created_at).toLocaleDateString('fr-CA'),`"${(o.store_name||'').replace(/"/g,'""')}"`,(o.total||0).toFixed(2),o.status].join(',')); const b=new Blob(['\uFEFF'+[h.join(','),...r].join('\n')],{type:'text/csv;charset=utf-8;'}); const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=`historique_${new Date().toISOString().split('T')[0]}.csv`; a.click(); showToast(`📥 ${window.currentDriverHistory.length} exportées`); };

// ==========================================
// 💰 GAINS
// ==========================================
window.loadDriverEarnings = async function() {
  const container=document.getElementById('driver-earnings-content'); if(!container) return; container.innerHTML='<div style="text-align:center;padding:2rem;">⏳ Chargement...</div>';
  try { const user=getCurrentUser(); const [{data:earnings},{data:payouts},{data:settings}]=await Promise.all([supabaseClient.from('driver_earnings').select('*').eq('driver_id',user.id).order('created_at',{ascending:false}),supabaseClient.from('payouts').select('*').eq('driver_id',user.id).order('payout_date',{ascending:false}),supabaseClient.from('earnings_settings').select('*').eq('is_active',true).single()]);
    const pending=(earnings||[]).filter(e=>e.status==='pending'); const paid=(earnings||[]).filter(e=>e.status==='paid'); const pAmt=pending.reduce((s,e)=>s+parseFloat(e.total_earning),0); const paAmt=paid.reduce((s,e)=>s+parseFloat(e.total_earning),0); const yr=new Date().getFullYear(); const ytd=paid.filter(e=>new Date(e.created_at).getFullYear()===yr).reduce((s,e)=>s+parseFloat(e.total_earning),0); const tax=ytd*0.25;
    container.innerHTML=`<div style="display:grid;gap:1.5rem;"><div style="background:#f0f9ff;padding:1.5rem;border-radius:12px;border-left:4px solid #3b82f6;"><h3 style="margin:0 0 1rem 0;">💰 Formule de rémunération</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1rem;font-size:0.9rem;"><div><strong>Base:</strong> ${settings?.base_fee||7.00}$</div><div><strong>/km:</strong> ${settings?.per_km_fee||1.00}$</div><div><strong>Min:</strong> ${settings?.min_order_fee||5.00}$</div><div><strong>Max:</strong> ${settings?.max_order_fee||50.00}$</div><div><strong>Bonus:</strong> ${settings?.bonus_amount||5.00}$ après ${settings?.bonus_threshold_orders||10} courses</div></div></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:1rem;"><div style="background:white;padding:1.5rem;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1);"><div style="color:#6b7280;font-size:0.9rem;">En attente</div><div style="font-size:2rem;font-weight:bold;color:#f59e0b;">${pAmt.toFixed(2)} $</div></div><div style="background:white;padding:1.5rem;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1);"><div style="color:#6b7280;font-size:0.9rem;">Total payé</div><div style="font-size:2rem;font-weight:bold;color:#10b981;">${paAmt.toFixed(2)} $</div></div><div style="background:white;padding:1.5rem;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1);"><div style="color:#6b7280;font-size:0.9rem;">Revenu annuel</div><div style="font-size:2rem;font-weight:bold;color:#3b82f6;">${ytd.toFixed(2)} $</div></div><div style="background:white;padding:1.5rem;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1);"><div style="color:#6b7280;font-size:0.9rem;">Net estimé</div><div style="font-size:2rem;font-weight:bold;color:#8b5cf6;">${(ytd-tax).toFixed(2)} $</div></div></div></div>`;
  } catch(e){ container.innerHTML=`<div style="color:red;text-align:center;padding:2rem;">❌ ${e.message}</div>`; }
};

// ==========================================
// 🔔 REALTIME
// ==========================================
window.initDriverDispatchListener = function() { const user=getCurrentUser(); if(!user||user.role!=='driver'||!user.id) return; if(window.dispatchChannel) supabaseClient.removeChannel(window.dispatchChannel); window.dispatchChannel=supabaseClient.channel('driver-dispatch-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'driver_dispatch_queue',filter:`driver_id=eq.${user.id}`},()=>{console.log('🔔 [DRIVER] file → refresh');window.loadDriverDashboard();}).subscribe(); };

document.addEventListener('app:ready', () => { console.log('🚗 [DRIVER] Module prêt'); window.initDriverDispatchListener(); });
console.log("✅ [08-driver.js] chargé !");