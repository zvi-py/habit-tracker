/* ==========================================================================
   ORBIT — Whole-Year Radial SVG Calendar Wheel + Astrolabe Rings
   ========================================================================== */

window.OrbitWheel = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const CX = 500;
  const CY = 500;

  function el(tag, attrs = {}, text = null) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    if (text !== null) node.textContent = text;
    return node;
  }

  function polar(r, angleDeg) {
    // 0 deg at 12 o'clock (top), clockwise
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: CX + r * Math.cos(rad),
      y: CY + r * Math.sin(rad),
    };
  }

  function ringSectorPath(rIn, rOut, aStart, aEnd) {
    const p1 = polar(rOut, aStart);
    const p2 = polar(rOut, aEnd);
    const p3 = polar(rIn, aEnd);
    const p4 = polar(rIn, aStart);
    const largeArc = aEnd - aStart > 180 ? 1 : 0;
    return [
      `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
      `A ${rOut} ${rOut} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
      `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
      `A ${rIn} ${rIn} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
      'Z',
    ].join(' ');
  }

  function arcPath(r, aStart, aEnd) {
    const p1 = polar(r, aStart);
    const p2 = polar(r, aEnd);
    const largeArc = aEnd - aStart > 180 ? 1 : 0;
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  function buildSeasonIcon(quarter, x, y) {
    const g = el('g', {
      transform: `translate(${x.toFixed(2)}, ${y.toFixed(2)})`,
      class: 'season-icon',
    });

    if (quarter === 1) {
      // Snowflake (Winter / Q1)
      for (let i = 0; i < 6; i++) {
        const a = (i * 60 * Math.PI) / 180;
        const x2 = Math.cos(a) * 9;
        const y2 = Math.sin(a) * 9;
        g.appendChild(el('line', { x1: 0, y1: 0, x2: x2.toFixed(2), y2: y2.toFixed(2), stroke: 'currentColor', 'stroke-width': '1' }));
      }
      g.appendChild(el('circle', { cx: 0, cy: 0, r: 2.5, fill: 'none', stroke: 'currentColor', 'stroke-width': '1' }));
    } else if (quarter === 2) {
      // Blossom (Spring / Q2)
      for (let i = 0; i < 5; i++) {
        const a = ((i * 72 - 90) * Math.PI) / 180;
        const px = Math.cos(a) * 5.2;
        const py = Math.sin(a) * 5.2;
        g.appendChild(el('circle', { cx: px.toFixed(2), cy: py.toFixed(2), r: 3.1, fill: 'none', stroke: 'currentColor', 'stroke-width': '0.95' }));
      }
      g.appendChild(el('circle', { cx: 0, cy: 0, r: 1.8, fill: 'currentColor' }));
    } else if (quarter === 3) {
      // Sun (Summer / Q3)
      g.appendChild(el('circle', { cx: 0, cy: 0, r: 4.5, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.05' }));
      for (let i = 0; i < 8; i++) {
        const a = (i * 45 * Math.PI) / 180;
        g.appendChild(el('line', {
          x1: (Math.cos(a) * 6.8).toFixed(2),
          y1: (Math.sin(a) * 6.8).toFixed(2),
          x2: (Math.cos(a) * 9.5).toFixed(2),
          y2: (Math.sin(a) * 9.5).toFixed(2),
          stroke: 'currentColor',
          'stroke-width': '1',
        }));
      }
    } else {
      // Leaf (Autumn / Q4)
      g.appendChild(el('path', {
        d: 'M -6 5 C -6 -3, 2 -8, 7 -6 C 7 1, 2 7, -6 5 Z',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.05',
      }));
      g.appendChild(el('line', { x1: -7, y1: 6, x2: 5, y2: -4, stroke: 'currentColor', 'stroke-width': '0.9' }));
    }
    return g;
  }

  /**
   * Populates the delicate degree ticks on the Pin-1 inspired 3D astrolabe rings.
   */
  function initAstrolabeTicks() {
    const tickGroup = document.querySelector('.astro-ticks');
    if (!tickGroup || tickGroup.childElementCount > 0) return;
    for (let deg = 0; deg < 360; deg += 5) {
      const major = deg % 30 === 0;
      const r1 = major ? 232 : 239;
      const r2 = 245;
      const rad = (deg * Math.PI) / 180;
      const x1 = 300 + r1 * Math.cos(rad);
      const y1 = 300 + r1 * Math.sin(rad);
      const x2 = 300 + r2 * Math.cos(rad);
      const y2 = 300 + r2 * Math.sin(rad);
      tickGroup.appendChild(el('line', {
        x1: x1.toFixed(1),
        y1: y1.toFixed(1),
        x2: x2.toFixed(1),
        y2: y2.toFixed(1),
        'stroke-width': major ? '1.1' : '0.55',
      }));
    }
  }

  function render({
    svg,
    year,
    days,
    state,
    selectedKey,
    todayKey,
    filterHabitId,
    onSelectDay,
    onHoverDay,
    onSelectMonth,
  }) {
    initAstrolabeTicks();
    svg.innerHTML = '';

    const total = days.length;
    const step = 360 / total;

    // Radii matching Reference Image 2 proportions
    const R_CENTER = 56;
    const R_INNER_ORBIT = 104;
    const R_QUARTER_OUT = 168;
    const R_MONTH_OUT = 264;
    const R_WEEK_OUT = 300;
    const R_DAY_IN = 300;
    const R_DAY_OUT = 442;
    const R_NUM_RING = 456;
    const R_CELESTIAL = 478;

    // Defs for subtle circular text paths & drop effects
    const defs = el('defs');
    svg.appendChild(defs);

    // Background parchment disc
    svg.appendChild(el('circle', {
      cx: CX,
      cy: CY,
      r: 492,
      class: 'wheel-paper-disc',
    }));

    // Subtle concentric orbital guide rings (inner white space between center & quarters)
    svg.appendChild(el('circle', { cx: CX, cy: CY, r: 80, class: 'wheel-guide-dashed' }));
    svg.appendChild(el('circle', { cx: CX, cy: CY, r: R_INNER_ORBIT, class: 'wheel-hairline' }));
    svg.appendChild(el('circle', { cx: CX, cy: CY, r: R_QUARTER_OUT, class: 'wheel-hairline-strong' }));
    svg.appendChild(el('circle', { cx: CX, cy: CY, r: R_MONTH_OUT, class: 'wheel-hairline-strong' }));
    svg.appendChild(el('circle', { cx: CX, cy: CY, r: R_WEEK_OUT, class: 'wheel-hairline' }));
    svg.appendChild(el('circle', { cx: CX, cy: CY, r: R_DAY_OUT, class: 'wheel-hairline-strong' }));

    // Subtle concentric grid sub-rings inside the 365-day zone (for habit layering)
    [335, 370, 406].forEach(r => {
      svg.appendChild(el('circle', { cx: CX, cy: CY, r, class: 'wheel-subring' }));
    });

    // ------------------------------------------------------------------
    // 1. QUARTERS / SEASONS RING (4 quadrants)
    // ------------------------------------------------------------------
    const quarterGroup = el('g', { class: 'ring-quarters' });
    const quarterStarts = [0, 3, 6, 9];
    const quarterLabels = ['1 quarter', '2 quarter', '3 quarter', '4 quarter'];

    // Compute exact angle boundaries for each month first
    const monthBounds = [];
    let cursor = 0;
    for (let m = 0; m < 12; m++) {
      const dim = window.OrbitCalendar.daysInMonth(year, m);
      const a0 = cursor * step;
      const a1 = (cursor + dim) * step;
      monthBounds.push({ monthIndex: m, a0, a1, aMid: (a0 + a1) / 2, count: dim });
      cursor += dim;
    }

    for (let q = 0; q < 4; q++) {
      const mStart = quarterStarts[q];
      const a0 = monthBounds[mStart].a0;
      const a1 = monthBounds[mStart + 2].a1;
      const aMid = (a0 + a1) / 2;

      // Radial divider line from inner orbit out to quarter boundary
      const pIn = polar(R_CENTER + 10, a0);
      const pOut = polar(R_QUARTER_OUT, a0);
      quarterGroup.appendChild(el('line', {
        x1: pIn.x.toFixed(2),
        y1: pIn.y.toFixed(2),
        x2: pOut.x.toFixed(2),
        y2: pOut.y.toFixed(2),
        class: 'wheel-hairline',
      }));

      // Quarter label arc
      const arcId = `q-arc-${q}`;
      const flip = aMid > 90 && aMid < 270;
      const labelRadius = flip ? R_QUARTER_OUT - 11 : R_QUARTER_OUT - 15;

      if (!flip) {
        defs.appendChild(el('path', { id: arcId, d: arcPath(labelRadius, a0 + 6, a1 - 6) }));
      } else {
        const pStart = polar(labelRadius, a1 - 6);
        const pEnd = polar(labelRadius, a0 + 6);
        defs.appendChild(el('path', {
          id: arcId,
          d: `M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)} A ${labelRadius} ${labelRadius} 0 0 0 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`,
        }));
      }

      const txt = el('text', { class: 'quarter-label' });
      const tp = el('textPath', { href: `#${arcId}`, startOffset: '50%', 'text-anchor': 'middle' }, quarterLabels[q]);
      txt.appendChild(tp);
      quarterGroup.appendChild(txt);

      // Season emblem in the middle of the quadrant
      const iconPos = polar(132, aMid);
      quarterGroup.appendChild(buildSeasonIcon(q + 1, iconPos.x, iconPos.y));
    }
    svg.appendChild(quarterGroup);

    // ------------------------------------------------------------------
    // 2. MONTHS RING (I - XII + clickable month sectors)
    // ------------------------------------------------------------------
    const monthGroup = el('g', { class: 'ring-months' });
    monthBounds.forEach((mb) => {
      const mInfo = window.OrbitCalendar.MONTHS[mb.monthIndex];
      const sector = el('path', {
        d: ringSectorPath(R_QUARTER_OUT, R_MONTH_OUT, mb.a0, mb.a1),
        class: 'month-sector',
        'data-month': mb.monthIndex,
      });
      sector.addEventListener('click', () => onSelectMonth && onSelectMonth(mb.monthIndex));
      monthGroup.appendChild(sector);

      // Month boundary radial line
      const p1 = polar(R_QUARTER_OUT, mb.a0);
      const p2 = polar(R_DAY_OUT, mb.a0);
      monthGroup.appendChild(el('line', {
        x1: p1.x.toFixed(2),
        y1: p1.y.toFixed(2),
        x2: p2.x.toFixed(2),
        y2: p2.y.toFixed(2),
        class: 'wheel-hairline-strong',
      }));

      // Roman numeral & month name along tangent
      const flip = mb.aMid > 90 && mb.aMid < 270;
      const rot = flip ? mb.aMid + 180 : mb.aMid;

      const romanPos = polar(228, mb.aMid);
      monthGroup.appendChild(el('text', {
        x: romanPos.x.toFixed(2),
        y: romanPos.y.toFixed(2),
        transform: `rotate(${rot.toFixed(2)}, ${romanPos.x.toFixed(2)}, ${romanPos.y.toFixed(2)})`,
        class: 'month-roman',
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      }, mInfo.roman));

      const namePos = polar(194, mb.aMid);
      monthGroup.appendChild(el('text', {
        x: namePos.x.toFixed(2),
        y: namePos.y.toFixed(2),
        transform: `rotate(${rot.toFixed(2)}, ${namePos.x.toFixed(2)}, ${namePos.y.toFixed(2)})`,
        class: 'month-name',
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      }, mInfo.name));
    });
    svg.appendChild(monthGroup);

    // ------------------------------------------------------------------
    // 3. DAY WEDGES (365/366), WEEK NUMBERS & OUTER DAY NUMBERS
    // ------------------------------------------------------------------
    const daysGroup = el('g', { class: 'ring-days' });
    const weeksGroup = el('g', { class: 'ring-weeks' });
    const numsGroup = el('g', { class: 'ring-day-nums' });
    const celestialGroup = el('g', { class: 'ring-celestial' });

    const scopedHabits = window.OrbitCalendar.filterHabitsByScope(state.habits, filterHabitId);
    const totalHabits = scopedHabits.length;
    const scopedIds = new Set(scopedHabits.map(h => h.id));
    const singleHabit = scopedHabits.length === 1 && filterHabitId !== 'all' && !filterHabitId.startsWith('cat:')
      ? scopedHabits[0]
      : null;

    let lastIsoWeek = null;
    let selectedAngleMid = 0;

    days.forEach((d, idx) => {
      const a0 = idx * step;
      const a1 = (idx + 1) * step;
      const aMid = (a0 + a1) / 2;

      if (d.key === selectedKey) selectedAngleMid = aMid;

      const isPassed = d.key < todayKey;
      const isToday = d.key === todayKey;

      const dayLogs = state.logs[d.key] || [];
      const completedCount = dayLogs.filter(id => scopedIds.has(id)).length;
      const ratio = totalHabits > 0 ? completedCount / totalHabits : 0;
      const singleDone = singleHabit ? dayLogs.includes(singleHabit.id) : false;

      // Base day cell: passed days colored out in crisp black ink
      const baseClass = [
        'day-wedge',
        isPassed ? 'is-passed' : '',
        !isPassed && d.isWeekend ? 'is-weekend' : '',
        isToday ? 'is-today' : '',
        d.key === selectedKey ? 'is-selected' : '',
      ].filter(Boolean).join(' ');

      const wedge = el('path', {
        d: ringSectorPath(R_DAY_IN, R_DAY_OUT, a0, a1),
        class: baseClass,
        'data-key': d.key,
      });

      wedge.addEventListener('click', () => onSelectDay && onSelectDay(d.key));
      wedge.addEventListener('mouseenter', (ev) => onHoverDay && onHoverDay(d, ev));
      wedge.addEventListener('mouseleave', () => onHoverDay && onHoverDay(null, null));
      daysGroup.appendChild(wedge);

      // Habit fill indicator inside the radial wedge (visible over both black passed days & paper days)
      if (singleHabit) {
        if (singleDone) {
          const fillPath = el('path', {
            d: ringSectorPath(R_DAY_IN + 4, R_DAY_OUT - 4, a0 + 0.08, a1 - 0.08),
            fill: singleHabit.color === '#171715' && isPassed ? '#C85A32' : singleHabit.color,
            'fill-opacity': '0.92',
            class: 'day-habit-fill',
          });
          daysGroup.appendChild(fillPath);
        }
      } else if (completedCount > 0) {
        const stripOut = R_DAY_IN + 10 + (R_DAY_OUT - R_DAY_IN - 16) * ratio * 0.45;
        const fillPath = el('path', {
          d: ringSectorPath(R_DAY_IN + 3, stripOut, a0 + 0.09, a1 - 0.09),
          fill: '#C85A32',
          'fill-opacity': (0.55 + ratio * 0.42).toFixed(2),
          class: 'day-habit-fill',
        });
        daysGroup.appendChild(fillPath);
      }

      // Note indicator dot at outer edge of wedge
      if (state.notes[d.key]) {
        const notePt = polar(R_DAY_OUT - 6, aMid);
        daysGroup.appendChild(el('circle', {
          cx: notePt.x.toFixed(2),
          cy: notePt.y.toFixed(2),
          r: '1.7',
          class: isPassed ? 'day-note-dot is-on-dark' : 'day-note-dot',
        }));
      }

      // Radial tick hairline between days
      const t1 = polar(R_DAY_IN, a0);
      const t2 = polar(R_DAY_OUT, a0);
      daysGroup.appendChild(el('line', {
        x1: t1.x.toFixed(2),
        y1: t1.y.toFixed(2),
        x2: t2.x.toFixed(2),
        y2: t2.y.toFixed(2),
        class: d.day === 1
          ? 'wheel-hairline-strong'
          : isPassed
            ? 'wheel-tick-on-dark'
            : 'wheel-tick-thin',
      }));

      // Outer day number (01..31) rotated tangentially like Image 2
      const numPos = polar(R_NUM_RING, aMid);
      const flip = aMid > 180;
      const numRot = flip ? aMid + 90 : aMid - 90;
      numsGroup.appendChild(el('text', {
        x: numPos.x.toFixed(2),
        y: numPos.y.toFixed(2),
        transform: `rotate(${numRot.toFixed(2)}, ${numPos.x.toFixed(2)}, ${numPos.y.toFixed(2)})`,
        class: `day-num-label ${d.day === 1 ? 'is-first' : ''}`,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      }, String(d.day).padStart(2, '0')));

      // Week number marker (each Monday or Jan 1)
      if (d.weekday === 1 || idx === 0) {
        if (d.isoWeek !== lastIsoWeek) {
          lastIsoWeek = d.isoWeek;
          const wPos = polar(282, aMid + step * 2.5);
          const wFlip = aMid > 90 && aMid < 270;
          const wRot = wFlip ? aMid + 180 : aMid;
          weeksGroup.appendChild(el('text', {
            x: wPos.x.toFixed(2),
            y: wPos.y.toFixed(2),
            transform: `rotate(${wRot.toFixed(2)}, ${wPos.x.toFixed(2)}, ${wPos.y.toFixed(2)})`,
            class: 'week-num-label',
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
          }, String(d.isoWeek)));

          // Week divider into week ring
          const wp1 = polar(R_MONTH_OUT, a0);
          const wp2 = polar(R_WEEK_OUT, a0);
          weeksGroup.appendChild(el('line', {
            x1: wp1.x.toFixed(2),
            y1: wp1.y.toFixed(2),
            x2: wp2.x.toFixed(2),
            y2: wp2.y.toFixed(2),
            class: 'wheel-tick-thin',
          }));
        }
      }

      // Outer celestial moon-phase dots (on New Moon, First Quarter, Full Moon, Last Quarter transitions)
      if (idx % 7 === 0) {
        const mPos = polar(R_CELESTIAL, aMid);
        const p = d.moon.phase;
        if (p < 0.12 || p >= 0.88) {
          celestialGroup.appendChild(el('circle', { cx: mPos.x.toFixed(2), cy: mPos.y.toFixed(2), r: '3.2', class: 'moon-dot-dark' }));
        } else if (p >= 0.38 && p <= 0.62) {
          celestialGroup.appendChild(el('circle', { cx: mPos.x.toFixed(2), cy: mPos.y.toFixed(2), r: '3.2', class: 'moon-dot-hollow' }));
        } else {
          celestialGroup.appendChild(el('circle', { cx: mPos.x.toFixed(2), cy: mPos.y.toFixed(2), r: '2.1', class: 'moon-dot-half' }));
        }
      }

      // Solstice / Equinox outer triangle marker (like Image 2)
      if (d.astro) {
        const tip = polar(R_DAY_OUT + 28, aMid);
        const b1 = polar(R_DAY_OUT + 37, aMid - 0.85);
        const b2 = polar(R_DAY_OUT + 37, aMid + 0.85);
        celestialGroup.appendChild(el('polygon', {
          points: `${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${b1.x.toFixed(1)},${b1.y.toFixed(1)} ${b2.x.toFixed(1)},${b2.y.toFixed(1)}`,
          class: 'astro-triangle',
        }));
      }
    });

    svg.appendChild(weeksGroup);
    svg.appendChild(daysGroup);
    svg.appendChild(numsGroup);
    svg.appendChild(celestialGroup);

    // ------------------------------------------------------------------
    // 4. SELECTED / TODAY BRACKET (Signature rectangle bracket from Image 2)
    // ------------------------------------------------------------------
    const bracketGroup = el('g', { class: 'selected-bracket-group' });
    const selDay = days.find(d => d.key === selectedKey);
    if (selDay) {
      const a0 = selDay.dayOfYear * step - 0.35;
      const a1 = (selDay.dayOfYear + 1) * step + 0.35;
      bracketGroup.appendChild(el('path', {
        d: ringSectorPath(R_MONTH_OUT + 2, R_DAY_OUT + 20, a0, a1),
        class: 'selected-bracket',
      }));
    }
    svg.appendChild(bracketGroup);

    // ------------------------------------------------------------------
    // 5. ROTATING ASTROLABE POINTER NEEDLE + CENTER YEAR MEDALLION
    // ------------------------------------------------------------------
    const pointerGroup = el('g', {
      class: 'astrolabe-needle',
      transform: `rotate(${selectedAngleMid.toFixed(2)}, ${CX}, ${CY})`,
    });
    pointerGroup.appendChild(el('line', {
      x1: CX,
      y1: CY - R_CENTER - 2,
      x2: CX,
      y2: CY - R_DAY_IN + 4,
      class: 'needle-line',
    }));
    pointerGroup.appendChild(el('circle', {
      cx: CX,
      cy: CY - R_INNER_ORBIT,
      r: '3',
      class: 'needle-dot',
    }));
    svg.appendChild(pointerGroup);

    const centerGroup = el('g', { class: 'wheel-center' });
    centerGroup.appendChild(el('circle', {
      cx: CX,
      cy: CY,
      r: R_CENTER,
      class: 'center-disc',
    }));
    centerGroup.appendChild(el('circle', {
      cx: CX,
      cy: CY,
      r: R_CENTER - 5,
      class: 'center-inner-ring',
    }));
    centerGroup.appendChild(el('text', {
      x: CX,
      y: CY + 1,
      class: 'center-year-text',
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    }, String(year)));
    svg.appendChild(centerGroup);
  }

  return { render };
})();
