/* Shared site behaviour: theme, nav, reveal, counters, domain focus, contact form */

/* ---- EDIT THESE ---- */
const CONTACT = {
  email: '',          // e.g. 'maharshi.pathak@example.com' — used as mailto fallback
  formEndpoint: '',   // e.g. 'https://formspree.io/f/xxxxxxx' — free at formspree.io
  linkedin: 'https://www.linkedin.com/in/pathakmaharshi/'
};

document.documentElement.classList.remove('no-js');

/* ---------- Theme (remembered per visitor) ---------- */
(function theme() {
  const root = document.documentElement;
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
  } catch (e) {}
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const current = root.getAttribute('data-theme') ||
        (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      const next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  });
})();

/* ---------- Nav ---------- */
(function nav() {
  const navEl = document.querySelector('.nav');
  const links = document.querySelector('.nav-links');
  const menuBtn = document.querySelector('.menu-btn');
  if (menuBtn && links) {
    menuBtn.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open);
    });
    links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false');
    }));
  }
  const onScroll = () => navEl && navEl.classList.toggle('scrolled', scrollY > 10);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // active section highlight (home page only)
  const sections = [...document.querySelectorAll('main section[id]')];
  if (!sections.length || !links) return;
  const map = new Map([...links.querySelectorAll('a[href^="#"]')].map(a => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      map.forEach(a => a.classList.remove('active'));
      const a = map.get(e.target.id); if (a) a.classList.add('active');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => io.observe(s));
})();

/* ---------- Reveal on scroll ---------- */
(function reveal() {
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  els.forEach(el => io.observe(el));
})();

/* ---------- Count-up numbers ---------- */
(function counters() {
  const els = document.querySelectorAll('[data-count]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = el => {
    const end = parseFloat(el.dataset.count), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduce) { el.textContent = pre + end + suf; return; }
    const t0 = performance.now(), dur = 1200;
    const tick = t => {
      const p = Math.min((t - t0) / dur, 1), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
      el.textContent = pre + v + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
  }, { threshold: 0.5 });
  els.forEach(el => io.observe(el));
})();

/* ---------- Domain focus (hero chips + work filters + ?focus= link) ---------- */
(function domains() {
  const lines = {
    all: 'FEA, digital twins and validation across <strong>semiconductor</strong>, <strong>automotive</strong> and <strong>mechanical</strong> engineering, backed by hands-on vehicle building and team leadership.',
    semiconductor: 'Power-electronics reliability: built a <strong>digital twin of an inverter</strong> and optimised <strong>wirebond performance</strong> with CAD-to-ANSYS simulation, and made <strong>post-quantum TLS</strong> run faster than RSA on a RISC-V board.',
    automotive: '<strong>Vehicle safety, ADAS sensor validation</strong> and full-vehicle development, from CARISSMA camera test rigs to national motorsport podiums.',
    mechanical: '<strong>Structural FEA, CAD and production engineering</strong>: cut production time by 25% at a bearing maker supplying Honda, TVS and Royal Enfield.'
  };
  const chips = document.querySelectorAll('.chip[data-domain]');
  const items = document.querySelectorAll('[data-domains]');
  const line = document.querySelector('.domain-line');
  if (!chips.length) return;

  function set(domain, opts = {}) {
    if (!lines[domain]) domain = 'all';
    chips.forEach(c => c.setAttribute('aria-pressed', c.dataset.domain === domain));
    items.forEach(el => {
      const match = domain === 'all' || el.dataset.domains.split(' ').includes(domain);
      el.classList.toggle('is-hidden', !match && el.closest('.project-grid'));
      el.classList.toggle('is-dim', !match && !el.closest('.project-grid'));
    });
    if (line) {
      line.style.opacity = 0;
      setTimeout(() => { line.innerHTML = lines[domain]; line.style.opacity = 1; }, 150);
    }
    if (opts.updateUrl) {
      const url = new URL(location.href);
      domain === 'all' ? url.searchParams.delete('focus') : url.searchParams.set('focus', domain);
      history.replaceState(null, '', url);
    }
  }
  chips.forEach(c => c.addEventListener('click', () => set(c.dataset.domain, { updateUrl: true })));
  set(new URLSearchParams(location.search).get('focus') || 'all');
})();

/* ---------- Contact form ---------- */
(function form() {
  const f = document.querySelector('#contact-form');
  if (!f) return;
  const status = f.querySelector('.form-status');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const data = new FormData(f);
    if (CONTACT.formEndpoint) {
      status.textContent = 'Sending…';
      try {
        const r = await fetch(CONTACT.formEndpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error();
        f.reset(); status.textContent = 'Thanks! I’ll reply within 24 hours.';
      } catch { status.textContent = 'Something went wrong. Please reach me on LinkedIn.'; }
      return;
    }
    if (CONTACT.email) {
      const body = `${data.get('message')}\n\n— ${data.get('name')} (${data.get('company') || ''})\n${data.get('email')}`;
      location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent('[Portfolio] ' + data.get('topic'))}&body=${encodeURIComponent(body)}`;
      return;
    }
    window.open(CONTACT.linkedin, '_blank', 'noopener');
  });
})();

/* ---------- Footer year ---------- */
document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
