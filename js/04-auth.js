// ==========================================
// 🔐 FICHIER 04 : AUTHENTIFICATION
// ==========================================
// Rôle : Login, Register, Logout, Interface utilisateur
// ==========================================

console.log("🔄 [04-auth.js] Chargement des fonctions d'authentification...");

// Show the banner welcome only for a real login/registration, never for a
// restored session. The adapter is optional so authentication keeps working
// if the banner scripts are unavailable.
function showFreshLoginBanner(user) {
  if (!user) return;
  if (window.RuralGoBannerState &&
    typeof window.RuralGoBannerState.welcome === 'function') {
    window.RuralGoBannerState.welcome(user);
  }
}

// Older localStorage sessions may not contain profile.status. Fetch it once
// before store/driver banner synchronization. Never invent an approved status.
window.ensureCurrentUserStatus = async function () {
  const user = window.currentUser;
  if (!user || !user.id || user.status) return user;
  if (typeof supabaseClient === 'undefined') return user;

  try {
    const { data: profile, error } = await supabaseClient
      .from('profiles')
      .select('status, payment_status, selected_plan_id, vehicle')
      .eq('id', user.id)
      .maybeSingle();

    if (error) throw error;

    if (profile) {
      Object.assign(user, profile);

      if (typeof currentUser !== 'undefined' && currentUser) {
        Object.assign(currentUser, profile);
      }

      localStorage.setItem('currentUser', JSON.stringify(user));
    }
  } catch (error) {
    console.warn('⚠️ [AUTH] Statut du compte indisponible :', error);
  }

  return user;
};

// ==========================================
// 🔐 MODALE DE CHOIX DE TYPE DE COMPTE
// ==========================================
function openChooseTypeModal() {
  selectedAccountType = null;
  document.querySelectorAll('.account-type').forEach(t => t.classList.remove('selected'));
  const continueBtn = document.getElementById('continue-type-btn');
  if (continueBtn) continueBtn.disabled = true;
  openModal('choose-type-modal');
}

function selectAccountType(type, element) {
  selectedAccountType = type;
  document.querySelectorAll('.account-type').forEach(el => el.classList.remove('selected'));
  if (element) element.classList.add('selected');
  const continueBtn = document.getElementById('continue-type-btn');
  if (continueBtn) continueBtn.disabled = false;
  console.log('Type de compte sélectionné :', type);
}

function continueToRegister() {
  closeModal('choose-type-modal');
  if (selectedAccountType === 'client') {
    openModal('register-client-modal');
    setTimeout(() => initAutocomplete('rc-address', 'rc-address-suggestions'), 100);
  } else if (selectedAccountType === 'driver') {
    openModal('register-driver-modal');
  } else if (selectedAccountType === 'store') {
    openModal('register-store-modal');
    setTimeout(() => initAutocomplete('rs-address', 'rs-address-suggestions'), 100);
  }
}

function openLoginModal() {
  openModal('login-modal');
}

// ==========================================
// 📝 INSCRIPTION CLIENT
// ==========================================
async function registerClient(e) {
  e.preventDefault();

  const email = document.getElementById('rc-email').value.trim();
  const password = correctPassword(document.getElementById('rc-pass').value);
  const name = document.getElementById('rc-name').value.trim();
  const phone = document.getElementById('rc-phone').value.trim();
  const addressInput = document.getElementById('rc-address');

  // 1. Créer le compte d'authentification
  const { data: authData, error: authError } = await supabaseClient.auth.signUp({
    email,
    password,
    options: { data: { name, role: 'client' } }
  });

  if (authError) {
    console.error("❌ Erreur d'inscription auth:", authError);
    showToast('❌ Erreur: ' + authError.message);
    return;
  }

  // ✅ NOUVELLE VERSION : GPS forcés en nombres
  const finalLat = addressInput._lat
    ? parseFloat(addressInput._lat)
    : (userPosition?.lat ? parseFloat(userPosition.lat) : null);
  const finalLng = addressInput._lng
    ? parseFloat(addressInput._lng)
    : (userPosition?.lng ? parseFloat(userPosition.lng) : null);

  console.log("📍 [INSCRIPTION] GPS finaux :", finalLat, finalLng);

  const { error: dbError } = await supabaseClient.from('profiles').insert({
    id: authData.user.id,
    role: 'client',
    email: email,
    name: name,
    phone: phone,
    address: addressInput.value,
    lat: finalLat,
    lng: finalLng,
    status: 'approved'
  });

  if (dbError) {
    console.error("❌ Erreur d'insertion profil:", dbError);
    showToast('❌ Erreur: ' + dbError.message);
    return;
  }

  // 3. Mettre à jour l'état local
  currentUser = {
    id: authData.user.id,
    role: 'client',
    name: name,
    email: email,
    phone: phone,
    address: addressInput.value,
    lat: addressInput._lat || userPosition?.lat,
    lng: addressInput._lng || userPosition?.lng,
    status: 'approved',
    createdAt: new Date().toISOString()
  };

  // 4. Finalisation
  // Keep the legacy variable, window.currentUser, and localStorage in sync.
  window.currentUser = currentUser;
  localStorage.setItem('currentUser', JSON.stringify(currentUser));

  closeModal('register-client-modal');
  showUserInterface();
  showFreshLoginBanner(currentUser);
  showToast('✅ Bienvenue ' + name.split(' ')[0] + ' !');
}

