document.addEventListener('DOMContentLoaded', async () => {
  const toggle = document.getElementById('filter-toggle');
  const statusLabel = document.getElementById('status-label');
  const statusSub = document.getElementById('status-sub');
  const sessionInfo = document.getElementById('session-info');
  const sessionName = document.getElementById('session-name');
  const nextRow = document.getElementById('next-session-row');
  const nextValue = document.getElementById('next-session-value');
  const windowSlider = document.getElementById('window-hours');
  const windowLabel = document.getElementById('window-hours-label');

  // Get current state
  let state = {};
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
    state = response?.state ?? {};
  } catch {
    statusLabel.textContent = 'Error loading state';
    return;
  }

  const {
    filteringActive = false,
    sessionWindowEnd = null,
    windowHours = 24,
    activeSessionName = null,
    f1Schedule = [],
  } = state;

  const now = Date.now();
  const inSession = sessionWindowEnd && now < sessionWindowEnd;

  // Toggle
  toggle.checked = filteringActive;

  // Status
  if (inSession) {
    statusLabel.textContent = filteringActive ? 'Filtering active' : 'Filtering paused';
    statusLabel.className = 'status-label ' + (filteringActive ? 'active' : 'paused');

    const remainingMs = sessionWindowEnd - now;
    const remainingH = Math.floor(remainingMs / 3600000);
    const remainingM = Math.floor((remainingMs % 3600000) / 60000);
    statusSub.textContent = remainingH > 0
      ? `Window ends in ${remainingH}h ${remainingM}m`
      : `Window ends in ${remainingM}m`;

    if (activeSessionName) {
      sessionInfo.style.display = 'block';
      sessionName.textContent = activeSessionName;
    }
  } else {
    statusLabel.textContent = 'No active session';
    statusLabel.className = 'status-label inactive';
    statusSub.textContent = 'Auto-activates at next session';
  }

  // Next session
  const nextSession = f1Schedule?.find(s => s.startMs > now);
  if (nextSession) {
    nextRow.style.display = 'flex';
    const date = new Date(nextSession.startMs);
    const dateStr = date.toLocaleDateString(undefined, {
      weekday: 'short', month: 'short', day: 'numeric',
    });
    const timeStr = date.toLocaleTimeString(undefined, {
      hour: '2-digit', minute: '2-digit',
    });
    nextValue.textContent = `${nextSession.name} - ${nextSession.type}`;
    nextValue.title = `${dateStr} at ${timeStr}`;

    // Add date as secondary line
    const dateLine = document.createElement('div');
    dateLine.className = 'next-date';
    dateLine.textContent = `${dateStr} at ${timeStr}`;
    nextRow.appendChild(dateLine);
  }

  // Window hours slider
  windowSlider.value = windowHours;
  windowLabel.textContent = `${windowHours}h`;

  windowSlider.addEventListener('input', () => {
    windowLabel.textContent = `${windowSlider.value}h`;
  });

  windowSlider.addEventListener('change', async () => {
    const hours = parseInt(windowSlider.value, 10);
    await chrome.runtime.sendMessage({ type: 'SET_WINDOW_HOURS', hours });
  });

  // Toggle handler
  toggle.addEventListener('change', async () => {
    await chrome.runtime.sendMessage({
      type: 'SET_FILTERING',
      active: toggle.checked,
    });
    // Update status text immediately
    if (inSession) {
      statusLabel.textContent = toggle.checked ? 'Filtering active' : 'Filtering paused';
      statusLabel.className = 'status-label ' + (toggle.checked ? 'active' : 'paused');
    }
  });
});
