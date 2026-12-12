/*
 * GSAP effects (lab).
 *  1. Chip to chassis: pinned, scroll-scrubbed zoom from die to vehicle (ScrollTrigger + DrawSVG).
 *  2. Telemetry readouts: HUD labels and section eyebrows decode like a live feed (ScrambleText).
 * Everything sits inside gsap.matchMedia(), so visitors who ask for reduced motion get the static page.
 */
(function () {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin, ScrambleTextPlugin);
  document.documentElement.classList.add('gsap');

  const CHARS = '0123456789ABCDEF/·°';
  const mm = gsap.matchMedia();

  mm.add({
    motion: '(prefers-reduced-motion: no-preference)',
    desktop: '(min-width: 1025px)'
  }, (ctx) => {
    const { motion, desktop } = ctx.conditions;
    if (!motion) return;

    /* ---------- 2. Telemetry readouts ---------- */
    const scramble = (el, delay = 0, duration = 1.1) => {
      const text = el.dataset.text || (el.dataset.text = el.textContent.trim());
      return gsap.to(el, { duration, delay, ease: 'none',
        scrambleText: { text, chars: CHARS, revealDelay: .25, speed: .6 } });
    };

    // Hero HUD corners and status line: decode on load
    document.querySelectorAll('.hero .hud:not(.tr2)').forEach((hud, i) => {
      const node = [...hud.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
      if (!node) return;
      const span = document.createElement('span');
      span.textContent = node.textContent.trim();
      hud.replaceChild(span, node);
      scramble(span, .35 + i * .25, 1.4);
    });
    const status = document.querySelector('.hero .status strong');
    if (status) scramble(status, .2, 1.2);

    // Section eyebrows: decode once when they scroll in
    document.querySelectorAll('.section-head .eyebrow').forEach(el => {
      ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => scramble(el, 0, .9) });
    });

    /* ---------- 1. Chip to chassis ---------- */
    const sec = document.querySelector('.c2c');
    if (!sec) return;
    const axis = sec.querySelector('.c2c-axis');
    const cards = [...sec.querySelectorAll('.c2c-card')];
    const strokes = c => c.querySelectorAll('.c2c-art :is(rect,path,circle):not(.d)');
    const extras = c => c.querySelectorAll('.c2c-art .d, .c2c-art text, .c2c-art .dim');
    const copy = c => c.querySelectorAll('.c2c-scale, h3, p, .more');

    if (desktop && axis) {
      // a cursor that travels along the scale axis, with a live readout
      const cursor = document.createElement('div');
      cursor.className = 'c2c-cursor';
      cursor.innerHTML = '<i></i><b>≈ 10 mm</b>';
      axis.appendChild(cursor);
      const readout = cursor.querySelector('b');
      const xOf = i => cards[i].getBoundingClientRect().left - axis.getBoundingClientRect().left;

      gsap.set(cards, { opacity: .22 });
      cards.forEach(c => {
        gsap.set(strokes(c), { drawSVG: '0%' });
        gsap.set(extras(c), { opacity: 0 });
        gsap.set(copy(c), { opacity: 0, y: 14 });
      });

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: sec, start: 'top top', end: () => '+=' + window.innerHeight * 2.4,
          pin: true, scrub: .6, anticipatePin: 1, invalidateOnRefresh: true
        }
      });
      tl.from(axis, { scaleX: 0, transformOrigin: 'left center', duration: 1 }, 0);

      cards.forEach((c, i) => {
        const at = .4 + i * 1.6;
        const scale = c.querySelector('.c2c-scale')?.textContent.trim() || '';
        tl.to(cursor, { x: () => xOf(i), duration: i ? .8 : .01, ease: 'power2.inOut',
            onStart: () => gsap.to(readout, { duration: .5, scrambleText: { text: scale, chars: CHARS } }),
            onReverseComplete: () => i && (readout.textContent = cards[i - 1].querySelector('.c2c-scale').textContent.trim())
          }, at)
          .to(c, { opacity: 1, duration: .3 }, at + .2)
          .to(strokes(c), { drawSVG: '100%', duration: 1, stagger: .04 }, at + .2)
          .to(extras(c), { opacity: 1, duration: .4 }, at + .9)
          .to(copy(c), { opacity: 1, y: 0, duration: .5, stagger: .08 }, at + .6);
      });
      tl.to({}, { duration: .6 }); // short hold before the pin releases
    } else {
      // tablet and phone: no pinning, each card draws itself as it scrolls in
      cards.forEach(c => {
        gsap.set(strokes(c), { drawSVG: '0%' });
        gsap.timeline({ scrollTrigger: { trigger: c, start: 'top 80%', once: true } })
          .to(strokes(c), { drawSVG: '100%', duration: 1.2, stagger: .05, ease: 'power2.out' })
          .from(extras(c), { opacity: 0, duration: .4 }, .6);
      });
    }
  });
})();
