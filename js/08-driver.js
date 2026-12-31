// ==========================================
// 🚗 FICHIER 08 : DASHBOARD LIVREUR
// ==========================================
// Version complète: Dispatch Queue, Carte Leaflet,
// Géocodage Mapbox (route store/client), Statuts localisés
// + Système deux niveaux : EN LIGNE/HORS LIGNE + ACTIF/OCCUPÉ
// + Auto-busy, Banner sync, KM/Earnings breakdown
// + PART LIVREUR DYNAMIQUE (app_settings.driver_share_pct)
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
window._earningsSettingsCache = null;
window._driverSharePct = null;

// ⚠️ REMPLACEZ par votre token Mapbox PUBLIC (commence par 'pk.')
const MAPBOX_ACCESS_TOKEN = 'pk.YOUR_MAPBOX_PUBLIC_TOKEN_HERE';

// Map variables
let driverMap = null;
let driverMarker = null;
let destMarker = null;
let routeLine = null;
let driverCurrentLat = null;
let driverCurrentLng = null;
let currentDestination = null;

// Géocodage cache (adresse -> {lat,lng})
const addressGeoCache = {};

// ==========================================
// 🔄 AUTO-REFRESH FOR DRIVER DASHBOARD
// ==========================================
let driverRefreshInterval = null;
const DRIVER_REFRESH_INTERVAL_MS = 30000; // 30 seconds

window.startDriverAutoRefresh = function () {
  if (driverRefreshInterval) clearInterval(driverRefreshInterval);
  console.log(`⏱️ [DRIVER] Auto-refresh started (every ${DRIVER_REFRESH_INTERVAL_MS / 1000}s)`);
  driverRefreshInterval = setInterval(() => {
    const dashboardVisible = document.getElementById('driver-dashboard-section')?.style.display === 'block';
    if (dashboardVisible) { window.loadDriverDashboard(); }
    else { window.stopDriverAutoRefresh(); }
  }, DRIVER_REFRESH_INTERVAL_MS);
};

window.stopDriverAutoRefresh = function () {
  if (driverRefreshInterval) {
    clearInterval(driverRefreshInterval);
    driverRefreshInterval = null;
    console.log('⏸️ [DRIVER] Auto-refresh stopped');
  }
};

window.manualRefreshDriverDashboard = async function () {
  const btn = document.getElementById('btn-refresh-driver-dashboard');
  if (btn) { btn.disabled = true; btn.textContent = '⏳'; }
  try {
    await window.loadDriverDashboard();
    showToast('✅ Dashboard rafraîchi');
  } catch (err) {
    console.error('❌ Erreur refresh driver:', err);
    showToast('❌ Erreur de rafraîchissement');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🔄'; }
  }
};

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
// 📊 STATUTS LOCALISÉS
// ==========================================
function getDriverStatusMeta(status) {
  const statuses = {
    'pending': { label: '⏳ En attente', color: '#f59e0b' },
    'confirmed': { label: '✅ Confirmée', color: '#3b82f6' },
    'searching_driver': { label: '🔍 Recherche livreur', color: '#8b5cf6' },
    'driver_assigned': { label: '🚗 Assignée à vous', color: '#8b5cf6' },
    'ready_for_pickup': { label: '📦 Prête à récupérer', color: '#f59e0b' },
    'picked_up': { label: '🚚 En route client', color: '#3b82f6' },
    'driver_to_client': { label: '🚚 En route client', color: '#3b82f6' },
    'delivering': { label: '🚚 En cours', color: '#3b82f6' },
    'delivered': { label: '✅ Livrée', color: '#10b981' },
    'completed': { label: '✅ Terminée', color: '#10b981' },
    'cancelled': { label: '❌ Annulée', color: '#ef4444' }
  };
  return statuses[status] || { label: '❓ ' + (status || 'Inconnu'), color: '#6b7280' };
}

// ==========================================
// 🗺️ GÉOCODAGE MAPBOX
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

// ---------- Haversine (fallback) ----------
function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ---------- Initialisation carte ----------
window.initDriverMap = function () {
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
window.updateDriverMapPosition = function (lat, lng) {
  driverCurrentLat = lat; driverCurrentLng = lng;
  const coordsDisplay = document.getElementById('driver-coords');
  if (coordsDisplay) coordsDisplay.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  if (!driverMap) window.initDriverMap();
  if (!driverMap) return;
  if (driverMarker) driverMarker.setLatLng([lat, lng]);
  else driverMarker = L.marker([lat, lng]).addTo(driverMap).bindPopup('<b>🚗 Vous êtes ici</b>');
  window.updateActiveRoute();
};

// ---------- Route RÉELLE via OSRM ----------
async function fetchOSRMRoute(origin, destination) {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM ' + res.status);
    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      return { distanceKm: route.distance / 1000, durationMin: Math.round(route.duration / 60), geometry: route.geometry };
    }
    return null;
  } catch (e) { console.warn("⚠️ OSRM indisponible, fallback ligne droite:", e); return null; }
}

// ---------- Mise à jour de la route active ----------
window.updateActiveRoute = async function () {
  if (!driverMap || !driverCurrentLat || !driverCurrentLng) return;
  const user = getCurrentUser();
  const activeOrder = window.orders?.find(o =>
    ['driver_assigned', 'ready_for_pickup', 'picked_up', 'driver_to_client', 'delivering'].includes(o.status) &&
    String(o.driver_id) === String(user?.id)
  );
  const badge = document.getElementById('driver-distance-display');
  const navButtons = document.getElementById('driver-nav-buttons');
  const destLabel = document.getElementById('nav-destination-label');

  if (!activeOrder) {
    if (badge) badge.textContent = 'Aucune commande active';
    if (navButtons) navButtons.style.display = 'none';
    if (destMarker) { driverMap.removeLayer(destMarker); destMarker = null; }
    if (routeLine) { driverMap.removeLayer(routeLine); routeLine = null; }
    currentDestination = null;
    return;
  }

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

  currentDestination = { lat: coords.lat, lng: coords.lng, name: coords.name, address: coords.address, type: destType };
  if (destLabel) destLabel.textContent = `${destEmoji} ${coords.name}${coords.address ? ' — ' + coords.address : ''}`;
  if (navButtons) navButtons.style.display = 'block';

  const dist = getDistanceFromLatLonInKm(driverCurrentLat, driverCurrentLng, coords.lat, coords.lng);
  if (badge) badge.textContent = `${destEmoji} ${destLabelShort} à ${dist.toFixed(1)} km`;

  if (destMarker) destMarker.setLatLng([coords.lat, coords.lng]);
  else destMarker = L.marker([coords.lat, coords.lng]).addTo(driverMap).bindPopup(`<b>${destEmoji} ${coords.name}</b><br>${coords.address || ''}`);

  if (routeLine) { driverMap.removeLayer(routeLine); routeLine = null; }
  const osrmRoute = await fetchOSRMRoute(
    { lat: driverCurrentLat, lng: driverCurrentLng },
    { lat: coords.lat, lng: coords.lng }
  );

  if (osrmRoute) {
    routeLine = L.geoJSON(osrmRoute.geometry, { style: { color: '#3b82f6', weight: 5, opacity: 0.85 } }).addTo(driverMap);
    if (badge) badge.textContent = `${destEmoji} ${destLabelShort} : ${osrmRoute.distanceKm.toFixed(1)} km • ~${osrmRoute.durationMin} min`;
  } else {
    routeLine = L.polyline(
      [[driverCurrentLat, driverCurrentLng], [coords.lat, coords.lng]],
      { color: '#3b82f6', weight: 4, dashArray: '10, 10', opacity: 0.8 }
    ).addTo(driverMap);
  }

  driverMap.fitBounds(L.latLngBounds([[driverCurrentLat, driverCurrentLng], [coords.lat, coords.lng]]), { padding: [60, 60] });
};

// ---------- Boutons de navigation multi-apps ----------
window.openInGoogleMaps = function () {
  if (!currentDestination || !driverCurrentLat) return showToast('📍 Position non disponible');
  const url = `https://www.google.com/maps/dir/?api=1&origin=${driverCurrentLat},${driverCurrentLng}&destination=${currentDestination.lat},${currentDestination.lng}&travelmode=driving`;
  window.open(url, '_blank');
};
window.openInAppleMaps = function () {
  if (!currentDestination || !driverCurrentLat) return showToast('📍 Position non disponible');
  const url = `http://maps.apple.com/?saddr=${driverCurrentLat},${driverCurrentLng}&daddr=${currentDestination.lat},${currentDestination.lng}&dirflg=d`;
  window.open(url, '_blank');
};
window.openInWaze = function () {
  if (!currentDestination) return showToast('📍 Destination non disponible');
  const url = `https://waze.com/ul?ll=${currentDestination.lat},${currentDestination.lng}&navigate=yes`;
  window.open(url, '_blank');
};
window.openInNewWindow = function () { window.openInGoogleMaps(); };

