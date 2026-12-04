/*
 * Effects adapted from React Bits (https://github.com/DavidHDev/react-bits)
 * Copyright (c) 2026 David Haz — MIT + Commons Clause. Rewritten in vanilla JS.
 *
 *   DotGrid        — interactive dot field behind the hero (canvas 2D)
 *   DecryptedText  — hero heading decodes from scrambled glyphs on load
 *   SpotlightCard  — cursor-following light + glowing edge on cards
 */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ================= DotGrid ================= */
  (function dotGrid() {
    const hero = document.querySelector('.hero');
    if (!hero) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'dotgrid';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    hero.prepend(canvas);
    hero.classList.add('has-dotgrid');

    const CFG = { gap: 26, size: 2.2, proximity: 150, push: 22, stiffness: 120, damping: 14,
                  shockRadius: 280, shockStrength: 900 };
    let W = 0, H = 0, dpr = 1, dots = [], colors = {}, raf = 0, last = 0, visible = true;
    let introT = reduce ? 1 : 0;
    const pointer = { x: -1e4, y: -1e4, inside: false };
    const shocks = [];

    function readColors() {
      const cs = getComputedStyle(document.documentElement);
      colors.base = cs.getPropertyValue('--text-3').trim() || '#6b7177';
      colors.active = cs.getPropertyValue('--accent').trim() || '#0f766e';
    }

    function resize() {
      const r = hero.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      const cols = Math.floor(W / CFG.gap) + 1, rows = Math.floor(H / CFG.gap) + 1;
      const ox = (W - (cols - 1) * CFG.gap) / 2, oy = (H - (rows - 1) * CFG.gap) / 2;
      const cx = W * 0.7, cy = H * 0.35, maxD = Math.hypot(W, H);
      dots = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = ox + i * CFG.gap, y = oy + j * CFG.gap;
        dots.push({ x, y, dx: 0, dy: 0, vx: 0, vy: 0, e: 0, delay: Math.hypot(x - cx, y - cy) / maxD });
      }
      wake();
    }

    function step(dt) {
      let moving = false;
      if (introT < 1) { introT = Math.min(1, introT + dt / 1.1); moving = true; }
      const now = performance.now();
      for (let s = shocks.length - 1; s >= 0; s--) if (now - shocks[s].t > 900) shocks.splice(s, 1);

      for (const d of dots) {
        const px = d.x + d.dx, py = d.y + d.dy;
        let fx = -CFG.stiffness * d.dx - CFG.damping * d.vx;
        let fy = -CFG.stiffness * d.dy - CFG.damping * d.vy;
        let target = 0;
        if (pointer.inside) {
          const ddx = d.x - pointer.x, ddy = d.y - pointer.y, dist = Math.hypot(ddx, ddy);
          if (dist < CFG.proximity) {
            const k = 1 - dist / CFG.proximity, k2 = k * k;
            target = k2;
            if (dist > 0.01) {
              fx += (ddx / dist) * k2 * CFG.push * CFG.stiffness * 0.08;
              fy += (ddy / dist) * k2 * CFG.push * CFG.stiffness * 0.08;
            }
          }
        }
        for (const sh of shocks) {
          const age = (now - sh.t) / 1000, front = age * 700;
          const ddx = px - sh.x, ddy = py - sh.y, dist = Math.hypot(ddx, ddy);
          const band = Math.abs(dist - front);
          if (band < 40 && dist < CFG.shockRadius && dist > 0.01) {
            const k = (1 - band / 40) * (1 - dist / CFG.shockRadius);
            fx += (ddx / dist) * k * CFG.shockStrength;
            fy += (ddy / dist) * k * CFG.shockStrength;
            target = Math.max(target, k);
          }
        }
        d.vx += fx * dt; d.vy += fy * dt;
        d.dx += d.vx * dt; d.dy += d.vy * dt;
        d.e += (target - d.e) * Math.min(1, dt * (target > d.e ? 14 : 4));
        if (Math.abs(d.dx) > 0.05 || Math.abs(d.dy) > 0.05 || Math.abs(d.vx) > 0.5 || d.e > 0.01) moving = true;
      }
      return moving || shocks.length > 0 || pointer.inside;
    }

    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const r0 = CFG.size / 2;
      // resting dots in one batched path
      ctx.fillStyle = colors.base;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      for (const d of dots) {
        if (d.e > 0.02) continue;
        const a = introT >= 1 ? 1 : Math.max(0, Math.min(1, (introT - d.delay * 0.7) / 0.3));
        if (a <= 0) continue;
        const r = r0 * (introT >= 1 ? 1 : 0.4 + 0.6 * a);
        ctx.moveTo(d.x + d.dx + r, d.y + d.dy);
        ctx.arc(d.x + d.dx, d.y + d.dy, r, 0, Math.PI * 2);
      }
      ctx.fill();
      // energised dots near the cursor / shockwave
      ctx.fillStyle = colors.active;
      for (const d of dots) {
        if (d.e <= 0.02) continue;
        ctx.globalAlpha = 0.45 + 0.55 * Math.min(1, d.e * 1.3);
        ctx.beginPath();
        ctx.arc(d.x + d.dx, d.y + d.dy, r0 * (1 + 0.9 * d.e), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function tick(t) {
      raf = 0;
      const dt = Math.min(0.033, Math.max(0.001, (t - last) / 1000));
      last = t;
      const keep = step(dt);
      draw();
      if (keep && visible) raf = requestAnimationFrame(tick);
    }
    function wake() {
      if (raf || !visible) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }

    if (finePointer && !reduce) {
      addEventListener('pointermove', e => {
        const r = hero.getBoundingClientRect();
        pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
        pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= r.width && pointer.y <= r.height;
        if (pointer.inside) wake();
      }, { passive: true });
      document.addEventListener('pointerleave', () => { pointer.inside = false; });
      hero.addEventListener('pointerdown', e => {
        if (e.target.closest('a, button, input, textarea, select, img')) return;
        const r = hero.getBoundingClientRect();
        shocks.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() });
        wake();
      });
    }

    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) wake(); }).observe(hero);
    new ResizeObserver(resize).observe(hero);
    const recolor = () => { readColors(); wake(); draw(); };
    new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);

    readColors();
    resize();
    requestAnimationFrame(() => canvas.classList.add('on'));
  })();

  /* ================= DecryptedText ================= */
  (function decryptedText() {
    const h1 = document.querySelector('.hero h1');
    if (!h1 || reduce) return;
    const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>=+*';
    const rand = () => CHARSET[(Math.random() * CHARSET.length) | 0];

    const copy = h1.cloneNode(true);
    copy.querySelectorAll('br').forEach(br => br.replaceWith(' '));
    h1.setAttribute('aria-label', copy.textContent.replace(/\s+/g, ' ').trim());
    const cells = [];
    const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const frag = document.createDocumentFragment();
      for (const ch of node.textContent) {
        if (/\s/.test(ch)) { frag.appendChild(document.createTextNode(ch)); continue; }
        const s = document.createElement('span');
        s.className = 'dc scrambling';
        s.setAttribute('aria-hidden', 'true');
        s.textContent = ch;
        s.dataset.g = rand();
        frag.appendChild(s);
        cells.push(s);
      }
      node.replaceWith(frag);
    });

    const START = 250, PER = 38, SCRAMBLE_MS = 55;
    const t0 = performance.now();
    let lastSwap = 0, done = 0;
    function frame(t) {
      const elapsed = t - t0 - START;
      const reveal = Math.floor(elapsed / PER);
      const swap = t - lastSwap > SCRAMBLE_MS;
      if (swap) lastSwap = t;
      for (let i = done; i < cells.length; i++) {
        const c = cells[i];
        if (i < reveal) {
          c.classList.remove('scrambling'); c.classList.add('settled'); c.removeAttribute('data-g');
          done = i + 1;
        } else if (swap) c.dataset.g = rand();
      }
      if (done < cells.length) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })();

  /* ================= SpotlightCard ================= */
  (function spotlight() {
    if (!finePointer) return;
    document.querySelectorAll('.case-card, .c2c-card').forEach(card => {
      card.classList.add('spot');
      const light = document.createElement('span'); light.className = 'spot-light';
      const edge = document.createElement('span'); edge.className = 'spot-edge';
      light.setAttribute('aria-hidden', 'true'); edge.setAttribute('aria-hidden', 'true');
      card.prepend(light); card.append(edge);
      let raf = 0, x = 0, y = 0;
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        x = e.clientX - r.left; y = e.clientY - r.top;
        if (!raf) raf = requestAnimationFrame(() => {
          raf = 0;
          card.style.setProperty('--mx', x + 'px');
          card.style.setProperty('--my', y + 'px');
        });
        card.classList.add('lit');
      });
      card.addEventListener('pointerleave', () => card.classList.remove('lit'));
    });
  })();
})();
