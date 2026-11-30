/* Interactive thesis explainer: heat & Joule heating in a SiC power module wirebond.
   All steady-state numbers come from the thesis FEA tables (ANSYS 2023 R2).
   Transient curve shapes are smooth fits to the thesis plots, for illustration. */
(() => {
  const root = document.querySelector('.twin');
  if (!root) return;

  /* ---------- Thesis data ---------- */
  // thermal-only: 500 W in die, wire carries no current
  const THERMAL = {
    1: { 0.25: [328.50, 324.33], 0.30: [328.08, 323.11], 0.50: [326.06, 316.61], 1.00: [320.82, 298.96] },
    2: { 0.30: [326.65, 320.69], 0.50: [322.93, 310.77] }
  };
  // coupled electro-thermal: 500 W in die + 100 A through the wire(s) -> [chip, wire, P_joule]
  const COUPLED = {
    1: { 0.25: [359.17, 561.87, 25.27], 0.30: [340.98, 398.19, 18.05], 0.50: [328.27, 323.57, 8.47] },
    2: { 0.30: [327.96, 323.93, 2.01], 0.50: [324.24, 313.71, 0.97] }
  };
  const BASE = 25, PDIE = 500, TMAX = 565;
  const LOG0 = -6, LOG1 = Math.log10(60);

  const state = { mode: 'thermal', d: 0.30, n: 1, u: 0, playing: false };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const get = (mode, d, n) => {
    if (mode === 'thermal') { const r = THERMAL[n] && THERMAL[n][d]; return r && { chip: r[0], wire: r[1], P: 0 }; }
    const r = COUPLED[n] && COUPLED[n][d]; return r && { chip: r[0], wire: r[1], P: r[2] };
  };

  /* ---------- Transient model (logistic in log-time, fitted to thesis plots) ---------- */
  const sig = x => 1 / (1 + Math.exp(-x));
  function tempsAt(lt) {
    const s = get(state.mode, state.d, state.n);
    if (state.mode === 'thermal') {
      // power switched OFF at t=0, module cools from steady state toward the 25 °C heatsink
      const shift = state.d >= 1 ? 0.25 : state.d >= 0.5 ? 0.06 : 0;
      const fc = 1 - sig((lt - (-2.1 + shift)) / 0.28);
      const fw = 1 - sig((lt - (-1.98 + shift)) / 0.3);
      return { chip: BASE + (s.chip - BASE) * fc, wire: BASE + (s.wire - BASE) * fw, s };
    }
    // power + current switched ON at t=0, module heats from 25 °C
    const fc = sig((lt + 2.0) / 0.38);
    const fw = sig((lt + 1.9) / 0.36);
    return { chip: BASE + (s.chip - BASE) * fc, wire: BASE + (s.wire - BASE) * fw, s };
  }

  /* ---------- Colour map (ANSYS-style rainbow) ---------- */
  const STOPS = [[0, [29, 78, 216]], [.2, [6, 182, 212]], [.4, [34, 197, 94]], [.6, [250, 204, 21]], [.8, [249, 115, 22]], [1, [220, 38, 38]]];
  function cmap(T) {
    const x = Math.min(1, Math.max(0, (T - BASE) / (TMAX - BASE)));
    for (let i = 1; i < STOPS.length; i++) {
      if (x <= STOPS[i][0]) {
        const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], k = (x - a) / (b - a);
        return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * k)).join(',')})`;
      }
    }
    return 'rgb(220,38,38)';
  }

  /* ---------- DOM ---------- */
  const $ = s => root.querySelector(s);
  const svg = $('.twin-stack');
  const NS = 'http://www.w3.org/2000/svg';
  const layer = n => svg.querySelector(`[data-layer="${n}"]`);
  const wireStops = svg.querySelectorAll('#tw-wire-grad stop');
  const wireGlow = $('.tw-glow');
  const electrons = svg.querySelectorAll('.tw-electrons');
  const wireShapes = svg.querySelectorAll('.tw-wire-body');
  const backflow = $('.tw-backflow');
  const tagChip = $('.tw-tag-chip'), tagWire = $('.tw-tag-wire');
  const chart = $('.twin-chart');
  const out = k => $(`[data-out="${k}"]`);
  const narr = $('.twin-narr');
  const scrub = $('.twin-scrub');
  const playBtn = $('.twin-play');

  /* ---------- Chart ---------- */
  const CX0 = 50, CX1 = 404, CY0 = 18, CY1 = 214, YMAX = 600;
  const cx = lt => CX0 + (lt - LOG0) / (LOG1 - LOG0) * (CX1 - CX0);
  const cy = T => CY1 - T / YMAX * (CY1 - CY0);
  function curvePath(key, upto = 1) {
    let d = '';
    const N = 140;
    for (let i = 0; i <= N * upto; i++) {
      const lt = LOG0 + (LOG1 - LOG0) * i / N;
      const T = tempsAt(lt)[key];
      d += (i ? 'L' : 'M') + cx(lt).toFixed(1) + ' ' + cy(T).toFixed(1);
    }
    return d;
  }
  // static grid
  (function grid() {
    const g = chart.querySelector('.tw-grid');
    let h = '';
    for (let e = -6; e <= 1; e++) {
      const x = cx(e);
      h += `<line x1="${x}" y1="${CY0}" x2="${x}" y2="${CY1}"/>`;
      const lab = e === 0 ? '1 s' : e === -3 ? '1 ms' : e === -6 ? '1 µs' : e === 1 ? '10 s' : '';
      if (lab) h += `<text x="${x}" y="${CY1 + 16}" text-anchor="middle">${lab}</text>`;
    }
    for (let T = 0; T <= YMAX; T += 100) {
      h += `<line x1="${CX0}" y1="${cy(T)}" x2="${CX1}" y2="${cy(T)}"/>`;
      h += `<text x="${CX0 - 8}" y="${cy(T) + 3.5}" text-anchor="end">${T}</text>`;
    }
    h += `<text x="${CX0 - 36}" y="${(CY0 + CY1) / 2}" text-anchor="middle" transform="rotate(-90 ${CX0 - 36} ${(CY0 + CY1) / 2})">°C</text>`;
    g.innerHTML = h;
  })();

  /* ---------- Particles ---------- */
  const pLayer = svg.querySelector('.tw-particles');
  const parts = [];
  for (let i = 0; i < 46; i++) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', 2.4); c.setAttribute('opacity', 0);
    pLayer.appendChild(c);
    parts.push({ el: c, alive: false });
  }
  // down path: die -> sinter -> AMB -> heatsink, spreading sideways
  // wire path: along the wire from bond foot on chip to substrate pad (or reversed)
  function spawn(p, kind) {
    p.alive = true; p.kind = kind; p.k = 0;
    if (kind === 'down') { p.x0 = 205 + Math.random() * 90; p.spread = (p.x0 - 250) * (1.6 + Math.random() * 1.6); p.speed = .55 + Math.random() * .35; }
    else { p.speed = .45 + Math.random() * .25; p.off = (Math.random() - .5) * 8; }
  }
  const WIRE_PTS = [[246, 158], [462, 158], [466, 220]];
  function along(k) {
    // piecewise linear along wire centreline
    const L1 = 216, L2 = 62, L = L1 + L2, s = k * L;
    if (s < L1) return [WIRE_PTS[0][0] + s, WIRE_PTS[0][1]];
    return [WIRE_PTS[1][0] + 4 * (s - L1) / L2, WIRE_PTS[1][1] + (s - L1)];
  }
  let acc = 0, accW = 0;
  function stepParticles(dt, temps, playingNow) {
    // heat flow strength
    const downRate = state.mode === 'coupled' ? 26 : (temps.chip - BASE) / 303 * 26;
    const wireRate = Math.max(0, (Math.abs(temps.chip - temps.wire) / 30)) * 4 + (state.mode === 'coupled' ? temps.s.P / 3 : 0);
    const reverse = temps.wire > temps.chip + 2;
    if (!reduce && (playingNow || state.u > 0 || state.mode === 'thermal')) {
      acc += dt * downRate; accW += dt * Math.min(wireRate, 9);
    }
    for (const p of parts) {
      if (!p.alive) {
        if (acc >= 1) { spawn(p, 'down'); acc -= 1; }
        else if (accW >= 1) { spawn(p, reverse ? 'back' : 'wire'); accW -= 1; }
        else continue;
      }
      p.k += dt * p.speed;
      if (p.k >= 1) { p.alive = false; p.el.setAttribute('opacity', 0); continue; }
      let x, y;
      if (p.kind === 'down') { const e = p.k * p.k; x = p.x0 + p.spread * e; y = 196 + p.k * 134; }
      else if (p.kind === 'wire') { [x, y] = along(p.k); y += p.off * .4; }
      else { // backflow: from wire mid toward the chip pad, then down into the die
        const k = p.k;
        if (k < .7) { x = 380 - (380 - 252) * (k / .7); y = 158 + p.off * .4; }
        else { x = 252; y = 158 + (k - .7) / .3 * 38; }
      }
      p.el.setAttribute('cx', x.toFixed(1)); p.el.setAttribute('cy', y.toFixed(1));
      p.el.setAttribute('opacity', (Math.sin(p.k * Math.PI) * .95).toFixed(2));
      p.el.setAttribute('class', p.kind === 'back' ? 'tw-p back' : 'tw-p');
    }
  }

  /* ---------- Render ---------- */
  const fmtT = lt => {
    const t = Math.pow(10, lt);
    if (t < 1e-3) return (t * 1e6).toFixed(t < 1e-5 ? 1 : 0) + ' µs';
    if (t < 1) return (t * 1e3).toFixed(t < 1e-2 ? 1 : 0) + ' ms';
    return t.toFixed(t < 10 ? 1 : 0) + ' s';
  };

  let curvesDirty = true;
  function render() {
    const lt = LOG0 + (LOG1 - LOG0) * state.u;
    const T = tempsAt(lt);
    const s = T.s;
    // stack colours: heatsink fixed at 25 °C (boundary condition), others interpolate
    const chip = T.chip, wire = T.wire;
    layer('die').setAttribute('fill', cmap(chip));
    layer('pad').setAttribute('fill', cmap(chip * .55 + wire * .45));
    layer('sinter').setAttribute('fill', cmap(BASE + (chip - BASE) * .93));
    layer('cuTop').setAttribute('fill', cmap(BASE + (chip - BASE) * .42));
    layer('cuPad').setAttribute('fill', cmap(BASE + (chip - BASE) * .18 + (state.mode === 'coupled' ? 4 : 0)));
    layer('ceramic').setAttribute('fill', cmap(BASE + (chip - BASE) * .24));
    layer('cuBot').setAttribute('fill', cmap(BASE + (chip - BASE) * .09));
    layer('sink').setAttribute('fill', cmap(BASE + (chip - BASE) * .02));
    svg.querySelector('.tw-hotspot').setAttribute('opacity', ((chip - BASE) / 330 * .9).toFixed(2));
    // wire gradient: chip end tied to chip, peak in the middle when Joule heating, cold substrate end
    const footT = BASE + (chip - BASE) * .12 + (wire - BASE) * .05;
    if (state.mode === 'coupled') {
      wireStops[0].setAttribute('stop-color', cmap(chip * .9 + wire * .1));
      wireStops[1].setAttribute('stop-color', cmap(wire));
      wireStops[2].setAttribute('stop-color', cmap(wire * .96));
      wireStops[3].setAttribute('stop-color', cmap(wire * .55 + footT * .45));
      wireStops[4].setAttribute('stop-color', cmap(footT));
    } else {
      wireStops[0].setAttribute('stop-color', cmap(wire));
      wireStops[1].setAttribute('stop-color', cmap(wire * .97));
      wireStops[2].setAttribute('stop-color', cmap(BASE + (wire - BASE) * .78));
      wireStops[3].setAttribute('stop-color', cmap(BASE + (wire - BASE) * .45));
      wireStops[4].setAttribute('stop-color', cmap(footT));
    }
    // wire thickness & count
    const th = 6 + state.d * 16;
    wireShapes.forEach((w, i) => {
      const show = i < state.n;
      w.style.display = show ? '' : 'none';
      const yo = state.n === 2 ? (i ? 7 : -7) : 0;
      w.setAttribute('transform', `translate(0 ${yo})`);
      w.querySelector('.tw-bar').setAttribute('y', 167 - th);
      w.querySelector('.tw-bar').setAttribute('height', th);
      w.querySelector('.tw-foot').setAttribute('y', 167 - th);
      w.querySelector('.tw-foot').setAttribute('height', 57 + th);
    });
    // glow & electrons
    const heatUp = state.mode === 'coupled' ? (wire - BASE) / (s.wire - BASE || 1) : 0;
    wireGlow.style.opacity = (state.mode === 'coupled' ? Math.min(1, s.P / 22) * heatUp : 0).toFixed(2);
    electrons.forEach((e, i) => { e.style.display = state.mode === 'coupled' && i < state.n ? '' : 'none'; e.setAttribute('transform', `translate(0 ${state.n === 2 ? (i ? 7 : -7) : 0}) translate(0 ${-th / 2 + 2})`); });
    backflow.style.opacity = wire > chip + 2 ? 1 : 0;
    // tags
    tagChip.querySelector('text').textContent = `${chip.toFixed(0)} °C`;
    tagWire.querySelector('text').textContent = `${wire.toFixed(0)} °C`;
    tagChip.querySelector('rect').setAttribute('fill', cmap(chip));
    tagWire.querySelector('rect').setAttribute('fill', cmap(wire));
    // readouts
    out('t').textContent = fmtT(lt);
    out('chip').textContent = chip.toFixed(1) + ' °C';
    out('wire').textContent = wire.toFixed(1) + ' °C';
    out('p').textContent = s.P ? s.P.toFixed(2) + ' W' : '0 W';
    out('j').textContent = state.mode === 'coupled' ? (100 / state.n / (state.d * state.d)).toFixed(0) + ' A/mm²' : '—';
    out('rth').textContent = ((s.chip - BASE) / (PDIE + s.P)).toFixed(4) + ' K/W';
    out('phase').textContent = state.mode === 'thermal' ? 'Cool-down after 500 W switched off' : 'Heat-up: 500 W chip + 100 A wire current';
    // chart
    if (curvesDirty) {
      chart.querySelector('.tw-c-chip-ghost').setAttribute('d', curvePath('chip'));
      chart.querySelector('.tw-c-wire-ghost').setAttribute('d', curvePath('wire'));
      const ref = get('thermal', state.d, state.n) || get('thermal', 0.30, 1);
      const refLine = chart.querySelector('.tw-ref');
      refLine.style.display = state.mode === 'coupled' ? '' : 'none';
      refLine.setAttribute('y1', cy(ref.chip)); refLine.setAttribute('y2', cy(ref.chip));
      chart.querySelector('.tw-ref-lab').setAttribute('y', cy(ref.chip) + 13);
      chart.querySelector('.tw-ref-lab').style.display = state.mode === 'coupled' ? '' : 'none';
      curvesDirty = false;
    }
    chart.querySelector('.tw-c-chip').setAttribute('d', curvePath('chip', state.u));
    chart.querySelector('.tw-c-wire').setAttribute('d', curvePath('wire', state.u));
    const px = cx(lt);
    chart.querySelector('.tw-head').setAttribute('x1', px);
    chart.querySelector('.tw-head').setAttribute('x2', px);
    chart.querySelector('.tw-dot-chip').setAttribute('cx', px); chart.querySelector('.tw-dot-chip').setAttribute('cy', cy(chip));
    chart.querySelector('.tw-dot-wire').setAttribute('cx', px); chart.querySelector('.tw-dot-wire').setAttribute('cy', cy(wire));
    scrub.value = Math.round(state.u * 1000);
    scrub.setAttribute('aria-valuetext', fmtT(lt));
    return T;
  }

  /* ---------- Controls ---------- */
  const segs = root.querySelectorAll('[data-set]');
  function syncControls() {
    segs.forEach(b => {
      const [k, v] = [b.dataset.set, b.dataset.val];
      const val = k === 'mode' ? v : parseFloat(v);
      b.setAttribute('aria-pressed', String(state[k] === val));
      // availability: only combos simulated in the thesis
      let ok = true;
      if (k === 'd') ok = !!get(state.mode, val, state.n);
      if (k === 'n') ok = !!get(state.mode, state.d, val);
      if (k === 'mode') ok = !!get(val, state.d, state.n);
      b.disabled = !ok;
      b.title = ok ? '' : 'Not simulated in the thesis';
    });
  }
  function setState(patch, opts = {}) {
    Object.assign(state, patch);
    // fall back to a valid combination
    if (!get(state.mode, state.d, state.n)) {
      if (get(state.mode, state.d, 1)) state.n = 1;
      else state.d = state.n === 2 ? 0.30 : 0.30;
    }
    curvesDirty = true;
    syncControls();
    if (!opts.keepTime) state.u = 0;
    render();
  }
  segs.forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.set, v = b.dataset.val;
    root.querySelectorAll('.twin-chapter').forEach(c => c.setAttribute('aria-pressed', 'false'));
    narr.innerHTML = '';
    setState({ [k]: k === 'mode' ? v : parseFloat(v) });
    play();
  }));
  scrub.addEventListener('input', () => { pause(); state.u = scrub.value / 1000; render(); });

  /* ---------- Chapters (guided story) ---------- */
  const chapters = root.querySelectorAll('.twin-chapter');
  chapters.forEach(c => c.addEventListener('click', () => {
    chapters.forEach(x => x.setAttribute('aria-pressed', String(x === c)));
    const cfg = JSON.parse(c.dataset.cfg);
    setState({ mode: cfg.mode, d: cfg.d, n: cfg.n });
    narr.innerHTML = c.querySelector('template').innerHTML;
    if (cfg.hold) { pause(); state.u = cfg.hold; render(); } else play();
  }));

  /* ---------- Loop ---------- */
  const DURATION = 7; // seconds for the full 1 µs → 60 s sweep
  let last = 0, raf = 0, visible = false;
  function play() {
    if (reduce) { state.u = 1; state.playing = false; render(); updatePlay(); return; }
    if (state.u >= 1) state.u = 0;
    state.playing = true; updatePlay();
  }
  function pause() { state.playing = false; updatePlay(); }
  function updatePlay() {
    playBtn.setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
    playBtn.classList.toggle('is-playing', state.playing);
  }
  playBtn.addEventListener('click', () => state.playing ? pause() : play());

  function tick(now) {
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    if (state.playing) {
      state.u = Math.min(1, state.u + dt / DURATION);
      if (state.u >= 1) pause();
    }
    const T = render();
    stepParticles(dt, T, state.playing);
    raf = visible ? requestAnimationFrame(tick) : 0;
  }
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !raf) { last = 0; raf = requestAnimationFrame(tick); }
  }, { threshold: .05 }).observe(root);

  // initial: chapter 1
  syncControls();
  chapters[0].click();
})();
