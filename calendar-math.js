/* ==========================================================================
   ORBIT — Calendar Math, Lunar Phases & Local Habit Store
   ========================================================================== */

window.OrbitCalendar = (() => {
  const STORAGE_KEY = 'orbit_habit_tracker_v1';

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

  const DEFAULT_HABITS = [
    { id: 'h-move', name: 'Morning Movement', color: '#1F1F1D' },
    { id: 'h-read', name: 'Deep Reading', color: '#C85A32' },
    { id: 'h-water', name: 'Hydration · 2L', color: '#2F5D62' },
    { id: 'h-journal', name: 'Evening Reflection', color: '#6E5A7D' },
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

  /**
   * Returns lunar phase fraction in [0, 1):
   * 0 = New Moon, 0.25 = First Quarter, 0.5 = Full Moon, 0.75 = Last Quarter
   */
  function getMoonPhase(date) {
    const synodicMonth = 29.53058867;
    // Known new moon reference: 2000-01-06 18:14 UTC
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
    // Approximate equinoxes, solstices & notable celestial markers (editorial aesthetic)
    if (monthIndex === 2 && day === 20) return 'Vernal Equinox';
    if (monthIndex === 5 && day === 21) return 'Summer Solstice';
    if (monthIndex === 8 && day === 22) return 'September Equinox';
    if (monthIndex === 11 && day === 21) return 'Winter Solstice';
    return null;
  }

  /**
   * Builds ordered array of all days in a given year with radial geometry metadata.
   */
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

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createStarterState();
        saveState(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      return {
        habits: Array.isArray(parsed.habits) ? parsed.habits : DEFAULT_HABITS,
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

  function computeStreak(state, referenceKey, filterHabitId = 'all') {
    if (!state.habits.length) return 0;
    const refDate = parseDateKey(referenceKey);
    let streak = 0;

    // Check today; if today isn't logged yet, allow counting up to yesterday
    for (let offset = 0; offset < 730; offset++) {
      const d = new Date(refDate);
      d.setDate(d.getDate() - offset);
      const key = toDateKey(d.getFullYear(), d.getMonth(), d.getDate());
      const dayLog = state.logs[key] || [];
      const done = filterHabitId === 'all'
        ? dayLog.length > 0
        : dayLog.includes(filterHabitId);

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
    computeStreak,
  };
})();
