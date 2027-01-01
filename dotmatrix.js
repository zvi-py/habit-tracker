/* ==========================================================================
   ORBIT — Pin-2 Inspired Animated Dot-Matrix Micro-Widgets
   ========================================================================== */

window.OrbitDotMatrix = (() => {
  const COLS = 20;
  const ROWS = 9;

  let metrics = {
    todayRatio: 0,
    streak: 0,
    yearRatio: 0,
    moonPhase: 0.15,
    doneCount: 0,
    missedCount: 0,
    linkedHabitName: 'All habits',
  };

  let rippleUntil = 0;
  const startTime = performance.now();
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function triggerRipple() {
    rippleUntil = performance.now() + 750;
  }

  function updateMetrics(next) {
    metrics = { ...metrics, ...next };
  }

  function getWidgetColors(widgetEl) {
    const styles = getComputedStyle(widgetEl);
    return {
      dotOn: styles.getPropertyValue('--dm-dot-on').trim() || '#161614',
      dotDim: styles.getPropertyValue('--dm-dot-dim').trim() || 'rgba(22,22,20,0.12)',
    };
  }

  function computeIntensity(kind, c, r, tSec) {
    const cy = (ROWS - 1) / 2;

    if (kind === 'today') {
      const ratio = metrics.todayRatio;
      const dx = c - 4.5;
      const dy = (ROWS - 1 - r);
      const sway = Math.sin(tSec * 3.4 + r * 0.7) * 0.55;
      const maxH = 2 + ratio * 6.5;
      const width = Math.max(0.6, (1 - dy / (maxH + 0.5)) * 2.4);
      const inFlame = dy <= maxH && Math.abs(dx - sway * (dy / 6)) <= width;

      let inBar = false;
      if (c >= 10 && c <= 18 && c % 2 === 0) {
        const barIdx = (c - 10) / 2;
        const threshold = (barIdx + 1) / 5;
        const barH = ratio >= threshold ? 4 + ((barIdx * 3) % 4) : 1;
        const shimmer = ratio >= threshold ? Math.round(Math.sin(tSec * 3 + barIdx) * 0.5) : 0;
        inBar = dy <= Math.max(1, barH + shimmer);
      }
      return inFlame || inBar ? 1 : 0;
    }

    if (kind === 'streak') {
      const streakNorm = Math.min(1, metrics.streak / 14);
      const activeCols = Math.max(2, Math.round(streakNorm * (COLS - 2)));
      const wave = Math.sin(tSec * 2.8 - c * 0.45);
      const h = c < activeCols
        ? 2 + Math.round(((c / COLS) * 5.2) + wave * 0.9)
        : 0;
      const fromBottom = ROWS - 1 - r;
      if (c % 2 === 0 && fromBottom <= h && h > 0) return 1;
      const runner = Math.floor((tSec * 6) % COLS);
      if (c === runner && r === 1) return 0.85;
      return 0;
    }

    if (kind === 'year') {
      const fillCols = Math.round(metrics.yearRatio * 14);
      const isFrame =
        ((r === 1 || r === 7) && c >= 2 && c <= 16) ||
        (c === 2 && r >= 1 && r <= 7) ||
        (c === 16 && r >= 1 && r <= 7) ||
        (c === 17 && r >= 3 && r <= 5);
      if (isFrame) return 0.95;

      if (c >= 4 && c <= 14 && r >= 3 && r <= 5) {
        const idx = c - 3;
        const pulse = Math.sin(tSec * 3.5 - c * 0.5) > 0.3 ? 1 : 0.75;
        if (idx <= Math.max(1, Math.round((fillCols / 14) * 11))) return pulse;
      }
      return 0;
    }

    if (kind === 'moon') {
      const mx = 6;
      const my = cy;
      const rad = 3.6;
      const dx = c - mx;
      const dy = r - my;
      const dist = Math.hypot(dx, dy);

      if (dist <= rad) {
        const p = metrics.moonPhase;
        const illum = Math.cos(p * Math.PI * 2);
        const termX = dx / Math.sqrt(Math.max(0.01, rad * rad - dy * dy));
        if (p < 0.5) return termX > illum ? 1 : 0.18;
        return termX < -illum ? 1 : 0.18;
      }

      const stars = [[13, 2, 0.0], [16, 4, 1.7], [14, 6, 3.1], [18, 2, 4.4]];
      for (const [sc, sr, phase] of stars) {
        if (c === sc && r === sr) {
          return 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tSec * 2.2 + phase));
        }
      }
      return 0;
    }

    return 0;
  }

  function drawAll(now) {
    const tSec = reducedMotion ? 1.5 : (now - startTime) / 1000;
    const mountProgress = reducedMotion ? 1 : Math.min(1, (now - startTime) / 680);
    const inRipple = !reducedMotion && now < rippleUntil;
    const rippleAge = inRipple ? (750 - (rippleUntil - now)) / 750 : 0;

    document.querySelectorAll('.dm-widget').forEach((widget, wIdx) => {
      const canvas = widget.querySelector('.dm-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const kind = widget.dataset.widget;
      const { dotOn, dotDim } = getWidgetColors(widget);

      const padX = 4;
      const padY = 4;
      const cellW = (rect.width - padX * 2) / COLS;
      const cellH = (rect.height - padY * 2) / ROWS;
      const dotR = Math.min(cellW, cellH) * 0.32;

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = padX + (c + 0.5) * cellW;
          const y = padY + (r + 0.5) * cellH;

          const sweepPos = (c / COLS) * 0.72 + (wIdx * 0.08);
          const visible = mountProgress >= sweepPos;
          let intensity = visible ? computeIntensity(kind, c, r, tSec) : 0;

          if (inRipple) {
            const waveX = rippleAge * (COLS + 4);
            const dist = Math.abs(c - waveX);
            if (dist < 2.2) intensity = Math.max(intensity, 0.85 * (1 - dist / 2.2));
          }

          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          if (intensity > 0.15) {
            ctx.fillStyle = dotOn;
            ctx.globalAlpha = Math.min(1, intensity);
          } else {
            ctx.fillStyle = dotDim;
            ctx.globalAlpha = 1;
          }
          ctx.fill();
        }
      }

      ctx.restore();
    });

    if (!reducedMotion) {
      requestAnimationFrame(drawAll);
    }
  }

  /**
   * Renders a 15x4 (60-day) colored dot-matrix grid for an individual habit card:
   * - Done days: bright solid square/circle dot
   * - Missed days: hollow ring / cross dot so missed days stand out clearly
   * - Future days: subtle dot
   */
  function drawHabitCardCanvas(canvas, slots, colors) {
    if (!canvas) return;
    const cols = 15;
    const rows = 4;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 168;
    const h = canvas.clientHeight || 48;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const cellW = w / cols;
    const cellH = h / rows;
    const rDot = Math.min(cellW, cellH) * 0.31;

    for (let idx = 0; idx < cols * rows; idx++) {
      const col = Math.floor(idx / rows);
      const row = idx % rows;
      const x = (col + 0.5) * cellW;
      const y = (row + 0.5) * cellH;
      const status = slots[idx] || 'future';

      if (status === 'done') {
        ctx.beginPath();
        ctx.arc(x, y, rDot, 0, Math.PI * 2);
        ctx.fillStyle = colors.dotOn;
        ctx.fill();
      } else if (status === 'missed') {
        // Hollow ring + tiny diagonal slash for missed days
        ctx.beginPath();
        ctx.arc(x, y, rDot * 0.9, 0, Math.PI * 2);
        ctx.strokeStyle = colors.dotMiss;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      } else if (status === 'today') {
        ctx.beginPath();
        ctx.arc(x, y, rDot * 0.95, 0, Math.PI * 2);
        ctx.strokeStyle = colors.dotOn;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, rDot * 0.68, 0, Math.PI * 2);
        ctx.fillStyle = colors.dotFuture;
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function start() {
    requestAnimationFrame(drawAll);
  }

  return {
    start,
    updateMetrics,
    triggerRipple,
    drawHabitCardCanvas,
  };
})();
