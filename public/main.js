(function () {
  'use strict';

  var root = document.documentElement;

  /* ---------- Language ---------- */
  var TITLES = {
    ru: 'GulitarNP — Invoker Macro Pro (IMP)',
    en: 'GulitarNP — Invoker Macro Pro (IMP)'
  };
  var DESCS = {
    ru: 'GulitarNP — независимый разработчик и автор IMP (Invoker Macro Pro), бесплатной утилиты для игры за Инвокера в Dota 2.',
    en: 'GulitarNP — independent developer and author of IMP (Invoker Macro Pro), a free Invoker utility for Dota 2.'
  };

  function setLang(lang) {
    lang = lang === 'en' ? 'en' : 'ru';
    root.lang = lang;
    document.title = TITLES[lang];
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', DESCS[lang]);
    try { localStorage.setItem('imp-lang', lang); } catch (e) {}
    document.querySelectorAll('[data-set-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === lang));
    });
    renderSpell(lastSpell);
    renderDF();
  }

  document.querySelectorAll('[data-set-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () { setLang(btn.getAttribute('data-set-lang')); });
  });

  /* ---------- Invoke demo ---------- */
  // Key = orbs sorted alphabetically (E < Q < W)
  var SPELLS = {
    QQQ: { name: 'Cold Snap', c: 'quas', ru: 'Серия мини-станов по цели', en: 'Chains mini-stuns on a target' },
    QQW: { name: 'Ghost Walk', c: 'quas', ru: 'Невидимость и замедление врагов рядом', en: 'Invisibility that slows nearby enemies' },
    EQQ: { name: 'Ice Wall', c: 'quas', ru: 'Стена льда, замедляющая врагов', en: 'A wall of ice that slows enemies' },
    WWW: { name: 'EMP', c: 'wex', ru: 'Выжигает ману по области', en: 'Burns mana in an area' },
    QWW: { name: 'Tornado', c: 'wex', ru: 'Подбрасывает врагов в воздух', en: 'Lifts enemies into the air' },
    EWW: { name: 'Alacrity', c: 'wex', ru: 'Скорость атаки и урон союзнику', en: 'Attack speed and damage for an ally' },
    EEE: { name: 'Sun Strike', c: 'exort', ru: 'Удар солнца в любую точку карты', en: 'A strike anywhere on the map' },
    EEQ: { name: 'Forge Spirit', c: 'exort', ru: 'Призывает огненных духов', en: 'Summons forged spirits' },
    EEW: { name: 'Chaos Meteor', c: 'exort', ru: 'Катящийся огненный метеор', en: 'A rolling, burning meteor' },
    EQW: { name: 'Deafening Blast', c: 'gold', ru: 'Волна, отбрасывающая и обезоруживающая', en: 'A wave that knocks back and disarms' }
  };
  var CLASS = { Q: 'is-q', W: 'is-w', E: 'is-e' };

  var orbs = [];
  var d = null, f = null;
  var lastSpell = null;
  var slots = document.querySelectorAll('.orb.slot');
  var nameEl = document.getElementById('spell-name');
  var descEl = document.getElementById('spell-desc');
  var core = document.getElementById('core');
  var slotD = document.getElementById('slot-d');
  var slotF = document.getElementById('slot-f');

  function renderOrbs(popIndex) {
    slots.forEach(function (el, i) {
      el.classList.remove('is-q', 'is-w', 'is-e', 'pop');
      if (orbs[i]) el.classList.add(CLASS[orbs[i]]);
      if (i === popIndex) { void el.offsetWidth; el.classList.add('pop'); }
    });
  }

  function renderSpell(spell, animate) {
    if (!nameEl) return;
    if (!spell) return;
    var lang = root.lang === 'en' ? 'en' : 'ru';
    nameEl.textContent = spell.name;
    nameEl.style.color = 'var(--' + spell.c + ')';
    descEl.textContent = spell[lang];
    if (animate) {
      nameEl.classList.remove('cast');
      void nameEl.offsetWidth;
      nameEl.classList.add('cast');
    }
  }

  function renderDF() {
    if (slotD) slotD.textContent = d ? d.name : '—';
    if (slotF) slotF.textContent = f ? f.name : '—';
  }

  function addOrb(o) {
    if (orbs.length === 3) orbs.shift();
    orbs.push(o);
    renderOrbs(orbs.length - 1);
  }

  function invoke() {
    if (orbs.length < 3) {
      var lang = root.lang === 'en' ? 'en' : 'ru';
      nameEl.style.color = '';
      nameEl.textContent = lang === 'en' ? 'Not enough orbs' : 'Не хватает сфер';
      descEl.textContent = lang === 'en'
        ? 'Press Q, W or E — ' + (3 - orbs.length) + ' more'
        : 'Нажмите Q, W или E — ещё ' + (3 - orbs.length);
      nameEl.classList.remove('cast'); void nameEl.offsetWidth; nameEl.classList.add('cast');
      lastSpell = null;
      return;
    }
    var key = orbs.slice().sort().join('');
    var spell = SPELLS[key];
    if (!spell) return;
    // Invoker keeps the two most recent spells in D/F
    if (!d || d.name !== spell.name) { f = d; d = spell; }
    lastSpell = spell;
    renderSpell(spell, true);
    renderDF();
    if (core) {
      core.style.background = 'radial-gradient(circle, var(--' + spell.c + '), transparent 70%)';
      core.classList.add('flash');
      setTimeout(function () {
        core.classList.remove('flash');
        core.style.background = '';
      }, 380);
    }
  }

  function press(btn) {
    if (!btn) return;
    btn.classList.add('down');
    setTimeout(function () { btn.classList.remove('down'); }, 140);
  }

  document.querySelectorAll('[data-orb]').forEach(function (btn) {
    btn.addEventListener('click', function () { addOrb(btn.getAttribute('data-orb')); });
  });
  var invokeBtn = document.querySelector('[data-invoke]');
  if (invokeBtn) invokeBtn.addEventListener('click', invoke);

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    // e.code works regardless of keyboard layout (RU/EN)
    var map = { KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R' };
    var k = map[e.code];
    if (!k) return;
    if (k === 'R') { invoke(); press(invokeBtn); }
    else { addOrb(k); press(document.querySelector('[data-orb="' + k + '"]')); }
  });

  /* ---------- Reveal on scroll ---------- */
  var items = document.querySelectorAll('.reveal, .feat-xl');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('IntersectionObserver' in window) || reduce) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          var el = en.target;
          var sibs = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
          var delay = Math.min(sibs, 6) * 60;
          el.style.transitionDelay = delay + 'ms';
          el.classList.add('in');
          setTimeout(function () { el.style.transitionDelay = ''; }, delay + 900);
          io.unobserve(el);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  setLang(root.lang);
})();
