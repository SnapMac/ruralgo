
(function (global) {
  'use strict';

  var TEXT_FIELDS = [
    'badge', 'title', 'titleAccent', 'subtitle',
    'primaryLabel', 'secondaryLabel',
    'cardTitle', 'cardSubtitle', 'cardTime',
    'metaPrimary', 'metaSecondary', 'tag'
  ];

  var STATUS = {
    available: { label: 'Disponible', aria: 'Livreur disponible' },
    busy: { label: 'Occupé', aria: 'Livreur occupé' }
  };

  function resolve(target) {
    if (typeof target === 'string') return document.querySelector(target);
    return target || null;
  }

  function setText(root, field, value) {
    if (value === undefined || value === null) return;
    var nodes = root.querySelectorAll('[data-field="' + field + '"]');
    Array.prototype.forEach.call(nodes, function (node) {
      node.textContent = String(value);
    });
  }

  function normalizeStatus(value) {
    var status = String(value || '').toLowerCase();
    if (value === true || status === 'busy' || status === 'occupe' || status === 'occupé' || status === 'unavailable') {
      return 'busy';
    }
    return 'available';
  }

  function setAvailability(target, value) {
    var root = resolve(target);
    if (!root) return null;
    var state = normalizeStatus(value);
    var content = STATUS[state];
    root.dataset.availability = state;
    var indicators = root.querySelectorAll('[data-driver-status]');
    Array.prototype.forEach.call(indicators, function (indicator) {
      indicator.dataset.status = state;
      indicator.setAttribute('aria-label', content.aria);
      var label = indicator.querySelector('[data-availability-label]');
      if (label) label.textContent = content.label;
    });
    return root;
  }

  function render(target, data) {
    var root = resolve(target);
    if (!root || !data) return root;

    if (data.background) {
      var background = String(data.background);
      root.dataset.background = background;
      root.style.backgroundImage = 'url(' + JSON.stringify(background) + ')';
    }

    TEXT_FIELDS.forEach(function (field) {
      if (Object.prototype.hasOwnProperty.call(data, field)) {
        setText(root, field, data[field]);
      }
    });
    if (Object.prototype.hasOwnProperty.call(data, 'title') &&
        !Object.prototype.hasOwnProperty.call(data, 'titleAccent')) {
      setText(root, 'titleAccent', '');
    }

    if (data.progress !== undefined && data.progress !== null) {
      var progress = Math.max(0, Math.min(100, Number(data.progress) || 0));
      var tracks = root.querySelectorAll('[data-field="progress"]');
      Array.prototype.forEach.call(tracks, function (track) {
        track.dataset.progress = String(progress);
        track.setAttribute('aria-valuenow', String(progress));
        var bar = track.querySelector('i');
        if (bar) bar.style.width = progress + '%';
      });
    }

    if (data.availability !== undefined || data.driverAvailability !== undefined) {
      setAvailability(root, data.availability !== undefined ? data.availability : data.driverAvailability);
    }

    if (data.ariaLabel) root.setAttribute('aria-label', String(data.ariaLabel));
    return root;
  }

  global.RuralGoBanners = {
    render: render,
    setText: function (target, field, value) {
      var root = resolve(target);
      if (!root) return null;
      setText(root, field, value);
      return root;
    },
    setAvailability: setAvailability
  };
})(typeof window !== 'undefined' ? window : this);

