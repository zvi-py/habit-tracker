/* ==========================================================================
   Habit Tracker — Dedicated Habit Tracking Page Controller (track.html)
   ========================================================================== */

(() => {
  const Cal = window.OrbitCalendar;
  const Matrix = window.OrbitDotMatrix;

  let state = Cal.loadState();
  const todayKey = Cal.getTodayKey();

  // Support optional ?date=YYYY-MM-DD when arriving from a wheel day click
  const params = new URLSearchParams(window.location.search);
  const paramDate = params.get('date');
  let selectedKey = (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) ? paramDate : todayKey;
  let currentYear = Number(selectedKey.slice(0, 4));
  let yearDays = Cal.buildYearDays(currentYear);

  let filterHabitId = 'all';
  let activeTab = 'routine'; // 'routine' | 'nonneg' | 'all'
  let editingHabitId = null;

  // DOM References
  const prevDayBtn = document.getElementById('prevDayBtn');
  const nextDayBtn = document.getElementById('nextDayBtn');
  const todayBtn = document.getElementById('todayBtn');
  const themeEditorialBtn = document.getElementById('themeEditorialBtn');
  const themeStudioBtn = document.getElementById('themeStudioBtn');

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

  const backupBtn = document.getElementById('backupBtn');
  const backupDialog = document.getElementById('backupDialog');
  const closeBackupBtn = document.getElementById('closeBackupBtn');
  const exportBtn = document.getElementById('exportBtn');
  const importInput = document.getElementById('importInput');
  const resetDemoBtn = document.getElementById('resetDemoBtn');

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyTheme(mode) {
    state.theme = mode === 'studio' ? 'studio' : 'editorial';
    document.body.setAttribute('data-theme', state.theme);
    themeEditorialBtn.classList.toggle('active', state.theme === 'editorial');
    themeStudioBtn.classList.toggle('active', state.theme === 'studio');
    Cal.saveState(state);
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
    dayProgressBadgeEl.textContent = `${doneCount} / ${state.habits.length} done`;

    const visibleCategories = Cal.CATEGORIES.filter((cat) => {
      if (activeTab === 'all') return true;
      return cat.tab === activeTab;
    });

    habitGroupsEl.innerHTML = '';

    visibleCategories.forEach((cat) => {
      const habits = state.habits.filter(h => h.category === cat.id);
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

  function toggleHabit(dateKey, habitId) {
    const existing = state.logs[dateKey] ? [...state.logs[dateKey]] : [];
    const idx = existing.indexOf(habitId);
    if (idx >= 0) existing.splice(idx, 1);
    else existing.push(habitId);

    if (existing.length === 0) delete state.logs[dateKey];
    else state.logs[dateKey] = existing;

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
    renderFilterControls();
    renderSelectedDayCard();
    renderMetrics();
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
      renderSelectedDayCard();
    });
  });

  habitSelectFocusEl.addEventListener('change', () => {
    filterHabitId = habitSelectFocusEl.value || 'all';
    renderAll();
  });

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
    Cal.saveState(state);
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

  // Init
  applyTheme(state.theme || 'editorial');
  renderAll();
  Matrix.start();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
