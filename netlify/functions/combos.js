// ═══════════════════════════════════════════════════════════
// IMP — каталог комбо на сайте
//   GET  /api/combos?limit=50&offset=0&q=…
//   POST /api/combos  { name, description, author, code }
// Хранилище — Netlify Blobs (не нужны внешние базы и ключи).
// ═══════════════════════════════════════════════════════════
const { getStore } = require("@netlify/blobs");

// Встроенные комбо берём из публичного /combos-data.json сайта —
// один файл-источник правды для страницы и функции.
const PRESETS_URL = (process.env.URL || "https://invokermacroapp.netlify.app") +
  "/combos-data.json";
let presetsCache = null;

async function loadPresets() {
  if (presetsCache) return presetsCache;
  try {
    const resp = await fetch(PRESETS_URL, { cache: "no-store" });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const data = await resp.json();
    presetsCache = Array.isArray(data) ? data.filter((it) => it && it.code) : [];
  } catch (e) {
    presetsCache = [];
  }
  return presetsCache;
}

// Порядок как в приложении (bridge/api.py → SPELL_IDS).
// Менять нельзя: индексы зашиты в коды IMP2-…
const SPELLS = [
  "cold_snap",
  "ghost_walk",
  "ice_wall",
  "tornado",
  "emp",
  "alacrity",
  "chaos_meteor",
  "sun_strike",
  "forged_spirit",
  "deafening_blast",
];

const NAMES = {
  cold_snap: "Cold Snap",
  ghost_walk: "Ghost Walk",
  ice_wall: "Ice Wall",
  tornado: "Tornado",
  emp: "EMP",
  alacrity: "Alacrity",
  chaos_meteor: "Chaos Meteor",
  sun_strike: "Sun Strike",
  forged_spirit: "Forged Spirit",
  deafening_blast: "Deafening Blast",
};

const MAX_ITEMS = 500;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function reply(status, body) {
  return {
    statusCode: status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS,
    },
    body: JSON.stringify(body),
  };
}

function clampInt(value, def, min, max) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function stepFromItem(item) {
  if (item === null || item === undefined) return null;
  let aid;
  let delay;
  let cast;
  let auto;
  if (typeof item === "object" && !Array.isArray(item)) {
    aid = item.ability ?? item.a;
    delay = item.delay ?? 0;
    cast = item.cast ?? "D";
    auto = item.auto ?? true;
  } else if (Array.isArray(item) && item.length >= 2) {
    [aid, delay] = item;
    cast = item.length > 2 ? item[2] : "D";
    auto = item.length > 3 ? item[3] : true;
  } else {
    return null;
  }

  if (typeof aid === "number") {
    if (aid < 0 || aid >= SPELLS.length) return null;
    aid = SPELLS[aid];
  } else if (typeof aid === "string") {
    const key = aid.trim().toLowerCase();
    if (/^\d+$/.test(key)) {
      const idx = Number(key);
      if (idx >= SPELLS.length) return null;
      aid = SPELLS[idx];
    } else if (NAMES[key]) {
      aid = key;
    } else {
      return null;
    }
  } else {
    return null;
  }

  const ms = Math.max(0, Math.min(5000, Number.parseInt(delay, 10) || 0));
  let castKey = String(cast ?? "D").trim().slice(0, 8) || "D";
  if (castKey.length === 1) castKey = castKey.toUpperCase();
  return [aid, ms, castKey, auto !== false];
}

