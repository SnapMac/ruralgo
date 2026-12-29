// ==========================================
// 🔐 FICHIER 17 : RESTAURATION DE SESSION & MENU UTILISATEUR
// ==========================================

console.log("⏳ [17-session] Script chargé...");

// ==========================================
// 🎯 ROUTEUR : REDIRECTION PAR RÔLE (POST-LOGIN / SESSION RESTORE)
// ==========================================
// ==========================================
// 🎯 ROUTEUR : REDIRECTION PAR RÔLE (POST-LOGIN / SESSION RESTORE)
// ==========================================
window.redirectToRoleDashboard = function (user) {
  if (!user || !user.role) return;

  const role = user.role;
  console.log(`🎯 [ROUTER] Redirection → ${role}`);

  // Masquer toutes les vues
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });

  if (role === 'client') {
    const v = document.getElementById('view-client');
    if (v) { v.style.display = 'block'; v.classList.add('active'); }
    if (typeof window.showClientDashboard === 'function') {
      window.showClientDashboard();
    } else if (typeof window.showClientStores === 'function') {
      window.showClientStores();
    }
    console.log("✅ [ROUTER] Tableau de bord client affiché");
  }
  else if (role === 'store') {
    // ✅ FIX : Multi-fallback pour le commerce
    const v = document.getElementById('view-store');
    if (v) { v.style.display = 'block'; v.classList.add('active'); }
    
    if (typeof window.goToMyStore === 'function') {
      window.goToMyStore();
      console.log("✅ [ROUTER] goToMyStore() appelé");
    } else if (typeof window.showStoreDashboard === 'function') {
      window.showStoreDashboard();
      console.log("✅ [ROUTER] showStoreDashboard() appelé");
    } else if (typeof window.showStoreOrders === 'function') {
      window.showStoreOrders();
      console.log("✅ [ROUTER] showStoreOrders() appelé (fallback)");
    } else {
      console.error("❌ [ROUTER] Aucune fonction de dashboard commerce trouvée");
    }
  }
  else if (role === 'driver' || role === 'livreur') {
    const v = document.getElementById('view-driver');
    if (v) { v.style.display = 'block'; v.classList.add('active'); }
    if (typeof window.showDriverDashboard === 'function') window.showDriverDashboard();
    console.log("✅ [ROUTER] Vue livreur affichée");
  }
  else if (role === 'admin') {
    const v = document.getElementById('view-admin');
    if (v) { v.style.display = 'block'; v.classList.add('active'); }
    if (typeof showAdminDashboard === 'function') showAdminDashboard();
    console.log("✅ [ROUTER] Vue admin affichée");
  }
};

function showDefaultView() {
  document.querySelectorAll('.view').forEach(v => {
    v.style.display = 'none';
    v.classList.remove('active');
  });
  const landing = document.getElementById('view-landing');
  if (landing) {
    landing.style.display = 'block';
    landing.classList.add('active');
    console.log("🏠 [ROUTER] Vue landing affichée");
  }
}

// ==========================================
// 2. RESTAURATION DE SESSION
// ==========================================
function forceRestoreSession() {
  console.log("🚀 [SESSION] Tentative de restauration...");

  // ✅ Vérifier que le header est chargé
  const header = document.querySelector('header');
  const userSection = document.getElementById('user-section');

  if (!header || !userSection) {
    console.warn("⚠️ [SESSION] Header pas encore chargé, retry dans 500ms...");
    setTimeout(forceRestoreSession, 500);
    return;
  }

  try {
    const savedUser = localStorage.getItem('currentUser');
    if (!savedUser) {
      console.log("👤 [SESSION] Aucun utilisateur connecté");
      window.currentUser = null;
      if (typeof updateAuthUI === 'function') updateAuthUI(null);
      showDefaultView();
      return;
    }

    const parsed = JSON.parse(savedUser);
    window.currentUser = parsed;
    if (typeof currentUser !== 'undefined') currentUser = parsed;

    console.log("✅ [SESSION] Utilisateur restauré :", parsed.name, parsed.role);

    // Fermer la modale de login si ouverte
    if (typeof closeModal === 'function') closeModal('login-modal');

    // Mettre à jour l'interface
    if (typeof updateAuthUI === 'function') {
      updateAuthUI(parsed);
    }

    // Rediriger vers le dashboard
    setTimeout(() => {
      if (typeof redirectToRoleDashboard === 'function') {
        redirectToRoleDashboard(parsed);
      }
    }, 200);

    // Initialiser les notifications
    setTimeout(() => {
      if (typeof initNotifications === 'function') {
        initNotifications();
      }
    }, 400);

  } catch (error) {
    console.error("❌ [SESSION] ERREUR CRITIQUE :", error);
    localStorage.removeItem('currentUser');
    window.currentUser = null;
    if (typeof currentUser !== 'undefined') currentUser = null;
    if (typeof updateAuthUI === 'function') updateAuthUI(null);
    showDefaultView();
  }
}