function correctPassword(pass) {
  return typeof pass === 'string' ? pass : String(pass);
}

// ==========================================
// 🏪 INSCRIPTION COMMERCE
// ==========================================
// ==========================================
// 🏪 INSCRIPTION COMMERCE (AVEC GPS)
// ==========================================
async function registerStore(event) {
  event.preventDefault();

  // 1. Récupérer tous les champs du formulaire
  const name = document.getElementById('rs-name').value.trim();
  const type = document.getElementById('rs-type').value;
  const owner = document.getElementById('rs-owner').value.trim();
  const email = document.getElementById('rs-email').value.trim();
  const pass = document.getElementById('rs-pass').value;
  const passConfirm = document.getElementById('rs-pass-confirm').value;
  const phone = document.getElementById('rs-phone').value.trim();
  const addressInput = document.getElementById('rs-address');
  const address = addressInput.value.trim();
  const forfaitChoisi = document.getElementById('rs-forfait').value;

  // 2. Validation des champs
  if (pass !== passConfirm) { showToast('❌ Les mots de passe ne correspondent pas'); return; }
  if (pass.length < 6) { showToast('❌ Le mot de passe doit contenir au moins 6 caractères'); return; }
  if (!name || !type || !owner || !email || !phone || !address || !forfaitChoisi) {
    showToast('❌ Veuillez remplir tous les champs');
    return;
  }

  // 3. Déterminer l'ID du forfait choisi
  let planId = null;
  if (forfaitChoisi === 'essai') planId = 1;
  else if (forfaitChoisi === 'base') planId = 2;
  else if (forfaitChoisi === 'croissance') planId = 3;
  else if (forfaitChoisi === 'partenaire') planId = 4;

  if (!planId) { showToast('❌ Forfait invalide'); return; }

  // 🔥 4. RÉCUPÉRER LES GPS DU COMMERCE
  let storeLat = addressInput._lat || null;
  let storeLng = addressInput._lng || null;

  console.log("📍 [INSCRIPTION COMMERCE] GPS avant géocodage - Lat:", storeLat, "Lng:", storeLng);

  // 🔥 GÉOCODAGE AUTOMATIQUE SI GPS MANQUANTS
  if ((!storeLat || !storeLng) && address && address.length > 5) {
    showToast('🔍 Localisation de votre commerce...');
    try {
      const searchQuery = `${address}, Québec, Canada`;
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(searchQuery)}&limit=1&lang=fr`;
      const response = await fetch(url);
      const data = await response.json();

      if (data && data.features && data.features.length > 0) {
        const coords = data.features[0].geometry.coordinates; // [longitude, latitude]
        storeLat = parseFloat(coords[1]);
        storeLng = parseFloat(coords[0]);
        console.log("✅ [INSCRIPTION COMMERCE] GPS trouvés automatiquement :", storeLat, storeLng);
      }
    } catch (err) {
      console.warn("⚠️ [INSCRIPTION COMMERCE] Erreur géocodage:", err);
    }
  }

  try {
    showToast('📨 Création de votre compte en cours...');

    // 5. Créer le compte d'authentification
    const { data: authData, error: authError } = await supabaseClient.auth.signUp({
      email: email,
      password: pass,
      options: { data: { role: 'store', name: owner } }
    });

    if (authError) throw authError;

    // 6. Créer le profil dans la table 'profiles' AVEC payment_status
    const { error: profileError } = await supabaseClient.from('profiles').insert({
      id: authData.user.id,
      email: email,
      role: 'store',
      name: owner,
      phone: phone,
      address: address,
      status: 'pending',
      payment_status: 'unpaid', // 🔥 CRUCIAL : On marque comme non payé par défaut
      selected_plan_id: planId
    });

    if (profileError) throw profileError;

    // 🔥 7. CRÉER LE COMMERCE AVEC LES GPS (CORRIGÉ : owner_id au lieu de user_id)
    const storeData = {
      owner_id: authData.user.id, // ✅ CORRECTION ICI
      name: name,
      type: type,
      address: address,
      phone: phone,
      status: 'pending'
    };

    // Ajouter les GPS seulement s'ils sont valides
    if (storeLat && storeLng && !isNaN(storeLat) && !isNaN(storeLng)) {
      storeData.lat = parseFloat(storeLat);
      storeData.lng = parseFloat(storeLng);
      console.log("✅ [INSCRIPTION COMMERCE] GPS envoyés à Supabase :", storeData.lat, storeData.lng);
    } else {
      console.warn("⚠️ [INSCRIPTION COMMERCE] Inscription sans GPS. Le commerce pourra les ajouter plus tard.");
    }

    const { error: storeError } = await supabaseClient.from('stores').insert(storeData);
    if (storeError) {
      console.error('⚠️ Erreur création store:', storeError);
    }

    // 8. Notifier les admins
    const { data: admins } = await supabaseClient.from('profiles').select('id').eq('role', 'admin');
    if (admins) {
      for (const admin of admins) {
        await showNotification('Nouvelle inscription commerce', `Le commerce "${name}" demande une validation.`, 'info', admin.id);
      }
    }

    // 🔥 9. CONNECTER AUTOMATIQUEMENT ET REDIRIGER VERS LE PAIEMENT
    currentUser = {
      id: authData.user.id,
      email: email,
      role: 'store',
      name: owner,
      storeName: name, // 🔥 AJOUT CRUCIAL : On sauvegarde le nom du commerce ici !
      status: 'pending',
      payment_status: 'unpaid', // 🔥 Force la redirection vers le paiement
      phone: phone,
      address: address,
      selected_plan_id: planId
    };
    window.currentUser = currentUser;
    localStorage.setItem('currentUser', JSON.stringify(currentUser));

    closeModal('register-store-modal');
    showToast('✅ Compte créé avec succès !');

    // 🔥 Déclenche l'affichage qui va détecter "unpaid" et ouvrir la page de paiement
    setTimeout(() => {
      showUserInterface();
      // A pending store receives pending-validation copy from the adapter.
      showFreshLoginBanner(currentUser);
    }, 500);

  } catch (err) {
    console.error('❌ Erreur inscription commerce:', err);
    showToast('❌ Erreur : ' + err.message);
  }
}

// ==========================================
// 🚗 INSCRIPTION LIVREUR
// ==========================================
async function registerDriver(e) {
  e.preventDefault();

  const email = document.getElementById('rd-email').value;
  const password = correctPassword(document.getElementById('rd-pass').value);
  const name = document.getElementById('rd-name').value;
  const phone = document.getElementById('rd-phone').value;
  const vehicle = document.getElementById('rd-vehicle').value;

  const { data: authData, error: authError } = await supabaseClient.auth.signUp({
    email,
    password,
    options: { data: { name, role: 'livreur' } }
  });

  if (authError) {
    console.error("❌ Erreur Auth:", authError);
    showToast('❌ Erreur: ' + authError.message);
    return;
  }

  const { error: profileError } = await supabaseClient.from('profiles').insert({
    id: authData.user.id,
    email: email,
    role: 'livreur',
    name: name,
    phone: phone,
    vehicle: vehicle,
    status: 'pending'
  });

  if (profileError) {
    console.error("❌ Erreur création profil:", profileError);
    showToast('❌ Erreur profil: ' + profileError.message);
    return;
  }

  // Notifier les admins
  try {
    const { data: admins } = await supabaseClient.from('profiles').select('id').eq('role', 'admin');
    if (admins && admins.length > 0) {
      for (const admin of admins) {
        if (typeof showNotification === 'function') {
          await showNotification('Nouvelle inscription livreur', `Le livreur "${name}" demande une validation.`, 'info', admin.id);
        }
      }
    }
  } catch (notifErr) {
    console.warn("⚠️ Erreur d'envoi de notification:", notifErr);
  }

  closeModal('register-driver-modal');
  showToast('📨 Demande envoyée ! En attente d\'approbation.');
}

// ==========================================
// 🔑 CONNEXION
// ==========================================
// ==========================================
// 🔑 CONNEXION (VERSION CORRIGÉE & COMPLÈTE)
// ==========================================
async function loginUser(event) {
  event.preventDefault();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-pass').value;

  if (!email || !password) {
    showToast('❌ Veuillez remplir tous les champs');
    return;
  }

  try {
    console.log("🔑 [LOGIN] Début de la connexion pour :", email);

    // 1. Connexion Supabase
    const { data: authData, error: authError } = await supabaseClient.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (authError) {
      console.error("❌ [LOGIN] Erreur Auth Supabase :", authError);
      showToast('❌ Email ou mot de passe incorrect');
      return;
    }

    console.log("✅ [LOGIN] Auth réussie. ID utilisateur :", authData.user.id);

    // 2. Récupération du profil
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profileError || !profile) {
      console.error("❌ [LOGIN] Erreur profil :", profileError);
      showToast('❌ Profil introuvable dans la base de données');
      return;
    }

    console.log("✅ [LOGIN] Profil récupéré :", profile);

    // 3. Construction de l'objet utilisateur
    const userToSave = {
      id: profile.id,
      email: profile.email,
      name: profile.name || 'Utilisateur',
      phone: profile.phone || '',
      address: profile.address || '',
      lat: profile.lat || null,
      lng: profile.lng || null,
      role: profile.role || 'client',
      wallet_balance: parseFloat(profile.wallet_balance || 0),
      is_senior: !!profile.is_senior,            // ✅ NEW
      is_first_nation: !!profile.is_first_nation, // ✅ NEW
      status: profile.status || 'approved',
      status: profile.status || 'approved',
      payment_status: profile.payment_status || null,
      selected_plan_id: profile.selected_plan_id || null,
      vehicle: profile.vehicle || '',
      created_at: profile.created_at
    };

    // 4. SAUVEGARDE EXPLICITE DANS LOCALSTORAGE
    localStorage.setItem('currentUser', JSON.stringify(userToSave));
    window.currentUser = userToSave;
    if (typeof currentUser !== 'undefined') currentUser = userToSave;

    syncCartVisibility();

    console.log("💾 [LOGIN] Utilisateur sauvegardé :", userToSave.name, userToSave.role);

    // 5. Fermeture de la modale
    closeModal('login-modal');
    showToast('✅ Connexion réussie !');

    // 6. ✅ REDIRECTION SÉQUENCÉE (après que le DOM est prêt)
    console.log("🎯 [LOGIN] Début de la redirection...");

    // Étape 1 : Mettre à jour l'interface (header, menu)
    setTimeout(() => {
      console.log("📱 [LOGIN] Étape 1/3 : updateAuthUI()");
      if (typeof updateAuthUI === 'function') {
        updateAuthUI(userToSave);
      } else {
        console.warn("⚠️ [LOGIN] updateAuthUI() non disponible");
      }
    }, 200);

    // Étape 2 : Rediriger vers le dashboard du rôle
    setTimeout(() => {
      console.log("🎯 [LOGIN] Étape 2/3 : redirectToRoleDashboard()");
      if (typeof redirectToRoleDashboard === 'function') {
        redirectToRoleDashboard(userToSave);
      } else {
        console.warn("⚠️ [LOGIN] redirectToRoleDashboard() non disponible");
      }

      // Fresh credentials only. Session restoration never reaches this call.
      showFreshLoginBanner(userToSave);
    }, 400);

    // Étape 3 : Initialiser les notifications
    setTimeout(() => {
      console.log("🔔 [LOGIN] Étape 3/3 : initNotifications()");
      if (typeof initNotifications === 'function') {
        initNotifications();
      } else {
        console.warn("⚠️ [LOGIN] initNotifications() non disponible");
      }
    }, 600);

    console.log("✅ [LOGIN] Processus de connexion terminé pour", userToSave.role);

  } catch (error) {
    console.error("❌ [LOGIN] Erreur fatale :", error);
    showToast('❌ Une erreur inattendue est survenue');
  }
}

// ==========================================
// 🚪 DÉCONNEXION
// ==========================================
async function logout() {
  console.log("🚪 [DÉCONNEXION] Début du processus...");
  try {
    await supabaseClient.auth.signOut({ scope: 'global' }).catch(err => {
      if (!err.message.includes('403')) console.warn("⚠️ Info déconnexion:", err);
    });
  } catch (err) {
    console.warn("⚠️ Erreur Supabase lors de la déconnexion:", err);
  }

  // ✅ VIDER LE PANIER (toutes les clés historiques)
  window.cart = [];
  if (window.appData) window.appData.cart = [];
  ['ruralgo_cart', 'cart', 'rg_cart'].forEach(k => {
    try { localStorage.removeItem(k); } catch (e) {}
  });

  currentUser = null;
  window.currentUser = null;
  localStorage.removeItem('currentUser');

  syncCartVisibility();

  if (window.notifIntervalId) {
    clearInterval(window.notifIntervalId);
    window.notifIntervalId = null;
  }
  window.location.replace('/');
}

// ==========================================
// 👤 INTERFACE UTILISATEUR (STANDARDISÉE)
// ==========================================
function showUserInterface() {
  // 🛡️ BOUCLIER : protège la page de remerciement
  if (typeof isThankYouPageActive !== 'undefined' && isThankYouPageActive) {
    console.log("🛡️ [BOUCLIER] showUserInterface bloqué");
    return;
  }

  // ✅ Utiliser window.currentUser pour la cohérence
  const user = window.currentUser || currentUser;
  if (!user || !user.id) {
    console.warn("⚠️ showUserInterface : personne de connecté");
    return;
  }

  console.log("👤 [AUTH] showUserInterface appelé pour", user.role);

  // ✅ Utiliser updateAuthUI si disponible (nouveau système)
  if (typeof updateAuthUI === 'function') {
    updateAuthUI(user);
  }

  // ✅ Utiliser redirectToRoleDashboard si disponible
  if (typeof redirectToRoleDashboard === 'function') {
    setTimeout(() => {
      redirectToRoleDashboard(user);
    }, 100);
  }

  // ✅ Initialiser les notifications
  if (typeof initNotifications === 'function') {
    initNotifications();
  }
}

// ==========================================
// 🔧 FONCTIONS UTILITAIRES AUTH
// ==========================================
async function ensureStoreExists() {
  if (!currentUser || currentUser.role !== 'store') return;

  try {
    const { data: existingStore } = await supabaseClient
      .from('stores')
      .select('id')
      .eq('owner_id', currentUser.id)
      .maybeSingle();

    if (existingStore) return;

    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', currentUser.id)
      .single();

    if (!profile) return;

    await supabaseClient.from('stores').insert({
      owner_id: currentUser.id,
      name: profile.name || 'Mon Commerce',
      type: 'Commerce',
      address: profile.address || '',
      phone: profile.phone || '',
      email: profile.email || '',
      status: profile.status || 'pending',
      forfait: profile.selected_plan_id || 1
    });
  } catch (err) {
    console.error("❌ Erreur ensureStoreExists:", err);
  }
}

async function diagnosticComplet() {
  console.log("🔍 ===== DIAGNOSTIC COMPLET =====");
  if (!currentUser) return;

  try {
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', currentUser.id)
      .single();

    if (profile) console.log("✅ Profil OK:", profile.status);

    if (currentUser.role === 'store') {
      const { data: store } = await supabaseClient
        .from('stores')
        .select('*')
        .eq('owner_id', currentUser.id)
        .maybeSingle();

      if (!store) {
        await supabaseClient.from('stores').insert({
          owner_id: currentUser.id,
          name: profile.name || 'Mon Commerce',
          type: 'Commerce',
          address: profile.address || '',
          phone: profile.phone || '',
          status: 'active',
          forfait: profile.selected_plan_id || 1,
          icon: '🏪'
        });
      }
    }

    console.log("🔍 ===== DIAGNOSTIC TERMINÉ =====");
  } catch (err) {
    console.error("❌ Erreur diagnostic:", err);
  }
}

// ==========================================
// 💳 ÉCRAN DE PAIEMENT FORFAIT
// ==========================================
async function showStorePaymentScreen() {
  console.log("🔍 DEBUG PAIEMENT - Chargement des forfaits...");

  const { data: plans, error } = await supabaseClient
    .from('plans')
    .select('*')
    .eq('is_active', true)
    .order('price', { ascending: true });

  if (error) {
    console.error("❌ Erreur chargement forfaits:", error);
    showToast('❌ Erreur: ' + error.message);
    return;
  }

  if (!plans || plans.length === 0) {
    showToast('⚠️ Aucun forfait disponible.');
    return;
  }

  const selectedPlanId = currentUser.selected_plan_id;
  const planNames = { 1: 'Essai', 2: 'Base', 3: 'Croissance', 4: 'Partenaires Plus' };
  const chosenName = planNames[selectedPlanId] || 'inconnu';

  const plansHtml = plans.map(plan => {
    const featuresHtml = plan.features && Array.isArray(plan.features)
      ? plan.features.map(f => `<li style="margin-bottom:0.5rem">✅ ${f}</li>`).join('')
      : '<li style="margin-bottom:0.5rem">ℹ️ Détails du forfait</li>';

    const btnText = plan.price === 0 ? '🎁 Activer l\'essai gratuit' : `💳 Payer ${plan.price}$ / mois`;
    const isChosen = plan.id === selectedPlanId;
    const borderColor = isChosen ? '#f5a623' : '#e0e0e0';
    const bg = isChosen ? '#fff9f0' : 'white';
    const badge = isChosen ? '<div style="background:#f5a623;color:white;padding:4px 8px;border-radius:4px;font-size:0.8rem;margin-bottom:8px;display:inline-block;">⭐ Votre choix</div>' : '';

    return `
      <div style="border: 3px solid ${borderColor}; border-radius: 12px; padding: 1.5rem; text-align: center; background: ${bg};">
        ${badge}
        <h3 style="color: #0a1929; margin-bottom: 0.5rem;">${plan.name}</h3>
        <div style="font-size: 2rem; font-weight: bold; color: #f5a623; margin-bottom: 1rem;">
          ${plan.price === 0 ? 'GRATUIT' : plan.price + ' $<span style="font-size:1rem;color:#666">/mois</span>'}
        </div>
        <ul style="text-align: left; color: #666; margin-bottom: 1.5rem; padding-left: 1.5rem; font-size: 0.9rem; list-style: none;">
          ${featuresHtml}
        </ul>
        <button class="btn-sm btn-green" style="width: 100%; font-weight: bold; cursor: pointer;" onclick="handlePlanSelection(${plan.id}, ${plan.price})">
          ${btnText}
        </button>
      </div>
    `;
  }).join('');

  const modal = document.createElement('div');
  modal.className = 'modal-bg show';
  modal.id = 'store-payment-modal';
  modal.style.zIndex = '9999';
  modal.innerHTML = `
    <div class="modal" style="max-width: 900px;">
      <h2 style="color: #0a1929; margin-bottom: 0.5rem;">🎉 Votre compte a été approuvé !</h2>
      <p style="color: #666; margin-bottom: 1rem;">L'administrateur a validé votre demande.</p>
      <div style="background: #e6f7ff; border: 1px solid #91d5ff; padding: 1rem; border-radius: 8px; margin-bottom: 2rem; text-align: center;">
        <p style="margin: 0; color: #0050b3; font-weight: bold;">
          Forfait sélectionné : <span style="color: #f5a623; font-size: 1.2rem;">${chosenName}</span>
        </p>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.5rem; margin-bottom: 2rem;">
        ${plansHtml}
      </div>
      <div style="text-align: right;">
        <button class="btn-sm btn-gray" onclick="document.getElementById('store-payment-modal').remove(); supabaseClient.auth.signOut(); currentUser=null; location.reload();">🚪 Se déconnecter</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
}

async function handlePlanSelection(planId, price) {
  if (!currentUser) return;

  showToast('⏳ Préparation du paiement...');

  try {
    const { data, error } = await supabaseClient.functions.invoke('create-subscription', {
      body: {
        planId: planId,
        userEmail: currentUser.email
      }
    });

    if (error) throw error;

    if (data.success && data.redirect) {
      showToast('✅ Forfait Essai activé !');
      document.getElementById('store-payment-modal').remove();
      showUserInterface();
    } else if (data.url) {
      window.location.href = data.url;
    } else {
      throw new Error('Réponse inattendue du serveur');
    }
  } catch (err) {
    console.error('Erreur paiement forfait:', err);
    showToast('❌ Erreur : ' + err.message);
  }
}




// ==========================================
// 👤 VOIR MON PROFIL (Robuste & Auto-création du modal)
// ==========================================
window.showProfile = async function() {
  // 1. Vérification de connexion
  if (!window.currentUser || !window.currentUser.id) {
    showToast("🔑 Veuillez vous connecter.");
    return;
  }

  // 2. Récupération des données fraîches (évite le cache localStorage)
  let u = window.currentUser;
  try {
    const { data, error } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', u.id)
      .maybeSingle();
    
    if (data && !error) {
      u = { ...u, ...data };
      window.currentUser = u;
      localStorage.setItem('currentUser', JSON.stringify(u));
    }
  } catch (e) { 
    console.warn("⚠️ Erreur de rafraîchissement du profil:", e); 
  }

  console.log("👤 [PROFILE] Affichage pour le rôle:", u.role);

  // 3. Création automatique du modal s'il n'existe pas dans le HTML
  let modal = document.getElementById('view-profile-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'view-profile-modal';
    modal.className = 'modal-bg';
    modal.style.zIndex = '99999';
    modal.innerHTML = `
      <div class="modal" style="max-width: 520px; position: relative;">
        <button onclick="document.getElementById('view-profile-modal').style.display='none'" 
                style="position:absolute; top:15px; right:15px; background:none; border:none; font-size:1.5rem; cursor:pointer; color:#6b7280;">✕</button>
        <div id="view-profile-body" style="padding: 1rem;"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  const body = document.getElementById('view-profile-body');
  if (!body) return;

  // 4. Préparation des données
  const initials = (u.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  
  // ✅ Vérification stricte : Client uniquement (insensible à la casse)
  const isClient = u.role && u.role.toLowerCase() === 'client';
  
  let billingSection = '';
  
  // 5. Construction de la section facturation (UNIQUEMENT pour les clients)
  if (isClient) {
    const sBadge = u.is_senior 
      ? '<span style="background:#dbeafe; color:#1e40af; padding:4px 10px; border-radius:12px; font-size:0.8rem; font-weight:600;">👵 65+ actif</span>'
      : '<span style="background:#f3f4f6; color:#6b7280; padding:4px 10px; border-radius:12px; font-size:0.8rem;">👵 65+ inactif</span>';
    
    const fnBadge = u.is_first_nation
      ? '<span style="background:#fef3c7; color:#92400e; padding:4px 10px; border-radius:12px; font-size:0.8rem; font-weight:600;">🪶 Exonération taxes</span>'
      : '<span style="background:#f3f4f6; color:#6b7280; padding:4px 10px; border-radius:12px; font-size:0.8rem;">🪶 Exonération taxes inactive</span>';

    billingSection = `
      <div style="margin-top:1.5rem; padding:1rem; background:#f8fafc; border-radius:8px; border:1px solid #e2e8f0;">
        <div style="font-size:0.75rem; color:#6b7280; text-transform:uppercase; font-weight:700; margin-bottom:0.75rem; letter-spacing:0.5px;">
          🎯 Options de facturation
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom: 0.75rem;">
          ${sBadge}
          ${fnBadge}
        </div>
        <div style="font-size:0.8rem; color:#64748b;">
          Ces options s'appliquent automatiquement à vos commandes. 
          <a href="#" onclick="document.getElementById('view-profile-modal').style.display='none'; setTimeout(()=> window.openEditProfileModal && window.openEditProfileModal(), 200); return false;" 
             style="color:#f5a623; font-weight:600; text-decoration:none;">
             Modifier ces options →
          </a>
        </div>
      </div>
    `;
  }

  // 6. Injection du HTML
  body.innerHTML = `
    <div style="text-align:center; margin-bottom:1.5rem; margin-top: 1rem;">
      <div style="width:80px; height:80px; border-radius:50%; background:linear-gradient(135deg, #f5a623 0%, #d48a1b 100%); display:flex; align-items:center; justify-content:center; color:white; font-size:1.8rem; font-weight:bold; margin:0 auto; box-shadow: 0 4px 6px -1px rgba(245, 166, 35, 0.3);">
        ${initials}
      </div>
      <h4 style="margin:1rem 0 0.5rem 0; color:#111827; font-size:1.2rem;">${u.name || 'Utilisateur'}</h4>
      <span style="background:#e2e8f0; color:#475569; padding:4px 12px; border-radius:9999px; font-size:0.75rem; font-weight:700; text-transform:uppercase;">
        ${u.role || 'Utilisateur'}
      </span>
    </div>

    <div style="display:grid; gap:1rem; font-size:0.9rem; background:#f9fafb; padding:1rem; border-radius:8px; border:1px solid #e5e7eb;">
      <div>
        <strong style="color:#6b7280; display:block; font-size:0.7rem; text-transform:uppercase; margin-bottom:2px;">Courriel</strong>
        <span style="color:#111827; font-weight:500;">${u.email || '-'}</span>
      </div>
      <div>
        <strong style="color:#6b7280; display:block; font-size:0.7rem; text-transform:uppercase; margin-bottom:2px;">Téléphone</strong>
        <span style="color:#111827; font-weight:500;">${u.phone || '-'}</span>
      </div>
      <div>
        <strong style="color:#6b7280; display:block; font-size:0.7rem; text-transform:uppercase; margin-bottom:2px;">Adresse</strong>
        <span style="color:#111827; font-weight:500;">${u.address || '-'}</span>
      </div>
      ${isClient ? `
      <div>
        <strong style="color:#6b7280; display:block; font-size:0.7rem; text-transform:uppercase; margin-bottom:2px;">Solde du portefeuille</strong>
        <span style="color:#16a34a; font-weight:bold; font-size:1.1rem;">${parseFloat(u.wallet_balance||0).toFixed(2)} $</span>
      </div>` : ''}
    </div>

    ${billingSection}
  `;

  // 7. Affichage du modal
  modal.style.display = 'flex';
  modal.style.alignItems = 'center';
  modal.style.justifyContent = 'center';
};

// ==========================================
// ✏️ TRANSITION VERS LA MODALE D'ÉDITION
// ==========================================
window.openEditProfileFromView = function() {
  if (typeof closeModal === 'function') {
    closeModal('view-profile-modal');
  } else {
    const modal = document.getElementById('view-profile-modal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.remove('show');
    }
  }
  
  // Petit délai pour laisser la modale de vue se fermer proprement
  setTimeout(() => {
    if (typeof openEditProfileModal === 'function') {
      openEditProfileModal();
    } else {
      showToast("⚠️ La modale d'édition n'est pas disponible.");
    }
  }, 200);
};

// ==========================================
// 💾 SAUVEGARDE DU PROFIL (avec options facturation)
// ==========================================
async function saveProfile(event) {
  if (event) event.preventDefault();
  if (!window.currentUser || !window.currentUser.id) {
    showToast('❌ Vous devez être connecté');
    return;
  }

  try {
    showToast('⏳ Enregistrement...');
    const updates = {
      name: document.getElementById('ep-name').value,
      phone: document.getElementById('ep-phone').value,
      address: document.getElementById('ep-address').value,
      is_senior: document.getElementById('ep-is-senior').checked,
      is_first_nation: document.getElementById('ep-is-first-nation').checked,
      updated_at: new Date().toISOString()
    };

    if (updates.address && updates.address !== window.currentUser.address) {
      try {
        const coords = await geocodeAddress(updates.address);
        if (coords) {
          updates.lat = coords.lat;
          updates.lng = coords.lng;
        }
      } catch (e) {
        console.warn("⚠️ Géocodage échoué");
      }
    }

    const { error } = await supabaseClient
      .from('profiles')
      .update(updates)
      .eq('id', window.currentUser.id);

    if (error) throw error;

    window.currentUser = { ...window.currentUser, ...updates };
    localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
    if (window.appData.currentUser) {
      window.appData.currentUser = { ...window.appData.currentUser, ...updates };
    }

    showToast('✅ Profil mis à jour');
    closeModal('edit-profile-modal');
    if (typeof updateWalletDisplay === 'function') updateWalletDisplay();
    if (typeof recalculateCartTotal === 'function') recalculateCartTotal();
  } catch (error) {
    console.error('❌ Erreur saveProfile:', error);
    showToast('❌ Erreur : ' + error.message);
  }
}

// ==========================================
// 📖 OUVERTURE DU MODAL PROFIL
// ==========================================
async function openEditProfileModal() {
  if (!window.currentUser || !window.currentUser.id) {
    showToast('❌ Vous devez être connecté');
    return;
  }

  try {
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', window.currentUser.id)
      .single();
    if (profile) {
      window.currentUser = { ...window.currentUser, ...profile };
      localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
    }
  } catch (e) {
    console.warn("⚠️ Refresh profil:", e);
  }

  document.getElementById('ep-name').value = window.currentUser.name || '';
  document.getElementById('ep-phone').value = window.currentUser.phone || '';
  document.getElementById('ep-address').value = window.currentUser.address || '';
  document.getElementById('ep-is-senior').checked = window.currentUser.is_senior || false;
  document.getElementById('ep-is-first-nation').checked = window.currentUser.is_first_nation || false;

  openModal('edit-profile-modal');
}

window.openEditProfileModal = openEditProfileModal;
window.saveProfile = saveProfile;




// ==========================================
// ✅ FIN DU CHARGEMENT
// ==========================================
// ==========================================
// 🔓 GESTION DU MOT DE PASSE OUBLIÉ
// ==========================================

async function requestPasswordReset() {
  const email = prompt("Entrez votre adresse email pour recevoir un lien de réinitialisation :");
  if (!email || !email.includes('@')) {
    showToast('❌ Veuillez entrer une adresse email valide.');
    return;
  }

  try {
    showToast('⏳ Envoi du lien en cours...');
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });

    if (error) throw error;
    showToast('✅ Email envoyé ! Vérifiez votre boîte de réception (et les spams).');
  } catch (err) {
    console.error('❌ Erreur reset password:', err);
    showToast('❌ Erreur : ' + err.message);
  }
}

async function handlePasswordRecovery() {
  if (window.location.hash.includes('type=recovery') && window.location.hash.includes('access_token')) {
    console.log('🔓 Mode récupération de mot de passe activé.');

    const newPassword = prompt("🔒 Lien de récupération détecté !\n\nEntrez votre NOUVEAU mot de passe (min. 6 caractères) :");

    if (!newPassword || newPassword.length < 6) {
      showToast('❌ Le mot de passe doit contenir au moins 6 caractères.');
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    try {
      showToast('⏳ Mise à jour du mot de passe...');
      const { error } = await supabaseClient.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      showToast('✅ Mot de passe mis à jour avec succès ! Vous pouvez maintenant vous connecter.');
      window.history.replaceState({}, document.title, window.location.pathname);

      setTimeout(() => {
        if (typeof openLoginModal === 'function') openLoginModal();
      }, 1000);

    } catch (err) {
      console.error('❌ Erreur mise à jour mot de passe:', err);
      showToast('❌ Erreur lors de la mise à jour : ' + err.message);
    }
  }
}

// Lancer la vérification au chargement de la page
handlePasswordRecovery();
// ==========================================
// 🛒 CONTRÔLE UNIQUE DU PANIER (ANTI-CLIGNOTEMENT)
// ==========================================
function syncCartVisibility() {
  const cart = document.getElementById('header-cart-container');
  if (!cart) return; // Si le panier n'existe pas encore, on attend

  const user = window.currentUser;

  // Règle stricte : VISIBLE uniquement si connecté ET rôle = client
  if (user && user.role === 'client') {
    cart.style.display = 'flex';
  } else {
    cart.style.display = 'none';
  }
}

// Initialisation au chargement de la page (récupère l'état depuis le localStorage)
(function initCartOnLoad() {
  if (!window.currentUser) {
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
      try { window.currentUser = JSON.parse(savedUser); } catch (e) { }
    }
  }
  // On applique la règle après un très court délai pour s'assurer que le header est chargé
  setTimeout(syncCartVisibility, 200);
  setTimeout(syncCartVisibility, 800); // Sécurité anti-clignotement
})();
console.log("✅ [04-auth.js] Fonctions d'authentification chargées !");