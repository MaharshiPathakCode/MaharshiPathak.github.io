/* Interactive elements for case study pages */

/* ---------- Pipeline explorer ---------- */
document.querySelectorAll('.pipeline').forEach(root => {
  const steps = [...root.querySelectorAll('.pipe-step')];
  const panels = [...root.querySelectorAll('.pipe-content')];
  const out = root.querySelector('.pipe-panel');
  const bar = root.querySelector('.pipe-progress i');
  function select(i) {
    steps.forEach((s, j) => { s.setAttribute('aria-selected', i === j); s.tabIndex = i === j ? 0 : -1; });
    out.innerHTML = panels[i].innerHTML;
    if (bar) bar.style.width = ((i + 1) / steps.length * 100) + '%';
  }
  steps.forEach((s, i) => {
    s.addEventListener('click', () => select(i));
    s.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + steps.length) % steps.length;
      steps[n].focus(); select(n);
    });
  });
  select(0);
});

/* ---------- Interactive blueprint ---------- */
document.querySelectorAll('.bp-fig').forEach(fig => {
  const parts = fig.querySelectorAll('.bp-part');
  const legend = fig.parentElement.querySelector('.bp-legend');
  const info = fig.parentElement.querySelector('.bp-info');
  const defaultInfo = info ? info.textContent : '';
  const buttons = legend ? [...legend.querySelectorAll('button')] : [];
  let current = null;

  function select(name) {
    current = current === name ? null : name;
    fig.classList.toggle('focus', !!current);
    parts.forEach(p => p.classList.toggle('on', p.dataset.part === current));
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.part === current));
    const btn = buttons.find(b => b.dataset.part === current);
    if (info) info.textContent = btn ? btn.dataset.desc : defaultInfo;
  }
  buttons.forEach(b => b.addEventListener('click', () => select(b.dataset.part)));
  parts.forEach(p => p.addEventListener('click', () => select(p.dataset.part)));

  // start wire/heat animations when the drawing scrolls into view
  const io = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) { fig.classList.remove('bp-wait'); io.disconnect(); }
  }, { threshold: 0.35 });
  io.observe(fig);
});

/* ---------- Before / after compare ---------- */
document.querySelectorAll('.compare').forEach(c => {
  const input = c.querySelector('input');
  const set = v => c.style.setProperty('--pos', v + '%');
  input.addEventListener('input', () => set(input.value));
  set(input.value);
});

/* ---------- Simplified sun model (Ingolstadt, 48.77° N) ---------- */
(function sun() {
  const root = document.querySelector('.sun-widget');
  if (!root) return;
  const LAT = 48.77 * Math.PI / 180;
  const day = root.querySelector('#sun-day'), hour = root.querySelector('#sun-hour');
  const dayOut = root.querySelector('#sun-day-out'), hourOut = root.querySelector('#sun-hour-out');
  const svg = root.querySelector('.sun-sky');
  const path = svg.querySelector('.sun-path'), dot = svg.querySelector('.sun-dot'), ray = svg.querySelector('.sun-ray');
  const cells = [...root.querySelectorAll('.matrix i')];
  const COLS = 9, ROWS = 5;
  const elOut = root.querySelector('#r-el'), azOut = root.querySelector('#r-az'), riskOut = root.querySelector('#r-risk');
  const W = 400, H = 220, HORIZON = 154;

  function position(n, h) {
    const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + n) / 365);
    const ha = (h - 12) * 15 * Math.PI / 180;
    const sinEl = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(ha);
    const el = Math.asin(sinEl);
    let az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(LAT) - Math.tan(decl) * Math.cos(LAT));
    az = az * 180 / Math.PI + 180; // degrees from north, clockwise
    return { el: el * 180 / Math.PI, az };
  }
  const x = az => 20 + (az - 40) / 280 * (W - 40);
  const y = el => HORIZON - el / 70 * (HORIZON - 14);
  const dateLabel = n => new Date(2026, 0, n).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const fmt = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

  function render() {
    const n = +day.value, h = +hour.value;
    dayOut.textContent = dateLabel(n); hourOut.textContent = fmt(h);
    let d = '';
    for (let t = 3; t <= 21; t += 0.1) {
      const p = position(n, t);
      if (p.el < 0) continue;
      d += (d ? 'L' : 'M') + x(p.az).toFixed(1) + ' ' + y(p.el).toFixed(1);
    }
    path.setAttribute('d', d);
    const p = position(n, h), up = p.el > 0;
    dot.setAttribute('cx', x(p.az)); dot.setAttribute('cy', y(Math.max(p.el, -4)));
    dot.style.opacity = up ? 1 : .25;
    ray.setAttribute('x1', x(p.az)); ray.setAttribute('y1', y(Math.max(p.el, 0)));
    ray.style.opacity = up ? .6 : 0;

    // LED matrix: column = azimuth, row = elevation
    cells.forEach(c => c.className = '');
    if (up) {
      const col = Math.max(0, Math.min(COLS - 1, Math.round((p.az - 60) / 240 * (COLS - 1))));
      const row = Math.max(0, Math.min(ROWS - 1, ROWS - 1 - Math.round(p.el / 60 * (ROWS - 1))));
      cells.forEach((c, i) => {
        const cx = i % COLS, cy = Math.floor(i / COLS);
        if (cx === col && cy === row) c.className = 'on';
        else if (Math.abs(cx - col) <= 1 && Math.abs(cy - row) <= 1) c.className = 'halo';
      });
    }
    elOut.textContent = up ? p.el.toFixed(1) + '°' : 'below';
    azOut.textContent = p.az.toFixed(0) + '°';
    let risk = 'None', cls = 'risk-low';
    if (up && p.el < 15) { risk = 'High'; cls = 'risk-high'; }
    else if (up && p.el < 30) { risk = 'Medium'; cls = 'risk-mid'; }
    else if (up) { risk = 'Low'; }
    riskOut.textContent = risk; riskOut.className = cls;
  }
  day.addEventListener('input', render); hour.addEventListener('input', render);
  render();
})();
