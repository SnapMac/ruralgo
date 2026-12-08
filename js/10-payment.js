// ==========================================
// 💳 FICHIER 10 : PAIEMENTS + INITIALISATION
// ==========================================
// Rôle : Wallet, Stripe, page remerciement, démarrage
// ==========================================

console.log("🔄 [10-payment.js] Chargement des paiements et initialisation...");

// ==========================================
// 🌐 EXPOSITION GLOBALE IMMÉDIATE
// ==========================================
// Ces stubs garantissent que les fonctions existent
// même si le fichier n'est pas encore complètement chargé

window.openDepositModal = window.openDepositModal || function() {
  console.warn("⏳ [PAYMENT] Module en cours de chargement...");
  if (typeof showToast === 'function') {
    showToast('⏳ Chargement du module paiement...');
  }
};

window.confirmDeposit = window.confirmDeposit || function() {
  console.warn("⏳ [PAYMENT] Module en cours de chargement...");
};

window.closeDepositModal = window.closeDepositModal || function() {};
window.setDepositAmount = window.setDepositAmount || function() {};

// ==========================================
// 💰 WALLET - AFFICHAGE DU SOLDE
// ==========================================

/**
 * Met à jour l'affichage du solde wallet dans toute l'UI
 */
async function updateWalletDisplay() {
  if (!window.currentUser || !window.currentUser.id) {
    console.log("⚠️ [WALLET] Aucun utilisateur connecté");
    return;
  }

  console.log("🔄 [WALLET] Récupération du solde frais depuis Supabase...");

  try {
    const { data, error } = await supabaseClient
      .from('profiles')
      .select('wallet_balance')
      .eq('id', window.currentUser.id)
      .maybeSingle();

    if (error) {
      console.error("❌ [WALLET] Erreur lecture DB:", error);
      return;
    }

    if (data) {
      const freshBalance = parseFloat(data.wallet_balance || 0);
      console.log("📊 [WALLET] Solde frais DB:", freshBalance);

      // Mettre à jour le cache
      window.currentUser.wallet_balance = freshBalance;
      localStorage.setItem('currentUser', JSON.stringify(window.currentUser));

      console.log("✅ [WALLET] Cache mis à jour");

      // Mettre à jour TOUS les éléments DOM qui affichent le solde
      const balanceSelectors = [
        '#wallet-balance',
        '#dropdown-wallet-balance',
        '#thank-you-balance',
        '[data-wallet-balance]',
        '.wallet-balance-display'
      ];

      let updatedCount = 0;
      balanceSelectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(el => {
          if (el) {
            el.textContent = freshBalance.toFixed(2);
            updatedCount++;
          }
        });
      });

      console.log(`✅ [WALLET] ${updatedCount} élément(s) DOM mis à jour`);

      // Dispatch événement custom
      window.dispatchEvent(new CustomEvent('wallet-updated', {
        detail: { balance: freshBalance }
      }));
    }
  } catch (err) {
    console.error("❌ [WALLET] Erreur critique:", err);
  }
}

/**
 * Force refresh agressif du wallet (après paiement Stripe)
 */
async function forceRefreshWallet() {
  console.log("🔄 [WALLET] Force refresh déclenché...");
  
  if (!window.currentUser || !window.currentUser.id) {
    console.warn("⚠️ [WALLET] Pas d'utilisateur connecté");
    return;
  }
  
  try {
    // 1. Lire directement de la DB
    const { data: profile, error } = await supabaseClient
      .from('profiles')
      .select('wallet_balance')
      .eq('id', window.currentUser.id)
      .single();
    
    if (error) {
      console.error("❌ [WALLET] Erreur lecture:", error);
      return;
    }
    
    const freshBalance = parseFloat(profile.wallet_balance || 0);
    console.log("📊 [WALLET] Solde frais:", freshBalance);
    
    // 2. Mettre à jour TOUS les caches
    window.currentUser.wallet_balance = freshBalance;
    localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
    
    // 3. Mettre à jour TOUS les éléments DOM
    const selectors = ['#wallet-balance', '#dropdown-wallet-balance', '#thank-you-balance', '[data-wallet-balance]'];
    selectors.forEach(selector => {
      document.querySelectorAll(selector).forEach(el => {
        if (el) el.textContent = freshBalance.toFixed(2);
      });
    });
    
    console.log("✅ [WALLET] Force refresh terminé");
    
  } catch (err) {
    console.error("❌ [WALLET] Erreur force refresh:", err);
  }
}

/**
 * Affiche le solde dans un toast
 */
function showWalletBalance() {
  if (!window.currentUser) {
    showToast('🔑 Veuillez vous connecter');
    return;
  }
  const balance = window.currentUser.wallet_balance || 0;
  showToast(`💰 Votre solde : ${balance.toFixed(2)} $`);
}

/**
 * Récupère le solde wallet depuis la DB
 */
async function getWalletBalance(userId) {
  const targetId = userId || window.currentUser?.id;
  if (!targetId) return 0;

  try {
    const { data, error } = await supabaseClient
      .from('profiles')
      .select('wallet_balance')
      .eq('id', targetId)
      .maybeSingle();

    if (error) {
      console.error("❌ [WALLET] Erreur getWalletBalance:", error);
      return 0;
    }

    return parseFloat(data?.wallet_balance || 0);
  } catch (err) {
    console.error("❌ [WALLET] Erreur critique:", err);
    return 0;
  }
}

// ==========================================
// 💰 WALLET - TRANSACTIONS (DEBIT/CREDIT)
// ==========================================

/**
 * Débit atomique du wallet via RPC
 */
async function deductFunds(amount, description = 'Paiement commande', userId = null) {
  const targetId = userId || window.currentUser?.id;
  if (!targetId) return { success: false, new_balance: 0, error: 'Utilisateur non connecté' };
  if (amount <= 0) return { success: false, new_balance: 0, error: 'Montant invalide' };

  try {
    console.log(`💸 [WALLET] Débit de ${amount}$ pour: ${description}`);

    const { data, error } = await supabaseClient
      .rpc('debit_wallet', {
        p_user_id: targetId,
        p_amount: parseFloat(amount.toFixed(2)),
        p_description: description
      });

    if (error) {
      console.error("❌ [WALLET] Erreur RPC debit_wallet:", error);

      // Fallback si table transactions manquante
      if (error.code === '42P01' || error.message?.includes('transactions')) {
        console.warn("⚠️ [WALLET] Table transactions manquante, fallback manuel...");
        return await deductFundsFallback(amount, description, targetId);
      }

      return { success: false, new_balance: 0, error: error.message };
    }

    const result = Array.isArray(data) ? data[0] : data;

    if (!result.success) {
      console.warn("⚠️ [WALLET] Débit refusé:", result.error_message);
      return {
        success: false,
        new_balance: parseFloat(result.new_balance || 0),
        error: result.error_message || 'Échec du débit'
      };
    }

    // Mettre à jour le cache local
    if (targetId === window.currentUser?.id) {
      window.currentUser.wallet_balance = parseFloat(result.new_balance);
      localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
      await updateWalletDisplay();
    }

    console.log(`✅ [WALLET] Débit réussi. Nouveau solde: ${result.new_balance}$`);
    return { success: true, new_balance: parseFloat(result.new_balance), error: null };

  } catch (err) {
    console.error("❌ [WALLET] Erreur critique deductFunds:", err);
    return { success: false, new_balance: 0, error: err.message };
  }
}

