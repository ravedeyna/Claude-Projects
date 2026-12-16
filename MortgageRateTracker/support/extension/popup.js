const $ = (id) => document.getElementById(id);
const state = { data: null, sel: "primary", term: "30", weeks: 52, settings: {}, ready: false };

const money = (n) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
const pct = (n) => n.toFixed(2) + "%";
const num = (id) => {
  const v = parseFloat($(id).value);
  return Number.isFinite(v) ? v : null;
};
const fmtShort = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};
const fmtDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const latest = (term) => {
  const s = state.data.s[term];
  return s[s.length - 1];
};
const pcfg = (key = state.sel) => propSettings(state.settings, key);
const spread = (key = state.sel) => spreadFor(state.settings, key);
const effLatest = (term, key = state.sel) => latest(term).v + spread(key);

function persist() {
  api.storage.local.set({ [SETTINGS_KEY]: state.settings });
}
function updKey(key, patch) {
  const props = (state.settings.props = state.settings.props || {});
  props[key] = { ...(props[key] || {}), ...patch };
  persist();
}
function upd(patch) {
  updKey(state.sel, patch);
}
// Name shown for a property: its address, or a generic label if none is set.
const placeName = (c) => c.addr || c.label + " home";
const placeFull = (c) => [placeName(c), c.zip].filter(Boolean).join(", ");

/* ---------- property cards ---------- */
function renderProps() {
  for (const [key, p] of [["primary", "p"], ["secondary", "s"]]) {
    const c = pcfg(key);
    $(p + "Addr").textContent = placeName(c);
    $(p + "Zip").textContent = c.zip || "";
    $(p + "30").textContent = pct(effLatest("30", key));
    $(p + "15").textContent = pct(effLatest("15", key));
    // Current loan-to-value from the balance and home value saved for this property.
    const ltvEl = $(p + "Ltv");
    if (c.balance > 0 && c.value > 0) {
      const ltv = (c.balance / c.value) * 100;
      ltvEl.textContent = ltv.toFixed(1) + "%";
      ltvEl.className = "val small" + (ltv > 80 ? " warn" : "");
      ltvEl.title = "Balance $" + Math.round(c.balance).toLocaleString("en-US") + " / value $" + Math.round(c.value).toLocaleString("en-US");
    } else {
      ltvEl.textContent = "–";
      ltvEl.className = "val small";
      ltvEl.title = "Enter balance and home value in the calculator";
    }
    const s = state.data.s["30"];
    const prev = s[s.length - 2];
    const el = $(p + "Delta");
    if (prev) {
      const diff = s[s.length - 1].v - prev.v;
      const arrow = diff > 0.004 ? "▲" : diff < -0.004 ? "▼" : "•";
      el.textContent = arrow + " " + Math.abs(diff).toFixed(2) + " wk";
      el.className = "delta " + (diff > 0.004 ? "up" : diff < -0.004 ? "down" : "");
    }
  }
  document.querySelectorAll(".prop").forEach((b) => {
    const on = b.dataset.prop === state.sel;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
  });
  $("spreadRow").hidden = state.sel !== "secondary";
}

