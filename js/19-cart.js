// ==========================================
// 🛒 RURALGO — PANIER AUTORITAIRE (autonome)
// ==========================================
// Chargé en statique dans index.html.
// S'installe immédiatement, puis reprend la main après tous les scripts.
// Aucun eval, aucune dépendance CSS externe, aucune variable nue non gardée.
// ==========================================

(function () {
  'use strict';

  if (window.__rgCartBooted) return;
  window.__rgCartBooted = true;

  var STORAGE_KEY = 'ruralgo_cart';
  var MAX_QTY = 99;
  var OWNER = '__ruralgoCartV1';

  // ------------------------------------------
  // Styles injectés (idempotent, autonome)
  // ------------------------------------------
  function injectStyles() {
    if (document.getElementById('rg-cart-styles')) return;
    var style = document.createElement('style');
    style.id = 'rg-cart-styles';
    style.textContent = [
      '#rg-cart-toast{position:fixed;right:2rem;bottom:calc(2rem + env(safe-area-inset-bottom,0px));z-index:1100;',
      'display:grid;grid-template-columns:34px 1fr;align-items:center;gap:.75rem;min-width:268px;',
      'max-width:min(384px,calc(100vw - 32px));padding:.85rem 1rem .95rem;box-sizing:border-box;overflow:hidden;',
      'background:linear-gradient(126deg,#050d15 0%,#0a1929 54%,#123255 100%);color:#fff;',
      'border:1px solid rgba(245,166,35,.3);border-left:3px solid #f5a623;border-radius:14px;',
      'box-shadow:0 2px 6px rgba(5,13,21,.24),0 18px 44px rgba(5,13,21,.44);',
      'opacity:0;visibility:hidden;transform:translateY(18px) scale(.97);pointer-events:none;',
      'font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
      'transition:opacity .22s cubic-bezier(.22,1,.36,1),transform .22s cubic-bezier(.22,1,.36,1),visibility .22s linear}',
      '#rg-cart-toast.is-visible{opacity:1;visibility:visible;transform:translateY(0) scale(1)}',
      '#rg-cart-toast .rg-ico{width:34px;height:34px;display:flex;align-items:center;justify-content:center;',
      'border-radius:50%;background:linear-gradient(140deg,#f7c948 0%,#f5a623 62%,#d48a1b 100%);color:#0a1929;',
      'font-size:1.05rem;font-weight:900;line-height:1;box-shadow:0 0 0 4px rgba(245,166,35,.16)}',
      '#rg-cart-toast .rg-body{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '#rg-cart-toast .rg-title{font-size:.9rem;font-weight:700;letter-spacing:-.1px;color:#fff}',
      '#rg-cart-toast .rg-text{font-size:.8rem;color:rgba(255,255,255,.76);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '#rg-cart-toast .rg-bar{position:absolute;left:0;bottom:0;height:2px;width:100%;transform-origin:left center;',
      'background:linear-gradient(90deg,#f7c948,#f5a623);transform:scaleX(0)}',
      '#rg-cart-toast.is-visible .rg-bar{animation:rgBar 2.6s linear forwards}',
      '@keyframes rgBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}',
      '#rg-cart-toast.is-error{border-left-color:#e74c3c;border-color:rgba(231,76,60,.36)}',
      '#rg-cart-toast.is-error .rg-ico{background:linear-gradient(140deg,#ff8a7a 0%,#e74c3c 62%,#c0392b 100%);color:#fff;box-shadow:0 0 0 4px rgba(231,76,60,.18)}',
      '#rg-cart-toast.is-error .rg-bar{background:linear-gradient(90deg,#ff8a7a,#c0392b)}',
      '#rg-cart-toast.is-warn{border-left-color:#f59e0b}',
      '#rg-cart-toast.is-warn .rg-bar{background:linear-gradient(90deg,#f59e0b,#d48a1b)}',
      '.rg-fly{position:fixed;z-index:1200;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;',
      'justify-content:center;font-size:1.1rem;pointer-events:none;',
      'background:linear-gradient(140deg,#f7c948,#f5a623 60%,#d48a1b);color:#0a1929;',
      'box-shadow:0 0 0 3px rgba(245,166,35,.28),0 10px 26px rgba(245,166,35,.44)}',
      '.rg-added{animation:rgPop .42s cubic-bezier(.22,1,.36,1);',
      'box-shadow:0 0 0 3px rgba(245,166,35,.42),0 8px 22px rgba(245,166,35,.34)!important}',
      '@keyframes rgPop{0%{transform:scale(1)}32%{transform:scale(.94)}62%{transform:scale(1.05)}100%{transform:scale(1)}}',
      '.rg-pulse{animation:rgCount .5s cubic-bezier(.22,1,.36,1)}',
      '@keyframes rgCount{0%{transform:scale(1)}38%{transform:scale(1.34);color:#f5a623}100%{transform:scale(1)}}',
      '#store-public-cart-count{font-weight:900;color:#f5a623;font-variant-numeric:tabular-nums}',
      '.sticky-cart-bar.has-items{box-shadow:0 -8px 28px rgba(10,25,41,.2)}',
      '#cart-items-container,#inline-cart-container,.cart-items{scrollbar-width:thin;scrollbar-color:#f5a623 rgba(10,25,41,.08)}',
      '#cart-items-container::-webkit-scrollbar,#inline-cart-container::-webkit-scrollbar,.cart-items::-webkit-scrollbar{width:10px}',
      '#cart-items-container::-webkit-scrollbar-track,#inline-cart-container::-webkit-scrollbar-track,.cart-items::-webkit-scrollbar-track{background:rgba(10,25,41,.07);border-radius:50px}',
      '#cart-items-container::-webkit-scrollbar-thumb,#inline-cart-container::-webkit-scrollbar-thumb,.cart-items::-webkit-scrollbar-thumb{',
      'background:linear-gradient(180deg,#f7c948,#f5a623 55%,#d48a1b);border-radius:50px;border:3px solid transparent;background-clip:padding-box}',
      '@media (max-width:768px){#rg-cart-toast{right:1rem;left:1rem;bottom:calc(5.5rem + env(safe-area-inset-bottom,0px));max-width:none;min-width:0}}',
      '@media (prefers-reduced-motion:reduce){#rg-cart-toast,.rg-added,.rg-pulse,#rg-cart-toast .rg-bar{animation:none!important;',
      'transition:opacity .12s linear!important;transform:none!important}#rg-cart-toast.is-visible .rg-bar{transform:scaleX(1)}}'
    ].join('');
    document.head.appendChild(style);
  }

  // ------------------------------------------
  // Données
  // ------------------------------------------
  function appData() {
    return (window.appData && typeof window.appData === 'object') ? window.appData : {};
  }

  function lexical(name) {
    try {
      if (name === 'cart' && typeof cart !== 'undefined' && Array.isArray(cart)) return cart;
      if (name === 'products' && typeof products !== 'undefined' && Array.isArray(products)) return products;
      if (name === 'stores' && typeof stores !== 'undefined' && Array.isArray(stores)) return stores;
    } catch (e) { }
    return null;
  }

  function listOf(name) {
    var d = appData();
    if (Array.isArray(d[name])) return d[name];
    if (Array.isArray(window[name])) return window[name];
    var lex = lexical(name);
    if (lex) return lex;
    return [];
  }

  function storesList() { return listOf('stores'); }
  function productsList() { return listOf('products'); }

  function sameId(a, b) {
    return a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);
  }

  function findProduct(ref) {
    if (ref && typeof ref === 'object') return ref;
    if (ref === null || ref === undefined || ref === '') return null;
    var all = productsList();
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      if (!p) continue;
      if (sameId(p.id, ref) || sameId(p.product_id, ref) || sameId(p.uuid, ref)) return p;
    }
    return null;
  }

  function findStore(ref) {
    if (ref && typeof ref === 'object' && ref.id !== undefined) return ref;
    if (ref === null || ref === undefined || ref === '') return null;
    var all = storesList();
    for (var i = 0; i < all.length; i++) if (all[i] && sameId(all[i].id, ref)) return all[i];
    return null;
  }

  function storeIdFromGlobals() {
    var d = appData();
    var c = [
      window.currentStoreId, window.selectedStoreId, window.activeStoreId, window.viewingStoreId,
      d.currentStoreId, d.selectedStoreId, d.activeStoreId,
      d.currentStore && d.currentStore.id, d.selectedStore && d.selectedStore.id, d.store && d.store.id
    ];
    for (var i = 0; i < c.length; i++) {
      if (c[i] !== null && c[i] !== undefined && c[i] !== '') return c[i];
    }
    return null;
  }

  function storeIdFromDom() {
    var sel = [
      '#store-detail-section[data-store-id]', '#view-store-public [data-store-id]',
      '#store-public-banner[data-store-id]', '.store-detail[data-store-id]',
      '#products-grid-detail[data-store-id]', '.view.active [data-store-id]'
    ];
    for (var i = 0; i < sel.length; i++) {
      var nodes = document.querySelectorAll(sel[i]);
      for (var j = 0; j < nodes.length; j++) {
        var el = nodes[j];
        if (el.getClientRects().length === 0) continue;
        var v = el.getAttribute('data-store-id');
        if (v) return v;
      }
    }
    return null;
  }

  function resolveStoreId(explicit, product) {
    if (explicit !== null && explicit !== undefined && explicit !== '') {
      var f = findStore(explicit);
      return f ? f.id : explicit;
    }
    if (product && product.store_id !== null && product.store_id !== undefined && product.store_id !== '') return product.store_id;
    if (product && product.storeId !== null && product.storeId !== undefined && product.storeId !== '') return product.storeId;
    var g = storeIdFromGlobals();
    if (g !== null) return g;
    var dom = storeIdFromDom();
    if (dom !== null) return dom;
    var all = storesList();
    if (all.length === 1 && all[0]) return all[0].id;
    return null;
  }

  // ------------------------------------------
  // Normalisation
  // ------------------------------------------
  function toQty(v) {
    if (v && typeof v === 'object') v = v.qty || v.quantity || 1;
    var n = parseInt(v, 10);
    if (!isFinite(n) || isNaN(n) || n < 1) n = 1;
    return Math.min(n, MAX_QTY);
  }

  function toPrice(v) {
    var n = parseFloat(v);
    if (!isFinite(n) || isNaN(n) || n < 0) return 0;
    return Math.round(n * 100) / 100;
  }

  function parseArgs(a, b, c) {
    var product = null, productId = null, qty = 1, storeRef = null, note = '';

    if (a && typeof a === 'object') {
      product = a;
      productId = a.id !== undefined ? a.id : a.product_id;
      qty = toQty(b !== undefined && b !== null ? b : a.qty);
      storeRef = c !== undefined && c !== null ? c : (a.store_id || a.storeId);
      note = a.remarque || a.note || '';
      return { product: product, productId: productId, qty: qty, storeRef: storeRef, note: note };
    }

    if (findProduct(a)) {
      product = findProduct(a); productId = a; qty = toQty(b); storeRef = c;
    } else if (findProduct(b)) {
      storeRef = a; product = findProduct(b); productId = b; qty = toQty(c);
    } else {
      productId = a; qty = toQty(b); storeRef = c;
    }

    if (b && typeof b === 'object') note = b.remarque || b.note || '';
    if (c && typeof c === 'object') {
      note = c.remarque || c.note || note;
      if (c.store_id) storeRef = c.store_id;
      if (c.qty) qty = toQty(c.qty);
    }
    return { product: product, productId: productId, qty: qty, storeRef: storeRef, note: note };
  }

  // ------------------------------------------
  // Panier
  // ------------------------------------------
  function readCart() {
    var lex = lexical('cart');
    if (lex) return lex;
    if (Array.isArray(window.cart)) return window.cart;
    var d = appData();
    if (Array.isArray(d.cart)) return d.cart;
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }

  function writeCart(items) {
    var newCart = items.slice();
    var target = lexical('cart');
    if (target) {
      target.length = 0;
      for (var i = 0; i < newCart.length; i++) target.push(newCart[i]);
    }
    window.cart = newCart;
    if (window.appData) window.appData.cart = newCart;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(newCart)); } catch (e) { }
    return window.cart;
  }

  function normalizeLine(l) {
    if (!l || typeof l !== 'object') return null;
    var id = l.id !== undefined ? l.id : l.product_id;
    if (id === undefined || id === null) return null;
    return {
      id: id,
      product_id: l.product_id !== undefined ? l.product_id : id,
      store_id: l.store_id !== undefined ? l.store_id : null,
      name: l.name || 'Article',
      price: toPrice(l.price),
      qty: toQty(l.qty),
      icon: l.icon || '📦',
      remarque: l.remarque || ''
    };
  }

  function currentItems() {
    var raw = readCart(), out = [];
    for (var i = 0; i < raw.length; i++) {
      var n = normalizeLine(raw[i]);
      if (n) out.push(n);
    }
    return out;
  }

  function count(items) {
    var n = 0;
    for (var i = 0; i < items.length; i++) n += toQty(items[i].qty);
    return n;
  }

  function subtotal(items) {
    var s = 0;
    for (var i = 0; i < items.length; i++) s += toPrice(items[i].price) * toQty(items[i].qty);
    return Math.round(s * 100) / 100;
  }

  function money(n) { return (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' $'; }

  // ------------------------------------------
  // Toast
  // ------------------------------------------
  var toastTimer = 0;

  function toastHost() {
    var host = document.getElementById('rg-cart-toast');
    if (!host) {
      host = document.createElement('div');
      host.id = 'rg-cart-toast';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      host.innerHTML = '<div class="rg-ico" aria-hidden="true"></div><div class="rg-body">' +
        '<strong class="rg-title"></strong><span class="rg-text"></span></div><div class="rg-bar" aria-hidden="true"></div>';
      document.body.appendChild(host);
    }
    return host;
  }

  function notify(title, text, tone) {
    injectStyles();
    var host = toastHost();
    host.className = 'is-' + (tone || 'success');
    host.querySelector('.rg-ico').textContent = tone === 'success' || !tone ? '✓' : '!';
    host.querySelector('.rg-title').textContent = title;
    host.querySelector('.rg-text').textContent = text || '';
    void host.offsetWidth;
    host.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { host.classList.remove('is-visible'); }, 2600);
  }

  // ------------------------------------------
  // Vol vers le panier
  // ------------------------------------------
  var lastSource = null, lastSourceAt = 0;

  function visible(el) { return el && el.getClientRects().length > 0; }

  function cartTarget() {
    var sel = ['#cart-count', '.cart-count', '#cart-badge', '.cart-badge', '#store-public-cart-count', '.sticky-cart-bar', '#store-public-footer'];
    for (var i = 0; i < sel.length; i++) {
      var nodes = document.querySelectorAll(sel[i]);
      for (var j = 0; j < nodes.length; j++) if (visible(nodes[j])) return nodes[j];
    }
    return null;
  }

  function flyToCart(icon) {
    if (!lastSource || Date.now() - lastSourceAt > 900) return;
    if (!visible(lastSource) || typeof lastSource.animate !== 'function') return;
    var target = cartTarget();
    if (!target) return;

    var a = lastSource.getBoundingClientRect();
    var b = target.getBoundingClientRect();
    var chip = document.createElement('div');
    chip.className = 'rg-fly';
    chip.textContent = icon || '📦';
    chip.style.left = (a.left + a.width / 2 - 19) + 'px';
    chip.style.top = (a.top + a.height / 2 - 19) + 'px';
    document.body.appendChild(chip);

    var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    var lift = Math.min(-70, dy - 90);

    var anim = chip.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: 'translate(' + (dx * 0.5) + 'px,' + lift + 'px) scale(.85)', opacity: 1, offset: 0.55 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.25)', opacity: 0 }
    ], { duration: 620, easing: 'cubic-bezier(.4,.05,.35,1)' });

    var killed = false;
    function kill() { if (killed) return; killed = true; if (chip.parentNode) chip.parentNode.removeChild(chip); }
    anim.onfinish = kill;
    anim.oncancel = kill;
    setTimeout(kill, 900);
  }

  // ------------------------------------------
  // UI
  // ------------------------------------------
  function setText(sel, v) {
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = v;
  }

  function updateAllCartCounts() {
    var items = currentItems();
    var n = count(items);
    var ids = ['header-cart-count', 'cart-count', 'quick-cart-count', 'inline-cart-count', 'store-public-cart-count'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) {
        el.textContent = n;
        el.style.display = n > 0 ? 'flex' : 'none';
      }
    }
  }

  // ✅ UNIFIED syncDom — handles empty state + badges + totals
  function syncDom(items) {
    var n = count(items), sum = subtotal(items);
    setText('#store-public-cart-count', String(n));
    setText('#cart-count, .cart-count, #cart-badge, .cart-badge', String(n));
    setText('#cart-total, .cart-total, #sticky-cart-total', money(sum));

    var cartItemsContainer = document.getElementById('cart-items');
    var summarySection = document.getElementById('cart-summary-section');
    var checkoutSection = document.getElementById('checkout-confirmation-section');

    if (n === 0) {
      if (cartItemsContainer) {
        cartItemsContainer.innerHTML =
          '<div style="text-align:center;padding:3rem 1rem;color:#64748b;">' +
          '<div style="font-size:3rem;margin-bottom:1rem;">🛒</div>' +
          '<h3 style="margin:0 0 .5rem 0;color:#0a1929;">Votre panier est vide</h3>' +
          '<p>Ajoutez des articles pour commencer votre commande.</p>' +
          '</div>';
      }
      if (summarySection) summarySection.style.display = 'none';
      if (checkoutSection) checkoutSection.style.display = 'none';
    } else {
      if (summarySection) summarySection.style.display = 'block';
    }

    var footer = document.getElementById('store-public-footer');
    if (footer) footer.style.display = n > 0 ? '' : 'none';

    var bars = document.querySelectorAll('.sticky-cart-bar');
    for (var i = 0; i < bars.length; i++) bars[i].classList.toggle('has-items', n > 0);

    var badges = document.querySelectorAll('#cart-count, .cart-count, #cart-badge, .cart-badge, #store-public-cart-count');
    for (var j = 0; j < badges.length; j++) {
      var el = badges[j];
      el.classList.remove('rg-pulse');
      void el.offsetWidth;
      if (n > 0) el.classList.add('rg-pulse');
    }
  }

  function syncUi(items) {
    var legacy = window.__rgLegacyUpdateCartUI;
    if (typeof legacy === 'function') { try { legacy(); } catch (e) { } }
    var helpers = ['updateCartCount', 'updateCartBadge', 'renderCart', 'updateStickyCartBar', 'renderCartSummary'];
    for (var i = 0; i < helpers.length; i++) {
      var fn = window[helpers[i]];
      if (typeof fn === 'function' && !fn[OWNER]) { try { fn(); } catch (e) { } }
    }
    syncDom(items);
    try {
      document.dispatchEvent(new CustomEvent('cart:updated', {
        detail: { items: items, count: count(items), subtotal: subtotal(items) }
      }));
    } catch (e) { }
    if (typeof updateCartSummary === 'function') updateCartSummary();
    if (typeof window.updateCart === 'function') { try { window.updateCart(); } catch (e) { } }
    // ✅ Safe call — initCartSummary is exposed below after definition
    if (typeof window.initCartSummary === 'function') { try { window.initCartSummary(); } catch (e) { } }
  }

  // ------------------------------------------
  // 📍 CALCUL DE LA DISTANCE (Mapbox Directions)
  // ------------------------------------------
  window.currentDeliveryDistance = window.currentDeliveryDistance || 0;

  async function computeDeliveryDistance(storeId) {
    var store = (window.appData && window.appData.stores ? window.appData.stores : []).find(function (s) { return String(s.id) === String(storeId); });
    var client = window.currentUser || {};
    var sLat = store ? store.lat : null;
    var sLng = store ? store.lng : null;
    var cLat = client.lat || client.client_lat || null;
    var cLng = client.lng || client.client_lng || null;

    if (!sLat || !sLng || !cLat || !cLng) {
      window.currentDeliveryDistance = 0;
      return 0;
    }

    var haversine = function () {
      var R = 6371, toR = Math.PI / 180;
      var dLat = (cLat - sLat) * toR, dLng = (cLng - sLng) * toR;
      var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(sLat * toR) * Math.cos(cLat * toR) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    if (typeof MAPBOX_TOKEN === 'undefined' || !MAPBOX_TOKEN) {
      window.currentDeliveryDistance = Math.round(haversine() * 10) / 10;
      return window.currentDeliveryDistance;
    }

    try {
      var url = 'https://api.mapbox.com/directions/v5/mapbox/driving/' + sLng + ',' + sLat + ';' + cLng + ',' + cLat + '?geometries=geojson&access_token=' + MAPBOX_TOKEN;
      var res = await fetch(url);
      if (!res.ok) throw new Error('Mapbox directions ' + res.status);
      var data = await res.json();
      var meters = (data && data.routes && data.routes[0] && data.routes[0].distance) || 0;
      window.currentDeliveryDistance = Math.round((meters / 1000) * 10) / 10;
    } catch (e) {
      console.warn('⚠️ [CART] Mapbox indisponible, distance haversine utilisée', e);
      window.currentDeliveryDistance = Math.round(haversine() * 10) / 10;
    }
    return window.currentDeliveryDistance;
  }

  // ------------------------------------------
  // 🧮 RECALCUL DYNAMIQUE DU PANIER + CARTE FACTURATION
  // ------------------------------------------
  async function recalculateCartTotal() {
    var items = currentItems();
    if (items.length === 0) return;

    // ✅ Ensure profile prefs are loaded
    if (window.currentUser && window.currentUser.id &&
        (typeof window.currentUser.is_senior === 'undefined' || typeof window.currentUser.is_first_nation === 'undefined')) {
      try {
        var resp = await supabaseClient.from('profiles')
          .select('is_senior, is_first_nation').eq('id', window.currentUser.id).maybeSingle();
        if (resp && resp.data) {
          window.currentUser.is_senior = !!resp.data.is_senior;
          window.currentUser.is_first_nation = !!resp.data.is_first_nation;
        }
      } catch (e) { /* silent */ }
    }

    var is_senior = (window.currentUser && window.currentUser.is_senior) || false;
    var is_first_nation = (window.currentUser && window.currentUser.is_first_nation) || false;

    var settings = await (typeof window.fetchAppSettings === 'function' ? window.fetchAppSettings() : Promise.resolve({}));
    var subtotalVal = items.reduce(function (sum, item) { return sum + (parseFloat(item.price || 0) * parseInt(item.qty || 1)); }, 0);
    var distance = parseFloat(window.currentDeliveryDistance || 0);

    var baseFee = Number(settings.delivery_base_fee) || 7.00;
    var perKm = Number(settings.delivery_per_km_fee) || 1.00;
    var maxDist = Number(settings.max_delivery_distance) || 80;
    var seniorRate = Number(settings.senior_discount_rate) || 0.35;
    var gstRate = Number(settings.gst_rate) || 0.05;
    var qstRate = Number(settings.qst_rate) || 0.09975;
    var tooFar = distance > maxDist;

    var kmFee = perKm * distance;
    var delivery_fee = baseFee + kmFee;
    var seniorSaving = is_senior ? delivery_fee * seniorRate : 0;
    if (is_senior) delivery_fee = delivery_fee * (1 - seniorRate);

    var gst_amount = 0, qst_amount = 0;
    if (!is_first_nation) {
      gst_amount = subtotalVal * gstRate;
      qst_amount = (subtotalVal + gst_amount) * qstRate;
    }

    var total = subtotalVal + delivery_fee + gst_amount + qst_amount;
    var fmt = function (n) { return (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' $'; };
    var setTextLocal = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };

    setTextLocal('cart-subtotal', fmt(subtotalVal));
    setTextLocal('cart-distance', distance > 0 ? '~ ' + distance.toFixed(1) + ' km' : '— km');
    setTextLocal('cart-delivery-fee', fmt(delivery_fee));
    setTextLocal('cart-taxes', fmt(gst_amount + qst_amount));
    setTextLocal('cart-total', fmt(total));
    setTextLocal('checkout-confirm-total', fmt(total));

    // 🧾 Fee breakdown
    var bd = document.getElementById('cart-fee-breakdown');
    if (bd) {
      var rows = '<div style="display:flex;justify-content:space-between;"><span>Frais de base (forfait)</span><span>' + fmt(baseFee) + '</span></div>';
      rows += '<div style="display:flex;justify-content:space-between;"><span>Distance (' + distance.toFixed(1) + ' km × ' + fmt(perKm) + ')</span><span>' + fmt(kmFee) + '</span></div>';
      if (is_senior) rows += '<div style="display:flex;justify-content:space-between;color:#1e40af;"><span>Rabais aîné 65+ (-' + Math.round(seniorRate * 100) + '%)</span><span>− ' + fmt(seniorSaving) + '</span></div>';
      bd.innerHTML = rows;
    }

    // ✅ Address display — shows client's actual address, clickable to edit
    var addrEl = document.getElementById('cart-delivery-address');
    if (addrEl && window.currentUser) {
      var addr = window.currentUser.address || '';
      if (addr) {
        addrEl.textContent = addr;
        addrEl.style.cursor = 'pointer';
        addrEl.title = 'Cliquez pour modifier l\'adresse';
        addrEl.onclick = function () {
          if (typeof window.openEditProfileModal === 'function') window.openEditProfileModal();
        };
      } else {
        addrEl.textContent = '⚠️ Adresse non définie — cliquez pour ajouter';
        addrEl.style.cursor = 'pointer';
        addrEl.style.color = '#ef4444';
        addrEl.onclick = function () {
          if (typeof window.openEditProfileModal === 'function') window.openEditProfileModal();
        };
      }
    }

    var currentBalance = parseFloat((window.currentUser && window.currentUser.wallet_balance) || 0);
    setTextLocal('checkout-confirm-remaining', fmt(Math.max(0, currentBalance - total)));

    // ✅ Billing options card
    var statusContainer = document.getElementById('cart-billing-status');
    if (statusContainer) {
      var badges = '';
      if (is_senior) badges += '<span style="background:#dbeafe;color:#1e40af;padding:4px 10px;border-radius:12px;font-size:0.8rem;font-weight:600;margin-right:6px;">👵 65+ actif</span>';
      if (is_first_nation) badges += '<span style="background:#fef3c7;color:#92400e;padding:4px 10px;border-radius:12px;font-size:0.8rem;font-weight:600;">🪶 Exonération taxes</span>';
      if (tooFar) badges += '<span style="background:#fee2e2;color:#991b1b;padding:4px 10px;border-radius:12px;font-size:0.8rem;font-weight:600;display:inline-block;margin-top:6px;">⚠️ Adresse hors zone (max ' + maxDist + ' km)</span>';
      statusContainer.innerHTML = badges || '<span style="color:#64748b;font-size:0.85rem;">Aucune option de facturation spéciale</span>';
    }

    var warningEl = document.getElementById('cart-balance-warning');
    if (warningEl) warningEl.style.display = currentBalance < total ? 'block' : 'none';

    var blocked = currentBalance < total || tooFar;
    var btnConfirm = document.getElementById('btn-final-confirm');
    if (btnConfirm) { btnConfirm.disabled = blocked; btnConfirm.style.opacity = blocked ? '0.5' : '1'; btnConfirm.style.cursor = blocked ? 'not-allowed' : 'pointer'; }
    var btnGo = document.getElementById('btn-go-to-checkout');
    if (btnGo) { btnGo.disabled = tooFar; btnGo.style.opacity = tooFar ? '0.5' : '1'; }
  }

  // ------------------------------------------
  // 🔁 INITIALISATION DE LA SECTION PANIER
  // ------------------------------------------
  async function initCartSummary() {
    var items = currentItems();
    if (items.length === 0) return;
    var storeId = items[0] && items[0].store_id ? items[0].store_id : null;
    await computeDeliveryDistance(storeId);
    await recalculateCartTotal();
  }

  // Expose globally so 06-client.js and others can call them
  window.recalculateCartTotal = recalculateCartTotal;
  window.initCartSummary = initCartSummary;
  window.computeDeliveryDistance = computeDeliveryDistance;

  // ------------------------------------------
  // API
  // ------------------------------------------
  function addToCart(a, b, c) {
    try {
      injectStyles();
      var args = parseArgs(a, b, c);
      var product = args.product || findProduct(args.productId);

      if (!product) {
        notify('Article introuvable', 'Rechargez la page et réessayez.', 'error');
        return { ok: false, error: 'product_not_found' };
      }

      var productId = product.id !== undefined ? product.id
        : (product.product_id !== undefined ? product.product_id : args.productId);
      var storeId = resolveStoreId(args.storeRef, product);

      if (storeId === null || storeId === undefined || storeId === '') {
        notify('Commerce non identifié', 'Ouvrez un commerce avant d\'ajouter au panier.', 'error');
        return { ok: false, error: 'store_not_found' };
      }

      var items = currentItems();
      for (var i = 0; i < items.length; i++) {
        if (items[i].store_id && !sameId(items[i].store_id, storeId)) {
          if (!window.confirm('Votre panier contient des articles d\'un autre commerce.\n\nVider le panier et commencer une nouvelle commande ?')) {
            return { ok: false, error: 'other_store' };
          }
          items = [];
          break;
        }
      }

      var line = null;
      for (var j = 0; j < items.length; j++) {
        if (sameId(items[j].id, productId) && sameId(items[j].store_id, storeId)) { line = items[j]; break; }
      }

      var finalQty;
      if (line) {
        finalQty = Math.min(toQty(line.qty) + args.qty, MAX_QTY);
        line.qty = finalQty;
        if (args.note) line.remarque = args.note;
        line.price = toPrice(product.price !== undefined ? product.price : line.price);
        if (product.name) line.name = product.name;
        if (product.icon) line.icon = product.icon;
      } else {
        finalQty = args.qty;
        line = {
          id: productId, product_id: productId, store_id: storeId,
          name: product.name || 'Article', price: toPrice(product.price),
          qty: finalQty, icon: product.icon || '📦', remarque: args.note || ''
        };
        items.push(line);
      }

      writeCart(items);
      syncUi(items);
      updateAllCartCounts();
      flyToCart(line.icon);

      if (finalQty === MAX_QTY && args.qty > 0) notify('Maximum atteint', MAX_QTY + ' unités par article.', 'warn');
      else notify('Ajouté au panier', (product.name || 'Article') + ' · ' + money(toPrice(line.price) * finalQty), 'success');

      return { ok: true, item: line, count: count(items), subtotal: subtotal(items) };

    } catch (error) {
      console.error('[CART] addToCart :', error);
      notify('Ajout impossible', 'Une erreur est survenue. Réessayez.', 'error');
      return { ok: false, error: (error && error.message) || 'unknown' };
    }
  }

  function removeFromCart(productId, storeId) {
    var items = currentItems().filter(function (it) {
      if (!sameId(it.id, productId)) return true;
      if (storeId !== undefined && storeId !== null && !sameId(it.store_id, storeId)) return true;
      return false;
    });
    writeCart(items); syncUi(items);
    notify('Retiré du panier', '', 'success');
    return items;
  }

  function setCartQty(productId, qty, storeId) {
    var n = parseInt(qty, 10);
    if (!isFinite(n) || isNaN(n) || n < 1) return removeFromCart(productId, storeId);
    var items = currentItems();
    for (var i = 0; i < items.length; i++) {
      if (sameId(items[i].id, productId) &&
        (storeId === undefined || storeId === null || sameId(items[i].store_id, storeId))) {
        items[i].qty = Math.min(n, MAX_QTY); break;
      }
    }
    writeCart(items); syncUi(items);
    return items;
  }

  function clearCart() { writeCart([]); syncUi([]); return []; }
  function getCart() { return currentItems(); }
  function getCartCount() { return count(currentItems()); }
  function getCartSubtotal() { return subtotal(currentItems()); }
  function getCartStoreId() { var i = currentItems(); return i.length ? i[0].store_id : null; }
  function isInCart(id) {
    var items = currentItems();
    for (var i = 0; i < items.length; i++) if (sameId(items[i].id, id)) return true;
    return false;
  }
  function updateCartUI() { syncUi(currentItems()); }

  function mark(fn) { try { fn[OWNER] = true; } catch (e) { } return fn; }

  function install() {
    injectStyles();
    if (typeof window.updateCartUI === 'function' && !window.updateCartUI[OWNER] && !window.__rgLegacyUpdateCartUI) {
      window.__rgLegacyUpdateCartUI = window.updateCartUI;
    }
    window.addToCart = mark(addToCart);
    window.removeFromCart = mark(removeFromCart);
    window.updateCartQty = mark(setCartQty);
    window.setCartQty = mark(setCartQty);
    window.clearCart = mark(clearCart);
    window.getCart = mark(getCart);
    window.getCartCount = mark(getCartCount);
    window.getCartSubtotal = mark(getCartSubtotal);
    window.getCartTotal = mark(getCartSubtotal);
    window.getCartStoreId = mark(getCartStoreId);
    window.isInCart = mark(isInCart);
    window.updateCartUI = mark(updateCartUI);
    window.RuralGoCart = {
      add: addToCart, remove: removeFromCart, setQty: setCartQty, clear: clearCart,
      items: getCart, count: getCartCount, subtotal: getCartSubtotal,
      storeId: getCartStoreId, refresh: updateCartUI
    };
    writeCart(currentItems());
    syncDom(currentItems());
  }

  install();

  document.addEventListener('app:ready', function () {
    install();
    syncUi(currentItems());
  });

  var guardTicks = 0;
  var guard = setInterval(function () {
    guardTicks += 1;
    if (!window.addToCart || !window.addToCart[OWNER] || typeof window.getCartCount !== 'function') install();
    if (guardTicks >= 40) clearInterval(guard);
  }, 400);

  window.addEventListener('storage', function (e) { if (e.key === STORAGE_KEY) syncUi(currentItems()); });

  var ADD_SELECTOR = '[data-action="add-to-cart"], .add-cart-btn, .modern-add-btn, .btn-add, [onclick*="addToCart"]';
  document.addEventListener('click', function (event) {
    var t = event.target;
    if (!t || typeof t.closest !== 'function') return;
    var btn = t.closest(ADD_SELECTOR);
    if (!btn) return;
    lastSource = btn;
    lastSourceAt = Date.now();
    btn.classList.remove('rg-added');
    void btn.offsetWidth;
    btn.classList.add('rg-added');
    setTimeout(function () { btn.classList.remove('rg-added'); }, 900);
  }, true);

  console.log('✅ [CART] Panier autoritaire installé');
})();