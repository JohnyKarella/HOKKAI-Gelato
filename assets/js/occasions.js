/* =============================================================
   HOKKAI — Occasions
   A pinned, scroll-driven carousel: the occasion cards turn on
   a 3D arc as you scroll, the title rises word by word, the
   price counts up, the room tint and the giant word behind
   change with each occasion, and a particle layer (sprinkles
   for gelato, cocoa dust and curls for chocolate) bursts each
   time a new card arrives.
============================================================= */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICE_COLS = ['#ff7fa0', '#ffd25e', '#7fd6b8', '#8fb8ff', '#ffffff', '#c58cff', '#ff9e6b'];
  const CHOC_COLS = ['#3b1c10', '#5c2f1b', '#7a4a2c', '#a86f45', '#d8b38a', '#2a140b'];

  class Occasions {
    constructor(sec, kind) {
      this.sec = sec; this.kind = kind;
      this.pin = sec.querySelector('.occ__pin');
      this.cards = [...sec.querySelectorAll('.ocard')];
      this.imgs = this.cards.map((c) => c.querySelector('img'));
      this.infos = [...sec.querySelectorAll('.oinfo')];
      this.word = sec.querySelector('.occ__word');
      this.dots = [...sec.querySelectorAll('[data-occ-go]')];
      this.cv = sec.querySelector('.occ__fx');
      this.ctx = this.cv.getContext('2d');
      this.n = this.cards.length;
      this.fs = 0; this.cur = -1; this.lastT = performance.now(); this.lastY = window.scrollY; this.vel = 0;
      this.parts = [];
      this.active = false;
      new IntersectionObserver((es) => es.forEach((e) => { this.active = e.isIntersecting; if (e.isIntersecting) this.measure(); }), { rootMargin: '20% 0px' }).observe(sec);
      this.dots.forEach((b) => b.addEventListener('click', () => this.go(+b.dataset.occGo)));
      sec.querySelector('[data-occ-prev]').addEventListener('click', () => this.go(Math.max(0, this.cur - 1)));
      sec.querySelector('[data-occ-next]').addEventListener('click', () => this.go(Math.min(this.n - 1, this.cur + 1)));
      this.cards.forEach((c, i) => c.addEventListener('click', () => this.go(i)));
      // tilt the active card toward the pointer
      this.tx = 0; this.ty = 0; this.mx = 0; this.my = 0;
      this.pin.addEventListener('pointermove', (e) => { const r = this.pin.getBoundingClientRect(); this.tx = (e.clientX - r.left) / r.width - 0.5; this.ty = (e.clientY - r.top) / r.height - 0.5; });
      this.pin.addEventListener('pointerleave', () => { this.tx = this.ty = 0; });
      this.measure();
      for (let i = 0; i < 40; i++) this.spawn(Math.random() * this.W, Math.random() * this.H, false);
    }

    measure() {
      const vh = window.innerHeight;
      this.vh = vh;
      this.top = this.sec.getBoundingClientRect().top + window.scrollY;
      this.len = Math.max(1, this.sec.offsetHeight - vh);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.W = this.pin.clientWidth || window.innerWidth; this.H = this.pin.clientHeight || vh;
      this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.mobile = window.innerWidth <= 860;
    }

    go(i) {
      const y = this.top + (i / (this.n - 1)) * this.len;
      window.HokkaiScroll ? window.HokkaiScroll.to(y) : window.scrollTo(0, y);
    }

    spawn(x, y, burst) {
      const ice = this.kind === 'ice';
      const a = Math.random() * Math.PI * 2, sp = burst ? 2 + Math.random() * 5 : 0.2 + Math.random() * 0.4;
      this.parts.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (burst ? 2 : 0),
        r: ice ? 3 + Math.random() * 3 : 1 + Math.random() * 2.6,
        len: ice ? 9 + Math.random() * 8 : 0,
        rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.12,
        c: ice ? ICE_COLS[(Math.random() * ICE_COLS.length) | 0] : CHOC_COLS[(Math.random() * CHOC_COLS.length) | 0],
        curl: !ice && Math.random() < 0.28,
        life: burst ? 1 : 2, burst,
        a: 0,
      });
    }

    count(el) {
      const to = +el.dataset.count || 0;
      const start = performance.now(), D = reduce ? 1 : 1100;
      const fmt = (v) => '₹ ' + Math.round(v).toLocaleString('en-IN');
      const step = (now) => {
        const t = clamp((now - start) / D), e = 1 - Math.pow(1 - t, 3);
        el.textContent = fmt(to * e);
        if (t < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    tick(now) {
      const dt = Math.min(3, (now - this.lastT) / 16.67);
      this.lastT = now;
      if (!this.active || this.sec.closest('[hidden]')) return;
      const y = window.scrollY;
      this.vel += ((y - this.lastY) - this.vel) * 0.2; this.lastY = y;
      const p = clamp((y - this.top) / this.len);
      const raw = p * (this.n - 1);
      const i0 = Math.min(this.n - 2, Math.floor(raw)), fr = raw - i0;
      const f = i0 + smooth(0.22, 0.78, fr);
      this.fs += (f - this.fs) * (reduce ? 1 : 1 - Math.pow(1 - 0.12, dt));
      this.mx += (this.tx - this.mx) * 0.08; this.my += (this.ty - this.my) * 0.08;

      // cards on a turning arc
      const X = this.mobile ? Math.min(this.W * 0.42, 240) : Math.min(this.W * 0.15, 230); // keep the arc inside the frame
      this.cards.forEach((c, i) => {
        const d = i - this.fs, ad = Math.abs(d);
        const tilt = ad < 0.5 ? (1 - ad * 2) : 0;
        c.style.transform =
          `translate3d(${(d * X).toFixed(1)}px, ${(ad * ad * 26).toFixed(1)}px, ${(-ad * 260).toFixed(1)}px) ` +
          `rotateY(${(d * -32 + this.mx * 12 * tilt).toFixed(2)}deg) rotateX(${(-this.my * 9 * tilt).toFixed(2)}deg) rotateZ(${(d * 3).toFixed(2)}deg)`;
        c.style.opacity = (1 - smooth(1.3, 2.3, ad)).toFixed(3);
        c.style.zIndex = String(100 - Math.round(ad * 10));
        c.style.setProperty('--sh', (50 + d * 60 + this.mx * 40).toFixed(1) + '%');
        c.style.setProperty('--dim', (smooth(0, 1, ad) * 0.35).toFixed(3));
        this.imgs[i].style.transform = `translate3d(${(d * -9).toFixed(2)}%, 0, 0) scale(1.18)`;
      });
      // giant word behind
      this.word.style.transform = `translate3d(${(-this.fs * 100).toFixed(3)}vw, 0, 0)`;

      const a = Math.round(this.fs);
      if (a !== this.cur) {
        this.cur = a;
        this.infos.forEach((el, i) => el.classList.toggle('is-on', i === a));
        this.cards.forEach((el, i) => el.classList.toggle('is-on', i === a));
        this.dots.forEach((el, i) => el.classList.toggle('is-on', i === a));
        this.sec.style.setProperty('--tint', getComputedStyle(this.cards[a]).getPropertyValue('--tint'));
        const pr = this.infos[a].querySelector('[data-count]');
        if (pr) this.count(pr);
        // a little burst from the arriving card
        const r = this.cards[a].getBoundingClientRect(), pr2 = this.pin.getBoundingClientRect();
        const cx = r.left - pr2.left + r.width / 2, cy = r.top - pr2.top + r.height * 0.4;
        if (!reduce) for (let k = 0; k < 34; k++) this.spawn(cx + (Math.random() - 0.5) * r.width * 0.6, cy + (Math.random() - 0.5) * r.height * 0.5, true);
      }
      this.draw(dt);
    }

    draw(dt) {
      const x = this.ctx, W = this.W, H = this.H, ice = this.kind === 'ice';
      x.clearRect(0, 0, W, H);
      const push = clamp(this.vel * 0.04, -3, 3);
      this.parts = this.parts.filter((q) => {
        if (q.burst) { q.vy += 0.12 * dt; q.vx *= 0.985; q.life -= 0.009 * dt; q.a = Math.min(1, q.life * 2); }
        else {
          q.vy += (ice ? 0.004 : -0.003) * dt;
          q.vy = clamp(q.vy, -0.8, 0.8);
          q.a = Math.min(1, q.a + 0.01 * dt);
          if (q.y > H + 20) q.y = -20; if (q.y < -20) q.y = H + 20;
          if (q.x > W + 20) q.x = -20; if (q.x < -20) q.x = W + 20;
        }
        q.x += q.vx * dt; q.y += (q.vy - push) * dt; q.rot += q.vr * dt;
        x.save(); x.translate(q.x, q.y); x.rotate(q.rot); x.globalAlpha = q.a * (q.burst ? 1 : (ice ? 0.75 : 0.55));
        if (ice) {
          x.fillStyle = q.c;
          x.beginPath(); x.roundRect ? x.roundRect(-q.len / 2, -q.r / 2, q.len, q.r, q.r / 2) : x.rect(-q.len / 2, -q.r / 2, q.len, q.r); x.fill();
          x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(-q.len / 2 + 2, -q.r / 2 + 0.6, q.len - 4, 1);
        } else if (q.curl) {
          x.strokeStyle = q.c; x.lineWidth = 2.4; x.lineCap = 'round';
          x.beginPath(); x.arc(0, 0, 6 + q.r * 2, 0.2, 3.6); x.stroke();
          x.strokeStyle = 'rgba(255,230,200,.35)'; x.lineWidth = 0.8; x.beginPath(); x.arc(0, 0, 5 + q.r * 2, 0.4, 2.8); x.stroke();
        } else {
          x.fillStyle = q.c; x.beginPath(); x.arc(0, 0, q.r, 0, 6.283); x.fill();
        }
        x.restore();
        return !q.burst || q.life > 0;
      });
    }
  }

  window.HokkaiOccasions = Occasions;
})();