window.shareItinerary = async function () {
  if (!currentDestination) return showToast('📍 Destination non disponible');
  const shareData = {
    title: `Itinéraire vers ${currentDestination.name}`,
    text: `Rendez-vous : ${currentDestination.name}\n${currentDestination.address || ''}\nhttps://www.google.com/maps/search/?api=1&query=${currentDestination.lat},${currentDestination.lng}`,
    url: `https://www.google.com/maps/search/?api=1&query=${currentDestination.lat},${currentDestination.lng}`
  };
  try {
    if (navigator.share) { await navigator.share(shareData); }
    else { await navigator.clipboard.writeText(shareData.text); showToast('📋 Itinéraire copié dans le presse-papier'); }
  } catch (e) { if (e.name !== 'AbortError') console.warn('Partage annulé ou erreur:', e); }
};

window.centerMapOnDriver = function () {
  if (driverMap && driverCurrentLat && driverCurrentLng) driverMap.setView([driverCurrentLat, driverCurrentLng], 15);
};

// ==========================================
// 📍 SUIVI GPS AUTO
// ==========================================
let positionWatchId = null;
window.startDriverPositionTracking = function () {
  const user = getCurrentUser();
  if (!user || user.role !== 'driver' || !navigator.geolocation) return;
  if (positionWatchId) { navigator.geolocation.clearWatch(positionWatchId); positionWatchId = null; }

  const update = (pos) => {
    const { latitude, longitude } = pos.coords;
    supabaseClient.from('profiles').update({ current_lat: latitude, current_lng: longitude }).eq('id', user.id);
    window.updateDriverMapPosition(latitude, longitude);
  };

  const handleError = (e, isInit = false) => {
    const context = isInit ? 'Géo init' : 'Géo watch';
    if (e.code === 2) {
      console.warn(`⚠️ [${context}] Position indisponible (Code 2). Fallback Maniwaki.`);
      window.updateDriverMapPosition(46.3767, -75.9653);
      if (!isInit && positionWatchId) { navigator.geolocation.clearWatch(positionWatchId); positionWatchId = null; }
    } else if (e.code === 1) {
      console.warn(`⚠️ [${context}] Accès géolocalisation refusé.`);
    } else {
      console.warn(`⚠️ [${context}] Erreur géolocalisation:`, e.message);
    }
  };

  navigator.geolocation.getCurrentPosition(update, (e) => handleError(e, true), { enableHighAccuracy: true, timeout: 10000 });
  positionWatchId = navigator.geolocation.watchPosition(update, (e) => handleError(e, false), { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 });
};

window.stopDriverPositionTracking = function () {
  if (positionWatchId) { navigator.geolocation.clearWatch(positionWatchId); positionWatchId = null; console.log('⏸️ [Géo] Tracking arrêté'); }
};

// ==========================================
// 💰 DRIVER EARNINGS CALCULATOR
// ==========================================
window.getDriverEarningsForOrder = async function (order) {
  if (!window._earningsSettingsCache) {
    try {
      const { data } = await supabaseClient.from('earnings_settings').select('*').eq('is_active', true).maybeSingle();
      window._earningsSettingsCache = data || { base_fee: 7, per_km_fee: 1, min_order_fee: 5, max_order_fee: 50 };
    } catch (e) {
      window._earningsSettingsCache = { base_fee: 7, per_km_fee: 1, min_order_fee: 5, max_order_fee: 50 };
    }
  }
  const s = window._earningsSettingsCache;
  const rate = await window.loadDriverEarningRate();
  const distance = parseFloat(order.delivery_distance_km) || 0;
  const raw = s.base_fee + (s.per_km_fee * distance);
  const grossCapped = Math.max(s.min_order_fee, Math.min(s.max_order_fee, raw));
  const grossCharged = parseFloat(order.delivery_fee) || grossCapped;
  const share = grossCharged * rate;
  return {
    distance, baseFee: s.base_fee, perKm: s.per_km_fee,
    distanceFee: s.per_km_fee * distance,
    gross: grossCharged, shareRate: rate, sharePct: rate * 100, total: share, settings: s
  };
};

// ==========================================
// 📊 PART LIVREUR — dynamique via driver_earning_rate (décimal)
// ==========================================
// Admin UI already edits this key. Value is a decimal (0.64 = 64%).
// ==========================================
window._driverEarningRate = null;

window.getDriverEarningRate = function () {
  if (window._driverEarningRate !== null) return window._driverEarningRate;
  const raw = (window._appSettingsCache && window._appSettingsCache.driver_earning_rate)
    || (window.appSettings && window.appSettings.driver_earning_rate);
  const rate = parseFloat(raw);
  window._driverEarningRate = (isFinite(rate) && rate > 0 && rate <= 1) ? rate : 0.65;
  return window._driverEarningRate;
};

window.loadDriverEarningRate = async function () {
  try {
    const { data } = await supabaseClient.from('app_settings').select('value').eq('key', 'driver_earning_rate').maybeSingle();
    const rate = parseFloat(data?.value);
    window._driverEarningRate = (isFinite(rate) && rate > 0 && rate <= 1) ? rate : 0.65;
  } catch (e) { window._driverEarningRate = window.getDriverEarningRate(); }
  return window._driverEarningRate;
};

// Gain net du livreur pour une commande (sync, utilise la fee facturée × rate)
window._driverGain = function (order) {
  const gross = parseFloat(order.delivery_fee) || 0;
  return gross * window.getDriverEarningRate();
};

// ==========================================
// 🔄 BANNER SYNC
// ==========================================
window.syncDriverBanner = function () {
  const user = getCurrentUser();
  if (!user || user.role !== 'driver') return;
  if (!window.RuralGoBannerState) return;
  const isOnline = user.is_online === true;
  const isBusy = user.driver_state === 'busy' || !!user.current_order_id;
  window.RuralGoBannerState.sync('driver', {
    name: user.name || 'Livreur',
    is_online: isOnline,
    driver_state: isBusy ? 'busy' : 'active',
    current_order_id: user.current_order_id
  });
};

// ==========================================
// 🎛️ STATUS CARD (title = online, value = availability)
// ==========================================
window.renderDriverStatusCard = function (user, availableCount = 0, bestPosition = null) {
  try {
    const card = document.getElementById('driver-status-card');
    if (!card) { console.warn('⚠️ [DRIVER] #driver-status-card introuvable'); return; }
    const u = user || {};
    const isOnline = u.is_online === true;
    const hasOrder = !!u.current_order_id;
    const effectiveState = hasOrder ? 'busy' : (u.driver_state || 'active');
    const isBusy = effectiveState === 'busy';
    const accent = isOnline ? (isBusy ? '#f59e0b' : '#10b981') : '#9ca3af';
    const dotColor = accent;
    const cardBg = isOnline ? (isBusy ? '#fffbeb' : '#f0fdf4') : '#f9fafb';
    let valueText, valueColor;
    if (!isOnline) { valueText = 'Indisponible'; valueColor = '#6b7280'; }
    else if (hasOrder) { valueText = '🔒 En course'; valueColor = '#b45309'; }
    else if (isBusy) { valueText = '🟠 Occupé'; valueColor = '#b45309'; }
    else { valueText = '⚪ Disponible'; valueColor = '#047857'; }
    const onlineBtnBg = isOnline ? '#ef4444' : '#10b981';
    const onlineBtnText = isOnline ? 'Déconnexion' : 'Connexion';
    const busyBtnBg = isBusy ? '#3b82f6' : '#f59e0b';
    const busyBtnText = isBusy ? 'Disponible' : 'Occupé';
    const btnBase = 'flex:1;min-width:0;padding:7px 4px;color:white;border:none;border-radius:6px;font-weight:600;cursor:pointer;font-size:.72rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    let secondBtn;
    if (!isOnline) { secondBtn = ''; }
    else if (hasOrder) { secondBtn = `<button disabled style="${btnBase}background:#cbd5e1;cursor:not-allowed;">🔒 En course</button>`; }
    else { secondBtn = `<button onclick="window.toggleDriverBusyStatus()" style="${btnBase}background:${busyBtnBg};">${busyBtnText}</button>`; }
    const onlineBtnFlex = (!isOnline) ? 'flex:2;' : 'flex:1;';
    card.style.borderLeft = `4px solid ${accent}`;
    card.style.background = cardBg;
    card.style.overflow = 'hidden';
    card.innerHTML = `
      <div class="driver-stat-icon">🚗</div>
      <div class="driver-stat-content" style="min-width:0;flex:1;display:flex;flex-direction:column;gap:.3rem;overflow:hidden;">
        <div style="display:flex;align-items:center;gap:.4rem;">
          <span style="width:9px;height:9px;border-radius:50%;background:${dotColor};box-shadow:0 0 0 3px ${dotColor}33;flex-shrink:0;"></span>
          <div class="driver-stat-label" style="margin:0;">${isOnline ? 'EN LIGNE' : 'HORS LIGNE'}</div>
        </div>
        <div class="driver-stat-value" style="font-size:1.2rem;color:${valueColor};line-height:1.1;">${valueText}</div>
        <div style="display:flex;gap:.35rem;margin-top:.25rem;">
          <button onclick="window.toggleDriverOnlineStatus()" style="${btnBase}${onlineBtnFlex}background:${onlineBtnBg};">${onlineBtnText}</button>
          ${secondBtn}
        </div>
      </div>
    `;
  } catch (e) { console.error('❌ [DRIVER] renderDriverStatusCard:', e); }
};

