/* ==========================================================================
   Habit Tracker — Whole-Year Calendar Landing Page Controller
   ========================================================================== */

(() => {
  const Cal = window.OrbitCalendar;
  const Wheel = window.OrbitWheel;
  const Sync = window.OrbitSync;

  let state = Cal.loadState();
  const todayKey = Cal.getTodayKey();
  let currentYear = new Date().getFullYear();
  let yearDays = Cal.buildYearDays(currentYear);

  const landingYearLabelEl = document.getElementById('landingYearLabel');
  const landingPrevYearBtn = document.getElementById('landingPrevYearBtn');
  const landingNextYearBtn = document.getElementById('landingNextYearBtn');
  const passedDaysTextEl = document.getElementById('passedDaysText');
  const todayLabelTextEl = document.getElementById('todayLabelText');
  const leftDaysTextEl = document.getElementById('leftDaysText');
  const wheelSvg = document.getElementById('yearWheel');
  const tooltipEl = document.getElementById('wheelTooltip');

  const monthArcDrawer = document.getElementById('monthArcDrawer');
  const arcRomanEl = document.getElementById('arcRoman');
  const arcMonthTitleEl = document.getElementById('arcMonthTitle');
  const arcSeasonSubEl = document.getElementById('arcSeasonSub');
  const arcTimelineEl = document.getElementById('arcTimeline');
  const closeArcBtn = document.getElementById('closeArcBtn');

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setYear(year) {
    currentYear = year;
    yearDays = Cal.buildYearDays(currentYear);
    landingYearLabelEl.textContent = String(currentYear);
    monthArcDrawer.hidden = true;
    renderAll();
  }

  function renderPassedSummary() {
    let passed = 0;
    let remaining = 0;
    yearDays.forEach((d) => {
      if (d.key < todayKey) passed++;
      else if (d.key > todayKey) remaining++;
    });

    const todayObj = Cal.parseDateKey(todayKey);
    const mShort = Cal.MONTHS[todayObj.getMonth()].short;
    passedDaysTextEl.textContent = `${passed} passed`;
    todayLabelTextEl.textContent = `Today · ${mShort} ${todayObj.getDate()}`;
    leftDaysTextEl.textContent = `${remaining} left`;
  }

  function openDayInTrackPage(dateKey) {
    window.location.href = `track.html?date=${encodeURIComponent(dateKey)}`;
  }

  function openMonthArc(monthIndex) {
    const mInfo = Cal.MONTHS[monthIndex];
    arcRomanEl.textContent = mInfo.roman;
    arcMonthTitleEl.textContent = mInfo.name.toUpperCase();
    arcSeasonSubEl.textContent = `${mInfo.season} · Quarter ${mInfo.quarter}`;

    const monthDays = yearDays.filter(d => d.monthIndex === monthIndex);
    const validIds = new Set(state.habits.map(h => h.id));
    const entries = monthDays.filter(d => {
      const logs = (state.logs[d.key] || []).filter(id => validIds.has(id));
      return logs.length > 0 || state.notes[d.key] || d.astro;
    });

    arcTimelineEl.innerHTML = '';
    if (entries.length === 0) {
      const p = document.createElement('p');
      p.style.fontSize = '12.5px';
      p.style.color = 'var(--ink-soft)';
      p.style.margin = '4px 0';
      p.textContent = 'No logged days or notes in this month yet. Click any day on the ring to begin.';
      arcTimelineEl.appendChild(p);
    } else {
      entries.slice(0, 12).forEach((d) => {
        const logs = (state.logs[d.key] || []).filter(id => validIds.has(id));
        const row = document.createElement('div');
        row.className = 'arc-entry';
        const title = state.notes[d.key] || d.astro || `${logs.length} of ${state.habits.length} habits completed`;
        const sub = `${d.weekdayShort} · ${logs.length}/${state.habits.length} done · ${d.moon.name}`;
        row.innerHTML = `
          <span class="arc-entry-day">${d.day}</span>
          <div>
            <span class="arc-entry-title">${escapeHtml(title)}</span>
            <span class="arc-entry-sub">${escapeHtml(sub)}</span>
          </div>
        `;
        row.addEventListener('click', () => openDayInTrackPage(d.key));
        arcTimelineEl.appendChild(row);
      });
    }
    monthArcDrawer.hidden = false;
  }

  function renderWheel() {
    const selectedKey = currentYear === Number(todayKey.slice(0, 4))
      ? todayKey
      : `${currentYear}-01-01`;

    Wheel.render({
      svg: wheelSvg,
      year: currentYear,
      days: yearDays,
      state,
      selectedKey,
      todayKey,
      filterHabitId: 'all',
      onSelectDay: (key) => openDayInTrackPage(key),
      onHoverDay: (dayObj, ev) => {
        if (!dayObj || !ev) {
          tooltipEl.hidden = true;
          return;
        }
        const validIds = new Set(state.habits.map(h => h.id));
        const count = (state.logs[dayObj.key] || []).filter(id => validIds.has(id)).length;
        const note = state.notes[dayObj.key];
        const statusTag = dayObj.key < todayKey ? 'Passed' : dayObj.key === todayKey ? 'Today' : 'Upcoming';
        tooltipEl.innerHTML = `
          <strong>${dayObj.monthName.toUpperCase()} ${dayObj.day}</strong> · ${dayObj.weekdayShort} · ${statusTag}<br/>
          <span>${count}/${state.habits.length} habits · Click to track</span>
          ${note ? `<br/><em>“${escapeHtml(note)}”</em>` : ''}
        `;
        const frameRect = wheelSvg.getBoundingClientRect();
        const x = ev.clientX - frameRect.left + 14;
        const y = ev.clientY - frameRect.top - 18;
        tooltipEl.style.left = `${Math.min(frameRect.width - 190, Math.max(8, x))}px`;
        tooltipEl.style.top = `${Math.max(8, y)}px`;
        tooltipEl.hidden = false;
      },
      onSelectMonth: (monthIndex) => openMonthArc(monthIndex),
    });
  }

  function renderAll() {
    renderPassedSummary();
    renderWheel();
  }

  landingPrevYearBtn.addEventListener('click', () => setYear(currentYear - 1));
  landingNextYearBtn.addEventListener('click', () => setYear(currentYear + 1));
  closeArcBtn.addEventListener('click', () => { monthArcDrawer.hidden = true; });

  document.body.setAttribute('data-theme', state.theme || 'studio');
  landingYearLabelEl.textContent = String(currentYear);
  renderAll();

  if (Sync) {
    Sync.bindUI({
      triggerBtn: document.getElementById('landingSyncBtn'),
      getState: () => state,
      onCloudState: (cloudState) => {
        state = Cal.normalizeState(cloudState);
        Cal.saveState(state);
        document.body.setAttribute('data-theme', state.theme || 'studio');
        renderAll();
      },
    });
  }

  // Offline PWA Service Worker & Install Prompt
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    });
  }

  const landingInstallBtn = document.getElementById('landingInstallBtn');
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (landingInstallBtn) landingInstallBtn.hidden = false;
  });

  if (landingInstallBtn) {
    landingInstallBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      landingInstallBtn.hidden = true;
    });
  }

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (landingInstallBtn) landingInstallBtn.hidden = true;
  });
})();
