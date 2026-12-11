/* =============================================================
   HOKKAI — interface layer
   • mobile menu (hamburger) for About us / Enquiry
   • category toggle: sits right below the hero banner, then
     sticks under the header for the rest of the page
   • back-to-top: a gelato scoop / a cup of chocolate that fills
     as you scroll
   • gentle parallax for marked elements  [data-px="0.12"]
============================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const body = document.body;
  const C = window.HOKKAI;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- contact details wherever they are shown ---------- */
  $$('.js-phone').forEach((a) => { a.textContent = C.contact.phone; a.href = 'tel:' + C.contact.tel; });
  $$('.js-email').forEach((a) => { a.textContent = C.contact.email; a.href = 'mailto:' + C.contact.email; });
  const hours = () => (body.dataset.theme === 'choc' ? C.choc.footer.open : C.ice.footer.open);
  const fillHours = () => $$('.js-hours').forEach((el) => (el.textContent = hours()));
  fillHours();

  /* ---------- mobile menu ---------- */
  const burger = $('#burger'), mnav = $('#mnav');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mnav.setAttribute('aria-hidden', !open);
    window.HokkaiScroll && window.HokkaiScroll.lock(open);
  }
  burger.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  // any menu choice closes it (the jump / enquiry itself is handled by main.js)
  mnav.addEventListener('click', (e) => { if (e.target.closest('[data-to], [data-open]')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('menu-open')) setMenu(false); });
  window.addEventListener('resize', () => { if (window.innerWidth > 860 && body.classList.contains('menu-open')) setMenu(false); });

  /* ---------- toggle: below the hero, then sticky under the header ---------- */
  const toggle = $('#toggle'), header = $('#header');
  let tY = -1, stuck = null;
  function placeToggle() {
    const hero = $(`#${body.dataset.theme} [data-hero]`);
    if (!hero) return;
    const hb = hero.getBoundingClientRect().bottom;
    const band = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tg-band')) || 84;
    const th = toggle.offsetHeight;
    const headBottom = header.querySelector('.header__inner').getBoundingClientRect().bottom;
    const rest = hb + (band - th) / 2;            // centred in the band under the hero
    const min = headBottom + 10;                  // sticky position under the header
    const y = Math.max(min, rest);
    if (Math.abs(y - tY) > 0.25) { tY = y; toggle.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0)`; }
    const s = rest <= min + 0.5;
    if (s !== stuck) { stuck = s; toggle.classList.toggle('is-stuck', s); body.classList.toggle('toggle-stuck', s); }
  }

  /* ---------- back to top ---------- */
  const top = $('#totop');
  const bar = $('.totop__bar', top);
  const R = 29, CIRC = 2 * Math.PI * R;
  bar.style.strokeDasharray = CIRC.toFixed(2);
  const fills = $$('.totop__fill', top);
  let lastP = -1, shown = null;
  function placeTop() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? clamp(window.scrollY / max) : 0;
    if (Math.abs(p - lastP) > 0.001) {
      lastP = p;
      bar.style.strokeDashoffset = (CIRC * (1 - p)).toFixed(2);
      // scoop / chocolate level rises with the page
      fills.forEach((f) => {
        if (f.classList.contains('totop__liquid')) f.setAttribute('y', (49 - 22 * p).toFixed(2));
        else f.setAttribute('y', (36 - 22 * p).toFixed(2));
      });
    }
    const s = window.scrollY > window.innerHeight * 0.6;
    if (s !== shown) { shown = s; top.classList.toggle('is-on', s); }
  }
  top.addEventListener('click', () => {
    top.classList.remove('is-launch'); void top.offsetWidth; top.classList.add('is-launch');
    window.HokkaiScroll ? window.HokkaiScroll.to(0) : window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- parallax ---------- */
  function markParallax() {
    // section headings drift a little slower than the page
    $$('.sec-head, .foot__cta-copy').forEach((el) => el.dataset.px || (el.dataset.px = '0.08'));
    // product cards: alternate columns float at different depths, photos move inside their frames
    $$('.shop__grid').forEach((grid) => [...grid.children].forEach((card, i) => { card.dataset.px = i % 2 ? '-0.06' : '0.04'; }));
    $$('.pcard__media img').forEach((im) => { im.dataset.pxIn = '0.1'; });
    $$('.story__quote').forEach(() => {});
  }
  markParallax();
  let pxEls = [], pxIn = [];
  function collect() {
    pxEls = $$('[data-px]').map((el) => ({ el, k: parseFloat(el.dataset.px) || 0 }));
    pxIn = $$('[data-px-in]').map((el) => ({ el, k: parseFloat(el.dataset.pxIn) || 0 }));
  }
  collect();
  const vis = (el) => !el.closest('[hidden]');
  function parallax() {
    if (reduce) return;
    const vh = window.innerHeight;
    for (const o of pxEls) {
      if (!vis(o.el)) continue;
      const r = o.el.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      const d = (r.top + r.height / 2 - vh / 2);
      o.el.style.translate = `0 ${(d * o.k).toFixed(1)}px`;
    }
    for (const o of pxIn) {
      if (!vis(o.el)) continue;
      const r = o.el.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const d = (r.top + r.height / 2 - vh / 2) / vh;
      o.el.style.translate = `0 ${(d * o.k * -100).toFixed(2)}%`;
    }
  }

  /* ---------- theme-dependent bits ---------- */
  const enqImg = $('.js-enq-img'), enqSub = $('.js-enq-sub'), enqQuote = $('.js-enq-quote');
  function onTheme() {
    fillHours();
    const choc = body.dataset.theme === 'choc';
    if (enqImg) enqImg.src = choc ? 'assets/img/p/choc-cloud.jpg' : 'assets/img/p/ice-spoon.jpg';
    if (enqSub) enqSub.textContent = choc ? 'Chocolat' : 'Gelato';
    if (enqQuote) enqQuote.textContent = choc
      ? '“Tell us about your evening — a cup for two, a chocolate bar at your wedding, a tin for someone special.”'
      : '“Tell us what you’re dreaming of — a scoop, a party, a shop of your own.”';
    tY = -1; stuck = null; lastP = -1;
  }
  new MutationObserver(onTheme).observe(body, { attributes: true, attributeFilter: ['data-theme'] });
  onTheme();

  /* ---------- loop ---------- */
  function loop() {
    placeToggle();
    placeTop();
    parallax();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.addEventListener('resize', () => { tY = -1; });
})();
