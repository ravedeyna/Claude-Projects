// First-run setup page (opens in a Safari tab). Uses properties.js and rates.js (loaded first).
const $ = (id) => document.getElementById(id);
const KEYS = ["primary", "secondary"];

function numOrNull(id) {
  const v = parseFloat($(id).value);
  return Number.isFinite(v) ? v : null;
}
const zipClean = (s) => s.replace(/\D/g, "").slice(0, 5);

/* ---------- step 1: rate access ---------- */
function setConn(state, text) {
  $("connStatus").dataset.state = state;
  $("connText").textContent = text;
  $("connHelp").hidden = state !== "bad";
}

async function testConnection() {
  const btn = $("testBtn");
  btn.disabled = true;
  setConn("checking", "Checking…");
  try {
    const data = await getRates(true);
    const s = data.s["30"];
    const last = s[s.length - 1];
    if (data.error) throw new Error(data.error);
    setConn("ok", "Connected. Latest 30-year rate: " + last.v.toFixed(2) + "% (week of " + last.d + ")");
    updateBadge(data);
  } catch (err) {
    setConn("bad", "Safari hasn't allowed access yet. Follow the steps below.");
  } finally {
    btn.disabled = false;
  }
}

/* ---------- steps 2-3: save as you type ---------- */
let saveTimer = null;
async function saveAll(markDone) {
  const settings = await getSettings();
  const props = settings.props || {};
  for (const key of KEYS) {
    props[key] = {
      ...(props[key] || {}),
      addr: $("addr_" + key).value.trim(),
      zip: zipClean($("zip_" + key).value),
      target: numOrNull("target_" + key),
    };
  }
  settings.props = props;
  const sp = numOrNull("spread");
  settings.spread = sp == null ? DEFAULT_SPREAD : sp;
  if (markDone) settings.setupDone = true;
  await api.storage.local.set({ [SETTINGS_KEY]: settings });
  return settings;
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveAll(false), 400);
}

async function load() {
  const settings = await getSettings();
  for (const key of KEYS) {
    const c = propSettings(settings, key);
    $("addr_" + key).value = c.addr || "";
    $("zip_" + key).value = c.zip || "";
    $("target_" + key).value = typeof c.target === "number" ? c.target : "";
  }
  $("spread").value = spreadFor(settings, "secondary").toFixed(2);
}

async function finish() {
  const btn = $("finishBtn");
  btn.disabled = true;
  await saveAll(true);
  try {
    const cached = (await api.storage.local.get(CACHE_KEY))[CACHE_KEY];
    updateBadge(cached);
  } catch (e) {}
  $("saved").hidden = false;
  $("done").hidden = false;
  $("done").scrollIntoView({ behavior: "smooth", block: "center" });
  btn.disabled = false;
}

async function init() {
  await load();
  for (const key of KEYS) {
    for (const id of ["addr_", "zip_", "target_"]) $(id + key).addEventListener("input", scheduleSave);
    $("zip_" + key).addEventListener("input", () => {
      const z = zipClean($("zip_" + key).value);
      if ($("zip_" + key).value !== z) $("zip_" + key).value = z;
    });
  }
  $("spread").addEventListener("input", scheduleSave);
  $("testBtn").addEventListener("click", testConnection);
  $("finishBtn").addEventListener("click", finish);
  testConnection();
}

init();