/* ---------- chart ---------- */
function renderChart() {
  const add = spread();
  const full = state.data.s[state.term].map((p) => ({ d: p.d, v: p.v + add }));
  const pts = full.slice(-state.weeks);
  const c = pcfg();
  $("chartCaption").textContent =
    state.sel === "primary"
      ? state.term + "-yr fixed · primary residence benchmark (" + placeName(c) + ")"
      : state.term + "-yr fixed · estimate: benchmark + " + add.toFixed(2) + " pts (" + placeName(c) + ")";

  const box = $("chart");
  box.innerHTML = "";
  if (pts.length < 2) return;

  const W = 332, H = 140, padL = 30, padR = 6, padT = 8, padB = 6;
  const vals = pts.map((p) => p.v);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const target = state.term === "30" ? c.target : null;
  if (typeof target === "number") { lo = Math.min(lo, target); hi = Math.max(hi, target); }
  const span = Math.max(hi - lo, 0.2);
  lo -= span * 0.12; hi += span * 0.12;
  const x = (i) => padL + (i / (pts.length - 1)) * (W - padL - padR);
  const y = (v) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);

  const line = pts.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.v).toFixed(1)).join(" ");
  const area = line + " L" + x(pts.length - 1).toFixed(1) + " " + (H - padB) + " L" + padL + " " + (H - padB) + " Z";

  let grid = "";
  for (let k = 0; k < 3; k++) {
    const v = lo + ((hi - lo) * (k + 0.5)) / 3;
    grid += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--border)" stroke-width="1"/>` +
            `<text x="${padL - 4}" y="${y(v) + 3}" text-anchor="end" font-size="9.5" fill="var(--muted)">${v.toFixed(1)}</text>`;
  }
  let targetLine = "";
  if (typeof target === "number") {
    targetLine = `<line x1="${padL}" x2="${W - padR}" y1="${y(target)}" y2="${y(target)}" stroke="var(--good)" stroke-width="1.2" stroke-dasharray="4 3"/>` +
                 `<text x="${W - padR}" y="${y(target) - 3}" text-anchor="end" font-size="9.5" fill="var(--good)">target ${target.toFixed(2)}</text>`;
  }

  box.innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Rate history chart">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity="0.28"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>` +
    grid + `<path d="${area}" fill="url(#g)"/>` +
    `<path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` +
    targetLine +
    `<g id="hover" visibility="hidden"><line id="hl" y1="${padT}" y2="${H - padB}" stroke="var(--line2)" stroke-width="1"/><circle id="hc" r="3.5" fill="var(--accent)" stroke="var(--bg)" stroke-width="1.5"/></g>` +
    `</svg><div class="tip" id="tip" hidden></div>`;

  const svg = box.querySelector("svg");
  const hover = box.querySelector("#hover");
  const tip = box.querySelector("#tip");
  const move = (ev) => {
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    let i = Math.round(((px - padL) / (W - padL - padR)) * (pts.length - 1));
    i = Math.max(0, Math.min(pts.length - 1, i));
    const p = pts[i];
    hover.setAttribute("visibility", "visible");
    hover.querySelector("#hl").setAttribute("x1", x(i)); hover.querySelector("#hl").setAttribute("x2", x(i));
    hover.querySelector("#hc").setAttribute("cx", x(i)); hover.querySelector("#hc").setAttribute("cy", y(p.v));
    tip.hidden = false;
    tip.textContent = pct(p.v) + " · " + fmtShort(p.d);
    const left = (x(i) / W) * r.width;
    tip.style.left = Math.max(46, Math.min(r.width - 46, left)) + "px";
  };
  const leave = () => { hover.setAttribute("visibility", "hidden"); tip.hidden = true; };
  svg.addEventListener("pointermove", move);
  svg.addEventListener("pointerdown", move);
  svg.addEventListener("pointerleave", leave);

  const min = Math.min(...vals), max = Math.max(...vals);
  $("chartFoot").innerHTML =
    `<span>${fmtShort(pts[0].d)}</span><span>Low ${pct(min)} · High ${pct(max)}</span><span>${fmtShort(pts[pts.length - 1].d)}</span>`;
}

/* ---------- alert ---------- */
function renderAlert() {
  const c = pcfg();
  $("alertLabel").textContent = "Alert when " + c.label.toLowerCase() + " 30-yr is at or below";
  const msg = $("alertMsg");
  const t = c.target;
  if (typeof t !== "number") { msg.hidden = true; return; }
  const cur = effLatest("30");
  msg.hidden = false;
  if (cur <= t) {
    msg.className = "alert-msg hit";
    msg.textContent = "✓ Target reached: " + c.label.toLowerCase() + " 30-yr is " + pct(cur) + ", at or below " + pct(t);
  } else {
    msg.className = "alert-msg wait";
    msg.textContent = (cur - t).toFixed(2) + " pts above your target (now " + pct(cur) + ")";
  }
}

/* ---------- refinance calculator ---------- */
function setOut(id, text, cls) {
  const el = $(id);
  el.textContent = text;
  el.className = cls || "";
}

// Home value line: the value you entered, when it was last updated, and a Zillow link to check it.
function renderValueLine(c) {
  const el = $("valLine"), v = num("value");
  el.textContent = "";
  el.hidden = !v;
  if (!v) return;
  const age = c.valueAsOf ? Math.floor((Date.now() - c.valueAsOf) / 864e5) : null;
  el.append("Home value $" + Math.round(v).toLocaleString("en-US") +
    (age == null ? "" : age === 0 ? " · updated today" : " · updated " + age + "d ago") + " · ");
  const q = [c.addr, c.zip].filter(Boolean).join(" ");
  const a = document.createElement("a");
  a.textContent = "check on Zillow";
  a.href = "https://www.zillow.com/homes/" + encodeURIComponent(q) + "_rb/";
  a.target = "_blank"; a.rel = "noopener noreferrer";
  el.append(a);
  if (age != null && age > 30) el.classList.add("stale"); else el.classList.remove("stale");
}

