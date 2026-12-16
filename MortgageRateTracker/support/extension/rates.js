// Shared by the popup and the background script.
// Data source: Freddie Mac Primary Mortgage Market Survey (PMMS), published weekly (Thursdays)
// and mirrored by FRED. The CSV endpoint needs no API key. PMMS reflects primary-residence,
// conforming loans for well-qualified borrowers.
// Property addresses never leave the device: they live in extension storage and are not sent anywhere.

const api = globalThis.browser ?? globalThis.chrome;

const SERIES = { "30": "MORTGAGE30US", "15": "MORTGAGE15US" };
const CACHE_KEY = "rateCache";
const SETTINGS_KEY = "settings";
const STALE_MS = 6 * 60 * 60 * 1000; // re-fetch at most every 6 hours

// DEFAULT_PROPS (property labels/addresses) comes from properties.js, which loads first.
// Second homes usually price above primary residences (Bankrate: roughly 0.5 to 0.75 pts).
// This is an adjustable estimate, not a quote.
const DEFAULT_SPREAD = 0.5;
// 2026 FHFA one-unit conforming ceiling; Santa Clara and Los Angeles counties are both at it.
const CONFORMING_LIMIT = 1249125;

function parseCsv(text) {
  const rows = text.trim().split(/\r?\n/).slice(1); // drop header
  const out = [];
  for (const row of rows) {
    const [d, v] = row.split(",");
    const n = parseFloat(v);
    if (d && Number.isFinite(n)) out.push({ d, v: n }); // FRED uses "." for missing
  }
  return out;
}

async function fetchSeries(id) {
  const start = new Date();
  start.setFullYear(start.getFullYear() - 1);
  start.setDate(start.getDate() - 14);
  const url =
    "https://fred.stlouisfed.org/graph/fredgraph.csv?id=" + id +
    "&cosd=" + start.toISOString().slice(0, 10);
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("Rate source returned " + res.status);
  const rows = parseCsv(await res.text());
  if (!rows.length) throw new Error("Rate source returned no data");
  return rows;
}

// Returns { t, s: { "30": [{d, v}], "15": [...] }, fromCache?, error? }
async function getRates(force = false) {
  const stored = await api.storage.local.get(CACHE_KEY);
  const cached = stored[CACHE_KEY];
  if (!force && cached && Date.now() - cached.t < STALE_MS) {
    return { ...cached, fromCache: true };
  }
  try {
    const [r30, r15] = await Promise.all([
      fetchSeries(SERIES["30"]),
      fetchSeries(SERIES["15"]),
    ]);
    const data = { t: Date.now(), s: { "30": r30, "15": r15 } };
    await api.storage.local.set({ [CACHE_KEY]: data });
    return data;
  } catch (err) {
    if (cached) return { ...cached, fromCache: true, error: err.message };
    throw err;
  }
}

async function getSettings() {
  const stored = await api.storage.local.get(SETTINGS_KEY);
  return stored[SETTINGS_KEY] || {};
}

// Stored per-property values layered over the defaults (label, address, ZIP).
function propSettings(settings, key) {
  return { ...DEFAULT_PROPS[key], ...(((settings || {}).props || {})[key] || {}) };
}

// Points added to the PMMS benchmark for this property type.
function spreadFor(settings, key) {
  if (key !== "secondary") return 0;
  const s = (settings || {}).spread;
  return typeof s === "number" && Number.isFinite(s) ? s : DEFAULT_SPREAD;
}

// Standard amortization: monthly principal + interest.
function monthlyPayment(principal, annualPct, years) {
  const n = years * 12;
  const r = annualPct / 100 / 12;
  if (principal <= 0 || n <= 0) return 0;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

// Toolbar badge shows the primary 30-year benchmark. It turns green when either property's
// 30-year rate is at or below that property's target.
async function updateBadge(data) {
  const series = data && data.s && data.s["30"];
  if (!series || !series.length) return;
  const base = series[series.length - 1].v;
  const settings = await getSettings();
  const hit = ["primary", "secondary"].some((key) => {
    const t = propSettings(settings, key).target;
    return typeof t === "number" && base + spreadFor(settings, key) <= t;
  });
  try {
    await api.action.setBadgeText({ text: base.toFixed(2) });
  } catch (e) {}
  try {
    await api.action.setBadgeBackgroundColor({ color: hit ? "#1a9e55" : "#5b6270" });
  } catch (e) {}
}