function normalizeCode(code) {
  let text = String(code ?? "").replace(/[\u200b-\u200d\ufeff]/g, "");
  text = text.replace(/\u00a0/g, " ");
  text = text.replace(/^[\s«»"'`]+|[\s«»"'`]+$/g, "");
  const compact = text.replace(/\s+/g, "");
  const body = /^IMP[12]/i.test(compact)
    ? compact.slice(4).replace(/^[\s:\-_]+/, "")
    : compact;
  return body.replace(/[^A-Za-z0-9\-_+/]/g, "");
}

function decodeCode(code) {
  const body = normalizeCode(code);
  if (body.length < 8) throw new Error("код слишком короткий");
  let data;
  try {
    data = JSON.parse(Buffer.from(body, "base64url").toString("utf-8"));
  } catch (e) {
    throw new Error("код повреждён: скопируй его целиком");
  }
  if (!data || typeof data !== "object") throw new Error("неизвестный формат кода");
  if (data.v !== 1 && data.v !== 2) throw new Error("неизвестная версия кода");
  const steps = (Array.isArray(data.s) ? data.s : [])
    .map(stepFromItem)
    .filter(Boolean);
  if (!steps.length) throw new Error("в коде нет валидных шагов");
  return {
    name: String(data.n ?? "").trim().slice(0, 64),
    auto_cast: data.a !== false,
    steps,
  };
}

async function listCombos(store, event) {
  const qs = event.queryStringParameters || {};
  const limit = clampInt(qs.limit, 50, 1, 100);
  const offset = clampInt(qs.offset, 0, 0, MAX_ITEMS);
  const q = String(qs.q || "").trim().toLowerCase();

  const presets = await loadPresets();

  let keys = [];
  try {
    const listing = await store.list();
    keys = (listing.blobs || []).map((b) => b.key);
  } catch (e) {
    // Blobs ещё не инициализированы — отдаём хотя бы встроенные комбо.
    return reply(200, { ok: true, total: presets.length, items: presets });
  }

  const loaded = await Promise.all(
    keys.map((key) => store.get(key, { type: "json" }).catch(() => null))
  );

  const published = loaded.filter((it) => it && it.code);
  const seen = new Set(published.map((it) => it.code));
  let items = published.concat(presets.filter((it) => !seen.has(it.code)));
  if (q) {
    items = items.filter((it) =>
      [it.name, it.description, it.author]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    );
  }
  items.sort((a, b) =>
    String(b.created_at || "").localeCompare(String(a.created_at || ""))
  );
  const total = items.length;
  return reply(200, {
    ok: true,
    total,
    items: items.slice(offset, offset + limit),
  });
}

async function publish(store, event) {
  const raw = event.body || "";
  if (raw.length > 4000) {
    return reply(413, { ok: false, error: "слишком большой запрос" });
  }
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (e) {
    return reply(400, { ok: false, error: "неверный JSON" });
  }

  const name = String(payload.name ?? "").trim().slice(0, 60);
  const description = String(payload.description ?? "").trim().slice(0, 280);
  const author = String(payload.author ?? "").trim().slice(0, 32) || "anon";
  const code = String(payload.code ?? "").trim();

  if (name.length < 2) {
    return reply(400, { ok: false, error: "нужно название (2–60 символов)" });
  }
  if (!/^IMP[12]-[A-Za-z0-9\-_+/]{8,1200}$/.test(code)) {
    return reply(400, {
      ok: false,
      error: "неверный формат кода (ожидается IMP2-…)",
    });
  }

  let decoded;
  try {
    decoded = decodeCode(code);
  } catch (e) {
    return reply(400, { ok: false, error: e.message });
  }

  const id = `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const item = {
    id,
    name,
    description,
    author,
    code,
    auto_cast: decoded.auto_cast,
    steps: decoded.steps,
    created_at: new Date().toISOString(),
  };

  await store.setJSON(id, item);
  return reply(201, { ok: true, id, code, name });
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS, body: "" };
  }

  let store;
  try {
    store = getStore({ name: "combos", consistency: "strong" });
  } catch (e) {
    return reply(500, { ok: false, error: "хранилище недоступно" });
  }

  try {
    if (event.httpMethod === "GET") return await listCombos(store, event);
    if (event.httpMethod === "POST") return await publish(store, event);
    return reply(405, { ok: false, error: "method not allowed" });
  } catch (e) {
    const message = e && e.message ? e.message : String(e);
    return reply(500, { ok: false, error: message });
  }
};