function renderRefi() {
  const c = pcfg();
  $("refiFor").textContent = c.label + " · " + placeFull(c);
  renderValueLine(c);

  const bal = num("balance"), cr = num("curRate"), yrs = num("years"), val = num("value");
  const nr = num("newRate"), nterm = parseInt($("newTerm").value, 10);
  const costPct = num("costPct") || 0, roll = $("roll").checked;
  const warn = $("warn");
  warn.innerHTML = "";

  if (!(bal > 0) || cr == null || !(yrs > 0) || nr == null) {
    ["curPay", "newPay", "newLoan", "closing", "breakEven", "lifetime", "ltv"].forEach((id) => setOut(id, "–"));
    setOut("change", "–", "big");
    $("verdict").textContent = "Enter your current balance, rate and years remaining to compare.";
    return;
  }

  const closing = (bal * costPct) / 100;
  const newLoan = roll ? bal + closing : bal;
  const curPay = monthlyPayment(bal, cr, yrs);
  const newPay = monthlyPayment(newLoan, nr, nterm);
  const save = curPay - newPay;
  const curInt = curPay * yrs * 12 - bal;
  const newInt = newPay * nterm * 12 - newLoan;
  const net = curInt - (newInt + (roll ? 0 : closing));

  if (Math.abs(save) < 0.5) setOut("change", "No change", "big");
  else if (save > 0) setOut("change", "Saves " + money(save) + "/mo", "big good");
  else setOut("change", "Costs " + money(-save) + "/mo more", "big bad");

  setOut("curPay", money(curPay));
  setOut("newPay", money(newPay));
  setOut("newLoan", money(newLoan));
  setOut("closing", money(closing) + (roll ? " (financed)" : ""));

  let be = "Never";
  let beMonths = null;
  if (save > 0.5) {
    beMonths = closing > 0 ? closing / save : 0;
    be = closing > 0 ? Math.ceil(beMonths) + " mo (" + (beMonths / 12).toFixed(1) + " yr)" : "Immediate";
  }
  setOut("breakEven", be);
  setOut("lifetime", (net >= 0 ? "saves " : "costs ") + money(Math.abs(net)) + (net >= 0 ? "" : " more"), net >= 0 ? "good" : "bad");
  setOut("ltv", val > 0 ? ((newLoan / val) * 100).toFixed(0) + "%" : "–");

  $("verdict").textContent =
    beMonths == null
      ? "At this rate the new payment isn't lower, so the refinance doesn't pay off on payment alone."
      : beMonths === 0
        ? "No closing costs, so every month of savings counts."
        : "Breaks even in about " + Math.ceil(beMonths) + " months. Worth it if you'll keep this loan longer than that.";

  const notes = [];
  if (newLoan > CONFORMING_LIMIT)
    notes.push("New loan exceeds the " + money(CONFORMING_LIMIT) + " 2026 conforming limit for this area. Jumbo pricing differs from the benchmark.");
  if (val > 0 && newLoan / val > 0.8)
    notes.push("Loan-to-value is above 80%: expect PMI and pricing above the benchmark.");
  if (nterm > yrs && net < 0)
    notes.push("The new term is longer than what you have left. The payment may drop while total interest rises.");
  if (state.sel === "secondary")
    notes.push("Second-home rate is an estimate (benchmark + " + spread().toFixed(2) + " pts). Get a lender quote before deciding.");
  for (const n of notes) {
    const p = document.createElement("p");
    p.textContent = n;
    warn.appendChild(p);
  }
}

function autoNewRate() {
  $("newRate").value = effLatest($("newTerm").value).toFixed(2);
}

function loadInputs() {
  const c = pcfg();
  const set = (id, v) => { $(id).value = v == null ? "" : v; };
  set("balance", c.balance);
  set("curRate", c.curRate);
  set("years", c.years);
  set("value", c.value);
  set("costPct", c.costPct != null ? c.costPct : 2);
  $("roll").checked = !!c.roll;
  $("newTerm").value = c.newTerm || "30";
  if (c.newRate != null) set("newRate", c.newRate); else autoNewRate();
  set("target", c.target);
  $("spread").value = spread("secondary").toFixed(2);
}

function loadEdit() {
  for (const key of ["primary", "secondary"]) {
    const c = pcfg(key);
    $("eAddr_" + key).value = c.addr || "";
    $("eZip_" + key).value = c.zip || "";
  }
}

