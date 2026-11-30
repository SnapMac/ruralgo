// ==========================================
// 🔐 FICHIER 17 : RESTAURATION DE SESSION & MENU UTILISATEUR
// ==========================================

console.log("⏳ [17-session] Script chargé...");

// ==========================================
// 1. REDIRECTION VERS LE TABLEAU DE BORD
// ==========================================
function redirectToRoleDashboard(user) {
  if (!user || !user.role) { showDefaultView(); return; }

  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; });

  if (user.role === 'store') {
    const storeView = document.getElementById('view-store');
    if (storeView) storeView.style.display = 'block';
    ['store-dashboard-section', 'store-inventory-section', 'store-orders-section'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = (id === 'store-dashboard-section') ? 'block' : 'none';
    });
    setTimeout(() => { if (typeof window.showStoreDashboard === 'function') window.showStoreDashboard(); }, 250);
  } else if (user.role === 'client') {
    const v = document.getElementById('view-client');
    if (v) v.style.display = 'block';
    if (typeof window.showClientStores === 'function') window.showClientStores();
  } else if (user.role === 'driver') {
    const v = document.getElementById('view-driver');
    if (v) v.style.display = 'block';
    if (typeof window.showDriverDashboard === 'function') window.showDriverDashboard();
  } else if (user.role === 'admin') {
    const v = document.getElementById('view-admin');
    if (v) v.style.display = 'block';
    if (typeof window.adminTab === 'function') {
      const firstTab = document.querySelector('.admin-side li');
      window.adminTab('dashboard', firstTab);
    }
  } else {
    showDefaultView();
  }
}

function showDefaultView() {
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; });
  const landing = document.getElementById('view-landing');
  if (landing) landing.style.display = 'block';
}

// ==========================================
// 2. RESTAURATION DE SESSION
// ==========================================
function forceRestoreSession() {
  console.log("🚀 [17-session] Tentative de restauration...");
  try {
    const savedUser = localStorage.getItem('currentUser');
    if (!savedUser) {
      window.currentUser = null;
      updateAuthUI(null);
      showDefaultView();
      return;
    }
    const parsed = JSON.parse(savedUser);
    window.currentUser = parsed;
    if (typeof currentUser !== 'undefined') currentUser = parsed;

    console.log("✅ [17-session] Utilisateur restauré :", window.currentUser.name, window.currentUser.role);

    if (typeof closeModal === 'function') closeModal('login-modal');
    updateAuthUI(window.currentUser);
    redirectToRoleDashboard(window.currentUser);
  } catch (error) {
    console.error("❌ [17-session] ERREUR CRITIQUE :", error);
    localStorage.removeItem('currentUser');
    window.currentUser = null;
    if (typeof currentUser !== 'undefined') currentUser = null;
    updateAuthUI(null);
    showDefaultView();
  }
}