// ==========================================
// 3. MISE À JOUR DE L'INTERFACE AUTHENTIFICATION (ROBUSTE)
// ==========================================
async function updateAuthUI(user) {
  console.log("📱 [AUTH UI] Mise à jour pour :", user ? user.role : 'non connecté');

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

  // --- CONNECTÉ ---
  if (authSection) authSection.style.display = 'none';
  if (userSection) userSection.style.display = 'flex';
  if (notifContainer) notifContainer.style.display = 'block';

  if (userNameEl) userNameEl.textContent = user.name || 'Utilisateur';
  if (userAvatarEl) {
    userAvatarEl.textContent = (user.name || 'U').split(' ')
      .map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  if (userRoleEl) {
    const roles = {
      'client': { bg: '#dbeafe', text: '#1e40af', label: '👤 Client' },
      'store': { bg: '#fef3c7', text: '#92400e', label: '🏪 Commerce' },
      'driver': { bg: '#d1fae5', text: '#065f46', label: '🚗 Livreur' },
      'livreur': { bg: '#d1fae5', text: '#065f46', label: '🚗 Livreur' },
      'admin': { bg: '#ede9fe', text: '#5b21b6', label: '⚙️ Admin' }
    };
    const r = roles[user.role] || { bg: '#f3f4f6', text: '#6b7280', label: user.role };
    userRoleEl.textContent = r.label;
    userRoleEl.style.backgroundColor = r.bg;
    userRoleEl.style.color = r.text;
  }

  // --- Navigation centrale ---
  [navClient, navDriver, navStore, navAdmin].forEach(n => { if (n) n.style.display = 'none'; });
  const navMap = { client: navClient, driver: navDriver, livreur: navDriver, store: navStore, admin: navAdmin };
  if (navMap[user.role]) navMap[user.role].style.display = 'block';

  // --- 🔧 AUTO-RÉPARATION DES LIENS (CRUCIAL) ---
  if (menu) {
    ensureDropdownLinksExist(menu);
  }

  // --- VISIBILITÉ par data-role ---
  if (menu) {
    menu.querySelectorAll('[data-role]').forEach(el => {
      const role = el.getAttribute('data-role');
      const shouldBeVisible = (role === 'all' || role === user.role);
      el.classList.toggle('visible', shouldBeVisible);
    });
    console.log(`🔽 [AUTH UI] Dropdown: ${menu.querySelectorAll('[data-role]').length} éléments, ` +
      `${menu.querySelectorAll('.visible').length} visibles`);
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
        const { count: p } = await supabaseClient.from('orders').select('*', { count: 'exact', head: true }).eq('store_id', st.id).eq('status', 'pending');
        const { count: g } = await supabaseClient.from('orders').select('*', { count: 'exact', head: true }).eq('store_id', st.id).in('status', ['confirmed', 'preparing']);
        const pe = document.getElementById('store-pending-count'), ge = document.getElementById('store-progress-count');
        if (pe) pe.textContent = p || 0; if (ge) ge.textContent = g || 0;
      }
    }
    else if (user.role === 'driver' || user.role === 'livreur') {
      const { data: a } = await supabaseClient.from('orders').select('id').eq('driver_id', user.id).in('status', ['assigned', 'pickup', 'delivering']).maybeSingle();
      const sl = document.getElementById('driver-status-label'), co = document.getElementById('driver-current-order');
      if (sl) { sl.textContent = '🟢 En ligne'; sl.style.background = '#d1fae5'; sl.style.color = '#065f46'; }
      if (co) co.textContent = a ? `📦 Commande #${String(a.id).slice(0, 6)}…` : 'Aucune commande active';
    }
    else if (user.role === 'admin') {
      const { count: p } = await supabaseClient.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'pending');
      const { count: g } = await supabaseClient.from('orders').select('*', { count: 'exact', head: true }).in('status', ['confirmed', 'preparing', 'delivering']);
      const pe = document.getElementById('admin-pending-count'), ge = document.getElementById('admin-progress-count');
      if (pe) pe.textContent = p || 0; if (ge) ge.textContent = g || 0;
    }
  } catch (e) {
    console.error('❌ [AUTH UI] Erreur données:', e);
  }

  console.log(`✅ [AUTH UI] Terminé pour ${user.role} : ${user.name}`);
}