// ==========================================
// 🟢🔴 NIVEAU 1 : ONLINE/OFFLINE TOGGLE
// ==========================================
window.toggleDriverOnlineStatus = async function () {
  const user = getCurrentUser();
  if (!user || user.role !== 'driver') return;

  const newStatus = !user.is_online;

  try {
    showToast(newStatus ? '🟢 Passage en ligne...' : '🔴 Passage hors ligne...');

    const { data: { user: authUser } } = await supabaseClient.auth.getUser();
    if (!authUser) throw new Error('Session expirée. Reconnectez-vous.');

    console.log('🔍 [DEBUG] Auth user ID:', authUser.id);
    console.log('🔍 [DEBUG] Local user ID:', user.id);

    const targetId = authUser.id;

    const { data, error } = await supabaseClient
      .from('profiles')
      .update({
        is_online: newStatus,
        is_available: newStatus,
        is_available_for_dispatch: newStatus,
        driver_state: 'active'
      })
      .eq('id', targetId)
      .select('id, is_online, is_available, is_available_for_dispatch, driver_state');

    if (error) { console.error('❌ [DRIVER] DB Error:', error); throw error; }
    console.log('✅ [DRIVER] Update result:', data);

    if (!data || data.length === 0) {
      console.warn('⚠️ [DRIVER] Profile row missing, creating it...');
      const { data: inserted, error: insertError } = await supabaseClient
        .from('profiles')
        .upsert({
          id: targetId, email: authUser.email, name: user.name || authUser.email, role: 'driver',
          is_online: newStatus, is_available: newStatus, is_available_for_dispatch: newStatus, driver_state: 'active'
        }, { onConflict: 'id' }).select();
      if (insertError) throw insertError;
      console.log('✅ [DRIVER] Profile created:', inserted);
    }

    user.is_online = newStatus;
    user.is_available = newStatus;
    user.is_available_for_dispatch = newStatus;
    user.driver_state = 'active';
    localStorage.setItem('currentUser', JSON.stringify(user));

    if (newStatus) { window.startDriverPositionTracking(); } else { window.stopDriverPositionTracking(); }

    showToast(newStatus ? '✅ En ligne' : '✅ Hors ligne');
    window.syncDriverBanner();
    window.loadDriverDashboard();
  } catch (e) {
    console.error('❌ [DRIVER] Error:', e);
    showToast('❌ ' + (e.message || 'Erreur inconnue'));
  }
};

// ==========================================
// ⚪🟠 NIVEAU 2 : ACTIVE/BUSY TOGGLE
// ==========================================
window.toggleDriverBusyStatus = async function () {
  const user = getCurrentUser();
  if (!user || user.role !== 'driver') return;
  if (!user.is_online) { showToast('⚠️ Vous devez être EN LIGNE pour changer votre état'); return; }
  if (user.current_order_id) { showToast('⚠️ Vous êtes automatiquement OCCUPÉ pendant une livraison'); return; }

  const newBusyState = user.driver_state !== 'busy';
  const newStateText = newBusyState ? 'busy' : 'active';

  try {
    const { data: { user: authUser } } = await supabaseClient.auth.getUser();
    if (!authUser) throw new Error('Session expirée.');

    const { data, error } = await supabaseClient
      .from('profiles')
      .update({ driver_state: newStateText, is_available_for_dispatch: !newBusyState, is_available: !newBusyState })
      .eq('id', authUser.id)
      .select('id, driver_state, is_available_for_dispatch, is_available');

    if (error) throw error;
    console.log('✅ [DRIVER] Busy state updated:', data);

    user.driver_state = newStateText;
    user.is_available_for_dispatch = !newBusyState;
    user.is_available = !newBusyState;
    localStorage.setItem('currentUser', JSON.stringify(user));

    showToast(newBusyState ? '🟠 Vous êtes OCCUPÉ' : '⚪ Vous êtes ACTIF');
    window.syncDriverBanner();
    window.loadDriverDashboard();
  } catch (e) {
    console.error('❌ [DRIVER] Error:', e);
    showToast('❌ ' + e.message);
  }
};

// ==========================================
// 🔄 UPDATE DRIVER STATE (SINGLE SOURCE OF TRUTH)
// ==========================================
window.updateDriverState = async function (newState, orderId = null) {
  const user = getCurrentUser();
  if (!user || user.role !== 'driver') return;
  try {
    const { data: { user: authUser } } = await supabaseClient.auth.getUser();
    if (!authUser) return;

    const finalState = (newState === 'active' && orderId) ? 'busy' : newState;

    await supabaseClient.from('profiles').update({
      driver_state: finalState,
      current_order_id: orderId,
      is_available_for_dispatch: finalState === 'active' && !orderId,
      is_available: finalState === 'active' && !orderId,
      is_online: true
    }).eq('id', authUser.id);

    user.driver_state = finalState;
    user.current_order_id = orderId;
    user.is_available_for_dispatch = finalState === 'active' && !orderId;
    user.is_available = finalState === 'active' && !orderId;
    user.is_online = true;
    localStorage.setItem('currentUser', JSON.stringify(user));

    window.syncDriverBanner();
  } catch (e) { console.error('❌ updateDriverState:', e); }
};

// ==========================================
// 🔄 AUTO-BUSY HELPER (called on dashboard load)
// ==========================================
window.autoSetBusyIfOnOrder = async function () {
  const user = getCurrentUser();
  if (!user?.id || !user.current_order_id) return;
  if (user.driver_state === 'busy') return;
  console.log('🔄 [DRIVER] Auto-setting busy (has active order)');
  await window.updateDriverState('busy', user.current_order_id);
};

async function loadDispatchSettings() {
  try { const { data } = await supabaseClient.from('app_settings').select('value').eq('key', 'driver_dispatch_timeout_seconds').maybeSingle(); if (data) window.dispatchTimeoutSeconds = parseInt(data.value) || 30; } catch (e) { }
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
  window.startDriverAutoRefresh();
}
function showDriverHistory() {
  window.stopDriverAutoRefresh();
  if (!getCurrentUser()?.id) return showToast('🔑 Connectez-vous.');
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const view = document.getElementById('view-driver'); if (view) { view.style.display = 'block'; view.classList.add('active'); }
  hideAllDriverSections(); const s = document.getElementById('driver-history-section'); if (s) s.style.display = 'block';
  window.loadDriverHistory(); window.setActiveNavItem('nav-driver', 1);
}
function showDriverOrderDetail(orderId) {
  window.stopDriverAutoRefresh();
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const view = document.getElementById('view-driver'); if (view) { view.style.display = 'block'; view.classList.add('active'); }
  hideAllDriverSections(); const s = document.getElementById('driver-order-detail-section'); if (s) s.style.display = 'block';
  window.setActiveNavItem('nav-driver', 2); window.renderDriverOrderDetail(orderId);
}
function showDriverEarnings() {
  window.stopDriverAutoRefresh();
  if (!getCurrentUser()?.id) return showToast('🔑 Connectez-vous.');
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
  const view = document.getElementById('view-driver'); if (view) { view.style.display = 'block'; view.classList.add('active'); }
  hideAllDriverSections(); const s = document.getElementById('driver-earnings-section'); if (s) s.style.display = 'block';
  window.loadDriverEarnings(); window.setActiveNavItem('nav-driver', 3);
}