function saveRefiInputs() {
  upd({
    balance: num("balance"), curRate: num("curRate"), years: num("years"), value: num("value"),
    costPct: num("costPct"), roll: $("roll").checked,
  });
}

/* ---------- boot ---------- */
function showStatus(text) {
  const s = $("status");
  s.hidden = !text;
  s.textContent = text || "";
}

function openSetup() {
  try { api.tabs.create({ url: api.runtime.getURL("setup.html") }); } catch (e) {}
  window.close();
}

function renderAll() {
  $("setupBanner").hidden = !!state.settings.setupDone;
  renderProps();
  renderChart();
  renderAlert();
  renderRefi();
  $("updated").textContent = "Week of " + fmtDate(latest("30").d);
  showStatus(state.data.error ? "Offline: showing saved rates. (" + state.data.error + ")" : "");
}

async function load(force) {
  const btn = $("refresh");
  btn.classList.add("spin");
  try {
    state.data = await getRates(force);
    if (!state.ready) {
      state.ready = true;
      loadInputs();
    } else if (pcfg().newRate == null) {
      autoNewRate();
    }
    renderAll();
    updateBadge(state.data);
  } catch (err) {
    showStatus("Couldn't load rates. Check your connection and that this extension is allowed to access fred.stlouisfed.org in Safari settings. (" + err.message + ")");
  } finally {
    btn.classList.remove("spin");
  }
}

function selectProp(key) {
  state.sel = key;
  state.settings.sel = key;
  persist();
  loadInputs();
  renderAll();
}

async function init() {
  state.settings = await getSettings();
  if (state.settings.sel === "primary" || state.settings.sel === "secondary") state.sel = state.settings.sel;

  document.querySelectorAll(".prop").forEach((b) =>
    b.addEventListener("click", () => state.data && selectProp(b.dataset.prop)));

  document.querySelectorAll("#termSeg button").forEach((b) =>
    b.addEventListener("click", () => {
      state.term = b.dataset.term;
      document.querySelectorAll("#termSeg button").forEach((x) => x.classList.toggle("on", x === b));
      if (state.data) renderChart();
    }));
  document.querySelectorAll("#rangeSeg button").forEach((b) =>
    b.addEventListener("click", () => {
      state.weeks = parseInt(b.dataset.range, 10);
      document.querySelectorAll("#rangeSeg button").forEach((x) => x.classList.toggle("on", x === b));
      if (state.data) renderChart();
    }));

  $("refresh").addEventListener("click", () => load(true));

  $("openSetup").addEventListener("click", openSetup);
  $("setupLink").addEventListener("click", (ev) => { ev.preventDefault(); openSetup(); });

  loadEdit();
  $("editToggle").addEventListener("click", () => {
    $("editBox").hidden = !$("editBox").hidden;
  });
  for (const key of ["primary", "secondary"]) {
    $("eAddr_" + key).addEventListener("input", () => {
      updKey(key, { addr: $("eAddr_" + key).value.trim() });
      if (state.data) renderAll();
    });
    $("eZip_" + key).addEventListener("input", () => {
      const z = $("eZip_" + key).value.replace(/\D/g, "").slice(0, 5);
      if ($("eZip_" + key).value !== z) $("eZip_" + key).value = z;
      updKey(key, { zip: z });
      if (state.data) renderAll();
    });
  }

  $("target").addEventListener("change", () => {
    upd({ target: num("target") });
    if (!state.data) return;
    renderAlert();
    renderChart();
  });

  $("spread").addEventListener("input", () => {
    const n = num("spread");
    state.settings.spread = n == null ? DEFAULT_SPREAD : n;
    persist();
    if (!state.data) return;
    if (pcfg().newRate == null) autoNewRate();
    renderProps();
    renderChart();
    renderAlert();
    renderRefi();
  });

  ["balance", "curRate", "years", "value", "costPct"].forEach((id) =>
    $(id).addEventListener("input", () => {
      saveRefiInputs();
      if (id === "value") upd({ valueAsOf: Date.now() });
      if (state.data) { renderProps(); renderRefi(); }
    }));
  $("roll").addEventListener("change", () => { saveRefiInputs(); if (state.data) renderRefi(); });

  $("newRate").addEventListener("input", () => {
    upd({ newRate: num("newRate") }); // manual override; cleared again when the term changes
    if (state.data) renderRefi();
  });
  $("newTerm").addEventListener("change", () => {
    upd({ newTerm: $("newTerm").value, newRate: null }); // back to following the market
    if (!state.data) return;
    autoNewRate();
    renderRefi();
  });

  await load(false);
}

init();
