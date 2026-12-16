/**
 * Vedika Shopify — API Client + Widget Renderers
 *
 * Used by Liquid blocks (horoscope.liquid, tarot.liquid, etc.)
 * All rendering uses safe DOM methods (createElement, textContent).
 *
 * (c) Vedika Intelligence — https://vedika.io
 */

(function () {
  'use strict';

  // =========================================================================
  // CONSTANTS
  // =========================================================================

  var SIGNS = [
    { id: 'aries',       symbol: '♈', name: 'Aries' },
    { id: 'taurus',      symbol: '♉', name: 'Taurus' },
    { id: 'gemini',      symbol: '♊', name: 'Gemini' },
    { id: 'cancer',      symbol: '♋', name: 'Cancer' },
    { id: 'leo',         symbol: '♌', name: 'Leo' },
    { id: 'virgo',       symbol: '♍', name: 'Virgo' },
    { id: 'libra',       symbol: '♎', name: 'Libra' },
    { id: 'scorpio',     symbol: '♏', name: 'Scorpio' },
    { id: 'sagittarius', symbol: '♐', name: 'Sagittarius' },
    { id: 'capricorn',   symbol: '♑', name: 'Capricorn' },
    { id: 'aquarius',    symbol: '♒', name: 'Aquarius' },
    { id: 'pisces',      symbol: '♓', name: 'Pisces' }
  ];

  var GEMSTONE_ICONS = {
    'Diamond': '💎', 'Ruby': '🔴', 'Sapphire': '🔵',
    'Emerald': '🟢', 'Amethyst': '🟣', 'Citrine': '🟡',
    'Pearl': '⚪', 'Coral': '🔴', 'Topaz': '🟡'
  };

  // =========================================================================
  // DOM HELPERS
  // =========================================================================

  function mk(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }

  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }

  function getSign(id) {
    for (var i = 0; i < SIGNS.length; i++) { if (SIGNS[i].id === id) return SIGNS[i]; }
    return SIGNS[0];
  }

  function todayStr() { return new Date().toISOString().split('T')[0]; }

  // =========================================================================
  // API CLIENT
  // =========================================================================

  // No API key is ever read into a request (Vastu review register leaks#3,
  // 2026-09-17). Anything in theme markup or window.VedikaConfig reaches every
  // storefront visitor, so a key there could be read and billed by anyone.
  // Requests go to the app proxy on the shop's own domain (/apps/vedika by
  // default); the proxy server adds the key. A leftover data-api-key attribute
  // or VedikaConfig.apiKey from an older theme is ignored with one warning.
  var DEFAULT_PROXY_BASE = '/apps/vedika';
  var keyWarned = false;

  function warnIgnoredKey(container) {
    var legacy = container.getAttribute('data-api-key') || (window.VedikaConfig && window.VedikaConfig.apiKey);
    if (!legacy || keyWarned) return;
    keyWarned = true;
    if (window.console && console.warn) {
      console.warn('[vedika] The API key in this theme is ignored and was not sent. Remove it: a key in page markup is readable by every visitor. The app proxy adds the key server-side.');
    }
  }

  function getConfig(container) {
    warnIgnoredKey(container);
    var base = container.getAttribute('data-proxy-base') ||
      (window.VedikaConfig && window.VedikaConfig.proxyBase) || DEFAULT_PROXY_BASE;
    return {
      base: String(base).replace(/\/+$/, ''),
      lang: container.getAttribute('data-lang') || 'en',
      theme: container.getAttribute('data-theme') || 'light'
    };
  }

  function apiFetch(base, path, lang) {
    var url = base + path;
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    if (lang && lang !== 'en') url += sep + 'lang=' + encodeURIComponent(lang);

    return fetch(url, { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('API returned ' + r.status); return r.json(); })
      .then(function (j) { if (j.success === false) throw new Error(j.error || 'API error'); return j.data || j; });
  }

  // =========================================================================
  // SHARED COMPONENTS
  // =========================================================================

  function showLoading(c, msg) {
    clear(c);
    var w = mk('div', 'vedika-loading');
    w.appendChild(mk('div', 'vedika-loading__spinner'));
    w.appendChild(mk('p', null, msg || 'Loading...'));
    c.appendChild(w);
  }

  function showError(c, msg, retryFn) {
    clear(c);
    var w = mk('div', 'vedika-error');
    w.appendChild(mk('span', 'vedika-error__icon', '⚠'));
    w.appendChild(mk('p', null, msg));
    if (retryFn) {
      var btn = mk('button', 'vedika-btn vedika-btn--outline', 'Retry');
      btn.addEventListener('click', retryFn);
      w.appendChild(btn);
    }
    c.appendChild(w);
  }

  function makeHeader(icon, title, badge) {
    var hdr = mk('div', 'vedika-header');
    var ttl = mk('div', 'vedika-header__title');
    ttl.appendChild(mk('span', 'vedika-header__icon', icon));
    ttl.appendChild(document.createTextNode(' ' + title));
    hdr.appendChild(ttl);
    if (badge) hdr.appendChild(mk('span', 'vedika-header__badge', badge));
    return hdr;
  }

  function makeFooter(date) {
    var f = mk('div', 'vedika-footer');
    var brand = mk('div', 'vedika-footer__brand');
    brand.appendChild(document.createTextNode('Powered by '));
    var a = mk('a');
    a.href = 'https://vedika.io';
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Vedika AI';
    brand.appendChild(a);
    f.appendChild(brand);
    f.appendChild(mk('div', 'vedika-footer__date', date || todayStr()));
    return f;
  }

  function makeSignSelector(active, onSelect) {
    var wrap = mk('div', 'vedika-sign-selector');
    for (var i = 0; i < SIGNS.length; i++) {
      (function (s) {
        var btn = mk('button', 'vedika-sign-btn' + (s.id === active ? ' active' : ''));
        btn.appendChild(mk('span', 'vedika-sign-btn__symbol', s.symbol));
        btn.appendChild(document.createTextNode(s.name));
        btn.addEventListener('click', function () { onSelect(s.id); });
        wrap.appendChild(btn);
      })(SIGNS[i]);
    }
    return wrap;
  }

  // =========================================================================
  // HOROSCOPE RENDERER
  // =========================================================================

  function renderHoroscope(container) {
    var cfg = getConfig(container);
    var sign = (container.getAttribute('data-sign') || 'aries').toLowerCase();
    var period = (container.getAttribute('data-period') || 'daily').toLowerCase();
    container.setAttribute('data-theme', cfg.theme);

    function load(s) {
      sign = s;
      showLoading(container, 'Loading horoscope...');
      var path = period === 'daily' ? '/horoscope/' + sign : '/horoscope/' + sign + '/' + period;
      apiFetch(cfg.base, path, cfg.lang)
        .then(render)
        .catch(function (e) { showError(container, e.message, function () { load(sign); }); });
    }

    function render(data) {
      clear(container);
      var info = getSign(sign);

      container.appendChild(makeHeader(info.symbol, info.name + ' Horoscope', data.period || period));
      container.appendChild(makeSignSelector(sign, load));
      container.appendChild(mk('div', 'vedika-prediction', data.prediction || ''));

      if (data.categories) {
        var grid = mk('div', 'vedika-categories');
        var labels = { love: '❤ Love', career: '💼 Career', health: '🌿 Health', finance: '💰 Finance' };
        ['love', 'career', 'health', 'finance'].forEach(function (k) {
          var c = data.categories[k];
          if (!c) return;
          var card = mk('div', 'vedika-category');
          card.appendChild(mk('div', 'vedika-category__label', labels[k]));
          card.appendChild(mk('div', 'vedika-category__text', c.text || ''));
          if (c.score) card.appendChild(mk('span', 'vedika-category__score', c.score + '/100'));
          grid.appendChild(card);
        });
        container.appendChild(grid);
      }

      var lucky = mk('div', 'vedika-lucky-row');
      [{ l: 'Lucky #', v: data.lucky_number }, { l: 'Color', v: data.lucky_color },
       { l: 'Mood', v: data.mood }, { l: 'Match', v: data.compatibility }].forEach(function (x) {
        if (x.v == null) return;
        var sp = mk('span', 'vedika-lucky-item');
        sp.appendChild(mk('span', 'vedika-lucky-item__label', x.l));
        sp.appendChild(document.createTextNode(' ' + x.v));
        lucky.appendChild(sp);
      });
      container.appendChild(lucky);
      container.appendChild(makeFooter(data.date));
    }

    load(sign);
  }

  // =========================================================================
  // TAROT RENDERER
  // =========================================================================

  function renderTarot(container) {
    var cfg = getConfig(container);
    container.setAttribute('data-theme', cfg.theme);

    function load() {
      showLoading(container, 'Drawing your card...');
      apiFetch(cfg.base, '/tarot/card-of-the-day', cfg.lang)
        .then(render)
        .catch(function (e) { showError(container, e.message, load); });
    }

    function render(data) {
      clear(container);
      var card = data.card || {};
      var arcana = card.arcana === 'major' ? 'Major Arcana' : (card.suit ? card.suit + ' — Minor Arcana' : 'Minor Arcana');

      container.appendChild(makeHeader('🃏', 'Card of the Day', card.upright ? 'Upright' : 'Reversed'));

      var cardDiv = mk('div', 'vedika-tarot-card');
      cardDiv.appendChild(mk('span', 'vedika-tarot-card__symbol', '🃏'));
      cardDiv.appendChild(mk('div', 'vedika-tarot-card__name', card.name || 'Unknown'));
      cardDiv.appendChild(mk('div', 'vedika-tarot-card__arcana', arcana));
      cardDiv.appendChild(mk('div', 'vedika-tarot-card__meaning', card.meaning || ''));

      if (card.keywords && card.keywords.length) {
        var kw = mk('div', 'vedika-tarot-keywords');
        for (var i = 0; i < card.keywords.length; i++) {
          kw.appendChild(mk('span', 'vedika-tarot-keyword', card.keywords[i]));
        }
        cardDiv.appendChild(kw);
      }
      container.appendChild(cardDiv);

      if (data.affirmation) {
        container.appendChild(mk('div', 'vedika-tarot-affirmation', '"' + data.affirmation + '"'));
      }

      container.appendChild(makeFooter(data.date || todayStr()));
    }

    load();
  }

  // =========================================================================
  // COMPATIBILITY RENDERER
  // =========================================================================

  // The matching route compares two birth charts, so it is a POST with both births.
  var MATCH_ROUTE = '/astrology/matching/ashtakoota';
  var PARTNERS = [['male', 'Male partner'], ['female', 'Female partner']];
  var MISSING_DETAILS = 'Enter the birth date, time and city for both people.';
  var BAD_DETAILS = 'Please check both birth dates, times and cities. If a city is not found, try the nearest large city.';
  var UNAVAILABLE = 'Matching is unavailable right now. Please try again.';

  function postMatch(url, people, lang) {
    if (lang && lang !== 'en') url += '?lang=' + encodeURIComponent(lang);
    return fetch(url, {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(people)
    })
      .then(function (r) {
        if (!r.ok) { var e = new Error('API returned ' + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .then(function (j) {
        var d = j && j.data;
        // Never show a score the service did not send.
        if (!d || j.success === false || typeof d.total_points !== 'number' || !(d.maximum_points > 0)) {
          throw new Error('Unexpected response');
        }
        return { data: d, sample: !!(j.meta && j.meta.sample) };
      });
  }

  function addInput(parent, type, label) {
    var wrap = mk('label', 'vedika-field');
    wrap.appendChild(mk('span', null, label));
    var input = mk('input', 'vedika-input');
    input.type = type;
    if (type === 'text') input.maxLength = 100;
    wrap.appendChild(input);
    parent.appendChild(wrap);
    return input;
  }

  function renderCompatibility(container) {
    var cfg = getConfig(container);
    var lang = cfg.lang;
    container.setAttribute('data-theme', cfg.theme);
    var fields = {};
    var button, resultDiv;
    var busy = false;

    function buildUI() {
      clear(container);
      container.appendChild(makeHeader('❤', 'Compatibility', 'Ashtakoot'));

      PARTNERS.forEach(function (p) {
        var group = mk('fieldset', 'vedika-person');
        group.appendChild(mk('legend', null, p[1]));
        fields[p[0]] = {
          date: addInput(group, 'date', 'Birth date'),
          time: addInput(group, 'time', 'Birth time'),
          place: addInput(group, 'text', 'Birth city')
        };
        container.appendChild(group);
      });

      button = mk('button', 'vedika-btn', 'Check');
      button.type = 'button';
      button.addEventListener('click', loadResult);
      container.appendChild(button);

      resultDiv = mk('div', 'vedika-compat-result');
      container.appendChild(resultDiv);
      container.appendChild(makeFooter());
    }

    function readPeople() {
      var people = {};
      for (var i = 0; i < PARTNERS.length; i++) {
        var side = PARTNERS[i][0];
        var f = fields[side];
        var person = { date: f.date.value, time: f.time.value, place: String(f.place.value).trim() };
        if (!person.date || !person.time || !person.place) return null;
        people[side] = person;
      }
      return people;
    }

    function showMessage(message) {
      clear(resultDiv);
      resultDiv.appendChild(mk('p', 'vedika-error__text', message));
    }

    function loadResult() {
      // One call at a time: every live call is billed.
      if (busy) return;
      var people = readPeople();
      if (!people) { showMessage(MISSING_DETAILS); return; }
      busy = true;
      button.disabled = true;
      clear(resultDiv);
      var loading = mk('div', 'vedika-loading');
      loading.appendChild(mk('div', 'vedika-loading__spinner'));
      resultDiv.appendChild(loading);

      postMatch(cfg.base + MATCH_ROUTE, people, lang)
        .then(renderResult)
        .catch(function (e) { showMessage(e.status === 400 ? BAD_DETAILS : UNAVAILABLE); })
        .then(function () { busy = false; button.disabled = false; });
    }

    function renderResult(match) {
      clear(resultDiv);
      var data = match.data;
      if (match.sample) {
        resultDiv.appendChild(mk('p', 'vedika-compat-note', 'Sample result: not calculated from the details above.'));
      }

      var infos = [data.male_info, data.female_info];
      if (infos[0] && infos[1]) {
        var signs = mk('div', 'vedika-compat-signs');
        for (var s = 0; s < infos.length; s++) {
          if (s) signs.appendChild(mk('span', 'vedika-compat-heart', '❤'));
          var cell = mk('div', 'vedika-compat-sign');
          for (var n = 0; n < SIGNS.length; n++) {
            if (SIGNS[n].name === infos[s].moon_sign) cell.appendChild(mk('span', 'vedika-compat-sign__symbol', SIGNS[n].symbol));
          }
          cell.appendChild(mk('div', 'vedika-compat-sign__name', PARTNERS[s][1] + ': Moon in ' + infos[s].moon_sign));
          signs.appendChild(cell);
        }
        resultDiv.appendChild(signs);
      }

      var score = mk('div', 'vedika-compat-score');
      score.appendChild(mk('div', 'vedika-compat-score__value', data.total_points + '/' + data.maximum_points));
      score.appendChild(mk('div', 'vedika-compat-score__label', Math.round((data.total_points / data.maximum_points) * 100) + '% Compatible'));
      resultDiv.appendChild(score);

      var kootas = Array.isArray(data.guna_kootas) ? data.guna_kootas : [];
      if (kootas.length) {
        var list = mk('ul', 'vedika-compat-details');
        for (var i = 0; i < kootas.length; i++) {
          var k = kootas[i];
          if (typeof k.points !== 'number' || !(k.maximum_points > 0)) continue;
          var li = mk('li');
          li.appendChild(mk('span', 'vedika-compat-details__name', k.name || ''));
          li.appendChild(mk('span', null, k.points + '/' + k.maximum_points));
          var bar = mk('span', 'vedika-compat-details__bar');
          var fill = mk('span', 'vedika-compat-details__fill');
          fill.style.width = Math.round((k.points / k.maximum_points) * 100) + '%';
          bar.appendChild(fill);
          li.appendChild(bar);
          list.appendChild(li);
        }
        resultDiv.appendChild(list);
      }

      if (data.recommendation) {
        resultDiv.appendChild(mk('div', 'vedika-prediction', data.recommendation));
      }
    }

    buildUI();
  }

  // =========================================================================
  // GEMSTONE RENDERER
  // =========================================================================

  function renderGemstone(container) {
    var cfg = getConfig(container);
    var sign = (container.getAttribute('data-sign') || 'aries').toLowerCase();
    container.setAttribute('data-theme', cfg.theme);

    var seq = 0;

    function load(s) {
      sign = s;
      var mine = ++seq;
      showLoading(container, 'Finding your gemstones...');
      apiFetch(cfg.base, '/crystals/by-zodiac/' + s, cfg.lang)
        .then(function (data) { if (seq === mine) render(data); })
        .catch(function (e) { if (seq === mine) showError(container, e.message, function () { load(s); }); });
    }

    // The route serves data.crystals: an array of named objects. Only entries with
    // a real name are shown; every other field is optional reference text.
    function usableCrystals(data) {
      var list = data && data.crystals;
      if (!Array.isArray(list)) throw new Error('Unexpected response: no crystal list');
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c && typeof c === 'object' && typeof c.name === 'string' && c.name.trim()) out.push(c);
      }
      if (list.length && !out.length) throw new Error('Unexpected response: crystals have no names');
      return out;
    }

    function textList(v) {
      if (!Array.isArray(v)) return '';
      return v.filter(function (x) { return typeof x === 'string' && x.trim(); }).join(', ');
    }

    function referenceLine(c) {
      var parts = [];
      if (typeof c.color === 'string' && c.color.trim()) parts.push('Color: ' + c.color);
      if (typeof c.element === 'string' && c.element.trim()) parts.push('Element: ' + c.element);
      if (typeof c.hardness === 'number' && isFinite(c.hardness)) parts.push('Hardness: ' + c.hardness);
      [['Planets', c.planets], ['Chakras', c.chakras], ['Properties', c.healingProperties]].forEach(function (f) {
        var t = textList(f[1]);
        if (t) parts.push(f[0] + ': ' + t);
      });
      return parts.join(' · ');
    }

    function crystalCard(c) {
      var name = c.name.trim();
      var sec = mk('div', 'vedika-gemstone-section');
      var list = mk('div', 'vedika-gemstone-list');
      var gem = mk('div', 'vedika-gemstone-item vedika-gemstone-item--primary');
      gem.appendChild(mk('span', 'vedika-gemstone-item__icon', GEMSTONE_ICONS[name] || '💎'));
      gem.appendChild(mk('span', 'vedika-gemstone-item__name', name));
      list.appendChild(gem);
      sec.appendChild(list);
      if (typeof c.description === 'string' && c.description.trim()) {
        sec.appendChild(mk('div', 'vedika-prediction', c.description));
      }
      var ref = referenceLine(c);
      if (ref) sec.appendChild(mk('div', 'vedika-gemstone-section__label', ref));
      return sec;
    }

    function render(data) {
      var crystals = usableCrystals(data);
      clear(container);
      var info = getSign(sign);

      container.appendChild(makeHeader('💎', info.name + ' Gemstones', 'Vedic'));
      container.appendChild(makeSignSelector(sign, load));

      if (!crystals.length) {
        container.appendChild(mk('div', 'vedika-prediction', 'No gemstones were returned for ' + info.name + '.'));
      }
      for (var i = 0; i < crystals.length; i++) container.appendChild(crystalCard(crystals[i]));

      container.appendChild(makeFooter());
    }

    load(sign);
  }

  // =========================================================================
  // PUBLIC API
  // =========================================================================

  window.VedikaShopify = {
    renderHoroscope: renderHoroscope,
    renderTarot: renderTarot,
    renderCompatibility: renderCompatibility,
    renderGemstone: renderGemstone,
    SIGNS: SIGNS
  };

})();