// ==========================================
// 📊 DASHBOARD PRINCIPAL
// ==========================================
window.loadDriverDashboard = async function () {
  const user = getCurrentUser();
  if (!user?.id) return;

  // ✅ LIVE id — single source of truth
  let liveId = user.id;
  try {
    const { data: { user: authUser } } = await supabaseClient.auth.getUser();
    if (authUser?.id) {
      liveId = authUser.id;
      if (user.id !== liveId) { user.id = liveId; localStorage.setItem('currentUser', JSON.stringify(user)); }
    }
  } catch (e) { console.warn('⚠️ liveId:', e); }

  window.renderDriverStatusCard(user, 0, null); // instant paint

  try {
    try { await loadDispatchSettings(); } catch (e) { }
    try { if (typeof loadStoresFromDB === 'function') await loadStoresFromDB(true); } catch (e) { }
    await window.loadDriverEarningRate(); // ✅ load dynamic share %

    try {
      const { data: profileData, error: profileError } = await supabaseClient
        .from('profiles')
        .select('is_online, driver_state, current_order_id, current_lat, current_lng, is_available_for_dispatch')
        .eq('id', liveId).maybeSingle();
      if (profileError) console.warn('⚠️ Erreur lecture profil:', profileError);
      if (profileData) {
        user.is_online = profileData.is_online;
        user.driver_state = profileData.driver_state;
        user.current_order_id = profileData.current_order_id;
        user.is_available_for_dispatch = profileData.is_available_for_dispatch;
        if (profileData.current_lat && profileData.current_lng) window.updateDriverMapPosition(profileData.current_lat, profileData.current_lng);
      }
    } catch (e) { console.warn('⚠️ profil fetch:', e); }

    window.renderDriverStatusCard(user, 0, null);
    try { await window.autoSetBusyIfOnOrder(); } catch (e) { }

    let myOrders = [];
    try {
      const { data, error } = await supabaseClient.from('orders').select('*').eq('driver_id', liveId).order('created_at', { ascending: false });
      if (error) console.warn('⚠️ orders:', error); else myOrders = data || [];
    } catch (e) { console.warn('⚠️ orders fetch:', e); }

    let myQueueEntries = [];
    try {
      const { data, error } = await supabaseClient.from('driver_dispatch_queue')
        .select('order_id, status, offered_at, distance_km').eq('driver_id', liveId).in('status', ['pending', 'accepted']);
      if (error) console.warn('⚠️ queue:', error); else myQueueEntries = data || [];
    } catch (e) { console.warn('⚠️ queue fetch:', e); }

    const queuedOrderIds = myQueueEntries.map(q => q.order_id);
    let queuedOrdersRaw = []; let queueInfo = {};
    if (queuedOrderIds.length > 0) {
      try {
        const { data: orders } = await supabaseClient.from('orders').select('*').in('id', queuedOrderIds);
        if (orders) queuedOrdersRaw = orders;
        const { data: allQueueData } = await supabaseClient.from('driver_dispatch_queue')
          .select('order_id, driver_id, status, offered_at').in('order_id', queuedOrderIds).in('status', ['pending', 'accepted']).order('offered_at', { ascending: true });
        if (allQueueData) allQueueData.forEach(it => { (queueInfo[it.order_id] = queueInfo[it.order_id] || []).push(it); });
      } catch (e) { console.warn('⚠️ queued orders:', e); }
    }

    window.appData = window.appData || {};
    window.appData.orders = [...myOrders, ...queuedOrdersRaw]; window.orders = window.appData.orders;

    // UI statut deux niveaux
    const statusContainer = document.getElementById('driver-status-container');
    if (statusContainer) {
      const isOnline = user.is_online === true;
      const hasActiveOrder = !!user.current_order_id;
      const effectiveState = hasActiveOrder ? 'busy' : (user.driver_state || 'active');
      const isBusy = effectiveState === 'busy';
      statusContainer.innerHTML = `
        <div style="background:white; padding:1.25rem; border-radius:12px; box-shadow:0 2px 8px rgba(0,0,0,0.08); margin-bottom:1rem;">
          <h3 style="margin:0 0 1rem 0; color:#0a1929; font-size:1.05rem; font-weight:700;">🚗 Votre statut</h3>
          <div style="margin-bottom:0.75rem; padding:1rem; background:${isOnline ? '#f0fdf4' : '#fef2f2'}; border-radius:8px; border:2px solid ${isOnline ? '#10b981' : '#ef4444'};">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap;">
              <div style="flex:1; min-width:150px;">
                <div style="font-weight:700; color:#0a1929; font-size:1rem;">${isOnline ? '🟢 EN LIGNE' : '🔴 HORS LIGNE'}</div>
                <div style="font-size:0.85rem; color:#6b7280; margin-top:0.25rem;">${isOnline ? 'Prêt à recevoir des commandes' : 'Vous ne recevez rien'}</div>
              </div>
              <button onclick="window.toggleDriverOnlineStatus()" style="padding:8px 16px; background:${isOnline ? '#ef4444' : '#10b981'}; color:white; border:none; border-radius:6px; font-weight:600; cursor:pointer; font-size:0.9rem;">${isOnline ? 'Se déconnecter' : 'Se connecter'}</button>
            </div>
          </div>
          ${isOnline ? `
            <div style="padding:1rem; background:${isBusy ? '#fffbeb' : '#eff6ff'}; border-radius:8px; border:2px solid ${isBusy ? '#f59e0b' : '#3b82f6'};">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap;">
                <div style="flex:1; min-width:150px;">
                  <div style="font-weight:700; color:#0a1929; font-size:1rem;">${isBusy ? '🟠 OCCUPÉ' : '⚪ ACTIF'}</div>
                  <div style="font-size:0.85rem; color:#6b7280; margin-top:0.25rem;">${isBusy ? (hasActiveOrder ? '🔒 En cours de livraison' : 'Manuellement occupé') : 'Disponible pour de nouvelles commandes'}</div>
                  ${hasActiveOrder ? `<div style="font-size:0.8rem; color:#6b7280; margin-top:0.4rem;">📦 Commande : #${String(user.current_order_id).slice(0, 8).toUpperCase()}</div>` : ''}
                </div>
                ${!hasActiveOrder ? `<button onclick="window.toggleDriverBusyStatus()" style="padding:8px 16px; background:${isBusy ? '#3b82f6' : '#f59e0b'}; color:white; border:none; border-radius:6px; font-weight:600; cursor:pointer; font-size:0.9rem;">${isBusy ? 'Devenir disponible' : 'Marquer occupé'}</button>` : `<span style="padding:8px 16px; background:#f59e0b; color:white; border-radius:6px; font-weight:600; font-size:0.9rem;">🔒 En course</span>`}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    const nameEl = document.getElementById('dashboard-driver-name') || document.getElementById('driver-name'); if (nameEl) nameEl.textContent = user.name || 'Livreur';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const todayDelivered = myOrders.filter(o => new Date(o.created_at) >= today && ['delivered', 'completed'].includes(o.status));
    const todayEarnings = todayDelivered.reduce((s, o) => s + (parseFloat(o.delivery_fee) || 0), 0);
    const totalDelivered = myOrders.filter(o => ['delivered', 'completed'].includes(o.status)).length;
    const elDeliveries = document.getElementById('d-deliveries'); if (elDeliveries) elDeliveries.textContent = todayDelivered.length;
    const elEarnings = document.getElementById('d-earnings'); if (elEarnings) elEarnings.textContent = `${todayEarnings.toFixed(2)} $`;
    const elTotal = document.getElementById('d-total'); if (elTotal) elTotal.textContent = totalDelivered;

    const TERMINAL = ['delivered', 'completed', 'cancelled'];
    const availableOrders = queuedOrdersRaw.filter(o => {
      if (TERMINAL.includes(o.status)) return false;
      const info = window.getDriverQueueInfo(o.id, queueInfo[o.id] || []);
      return info.status === 'pending';
    });
    const ready = myOrders.filter(o => !TERMINAL.includes(o.status) && ['driver_assigned', 'ready_for_pickup', 'confirmed', 'preparing', 'in_progress', 'searching_driver', 'pending'].includes(o.status));
    const active = myOrders.filter(o => ['picked_up', 'driver_to_client', 'delivering'].includes(o.status));

    let bestPosition = null;
    availableOrders.forEach(o => { const info = window.getDriverQueueInfo(o.id, queueInfo[o.id] || []); if (info.position > 0 && (bestPosition === null || info.position < bestPosition)) bestPosition = info.position; });

    window.renderDriverStatusCard(user, availableOrders.length, bestPosition);
    if (typeof window.renderUnifiedCommandCenter === 'function') window.renderUnifiedCommandCenter(availableOrders, ready, active, queueInfo);
    try { window.syncDriverBanner(); } catch (e) { }
    try { window.updateActiveRoute(); } catch (e) { }
  } catch (error) {
    console.error('❌ dashboard:', error);
    window.renderDriverStatusCard(getCurrentUser(), 0, null);
    showToast('❌ Erreur de chargement');
  }
};

// ==========================================
// 🟢 QUEUE LOGIC
// ==========================================
window.getDriverQueueInfo = function (orderId, queue) {
  const user = getCurrentUser(); if (!user?.id) return { position: 0, isActive: false, status: 'unknown' };
  const activeOffers = queue.filter(i => i.status !== 'expired');
  const myOffer = activeOffers.find(i => i.driver_id === user.id);
  if (!myOffer) return { position: 0, isActive: false, status: 'not_in_queue' };
  if (myOffer.status === 'accepted') return { position: 1, isActive: true, status: 'accepted', offeredAt: myOffer.offered_at };
  if (myOffer.status === 'pending') {
    const pendingOffers = activeOffers.filter(o => o.status === 'pending').sort((a, b) => new Date(a.offered_at) - new Date(b.offered_at));
    const firstPending = pendingOffers[0]; const isActive = firstPending && firstPending.driver_id === user.id;
    const position = pendingOffers.findIndex(o => o.driver_id === user.id) + 1;
    return { position: position > 0 ? position : pendingOffers.length, isActive, status: 'pending', offeredAt: isActive ? myOffer.offered_at : null };
  }
  return { position: 0, isActive: false, status: myOffer.status };
};

window.renderAvailableOrders = function (orders, queueInfo = {}) {
  const container = document.getElementById('driver-available-orders'); if (!container) return;
  const countEl = document.getElementById('available-count'); if (countEl) countEl.textContent = orders.length;
  Object.keys(window.activeOfferTimers).forEach(k => { clearInterval(window.activeOfferTimers[k]); delete window.activeOfferTimers[k]; });
  if (orders.length === 0) { container.innerHTML = `<div class="driver-empty-state"><div class="driver-empty-icon">📡</div><h3>Aucune offre en attente</h3><p>Vous ne verrez ici que les commandes qui vous sont proposées.</p><button class="btn btn-primary" onclick="window.loadDriverDashboard()" style="margin-top:1rem;">🔄 Actualiser</button></div>`; return; }
  container.innerHTML = orders.map(o => window.renderAvailableOrderCard(o, queueInfo[o.id] || [])).join('');
  orders.forEach(o => { const info = window.getDriverQueueInfo(o.id, queueInfo[o.id] || []); if (info.isActive && info.offeredAt) window.startCountdownTimer(o.id, info.offeredAt); });
};

window.startCountdownTimer = function (orderId, offeredAt) {
  const offeredTime = new Date(offeredAt).getTime(); const timeoutMs = window.dispatchTimeoutSeconds * 1000;
  if (window.activeOfferTimers[orderId]) clearInterval(window.activeOfferTimers[orderId]);
  const tick = () => { const remaining = Math.max(0, Math.floor((timeoutMs - (Date.now() - offeredTime)) / 1000)); const el = document.getElementById(`countdown-${orderId}`); if (el) { el.textContent = remaining; if (remaining <= 10) { el.style.color = '#ef4444'; el.style.fontWeight = 'bold'; } } if (remaining <= 0) { clearInterval(window.activeOfferTimers[orderId]); delete window.activeOfferTimers[orderId]; window.autoDeclineOrder(orderId); } };
  tick(); window.activeOfferTimers[orderId] = setInterval(tick, 1000);
};
window.autoDeclineOrder = async function (orderId) { await window.declineAvailableOrder(orderId, true); };

window.renderAvailableOrderCard = function (order, queue = []) {
  const store = getStores().find(s => String(s.id) === String(order.store_id));
  const storeName = store?.name || order.store_name || 'Commerce';
  const itemsCount = (order.items || []).reduce((s, i) => s + (parseInt(i.qty) || 1), 0);
  const orderNum = order.order_number || String(order.id).slice(0, 8).toUpperCase();
  const info = window.getDriverQueueInfo(order.id, queue);
  const distance = parseFloat(order.delivery_distance_km) || 0;
  const gain = window._driverGain(order); // ✅ share only

  let positionText = '', actionsHTML = '', cardStyle = '';
  if (info.isActive && info.status === 'pending') { positionText = '🔔 <strong>C\'est à votre tour !</strong>'; cardStyle = 'border-left:4px solid #10b981;'; actionsHTML = `<button class="btn btn-accept" onclick="window.acceptDriverOrder('${order.id}')" style="flex:1;">✅ Accepter (<span id="countdown-${order.id}">${window.dispatchTimeoutSeconds}</span>s)</button><button class="btn btn-decline" onclick="window.declineAvailableOrder('${order.id}')" style="flex:1;">❌ Refuser</button>`; }
  else if (info.status === 'pending' && !info.isActive) { positionText = `⏳ Position <strong>#${info.position}</strong> dans la file`; cardStyle = 'border-left:4px solid #f59e0b;'; actionsHTML = `<button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')" style="flex:1;">👁️ Voir détails</button>`; }
  else if (info.status === 'accepted') { positionText = '✅ Offre acceptée'; cardStyle = 'border-left:4px solid #10b981;'; actionsHTML = `<button class="btn btn-primary" onclick="window.loadDriverDashboard()" style="flex:1;">📦 Voir mes commandes</button>`; }
  else if (info.status === 'declined') { positionText = '❌ Vous avez refusé cette offre'; cardStyle = 'border-left:4px solid #ef4444;opacity:0.7;'; actionsHTML = `<button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')" style="flex:1;">👁️ Voir détails</button>`; }
  else { positionText = '📡 En attente d\'assignation'; actionsHTML = `<button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')" style="flex:1;">👁️ Voir détails</button>`; }
  return `<div class="available-order-card" data-order-id="${order.id}" style="${cardStyle}">
    <div class="available-order-header"><div><h4 class="available-order-title">Commande #${orderNum}</h4><p class="available-order-store">${storeName}</p><p class="available-order-position">${positionText}</p></div><div class="available-order-earnings">+ ${gain.toFixed(2)} $</div></div>
    <div class="available-order-details">
      <div class="available-order-detail"><span class="icon">📦</span><span><strong>${itemsCount}</strong> articles</span></div>
      <div class="available-order-detail"><span class="icon">🛣️</span><span><strong>${distance.toFixed(1)} km</strong> (itinéraire)</span></div>
      <div class="available-order-detail"><span class="icon">💰</span><span>Total: <strong>${(order.total || 0).toFixed(2)} $</strong></span></div>
    </div>
    <div class="available-order-actions">${actionsHTML}</div></div>`;
};

window.acceptDriverOrder = async function (orderId) {
  if (!confirm('Accepter cette commande ?')) return;
  try {
    showToast('⏳ Acceptation...'); if (window.activeOfferTimers[orderId]) { clearInterval(window.activeOfferTimers[orderId]); delete window.activeOfferTimers[orderId]; }

    const { data: { user: authUser } } = await supabaseClient.auth.getUser();
    if (!authUser) throw new Error('Session expirée.');
    const liveId = authUser.id;

    const { error: qErr } = await supabaseClient.from('driver_dispatch_queue')
      .update({ status: 'accepted', responded_at: new Date().toISOString() })
      .eq('order_id', orderId).eq('driver_id', liveId).eq('status', 'pending');
    if (qErr) throw qErr;

    const { data: cur } = await supabaseClient.from('orders').select('status_history').eq('id', orderId).maybeSingle();
    let hist = Array.isArray(cur?.status_history) ? cur.status_history : [];
    hist.push({ status: 'driver_assigned', time: new Date().toISOString(), note: 'Acceptée par le livreur' });
    const { error } = await supabaseClient.from('orders')
      .update({ driver_id: liveId, status: 'driver_assigned', status_history: hist }).eq('id', orderId);
    if (error) throw error;

    await window.updateDriverState('busy', orderId);
    window.syncDriverBanner();
    showToast('✅ Commande acceptée !');
    await window.loadDriverDashboard();
  } catch (e) { console.error('❌ accept:', e); showToast('❌ ' + (e.message || 'Erreur')); }
};

window.declineAvailableOrder = async function (orderId, isAuto = false) {
  showToast(isAuto ? '⏰ Expiration auto' : '⏳ Refus...');
  try {
    const { data: { user: authUser } } = await supabaseClient.auth.getUser();
    if (!authUser) throw new Error('Session expirée.');
    const liveId = authUser.id;

    await supabaseClient.from('driver_dispatch_queue')
      .update({ status: 'declined', responded_at: new Date().toISOString() })
      .eq('order_id', orderId).eq('driver_id', liveId).eq('status', 'pending');
    if (window.activeOfferTimers[orderId]) { clearInterval(window.activeOfferTimers[orderId]); delete window.activeOfferTimers[orderId]; }
    await callEdgeFunction('dispatch-next-driver', { order_id: orderId, declined_driver_id: liveId });
    if (!isAuto) showToast('📭 Refusée → prochain livreur');
    await window.loadDriverDashboard();
  } catch (e) { console.error('❌ decline:', e); showToast('❌ ' + (e.message || 'Erreur')); }
};

// ==========================================
// 🟡 PRÊTES & 🔵 EN COURS
// ==========================================
window.renderReadyOrders = function (orders) {
  const container = document.getElementById('driver-ready-orders'); if (!container) return;
  const countEl = document.getElementById('ready-count'); if (countEl) countEl.textContent = orders.length;
  if (orders.length === 0) { container.innerHTML = `<div class="driver-empty-state"><div class="driver-empty-icon">⏳</div><h3>Aucune commande prête</h3></div>`; return; }
  container.innerHTML = orders.map(o => window.renderReadyOrderCard(o)).join('');
};

window.renderReadyOrderCard = function (order) {
  const store = getStores().find(s => String(s.id) === String(order.store_id));
  const orderNum = order.order_number || String(order.id).slice(0, 8).toUpperCase();
  const isReady = order.status === 'ready_for_pickup';
  const sm = getDriverStatusMeta(order.status);
  const distance = parseFloat(order.delivery_distance_km) || 0;
  const gain = window._driverGain(order); // ✅ share only
  return `<div class="ready-order-card" data-order-id="${order.id}">
    <div class="ready-order-header"><div><h4 class="ready-order-title">Commande #${orderNum}</h4><p class="ready-order-store">${store?.name || order.store_name}</p></div><span class="ready-order-badge" style="background:${sm.color};color:white;">${sm.label}</span></div>
    <div class="ready-order-details">
      <div class="ready-order-detail"><span class="icon">📍</span><span>${store?.address || order.store_address}</span></div>
      <div class="ready-order-detail"><span class="icon">🛣️</span><span><strong>${distance.toFixed(1)} km</strong> (itinéraire)</span></div>
      <div class="ready-order-detail"><span class="icon">💰</span><span>Gains: <strong>${gain.toFixed(2)} $</strong></span></div>
    </div>
    <div class="ready-order-actions"><button class="btn btn-navigate" onclick="window.navigateDriverToStore('${order.id}')">🧭 Naviguer</button>${isReady ? `<button class="btn btn-pickup" onclick="window.pickupDriverOrder('${order.id}')">📦 Récupérer</button>` : `<span style="color:#6b7280;font-size:0.9rem;">⏳ En attente préparation</span>`}<button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')">👁️ Détails</button></div></div>`;
};

window.pickupDriverOrder = async function (orderId) {
  if (!confirm('Confirmer la récupération ?')) return;
  try {
    const { data: cur } = await supabaseClient.from('orders').select('status_history').eq('id', orderId).maybeSingle(); let hist = Array.isArray(cur?.status_history) ? cur.status_history : []; hist.push({ status: 'picked_up', time: new Date().toISOString(), note: 'Récupérée' });
    await supabaseClient.from('orders').update({ status: 'picked_up', status_history: hist }).eq('id', orderId); showToast('✅ Récupérée !'); window.loadDriverDashboard();
  } catch (e) { showToast('❌ ' + e.message); }
};

window.navigateDriverToStore = function (orderId) {
  const order = getOrders().find(o => String(o.id) === String(orderId)); const store = getStores().find(s => String(s.id) === String(order.store_id)); const address = store?.address || order?.store_address; if (address) window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`, '_blank');
};

window.renderActiveOrders = function (orders) {
  const container = document.getElementById('driver-active-orders'); if (!container) return;
  if (orders.length === 0) { container.innerHTML = `<div class="driver-empty-state"><div class="driver-empty-icon">🚗</div><h3>Aucune livraison en cours</h3></div>`; return; }
  container.innerHTML = orders.map(o => window.renderActiveOrderCard(o)).join('');
};

window.renderActiveOrderCard = function (order) {
  const orderNum = order.order_number || String(order.id).slice(0, 8).toUpperCase();
  const sm = getDriverStatusMeta(order.status);
  const distance = parseFloat(order.delivery_distance_km) || 0;
  const gain = window._driverGain(order); // ✅ share only
  return `<div class="active-delivery-card" data-order-id="${order.id}">
    <div class="active-delivery-header"><h3 class="active-delivery-title">Commande #${orderNum}</h3><span class="active-delivery-status" style="background:${sm.color};color:white;">${sm.label}</span></div>
    <div class="active-delivery-customer">
      <div class="active-delivery-customer-info"><span class="icon">👤</span><strong>${order.client_name || 'Client'}</strong></div>
      <div class="active-delivery-customer-info"><span class="icon">📍</span><span>${order.client_address || 'Adresse non fournie'}</span></div>
      <div class="active-delivery-customer-info"><span class="icon">📞</span><a href="tel:${order.client_phone}">${order.client_phone || 'Non spécifié'}</a></div>
      <div class="active-delivery-customer-info"><span class="icon">🛣️</span><span><strong>${distance.toFixed(1)} km</strong> (itinéraire)</span></div>
      <div class="active-delivery-customer-info"><span class="icon">💰</span><span>Gains: <strong>${gain.toFixed(2)} $</strong></span></div>
    </div>
    <div class="active-delivery-actions">
      <button class="btn btn-navigate" onclick="window.navigateDriverToClient('${order.id}')">🧭 Naviguer</button>
      <button class="btn btn-delivered" onclick="window.deliverDriverOrder('${order.id}')">✅ Marquer livrée</button>
      <button class="btn btn-details" onclick="showDriverOrderDetail('${order.id}')">👁️ Détails</button>
    </div></div>`;
};

window.navigateDriverToClient = function (orderId) { const order = getOrders().find(o => String(o.id) === String(orderId)); if (order?.client_address) window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.client_address)}`, '_blank'); };

