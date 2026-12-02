// ═══════════════════════════════════════════════════════════
// IMP — страница «Комбо»: каталог из статического JSON.
//   Источник: /combos-data.json
// ═══════════════════════════════════════════════════════════
(function () {
  'use strict';

  var STATIC = '../combos-data.json';
  var root = document.documentElement;
  var lang = root.lang === 'en' ? 'en' : 'ru';

  // Словарь для красивого отображения названий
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

  var T = {
    ru: {
      loading: 'Загрузка…',
      empty: 'В каталоге пока нет комбо.',
      error: 'Не удалось загрузить каталог. Проверьте подключение.',
      noResults: 'Ничего не найдено по запросу «{q}».',
      importBtn: 'Импорт',
      copyBtn: 'Скопировать код',
      imported: 'Комбо импортировано в IMP!',
      copied: 'Код скопирован — вставь его в IMP → «Комбо» → «Импорт по коду».',
      steps: 'шагов',
      placeholder: 'Поиск по названию, описанию или автору…'
    },
    en: {
      loading: 'Loading…',
      empty: 'No combos yet.',
      error: 'Could not load the catalog. Check your connection.',
      noResults: 'No results for "{q}".',
      importBtn: 'Import',
      copyBtn: 'Copy code',
      imported: 'Combo imported into IMP!',
      copied: 'Code copied — paste it into IMP → Combos → Import by code.',
      steps: 'steps',
      placeholder: 'Search by name, description or author…'
    }
  };

  function t(key) {
    return (T[lang] || T.ru)[key] || '';
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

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

  // Читает шаг из вашего JSON: ["tornado", 900, "D", true]
  function spellName(step) {
    var aid = '';
    if (Array.isArray(step)) {
      aid = step[0]; // берем первый элемент (название)
    } else if (step && typeof step === 'object') {
      aid = step.ability != null ? step.ability : step.a;
    }
    
    // Если пришло число (старый формат), берем по индексу
    if (typeof aid === 'number') {
      var order = Object.keys(SPELLS);
      return SPELLS[order[aid]] || '';
    }
    
    // Если пришла строка (ваш формат), ищем в словаре или форматируем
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

  function filterItems(items, q) {
    if (!q) return items;
    var needle = q.toLowerCase();
    return items.filter(function (item) {
      return ['name', 'description', 'author'].some(function (key) {
        return String(item[key] || '').toLowerCase().indexOf(needle) !== -1;
      });
    });
  }

  // Загружаем только JSON
  function loadCatalog(q) {
    return fetch(STATIC, { cache: 'no-store' })
      .then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      })
      .then(function (items) {
        return filterItems(Array.isArray(items) ? items : [], q);
      })
      .catch(function () { return null; });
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
      // Проходимся по массиву шагов (tornado, chaos_meteor и т.д.)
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
    loadCatalog(q).then(function (items) { render(items, q); });
  }

  if (list) {
    list.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-action]');
      if (!btn) return;
      var items = list._items || [];
      var item = items[Number(btn.getAttribute('data-index'))];
      
      // Проверка на наличие кода
      if (!item || !item.code) { 
        toast('В этом комбо нет кода для импорта', 3000); 
        return; 
      }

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

  document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });

  refresh('');
})();
