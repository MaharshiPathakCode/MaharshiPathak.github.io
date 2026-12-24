/*
 * Command palette: Ctrl+K / ⌘K (or the nav button) to jump anywhere on the site.
 * Accessible combobox + listbox; arrow keys, Enter, Escape. No dependencies.
 */
(function () {
  const base = document.documentElement.dataset.base || '';
  const items = [
    { g: 'Sections', t: 'Chip to chassis', h: base + 'index.html#c2c', k: 'scale die module inverter vehicle' },
    { g: 'Sections', t: 'Research agenda', h: base + 'index.html#agenda', k: 'market trends sic 800v pqc simulation' },
    { g: 'Sections', t: 'Selected work', h: base + 'index.html#work', k: 'projects case studies' },
    { g: 'Sections', t: 'Capabilities', h: base + 'index.html#capabilities', k: 'skills tools ansys catia python' },
    { g: 'Sections', t: 'Experience', h: base + 'index.html#experience', k: 'cv jobs timeline' },
    { g: 'Sections', t: 'Field log', h: base + 'index.html#fieldlog', k: 'photos seminar vector hackathon speaking' },
    { g: 'Sections', t: 'About', h: base + 'index.html#about', k: 'education degree' },
    { g: 'Sections', t: 'Contact', h: base + 'index.html#contact', k: 'email hire message' },
    { g: 'Case studies', t: 'Digital twin of a power electronics inverter', h: base + 'work/digital-twin.html', k: 'thesis sic wirebond fea ansys' },
    { g: 'Case studies', t: 'Expert seminar at Gati Shakti Vishwavidyalaya', h: base + 'work/gsv-seminar.html', k: 'gsv sae baja talk speaker teaching vadodara' },
    { g: 'Case studies', t: 'Post-quantum security on a RISC-V board', h: base + 'work/pq-retrofit.html', k: 'pqc tls openssl hackathon semicon' },
    { g: 'Case studies', t: 'ADAS camera vs. sunlight test rig', h: base + 'work/adas-sun-rig.html', k: 'carissma matlab glare camera' },
    { g: 'Case studies', t: 'Sun glare vs. camera segmentation', h: base + 'work/sun-glare-perception.html', k: 'kitti acdc rwth tensorflow perception flare python' },
    { g: 'Case studies', t: 'REDSHOX: 30-engineer ATV build', h: base + 'work/redshox-atv.html', k: 'motorsport chassis team principal' },
    { g: 'Case studies', t: 'ATOM: eco green vehicle', h: base + 'work/atom-egvc.html', k: 'saeindia air-3 trophy' },
    { g: 'Links', t: 'Download CV (PDF)', h: base + 'assets/Resume_MaharshiPathak.pdf', k: 'resume', dl: true },
    { g: 'Links', t: 'LinkedIn', h: 'https://www.linkedin.com/in/pathakmaharshi/', k: 'profile', ext: true },
    { g: 'Links', t: 'GitHub', h: 'https://github.com/MaharshiPathakCode', k: 'code', ext: true },
    { g: 'Actions', t: 'Copy link to this page', run: () => navigator.clipboard?.writeText(location.href.split('#')[0]), k: 'share url' }
  ];

  const wrap = document.createElement('div');
  wrap.className = 'cmdk'; wrap.hidden = true;
  wrap.innerHTML = `
    <div class="cmdk-backdrop" data-close></div>
    <div class="cmdk-panel" role="dialog" aria-modal="true" aria-label="Command menu">
      <div class="cmdk-head">
        <span class="cmdk-prompt" aria-hidden="true">&gt;</span>
        <input class="cmdk-input" type="text" role="combobox" aria-expanded="true" aria-controls="cmdk-list"
          aria-autocomplete="list" placeholder="Jump to a section, case study or link…" autocomplete="off" spellcheck="false">
        <kbd>esc</kbd>
      </div>
      <ul class="cmdk-list" id="cmdk-list" role="listbox"></ul>
      <div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div>
    </div>`;
  document.body.appendChild(wrap);
  const input = wrap.querySelector('.cmdk-input');
  const list = wrap.querySelector('.cmdk-list');
  let shown = [], active = 0, lastFocus = null;

  const score = (it, q) => {
    if (!q) return 1;
    const hay = (it.t + ' ' + it.g + ' ' + it.k).toLowerCase();
    if (hay.includes(q)) return 3 - hay.indexOf(q) / 100;
    let i = 0; for (const ch of q) { i = hay.indexOf(ch, i); if (i < 0) return 0; i++; }
    return 1;
  };

  function render() {
    const q = input.value.trim().toLowerCase();
    shown = items.map(it => [it, score(it, q)]).filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1]).map(([it]) => it);
    if (!q) shown = items;
    active = Math.min(active, Math.max(0, shown.length - 1));
    let g = '';
    list.innerHTML = shown.length ? shown.map((it, i) => {
      const head = it.g !== g && !q ? `<li class="cmdk-group" role="presentation">${(g = it.g)}</li>` : '';
      return head + `<li role="option" id="cmdk-${i}" data-i="${i}" aria-selected="${i === active}">
        <span>${it.t}</span><small>${it.ext ? '↗' : it.dl ? '↓' : it.run ? '⧉' : '→'}</small></li>`;
    }).join('') : '<li class="cmdk-empty" role="presentation">No match</li>';
    input.setAttribute('aria-activedescendant', shown.length ? 'cmdk-' + active : '');
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  function go(it) {
    if (!it) return;
    close();
    if (it.run) return it.run();
    if (it.ext) return window.open(it.h, '_blank', 'noopener');
    if (it.dl) { const a = document.createElement('a'); a.href = it.h; a.download = ''; a.click(); return; }
    location.href = it.h;
  }

  function open() {
    lastFocus = document.activeElement;
    wrap.hidden = false; document.body.classList.add('cmdk-open');
    input.value = ''; active = 0; render();
    requestAnimationFrame(() => { wrap.classList.add('in'); input.focus(); });
  }
  function close() {
    wrap.classList.remove('in'); wrap.hidden = true; document.body.classList.remove('cmdk-open');
    lastFocus?.focus?.();
  }

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); wrap.hidden ? open() : close(); return; }
    if (wrap.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % shown.length; render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + shown.length) % shown.length; render(); }
    else if (e.key === 'Enter') { e.preventDefault(); go(shown[active]); }
    else if (e.key === 'Tab') { e.preventDefault(); input.focus(); }
  });
  input.addEventListener('input', () => { active = 0; render(); });
  list.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) go(shown[+li.dataset.i]); });
  list.addEventListener('mousemove', e => {
    const li = e.target.closest('[data-i]');
    if (li && +li.dataset.i !== active) { active = +li.dataset.i; render(); }
  });
  wrap.addEventListener('click', e => { if (e.target.hasAttribute('data-close')) close(); });
  document.querySelectorAll('[data-cmdk]').forEach(b => b.addEventListener('click', open));

  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.querySelectorAll('[data-cmdk] kbd').forEach(k => (k.textContent = isMac ? '⌘K' : 'Ctrl K'));
})();
