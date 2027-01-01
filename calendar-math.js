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

  const CATEGORIES = [
    { id: 'morning', label: 'Morning', tab: 'routine', color: '#C85A32' },
    { id: 'day', label: 'During the Day', tab: 'routine', color: '#2F5D62' },
    { id: 'night', label: 'Night', tab: 'routine', color: '#6E5A7D' },
    { id: 'nonneg', label: 'Daily Non-Negotiables', tab: 'nonneg', color: '#171715' },
  ];

  const DEFAULT_HABITS = [
    // DAILY ROUTINE — Morning
    { id: 'mr-1', name: 'Wake up and practise gratitude', category: 'morning', color: '#C85A32' },
    { id: 'mr-2', name: 'Brush teeth', category: 'morning', color: '#C85A32' },
    { id: 'mr-3', name: 'Get fresh air', category: 'morning', color: '#C85A32' },
    { id: 'mr-4', name: 'Morning sunlight', category: 'morning', color: '#C85A32' },
    { id: 'mr-5', name: 'Lymphatic drainage', category: 'morning', color: '#C85A32' },
    { id: 'mr-6', name: 'Namaz', category: 'morning', color: '#C85A32' },
    { id: 'mr-7', name: 'Morning affirmations', category: 'morning', color: '#C85A32' },
    { id: 'mr-8', name: 'Caffeine intake', category: 'morning', color: '#C85A32' },
    { id: 'mr-9', name: 'High-cortisol activity', category: 'morning', color: '#C85A32' },

    // DAILY ROUTINE — During the Day
    { id: 'dy-1', name: 'Read', category: 'day', color: '#2F5D62' },
    { id: 'dy-2', name: 'LeetCode', category: 'day', color: '#2F5D62' },
    { id: 'dy-3', name: 'Learn something new', category: 'day', color: '#2F5D62' },
    { id: 'dy-4', name: 'GitHub commits', category: 'day', color: '#2F5D62' },
    { id: 'dy-5', name: 'Sudoku', category: 'day', color: '#2F5D62' },
    { id: 'dy-6', name: 'Workout (morning or evening)', category: 'day', color: '#2F5D62' },
    { id: 'dy-7', name: '10K steps', category: 'day', color: '#2F5D62' },
    { id: 'dy-8', name: 'One relaxing activity', category: 'day', color: '#2F5D62' },

    // DAILY ROUTINE — Night
    { id: 'ng-1', name: 'Gratitude / reflection', category: 'night', color: '#6E5A7D' },
    { id: 'ng-2', name: 'Prepare for tomorrow', category: 'night', color: '#6E5A7D' },
    { id: 'ng-3', name: 'Night affirmations while falling asleep', category: 'night', color: '#6E5A7D' },
    { id: 'ng-4', name: 'Sleep before 11:47 PM', category: 'night', color: '#6E5A7D' },

    // DAILY NON-NEGOTIABLES
    { id: 'nn-1', name: 'Namaz', category: 'nonneg', color: '#171715' },
    { id: 'nn-2', name: 'Morning affirmations (after Namaz)', category: 'nonneg', color: '#171715' },
    { id: 'nn-3', name: 'Practise gratitude', category: 'nonneg', color: '#171715' },
    { id: 'nn-4', name: 'Get fresh air', category: 'nonneg', color: '#171715' },
    { id: 'nn-5', name: 'Morning sunlight', category: 'nonneg', color: '#171715' },
    { id: 'nn-6', name: '10K steps', category: 'nonneg', color: '#171715' },
    { id: 'nn-7', name: 'LeetCode practice', category: 'nonneg', color: '#171715' },
    { id: 'nn-8', name: 'GitHub commits', category: 'nonneg', color: '#171715' },
    { id: 'nn-9', name: 'Read', category: 'nonneg', color: '#171715' },
    { id: 'nn-10', name: 'Learn something new', category: 'nonneg', color: '#171715' },
    { id: 'nn-11', name: 'Sudoku', category: 'nonneg', color: '#171715' },
    { id: 'nn-12', name: 'Maximum 1 hour of social media', category: 'nonneg', color: '#171715' },
    { id: 'nn-13', name: 'No added sugar', category: 'nonneg', color: '#171715' },
    { id: 'nn-14', name: 'Stay hydrated', category: 'nonneg', color: '#171715' },
    { id: 'nn-15', name: 'Workout / physical activity', category: 'nonneg', color: '#171715' },
    { id: 'nn-16', name: 'No caffeine after 3 PM', category: 'nonneg', color: '#171715' },
    { id: 'nn-17', name: 'Sleep before 11:47 PM', category: 'nonneg', color: '#171715' },
    { id: 'nn-18', name: 'Night affirmations while falling asleep', category: 'nonneg', color: '#171715' },
  ];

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
      theme: 'editorial',
    };
  }

  function normalizeHabit(h) {
    const validCats = new Set(CATEGORIES.map(c => c.id));
    const category = validCats.has(h.category) ? h.category : 'morning';
    const catMeta = CATEGORIES.find(c => c.id === category);
    return {
      id: String(h.id || `h-${Date.now().toString(36)}`),
      name: String(h.name || 'Untitled habit'),
      category,
      color: h.color || (catMeta ? catMeta.color : '#171715'),
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Carry over notes/theme from v1 if user had already visited, while seeding full routine
        const fresh = createStarterState();
        try {
          const oldRaw = localStorage.getItem(LEGACY_KEY);
          if (oldRaw) {
            const old = JSON.parse(oldRaw);
            if (old && old.notes) fresh.notes = { ...fresh.notes, ...old.notes };
            if (old && old.theme) fresh.theme = old.theme === 'studio' ? 'studio' : 'editorial';
          }
        } catch {
          // Ignore legacy parse issues
        }
        saveState(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      return {
        habits: Array.isArray(parsed.habits)
          ? parsed.habits.map(normalizeHabit)
          : DEFAULT_HABITS.map(h => ({ ...h })),
        logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : {},
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        theme: parsed.theme === 'studio' ? 'studio' : 'editorial',
      };
    } catch {
      return createStarterState();
    }
  }

  function saveState(state) {
    try {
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

  return {
    MONTHS,
    WEEKDAYS,
    CATEGORIES,
    DEFAULT_HABITS,
    isLeapYear,
    daysInMonth,
    toDateKey,
    parseDateKey,
    getISOWeek,
    getMoonPhase,
    buildYearDays,
    getTodayKey,
    createStarterState,
    loadState,
    saveState,
    filterHabitsByScope,
    computeStreak,
  };
})();
