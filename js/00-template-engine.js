// ==========================================
// 🧩 MOTEUR DE TEMPLATES — VERSION ROBUSTE
// ==========================================
// Garantit qu'un template n'est jamais dupliqué
// et fournit une API cohérente pour le chargement

(function () {
  'use strict';

  // Registry des templates chargés
  const loadedTemplates = new Map();

  // ==========================================
  // CLASSE TemplateEngine
  // ==========================================
  class TemplateEngine {
    constructor() {
      this.registry = new Map();
      this.loading = new Set();
    }

    /**
     * Charge un fragment HTML de manière idempotente
     * @param {string} id - Identifiant unique du template
     * @param {string} url - URL du fichier HTML
     * @param {string} containerId - ID du conteneur cible
     * @param {boolean} forceReload - Force le rechargement
     * @returns {Promise<void>}
     */
    async load(id, url, containerId = 'app-content', forceReload = false) {
      // 1. Vérifier si déjà en cours de chargement
      if (this.loading.has(id)) {
        console.log(`⏳ [TEMPLATE] ${id} déjà en cours de chargement, skip`);
        return;
      }

      // 2. Vérifier si déjà chargé (sauf si forceReload)
      if (!forceReload && this.registry.has(id)) {
        console.log(`✅ [TEMPLATE] ${id} déjà chargé, skip`);
        return;
      }

      // 3. Marquer comme en cours de chargement
      this.loading.add(id);

      try {
        const container = document.getElementById(containerId);
        if (!container) {
          throw new Error(`Conteneur #${containerId} introuvable`);
        }

        // 4. NETTOYER le conteneur avant insertion (clé de la robustesse)
        // Supprime tout contenu existant avec le même ID de template
        const existingTemplate = container.querySelector(`[data-template-id="${id}"]`);
        if (existingTemplate) {
          console.log(`🧹 [TEMPLATE] Nettoyage de l'ancien template ${id}`);
          existingTemplate.remove();
        }

        // 5. Fetch le HTML
        const response = await fetch(url + '?v=' + Date.now(), { cache: 'no-store' });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} pour ${url}`);
        }

        const html = await response.text();

        // 6. Parser et envelopper avec l'ID de template
        const wrapper = document.createElement('div');
        wrapper.setAttribute('data-template-id', id);
        wrapper.setAttribute('data-template-url', url);
        wrapper.setAttribute('data-template-loaded', new Date().toISOString());
        wrapper.innerHTML = html;

        // 7. Insérer dans le conteneur
        container.appendChild(wrapper);

        // 8. Enregistrer dans le registry
        this.registry.set(id, {
          url,
          containerId,
          element: wrapper,
          loadedAt: Date.now()
        });

        console.log(`✅ [TEMPLATE] ${id} chargé avec succès`);

      } catch (error) {
        console.error(`❌ [TEMPLATE] Erreur chargement ${id}:`, error);
        throw error;
      } finally {
        // 9. Retirer de l'ensemble de chargement
        this.loading.delete(id);
      }
    }

    /**
     * Charge plusieurs templates en parallèle
     * @param {Array<{id: string, url: string, containerId?: string}>} templates
     * @returns {Promise<void>}
     */
    async loadMultiple(templates) {
      const promises = templates.map(t => 
        this.load(t.id, t.url, t.containerId || 'app-content')
      );
      await Promise.all(promises);
    }

    /**
     * Supprime un template spécifique
     * @param {string} id - ID du template à supprimer
     * @returns {boolean}
     */
    remove(id) {
      const entry = this.registry.get(id);
      if (entry && entry.element) {
        entry.element.remove();
        this.registry.delete(id);
        console.log(`🗑️ [TEMPLATE] ${id} supprimé`);
        return true;
      }
      return false;
    }

    /**
     * Supprime TOUS les templates (reset complet)
     * @returns {void}
     */
    clearAll() {
      this.registry.forEach((entry, id) => {
        if (entry.element) entry.element.remove();
      });
      this.registry.clear();
      console.log('🧹 [TEMPLATE] Tous les templates supprimés');
    }

    /**
     * Vérifie si un template est chargé
     * @param {string} id
     * @returns {boolean}
     */
    isLoaded(id) {
      return this.registry.has(id);
    }

    /**
     * Recharge un template (force reload)
     * @param {string} id
     * @param {string} url
     * @param {string} containerId
     * @returns {Promise<void>}
     */
    async reload(id, url, containerId = 'app-content') {
      return this.load(id, url, containerId, true);
    }

    /**
     * Liste tous les templates chargés
     * @returns {Array}
     */
    list() {
      return Array.from(this.registry.entries()).map(([id, data]) => ({
        id,
        url: data.url,
        containerId: data.containerId,
        loadedAt: data.loadedAt
      }));
    }
  }

  // ==========================================
  // EXPORT GLOBAL
  // ==========================================
  window.TemplateEngine = TemplateEngine;
  window.templateEngine = new TemplateEngine();

  console.log('✅ [TEMPLATE ENGINE] Initialisé');
})();