// ==========================================
// 3. MISE À JOUR DE L'INTERFACE AUTHENTIFICATION
// ==========================================
async function updateAuthUI(user) {
  const authSection = document.getElementById('auth-section');
  const userSection = document.getElementById('user-section');
  const notifContainer = document.getElementById('notif-bell-container');
  const navClient = document.getElementById('nav-client');
  const navDriver = document.getElementById('nav-driver');
  const navStore = document.getElementById('nav-store');
  const navAdmin = document.getElementById('nav-admin');
  const userNameEl = document.getElementById('user-name');
  const userRoleEl = document.getElementById('user-role');
  const userAvatarEl = document.getElementById('user-avatar');
  const menu = document.getElementById('user-dropdown-menu');

  // --- NON CONNECTÉ ---
  if (!user) {
    if (authSection) authSection.style.display = 'flex';
    if (userSection) userSection.style.display = 'none';
    if (notifContainer) notifContainer.style.display = 'none';
    [navClient, navDriver, navStore, navAdmin].forEach(n => { if (n) n.style.display = 'none'; });
    if (menu) {
      menu.classList.remove('open');
      menu.querySelectorAll('[data-role]').forEach(el => el.classList.remove('visible'));
    }
    return;
  }

  // --- CONNECTÉ : En-tête ---
  if (authSection) authSection.style.display = 'none';
  if (userSection) userSection.style.display = 'block';
  if (notifContainer) notifContainer.style.display = 'block';

  if (userNameEl) userNameEl.textContent = user.name || 'Utilisateur';
  if (userAvatarEl) userAvatarEl.textContent = (user.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  if (userRoleEl) {
    const roles = {
      'client': { bg: '#dbeafe', text: '#1e40af', label: '👤 Client' },
      'store':  { bg: '#fef3c7', text: '#92400e', label: '🏪 Commerce' },
      'driver': { bg: '#d1fae5', text: '#065f46', label: '🚗 Livreur' },
      'admin':  { bg: '#ede9fe', text: '#5b21b6', label: '⚙️ Admin' }
    };
    const r = roles[user.role] || { bg: '#f3f4f6', text: '#6b7280', label: user.role };
    userRoleEl.textContent = r.label;
    userRoleEl.style.backgroundColor = r.bg;
    userRoleEl.style.color = r.text;
  }

  // --- Navigation centrale ---
  [navClient, navDriver, navStore, navAdmin].forEach(n => { if (n) n.style.display = 'none'; });
  if (user.role === 'client' && navClient) navClient.style.display = 'block';
  if (user.role === 'driver' && navDriver) navDriver.style.display = 'block';
  if (user.role === 'store'  && navStore)  navStore.style.display  = 'block';
  if (user.role === 'admin'  && navAdmin)  navAdmin.style.display  = 'block';

  // --- VISIBILITÉ DU DROPDOWN (filtre par data-role) ---
  if (menu) {
    menu.querySelectorAll('[data-role]').forEach(el => {
      const role = el.getAttribute('data-role');
      el.classList.toggle('visible', role === 'all' || role === user.role);
    });
  }

  // --- DONNÉES DYNAMIQUES ---
  try {
    if (user.role === 'client') {
      const { data } = await supabaseClient.from('profiles').select('wallet_balance').eq('id', user.id).single();
      const b = document.getElementById('dropdown-wallet-balance');
      if (b) b.textContent = parseFloat(data?.wallet_balance || user.wallet_balance || 0).toFixed(2);
    }
    else if (user.role === 'store') {
      const { data: st } = await supabaseClient.from('stores').select('id').eq('owner_id', user.id).maybeSingle();
      if (st) {
        const { count: p } = await supabaseClient.from('orders').select('*',{count:'exact',head:true}).eq('store_id',st.id).eq('status','pending');
        const { count: g } = await supabaseClient.from('orders').select('*',{count:'exact',head:true}).eq('store_id',st.id).in('status',['confirmed','preparing']);
        const pe = document.getElementById('store-pending-count'), ge = document.getElementById('store-progress-count');
        if (pe) pe.textContent = p || 0; if (ge) ge.textContent = g || 0;
      }
    }
    else if (user.role === 'driver') {
      const { data: a } = await supabaseClient.from('orders').select('id').eq('driver_id',user.id).in('status',['assigned','pickup','delivering']).maybeSingle();
      const sl = document.getElementById('driver-status-label'), co = document.getElementById('driver-current-order');
      if (sl) { sl.textContent = '🟢 En ligne'; sl.style.background = '#d1fae5'; sl.style.color = '#065f46'; }
      if (co) co.textContent = a ? `📦 Commande #${String(a.id).slice(0,6)}…` : 'Aucune commande active';
    }
    else if (user.role === 'admin') {
      const { count: p } = await supabaseClient.from('orders').select('*',{count:'exact',head:true}).eq('status','pending');
      const { count: g } = await supabaseClient.from('orders').select('*',{count:'exact',head:true}).in('status',['confirmed','preparing','delivering']);
      const pe = document.getElementById('admin-pending-count'), ge = document.getElementById('admin-progress-count');
      if (pe) pe.textContent = p || 0; if (ge) ge.textContent = g || 0;
    }
  } catch (e) {
    console.error('❌ [AUTH UI] Erreur données:', e);
  }


// 🔧 AUTO-RÉPARATION : si les liens communs sont absents du DOM servi
if (menu && menu.querySelectorAll('.dropdown-link').length === 0) {
  console.warn('⚠️ [AUTH UI] Liens absents du DOM, injection de secours...');
  const links = [
    { icon: '📦', text: 'Mes commandes',        fn: 'showMyOrders();' },
    { icon: '🏠', text: 'Accueil de mon espace', fn: 'goToMyProfileHome();' },
    { icon: '👤', text: 'Voir mon profil',       fn: 'showProfile();' }
  ];
  links.forEach(l => {
    const a = document.createElement('a');
    a.href = '#';
    a.className = 'dropdown-link visible';
    a.setAttribute('data-role', 'all');
    a.innerHTML = `<span class="dropdown-link-icon">${l.icon}</span><span class="dropdown-link-text">${l.text}</span>`;
    a.onclick = (e) => { e.preventDefault(); eval(l.fn); toggleUserMenu(e); };
    menu.appendChild(a);
  });
  const sep = document.createElement('div');
  sep.className = 'dropdown-separator visible';
  sep.setAttribute('data-role', 'all');
  menu.appendChild(sep);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dropdown-link dropdown-link-danger visible';
  btn.setAttribute('data-role', 'all');
  btn.innerHTML = '<span class="dropdown-link-icon">🚪</span><span class="dropdown-link-text">Déconnexion</span>';
  btn.onclick = (e) => { logout(); toggleUserMenu(e); };
  menu.appendChild(btn);
}


  console.log(`✅ [AUTH UI] ${user.role} : ${user.name}`);
}

// ==========================================
// 4. TOGGLE DU MENU (VERSION UNIQUE)
// ==========================================
window.toggleUserMenu = function (event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById('user-dropdown-menu');
  if (menu) menu.classList.toggle('open');
};

// Fermer en cliquant à l'extérieur (VERSION UNIQUE)
document.addEventListener('click', function (e) {
  const menu = document.getElementById('user-dropdown-menu');
  const trigger = document.getElementById('user-menu-trigger');
  if (menu && trigger && !menu.contains(e.target) && !trigger.contains(e.target)) {
    menu.classList.remove('open');
  }
});

// Fermer au scroll
window.addEventListener('scroll', () => {
  const m = document.getElementById('user-dropdown-menu');
  if (m) m.classList.remove('open');
}, { passive: true });

// ==========================================
// 5. ROUTEURS DE LIENS
// ==========================================
window.showMyOrders = function () {
  if (!window.currentUser) return;
  const r = window.currentUser.role;
  
  if (r === 'client' && typeof showClientOrders === 'function') {
    showClientOrders();
  } else if (r === 'store' && typeof showStoreOrders === 'function') {
    showStoreOrders();
  } else if (r === 'driver' && typeof showDriverHistory === 'function') {
    showDriverHistory();
  } else if (r === 'admin' && typeof adminTab === 'function') {
    adminTab('orders', document.querySelector('.admin-side li'));
  } else {
    showToast('📦 Section commandes indisponible');
  }
};


// ==========================================
// 🏠 ROUTEUR : TABLEAU DE BORD (selon le rôle)
// ==========================================
window.goToDashboard = function () {
  if (!window.currentUser || !window.currentUser.role) return;
  
  // Cacher toutes les vues
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; });

  const role = window.currentUser.role;
  
  if (role === 'client') {
    const v = document.getElementById('view-client');
    if (v) v.style.display = 'block';
    if (typeof window.showClientStores === 'function') window.showClientStores();
  }
  else if (role === 'store') {
    const v = document.getElementById('view-store');
    if (v) v.style.display = 'block';
    if (typeof window.showStoreDashboard === 'function') window.showStoreDashboard();
  }
  else if (role === 'driver') {
    const v = document.getElementById('view-driver');
    if (v) v.style.display = 'block';
    if (typeof window.showDriverDashboard === 'function') window.showDriverDashboard();
  }
  else if (role === 'admin') {
    const v = document.getElementById('view-admin');
    if (v) v.style.display = 'block';
    if (typeof window.adminTab === 'function') {
      const firstTab = document.querySelector('.admin-side li');
      window.adminTab('dashboard', firstTab);
    }
  }
};