window.deliverDriverOrder = async function (orderId) {
  if (!confirm('Confirmer la livraison ?')) return;
  try {
    showToast('⏳ Livraison...'); const { data: cur } = await supabaseClient.from('orders').select('status_history').eq('id', orderId).maybeSingle(); let hist = Array.isArray(cur?.status_history) ? cur.status_history : []; hist.push({ status: 'delivered', time: new Date().toISOString(), note: 'Livrée au client' });
    const { error } = await supabaseClient.from('orders').update({ status: 'delivered', status_history: hist }).eq('id', orderId); if (error) throw error; await window.updateDriverState('active', null); showToast('✅ Livrée !'); window.loadDriverDashboard();
  } catch (e) { console.error(e); showToast('❌ ' + e.message); }
};

// ==========================================
// 📋 DÉTAIL COMMANDE (async with full breakdown)
// ==========================================
window.renderDriverOrderDetail = async function (orderId) {
  const order = getOrders().find(o => String(o.id) === String(orderId)); if (!order) return showDriverDashboard();
  const container = document.getElementById('driver-order-detail-content'); const store = getStores().find(s => String(s.id) === String(order.store_id)); const items = order.items || []; const date = new Date(order.created_at).toLocaleString('fr-CA'); const sm = getDriverStatusMeta(order.status);

  const earning = await window.getDriverEarningsForOrder(order);

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:1.5rem;"><div class="page-header-info"><h2 class="page-title">Commande #${order.order_number || String(order.id).slice(0, 8).toUpperCase()}</h2><p class="page-subtitle">${date}</p></div>
    <span class="badge" style="background:${sm.color};color:white;padding:6px 14px;border-radius:20px;font-weight:bold;">${sm.label}</span></div>
    <div class="page-body" style="margin-bottom:1.5rem;"><h3>🏪 Commerce</h3><div style="background:#f9fafb;padding:1rem;border-radius:8px;"><strong>${store?.name || order.store_name}</strong><br>${store?.address || order.store_address}<br>📞 ${store?.phone || 'N/A'}</div></div>
    <div class="page-body" style="margin-bottom:1.5rem;"><h3>👤 Client</h3><div style="background:#eff6ff;padding:1rem;border-radius:8px;"><strong>${order.client_name}</strong><br>${order.client_address}<br>📞 ${order.client_phone}</div></div>
    <div class="page-body" style="margin-bottom:1.5rem;"><h3>🛒 Articles (${items.length})</h3>${items.map(item => `<div style="display:flex;align-items:center;gap:1rem;padding:0.8rem;border-bottom:1px solid #eee;"><div style="font-size:2rem;">${item.icon || '📦'}</div><div style="flex:1;"><strong>${item.name || 'Produit'}</strong><br><span style="color:#666;font-size:0.85rem;">Qté: ${item.qty || 1} × ${(item.price || 0).toFixed(2)}$</span>${item.remarque ? `<br><em style="color:#92400e;font-size:0.85rem;">💬 ${item.remarque}</em>` : ''}</div><strong>${((item.price || 0) * (item.qty || 1)).toFixed(2)} $</strong></div>`).join('') || '<p style="color:#6b7280;">Aucun article</p>'}</div>
    <div class="page-body" style="margin-bottom:1.5rem;">
      <h3>🛣️ Itinéraire & Rémunération</h3>
      <div style="background:#f0fdf4;padding:1.25rem;border-radius:8px;border-left:4px solid #10b981;">
        <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px dashed #d1fae5;"><span>📍 Distance (itinéraire)</span><strong>${earning.distance.toFixed(1)} km</strong></div>
        <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px dashed #d1fae5;"><span>💵 Frais de base</span><span>${earning.baseFee.toFixed(2)} $</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px dashed #d1fae5;"><span>🛣️ Distance (${earning.distance.toFixed(1)} km × ${earning.perKm.toFixed(2)} $/km)</span><span>${earning.distanceFee.toFixed(2)} $</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px dashed #d1fae5;font-weight:600;"><span>💰 Frais de livraison facturés</span><span>${earning.gross.toFixed(2)} $</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px dashed #d1fae5;color:#3b82f6;"><span>🧮 Part du livreur (${earning.sharePct} %)</span><span>${earning.total.toFixed(2)} $</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.75rem 0;margin-top:0.5rem;font-size:1.3rem;font-weight:bold;color:#10b981;"><span>VOS GAINS</span><span>${earning.total.toFixed(2)} $</span></div>
      </div>
    </div>
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;"><button class="btn btn-primary" style="flex:1;" onclick="window.navigateDriverToClient('${order.id}')">🧭 Naviguer</button>${['picked_up', 'driver_to_client', 'delivering'].includes(order.status) ? `<button class="btn btn-success" style="flex:1;" onclick="window.deliverDriverOrder('${order.id}')">✅ Marquer livrée</button>` : ''}</div>`;
};

