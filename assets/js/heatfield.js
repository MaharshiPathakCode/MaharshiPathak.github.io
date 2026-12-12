/*
 * Hero heat field: a real 2D transient heat-conduction solve running in the browser.
 * Explicit finite differences on a coarse grid (5-point Laplacian, Newton cooling to ambient).
 * Three "dies" switch like a PWM inverter leg; the visitor's pointer is a fourth heat source.
 * The canvas is the coarse field scaled up with smoothing, coloured with the site's result ramp.
 */
(function () {
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'heatfield';
  canvas.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);
  hero.classList.add('has-heatfield');
  const ctx = canvas.getContext('2d');

  const readout = document.querySelector('[data-heat-readout]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // grid
  let W = 160, H = 90;
  let T, Tn, img, off, octx;
  const R = 0.22;        // alpha*dt/dx^2, stable below 0.25
  const COOL = 0.0035;   // convective loss per substep
  const SUB = 4;         // substeps per frame

  // colour ramp: cold is transparent, hot is the site's result scale
  const stops = [
    [0.00, [0, 101, 255, 0]],
    [0.18, [0, 101, 255, 70]],
    [0.40, [0, 152, 255, 120]],
    [0.62, [0, 224, 176, 150]],
    [0.82, [255, 197, 61, 175]],
    [1.00, [255, 59, 48, 200]]
  ];
  const LUT = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, c0] = stops[k], [t1, c1] = stops[k + 1];
    const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    for (let j = 0; j < 4; j++) LUT[i * 4 + j] = c0[j] + (c1[j] - c0[j]) * f;
  }

  // sources: three dies on the right half, plus the pointer
  const dies = [
    { x: .70, y: .2, phase: 0 },
    { x: .78, y: .2, phase: 2.094 },
    { x: .86, y: .2, phase: 4.189 }
  ];
  const pointer = { x: -1, y: -1, on: false };

  function setup() {
    const rect = hero.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    W = rect.width < 700 ? 96 : 160;
    H = Math.max(40, Math.round(W * rect.height / rect.width));
    T = new Float32Array(W * H);
    Tn = new Float32Array(W * H);
    off = document.createElement('canvas');
    off.width = W; off.height = H;
    octx = off.getContext('2d');
    img = octx.createImageData(W, H);
  }

  function addHeat(cx, cy, r, q) {
    const x0 = Math.max(1, Math.floor(cx - r)), x1 = Math.min(W - 2, Math.ceil(cx + r));
    const y0 = Math.max(1, Math.floor(cy - r)), y1 = Math.min(H - 2, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2;
      if (d2 <= r * r) T[y * W + x] += q * (1 - d2 / (r * r));
    }
  }

  let time = 0;
  function step() {
    time += 1 / 60;
    for (const d of dies) {
      const duty = Math.max(0, Math.sin(time * 2.2 + d.phase)); // one switching leg each
      addHeat(d.x * W, d.y * H, W * .026, .07 * duty);
    }
    if (pointer.on) addHeat(pointer.x * W, pointer.y * H, W * .03, .09);

    for (let s = 0; s < SUB; s++) {
      for (let y = 1; y < H - 1; y++) {
        const row = y * W;
        for (let x = 1; x < W - 1; x++) {
          const i = row + x, t = T[i];
          Tn[i] = t + R * (T[i - 1] + T[i + 1] + T[i - W] + T[i + W] - 4 * t) - COOL * t;
        }
      }
      const tmp = T; T = Tn; Tn = tmp; // edges stay at ambient (0)
    }
  }

  let tmax = 0;
  function draw() {
    const d = img.data;
    tmax = 0;
    for (let i = 0; i < W * H; i++) {
      const v = T[i]; if (v > tmax) tmax = v;
      const k = Math.min(255, Math.max(0, (v * 255 / 1.1) | 0)) * 4;
      const o = i * 4;
      d[o] = LUT[k]; d[o + 1] = LUT[k + 1]; d[o + 2] = LUT[k + 2]; d[o + 3] = LUT[k + 3];
    }
    octx.putImageData(img, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }

  let lastText = 0;
  function updateReadout(now) {
    if (!readout || now - lastText < 160) return;
    lastText = now;
    const celsius = (25 + tmax * 110).toFixed(1);
    readout.textContent = `FDM 2D · ${W}×${H} cells · T max ${celsius} °C`;
  }

  let running = false, visible = true, raf = 0;
  function loop(now) {
    if (!running) return;
    step(); draw(); updateReadout(now);
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!running && visible && !document.hidden && !reduce.matches) { running = true; raf = requestAnimationFrame(loop); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // a still frame for reduced motion: settle the field once, then draw it
  function still() {
    stop();
    for (let i = 0; i < 260; i++) step();
    draw(); updateReadout(Infinity);
    if (readout) readout.textContent += ' · paused';
  }

  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    pointer.x = (e.clientX - r.left) / r.width;
    pointer.y = (e.clientY - r.top) / r.height;
    pointer.on = true;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.on = false; });

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(hero);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  reduce.addEventListener('change', () => reduce.matches ? still() : start());

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { const was = running; stop(); setup(); was || !reduce.matches ? start() : still(); }, 200);
  });

  setup();
  requestAnimationFrame(() => canvas.classList.add('on'));
  reduce.matches ? still() : start();
})();
