// ═══════════════════════════════════════════════════════════
// IMP — страница «Комбо»: каталог, поиск, импорт в программу.
//   1) пробуем API   /api/combos      (Netlify Functions + Blobs)
//   2) если API нет — статический /combos-data.json
// ═══════════════════════════════════════════════════════════
(function () {
  'use strict';

  var API = '/api/combos';
  var STATIC = '/combos-data.json';
  // Каталог живёт в GitHub Issues (сайт статический, бэкенда нет).
  // Метку не фильтруем: каталог = issue, в теле которого есть код IMP….
  var GH_ISSUES = 'https://api.github.com/repos/lolsosunchik/imp-site/issues' +
    '?state=all&per_page=100&sort=created&direction=desc';
  var root = document.documentElement;
  var lang = root.lang === 'en' ? 'en' : 'ru';
  var usedStatic = false;

  // Порядок ЗАШИТ в коды IMP2-… — не менять!
  var SPELLS = {
    cold_snap: 'Cold Snap',
    ghost_walk: 'Ghost Walk',
    ice_wall: 'Ice Wall',
    tornado: 'Tornado',
    emp: 'EMP',
    alacrity: 'Alacrity',
    chaos_meteor: 'Chaos Meteor',
    sun_strike: 'Sun Strike',
    forged_spirit: 'Forged Spirit',
    deafening_blast: 'Deafening Blast'
  };
  var SPELL_ORDER = Object.keys(SPELLS);

  var T = {
    ru: {
      loading: 'Загрузка…',
      empty: 'В каталоге пока нет комбо. Опубликуйте своё из программы!',
      error: 'Не удалось загрузить каталог. Проверьте подключение.',
      noResults: 'Ничего не найдено по запросу «{q}».',
      importBtn: 'Импорт',
      copyBtn: 'Скопировать код',
      imported: 'Комбо импортировано в IMP!',
      copied: 'Код скопирован — вставь его в IMP → «Комбо» → «Импорт по коду».',
      steps: 'шагов',
      staticNote: 'Онлайн-каталог недоступен — показаны встроенные комбо.',
      placeholder: 'Поиск по названию, описанию или автору…'
    },
    en: {
      loading: 'Loading…',
      empty: 'No combos yet. Publish yours from the app!',
      error: 'Could not load the catalog. Check your connection.',
      noResults: 'No results for "{q}".',
      importBtn: 'Import',
      copyBtn: 'Copy code',
      imported: 'Combo imported into IMP!',
      copied: 'Code copied — paste it into IMP → Combos → Import by code.',
      steps: 'steps',
      staticNote: 'Online catalog unavailable — showing built-in combos.',
      placeholder: 'Search by name, description or author…'
    }
  };

  function t(key) {
    return (T[lang] || T.ru)[key] || '';
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // «1 шаг / 3 шага / 5 шагов»
  function stepsLabel(n) {
    n = Number(n) || 0;
    if (lang === 'en') return n + ' ' + t('steps');
    var mod10 = n % 10;
    var mod100 = n % 100;
    var word = 'шагов';
    if (mod10 === 1 && mod100 !== 11) word = 'шаг';
    else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) word = 'шага';
    return n + ' ' + word;
  }

  // Шаг может быть [idx, delay, cast, auto], [aid, delay, cast, auto] или объектом.
  function spellName(step) {
    var aid = '';
    if (Array.isArray(step)) aid = step[0];
    else if (step && typeof step === 'object') aid = step.ability != null ? step.ability : step.a;
    if (typeof aid === 'number') return SPELLS[SPELL_ORDER[aid]] || '';
    aid = String(aid || '');
    return SPELLS[aid] || aid.replace(/_/g, ' ');
  }

  function toast(message, ms) {
    var el = document.getElementById('toast-site');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast-site';
      el.className = 'toast-site';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-in');
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove('is-in'); }, ms || 2600);
  }

  function copy(text, message) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(message, 4000); },
        function () { legacyCopy(text, message); });
      return;
    }
    legacyCopy(text, message);
  }

  function legacyCopy(text, message) {
    var area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); toast(message, 4000); } catch (e) {}
    document.body.removeChild(area);
  }

  function filterStatic(items, q) {
    if (!q) return items;
    var needle = q.toLowerCase();
    return items.filter(function (item) {
      return ['name', 'description', 'author'].some(function (key) {
        return String(item[key] || '').toLowerCase().indexOf(needle) !== -1;
      });
    });
  }

  function isCode(line) {
    line = String(line || '').trim().replace(/`/g, '');
    return /^IMP[12]/i.test(line) && line.length > 20;
  }

  // GitHub issue -> элемент каталога
  function issueToItem(issue) {
    if (!issue || issue.pull_request) return null;
    var body = String(issue.body || '');
    var code = '';
    var rest = [];
    body.split('\n').forEach(function (raw) {
      if (!code && isCode(raw)) { code = raw.trim().replace(/`/g, ''); return; }
      rest.push(raw);
    });
    if (!code) return null;
    return {
      id: 'gh_' + issue.number,
      name: String(issue.title || '').slice(0, 64),
      description: rest.join(' ').replace(/\s+/g, ' ').trim().slice(0, 280),
      author: (issue.user && issue.user.login) || 'anon',
      code: code,
      created_at: issue.created_at || ''
    };
  }

  function loadStatic(q) {
    return fetch(STATIC, { cache: 'no-store' })
      .then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      })
      .then(function (items) {
        usedStatic = true;
        return filterStatic(Array.isArray(items) ? items : [], q);
      });
  }

  // GitHub API без токена даёт 60 запросов в час на IP,
  // поэтому кэшируем каталог в localStorage.
  var CACHE_KEY = 'imp-combos-cache';
  var CACHE_TTL = 10 * 60 * 1000;

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var box = JSON.parse(raw);
      if (!box || !Array.isArray(box.items)) return null;
      if (Date.now() - (box.at || 0) > CACHE_TTL) return null;
      return box.items;
    } catch (e) { return null; }
  }

  function writeCache(items) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), items: items }));
    } catch (e) {}
  }

  function loadCatalog(q) {
    var cached = readCache();
    if (cached) return Promise.resolve(filterStatic(cached, q));

    return fetch(GH_ISSUES, { cache: 'no-store' })
      .then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      })
      .then(function (issues) {
        if (!Array.isArray(issues)) throw new Error('bad payload');
        var items = issues.map(issueToItem).filter(Boolean);
        items.sort(function (a, b) {
          return String(b.created_at).localeCompare(String(a.created_at));
        });
        // Встроенные комбо сайта показываем вместе с опубликованными.
        return loadStatic('').then(function (presets) {
          usedStatic = false;
          var seen = {};
          items.forEach(function (it) { seen[it.code] = 1; });
          presets = (presets || []).filter(function (it) { return !seen[it.code]; });
          var all = items.concat(presets);
          writeCache(all);
          return filterStatic(all, q);
        }, function () {
          usedStatic = false;
          writeCache(items);
          return filterStatic(items, q);
        });
      })
      .catch(function () {
        return loadStatic(q).catch(function () { return null; });
      });
  }

  var list = document.getElementById('catalog-list');

  function render(items, q) {
    if (!list) return;
    if (!items) {
      list.innerHTML = '<div class="combo-note">' + esc(t('error')) + '</div>';
      return;
    }
    if (!items.length) {
      list.innerHTML = '<div class="combo-note">' +
        esc(q ? t('noResults').replace('{q}', q) : t('empty')) + '</div>';
      return;
    }

    list.innerHTML = items.map(function (item, index) {
      var chain = (item.steps || []).map(function (step) {
        return '<span class="chip">' + esc(spellName(step)) + '</span>';
      }).join('<span class="sep">→</span>');

      var date = item.created_at
        ? new Date(item.created_at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU')
        : '';
      var count = (item.steps || []).length;

      return '<article class="combo-card">' +
        '<div class="combo-card__head">' +
          '<h3 class="combo-card__name">' + esc(item.name || '—') + '</h3>' +
          '<span class="combo-card__author">' + esc(item.author || 'anon') + '</span>' +
        '</div>' +
        (item.description
          ? '<p class="combo-card__desc">' + esc(item.description) + '</p>' : '') +
        (chain ? '<div class="combo-chain">' + chain + '</div>' : '') +
        '<div class="combo-card__foot">' +
          '<span class="combo-card__date">' + esc(date) + ' · ' +
            esc(stepsLabel(count)) + '</span>' +
          '<div class="combo-card__actions">' +
            '<button class="btn btn-ghost" data-action="copy" data-index="' + index + '">' +
              esc(t('copyBtn')) + '</button>' +
            '<button class="btn btn-main" data-action="import" data-index="' + index + '">' +
              esc(t('importBtn')) + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    list._items = items;
  }

  function refresh(q) {
    if (list) list.innerHTML = '<div class="combo-note">' + esc(t('loading')) + '</div>';
    loadCatalog(q).then(function (items) {
      render(items, q);
      if (usedStatic) toast(t('staticNote'), 4000);
    });
  }

  if (list) {
    list.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-action]');
      if (!btn) return;
      var items = list._items || [];
      var item = items[Number(btn.getAttribute('data-index'))];
      if (!item || !item.code) { toast(t('error'), 3000); return; }

      if (btn.getAttribute('data-action') === 'import' &&
          window.pywebview && window.pywebview.api && window.pywebview.api.import_combo) {
        window.pywebview.api.import_combo(item.code);
        toast(t('imported'), 2600);
        return;
      }
      copy(item.code, t('copied'));
    });
  }

  var search = document.getElementById('search');
  var refreshBtn = document.getElementById('refresh');

  if (search) {
    search.placeholder = t('placeholder');
    var timer = null;
    search.addEventListener('input', function () {
      clearTimeout(timer);
      var q = search.value.trim();
      timer = setTimeout(function () { refresh(q); }, 280);
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', function () {
      try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
      refresh(search ? search.value.trim() : '');
    });
  }

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'ru';
    root.lang = lang;
    try { localStorage.setItem('imp-lang', lang); } catch (e) {}
    document.querySelectorAll('[data-set-lang]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-set-lang') === lang));
    });
    if (search) search.placeholder = t('placeholder');
    refresh(search ? search.value.trim() : '');
  }

  document.querySelectorAll('[data-set-lang]').forEach(function (btn) {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-set-lang') === lang));
    btn.addEventListener('click', function () {
      setLang(btn.getAttribute('data-set-lang'));
    });
  });

  // На этой странице main.js не подключён — показываем блоки сразу.
  document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });

  refresh('');
})();
