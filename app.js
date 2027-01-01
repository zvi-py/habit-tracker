/* ==========================================================================
   Habit Tracker — Two-View Application Controller
   ========================================================================== */

(() => {
  const Cal = window.OrbitCalendar;
  const Wheel = window.OrbitWheel;
  const Matrix = window.OrbitDotMatrix;

  let state = Cal.loadState();
  const todayKey = Cal.getTodayKey();
  let currentYear = new Date().getFullYear();
  let selectedKey = todayKey;
  let filterHabitId = 'all';
  let activeTab = 'routine'; // 'routine' | 'nonneg' | 'all'
  let editingHabitId = null;
  let currentView = 'landing';
  let yearDays = Cal.buildYearDays(currentYear);

  // DOM References
  const landingViewEl = document.getElementById('landingView');
  const trackingViewEl = document.getElementById('trackingView');
  const backToYearBtn = document.getElementById('backToYearBtn');
  const goTrackTopBtn = document.getElementById('goTrackTopBtn');
  const goTrackBottomBtn = document.getElementById('goTrackBottomBtn');
  const openYearFromDayBtn = document.getElementById('openYearFromDayBtn');

  const passedDaysTextEl = document.getElementById('passedDaysText');
  const todayLabelTextEl = document.getElementById('todayLabelText');
  const leftDaysTextEl = document.getElementById('leftDaysText');

  const yearLabelEl = document.getElementById('yearLabel');
  const landingYearLabelEl = document.getElementById('landingYearLabel');
  const prevYearBtn = document.getElementById('prevYearBtn');
  const nextYearBtn = document.getElementById('nextYearBtn');
  const landingPrevYearBtn = document.getElementById('landingPrevYearBtn');
  const landingNextYearBtn = document.getElementById('landingNextYearBtn');
  const prevDayBtn = document.getElementById('prevDayBtn');
  const nextDayBtn = document.getElementById('nextDayBtn');
  const todayBtn = document.getElementById('todayBtn');
  const themeEditorialBtn = document.getElementById('themeEditorialBtn');
  const themeStudioBtn = document.getElementById('themeStudioBtn');
  const wheelSvg = document.getElementById('yearWheel');
  const tooltipEl = document.getElementById('wheelTooltip');

  const filterPillsEl = document.getElementById('habitFilterPills');
  const habitSelectFocusEl = document.getElementById('habitSelectFocus');
  const selectedDateMetaEl = document.getElementById('selectedDateMeta');
  const selectedDateTitleEl = document.getElementById('selectedDateTitle');
  const dayProgressBadgeEl = document.getElementById('dayProgressBadge');
  const habitTabsEl = document.getElementById('habitTabs');
  const habitGroupsEl = document.getElementById('habitGroupsContainer');
  const addHabitForm = document.getElementById('addHabitForm');
  const newHabitInput = document.getElementById('newHabitInput');
  const newHabitCategoryEl = document.getElementById('newHabitCategory');
  const dayNoteInput = document.getElementById('dayNoteInput');

  const statTodayEl = document.getElementById('statTodayValue');
  const statStreakEl = document.getElementById('statStreakValue');
  const statYearEl = document.getElementById('statYearValue');
  const statMoonLabelEl = document.getElementById('statMoonLabel');
  const statMoonDateEl = document.getElementById('statMoonDate');

  const monthArcDrawer = document.getElementById('monthArcDrawer');
  const arcRomanEl = document.getElementById('arcRoman');
  const arcMonthTitleEl = document.getElementById('arcMonthTitle');
  const arcSeasonSubEl = document.getElementById('arcSeasonSub');
  const arcTimelineEl = document.getElementById('arcTimeline');
  const closeArcBtn = document.getElementById('closeArcBtn');

  const backupBtn = document.getElementById('backupBtn');
  const backupDialog = document.getElementById('backupDialog');
  const closeBackupBtn = document.getElementById('closeBackupBtn');
  const exportBtn = document.getElementById('exportBtn');
  const importInput = document.getElementById('importInput');
  const resetDemoBtn = document.getElementById('resetDemoBtn');

  function setView(viewName) {
    currentView = viewName === 'tracking' ? 'tracking' : 'landing';
    document.body.setAttribute('data-view', currentView);
    landingViewEl.hidden = currentView !== 'landing';
    trackingViewEl.hidden = currentView !== 'tracking';
    tooltipEl.hidden = true;
    monthArcDrawer.hidden = true;
    window.scrollTo(0, 0);
    if (currentView === 'tracking') {
      Matrix.triggerRipple();
    }
  }

  function applyTheme(mode) {
    state.theme = mode === 'studio' ? 'studio' : 'editorial';
    document.body.setAttribute('data-theme', state.theme);
    themeEditorialBtn.classList.toggle('active', state.theme === 'editorial');
    themeStudioBtn.classList.toggle('active', state.theme === 'studio');
    Cal.saveState(state);
  }

  function setYear(year) {
    currentYear = year;
    yearDays = Cal.buildYearDays(currentYear);
    yearLabelEl.textContent = String(currentYear);
    if (landingYearLabelEl) landingYearLabelEl.textContent = String(currentYear);
    if (!selectedKey.startsWith(`${currentYear}-`)) {
      selectedKey = currentYear === Number(todayKey.slice(0, 4))
        ? todayKey
        : `${currentYear}-01-01`;
    }
    monthArcDrawer.hidden = true;
    renderAll();
  }

  function shiftSelectedDay(delta) {
    const dt = Cal.parseDateKey(selectedKey);
    dt.setDate(dt.getDate() + delta);
    const nextKey = Cal.toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate());
    selectedKey = nextKey;
    if (dt.getFullYear() !== currentYear) {
      currentYear = dt.getFullYear();
      yearDays = Cal.buildYearDays(currentYear);
      yearLabelEl.textContent = String(currentYear);
      if (landingYearLabelEl) landingYearLabelEl.textContent = String(currentYear);
    }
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

  function renderFilterControls() {
    filterPillsEl.innerHTML = '';

    const groupOptions = [
      { id: 'all', label: 'All habits', color: null },
      ...Cal.CATEGORIES.map(c => ({ id: `cat:${c.id}`, label: c.label, color: c.color })),
    ];

    groupOptions.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill ${filterHabitId === opt.id ? 'active' : ''}`;
      if (opt.color) {
        btn.innerHTML = `<span class="swatch" style="background:${opt.color}"></span><span>${escapeHtml(opt.label)}</span>`;
      } else {
        btn.textContent = opt.label;
      }
      btn.addEventListener('click', () => {
        filterHabitId = opt.id;
        renderAll();
      });
      filterPillsEl.appendChild(btn);
    });

    // Populate single-habit dropdown
    habitSelectFocusEl.innerHTML = '<option value="">Single habit…</option>';
    Cal.CATEGORIES.forEach((cat) => {
      const items = state.habits.filter(h => h.category === cat.id);
      if (!items.length) return;
      const grp = document.createElement('optgroup');
      grp.label = cat.label;
      items.forEach((h) => {
        const option = document.createElement('option');
        option.value = h.id;
        option.textContent = h.name;
        if (filterHabitId === h.id) option.selected = true;
        grp.appendChild(option);
      });
      habitSelectFocusEl.appendChild(grp);
    });
  }

  function renderSelectedDayCard() {
    const dayObj = yearDays.find(d => d.key === selectedKey) || yearDays[0];
    const isToday = dayObj.key === todayKey;
    const wk = String(dayObj.isoWeek).padStart(2, '0');
    selectedDateMetaEl.textContent = `WEEK ${wk} · ${dayObj.weekdayShort.toUpperCase()}${isToday ? ' · TODAY' : ''}`;
    selectedDateTitleEl.textContent = `${dayObj.monthName} ${dayObj.day}, ${dayObj.year}`;

    const dayLogs = state.logs[dayObj.key] || [];
    const validIds = new Set(state.habits.map(h => h.id));
    const doneCount = dayLogs.filter(id => validIds.has(id)).length;
    dayProgressBadgeEl.textContent = `${doneCount} / ${state.habits.length} completed`;

    // Determine visible categories for active tab
    const visibleCategories = Cal.CATEGORIES.filter((cat) => {
      if (activeTab === 'all') return true;
      return cat.tab === activeTab;
    });

    habitGroupsEl.innerHTML = '';

    let totalRendered = 0;
    visibleCategories.forEach((cat) => {
      const habits = state.habits.filter(h => h.category === cat.id);
      if (habits.length === 0 && activeTab !== 'all') {
        // Still show empty section hint if user deleted all in a group
      }

      const catDone = habits.filter(h => dayLogs.includes(h.id)).length;
      const section = document.createElement('div');
      section.className = 'habit-group';

      const head = document.createElement('div');
      head.className = 'habit-group-head';
      head.innerHTML = `
        <span class="habit-group-title">${escapeHtml(cat.label)}</span>
        <span class="habit-group-count">${catDone} / ${habits.length}</span>
      `;
      section.appendChild(head);

      const ul = document.createElement('ul');
      ul.className = 'habit-list';

      if (habits.length === 0) {
        const empty = document.createElement('li');
        empty.style.fontSize = '12.5px';
        empty.style.color = 'var(--ink-soft)';
        empty.style.padding = '6px 4px';
        empty.textContent = `No habits in ${cat.label} yet — add one below.`;
        ul.appendChild(empty);
      } else {
        habits.forEach((habit) => {
          totalRendered++;
          const done = dayLogs.includes(habit.id);
          const li = document.createElement('li');
          li.className = `habit-item ${done ? 'is-done' : ''}`;

          if (editingHabitId === habit.id) {
            const editForm = document.createElement('form');
            editForm.className = 'habit-left';
            editForm.style.gap = '6px';

            const input = document.createElement('input');
            input.type = 'text';
            input.maxLength = 80;
            input.value = habit.name;
            input.style.flex = '1';
            input.style.padding = '5px 8px';
            input.style.borderRadius = '8px';
            input.style.border = '1px solid currentColor';
            input.style.background = 'var(--paper)';
            input.style.color = 'var(--ink)';
            input.style.fontSize = '13px';

            const saveBtn = document.createElement('button');
            saveBtn.type = 'submit';
            saveBtn.className = 'add-btn';
            saveBtn.style.padding = '5px 10px';
            saveBtn.textContent = 'Save';

            editForm.appendChild(input);
            editForm.appendChild(saveBtn);
            editForm.addEventListener('click', e => e.stopPropagation());
            editForm.addEventListener('submit', (e) => {
              e.preventDefault();
              renameHabit(habit.id, input.value);
            });
            li.appendChild(editForm);
            setTimeout(() => input.focus(), 0);
          } else {
            const left = document.createElement('div');
            left.className = 'habit-left';
            left.innerHTML = `
              <span class="habit-check" aria-hidden="true">${done ? '✓' : ''}</span>
              <span class="swatch" style="background:${done ? '#FAF8F3' : habit.color}"></span>
              <span class="habit-name">${escapeHtml(habit.name)}</span>
            `;

            const actions = document.createElement('div');
            actions.className = 'habit-actions';

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'habit-edit-btn';
            editBtn.title = `Edit ${habit.name}`;
            editBtn.setAttribute('aria-label', `Edit ${habit.name}`);
            editBtn.textContent = '✎';
            editBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              editingHabitId = habit.id;
              renderSelectedDayCard();
            });

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'habit-del-btn';
            delBtn.title = `Remove ${habit.name}`;
            delBtn.setAttribute('aria-label', `Remove ${habit.name}`);
            delBtn.textContent = '✕';
            delBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              removeHabit(habit.id);
            });

            actions.appendChild(editBtn);
            actions.appendChild(delBtn);
            li.appendChild(left);
            li.appendChild(actions);
            li.addEventListener('click', () => toggleHabit(dayObj.key, habit.id));
          }

          ul.appendChild(li);
        });
      }

      section.appendChild(ul);
      habitGroupsEl.appendChild(section);
    });

    dayNoteInput.value = state.notes[dayObj.key] || '';
  }

  function renderMetrics() {
    const scopedHabits = Cal.filterHabitsByScope(state.habits, filterHabitId);
    const scopedIds = new Set(scopedHabits.map(h => h.id));
    const totalHabits = scopedHabits.length;

    const selLogs = (state.logs[selectedKey] || []).filter(id => scopedIds.has(id));
    const todayRatio = totalHabits > 0 ? selLogs.length / totalHabits : 0;
    statTodayEl.textContent = `${Math.round(todayRatio * 100)}%`;

    const streak = Cal.computeStreak(state, todayKey, filterHabitId);
    statStreakEl.textContent = `${streak}d`;

    let loggedDays = 0;
    yearDays.forEach((d) => {
      const logs = (state.logs[d.key] || []).filter(id => scopedIds.has(id));
      if (logs.length > 0) loggedDays++;
    });
    const yearRatio = yearDays.length > 0 ? loggedDays / yearDays.length : 0;
    statYearEl.textContent = `${Math.round(yearRatio * 100)}%`;

    const dayObj = yearDays.find(d => d.key === selectedKey) || yearDays[0];
    statMoonLabelEl.textContent = dayObj.moon.name;
    statMoonDateEl.textContent = `${dayObj.monthShort} ${dayObj.day}`;

    Matrix.updateMetrics({
      todayRatio,
      streak,
      yearRatio,
      moonPhase: dayObj.moon.phase,
    });
  }

  function renderWheel() {
    Wheel.render({
      svg: wheelSvg,
      year: currentYear,
      days: yearDays,
      state,
      selectedKey,
      todayKey,
      filterHabitId,
      onSelectDay: (key) => {
        selectedKey = key;
        renderAll();
        setView('tracking');
      },
      onHoverDay: (dayObj, ev) => {
        if (!dayObj || !ev) {
          tooltipEl.hidden = true;
          return;
        }
        const scopedHabits = Cal.filterHabitsByScope(state.habits, filterHabitId);
        const scopedIds = new Set(scopedHabits.map(h => h.id));
        const count = (state.logs[dayObj.key] || []).filter(id => scopedIds.has(id)).length;
        const note = state.notes[dayObj.key];
        const statusTag = dayObj.key < todayKey ? 'Passed' : dayObj.key === todayKey ? 'Today' : 'Upcoming';
        tooltipEl.innerHTML = `
          <strong>${dayObj.monthName.toUpperCase()} ${dayObj.day}</strong> · ${dayObj.weekdayShort} · ${statusTag}<br/>
          <span>${count}/${scopedHabits.length} habits · Click to track</span>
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
        row.addEventListener('click', () => {
          selectedKey = d.key;
          renderAll();
          setView('tracking');
        });
        arcTimelineEl.appendChild(row);
      });
    }
    monthArcDrawer.hidden = false;
  }

  function toggleHabit(dateKey, habitId) {
    const existing = state.logs[dateKey] ? [...state.logs[dateKey]] : [];
    const idx = existing.indexOf(habitId);
    if (idx >= 0) {
      existing.splice(idx, 1);
    } else {
      existing.push(habitId);
    }
    if (existing.length === 0) {
      delete state.logs[dateKey];
    } else {
      state.logs[dateKey] = existing;
    }
    Cal.saveState(state);
    Matrix.triggerRipple();
    renderAll();
  }

  function addHabit(name, category) {
    const clean = name.trim();
    if (!clean) return;
    const catMeta = Cal.CATEGORIES.find(c => c.id === category) || Cal.CATEGORIES[0];
    state.habits.push({
      id: `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: clean,
      category: catMeta.id,
      color: catMeta.color,
    });
    Cal.saveState(state);
    Matrix.triggerRipple();
    renderAll();
  }

  function renameHabit(habitId, nextName) {
    const clean = nextName.trim();
    if (clean) {
      const target = state.habits.find(h => h.id === habitId);
      if (target) target.name = clean;
      Cal.saveState(state);
    }
    editingHabitId = null;
    renderAll();
  }

  function removeHabit(habitId) {
    state.habits = state.habits.filter(h => h.id !== habitId);
    if (filterHabitId === habitId) filterHabitId = 'all';
    if (editingHabitId === habitId) editingHabitId = null;
    Cal.saveState(state);
    renderAll();
  }

  function renderAll() {
    renderPassedSummary();
    renderFilterControls();
    renderSelectedDayCard();
    renderMetrics();
    renderWheel();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Navigation Events
  goTrackTopBtn.addEventListener('click', () => setView('tracking'));
  goTrackBottomBtn.addEventListener('click', () => setView('tracking'));
  backToYearBtn.addEventListener('click', () => setView('landing'));
  openYearFromDayBtn.addEventListener('click', () => setView('landing'));

  // Tab Events
  habitTabsEl.querySelectorAll('.habit-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab || 'routine';
      habitTabsEl.querySelectorAll('.habit-tab').forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', String(isActive));
      });
      if (activeTab === 'nonneg') newHabitCategoryEl.value = 'nonneg';
      else if (activeTab === 'routine' && newHabitCategoryEl.value === 'nonneg') {
        newHabitCategoryEl.value = 'morning';
      }
      editingHabitId = null;
      renderSelectedDayCard();
    });
  });

  habitSelectFocusEl.addEventListener('change', () => {
    filterHabitId = habitSelectFocusEl.value || 'all';
    renderAll();
  });

  // Calendar & Habit Events
  prevYearBtn.addEventListener('click', () => setYear(currentYear - 1));
  nextYearBtn.addEventListener('click', () => setYear(currentYear + 1));
  if (landingPrevYearBtn) landingPrevYearBtn.addEventListener('click', () => setYear(currentYear - 1));
  if (landingNextYearBtn) landingNextYearBtn.addEventListener('click', () => setYear(currentYear + 1));
  prevDayBtn.addEventListener('click', () => shiftSelectedDay(-1));
  nextDayBtn.addEventListener('click', () => shiftSelectedDay(1));
  todayBtn.addEventListener('click', () => {
    const y = Number(todayKey.slice(0, 4));
    selectedKey = todayKey;
    if (y !== currentYear) setYear(y);
    else renderAll();
  });

  themeEditorialBtn.addEventListener('click', () => applyTheme('editorial'));
  themeStudioBtn.addEventListener('click', () => applyTheme('studio'));

  addHabitForm.addEventListener('submit', (e) => {
    e.preventDefault();
    addHabit(newHabitInput.value, newHabitCategoryEl.value);
    newHabitInput.value = '';
  });

  dayNoteInput.addEventListener('input', () => {
    const val = dayNoteInput.value.trim();
    if (val) state.notes[selectedKey] = val;
    else delete state.notes[selectedKey];
    Cal.saveState(state);
    renderWheel();
  });

  closeArcBtn.addEventListener('click', () => {
    monthArcDrawer.hidden = true;
  });

  backupBtn.addEventListener('click', () => backupDialog.showModal());
  closeBackupBtn.addEventListener('click', () => backupDialog.close());

  exportBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habit-tracker-${currentYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  importInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed.habits) && parsed.logs) {
          state = parsed;
          Cal.saveState(state);
          applyTheme(state.theme || 'editorial');
          renderAll();
          backupDialog.close();
        }
      } catch {
        // Ignore invalid JSON silently
      }
    };
    reader.readAsText(file);
  });

  resetDemoBtn.addEventListener('click', () => {
    state = Cal.createStarterState();
    Cal.saveState(state);
    applyTheme(state.theme);
    renderAll();
    backupDialog.close();
  });

  // Initialize
  applyTheme(state.theme || 'editorial');
  yearLabelEl.textContent = String(currentYear);
  if (landingYearLabelEl) landingYearLabelEl.textContent = String(currentYear);
  renderAll();
  setView('landing');
  Matrix.start();

  // Offline PWA Service Worker & Install Prompt
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  const installAppBtn = document.getElementById('installAppBtn');
  const landingInstallBtn = document.getElementById('landingInstallBtn');
  let deferredPrompt = null;

  function setInstallVisible(show) {
    if (installAppBtn) installAppBtn.hidden = !show;
    if (landingInstallBtn) landingInstallBtn.hidden = !show;
  }

  async function triggerInstall() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    setInstallVisible(false);
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    setInstallVisible(true);
  });

  if (installAppBtn) installAppBtn.addEventListener('click', triggerInstall);
  if (landingInstallBtn) landingInstallBtn.addEventListener('click', triggerInstall);

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    setInstallVisible(false);
  });
})();