/**
 * Fallback : débit manuel sans logging dans transactions
 */
async function deductFundsFallback(amount, description, userId) {
  try {
    const { data: profile, error: fetchError } = await supabaseClient
      .from('profiles')
      .select('wallet_balance')
      .eq('id', userId)
      .single();

    if (fetchError) throw fetchError;

    const currentBalance = parseFloat(profile?.wallet_balance || 0);
    if (currentBalance < amount) {
      return { success: false, new_balance: currentBalance, error: 'Solde insuffisant' };
    }

    const newBalance = currentBalance - amount;
    const { error: updateError } = await supabaseClient
      .from('profiles')
      .update({ wallet_balance: newBalance })
      .eq('id', userId);

    if (updateError) throw updateError;

    if (userId === window.currentUser?.id) {
      window.currentUser.wallet_balance = newBalance;
      localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
      await updateWalletDisplay();
    }

    console.log(`✅ [WALLET FALLBACK] Débit réussi: ${newBalance}$`);
    return { success: true, new_balance: newBalance, error: null };

  } catch (err) {
    console.error("❌ [WALLET FALLBACK] Erreur:", err);
    return { success: false, new_balance: 0, error: err.message };
  }
}

/**
 * Crédit atomique du wallet via RPC
 */
async function addFunds(amount, description = 'Rechargement', userId = null) {
  const targetId = userId || window.currentUser?.id;
  if (!targetId) return { success: false, new_balance: 0, error: 'Utilisateur non connecté' };
  if (amount <= 0) return { success: false, new_balance: 0, error: 'Montant invalide' };

  try {
    const { data, error } = await supabaseClient
      .rpc('credit_wallet', {
        p_user_id: targetId,
        p_amount: parseFloat(amount.toFixed(2)),
        p_description: description
      });

    if (error) return { success: false, new_balance: 0, error: error.message };

    const result = Array.isArray(data) ? data[0] : data;

    if (!result.success) {
      return { success: false, new_balance: parseFloat(result.new_balance || 0), error: result.error_message };
    }

    if (targetId === window.currentUser?.id) {
      window.currentUser.wallet_balance = parseFloat(result.new_balance);
      localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
      await updateWalletDisplay();
    }

    return { success: true, new_balance: parseFloat(result.new_balance), error: null };

  } catch (err) {
    return { success: false, new_balance: 0, error: err.message };
  }
}

/**
 * Remboursement (annulation de commande)
 */
async function processRefund(userId, amount, description = 'Remboursement commande') {
  console.log(`↩️ [WALLET] Remboursement ${amount}$ pour user ${userId}`);
  return await addFunds(amount, description, userId);
}

// ==========================================
// 💳 MODAL DE RECHARGE
// ==========================================

/**
 * Ouvre le modal de recharge
 */
