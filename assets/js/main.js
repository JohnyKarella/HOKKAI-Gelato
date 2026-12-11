/* =============================================================
   HOKKAI — main
============================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const body = document.body;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const absTop = (el) => el.getBoundingClientRect().top + window.scrollY;

  /* ---------- smooth scrolling (mouse / trackpad / keys); touch stays native ---------- */
  const Scroll = (() => {
    const html = document.documentElement;
    const fine = window.matchMedia('(pointer: fine)').matches;
    let target = window.scrollY, cur = window.scrollY, running = false, locked = false, last = 0;
    const max = () => html.scrollHeight - window.innerHeight;
    const clampY = (y) => Math.max(0, Math.min(max(), y));
    function step(now) {
      const dt = last ? Math.min(3, (now - last) / 16.67) : 1;
      last = now;
      const d = target - cur;
      cur += d * (1 - Math.pow(1 - 0.085, dt));
      if (Math.abs(d) < 0.4) { cur = target; running = false; last = 0; }
      window.scrollTo(0, cur);
      if (running) requestAnimationFrame(step);
    }
    function start() { if (!running) { running = true; last = 0; requestAnimationFrame(step); } }
    function to(y, instant) {
      target = clampY(y);
      if (instant || reduce) { cur = target; running = false; window.scrollTo(0, cur); return; }
      cur = window.scrollY; start();
    }
    if (fine && !reduce) {
      window.addEventListener('wheel', (e) => {
        if (locked || e.ctrlKey || e.defaultPrevented) return;
        if (e.target.closest && e.target.closest('.panel, .detail, textarea, select')) return;
        e.preventDefault();
        let dy = e.deltaY;
        if (e.deltaMode === 1) dy *= 36; else if (e.deltaMode === 2) dy *= window.innerHeight;
        if (!running) { cur = window.scrollY; target = cur; }
        target = clampY(target + dy * (Math.abs(dy) >= 60 ? 0.9 : 1.1));
        start();
      }, { passive: false });
    }
    window.addEventListener('scroll', () => { if (!running) cur = target = window.scrollY; }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (!fine || locked || /input|textarea|select|button/i.test(document.activeElement.tagName)) return;
      const vh = window.innerHeight;
      const map = { ArrowDown: 100, ArrowUp: -100, PageDown: vh * 0.85, PageUp: -vh * 0.85, ' ': e.shiftKey ? -vh * 0.85 : vh * 0.85 };
      if (e.key in map) { e.preventDefault(); if (!running) cur = target = window.scrollY; to(target + map[e.key]); }
      if (e.key === 'Home') { e.preventDefault(); to(0); }
      if (e.key === 'End') { e.preventDefault(); to(max()); }
    });
    return { to, lock(v) { locked = v; }, smooth: fine && !reduce };
  })();
  window.HokkaiScroll = Scroll;

  /* ---------- modules ---------- */
  const C = window.HOKKAI;
  const detail = window.HokkaiDetail();
  const hero = window.HokkaiHero(document);
  const worlds = {};
  ['ice', 'choc'].forEach((k) => {
    const w = $('#' + k);
    worlds[k] = {
      el: w,
      sections: new window.HokkaiSections(w),
      // the process: scroll zooms you into each step's photograph, then through it
      proc: new window.HokkaiProcZoom($('[data-pz]', w), window.HOKKAI_PROC_ITEMS[k]),
      // one click on a photo, a counter or a name opens the product straight away
      hall: new window.HokkaiHall($('[data-mode="shop"]', w), C[k].collection.items, (items, i) => detail.open(items, i)),
      rail: $$('[data-hall-open]', w),
      occ: new window.HokkaiOccasions($('[data-occ]', w), k),
      foot: new window.HokkaiFooter($('[data-foot]', w), k),
    };
    window.HokkaiPromise($('[data-promise]', w), C[k]);
    worlds[k].rail.forEach((b) => b.addEventListener('click', () => detail.open(C[k].collection.items, +b.dataset.hallOpen)));
    window.HokkaiReveals(w);
  });

  /* ---------- loader ---------- */
  const loader = $('#loader');
  const hide = () => {
    if (loader.classList.contains('is-hidden')) return;
    loader.classList.add('is-hidden');
    body.classList.add('is-ready');
    worlds[body.dataset.theme].sections.intro();
  };
  const bar = $('#loaderBar');
  bar.style.width = '40%';
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
    bar.style.width = '100%';
    setTimeout(hide, 450);
  });
  setTimeout(hide, 3500);

  /* ---------- header ---------- */
  const header = $('#header');
  const onHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onHeader, { passive: true });
  onHeader();

  /* ---------- theme switching (liquid pour between the two worlds) ---------- */
  const pourCanvas = $('#themePour');
  const pour = new window.HokkaiPour(pourCanvas, 'milk', { seed: 3 });
  const toggleBtns = $$('.toggle__btn');
  const meta = $('meta[name="theme-color"]');
  let switching = false;

  function applyTheme(t) {
    body.dataset.theme = t;
    Object.entries(worlds).forEach(([k, w]) => { w.el.hidden = k !== t; });
    toggleBtns.forEach((b) => { const on = b.dataset.themeSet === t; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
    meta.setAttribute('content', t === 'ice' ? '#ff9fb2' : '#f6b878');
  }
  function settle(anchor) {
    const el = anchor ? $(anchor) : null;
    Scroll.to(el ? absTop(el) : 0, true);
    const w = worlds[body.dataset.theme];
    requestAnimationFrame(() => { w.proc.snap(); w.hall.snap(); w.occ.measure(); w.foot.resize(); hero.resize(); });
    if (!el) w.sections.intro();
  }
  function setTheme(t, anchor) {
    if (switching) return;
    if (t === body.dataset.theme) { if (anchor && $(anchor)) Scroll.to(absTop($(anchor))); return; }
    if (reduce || window.__noPour) { applyTheme(t); settle(anchor); return; }
    switching = true;
    pour.setKind(t === 'choc' ? 'choc' : 'milk');
    pourCanvas.classList.add('is-on');
    pour.resize();
    const start = performance.now(), DUR = 2300;
    let swapped = false;
    const step = (now) => {
      const p = Math.min(1, (now - start) / DUR);
      pour.draw(p, now / 1000, 1);
      if (!swapped && p >= 0.5) { swapped = true; applyTheme(t); settle(anchor); }
      if (p < 1) requestAnimationFrame(step);
      else { pour.clear(); pourCanvas.classList.remove('is-on'); switching = false; }
    };
    requestAnimationFrame(step);
  }
  toggleBtns.forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeSet)));

  /* ---------- in-page links ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-jump], [data-to]');
    if (!a) return;
    e.preventDefault();
    closeMenu();
    let href = a.getAttribute('href');
    if (a.dataset.to) href = `#${body.dataset.theme}-${a.dataset.to}`;
    const el = $(href);
    if (el) Scroll.to(absTop(el));
  });
  $('.logo').addEventListener('click', (e) => { e.preventDefault(); Scroll.to(0); });

  /* ---------- header tabs: highlight the section you are in ---------- */
  function closeMenu() {}
  const tabs = $$('.header [data-to]');
  function spy() {
    const k = body.dataset.theme, mid = window.innerHeight * 0.45;
    let on = null;
    tabs.forEach((a) => {
      const el = $(`#${k}-${a.dataset.to}`);
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < mid && r.bottom > mid) on = a;
    });
    tabs.forEach((a) => a.classList.toggle('is-on', a === on));
  }
  window.addEventListener('scroll', spy, { passive: true });

  /* ---------- magnetic buttons (footer icons) ---------- */
  document.addEventListener('pointermove', (e) => {
    const m = e.target.closest && e.target.closest('[data-magnet]');
    $$('[data-magnet].is-pull').forEach((b) => { if (b !== m) { b.classList.remove('is-pull'); b.style.transform = ''; } });
    if (!m) return;
    const r = m.getBoundingClientRect();
    m.classList.add('is-pull');
    m.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.35).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.35).toFixed(1)}px)`;
  }, { passive: true });

  /* ---------- enquiry pop-up ---------- */
  const scrim = $('#scrim');
  function openPanel(id, product) {
    detail.close();
    $$('.panel').forEach((p) => p.classList.remove('is-open'));
    const p = $('#' + id);
    if (!p) return;
    p.classList.add('is-open');
    p.setAttribute('aria-hidden', 'false');
    body.classList.add('panel-open');
    Scroll.lock(true);
    if (id === 'enquiry') {
      $('#enqInterest').value = body.dataset.theme === 'choc' ? 'Hot Chocolate' : 'Ice Cream';
      $('#enqMessage').value = product ? `I'd like to order: ${product}` : '';
      setTimeout(() => p.querySelector('input').focus({ preventScroll: true }), 500);
    }
  }
  function closePanels() {
    $$('.panel').forEach((p) => { p.classList.remove('is-open'); p.setAttribute('aria-hidden', 'true'); });
    body.classList.remove('panel-open');
    Scroll.lock(false);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (!b) return;
    closeMenu();
    openPanel(b.dataset.open, b.dataset.product);
  });
  $$('[data-close-panel]').forEach((b) => b.addEventListener('click', closePanels));
  scrim.addEventListener('click', closePanels);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanels(); });

  const form = $('#enquiryForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ok = form.querySelector('.enquiry__ok');
    const d = Object.fromEntries(new FormData(form));
    if (!d.name.trim() || !d.phone.trim()) { ok.textContent = 'Please add your name and phone number.'; ok.classList.add('is-error'); return; }
    ok.classList.remove('is-error');
    const txt = `Name: ${d.name}\nPhone: ${d.phone}\nEmail: ${d.email}\nInterested in: ${d.interest}\n\n${d.message}`;
    window.location.href = `mailto:${C.contact.email}?subject=${encodeURIComponent('HOKKAI enquiry — ' + d.interest)}&body=${encodeURIComponent(txt)}`;
    ok.textContent = 'Thank you! We’ll be in touch shortly.';
    form.reset();
  });

  /* ---------- walking: arrow keys / WASD and swipes move one station at a time ---------- */
  const pinned = (h) => {
    if (!h || !h.sec || h.sec.closest('[hidden]')) return false;
    const r = h.sec.getBoundingClientRect();
    return r.top <= 2 && r.bottom >= window.innerHeight - 2;
  };
  const walkers = () => { const w = worlds[body.dataset.theme]; return [w.hall]; };
  const stepState = new WeakMap();
  function walk(h, dir) {
    const n = h.items.length;
    const st = stepState.get(h);
    const from = st && performance.now() - st.t < 900 ? st.i : h.nearest();
    const to = from + dir;
    if (to < 0 || to > n - 1) return false;       // at either end the page carries on scrolling
    stepState.set(h, { i: to, t: performance.now() });
    h.go(to);
    return true;
  }
  const NEXT = ['ArrowRight', 'ArrowDown', 'KeyD', 'KeyS'], PREV = ['ArrowLeft', 'ArrowUp', 'KeyA', 'KeyW'];
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || body.classList.contains('panel-open') || body.classList.contains('menu-open')) return;
    if (/input|textarea|select/i.test(document.activeElement.tagName)) return;
    if (document.querySelector('.detail.is-open')) return;
    const dir = NEXT.includes(e.code) ? 1 : PREV.includes(e.code) ? -1 : 0;
    if (!dir) return;
    const h = walkers().find(pinned);
    if (h && walk(h, e.code === 'KeyW' ? 1 : e.code === 'KeyS' ? -1 : dir)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  // a sideways swipe on a hall walks to the next / previous station
  $$('.hall__view').forEach((view) => {
    let sx = 0, sy = 0, on = false;
    view.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; on = true; }, { passive: true });
    view.addEventListener('touchend', (e) => {
      if (!on) return; on = false;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      const h = walkers().find((x) => x.sec.contains(view));
      if (h) walk(h, dx < 0 ? 1 : -1);
    }, { passive: true });
  });

  /* ---------- main loop ---------- */
  function loop(now) {
    const w = worlds[body.dataset.theme];
    w.sections.tick(now);
    hero.tick(now);
    w.proc.tick(now);
    w.hall.tick(now);
    if (w.hall.cur !== w.railOn && w.hall.cur >= 0) {
      w.railOn = w.hall.cur;
      w.rail.forEach((b, i) => b.classList.toggle('is-on', i === w.railOn));
    }
    w.occ.tick(now);
    w.foot.tick(now);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const w = worlds[body.dataset.theme];
      w.proc.layout(); w.hall.layout(); w.occ.measure(); w.foot.resize(); pour.resize();
    }, 150);
  });
  window.addEventListener('load', () => Object.values(worlds).forEach((w) => { w.proc.layout(); w.hall.layout(); w.occ.measure(); }));
})();
