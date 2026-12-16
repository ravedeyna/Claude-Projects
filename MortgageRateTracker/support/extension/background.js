// Keeps the toolbar badge fresh. properties.js and rates.js are loaded first (see manifest).

const ALARM = "refresh-rates";

async function refresh(force) {
  try {
    updateBadge(await getRates(force));
  } catch (e) {
    // offline or source down: leave the existing badge alone
  }
}

async function ensureAlarm() {
  const existing = await api.alarms.get(ALARM);
  if (!existing) api.alarms.create(ALARM, { periodInMinutes: 360 });
}

api.runtime.onInstalled.addListener((details) => {
  ensureAlarm();
  refresh(true);
  // First run: open the setup page in a Safari tab.
  if (details && details.reason === "install") {
    try { api.tabs.create({ url: api.runtime.getURL("setup.html") }); } catch (e) {}
  }
});

api.runtime.onStartup.addListener(() => {
  ensureAlarm();
  refresh(false);
});

api.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) refresh(true);
});

// Re-color the badge as soon as a target changes in the popup.
api.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[SETTINGS_KEY]) refresh(false);
});
