// ==========================================
// 🧩 MOTEUR DE TEMPLATES RURALGO — VERSION UNIFIÉE
// ==========================================
// ⚠️ CE FICHIER EST LE SEUL MOTEUR DE TEMPLATES.
// Ne jamais redéfinir window.templateEngine ailleurs.
// ==========================================

(function () {
  'use strict';

  class TemplateEngine {
    constructor() {
      this.registry = new Map();
      this.loading = new Set();
    }

    async load(id, url, containerId = 'app-content', position = 'beforeend', forceReload = false) {
      if (this.loading.has(id)) {
        console.log(`⏳ [TEMPLATE] ${id} déjà en cours, skip`);
        return;
      }

      if (!forceReload && this.registry.has(id)) {
        console.log(`✅ [TEMPLATE] ${id} déjà chargé, skip`);
        return;
      }

      this.loading.add(id);

      try {
        const container = document.getElementById(containerId);
        if (!container) throw new Error(`Conteneur #${containerId} introuvable`);

        // Anti-doublon : retirer les anciens noeuds si rechargement
        if (this.registry.has(id)) {
          this.remove(id);
        }

        const response = await fetch(url + '?v=' + Date.now(), { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status} pour ${url}`);
        const html = await response.text();

        const temp = document.createElement('div');
        temp.innerHTML = html;

        const nodes = Array.from(temp.childNodes);

        if (position === 'afterbegin') {
          const reference = container.firstChild;
          nodes.forEach(node => container.insertBefore(node, reference));
        } else {
          nodes.forEach(node => container.appendChild(node));
        }

        this.registry.set(id, { url, containerId, position, nodes, loadedAt: Date.now() });
        console.log(`✅ [TEMPLATE] ${id} injecté (${position})`);

      } catch (error) {
        console.error(`❌ [TEMPLATE] Erreur ${id}:`, error);
        throw error;
      } finally {
        this.loading.delete(id);
      }
    }

    async loadInOrder(templates) {
      for (const t of templates) {
        await this.load(t.id, t.url, t.containerId || 'app-content', t.position || 'beforeend');
      }
    }

    async loadMultiple(templates) {
      await Promise.all(templates.map(t =>
        this.load(t.id, t.url, t.containerId || 'app-content', t.position || 'beforeend')
      ));
    }

    remove(id) {
      const entry = this.registry.get(id);
      if (!entry) return false;
      (entry.nodes || []).forEach(node => {
        if (node && node.parentNode) node.parentNode.removeChild(node);
      });
      this.registry.delete(id);
      console.log(`🗑️ [TEMPLATE] ${id} retiré`);
      return true;
    }

    clearAll() {
      Array.from(this.registry.keys()).forEach(id => this.remove(id));
      console.log('🧹 [TEMPLATE] Tous les templates retirés');
    }

    async reload(id, url, containerId = 'app-content', position = 'beforeend') {
      return this.load(id, url, containerId, position, true);
    }

    isLoaded(id) { return this.registry.has(id); }

    list() {
      return Array.from(this.registry.entries()).map(([id, data]) => ({
        id, url: data.url, position: data.position, loadedAt: data.loadedAt
      }));
    }
  }

  window.TemplateEngine = TemplateEngine;
  window.templateEngine = new TemplateEngine();

  console.log('✅ [TEMPLATE ENGINE] Initialisé (version unifiée)');
})();