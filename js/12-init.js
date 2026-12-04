// ==========================================
// 🧠 FICHIER 12 : INITIALISATION GLOBALE
// ==========================================
// Rôle : initialiser le compteur visiteurs
// et la carte Leaflet après chargement des pages.
// ==========================================

(function () {
  function initVisitorCounter() {
    const compteur = document.getElementById("compteur");

    if (!compteur) return;

    if (typeof supabaseClient === "undefined") {
      console.warn("⚠️ [12-init] supabaseClient non disponible.");
      return;
    }

    supabaseClient
      .from("visiteurs")
      .select("*")
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          console.error("❌ [12-init] Erreur compteur visiteurs :", error);
          return;
        }

        let total = 1;

        if (data) {
          total = (data.total || 0) + 1;

          supabaseClient
            .from("visiteurs")
            .update({ total })
            .eq("id", data.id)
            .then(() => {
              compteur.textContent = "👥 Visiteurs : " + total;
            })
            .catch((updateError) => {
              console.error("❌ [12-init] Erreur mise à jour compteur :", updateError);
            });
        } else {
          supabaseClient
            .from("visiteurs")
            .insert({ total })
            .then(() => {
              compteur.textContent = "👥 Visiteurs : " + total;
            })
            .catch((insertError) => {
              console.error("❌ [12-init] Erreur insertion compteur :", insertError);
            });
        }
      })
      .catch((error) => {
        console.error("❌ [12-init] Erreur globale compteur :", error);
      });
  }

  function initLandingMap() {
    const mapContainer = document.getElementById("map-ruralgo");

    if (!mapContainer) return;
    if (typeof L === "undefined") return;
    if (mapContainer.dataset.ruralgoInit === "1") return;

    mapContainer.dataset.ruralgoInit = "1";

    const maniwaki = [46.3767, -75.9653];

    const map = L.map("map-ruralgo").setView(maniwaki, 9);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 18
    }).addTo(map);

    const marker = L.marker(maniwaki).addTo(map);

    marker
      .bindPopup("<strong>📍 Maniwaki</strong><br>Centre de livraison RuralGo")
      .openPopup();

    L.circle(maniwaki, {
      color: "#f5a623",
      fillColor: "#f5a623",
      fillOpacity: 0.15,
      radius: 40000,
      weight: 3
    }).addTo(map);

    window.ruralgoLandingMap = map;
  }

  function initApp() {
    initVisitorCounter();
    initLandingMap();
  }

  if (window.APP_READY) {
    initApp();
  } else {
    document.addEventListener("app:ready", initApp);
  }
})();


// ==========================================
// 🗺️ CARTE ZONE DESSERVIE (LEAFLET EXISTANT)
// ==========================================

let deliveryMapInitialized = false;

function initDeliveryMap() {
  // Éviter la double initialisation
  if (deliveryMapInitialized) return;
  
  const mapContainer = document.getElementById('delivery-map');
  if (!mapContainer) return;
  
  // ✅ Leaflet devrait déjà être chargé
  if (typeof L === 'undefined') {
    console.error('❌ Leaflet non trouvé dans window.L');
    return;
  }
  
  buildDeliveryMap(mapContainer);
}

function buildDeliveryMap(container) {
  const MANIWAKI = [46.2833, -75.9833];
  const KAZABAZUA = [46.3833, -75.7333];
  const RADIUS_KM = 40;
  
  const map = L.map(container, {
    center: MANIWAKI,
    zoom: 9,
    zoomControl: true,
    scrollWheelZoom: false,
    dragging: true
  });
  
  // ✅ OpenStreetMap standard (gratuit, sans clé)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap',
    maxZoom: 19
  }).addTo(map);
  
  // Cercle 40km
  L.circle(MANIWAKI, {
    radius: RADIUS_KM * 1000,
    color: '#f5a623',
    fillColor: '#f5a623',
    fillOpacity: 0.06,
    weight: 2,
    dashArray: '8, 6',
    opacity: 0.7
  }).addTo(map);
  
  // Cercle extérieur
  L.circle(MANIWAKI, {
    radius: (RADIUS_KM + 10) * 1000,
    color: '#f5a623',
    fillColor: 'transparent',
    weight: 1,
    dashArray: '4, 4',
    opacity: 0.3
  }).addTo(map);
  
  // Ligne pointillée
  L.polyline([MANIWAKI, KAZABAZUA], {
    color: '#1f2937',
    weight: 2,
    dashArray: '6, 4',
    opacity: 0.8
  }).addTo(map);
  
  // Marqueur Maniwaki
  const maniwakiIcon = L.divIcon({
    className: 'custom-marker maniwaki-marker',
    html: `
      <div class="maniwaki-pin">
        <svg viewBox="0 0 40 52" width="48" height="62">
          <path d="M 20 2 C 10 2 4 10 4 18 C 4 30 20 48 20 48 C 20 48 36 30 36 18 C 36 10 30 2 20 2 Z" 
                fill="#f5a623" stroke="#ffffff" stroke-width="2"/>
          <circle cx="20" cy="18" r="7" fill="#ffffff"/>
          <circle cx="20" cy="18" r="3.5" fill="#0a1929"/>
        </svg>
      </div>
    `,
    iconSize: [48, 62],
    iconAnchor: [24, 52]
  });
  
  L.marker(MANIWAKI, { icon: maniwakiIcon })
    .addTo(map)
    .bindPopup('<strong>Maniwaki</strong><br>Centre de livraison RuralGo');
  
  // Marqueur Kazabazua
  const kazabazuaIcon = L.divIcon({
    className: 'custom-marker kazabazua-marker',
    html: `
      <div class="kazabazua-pin">
        <svg viewBox="0 0 16 16" width="16" height="16">
          <circle cx="8" cy="8" r="6" fill="#1f2937"/>
          <circle cx="8" cy="8" r="3" fill="#ffffff"/>
        </svg>
      </div>
    `,
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });
  
  L.marker(KAZABAZUA, { icon: kazabazuaIcon })
    .addTo(map)
    .bindPopup('<strong>Kazabazua</strong><br>Ville desservie');
  
  const bounds = L.latLngBounds([MANIWAKI, KAZABAZUA]);
  map.fitBounds(bounds, { padding: [60, 60], maxZoom: 10 });
  
  deliveryMapInitialized = true;
  setTimeout(() => map.invalidateSize(), 300);
}

// ==========================================
// 🎯 OBSERVER : Initialiser la carte quand visible
// ==========================================

function setupDeliveryMapObserver() {
  const section = document.getElementById('delivery-zone');
  if (!section) return;
  
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !deliveryMapInitialized) {
        initDeliveryMap();
        observer.disconnect();
      }
    });
  }, { threshold: 0.2 });
  
  observer.observe(section);
}

// Lancer l'observer quand l'app est prête
document.addEventListener('app:ready', () => {
  setTimeout(setupDeliveryMapObserver, 500);
});

// Fallback
if (document.readyState === 'complete') {
  setTimeout(setupDeliveryMapObserver, 500);
}