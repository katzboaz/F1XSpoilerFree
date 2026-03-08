// F1X Spoiler Free - Background Service Worker
// Manages F1 schedule fetching, session state, alarms, and badge updates.

const DEFAULT_WINDOW_HOURS = 24;
const SCHEDULE_TTL_MS = 24 * 60 * 60 * 1000; // refresh schedule every 24h
const ALARM_SESSION_START = 'f1x-session-start';
const ALARM_SESSION_END = 'f1x-session-end';
const ALARM_SCHEDULE_REFRESH = 'f1x-schedule-refresh';

// ---- Lifecycle ----

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(['windowHours']);
  await chrome.storage.local.set({
    filteringActive: false,
    manualOverride: false,
    manualOverrideExpiry: null,
    sessionWindowEnd: null,
    activeSessionName: null,
    windowHours: existing.windowHours ?? DEFAULT_WINDOW_HOURS,
  });
  await refreshSchedule();
  await evaluateSessionState();
});

chrome.runtime.onStartup.addListener(async () => {
  await maybeRefreshSchedule();
  await evaluateSessionState();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_SESSION_START) {
    // New session starting - clear any previous manual override
    await chrome.storage.local.set({ manualOverride: false, manualOverrideExpiry: null });
    await evaluateSessionState();
  } else if (alarm.name === ALARM_SESSION_END) {
    await evaluateSessionState();
  } else if (alarm.name === ALARM_SCHEDULE_REFRESH) {
    await refreshSchedule();
    await evaluateSessionState();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true; // keep channel open for async
});

// ---- Schedule Fetching ----

function getSeasonYear() {
  const now = new Date();
  // F1 season roughly runs March-December.
  // In Jan/Feb, the upcoming season data may not be available yet,
  // so we also keep the previous year's schedule if needed.
  return now.getFullYear();
}

async function maybeRefreshSchedule() {
  const data = await chrome.storage.local.get(['scheduleFetchedAt']);
  const fetchedAt = data.scheduleFetchedAt || 0;
  if (Date.now() - fetchedAt > SCHEDULE_TTL_MS) {
    await refreshSchedule();
  }
}

async function refreshSchedule() {
  const year = getSeasonYear();
  const url = `https://api.jolpi.ca/ergast/f1/${year}.json`;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const json = await response.json();
    const sessions = parseSchedule(json);

    await chrome.storage.local.set({
      f1Schedule: sessions,
      scheduleFetchedAt: Date.now(),
    });

    // Schedule next refresh
    await chrome.alarms.create(ALARM_SCHEDULE_REFRESH, {
      delayInMinutes: 24 * 60,
    });

    console.log(`F1X: loaded ${sessions.length} sessions for ${year}`);
  } catch (err) {
    console.error('F1X: schedule fetch failed', err);
    // Retry in 1 hour
    await chrome.alarms.create(ALARM_SCHEDULE_REFRESH, { delayInMinutes: 60 });
  }
}

function parseSchedule(json) {
  const races = json?.MRData?.RaceTable?.Races ?? [];
  const sessions = [];

  for (const race of races) {
    const raceName = race.raceName;

    // Race
    if (race.date && race.time) {
      sessions.push({
        name: raceName,
        type: 'Race',
        startMs: Date.parse(`${race.date}T${race.time}`),
      });
    }

    // Qualifying
    if (race.Qualifying?.date && race.Qualifying?.time) {
      sessions.push({
        name: raceName,
        type: 'Qualifying',
        startMs: Date.parse(`${race.Qualifying.date}T${race.Qualifying.time}`),
      });
    }

    // Sprint
    if (race.Sprint?.date && race.Sprint?.time) {
      sessions.push({
        name: raceName,
        type: 'Sprint',
        startMs: Date.parse(`${race.Sprint.date}T${race.Sprint.time}`),
      });
    }

    // Sprint Qualifying
    if (race.SprintQualifying?.date && race.SprintQualifying?.time) {
      sessions.push({
        name: raceName,
        type: 'Sprint Qualifying',
        startMs: Date.parse(`${race.SprintQualifying.date}T${race.SprintQualifying.time}`),
      });
    }
  }

  return sessions.sort((a, b) => a.startMs - b.startMs);
}

// ---- Session State Evaluation ----

