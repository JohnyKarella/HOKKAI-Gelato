/* =============================================================
   HOKKAI — The process: your film in a soft frame
   • Opening (zoom-in parallax): the film starts in a small window
     in the middle with stills of the steps floating around it;
     scroll and it grows into its frame while the stills fly out.
   • The film is driven by scrolling only (no autoplay):
     down = forwards, up = backwards. The last frame lands exactly
     where the section ends, so the next section follows straight on.
   • The frame is not full screen. Its edges are feathered; while
     you scroll they soften further into a pale, see-through rim.
   • Layout: Ice Cream — film left, step card right;
             Hot Chocolate — card left, film right;
             phones — film on top, card below.
============================================================= */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = (n) => String(n).padStart(2, '0');
  const pad3 = (n) => String(n).padStart(3, '0');

  // frame numbers where each step of the film begins
  const FILMS = {
    ice: { count: 329, from: 12, to: 328, cuts: [12, 41, 85, 113, 162, 209, 254, 289] },
    choc: { count: 360, from: 0, to: 359, cuts: [0, 37, 132, 204, 251, 286] },
  };
  const FLOATS = [
    { x: -0.31, y: -0.25, w: 0.19, m: 2.6 }, { x: 0.3, y: -0.27, w: 0.16, m: 3.2 },
    { x: -0.34, y: 0.22, w: 0.16, m: 3.0 }, { x: 0.32, y: 0.24, w: 0.2, m: 2.4 },
    { x: -0.37, y: -0.02, w: 0.08, m: 3.8 }, { x: 0.375, y: -0.04, w: 0.08, m: 3.5 },
  ];
  const FLOATS_P = [
    { x: -0.27, y: -0.25, w: 0.3, m: 2.6 }, { x: 0.28, y: -0.26, w: 0.27, m: 3.2 },
    { x: -0.4, y: 0.0, w: 0.15, m: 3.0 }, { x: 0.4, y: -0.01, w: 0.15, m: 2.4 },
    { x: -0.02, y: -0.3, w: 0.14, m: 3.8 }, { x: 0.02, y: 0.12, w: 0.0001, m: 3.5 },
  ];

  /* frames load coarse-to-fine, so the film is watchable early */
  class Frames {
    constructor(dir, count, onProgress) {
      this.dir = dir; this.count = count; this.imgs = new Array(count); this.ok = new Uint8Array(count);
      this.done = 0; this.onProgress = onProgress; this.started = false;
    }
    start() {
      if (this.started) return; this.started = true;
      const order = [], seen = new Uint8Array(this.count);
      [24, 12, 6, 3, 2, 1].forEach((st) => { for (let i = 0; i < this.count; i += st) if (!seen[i]) { seen[i] = 1; order.push(i); } });
      let next = 0;
      const pump = () => {
        if (next >= order.length) return;
        const i = order[next++], im = new Image();
        im.decoding = 'async';
        im.onload = () => { this.ok[i] = 1; this.imgs[i] = im; this.done++; this.onProgress && this.onProgress(this.done / this.count); pump(); };
        im.onerror = () => { this.done++; pump(); };
        im.src = `${this.dir}/f${pad3(i + 1)}.webp`;
      };
      for (let k = 0; k < 6; k++) pump();
    }
    near(i) {
      i = clamp(Math.round(i), 0, this.count - 1);
      if (this.ok[i]) return this.imgs[i];
      for (let d = 1; d < this.count; d++) {
        if (i - d >= 0 && this.ok[i - d]) return this.imgs[i - d];
        if (i + d < this.count && this.ok[i + d]) return this.imgs[i + d];
      }
      return null;
    }
  }

  class ProcFilm {
    constructor(sec, items) {
      this.sec = sec; this.items = items; this.N = items.length;
      this.key = sec.dataset.pz; this.F = FILMS[this.key];
      this.span = this.F.to - this.F.from;
      this.stage = sec.querySelector('.pz__stage');
      this.win = sec.querySelector('.pz__win');
      this.canvas = sec.querySelector('.pz__canvas');
      this.ctx = this.canvas.getContext('2d');
      this.floats = [...sec.querySelectorAll('.pz__float')];
      this.intro = sec.querySelector('.pz__intro');
      this.card = sec.querySelector('.pz__card');
      this.loadEl = sec.querySelector('.pz__load');
      this.ring = sec.querySelector('.pz__ring');
      this.bar = sec.querySelector('.pz__bar');
      this.css = {};                   // last written style values, so we only touch the DOM on change
      this.dots = [...sec.querySelectorAll('[data-pz-go]')];
      this.q = (c) => sec.querySelector(c);
      this.dots.forEach((b) => b.addEventListener('click', () => this.jumpTo(this.F.cuts[+b.dataset.pzGo] + 2)));
      this.sets = {};
      this.f = this.F.from;            // the playhead (in frames), follows the scroll position
      this.soft = 0;                   // how strong the edge glow is (follows scroll speed)
      this.lastY = window.scrollY; this.ys = null;
      this.idx = -1; this.active = false; this.near = false;
      this.lastT = performance.now();
      new IntersectionObserver((es) => es.forEach((e) => {
        this.near = e.isIntersecting;
        if (e.isIntersecting) { this.layout(); this.frames.start(); }
      }), { rootMargin: '150% 0px 150% 0px' }).observe(sec);
      new IntersectionObserver((es) => es.forEach((e) => { this.active = e.isIntersecting; if (e.isIntersecting) { this.layout(); this.lastY = window.scrollY; } }),
        { rootMargin: '10% 0px 10% 0px' }).observe(sec);
      // re-measure when the page height changes (images, fonts) — instead of reading scrollHeight every frame
      if (window.ResizeObserver) new ResizeObserver(() => { if (this.near) this.layout(); }).observe(document.body);
      this.layout();
    }

    // write a style only when its value changed (each write costs a style recalc)
    set(el, prop, val, key) {
      if (this.css[key] === val) return;
      this.css[key] = val;
      if (prop.startsWith('--')) el.style.setProperty(prop, val); else el.style[prop] = val;
    }

    layout() {
      const vw = this.stage.clientWidth || window.innerWidth, vh = this.stage.clientHeight || window.innerHeight;
      this.vw = vw; this.vh = vh;
      this.mobile = vw <= 860;
      this.portrait = vh > vw;
      this.top = this.sec.getBoundingClientRect().top + window.scrollY;
      this.len = Math.max(1, this.sec.offsetHeight - window.innerHeight);
      this.introPx = vh * 0.9;
      // scroll range of the film: it starts as the opening finishes and ends right where the section ends
      this.filmA = this.introPx * 0.9;
      this.filmB = Math.max(this.filmA + 1, this.len - vh * 0.04);
      const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head-h')) || 66;
      const pad = clamp(vw * 0.04, 18, 64);
      // full screen: the film runs edge to edge, right up behind the logo and the menu bar
      const fx = 0, fy = 0, fw = vw, fh = vh;
      Object.assign(this, { fx, fy, fw, fh });
      const st = this.sec.style;
      st.setProperty('--fx', fx + 'px'); st.setProperty('--fy', fy + 'px');
      st.setProperty('--fw', fw + 'px'); st.setProperty('--fh', fh + 'px');
      // the frames are 1280×720 (404×720 upright) — a canvas much bigger than that only costs time, not sharpness
      const upright = vh > vw * 1.05, iw = upright ? 404 : 1280, ih = 720;
      const k = Math.min(window.devicePixelRatio || 1, 1.3 / Math.max(fw / iw, fh / ih));
      const cw = Math.round(fw * k), ch = Math.round(fh * k);
      if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; this.drawn = ''; }
      // the small 16:9 opening window in the middle, and how far it grows to fill the screen
      this.w0 = this.portrait ? vw * 0.62 : Math.min(vw * 0.3, vh * 0.42 * 16 / 9);
      this.h0 = this.w0 * 9 / 16;
      this.cover = Math.max(vw / this.w0, vh / this.h0);
      this.floats.forEach((f, k) => {
        const F = (this.portrait ? FLOATS_P : FLOATS)[k], w = F.w * vw;
        f.style.width = w + 'px';
        f.style.height = (this.portrait ? w * 1.25 : w * 0.75) + 'px';
      });
      // narrow frames use the upright crop of the film
      const dir = `assets/video-frames/${this.key}${upright ? '_m' : ''}`;
      if (!this.sets[dir]) {
        this.sets[dir] = new Frames(dir, this.F.count, (p) => {
          if (this.frames !== this.sets[dir]) return;
          this.loadEl.lastElementChild.textContent = Math.min(100, Math.round((p / 0.25) * 100)) + '%';
          if (p >= 0.25) this.loadEl.classList.add('is-done');
        });
      }
      if (this.frames !== this.sets[dir]) { this.frames = this.sets[dir]; this.drawn = ''; if (this.near) this.frames.start(); }
    }

    snap() { this.layout(); this.lastY = window.scrollY; this.ys = window.scrollY; }

    // scroll position (inside the section) ↔ film frame
    frameAt(rel) { return this.F.from + this.span * clamp((rel - this.filmA) / (this.filmB - this.filmA)); }
    relAt(f) { return this.filmA + (this.filmB - this.filmA) * clamp((f - this.F.from) / this.span); }

    // a step dot: scroll to where that step plays
    jumpTo(f) {
      const y = this.top + this.relAt(clamp(f, this.F.from, this.F.to)) + 1;
      window.HokkaiScroll ? window.HokkaiScroll.to(y) : window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    }

    setStep(i) {
      const it = this.items[i];
      this.q('.js-pz-num').textContent = pad(i + 1);
      this.q('.js-pz-title').textContent = it.name;
      this.q('.js-pz-line').textContent = it.line;
      this.q('.js-pz-stat').textContent = it.stat[0];
      this.q('.js-pz-stat2').textContent = it.stat[1];
      this.card.classList.remove('is-swap'); void this.card.offsetWidth; this.card.classList.add('is-swap');
      this.dots.forEach((d, k) => { d.classList.toggle('is-on', k === i); d.classList.toggle('is-past', k < i); });
    }

    // one frame per paint (no blending of two full-screen images)
    drawFrame(i, zoom) {
      const A = this.frames.near(i);
      if (!A) return null;
      const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
      const s = Math.max(W / A.naturalWidth, H / A.naturalHeight) * zoom;
      const w = A.naturalWidth * s, h = A.naturalHeight * s;
      c.drawImage(A, (W - w) / 2, (H - h) / 2, w, h);
      return A;
    }

    // repaint only when the visible frame (or the opening zoom) actually changes
    paint() {
      const i = clamp(Math.round(this.f), this.F.from, this.F.to);
      const A = this.frames.near(i);
      const z = this.zoom || 1;
      const tag = i + '|' + (A ? A.src : '') + '|' + z.toFixed(3) + '|' + this.canvas.width;
      if (!A || tag === this.drawn) return;
      this.drawn = tag;
      this.ctx.imageSmoothingEnabled = true; this.ctx.imageSmoothingQuality = 'medium';
      this.drawFrame(i, z);
    }

    tick(now) {
      const dts = Math.min(0.1, (now - this.lastT) / 1000);
      const dt = dts * 60;
      this.lastT = now;
      if (!this.active || this.sec.closest('[hidden]') || !this.vw) return;

      const y = window.scrollY;
      const dy = y - this.lastY; this.lastY = y;
      if (this.ys == null) this.ys = y;
      // a light follow so touch scrolling scrubs smoothly (mouse wheel is already smoothed by HokkaiScroll)
      const follow = reduce ? 1 : (window.HokkaiScroll && window.HokkaiScroll.smooth ? 0.35 : 0.2);
      this.ys += (y - this.ys) * (1 - Math.pow(1 - follow, dt));
      if (Math.abs(y - this.ys) < 0.5) this.ys = y;
      const rel = this.ys - this.top;
      const e = ease(rel / this.introPx);                 // 0 → 1 through the opening

      // the playhead comes from the scroll position only — no autoplay
      this.f = this.frameAt(rel);

      // the edge glow follows how fast you scroll (opacity only — cheap for the browser)
      const target = reduce ? 0 : clamp(Math.abs(dy) / 22);
      this.soft += (target - this.soft) * Math.min(1, (target > this.soft ? 0.25 : 0.05) * dt);
      if (this.soft < 0.004) this.soft = 0;
      if (this.ring) this.set(this.ring, 'opacity', this.soft.toFixed(2), 'ring');

      // the opening: small centre window → full screen; stills fly past
      if (e < 1) {
        const S = 1 + (this.cover - 1) * e;
        const w = Math.min(this.vw, this.w0 * S), h = Math.min(this.vh, this.h0 * S);
        this.set(this.win, 'clipPath', `inset(${((this.vh - h) / 2).toFixed(1)}px ${((this.vw - w) / 2).toFixed(1)}px round ${(26 * (1 - e)).toFixed(1)}px)`, 'clip');
      } else this.set(this.win, 'clipPath', 'none', 'clip');
      this.zoom = 1.3 - 0.3 * e;
      const fo = (1 - smooth(0.4, 0.8, e)).toFixed(3);
      this.floats.forEach((fl, k) => {
        const F = (this.portrait ? FLOATS_P : FLOATS)[k], m = 1 + F.m * e;
        this.set(fl, 'transform', `translate(-50%,-50%) translate3d(${(F.x * this.vw * m).toFixed(1)}px,${(F.y * this.vh * m).toFixed(1)}px,0) scale(${m.toFixed(3)})`, 'ft' + k);
        this.set(fl, 'opacity', fo, 'fo' + k);
        this.set(fl, 'visibility', +fo < 0.01 ? 'hidden' : '', 'fv' + k);
      });
      const io = 1 - smooth(0.04, 0.4, e);
      this.set(this.intro, 'opacity', io.toFixed(3), 'io');
      this.set(this.intro, 'transform', `translateY(${(-40 * e).toFixed(1)}px)`, 'it');
      this.set(this.intro, 'visibility', io < 0.01 ? 'hidden' : '', 'iv');
      const co = smooth(0.75, 1, e);
      this.set(this.card, 'opacity', co.toFixed(3), 'co');
      this.set(this.card, 'visibility', co < 0.01 ? 'hidden' : '', 'cv');
      this.set(this.sec, '--open', e.toFixed(3), 'open');

      this.paint();
      const c = this.F.cuts;
      let i = 0; while (i + 1 < c.length && this.f >= c[i + 1] - 1) i++;
      if (i !== this.idx) { this.idx = i; this.setStep(i); }
      if (this.bar) this.set(this.bar, 'transform', `scaleX(${((this.f - this.F.from) / this.span).toFixed(4)})`, 'bar');
    }
  }

  window.HokkaiProcZoom = ProcFilm;
})();
