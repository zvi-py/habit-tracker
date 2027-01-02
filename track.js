/* ==========================================================================
   Habit Tracker — Columns Top + Colorful Consistency Matrix Bottom
   ========================================================================== */

(() => {
  const Cal = window.OrbitCalendar;
  const Matrix = window.OrbitDotMatrix;
  const Sync = window.OrbitSync;

  let state = Cal.loadState();
  const todayKey = Cal.getTodayKey();
  const todayYearDays = Cal.buildYearDays(Number(todayKey.slice(0, 4)));

  const params = new URLSearchParams(window.location.search);
  const paramDate = params.get('date');
  let selectedKey = (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) ? paramDate : todayKey;
  let currentYear = Number(selectedKey.slice(0, 4));
  let yearDays = currentYear === Number(todayKey.slice(0, 4)) ? todayYearDays : Cal.buildYearDays(currentYear);

  let linkedHabitId = state.habits[0] ? state.habits[0].id : 'all';
  let activeTab = 'routine'; // 'routine' | 'nonneg' | 'all'
  let visualFilter = 'tab'; // 'tab' | 'all' | 'consistent' | 'needs_work' | 'cat:...'
  let hideDone = false;
  let editingHabitId = null;

  function getNowCategoryId() {
    const hr = new Date().getHours();
    if (hr < 12) return 'morning';
    if (hr < 17) return 'day';
    return 'night';
  }

  // DOM References
  const prevDayBtn = document.getElementById('prevDayBtn');
  const nextDayBtn = document.getElementById('nextDayBtn');
  const todayBtn = document.getElementById('todayBtn');
  const themeEditorialBtn = document.getElementById('themeEditorialBtn');
  const themeStudioBtn = document.getElementById('themeStudioBtn');

  const selectedDateMetaEl = document.getElementById('selectedDateMeta');
  const selectedDateTitleEl = document.getElementById('selectedDateTitle');
  const hideDoneBtn = document.getElementById('hideDoneBtn');
  const dayProgressBadgeEl = document.getElementById('dayProgressBadge');
  const habitTabsEl = document.getElementById('habitTabs');
  const habitGroupsEl = document.getElementById('habitGroupsContainer');
  const addHabitForm = document.getElementById('addHabitForm');
  const newHabitInput = document.getElementById('newHabitInput');
  const newHabitCategoryEl = document.getElementById('newHabitCategory');
  const dayNoteInput = document.getElementById('dayNoteInput');

  const consistentCountPillEl = document.getElementById('consistentCountPill');
  const needsWorkCountPillEl = document.getElementById('needsWorkCountPill');
  const visualFilterPillsEl = document.getElementById('visualFilterPills');
  const bottomMatrixGridEl = document.getElementById('bottomMatrixGrid');

  const statTodayLabelEl = document.getElementById('statTodayLabel');
  const statTodayEl = document.getElementById('statTodayValue');
  const statStreakEl = document.getElementById('statStreakValue');
  const statYearEl = document.getElementById('statYearValue');
  const statMoonLabelEl = document.getElementById('statMoonLabel');
  const statMoonDateEl = document.getElementById('statMoonDate');

  const backupBtn = document.getElementById('backupBtn');
  const backupDialog = document.getElementById('backupDialog');
  const closeBackupBtn = document.getElementById('closeBackupBtn');
  const exportBtn = document.getElementById('exportBtn');
  const importInput = document.getElementById('importInput');
  const resetDemoBtn = document.getElementById('resetDemoBtn');

  let syncHandle = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function persistAndSync() {
    Cal.saveState(state);
    if (syncHandle) syncHandle.notifyChange();
  }

  function applyTheme(mode) {
    state.theme = mode === 'editorial' ? 'editorial' : 'studio';
    document.body.setAttribute('data-theme', state.theme);
    themeEditorialBtn.classList.toggle('active', state.theme === 'editorial');
    themeStudioBtn.classList.toggle('active', state.theme === 'studio');
    persistAndSync();
  }

  function shiftSelectedDay(delta) {
    const dt = Cal.parseDateKey(selectedKey);
    dt.setDate(dt.getDate() + delta);
    selectedKey = Cal.toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate());
    if (dt.getFullYear() !== currentYear) {
      currentYear = dt.getFullYear();
      yearDays = Cal.buildYearDays(currentYear);
    }
    renderAll();
  }

  function classifyConsistency(stats) {
    if (stats.doneCount > 0 && stats.rate >= 70) return { key: 'consistent', label: 'Consistent ✓' };
    if (stats.missedCount > 0) return { key: 'needs_work', label: 'Needs work' };
    return { key: 'building', label: 'Start today' };
  }

  function buildHabitListItem(habit, idx, dayLogs) {
    const done = dayLogs.includes(habit.id);
    const stats = Cal.computeHabitStats(state, habit, todayKey, todayYearDays);
    const cardTheme = Cal.getCardTheme(habit, idx);
    const isLinked = linkedHabitId === habit.id;

    const li = document.createElement('li');
    li.className = `habit-item ${done ? 'is-done' : ''} ${isLinked ? 'is-linked-row' : ''}`;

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
      return li;
    }

    const left = document.createElement('div');
    left.className = 'habit-left';
    left.innerHTML = `
      <span class="habit-check" aria-hidden="true">${done ? '✓' : ''}</span>
      <span class="habit-name">${escapeHtml(habit.name)}</span>
    `;

    const right = document.createElement('div');
    right.className = 'habit-actions';

    const matrixChip = document.createElement('button');
    matrixChip.type = 'button';
    matrixChip.className = `habit-matrix-chip ${isLinked ? 'active' : ''}`;
    matrixChip.style.setProperty('--chip-bg', cardTheme.bg);
    matrixChip.style.setProperty('--chip-fg', cardTheme.fg);
    matrixChip.title = `${stats.doneCount} done · ${stats.missedCount} missed (click to focus widget)`;
    matrixChip.innerHTML = `<span class="chip-dot"></span><span>${stats.doneCount}d</span>`;
    matrixChip.addEventListener('click', (e) => {
      e.stopPropagation();
      linkedHabitId = habit.id;
      Matrix.triggerRipple();
      renderAll();
    });

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'habit-edit-btn';
    editBtn.title = `Edit ${habit.name}`;
    editBtn.setAttribute('aria-label', `Edit ${habit.name}`);
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      editingHabitId = habit.id;
      renderTopColumns();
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

    right.appendChild(matrixChip);
    right.appendChild(editBtn);
    right.appendChild(delBtn);
    li.appendChild(left);
    li.appendChild(right);
    li.addEventListener('click', () => {
      linkedHabitId = habit.id;
      toggleHabit(selectedKey, habit.id);
    });

    return li;
  }

  function renderTopColumns() {
    const dayObj = yearDays.find(d => d.key === selectedKey) || yearDays[0];
    const isToday = dayObj.key === todayKey;
    const wk = String(dayObj.isoWeek).padStart(2, '0');
    selectedDateMetaEl.textContent = `WEEK ${wk} · ${dayObj.weekdayShort.toUpperCase()}${isToday ? ' · TODAY' : ''}`;
    selectedDateTitleEl.textContent = `${dayObj.monthName} ${dayObj.day}, ${dayObj.year}`;

    const dayLogs = state.logs[dayObj.key] || [];
    const validIds = new Set(state.habits.map(h => h.id));
    const doneCount = dayLogs.filter(id => validIds.has(id)).length;
    dayProgressBadgeEl.textContent = `${doneCount} / ${state.habits.length} done`;

    const visibleCategories = Cal.CATEGORIES.filter((cat) => {
      if (activeTab === 'all') return true;
      return cat.tab === activeTab;
    });

    habitGroupsEl.innerHTML = '';
    habitGroupsEl.className = `habit-columns cols-${activeTab}`;

    const nowCatId = getNowCategoryId();

    visibleCategories.forEach((cat) => {
      const habits = state.habits.filter(h => h.category === cat.id);
      const visibleHabits = hideDone ? habits.filter(h => !dayLogs.includes(h.id)) : habits;
      const catDone = habits.filter(h => dayLogs.includes(h.id)).length;
      const isNow = isToday && cat.id === nowCatId;

      const col = document.createElement('section');
      col.className = `habit-column ${isNow ? 'is-now' : ''}`;

      const head = document.createElement('div');
      head.className = 'habit-group-head';
      head.innerHTML = `
        <span class="habit-group-title"><span class="swatch" style="background:${cat.color}"></span> ${escapeHtml(cat.label)} ${isNow ? '<span class="now-pill">Now</span>' : ''}</span>
        <span class="habit-head-right">
          <span class="habit-group-count">${catDone} / ${habits.length}</span>
          <button type="button" class="col-add-btn" title="Add habit to ${escapeHtml(cat.label)}">+ Add</button>
        </span>
      `;
      head.querySelector('.col-add-btn').addEventListener('click', () => {
        newHabitCategoryEl.value = cat.id;
        newHabitInput.focus();
        newHabitInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      col.appendChild(head);

      const ul = document.createElement('ul');
      ul.className = `habit-list ${cat.id === 'nonneg' && activeTab === 'nonneg' ? 'nonneg-two-col' : ''}`;

      if (habits.length === 0) {
        const empty = document.createElement('li');
        empty.style.fontSize = '12.5px';
        empty.style.color = 'var(--ink-soft)';
        empty.style.padding = '8px 4px';
        empty.textContent = `No habits in ${cat.label} yet.`;
        ul.appendChild(empty);
      } else if (visibleHabits.length === 0) {
        const doneMsg = document.createElement('li');
        doneMsg.style.fontSize = '12.5px';
        doneMsg.style.color = 'var(--ink-soft)';
        doneMsg.style.padding = '10px 6px';
        doneMsg.textContent = `All ${habits.length} done ✓`;
        ul.appendChild(doneMsg);
      } else {
        visibleHabits.forEach((habit) => {
          const globalIdx = state.habits.findIndex(h => h.id === habit.id);
          ul.appendChild(buildHabitListItem(habit, Math.max(0, globalIdx), dayLogs));
        });
      }

      col.appendChild(ul);
      habitGroupsEl.appendChild(col);
    });

    dayNoteInput.value = state.notes[dayObj.key] || '';
  }

  function renderVisualBottom() {
    const dayLogs = state.logs[selectedKey] || [];
    const enriched = state.habits.map((habit, idx) => {
      const stats = Cal.computeHabitStats(state, habit, todayKey, todayYearDays);
      const status = classifyConsistency(stats);
      return { habit, idx, stats, status };
    });

    const consistentTotal = enriched.filter(e => e.status.key === 'consistent').length;
    const needsWorkTotal = enriched.filter(e => e.status.key === 'needs_work').length;
    consistentCountPillEl.textContent = `${consistentTotal} consistent`;
    needsWorkCountPillEl.textContent = `${needsWorkTotal} needs work`;

    // Visual filter pills
    const tabCatIds = new Set(
      Cal.CATEGORIES.filter(c => activeTab === 'all' || c.tab === activeTab).map(c => c.id)
    );
    const tabLabel = activeTab === 'routine'
      ? `Routine (${enriched.filter(e => tabCatIds.has(e.habit.category)).length})`
      : activeTab === 'nonneg'
        ? `Non-Negotiables (${enriched.filter(e => tabCatIds.has(e.habit.category)).length})`
        : `All (${enriched.length})`;

    const filterOptions = [
      { id: 'tab', label: tabLabel },
      ...(activeTab !== 'all' ? [{ id: 'all', label: `All (${enriched.length})` }] : []),
      { id: 'consistent', label: `Consistent (${consistentTotal})` },
      { id: 'needs_work', label: `Needs work (${needsWorkTotal})` },
      ...Cal.CATEGORIES.map(c => ({ id: `cat:${c.id}`, label: c.label })),
    ];

    visualFilterPillsEl.innerHTML = '';
    filterOptions.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill ${visualFilter === opt.id ? 'active' : ''}`;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        visualFilter = opt.id;
        renderVisualBottom();
      });
      visualFilterPillsEl.appendChild(btn);
    });

    // Overview 4 animated widgets linked to focused habit
    const focused = state.habits.find(h => h.id === linkedHabitId) || state.habits[0];
    let todayRatio = 0;
    let streak = 0;
    let yearRatio = 0;

    if (focused) {
      const fStats = Cal.computeHabitStats(state, focused, todayKey, todayYearDays);
      const fIdx = state.habits.findIndex(h => h.id === focused.id);
      const fTheme = Cal.getCardTheme(focused, Math.max(0, fIdx));
      const fCat = (Cal.CATEGORIES.find(c => c.id === focused.category) || {}).label || '';
      statTodayLabelEl.textContent = fCat ? `${fCat} · ${focused.name}` : focused.name;
      statTodayEl.textContent = `${fStats.doneCount} done · ${fStats.missedCount} miss`;
      todayRatio = fStats.rate / 100;
      streak = fStats.streak;
      yearRatio = todayYearDays.length > 0 ? fStats.doneCount / todayYearDays.length : 0;

      const wToday = document.querySelector('.w-today');
      if (wToday) {
        wToday.style.setProperty('--linked-bg', fTheme.bg);
        wToday.style.setProperty('--linked-fg', fTheme.fg);
        wToday.style.setProperty('--linked-dot-on', fTheme.dotOn);
        wToday.style.setProperty('--linked-dot-dim', fTheme.dotFuture);
      }
    }

    statStreakEl.textContent = `${streak}d`;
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

    // Filter cards for bottom colorful grid
    const filteredCards = enriched.filter((item) => {
      if (visualFilter === 'tab') return tabCatIds.has(item.habit.category);
      if (visualFilter === 'all') return true;
      if (visualFilter === 'consistent') return item.status.key === 'consistent';
      if (visualFilter === 'needs_work') return item.status.key === 'needs_work';
      if (visualFilter.startsWith('cat:')) return item.habit.category === visualFilter.slice(4);
      return true;
    });

    bottomMatrixGridEl.innerHTML = '';
    if (filteredCards.length === 0) {
      const msg = document.createElement('p');
      msg.style.fontSize = '13px';
      msg.style.color = 'var(--ink-soft)';
      msg.textContent = 'No habits match this filter yet.';
      bottomMatrixGridEl.appendChild(msg);
      return;
    }

    filteredCards.forEach(({ habit, idx, stats, status }) => {
      const cardTheme = Cal.getCardTheme(habit, idx);
      const isDoneSelectedDay = dayLogs.includes(habit.id);
      const isLinked = linkedHabitId === habit.id;

      const card = document.createElement('article');
      card.className = `habit-dot-card ${isLinked ? 'is-linked' : ''}`;
      const cardBg = state.theme === 'editorial' ? '#FAF8F3' : cardTheme.bg;
      const cardFg = state.theme === 'editorial' ? '#171715' : cardTheme.fg;
      card.style.setProperty('--card-bg', cardBg);
      card.style.setProperty('--card-fg', cardFg);
      card.style.background = cardBg;
      card.style.color = cardFg;
      card.style.borderColor = isLinked
        ? (state.theme === 'editorial' ? '#C85A32' : '#171715')
        : 'rgba(23, 23, 21, 0.12)';

      const canvasColors = state.theme === 'editorial'
        ? { dotOn: '#C85A32', dotMiss: 'rgba(23,23,21,0.34)', dotFuture: 'rgba(23,23,21,0.09)' }
        : { dotOn: cardTheme.dotOn, dotMiss: cardTheme.dotMiss, dotFuture: cardTheme.dotFuture };

      const catLabel = (Cal.CATEGORIES.find(c => c.id === habit.category) || {}).label || '';

      card.innerHTML = `
        <div class="hdc-head">
          <span class="hdc-cat">${escapeHtml(catLabel)} · ${escapeHtml(status.label)}</span>
          <div class="hdc-head-actions">
            <button type="button" class="hdc-check-btn ${isDoneSelectedDay ? 'is-done' : ''}" title="Toggle for selected day">
              ${isDoneSelectedDay ? '✓ Done' : 'Mark'}
            </button>
            <button type="button" class="hdc-del-btn" title="Remove ${escapeHtml(habit.name)}" aria-label="Remove ${escapeHtml(habit.name)}">✕</button>
          </div>
        </div>
        <canvas class="hdc-canvas" width="210" height="52" aria-hidden="true"></canvas>
        <div class="hdc-body">
          <strong class="hdc-title">${escapeHtml(habit.name)}</strong>
          <div class="hdc-stats">
            <span>${stats.doneCount} done · ${stats.missedCount} missed</span>
            <strong>${stats.rate}%</strong>
          </div>
        </div>
      `;

      const toggleBtn = card.querySelector('.hdc-check-btn');
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        linkedHabitId = habit.id;
        toggleHabit(selectedKey, habit.id);
      });

      const cardDelBtn = card.querySelector('.hdc-del-btn');
      cardDelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeHabit(habit.id);
      });

      card.addEventListener('click', () => {
        linkedHabitId = habit.id;
        Matrix.triggerRipple();
        renderAll();
      });

      bottomMatrixGridEl.appendChild(card);

      const canvas = card.querySelector('.hdc-canvas');
      requestAnimationFrame(() => Matrix.drawHabitCardCanvas(canvas, stats.slots, canvasColors));
    });
  }

  function toggleHabit(dateKey, habitId) {
    const existing = state.logs[dateKey] ? [...state.logs[dateKey]] : [];
    const idx = existing.indexOf(habitId);
    if (idx >= 0) existing.splice(idx, 1);
    else existing.push(habitId);

    if (existing.length === 0) delete state.logs[dateKey];
    else state.logs[dateKey] = existing;

    if (!state.dayUpdatedAt) state.dayUpdatedAt = {};
    state.dayUpdatedAt[dateKey] = new Date().toISOString();

    persistAndSync();
    Matrix.triggerRipple();
    renderAll();
  }

  function addHabit(name, category) {
    const clean = name.trim();
    if (!clean) return;
    const catMeta = Cal.CATEGORIES.find(c => c.id === category) || Cal.CATEGORIES[0];
    const theme = Cal.CARD_THEMES[state.habits.length % Cal.CARD_THEMES.length];
    const newHabit = {
      id: `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: clean,
      category: catMeta.id,
      color: catMeta.color,
      cardTheme: theme.id,
      createdAt: todayKey,
    };
    state.habits.push(newHabit);
    if (state.deletedHabitIds && state.deletedHabitIds[newHabit.id]) {
      delete state.deletedHabitIds[newHabit.id];
    }
    linkedHabitId = newHabit.id;
    persistAndSync();
    Matrix.triggerRipple();
    renderAll();
  }

  function renameHabit(habitId, nextName) {
    const clean = nextName.trim();
    if (clean) {
      const target = state.habits.find(h => h.id === habitId);
      if (target) target.name = clean;
      persistAndSync();
    }
    editingHabitId = null;
    renderAll();
  }

  function removeHabit(habitId) {
    state.habits = state.habits.filter(h => h.id !== habitId);
    // Clean orphan logs and record deletion tombstone for cross-device sync
    const nowIso = new Date().toISOString();
    if (!state.deletedHabitIds) state.deletedHabitIds = {};
    state.deletedHabitIds[habitId] = nowIso;
    if (!state.dayUpdatedAt) state.dayUpdatedAt = {};
    for (const [dk, arr] of Object.entries(state.logs)) {
      if (Array.isArray(arr) && arr.includes(habitId)) {
        const filtered = arr.filter(id => id !== habitId);
        if (filtered.length) state.logs[dk] = filtered;
        else delete state.logs[dk];
        state.dayUpdatedAt[dk] = nowIso;
      }
    }
    if (linkedHabitId === habitId) linkedHabitId = state.habits[0] ? state.habits[0].id : 'all';
    if (editingHabitId === habitId) editingHabitId = null;
    persistAndSync();
    renderAll();
  }

  function renderAll() {
    renderTopColumns();
    renderVisualBottom();
  }

  // Events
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
      renderAll();
    });
  });

  if (hideDoneBtn) {
    hideDoneBtn.addEventListener('click', () => {
      hideDone = !hideDone;
      hideDoneBtn.classList.toggle('is-active-filter', hideDone);
      hideDoneBtn.textContent = hideDone ? 'Show all' : 'Hide done';
      renderTopColumns();
    });
  }

  prevDayBtn.addEventListener('click', () => shiftSelectedDay(-1));
  nextDayBtn.addEventListener('click', () => shiftSelectedDay(1));
  todayBtn.addEventListener('click', () => {
    selectedKey = todayKey;
    currentYear = Number(todayKey.slice(0, 4));
    yearDays = Cal.buildYearDays(currentYear);
    renderAll();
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
    if (!state.dayUpdatedAt) state.dayUpdatedAt = {};
    state.dayUpdatedAt[selectedKey] = new Date().toISOString();
    persistAndSync();
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderVisualBottom(), 160);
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
          state = Cal.normalizeState(parsed);
          persistAndSync();
          applyTheme(state.theme || 'studio');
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
    persistAndSync();
    applyTheme(state.theme);
    renderAll();
    backupDialog.close();
  });

  // Init
  applyTheme(state.theme || 'studio');
  renderAll();
  Matrix.start();

  if (Sync) {
    syncHandle = Sync.bindUI({
      triggerBtn: document.getElementById('syncBtn'),
      getState: () => state,
      onCloudState: (cloudState) => {
        state = Cal.normalizeState(cloudState);
        Cal.saveState(state);
        if (!state.habits.some(h => h.id === linkedHabitId)) {
          linkedHabitId = state.habits[0] ? state.habits[0].id : 'all';
        }
        document.body.setAttribute('data-theme', state.theme || 'studio');
        themeEditorialBtn.classList.toggle('active', state.theme === 'editorial');
        themeStudioBtn.classList.toggle('active', state.theme === 'studio');
        renderAll();
      },
    });
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    });
  }
})();
