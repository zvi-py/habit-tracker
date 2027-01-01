/* ==========================================================================
   Habit Tracker — Calendar Math, Lunar Phases & Dynamic Habit Store
   ========================================================================== */

window.OrbitCalendar = (() => {
  const STORAGE_KEY = 'habit_tracker_v2';
  const LEGACY_KEY = 'orbit_habit_tracker_v1';

  const MONTHS = [
    { index: 0, name: 'January', short: 'Jan', roman: 'I', quarter: 1, season: 'Winter' },
    { index: 1, name: 'February', short: 'Feb', roman: 'II', quarter: 1, season: 'Winter' },
    { index: 2, name: 'March', short: 'Mar', roman: 'III', quarter: 1, season: 'Spring' },
    { index: 3, name: 'April', short: 'Apr', roman: 'IV', quarter: 2, season: 'Spring' },
    { index: 4, name: 'May', short: 'May', roman: 'V', quarter: 2, season: 'Spring' },
    { index: 5, name: 'June', short: 'Jun', roman: 'VI', quarter: 2, season: 'Summer' },
    { index: 6, name: 'July', short: 'Jul', roman: 'VII', quarter: 3, season: 'Summer' },
    { index: 7, name: 'August', short: 'Aug', roman: 'VIII', quarter: 3, season: 'Summer' },
    { index: 8, name: 'September', short: 'Sep', roman: 'IX', quarter: 3, season: 'Autumn' },
    { index: 9, name: 'October', short: 'Oct', roman: 'X', quarter: 4, season: 'Autumn' },
    { index: 10, name: 'November', short: 'Nov', roman: 'XI', quarter: 4, season: 'Autumn' },
    { index: 11, name: 'December', short: 'Dec', roman: 'XII', quarter: 4, season: 'Winter' },
  ];

  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Signature Studio colored dot-matrix card themes (Pin 2 aesthetic)
  const CARD_THEMES = [
    { id: 'orange', bg: '#F14E23', fg: '#FFFDF8', dotOn: '#FFFDF8', dotMiss: 'rgba(255,253,248,0.28)', dotFuture: 'rgba(255,253,248,0.13)' },
    { id: 'lime', bg: '#CEF33B', fg: '#14170E', dotOn: '#14170E', dotMiss: 'rgba(20,23,14,0.28)', dotFuture: 'rgba(20,23,14,0.11)' },
    { id: 'cobalt', bg: '#2139F4', fg: '#F7F9FF', dotOn: '#F7F9FF', dotMiss: 'rgba(247,249,255,0.28)', dotFuture: 'rgba(247,249,255,0.13)' },
    { id: 'stone', bg: '#E7E4DB', fg: '#171715', dotOn: '#171715', dotMiss: 'rgba(200,90,50,0.45)', dotFuture: 'rgba(23,23,21,0.10)' },
    { id: 'midnight', bg: '#0F1430', fg: '#F4F6FF', dotOn: '#F4F6FF', dotMiss: 'rgba(241,78,35,0.48)', dotFuture: 'rgba(244,246,255,0.14)' },
    { id: 'forest', bg: '#1B4D3E', fg: '#F2FAF6', dotOn: '#CEF33B', dotMiss: 'rgba(242,250,246,0.26)', dotFuture: 'rgba(242,250,246,0.11)' },
    { id: 'plum', bg: '#4A2B5E', fg: '#FAF6FF', dotOn: '#FAF6FF', dotMiss: 'rgba(250,246,255,0.28)', dotFuture: 'rgba(250,246,255,0.13)' },
  ];

  const CATEGORIES = [
    { id: 'morning', label: 'Morning', tab: 'routine', color: '#C85A32' },
    { id: 'day', label: 'During the Day · Afternoon', tab: 'routine', color: '#2F5D62' },
    { id: 'night', label: 'Evening / Night', tab: 'routine', color: '#6E5A7D' },
    { id: 'nonneg', label: 'Daily Non-Negotiables', tab: 'nonneg', color: '#171715' },
  ];

  const RAW_STARTER = [
    // DAILY ROUTINE — Morning
    ['mr-1', 'Wake up and practise gratitude', 'morning'],
    ['mr-2', 'Brush teeth', 'morning'],
    ['mr-3', 'Get fresh air', 'morning'],
    ['mr-4', 'Morning sunlight', 'morning'],
    ['mr-5', 'Lymphatic drainage', 'morning'],
    ['mr-6', 'Namaz', 'morning'],
    ['mr-7', 'Morning affirmations', 'morning'],
    ['mr-8', 'Caffeine intake', 'morning'],
    ['mr-9', 'High-cortisol activity', 'morning'],
    // DAILY ROUTINE — During the Day
    ['dy-1', 'Read', 'day'],
    ['dy-2', 'LeetCode', 'day'],
    ['dy-3', 'Learn something new', 'day'],
    ['dy-4', 'GitHub commits', 'day'],
    ['dy-5', 'Sudoku', 'day'],
    ['dy-6', 'Workout (morning or evening)', 'day'],
    ['dy-7', '10K steps', 'day'],
    ['dy-8', 'One relaxing activity', 'day'],
    // DAILY ROUTINE — Night
    ['ng-1', 'Gratitude / reflection', 'night'],
    ['ng-2', 'Prepare for tomorrow', 'night'],
    ['ng-3', 'Night affirmations while falling asleep', 'night'],
    ['ng-4', 'Sleep before 11:47 PM', 'night'],
    // DAILY NON-NEGOTIABLES
    ['nn-1', 'Namaz', 'nonneg'],
    ['nn-2', 'Morning affirmations (after Namaz)', 'nonneg'],
    ['nn-3', 'Practise gratitude', 'nonneg'],
    ['nn-4', 'Get fresh air', 'nonneg'],
    ['nn-5', 'Morning sunlight', 'nonneg'],
    ['nn-6', '10K steps', 'nonneg'],
    ['nn-7', 'LeetCode practice', 'nonneg'],
    ['nn-8', 'GitHub commits', 'nonneg'],
    ['nn-9', 'Read', 'nonneg'],
    ['nn-10', 'Learn something new', 'nonneg'],
    ['nn-11', 'Sudoku', 'nonneg'],
    ['nn-12', 'Maximum 1 hour of social media', 'nonneg'],
    ['nn-13', 'No added sugar', 'nonneg'],
    ['nn-14', 'Stay hydrated', 'nonneg'],
    ['nn-15', 'Workout / physical activity', 'nonneg'],
    ['nn-16', 'No caffeine after 3 PM', 'nonneg'],
    ['nn-17', 'Sleep before 11:47 PM', 'nonneg'],
    ['nn-18', 'Night affirmations while falling asleep', 'nonneg'],
  ];

  const DEFAULT_HABITS = RAW_STARTER.map(([id, name, category], idx) => {
    const cat = CATEGORIES.find(c => c.id === category);
    const theme = CARD_THEMES[idx % CARD_THEMES.length];
    return {
      id,
      name,
      category,
      color: cat ? cat.color : '#171715',
      cardTheme: theme.id,
    };
  });

  function getCardTheme(habit, fallbackIndex = 0) {
    if (habit && habit.cardTheme) {
      const found = CARD_THEMES.find(t => t.id === habit.cardTheme);
      if (found) return found;
    }
    return CARD_THEMES[fallbackIndex % CARD_THEMES.length];
  }

  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function toDateKey(year, monthIndex, day) {
    const m = String(monthIndex + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function getISOWeek(date) {
    const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    return Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
  }

  function getMoonPhase(date) {
    const synodicMonth = 29.53058867;
    const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
    const target = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
    const daysSince = (target - ref) / 86400000;
    const cycle = ((daysSince % synodicMonth) + synodicMonth) % synodicMonth;
    const phase = cycle / synodicMonth;

    let name = 'Waxing Crescent';
    if (phase < 0.035 || phase >= 0.965) name = 'New Moon';
    else if (phase < 0.215) name = 'Waxing Crescent';
    else if (phase < 0.285) name = 'First Quarter';
    else if (phase < 0.465) name = 'Waxing Gibbous';
    else if (phase < 0.535) name = 'Full Moon';
    else if (phase < 0.715) name = 'Waning Gibbous';
    else if (phase < 0.785) name = 'Last Quarter';
    else name = 'Waning Crescent';

    return { phase, name };
  }

  function getAstronomicalMarker(monthIndex, day) {
    if (monthIndex === 2 && day === 20) return 'Vernal Equinox';
    if (monthIndex === 5 && day === 21) return 'Summer Solstice';
    if (monthIndex === 8 && day === 22) return 'September Equinox';
    if (monthIndex === 11 && day === 21) return 'Winter Solstice';
    return null;
  }

  function buildYearDays(year) {
    const totalDays = isLeapYear(year) ? 366 : 365;
    const days = [];
    let dayOfYear = 0;

    for (let m = 0; m < 12; m++) {
      const dim = daysInMonth(year, m);
      for (let d = 1; d <= dim; d++) {
        const date = new Date(year, m, d);
        const weekday = date.getDay();
        const key = toDateKey(year, m, d);
        const isoWeek = getISOWeek(date);
        const moon = getMoonPhase(date);
        const astro = getAstronomicalMarker(m, d);

        days.push({
          key,
          year,
          monthIndex: m,
          monthName: MONTHS[m].name,
          monthShort: MONTHS[m].short,
          roman: MONTHS[m].roman,
          day: d,
          dayOfYear,
          totalDays,
          weekday,
          weekdayShort: WEEKDAYS[weekday],
          isWeekend: weekday === 0 || weekday === 6,
          isoWeek,
          moon,
          astro,
        });
        dayOfYear++;
      }
    }
    return days;
  }

  function getTodayKey() {
    const now = new Date();
    return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function createStarterState() {
    return {
      habits: DEFAULT_HABITS.map(h => ({ ...h })),
      logs: {},
      notes: {
        '2027-01-01': 'New year orbit begins',
        '2027-03-20': 'Vernal Equinox · Equal day & night',
        '2027-06-21': 'Summer Solstice · Longest light',
        '2027-09-22': 'September Equinox · Autumn balance',
        '2027-12-21': 'Winter Solstice · Quiet turning',
      },
      theme: 'studio',
      updatedAt: new Date().toISOString(),
    };
  }

  function normalizeHabit(h, idx = 0) {
    const validCats = new Set(CATEGORIES.map(c => c.id));
    const category = validCats.has(h.category) ? h.category : 'morning';
    const catMeta = CATEGORIES.find(c => c.id === category);
    const validThemes = new Set(CARD_THEMES.map(t => t.id));
    const cardTheme = validThemes.has(h.cardTheme)
      ? h.cardTheme
      : CARD_THEMES[idx % CARD_THEMES.length].id;

    return {
      id: String(h.id || `h-${Date.now().toString(36)}`),
      name: String(h.name || 'Untitled habit'),
      category,
      color: h.color || (catMeta ? catMeta.color : '#171715'),
      cardTheme,
    };
  }

  function normalizeState(parsed) {
    if (!parsed || typeof parsed !== 'object') return createStarterState();
    return {
      habits: Array.isArray(parsed.habits)
        ? parsed.habits.map((h, i) => normalizeHabit(h, i))
        : DEFAULT_HABITS.map(h => ({ ...h })),
      logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      theme: parsed.theme === 'editorial' ? 'editorial' : 'studio',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createStarterState();
        try {
          const oldRaw = localStorage.getItem(LEGACY_KEY);
          if (oldRaw) {
            const old = JSON.parse(oldRaw);
            if (old && old.notes) fresh.notes = { ...fresh.notes, ...old.notes };
          }
        } catch {
          // Ignore legacy parse issues
        }
        saveState(fresh);
        return fresh;
      }
      return normalizeState(JSON.parse(raw));
    } catch {
      return createStarterState();
    }
  }

  function saveState(state) {
    try {
      state.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors cleanly
    }
  }

  function filterHabitsByScope(habits, scope) {
    if (!scope || scope === 'all') return habits;
    if (scope.startsWith('cat:')) {
      const cat = scope.slice(4);
      return habits.filter(h => h.category === cat);
    }
    return habits.filter(h => h.id === scope);
  }

  function computeStreak(state, referenceKey, scope = 'all') {
    const scoped = filterHabitsByScope(state.habits, scope);
    if (!scoped.length) return 0;
    const scopedIds = new Set(scoped.map(h => h.id));
    const refDate = parseDateKey(referenceKey);
    let streak = 0;

    for (let offset = 0; offset < 730; offset++) {
      const d = new Date(refDate);
      d.setDate(d.getDate() - offset);
      const key = toDateKey(d.getFullYear(), d.getMonth(), d.getDate());
      const dayLog = state.logs[key] || [];
      const done = dayLog.some(id => scopedIds.has(id));

      if (done) {
        streak++;
      } else if (offset === 0) {
        continue;
      } else {
        break;
      }
    }
    return streak;
  }

  /**
   * Computes done vs. missed counts and a recent 60-slot dot window for a single habit.
   */
  function computeHabitStats(state, habitId, todayKey, yearDays) {
    let doneCount = 0;
    let missedCount = 0;
    let elapsedCount = 0;

    const todayIdx = yearDays.findIndex(d => d.key === todayKey);
    const effectiveEnd = todayIdx >= 0 ? todayIdx : yearDays.length - 1;

    yearDays.forEach((d) => {
      const log = state.logs[d.key] || [];
      const isDone = log.includes(habitId);
      if (isDone) doneCount++;
      if (d.key < todayKey) {
        elapsedCount++;
        if (!isDone) missedCount++;
      } else if (d.key === todayKey) {
        elapsedCount++;
      }
    });

    // Build a 60-day dot matrix window centered on progress from Jan 1 (or trailing 60 days if >60 days in)
    const slots = [];
    const totalSlots = 60;
    const startIdx = Math.max(0, effectiveEnd - (totalSlots - 1));
    for (let i = 0; i < totalSlots; i++) {
      const dayObj = yearDays[startIdx + i];
      if (!dayObj) {
        slots.push('future');
        continue;
      }
      const log = state.logs[dayObj.key] || [];
      const isDone = log.includes(habitId);
      if (isDone) slots.push('done');
      else if (dayObj.key < todayKey) slots.push('missed');
      else if (dayObj.key === todayKey) slots.push('today');
      else slots.push('future');
    }

    const denominator = Math.max(1, doneCount + missedCount);
    const rate = Math.round((doneCount / denominator) * 100);
    const streak = computeStreak(state, todayKey, habitId);

    return { doneCount, missedCount, elapsedCount, rate, streak, slots };
  }

  return {
    MONTHS,
    WEEKDAYS,
    CARD_THEMES,
    CATEGORIES,
    DEFAULT_HABITS,
    getCardTheme,
    isLeapYear,
    daysInMonth,
    toDateKey,
    parseDateKey,
    getISOWeek,
    getMoonPhase,
    buildYearDays,
    getTodayKey,
    createStarterState,
    normalizeState,
    loadState,
    saveState,
    filterHabitsByScope,
    computeStreak,
    computeHabitStats,
  };
})();