// ==========================================
// 🔧 GARANTIR LA PRÉSENCE DES LIENS DANS LE DROPDOWN
// ==========================================
function ensureDropdownLinksExist(menu) {
  // Vérifier si les liens communs existent déjà
  const existingAllLinks = menu.querySelectorAll('[data-role="all"]');
  if (existingAllLinks.length >= 5) {
    console.log("✅ [DROPDOWN] Liens déjà présents, skip");
    return;
  }

  console.warn("⚠️ [DROPDOWN] Liens manquants détectés, injection de secours...");

  // Supprimer les anciens liens injectés (pour éviter les doublons)
  menu.querySelectorAll('[data-injected="true"]').forEach(el => el.remove());

  // Définir les liens à injecter
  const links = [
    { icon: '📦', text: 'Commandes', fn: 'showMyOrders' },
    { icon: '🏠', text: 'Tableau de bord', fn: 'goToDashboard' },
    { icon: '👤', text: 'Profil', fn: 'showProfile' }
  ];

  links.forEach(l => {
    const a = document.createElement('a');
    a.href = '#';
    a.className = 'dropdown-link';
    a.setAttribute('data-role', 'all');
    a.setAttribute('data-injected', 'true');
    a.innerHTML = `<span class="dropdown-link-icon">${l.icon}</span><span class="dropdown-link-text">${l.text}</span>`;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof window[l.fn] === 'function') window[l.fn]();
      toggleUserMenu(e);
    });
    menu.appendChild(a);
  });

  // Séparateur
  const sep = document.createElement('div');
  sep.className = 'dropdown-separator';
  sep.setAttribute('data-role', 'all');
  sep.setAttribute('data-injected', 'true');
  menu.appendChild(sep);

  // Bouton Déconnexion
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dropdown-link dropdown-link-danger';
  btn.setAttribute('data-role', 'all');
  btn.setAttribute('data-injected', 'true');
  btn.innerHTML = '<span class="dropdown-link-icon">🚪</span><span class="dropdown-link-text">Déconnexion</span>';
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    if (typeof logout === 'function') logout();
    toggleUserMenu(e);
  });
  menu.appendChild(btn);

  console.log(`✅ [DROPDOWN] ${links.length + 2} liens injectés avec succès`);
}

// ==========================================
// 4. TOGGLE DU MENU
// ==========================================
window.toggleUserMenu = function (event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById('user-dropdown-menu');
  if (menu) menu.classList.toggle('open');
};

// Fermer en cliquant à l'extérieur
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
// 🏠 ROUTEUR : TABLEAU DE BORD
// ==========================================
window.goToDashboard = function () {
  if (!window.currentUser || !window.currentUser.role) return;

  document.querySelectorAll('.view').forEach(v => { v.style.display = 'none'; });

  const role = window.currentUser.role;

  if (role === 'client') {
    const v = document.getElementById('view-client');
    if (v) v.style.display = 'block';
    if (typeof window.showClientDashboard === 'function') {
      window.showClientDashboard();
    } else if (typeof window.showClientStores === 'function') {
      window.showClientStores(); // Fallback
    }
  }
  else if (role === 'store') {
    const v = document.getElementById('view-store');
    if (v) v.style.display = 'block';
    if (typeof window.showStoreDashboard === 'function') window.showStoreDashboard();
  }
  else if (role === 'driver' || role === 'livreur') {
    const v = document.getElementById('view-driver');
    if (v) v.style.display = 'block';
    if (typeof window.showDriverDashboard === 'function') window.showDriverDashboard();
  }
  else if (role === 'admin') {
    const v = document.getElementById('view-admin');
    if (v) v.style.display = 'block';
    if (typeof adminTab === 'function') {
      const firstTab = document.querySelector('.admin-side li');
      adminTab('dashboard', firstTab);
    }
  }
};

// ==========================================
// 👤 ROUTEUR : PROFIL
// ==========================================
// ==========================================
// 👤 PROFIL UNIFIÉ (TOUS LES RÔLES)
// ==========================================
window.showProfile = function () {
  if (!window.currentUser) {
    showToast('🔑 Veuillez vous connecter');
    return;
  }

  const user = window.currentUser;
  console.log("👤 [PROFIL] Affichage pour", user.role, ":", user.name);

  // 1. Ouvrir la modale de profil (déjà définie dans 04-auth.js)
  if (typeof openProfileModal === 'function') {
    openProfileModal(user);
  } else {
    // Fallback : créer la modale dynamiquement
    createAndOpenProfileModal(user);
  }
};