// ==========================================
// 📜 HISTORIQUE
// ==========================================
window.loadDriverHistory = async function () {
  const container = document.getElementById('driver-history-list'); if (!container) return;
  container.innerHTML = `<div class="driver-empty-state"><div class="driver-empty-icon">⏳</div><h3>Chargement...</h3></div>`;
  try {
    const { data: orders, error } = await supabaseClient.from('orders').select('*').eq('driver_id', getCurrentUser().id).in('status', ['delivered', 'completed', 'cancelled']).order('created_at', { ascending: false }); if (error) throw error; window.currentDriverHistory = orders || [];
    const totalDelivered = window.currentDriverHistory.filter(o => ['delivered', 'completed'].includes(o.status)).length; const totalEarnings = window.currentDriverHistory.filter(o => ['delivered', 'completed'].includes(o.status)).reduce((s, o) => s + (parseFloat(o.delivery_fee) || 0), 0);
    const el1 = document.getElementById('d-history-total'); if (el1) el1.textContent = totalDelivered; const el2 = document.getElementById('d-history-earnings'); if (el2) el2.textContent = `${totalEarnings.toFixed(2)} $`;
    window.updateDriverHistoryCounts(); window.applyDriverHistoryFilter();
  } catch (e) { container.innerHTML = `<div class="driver-empty-state"><div class="driver-empty-icon">❌</div><h3>Erreur</h3><p>${e.message}</p></div>`; }
};
window.updateDriverHistoryCounts = function () { const counts = { all: window.currentDriverHistory.length, delivered: window.currentDriverHistory.filter(o => ['delivered', 'completed'].includes(o.status)).length, cancelled: window.currentDriverHistory.filter(o => o.status === 'cancelled').length }; Object.entries({ 'history-count-all': counts.all, 'history-count-delivered': counts.delivered, 'history-count-cancelled': counts.cancelled }).forEach(([id, c]) => { const el = document.getElementById(id); if (el) el.textContent = c; }); };
window.applyDriverHistoryFilter = function () {
  const container = document.getElementById('driver-history-list'); if (!container) return; const term = (document.getElementById('history-search')?.value || '').toLowerCase().trim();
  let filtered = window.currentDriverFilter === 'all' ? window.currentDriverHistory : window.currentDriverHistory.filter(o => o.status === window.currentDriverFilter);
  if (term) filtered = filtered.filter(o => String(o.order_number || o.id).toLowerCase().includes(term) || String(o.store_name || '').toLowerCase().includes(term));
  if (filtered.length === 0) { container.innerHTML = `<div class="driver-empty-state"><div class="driver-empty-icon">📭</div><h3>Aucun résultat</h3></div>`; }
  else { container.innerHTML = filtered.map(o => { const d = ['delivered', 'completed'].includes(o.status); return `<div class="history-order-card" onclick="showDriverOrderDetail('${o.id}')"><div class="history-order-info"><h4 class="history-order-title">Commande #${o.order_number || String(o.id).slice(0, 8).toUpperCase()}</h4><p class="history-order-meta">${o.store_name || 'Commerce'} • ${new Date(o.created_at).toLocaleDateString('fr-CA')}</p></div><span class="history-order-status ${d ? 'delivered' : 'cancelled'}">${d ? '✅ Livrée' : '❌ Annulée'}</span><div class="history-order-earnings">+ ${(o.delivery_fee || 0).toFixed(2)} $</div></div>`; }).join(''); }
};
window.filterDriverHistory = function (f) { window.currentDriverFilter = f; document.querySelectorAll('#history-tabs .history-tab').forEach(t => t.classList.toggle('active', t.getAttribute('data-filter') === f)); window.applyDriverHistoryFilter(); };
window.searchDriverHistory = function () { window.applyDriverHistoryFilter(); };
window.resetDriverHistoryFilters = function () { window.filterDriverHistory('all'); const s = document.getElementById('history-search'); if (s) s.value = ''; };
window.exportDriverHistory = function () { if (!window.currentDriverHistory.length) return showToast('⚠️ Rien à exporter'); const h = ['Numéro', 'Date', 'Commerce', 'Total', 'Statut']; const r = window.currentDriverHistory.map(o => [o.order_number || String(o.id).slice(0, 8), new Date(o.created_at).toLocaleDateString('fr-CA'), `"${(o.store_name || '').replace(/"/g, '""')}"`, (o.total || 0).toFixed(2), o.status].join(',')); const b = new Blob(['\uFEFF' + [h.join(','), ...r].join('\n')], { type: 'text/csv;charset=utf-8;' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `historique_${new Date().toISOString().split('T')[0]}.csv`; a.click(); showToast(`📥 ${window.currentDriverHistory.length} exportées`); };

// ==========================================
// 💰 GAINS
// ==========================================
window.loadDriverEarnings = async function () {
  const container = document.getElementById('driver-earnings-content'); if (!container) return; container.innerHTML = '<div style="text-align:center;padding:2rem;">⏳ Chargement...</div>';
  try {
    const user = getCurrentUser();
    await window.loadDriverSharePct();
    const [{ data: earnings }, { data: payouts }, { data: settings }] = await Promise.all([supabaseClient.from('driver_earnings').select('*').eq('driver_id', user.id).order('created_at', { ascending: false }), supabaseClient.from('payouts').select('*').eq('driver_id', user.id).order('payout_date', { ascending: false }), supabaseClient.from('earnings_settings').select('*').eq('is_active', true).maybeSingle()]);
    const pending = (earnings || []).filter(e => e.status === 'pending'); const paid = (earnings || []).filter(e => e.status === 'paid'); const pAmt = pending.reduce((s, e) => s + parseFloat(e.total_earning || 0), 0); const paAmt = paid.reduce((s, e) => s + parseFloat(e.total_earning || 0), 0); const yr = new Date().getFullYear(); const ytd = paid.filter(e => new Date(e.created_at).getFullYear() === yr).reduce((s, e) => s + parseFloat(e.total_earning || 0), 0); const tax = ytd * 0.25;
    const rate = window.getDriverEarningRate();
    const pct = Math.round(rate * 100);
    container.innerHTML = `<div style="display:grid;gap:1.5rem;"><div style="background:#f0f9ff;padding:1.5rem;border-radius:12px;border-left:4px solid #3b82f6;"><h3 style="margin:0 0 1rem 0;">💰 Formule de rémunération</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1rem;font-size:0.9rem;"><div><strong>Base:</strong> ${settings?.base_fee || 7.00}$</div><div><strong>/km:</strong> ${settings?.per_km_fee || 1.00}$</div><div><strong>Min:</strong> ${settings?.min_order_fee || 5.00}$</div><div><strong>Max:</strong> ${settings?.max_order_fee || 50.00}$</div><div><strong>Bonus:</strong> ${settings?.bonus_amount || 5.00}$ après ${settings?.bonus_threshold_orders || 10} courses</div><div><strong>Part livreur:</strong> ${pct} %</div></div></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:1rem;"><div style="background:white;padding:1.5rem;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1);"><div style="color:#6b7280;font-size:0.9rem;">En attente</div><div style="font-size:2rem;font-weight:bold;color:#f59e0b;">${pAmt.toFixed(2)} $</div></div><div style="background:white;padding:1.5rem;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1);"><div style="color:#6b7280;font-size:0.9rem;">Total payé</div><div style="font-size:2rem;font-weight:bold;color:#10b981;">${paAmt.toFixed(2)} $</div></div><div style="background:white;padding:1.5rem;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1);"><div style="color:#6b7280;font-size:0.9rem;">Revenu annuel</div><div style="font-size:2rem;font-weight:bold;color:#3b82f6;">${ytd.toFixed(2)} $</div></div><div style="background:white;padding:1.5rem;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,0.1);"><div style="color:#6b7280;font-size:0.9rem;">Net estimé</div><div style="font-size:2rem;font-weight:bold;color:#8b5cf6;">${(ytd - tax).toFixed(2)} $</div></div></div></div>`;
  } catch (e) { container.innerHTML = `<div style="color:red;text-align:center;padding:2rem;">❌ ${e.message}</div>`; }
};

// ==========================================
// 🎯 UNIFIED COMMAND CENTER (Dashboard)
// ==========================================
window.renderUnifiedCommandCenter = function (available, ready, active, queueInfo = {}) {
  const container = document.getElementById('driver-command-center');
  if (!container) {
    console.warn('⚠️ [DRIVER] #driver-command-center not found. Using legacy split view.');
    window.renderAvailableOrders(available, queueInfo);
    window.renderReadyOrders(ready);
    window.renderActiveOrders(active);
    return;
  }

  Object.keys(window.activeOfferTimers).forEach(k => { clearInterval(window.activeOfferTimers[k]); delete window.activeOfferTimers[k]; });

  let html = '';

  if (available && available.length > 0) {
    html += `<div style="margin-bottom: 2rem;">
      <h3 style="font-size: 1.1rem; font-weight: 700; color: #0a1929; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
        🔔 Offres de livraison <span style="background: #f59e0b; color: white; padding: 2px 8px; border-radius: 12px; font-size: 0.8rem;">${available.length}</span>
      </h3>
      <div style="display: grid; gap: 1rem;">
        ${available.map(o => window.renderAvailableOrderCard(o, queueInfo[o.id] || [])).join('')}
      </div>
    </div>`;
    available.forEach(o => { const info = window.getDriverQueueInfo(o.id, queueInfo[o.id] || []); if (info.isActive && info.offeredAt) window.startCountdownTimer(o.id, info.offeredAt); });
  } else {
    html += `<div style="margin-bottom: 2rem; padding: 1.5rem; background: #f8fafc; border-radius: 12px; text-align: center; border: 1px dashed #cbd5e1;">
      <div style="font-size: 2rem; margin-bottom: 0.5rem;">📡</div>
      <h4 style="margin: 0 0 0.25rem 0; color: #475569;">Aucune offre en attente</h4>
      <p style="margin: 0; color: #94a3b8; font-size: 0.9rem;">Les nouvelles commandes proposées apparaîtront ici.</p>
    </div>`;
  }

  if (active && active.length > 0) {
    html += `<div style="margin-bottom: 2rem;">
      <h3 style="font-size: 1.1rem; font-weight: 700; color: #0a1929; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
        🚚 Livraisons en cours <span style="background: #10b981; color: white; padding: 2px 8px; border-radius: 12px; font-size: 0.8rem;">${active.length}</span>
      </h3>
      <div style="display: grid; gap: 1rem;">
        ${active.map(o => window.renderActiveOrderCard(o)).join('')}
      </div>
    </div>`;
  }

  if (ready && ready.length > 0) {
    html += `<div style="margin-bottom: 2rem;">
      <h3 style="font-size: 1.1rem; font-weight: 700; color: #0a1929; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
        🏪 Prêtes à récupérer <span style="background: #3b82f6; color: white; padding: 2px 8px; border-radius: 12px; font-size: 0.8rem;">${ready.length}</span>
      </h3>
      <div style="display: grid; gap: 1rem;">
        ${ready.map(o => window.renderReadyOrderCard(o)).join('')}
      </div>
    </div>`;
  }

  if (!available?.length && !active?.length && !ready?.length) {
    html += `<div style="padding: 3rem 1rem; text-align: center; color: #64748b;">
      <div style="font-size: 3rem; margin-bottom: 1rem;">🍃</div>
      <h3 style="margin: 0 0 0.5rem 0; color: #0a1929;">Tout est calme</h3>
      <p style="margin: 0;">Aucune commande active. Reposez-vous ou mettez-vous hors ligne.</p>
    </div>`;
  }

  container.innerHTML = html;
};

// ==========================================
// 🔔 REALTIME
// ==========================================
window.initDriverDispatchListener = function () { const user = getCurrentUser(); if (!user || user.role !== 'driver' || !user.id) return; if (window.dispatchChannel) supabaseClient.removeChannel(window.dispatchChannel); window.dispatchChannel = supabaseClient.channel('driver-dispatch-' + user.id).on('postgres_changes', { event: '*', schema: 'public', table: 'driver_dispatch_queue', filter: `driver_id=eq.${user.id}` }, () => { console.log('🔔 [DRIVER] file → refresh'); window.loadDriverDashboard(); }).subscribe(); };

document.addEventListener('app:ready', () => { console.log('🚗 [DRIVER] Module prêt'); window.initDriverDispatchListener(); });

// ==========================================
// 🚀 EXPOSITION GLOBALE
// ==========================================
window.toggleDriverOnlineStatus = window.toggleDriverOnlineStatus;
window.toggleDriverBusyStatus = window.toggleDriverBusyStatus;
window.updateDriverState = window.updateDriverState;
window.autoSetBusyIfOnOrder = window.autoSetBusyIfOnOrder;
window.syncDriverBanner = window.syncDriverBanner;
window.getDriverEarningsForOrder = window.getDriverEarningsForOrder;
window.getDriverSharePct = window.getDriverSharePct;
window.loadDriverSharePct = window.loadDriverSharePct;
window._driverGain = window._driverGain;
window.showDriverDashboard = showDriverDashboard;
window.showDriverHistory = showDriverHistory;
window.showDriverOrderDetail = showDriverOrderDetail;
window.showDriverEarnings = showDriverEarnings;

console.log("✅ [08-driver.js] chargé !");