// ==========================================
// 👤 ROUTEUR : PROFIL (selon le rôle)
// ==========================================
window.showProfile = function () {
  if (!window.currentUser) return;
  const r = window.currentUser.role;
  
  if (r === 'client' && typeof showProfiles === 'function') {
    showProfiles();
  } else if (r === 'store' && typeof showStoreProfile === 'function') {
    showStoreProfile();
  } else if (r === 'driver' && typeof showDriverProfile === 'function') {
    showDriverProfile();
  } else if (r === 'admin' && typeof showAdminProfile === 'function') {
    showAdminProfile();
  } else if (typeof goToDashboard === 'function') {
    // Fallback : rediriger vers le dashboard
    goToDashboard();
  } else {
    showToast('👤 Profil indisponible');
  }
};

window.goToMyProfileHome = function () {
  if (!window.currentUser || !window.currentUser.role) return;
  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; });

  const role = window.currentUser.role;
  if (role === 'client') {
    const v = document.getElementById('view-client');
    if (v) v.style.display = 'block';
    if (typeof window.showClientStores === 'function') window.showClientStores();
  }
  else if (role === 'store') {
    const v = document.getElementById('view-store');
    if (v) v.style.display = 'block';
    if (typeof window.goToMyStore === 'function') window.goToMyStore();
  }
  else if (role === 'driver') {
    const v = document.getElementById('view-driver');
    if (v) v.style.display = 'block';
    if (typeof window.showDriverDashboard === 'function') window.showDriverDashboard();
  }
  else if (role === 'admin') {
    const v = document.getElementById('view-admin');
    if (v) v.style.display = 'block';
    if (typeof window.adminTab === 'function') {
      const firstTab = document.querySelector('.admin-side li');
      window.adminTab('dashboard', firstTab);
    }
  }
};

// ==========================================
// 6. DÉCLENCHEURS
// ==========================================
if (document.readyState === 'complete' || document.readyState === 'interactive') {
  forceRestoreSession();
} else {
  document.addEventListener('DOMContentLoaded', forceRestoreSession);
}
document.addEventListener('app:ready', forceRestoreSession);