// ==========================================
// 🛠️ CRÉATION DYNAMIQUE DE LA MODALE PROFIL
// ==========================================
// ==========================================
// 🛠️ CRÉATION DYNAMIQUE DE LA MODALE PROFIL (avec options facturation)
// ==========================================
async function createAndOpenProfileModal(user) {
  // Supprimer l'ancienne modale si elle existe
  const oldModal = document.getElementById('profile-modal');
  if (oldModal) oldModal.remove();

  // ✅ Rafraîchir les données depuis la DB pour avoir is_senior / is_first_nation à jour
  let u = user;
  if (user && user.id) {
    try {
      const { data, error } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (data && !error) {
        u = { ...user, ...data };
        window.currentUser = u;
        localStorage.setItem('currentUser', JSON.stringify(u));
      }
    } catch (e) {
      console.warn('⚠️ [PROFIL] Erreur rafraîchissement:', e);
    }
  }

  // Définir les champs selon le rôle
  const roleLabels = {
    client: '👤 Client',
    store: '🏪 Commerce',
    driver: '🚗 Livreur',
    livreur: '🚗 Livreur',
    admin: '⚙️ Admin'
  };

  const roleColors = {
    client: { bg: '#dbeafe', text: '#1e40af' },
    store: { bg: '#fef3c7', text: '#92400e' },
    driver: { bg: '#d1fae5', text: '#065f46' },
    livreur: { bg: '#d1fae5', text: '#065f46' },
    admin: { bg: '#ede9fe', text: '#5b21b6' }
  };

  const roleInfo = roleLabels[u.role] || u.role;
  const colors = roleColors[u.role] || { bg: '#f3f4f6', text: '#6b7280' };
  const initials = (u.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  // Champs à afficher selon le rôle
  const fields = [
    { label: '📧 Email', value: u.email || '-' },
    { label: '📞 Téléphone', value: u.phone || '-' },
    { label: '📍 Adresse', value: u.address || '-' }
  ];

  if (u.role === 'client' && u.wallet_balance !== undefined) {
    fields.push({
      label: '💰 Solde',
      value: parseFloat(u.wallet_balance || 0).toFixed(2) + ' $',
      highlight: true
    });
  }

  const fieldsHtml = fields.map(f => `
    <div style="padding: 0.75rem; background: #f9fafb; border-radius: 8px; ${f.highlight ? 'border-left: 4px solid #10b981;' : ''}">
      <div style="font-size: 0.7rem; color: #6b7280; text-transform: uppercase; margin-bottom: 0.25rem;">${f.label}</div>
      <div style="font-weight: 600; color: #111827;">${f.value}</div>
    </div>
  `).join('');

  // ✅ Section options de facturation (CLIENT UNIQUEMENT)
  const isClient = u.role && u.role.toLowerCase() === 'client';
  let billingHtml = '';
  
  if (isClient) {
    const seniorBadge = u.is_senior
      ? '<span style="background:#dbeafe; color:#1e40af; padding:4px 10px; border-radius:12px; font-size:0.8rem; font-weight:600;">👵 65+ actif</span>'
      : '<span style="background:#f3f4f6; color:#6b7280; padding:4px 10px; border-radius:12px; font-size:0.8rem;">👵 65+ inactif</span>';
    
    const fnBadge = u.is_first_nation
      ? '<span style="background:#fef3c7; color:#92400e; padding:4px 10px; border-radius:12px; font-size:0.8rem; font-weight:600;">🪶 Exonération taxes</span>'
      : '<span style="background:#f3f4f6; color:#6b7280; padding:4px 10px; border-radius:12px; font-size:0.8rem;">🪶 Exonération taxes inactive</span>';

    billingHtml = `
      <div style="margin-top:0.5rem; padding:1rem; background:#f8fafc; border-radius:8px; border:1px solid #e2e8f0;">
        <div style="font-size:0.7rem; color:#6b7280; text-transform:uppercase; font-weight:700; margin-bottom:0.6rem; letter-spacing:0.5px;">
          🎯 Options de facturation
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.6rem;">
          ${seniorBadge}
          ${fnBadge}
        </div>
        <div style="font-size:0.8rem; color:#64748b;">
          Ces options s'appliquent automatiquement à vos commandes.
          <a href="#" id="billing-edit-link" style="color:#f5a623; font-weight:600; text-decoration:none; margin-left:4px;">Modifier →</a>
        </div>
      </div>
    `;
  }

  const modal = document.createElement('div');
  modal.id = 'profile-modal';
  modal.className = 'modal-bg show';
  modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.5); z-index:9999; display:flex; justify-content:center; align-items:center;';
  modal.innerHTML = `
    <div style="background:white; padding:2rem; border-radius:12px; width:90%; max-width:500px; position:relative; max-height:90vh; overflow-y:auto;">
      <button onclick="document.getElementById('profile-modal').remove()" 
              style="position:absolute; top:1rem; right:1rem; background:none; border:none; font-size:1.5rem; cursor:pointer; color:#6b7280;">&times;</button>
      
      <div style="text-align:center; margin-bottom:1.5rem;">
        <div style="width:80px; height:80px; border-radius:50%; background:linear-gradient(135deg, #f5a623 0%, #d48a1b 100%); display:flex; align-items:center; justify-content:center; color:white; font-size:1.8rem; font-weight:bold; margin:0 auto; box-shadow: 0 4px 6px -1px rgba(245, 166, 35, 0.3);">
          ${initials}
        </div>
        <h3 style="margin:1rem 0 0.5rem 0; color:#111827; font-size:1.3rem;">${u.name || 'Utilisateur'}</h3>
        <span style="background:${colors.bg}; color:${colors.text}; padding:4px 12px; border-radius:9999px; font-size:0.75rem; font-weight:700; text-transform:uppercase; letter-spacing:0.5px;">
          ${roleInfo}
        </span>
      </div>

      <div style="display:grid; gap:0.75rem; margin-bottom:1rem;">
        ${fieldsHtml}
      </div>

      ${billingHtml}

      <div style="display:flex; gap:0.75rem; justify-content:flex-end; margin-top:1.5rem;">
        <button onclick="document.getElementById('profile-modal').remove()" 
                style="padding:0.6rem 1.2rem; background:#f3f4f6; color:#374151; border:none; border-radius:6px; cursor:pointer; font-weight:600;">
          Fermer
        </button>
        <button onclick="openEditProfileModal(); document.getElementById('profile-modal').remove();" 
                style="padding:0.6rem 1.2rem; background:#f5a623; color:#0a1929; border:none; border-radius:6px; cursor:pointer; font-weight:600;">
          ✏️ Modifier
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // ✅ Attacher le lien "Modifier →" de la section facturation
  setTimeout(() => {
    const editLink = document.getElementById('billing-edit-link');
    if (editLink) {
      editLink.addEventListener('click', (e) => {
        e.preventDefault();
        const modal = document.getElementById('profile-modal');
        if (modal) modal.remove();
        setTimeout(() => {
          if (typeof window.openEditProfileModal === 'function') {
            window.openEditProfileModal();
          }
        }, 150);
      });
    }
  }, 50);
}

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
  else if (role === 'driver' || role === 'livreur') {
    const v = document.getElementById('view-driver');
    if (v) v.style.display = 'block';
    if (typeof window.showDriverDashboard === 'function') window.showDriverDashboard();
  }
  else if (role === 'admin') {
    const v = document.getElementById('view-admin');
    if (v) v.style.display = 'block';
    if (typeof adminTab === 'function') {
      const firstTab = document.querySelector('.admin-side li');
      adminTab('dashboard', firstTab);
    }
  }
};

/// ==========================================
// 6. DÉCLENCHEURS (CORRIGÉS - ATTENDRE app:ready)
// ==========================================

function initSessionRestore() {
  console.log("🔄 [SESSION] Initialisation...");

  const header = document.querySelector('header');
  const userSection = document.getElementById('user-section');

  if (!header || !userSection) {
    console.warn("⚠️ [SESSION] Header ou user-section pas prêt, attente de app:ready...");

    // ✅ Écouter app:ready au lieu de boucler
    document.addEventListener('app:ready', () => {
      setTimeout(forceRestoreSession, 200);
    }, { once: true });
    return;
  }

  console.log("✅ [SESSION] DOM prêt, restauration de session...");
  forceRestoreSession();
}

// ✅ Démarrer seulement après app:ready
if (window.APP_READY) {
  // App déjà prête (cas rare)
  setTimeout(initSessionRestore, 100);
} else {
  document.addEventListener('app:ready', () => {
    setTimeout(initSessionRestore, 200);
  }, { once: true });
}

console.log("✅ [17-session-restore] Module chargé, en attente de app:ready");