function openDepositModal() {
  console.log('💳 [DEPOSIT] Ouverture du modal de recharge...');

  if (!window.currentUser || !window.currentUser.id) {
    showToast('❌ Vous devez être connecté');
    return;
  }

  // Fermer un modal existant
  const existing = document.getElementById('deposit-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'deposit-modal';
  modal.className = 'modal-bg show';
  modal.innerHTML = `
    <div class="modal" style="max-width:500px">
      <h2 style="color:#0a1929;margin-bottom:1.5rem">💳 Recharger mon compte</h2>
      
      <div style="background:linear-gradient(135deg, #f5f1e8 0%, #fff9f0 100%);padding:1.5rem;border-radius:12px;margin-bottom:1.5rem;text-align:center;border:2px solid #f5a623">
        <div style="font-size:0.9rem;color:#666;margin-bottom:0.5rem">Solde actuel</div>
        <div style="font-size:2rem;font-weight:bold;color:#f5a623" id="deposit-current-balance">
          ${(window.currentUser.wallet_balance || 0).toFixed(2)} $
        </div>
      </div>
      
      <div style="margin-bottom:1.5rem">
        <label style="display:block;font-weight:bold;margin-bottom:0.5rem;color:#0a1929">Montant à recharger</label>
        <input type="number" id="deposit-amount" min="5" step="0.01" placeholder="Ex: 20.00" 
               style="width:100%;padding:0.8rem;border:2px solid #e0e0e0;border-radius:8px;font-size:1rem">
      </div>
      
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.5rem;margin-bottom:1.5rem">
        <button type="button" onclick="setDepositAmount(10)" style="padding:0.6rem;border:1px solid #e0e0e0;border-radius:8px;background:white;cursor:pointer;font-weight:600;">10 $</button>
        <button type="button" onclick="setDepositAmount(25)" style="padding:0.6rem;border:1px solid #e0e0e0;border-radius:8px;background:white;cursor:pointer;font-weight:600;">25 $</button>
        <button type="button" onclick="setDepositAmount(50)" style="padding:0.6rem;border:1px solid #e0e0e0;border-radius:8px;background:white;cursor:pointer;font-weight:600;">50 $</button>
        <button type="button" onclick="setDepositAmount(100)" style="padding:0.6rem;border:1px solid #e0e0e0;border-radius:8px;background:white;cursor:pointer;font-weight:600;">100 $</button>
      </div>
      
      <div style="background:#f5f1e8;padding:1rem;border-radius:8px;margin-bottom:1.5rem;font-size:0.85rem;color:#666">
        💡 <strong>Note :</strong> Paiement sécurisé via Stripe.
      </div>
      
      <div class="modal-actions" style="display:flex;gap:0.75rem;justify-content:flex-end">
        <button onclick="closeDepositModal()" style="padding:0.7rem 1.2rem;border:1px solid #e0e0e0;border-radius:8px;background:white;cursor:pointer;font-weight:600;">Annuler</button>
        <button onclick="confirmDeposit()" style="padding:0.7rem 1.2rem;border:none;border-radius:8px;background:#f5a623;color:#0a1929;cursor:pointer;font-weight:700;">✅ Recharger</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
}

function closeDepositModal() {
  const modal = document.getElementById('deposit-modal');
  if (modal) modal.remove();
}

function setDepositAmount(amount) {
  const input = document.getElementById('deposit-amount');
  if (input) input.value = amount;
}

/**
 * Confirme la recharge et redirige vers Stripe
 */
async function confirmDeposit() {
  console.log('💳 [DEPOSIT] confirmDeposit() appelé');

  const amountInput = document.getElementById('deposit-amount');
  const amount = parseFloat(amountInput?.value);

  if (!amount || amount < 5) {
    showToast('❌ Le montant minimum est de 5$');
    return;
  }

  if (!window.currentUser || !window.currentUser.id) {
    showToast('❌ Vous devez être connecté');
    return;
  }

  console.log('💳 [DEPOSIT] Montant:', amount, 'User:', window.currentUser.id);
  showToast('⏳ Préparation du paiement...');

  try {
    const { data, error } = await supabaseClient.functions.invoke('create-checkout-session', {
      body: {
        amount: amount,
        userId: window.currentUser.id,
        userEmail: window.currentUser.email || '',
        purpose: 'wallet_recharge'
      }
    });

    console.log('📊 [DEPOSIT] Réponse Edge Function:', data, error);

    if (error) {
      console.error('❌ [DEPOSIT] Erreur Edge Function:', error);
      throw new Error(error.message || 'Erreur lors de la création du paiement');
    }

    if (!data || !data.url) {
      throw new Error('Aucune URL de paiement reçue');
    }

    // Extraire le session_id de l'URL Stripe
    const url = new URL(data.url);
    const sessionId = url.searchParams.get('session_id') || 'pending_' + Date.now();
    console.log('🔗 [DEPOSIT] Session ID:', sessionId);

    // Sauvegarder dans pending_payments (DB)
    const { error: insertError } = await supabaseClient
      .from('pending_payments')
      .insert({
        user_id: window.currentUser.id,
        type: 'wallet_recharge',
        amount: amount,
        stripe_session_id: sessionId,
        status: 'pending',
        metadata: {
          initiated_at: new Date().toISOString(),
          user_email: window.currentUser.email
        }
      });

    if (insertError) {
      console.warn('⚠️ [DEPOSIT] Erreur sauvegarde pending_payment:', insertError);
      // Fallback : sessionStorage
      sessionStorage.setItem('_pendingRecharge', JSON.stringify({
        amount,
        userId: window.currentUser.id,
        sessionId
      }));
    } else {
      console.log('✅ [DEPOSIT] Pending payment sauvegardé en DB');
    }

    // Fermer le modal et rediriger
    closeDepositModal();
    console.log('🔗 [DEPOSIT] Redirection vers:', data.url);
    window.location.href = data.url;

  } catch (err) {
    console.error('❌ [DEPOSIT] Erreur confirmDeposit:', err);
    showToast('❌ Erreur : ' + err.message);
  }
}

// ==========================================
// 💳 VÉRIFICATION PAIEMENT AU RETOUR STRIPE
// ==========================================

/**
 * Vérifie s'il y a un paiement au retour de Stripe
 */
async function checkPaymentSuccess() {
  console.log('🔍 [CHECKOUT] === checkPaymentSuccess() DÉMARRÉ ===');
  
  const urlParams = new URLSearchParams(window.location.search);
  const sessionId = urlParams.get('session_id');
  const isSuccess = urlParams.get('payment_success') === 'true';
  const isCanceled = urlParams.get('payment_canceled') === 'true';
  const purpose = urlParams.get('purpose') || 'wallet';
  
  console.log('🔍 [CHECKOUT] URL:', window.location.href);
  console.log('🔍 [CHECKOUT] sessionId:', sessionId, 'isSuccess:', isSuccess, 'purpose:', purpose);
  
  // Cas 1 : Annulation
  if (isCanceled) {
    console.log('⚠️ [CHECKOUT] Paiement annulé');
    window.history.replaceState({}, document.title, window.location.pathname);
    showToast('⚠️ Paiement annulé');
    return;
  }
  
  // Cas 2 : Pas de paiement détecté
  if (!sessionId && !isSuccess) {
    console.log('ℹ️ [CHECKOUT] Pas de paiement détecté');
    return;
  }
  
  console.log('✅ [CHECKOUT] Paiement réussi détecté!');
  window.history.replaceState({}, document.title, window.location.pathname);
  
  // ✅ CRITIQUE : S'assurer que la vue client est active
  if (window.currentUser?.role === 'client') {
    console.log('🏪 [CHECKOUT] Activation de la vue client...');
    
    document.querySelectorAll('.view').forEach(v => {
      v.style.display = 'none';
      v.classList.remove('active');
    });
    
    const clientView = document.getElementById('view-client');
    if (clientView) {
      clientView.style.display = 'block';
      clientView.classList.add('active');
      console.log('✅ [CHECKOUT] Vue client activée');
    }
    
    document.querySelectorAll('#view-client > section, #view-client > div[id*="section"]').forEach(el => {
      if (el.id !== 'ruralgo-thankyou-section') {
        el.style.display = 'none';
      }
    });
  }
  
  // ✅ CRITIQUE : Traiter le paiement AVANT d'afficher la page thank-you
  if (purpose === 'order') {
    await handleOrderPaymentReturn(sessionId);
  } else {
    // ✅ CRITIQUE : Créditer automatiquement le wallet
    console.log('💰 [CHECKOUT] Crédit automatique du wallet...');
    await autoCreditWallet(sessionId);
  }
}

/**
 * Crédite automatiquement le wallet et affiche la page thank-you avec le solde à jour
 */
async function autoCreditWallet(sessionId) {
  console.log('💰 [AUTO-CREDIT] === autoCreditWallet DÉMARRÉ ===');
  
  const userId = window.currentUser?.id;
  if (!userId) {
    console.error('❌ [AUTO-CREDIT] Pas d utilisateur connecté');
    return;
  }
  
  // 1. Lire tous les pending_payments
  const { data: pendingPayments, error: fetchError } = await supabaseClient
    .from('pending_payments')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  
  console.log('📋 [AUTO-CREDIT] Pending payments trouvés:', pendingPayments?.length || 0);
  
  if (fetchError) {
    console.error('❌ [AUTO-CREDIT] Erreur lecture:', fetchError);
    showToast('❌ Erreur: ' + fetchError.message);
    return;
  }
  
  if (!pendingPayments || pendingPayments.length === 0) {
    console.warn('⚠️ [AUTO-CREDIT] Aucun pending_payment');
    showToast('ℹ️ Aucune recharge en attente');
    return;
  }
  
  // 2. Traiter chaque pending_payment
  let totalCredited = 0;
  
  for (const pending of pendingPayments) {
    console.log(`🔄 [AUTO-CREDIT] Traitement: ${pending.amount}$ (type: ${pending.type})`);
    
    if (pending.type === 'wallet_recharge') {
      const { data: rpcResult, error: rpcError } = await supabaseClient
        .rpc('mark_payment_completed', {
          p_session_id: pending.stripe_session_id || sessionId || '',
          p_user_id: userId,
          p_amount: pending.amount,
          p_type: pending.type
        });
      
      console.log('📊 [AUTO-CREDIT] RPC result:', rpcResult, 'Error:', rpcError);
      
      if (rpcError) {
        console.error('❌ [AUTO-CREDIT] Erreur RPC:', rpcError);
        continue;
      }
      
      const result = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
      
      if (result?.success) {
        console.log(`✅ [AUTO-CREDIT] ${pending.amount}$ crédité!`);
        totalCredited += parseFloat(pending.amount);
      } else {
        console.error('❌ [AUTO-CREDIT] Échec:', result?.message);
      }
    }
  }
  
  // 3. ✅ CRITIQUE : Forcer le refresh du solde AVANT d'afficher la page
  if (totalCredited > 0) {
    console.log(`💰 [AUTO-CREDIT] Total crédité: ${totalCredited}$`);
    showToast(`✅ Wallet rechargé de ${totalCredited}$ !`);
    
    // Attendre que le RPC soit propagé
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Rafraîchir le solde depuis la DB
    await forceRefreshWallet();
    
    // 4. ✅ Afficher la page thank-you avec le solde DÉJÀ à jour
    console.log('🎉 [AUTO-CREDIT] Affichage page thank-you...');
    showRuralGoThankYouPage();
  } else {
    console.warn('⚠️ [AUTO-CREDIT] Aucun crédit effectué');
  }
  
  console.log('✅ [AUTO-CREDIT] === autoCreditWallet TERMINÉ ===');
}


// Exposer globalement
window.autoCreditWallet = autoCreditWallet;


/**
 * Traite TOUS les pending_payments de l'utilisateur
 */
async function processPendingRecharge(sessionId) {
  console.log('💰 [RECHARGE] === processPendingRecharge DÉMARRÉ ===');

  const userId = window.currentUser?.id;
  if (!userId) {
    console.error('❌ [RECHARGE] Pas d utilisateur connecté');
    return;
  }

  // Lire tous les pending_payments
  const { data: pendingPayments, error: fetchError } = await supabaseClient
    .from('pending_payments')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  console.log('📋 [RECHARGE] Pending payments trouvés:', pendingPayments?.length || 0);

  if (fetchError) {
    console.error('❌ [RECHARGE] Erreur lecture:', fetchError);
    showToast('❌ Erreur: ' + fetchError.message);
    return;
  }

  if (!pendingPayments || pendingPayments.length === 0) {
    console.warn('⚠️ [RECHARGE] Aucun pending_payment');
    showToast('ℹ️ Aucune recharge en attente');
    return;
  }

  // Traiter chaque pending_payment
  for (const pending of pendingPayments) {
    console.log(`🔄 [RECHARGE] Traitement: ${pending.amount}$ (type: ${pending.type})`);

    if (pending.type === 'wallet_recharge') {
      showToast(`⏳ Crédit de ${pending.amount}$ en cours...`);

      const { data: rpcResult, error: rpcError } = await supabaseClient
        .rpc('mark_payment_completed', {
          p_session_id: pending.stripe_session_id || sessionId || '',
          p_user_id: userId,
          p_amount: pending.amount,
          p_type: pending.type
        });

      console.log('📊 [RECHARGE] RPC result:', rpcResult, 'Error:', rpcError);

      if (rpcError) {
        console.error('❌ [RECHARGE] Erreur RPC:', rpcError);
        showToast('❌ Erreur: ' + rpcError.message);
        continue;
      }

      const result = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;

      if (result?.success) {
        console.log(`✅ [RECHARGE] ${pending.amount}$ crédité avec succès!`);
        showToast(`✅ Wallet rechargé de ${pending.amount}$ !`);
      } else {
        console.error('❌ [RECHARGE] Échec:', result?.message);
        showToast('❌ Échec: ' + (result?.message || 'Inconnu'));
      }
    }
  }

  // Force refresh UI
  console.log('🔄 [RECHARGE] Force refresh UI...');
  await forceRefreshWallet();

  // Afficher la page de remerciement
  if (typeof showRuralGoThankYouPage === 'function') {
    showRuralGoThankYouPage();
  }

  console.log('✅ [RECHARGE] === processPendingRecharge TERMINÉ ===');
}

/**
 * Crédite DIRECTEMENT le wallet au retour de Stripe (contourne webhook 401)
 */
async function handleWalletRechargeDirect(sessionId) {
  console.log('💰 [RECHARGE] Crédit direct en cours...');

  const userId = window.currentUser?.id;
  if (!userId) {
    console.error('❌ [RECHARGE] Pas d utilisateur connecté');
    showToast('❌ Vous devez être connecté');
    return;
  }

  // Trouver le pending_payment le plus récent
  const { data: pendingPayments, error: fetchError } = await supabaseClient
    .from('pending_payments')
    .select('*')
    .eq('user_id', userId)
    .eq('type', 'wallet_recharge')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1);

  if (fetchError) {
    console.error('❌ [RECHARGE] Erreur lecture:', fetchError);
    showToast('❌ Erreur de lecture');
    return;
  }

  const pendingPayment = pendingPayments?.[0];

  if (!pendingPayment) {
    console.warn('⚠️ [RECHARGE] Aucun pending_payment trouvé');
    showToast('⚠️ Aucune recharge en attente');
    if (typeof showRuralGoThankYouPage === 'function') {
      showRuralGoThankYouPage();
    }
    return;
  }

  console.log('📋 [RECHARGE] Pending payment:', pendingPayment);
  showToast('⏳ Crédit du wallet en cours...');

  const { data: rpcResult, error: rpcError } = await supabaseClient
    .rpc('mark_payment_completed', {
      p_session_id: pendingPayment.stripe_session_id || sessionId,
      p_user_id: userId,
      p_amount: pendingPayment.amount,
      p_type: pendingPayment.type
    });

  console.log('📊 [RECHARGE] RPC result:', rpcResult, 'Error:', rpcError);

  if (rpcError) {
    console.error('❌ [RECHARGE] Erreur RPC:', rpcError);
    showToast('❌ Erreur: ' + rpcError.message);
    return;
  }

  const result = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;

  if (!result?.success) {
    console.error('❌ [RECHARGE] Échec:', result);
    showToast('❌ Échec: ' + (result?.message || 'Inconnu'));
    return;
  }

  console.log('✅ [RECHARGE] Wallet crédité!');
  showToast(`✅ Wallet rechargé de ${pendingPayment.amount}$ !`);

  await forceRefreshWallet();

  if (typeof showRuralGoThankYouPage === 'function') {
    showRuralGoThankYouPage();
  }
}

/**
 * Gère le retour après paiement de commande par carte
 */
async function handleOrderPaymentReturn(sessionId) {
  console.log('📦 [ORDER] Vérification commande...');

  if (typeof showRuralGoThankYouPage === 'function') {
    showRuralGoThankYouPage();
  }

  const userId = window.currentUser?.id;
  if (!userId) return;

  let attempts = 0;
  const maxAttempts = 8;

  const pollInterval = setInterval(async () => {
    attempts++;

    try {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const { data: recentOrders } = await supabaseClient
        .from('orders')
        .select('order_number, total, payment_method')
        .eq('client_id', userId)
        .eq('payment_method', 'card')
        .gte('created_at', fiveMinutesAgo)
        .order('created_at', { ascending: false })
        .limit(1);

      if (recentOrders && recentOrders.length > 0) {
        console.log('✅ [ORDER] Commande détectée:', recentOrders[0].order_number);
        clearInterval(pollInterval);
        showToast(`✅ Commande ${recentOrders[0].order_number} confirmée !`);

        // Marquer le pending_payment comme completed
        await supabaseClient
          .from('pending_payments')
          .update({ status: 'completed' })
          .eq('user_id', userId)
          .eq('type', 'order_payment')
          .eq('status', 'pending');

        setTimeout(() => {
          if (typeof showClientOrders === 'function') showClientOrders();
        }, 2000);
      }

      if (attempts >= maxAttempts) {
        clearInterval(pollInterval);
        showToast('⏳ La commande sera confirmée sous peu.');
      }
    } catch (err) {
      console.error('❌ [ORDER] Erreur polling:', err);
    }
  }, 2000);
}

/**
 * Gère le retour après recharge wallet avec polling
 */
async function handleWalletRechargeReturn(sessionId) {
  console.log('💰 [RECHARGE] Vérification du crédit avec polling...');

  if (typeof showRuralGoThankYouPage === 'function') {
    showRuralGoThankYouPage();
  }

  const userId = window.currentUser?.id;
  if (!userId) return;

  let attempts = 0;
  const maxAttempts = 8;

  const pollInterval = setInterval(async () => {
    attempts++;
    console.log(`🔄 [POLLING] Tentative ${attempts}/${maxAttempts}...`);

    try {
      const { data: pending } = await supabaseClient
        .from('pending_payments')
        .select('*')
        .eq('user_id', userId)
        .eq('type', 'wallet_recharge')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1);

      const pendingPayment = pending?.[0];

      const { data: profile } = await supabaseClient
        .from('profiles')
        .select('wallet_balance')
        .eq('id', userId)
        .single();

      const currentBalance = parseFloat(profile?.wallet_balance || 0);
      const cachedBalance = parseFloat(window.currentUser?.wallet_balance || 0);

      console.log(`📊 [POLLING] Balance DB: ${currentBalance}, Cache: ${cachedBalance}`);

      const balanceChanged = currentBalance !== cachedBalance;
      const webhookProcessed = !pendingPayment || pendingPayment.status !== 'pending';

      if (balanceChanged || webhookProcessed) {
        console.log('✅ [POLLING] Crédit détecté!');
        clearInterval(pollInterval);

        window.currentUser.wallet_balance = currentBalance;
        localStorage.setItem('currentUser', JSON.stringify(window.currentUser));

        await forceRefreshWallet();
        showToast(`✅ Wallet crédité de ${pendingPayment?.amount || '?'}$ !`);

        if (pendingPayment && pendingPayment.status === 'pending') {
          await supabaseClient
            .from('pending_payments')
            .update({ status: 'completed', updated_at: new Date().toISOString() })
            .eq('id', pendingPayment.id);
        }
        return;
      }

      // Après 4 tentatives sans webhook, forcer le crédit manuellement
      if (attempts >= 4 && pendingPayment) {
        console.log('⚠️ [POLLING] Webhook non reçu, crédit manuel...');

        const { data, error } = await supabaseClient
          .rpc('mark_payment_completed', {
            p_session_id: pendingPayment.stripe_session_id,
            p_user_id: userId,
            p_amount: pendingPayment.amount,
            p_type: pendingPayment.type
          });

        console.log('📊 [POLLING] Résultat credit manuel:', data, error);

        if (!error && data?.[0]?.success) {
          clearInterval(pollInterval);

          const { data: freshProfile } = await supabaseClient
            .from('profiles')
            .select('wallet_balance')
            .eq('id', userId)
            .single();

          const freshBalance = parseFloat(freshProfile?.wallet_balance || 0);
          window.currentUser.wallet_balance = freshBalance;
          localStorage.setItem('currentUser', JSON.stringify(window.currentUser));

          await forceRefreshWallet();
          showToast(`✅ Wallet rechargé de ${pendingPayment.amount}$ !`);
        }
      }

      if (attempts >= maxAttempts) {
        clearInterval(pollInterval);
        console.warn('⚠️ [POLLING] Timeout');
        showToast('⏳ Le crédit peut prendre quelques secondes. Rafraîchissez la page.');
      }

    } catch (err) {
      console.error('❌ [POLLING] Erreur:', err);
    }
  }, 2000);
}

// ==========================================
// 🎉 PAGE DE REMERCIEMENT
// ==========================================

let isThankYouPageActive = false;

function showRuralGoThankYouPage() {
  console.log('🎉 [THANKYOU] Page de remerciement affichée');
  
  isThankYouPageActive = true;
  
  // S'assurer que la vue client est active
  const clientView = document.getElementById('view-client');
  if (clientView && clientView.style.display !== 'block') {
    console.log('🏪 [THANKYOU] Activation de la vue client...');
    
    document.querySelectorAll('.view').forEach(v => {
      v.style.display = 'none';
      v.classList.remove('active');
    });
    
    clientView.style.display = 'block';
    clientView.classList.add('active');
  }
  
  // Cacher toutes les sections du client
  document.querySelectorAll('#view-client > section, #view-client > div[id*="section"]').forEach(el => {
    if (el.id !== 'ruralgo-thankyou-section') {
      el.style.display = 'none';
    }
  });
  
  let thankYouSection = document.getElementById('ruralgo-thankyou-section');
  if (!thankYouSection) {
    thankYouSection = document.createElement('div');
    thankYouSection.id = 'ruralgo-thankyou-section';
    const clientView = document.getElementById('view-client');
    if (clientView) {
      clientView.appendChild(thankYouSection);
    } else {
      const main = document.querySelector('main') || document.body;
      main.appendChild(thankYouSection);
    }
  }
  
  // ✅ CRITIQUE : Le solde est DÉJÀ à jour grâce à forceRefreshWallet()
  const currentBalance = window.currentUser ? (parseFloat(window.currentUser.wallet_balance) || 0).toFixed(2) : '0.00';
  
  thankYouSection.style.cssText = `
    display: block !important; padding: 3rem 1.5rem; text-align: center;
    max-width: 600px; margin: 3rem auto; background: white; border-radius: 20px;
    box-shadow: 0 15px 40px rgba(0,0,0,0.08); border-top: 5px solid #f5a623;
  `;
  
  thankYouSection.innerHTML = `
    <div style="font-size: 4rem; margin-bottom: 1rem;">✅</div>
    <h1 style="color: #0a1929; margin-bottom: 0.5rem; font-size: 1.8rem; font-weight: 800;">Paiement reçu !</h1>
    <p style="font-size: 1.1rem; color: #6b7280; margin-bottom: 2rem; line-height: 1.6;">
      Votre portefeuille a été crédité avec succès.
    </p>
    <div style="background: #f0fdf4; border: 2px solid #10b981; padding: 1.5rem; border-radius: 16px; margin-bottom: 1.5rem;">
      <p style="font-size: 0.9rem; color: #065f46; margin-bottom: 0.5rem; font-weight: 600;">Nouveau solde</p>
      <p style="font-size: 3rem; font-weight: 800; color: #10b981; margin: 0;" id="thank-you-balance">
        ${currentBalance} $
      </p>
      <p style="font-size: 0.85rem; color: #10b981; margin-top: 0.5rem;" id="thank-you-status">
        ✅ Solde synchronisé
      </p>
    </div>
    <div style="display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap; margin-bottom: 1rem;">
      <button onclick="goToStoresAfterThankYou()" style="background: #f5a623; color: #0a1929; border: none; padding: 1rem 2rem; border-radius: 12px; font-size: 1rem; font-weight: 700; cursor: pointer;">
        🛍️ Continuer mes achats
      </button>
    </div>
  `;
  
  window.scrollTo({ top: 0, behavior: 'smooth' });
  
  // ❌ SUPPRIMER : Ne plus auto-trigger le crédit
  // setTimeout(() => {
  //   if (typeof processPendingRecharge === 'function') {
  //     processPendingRecharge();
  //   }
  // }, 1000);
}

/**
 * Bouton de secours : force le crédit + refresh
 */
async function forceCreditAndRefresh() {
  console.log('🔴 [FORCE] Crédit forcé déclenché manuellement');

  const statusEl = document.getElementById('thank-you-status');
  const balanceEl = document.getElementById('thank-you-balance');

  if (statusEl) statusEl.textContent = '🔄 Crédit en cours...';

  await processPendingRecharge();

  if (window.currentUser?.id) {
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('wallet_balance')
      .eq('id', window.currentUser.id)
      .single();

    if (profile) {
      const freshBalance = parseFloat(profile.wallet_balance || 0);
      window.currentUser.wallet_balance = freshBalance;
      localStorage.setItem('currentUser', JSON.stringify(window.currentUser));

      if (balanceEl) balanceEl.textContent = `${freshBalance.toFixed(2)} $`;
      if (statusEl) {
        statusEl.textContent = '✅ Solde synchronisé';
        statusEl.style.color = '#10b981';
      }
    }
  }
}

/**
 * Refresh manuel du solde
 */
async function manualRefreshBalance() {
  console.log("🔄 [THANKYOU] Refresh manuel déclenché");

  const statusEl = document.getElementById('thank-you-status');
  const balanceEl = document.getElementById('thank-you-balance');

  if (statusEl) statusEl.textContent = '🔄 Lecture de la base de données...';

  try {
    const { data: profile, error } = await supabaseClient
      .from('profiles')
      .select('wallet_balance')
      .eq('id', window.currentUser?.id)
      .single();

    if (error) throw error;

    const freshBalance = parseFloat(profile.wallet_balance || 0);
    console.log("📊 [THANKYOU] Solde frais:", freshBalance);

    window.currentUser.wallet_balance = freshBalance;
    localStorage.setItem('currentUser', JSON.stringify(window.currentUser));

    if (balanceEl) {
      balanceEl.textContent = `${freshBalance.toFixed(2)} $`;
      balanceEl.style.color = '#10b981';
    }
    if (statusEl) {
      statusEl.textContent = '✅ Solde synchronisé';
      statusEl.style.color = '#10b981';
    }

    await updateWalletDisplay();
    showToast('✅ Solde mis à jour !');

  } catch (err) {
    console.error("❌ [THANKYOU] Erreur refresh:", err);
    if (statusEl) {
      statusEl.textContent = '❌ Erreur: ' + err.message;
      statusEl.style.color = '#ef4444';
    }
  }
}

function goToStoresAfterThankYou() {
  isThankYouPageActive = false;
  console.log("🛡️ [BOUCLIER] Désactivé, retour aux commerces");

  const thankYouSection = document.getElementById('ruralgo-thankyou-section');
  if (thankYouSection) thankYouSection.remove();

  if (typeof showClientStores === 'function') {
    showClientStores();
  } else {
    window.location.href = '/';
  }
}

function goHomeAfterThankYou() {
  isThankYouPageActive = false;
  window.location.href = '/';
}

// ==========================================
// 🔄 CHARGEMENT DEPUIS SUPABASE
// ==========================================
async function load() {
  try {
    console.log("🔄 [LOAD] Chargement des données...");
    
    const [storesRes, catsRes, prodsRes, clientsRes, driversRes, ordersRes, settingsRes] = await Promise.all([
      supabaseClient.from('stores').select('*'),
      supabaseClient.from('categories').select('*'),
      supabaseClient.from('products').select('*'),
      supabaseClient.from('profiles').select('*'),
      supabaseClient.from('profiles').select('*').in('role', ['livreur', 'driver']),
      supabaseClient.from('orders').select('*'),
      supabaseClient.from('platform_settings').select('*').maybeSingle()
    ]);
    
    if (storesRes.data) window.stores = storesRes.data;
    if (catsRes.data) window.categories = catsRes.data;
    if (prodsRes.data) window.products = prodsRes.data;
    
    if (clientsRes.data) {
      window.clients = clientsRes.data.filter(c => c.role === 'client').map(c => ({
        id: c.id, name: c.name, email: c.email || '', phone: c.phone,
        address: c.address, role: c.role, status: c.status, createdAt: c.created_at
      }));
    }
    
    if (driversRes.data) {
      window.drivers = driversRes.data.map(d => ({
        id: d.id, name: d.name, email: d.email || '', phone: d.phone,
        vehicle: d.vehicle, role: d.role, status: d.status, createdAt: d.created_at
      }));
    }
    
    if (ordersRes.data) {
      window.orders = ordersRes.data.map(o => ({
        id: o.id, orderNumber: o.order_number, clientId: o.client_id,
        clientName: o.client_name, clientPhone: o.client_phone,
        clientAddress: o.client_address, clientLat: o.client_lat, clientLng: o.client_lng,
        items: o.items || [], subtotal: o.subtotal || 0,
        deliveryBaseFee: o.delivery_base_fee || 7, deliveryDistanceKm: o.delivery_distance_km || 0,
        deliveryPerKmFee: o.delivery_per_km_fee || 0, deliveryFee: o.delivery_fee || 0,
        tax: o.tax || 0, total: o.total || 0, status: o.status,
        driverId: o.driver_id, driverName: o.driver_name,
        store_id: o.store_id, storeName: o.store_name,
        createdAt: o.created_at, statusHistory: o.status_history || []
      }));
    }
    
    if (settingsRes.data) {
      window.platformSettings = {
        deliveryBaseFee: settingsRes.data.delivery_base_fee || 7.00,
        deliveryPerKm: settingsRes.data.delivery_per_km || 1.00,
        taxRate: settingsRes.data.tax_rate || 0.14975,
        driverCommission: settingsRes.data.driver_commission || 0.20,
        radius: settingsRes.data.radius || 40
      };
    }
    
    // ✅ CRITIQUE : Vérification de la session utilisateur
    const { data: { session } } = await supabaseClient.auth.getSession();
    
    if (session) {
      console.log("🔑 [LOAD] Session trouvée:", session.user.id);
      
      const { data: profile, error: profileError } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();
      
      if (profileError) {
        console.error("❌ [LOAD] Erreur lecture profile:", profileError);
        return;
      }
      
      if (profile) {
        // ✅ Restaurer currentUser avec TOUTES les infos
        window.currentUser = {
          id: profile.id,
          role: profile.role,
          name: profile.name,
          email: session.user.email,
          phone: profile.phone,
          address: profile.address,
          lat: profile.lat,
          lng: profile.lng,
          wallet_balance: parseFloat(profile.wallet_balance || 0),  // ✅ CRITIQUE
          vehicle: profile.vehicle,
          status: profile.status,
          createdAt: profile.created_at
        };
        
        localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
        
        console.log("✅ [LOAD] Session restaurée:", window.currentUser.name, "| Rôle:", window.currentUser.role, "| Solde:", window.currentUser.wallet_balance);
        
        // ✅ CRITIQUE : Mettre à jour le header AVANT tout le reste
        if (typeof showUserInterface === 'function') {
          console.log("🔧 [LOAD] Appel showUserInterface()...");
          showUserInterface();
        } else {
          console.warn("⚠️ [LOAD] showUserInterface() non disponible");
        }
        
        // ✅ CRITIQUE : Activer la vue selon le rôle
        setTimeout(() => {
          if (typeof goHome === 'function') {
            console.log("🏠 [LOAD] Appel goHome()...");
            goHome();
          } else if (typeof showClientStores === 'function' && window.currentUser.role === 'client') {
            console.log("🏪 [LOAD] Appel showClientStores()...");
            showClientStores();
          }
        }, 100);
        
      } else {
        console.warn("⚠️ [LOAD] Profile non trouvé pour:", session.user.id);
      }
    } else {
      console.log("ℹ️ [LOAD] Pas de session active");
    }
    
  } catch (e) {
    console.error("❌ [LOAD] Erreur critique:", e);
  }
}

// ==========================================
// 🎨 ANIMATIONS AU SCROLL
// ==========================================
function initScrollAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add('visible');
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.feature-card, .step-card, .testimonial-card, .store, .stat-item').forEach(el => {
    el.classList.add('animate-on-scroll');
    observer.observe(el);
  });
}

// ==========================================
// 🔄 GESTION DU BOUTON RETOUR NAVIGATEUR
// ==========================================
window.addEventListener('popstate', function (event) {
  console.log("⏪ Bouton Retour cliqué !");

  document.querySelectorAll('.view').forEach(view => {
    view.style.display = 'none';
    view.classList.remove('active');
  });

  let requestedView = (event.state && event.state.view) ? event.state.view : 'view-landing';

  // Sécurité : empêcher les conflits de rôle
  if (window.currentUser && window.currentUser.id) {
    if (window.currentUser.role === 'client') {
      if (['view-store', 'view-admin', 'view-driver'].includes(requestedView)) {
        requestedView = 'view-client';
      }
    } else if (window.currentUser.role === 'livreur' || window.currentUser.role === 'driver') {
      if (['view-store', 'view-admin', 'view-client'].includes(requestedView)) {
        requestedView = 'view-driver';
      }
    } else if (window.currentUser.role === 'store') {
      if (['view-client', 'view-admin', 'view-driver'].includes(requestedView)) {
        requestedView = 'view-store';
      }
    }
  }

  const targetView = document.getElementById(requestedView);
  if (targetView) {
    targetView.style.display = 'block';
    targetView.classList.add('active');
    window.scrollTo(0, 0);
  } else {
    document.getElementById('view-landing').style.display = 'block';
  }
});



// ==========================================
// 🚀 DÉMARRAGE FINAL DU SITE
// ==========================================
// ⚠️ CRITIQUE : window.addEventListener('load') ne fonctionne PAS
// car les scripts sont chargés dynamiquement APRÈS l'événement load.
// On utilise l'événement 'app:ready' dispatché par 00-bootstrap.js

async function initPaymentModule() {
  console.log("🚀 [PAYMENT-INIT] Démarrage du module paiement...");

  try {
    // 1. Charger les données (stores, produits, session, etc.)
    await load();

    console.log("📊 [PAYMENT-INIT] load() terminé. currentUser:", window.currentUser?.id || 'AUCUN');

    // 2. Initialiser l'interface (si les fonctions existent)
    if (typeof renderLandingStores === 'function') renderLandingStores();
    if (typeof updateCart === 'function') updateCart();
    initScrollAnimations();

    // 3. Cacher le loader
    setTimeout(function () {
      const loader = document.getElementById('page-loader');
      if (loader) loader.classList.add('hidden');
    }, 500);

    // 4. ✅ Vérifier le paiement Stripe APRÈS restauration de session
    console.log("🔍 [PAYMENT-INIT] Vérification paiement Stripe...");
    await checkPaymentSuccess();

    console.log("✅ [PAYMENT-INIT] Module paiement prêt !");

  } catch (err) {
    console.error("❌ [PAYMENT-INIT] Erreur critique:", err);
  }
}

// ==========================================
// 🔗 BRANCHEMENT À L'ÉVÉNEMENT app:ready
// ==========================================
(function bindAppReady() {
  // Cas 1 : L'événement app:ready n'est pas encore dispatché
  document.addEventListener('app:ready', () => {
    console.log("✅ [PAYMENT] Événement app:ready reçu");
    initPaymentModule();
  }, { once: true });

  // Cas 2 : L'événement est DÉJÀ passé (script chargé en retard)
  if (window.APP_READY === true) {
    console.log("✅ [PAYMENT] APP_READY déjà true, init immédiate");
    initPaymentModule();
  }

  // Cas 3 : Fallback sécurité — si rien ne se passe après 8s
  setTimeout(() => {
    if (!window._paymentModuleInitialized) {
      console.warn("⚠️ [PAYMENT] Fallback timeout, init manuelle...");
      initPaymentModule();
    }
  }, 8000);
})();

// Marquer l'initialisation pour éviter les doubles appels
const _originalInit = initPaymentModule;
initPaymentModule = async function () {
  if (window._paymentModuleInitialized) {
    console.log("ℹ️ [PAYMENT] Module déjà initialisé, skip");
    return;
  }
  window._paymentModuleInitialized = true;
  await _originalInit();
};

// ==========================================
// 🔔 POLLING DES NOTIFICATIONS
// ==========================================
window.notifIntervalId = setInterval(() => {
  if (window.currentUser && window.currentUser.id) {
    if (typeof refreshNotificationsAuto === 'function') {
      refreshNotificationsAuto();
    }
  }
}, 1500);

// ==========================================
// 🖱️ FERMER PANNEAU NOTIF EN CLIQUANT AILLEURS
// ==========================================
document.addEventListener('click', function (e) {
  const panel = document.getElementById('notif-panel');
  const bell = document.querySelector('.notif-bell');
  if (panel && bell && !panel.contains(e.target) && !bell.contains(e.target)) {
    panel.style.display = 'none';
  }
});

// ==========================================
// 🌐 EXPOSITION GLOBALE DÉFINITIVE
// ==========================================
// Remplace les stubs par les vraies fonctions

Object.assign(window, {
  openDepositModal,
  confirmDeposit,
  closeDepositModal,
  setDepositAmount,
  updateWalletDisplay,
  forceRefreshWallet,
  showWalletBalance,
  getWalletBalance,
  deductFunds,
  addFunds,
  processRefund,
  checkPaymentSuccess,
  processPendingRecharge,
  autoCreditWallet,
  handleWalletRechargeDirect,
  handleWalletRechargeReturn,
  handleOrderPaymentReturn,
  showRuralGoThankYouPage,
  forceCreditAndRefresh,
  manualRefreshBalance,
  goToStoresAfterThankYou,
  goHomeAfterThankYou,
  initPaymentModule
});


/**
 * Wrapper sécurisé pour openDepositModal
 * Gère le cas où le module n'est pas encore chargé
 */
function handleRechargeClick() {
  if (typeof openDepositModal === 'function') {
    openDepositModal();
  } else {
    console.warn("⚠️ [PAYMENT] openDepositModal pas encore disponible, retry...");
    
    // Retry après 500ms
    setTimeout(() => {
      if (typeof openDepositModal === 'function') {
        openDepositModal();
      } else {
        if (typeof showToast === 'function') {
          showToast('⚠️ Module paiement non disponible. Rechargez la page.');
        } else {
          alert('Module paiement non disponible. Rechargez la page.');
        }
      }
    }, 500);
  }
}

// Exposer immédiatement
window.handleRechargeClick = handleRechargeClick;


// ==========================================
// 🎯 ENREGISTREMENT FINAL
// ==========================================
if (typeof window.registerAction === 'function') {
  window.registerAction('openDepositModal', openDepositModal);
  window.registerAction('showWalletBalance', showWalletBalance);
  window.registerAction('forceRefreshWallet', forceRefreshWallet);
  window.registerAction('confirmDeposit', confirmDeposit);
  window.registerAction('closeDepositModal', closeDepositModal);
  window.registerAction('setDepositAmount', setDepositAmount);
  window.registerAction('updateWalletDisplay', updateWalletDisplay);
  window.registerAction('checkPaymentSuccess', checkPaymentSuccess);
  window.registerAction('processPendingRecharge', processPendingRecharge);
  window.registerAction('autoCreditWallet', autoCreditWallet);
  window.registerAction('showRuralGoThankYouPage', showRuralGoThankYouPage);
  window.registerAction('forceCreditAndRefresh', forceCreditAndRefresh);
  window.registerAction('goToStoresAfterThankYou', goToStoresAfterThankYou);
  window.registerAction('goHomeAfterThankYou', goHomeAfterThankYou);
  console.log("✅ [PAYMENT] Actions enregistrées dans le dispatcher");
}

console.log("✅ [10-payment.js] Toutes les fonctions exposées globalement");

// ==========================================
// ✅ FIN DU CHARGEMENT
// ==========================================
console.log("✅ [10-payment.js] Paiements et initialisation chargés !");
console.log("🚀 RuralGo Québec est prêt !");