async function evaluateSessionState() {
  const data = await chrome.storage.local.get([
    'f1Schedule', 'windowHours', 'manualOverride', 'manualOverrideExpiry',
  ]);

  const sessions = data.f1Schedule ?? [];
  const windowHours = data.windowHours ?? DEFAULT_WINDOW_HOURS;
  const windowMs = windowHours * 3600 * 1000;
  const now = Date.now();

  // Clear expired manual override
  let manualOverride = data.manualOverride ?? false;
  const overrideExpiry = data.manualOverrideExpiry;
  if (manualOverride && overrideExpiry && now >= overrideExpiry) {
    manualOverride = false;
    await chrome.storage.local.set({ manualOverride: false, manualOverrideExpiry: null });
  }

  // Find current active session (started and window not expired)
  const activeSession = sessions.find(s => {
    const endMs = s.startMs + windowMs;
    return s.startMs <= now && now < endMs;
  });

  // Find next upcoming session
  const nextSession = sessions.find(s => s.startMs > now);

  // Clear old alarms
  await chrome.alarms.clear(ALARM_SESSION_START);
  await chrome.alarms.clear(ALARM_SESSION_END);

  if (activeSession) {
    const sessionWindowEnd = activeSession.startMs + windowMs;
    const filteringActive = !manualOverride;
    const activeSessionName = `${activeSession.name} - ${activeSession.type}`;

    await chrome.storage.local.set({
      filteringActive,
      sessionWindowEnd,
      activeSessionName,
    });
    await updateBadge(filteringActive, true);
    await broadcastState();

    // Alarm for session window end
    await chrome.alarms.create(ALARM_SESSION_END, { when: sessionWindowEnd });
  } else {
    // No active session
    await chrome.storage.local.set({
      filteringActive: false,
      sessionWindowEnd: null,
      activeSessionName: null,
    });
    await updateBadge(false, false);
    await broadcastState();

    // Alarm for next session start
    if (nextSession) {
      await chrome.alarms.create(ALARM_SESSION_START, { when: nextSession.startMs });
      console.log(`F1X: next session alarm set for ${nextSession.name} ${nextSession.type} at ${new Date(nextSession.startMs).toISOString()}`);
    }
  }
}

// ---- Badge Management ----

async function updateBadge(filteringActive, hasSession) {
  if (!hasSession) {
    await chrome.action.setBadgeText({ text: '' });
    return;
  }
  if (filteringActive) {
    await chrome.action.setBadgeText({ text: 'ON' });
    await chrome.action.setBadgeBackgroundColor({ color: '#E10600' });
  } else {
    await chrome.action.setBadgeText({ text: 'OFF' });
    await chrome.action.setBadgeBackgroundColor({ color: '#666666' });
  }
}

// ---- Message Handling ----

async function handleMessage(message) {
  if (message.type === 'GET_STATE') {
    const state = await chrome.storage.local.get([
      'filteringActive', 'manualOverride', 'sessionWindowEnd',
      'windowHours', 'activeSessionName', 'f1Schedule',
    ]);
    return { success: true, state };
  }

  if (message.type === 'SET_FILTERING') {
    const { active } = message;
    const data = await chrome.storage.local.get(['sessionWindowEnd']);

    if (!active) {
      // User turning off - set manual override until session window ends
      await chrome.storage.local.set({
        filteringActive: false,
        manualOverride: true,
        manualOverrideExpiry: data.sessionWindowEnd ?? null,
      });
    } else {
      // User turning on - clear override
      await chrome.storage.local.set({
        filteringActive: true,
        manualOverride: false,
        manualOverrideExpiry: null,
      });
    }

    await updateBadge(active, true);
    await broadcastState();
    return { success: true };
  }

  if (message.type === 'SET_WINDOW_HOURS') {
    await chrome.storage.local.set({ windowHours: message.hours });
    await evaluateSessionState();
    return { success: true };
  }

  return { success: false, error: 'Unknown message type' };
}

// ---- Broadcast to x.com tabs ----

async function broadcastState() {
  const state = await chrome.storage.local.get([
    'filteringActive', 'sessionWindowEnd', 'manualOverride',
  ]);

  try {
    const tabs = await chrome.tabs.query({ url: 'https://x.com/*' });
    for (const tab of tabs) {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'STATE_UPDATE', state });
      } catch {
        // Tab may not have content script ready yet
      }
    }
  } catch {
    // tabs API may fail if no matching tabs
  }
}
