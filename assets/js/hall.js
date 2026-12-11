/* =============================================================
   HOKKAI — The shop hall
   A walk-through shop built in real CSS 3D.
   • Ice Cream : a sunny gelato parlour — mint & cream marble
                 checker floor, subway tiles, striped awnings,
                 glass gelato counters with tubs, globe pendants
   • Chocolate : a chocolaterie — oak herringbone floor, walnut
                 panelling, brass lamps, marble-topped counters
                 with truffle trays and shelves of bars
   Scrolling walks you past each counter; the camera turns
   toward the one you are passing. Tap a counter's picture or
   sign for the full product story.
============================================================= */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = (n) => String(n).padStart(2, '0');

  // flavour colours for the tubs / trays in each counter
  const TUBS = {
    ice: [
      ['#f6eedd', '#efe2c6', '#fbf6ea', '#e8d8b8'],
      ['#c3d48f', '#b2c77b', '#d6e2a8', '#9fb86a'],
      ['#f6b2c0', '#f19aae', '#fbd0d8', '#e9839b'],
      ['#f8c96a', '#f5b947', '#fbd98e', '#efa933'],
      ['#6b3b26', '#5a301e', '#7d4a31', '#4a2616'],
      ['#fbf6ee', '#f3e9da', '#fffaf2', '#efe3d0'],
    ],
    choc: [
      ['#4a2414', '#5c2f1b', '#3b1c10', '#6a3a22'],
      ['#2e140a', '#3b1c10', '#24100a', '#45200f'],
      ['#7a4a2c', '#5c2f1b', '#8b5a38', '#4a2414'],
      ['#a86f45', '#93603b', '#b98152', '#7d4a2c'],
      ['#3b1c10', '#2e140a', '#4a2414', '#24100a'],
      ['#5c2f1b', '#2e140a', '#7a4a2c', '#3b1c10'],
    ],
  };

  class Hall {
    constructor(sec, items, onOpen) {
      this.sec = sec;
      this.kind = sec.dataset.hall;
      this.items = items;
      this.onOpen = onOpen;
      this.view = sec.querySelector('.hall__view');
      this.world = sec.querySelector('.hall__world');
      this.titleEl = sec.querySelector('.hall__title');
      this.stepEl = sec.querySelector('.hall__step');
      this.you = sec.querySelector('.hall__you');
      this.dotsEl = sec.querySelector('.hall__dots');
      this.countEl = sec.querySelector('.js-hall-count');
      this.cur = 0; this.yaw = 0; this.camZ = 0; this.camX = 0;
      this.active = false;
      this.lastT = performance.now();
      this.build();
      sec.querySelector('[data-hall-prev]').addEventListener('click', () => this.go(this.nearest() - 1));
      sec.querySelector('[data-hall-next]').addEventListener('click', () => this.go(this.nearest() + 1));
      new IntersectionObserver((es) => es.forEach((e) => { this.active = e.isIntersecting; if (e.isIntersecting) this.layout(); }), { rootMargin: '40% 0px' }).observe(sec);
      window.addEventListener('pointermove', (e) => { this.mx = e.clientX / window.innerWidth - 0.5; this.my = e.clientY / window.innerHeight - 0.5; }, { passive: true });
      this.mx = this.my = 0; this.lx = this.ly = 0;
    }

    geom() {
      const w = window.innerWidth;
      const m = w <= 700;
      return {
        m,
        P: m ? 640 : 900,
        HW: m ? 600 : 980,          // half width of the shop
        FY: m ? 330 : 390,          // floor (below eye)
        CY: m ? -700 : -720,        // ceiling (above eye)
        PX: m ? 260 : 450,          // counter distance from centre
        ROT: m ? 28 : 24,           // counters turn toward the visitor
        GAP: m ? 860 : 820,         // spacing along the shop
        Z0: m ? 1250 : 1150,        // first counter
        PW: m ? 460 : 600, PH: m ? 640 : 760,
        CH: m ? 210 : 240, CD: m ? 130 : 160,
        VIEW: m ? 860 : 800,        // camera stops this far before a counter
      };
    }

    el(parent, cls, css, html = '') {
      const d = document.createElement('div');
      d.className = cls;
      Object.assign(d.style, css);
      if (html) d.innerHTML = html;
      parent.appendChild(d);
      return d;
    }

    build() {
      const g = this.G = this.geom();
      const K = this.kind;
      const n = this.items.length;
      this.zs = this.items.map((_, i) => -(g.Z0 + i * g.GAP));
      const L = g.Z0 + (n - 1) * g.GAP + 1500;
      this.L = L;
      const H = g.FY - g.CY;
      const W = this.world;
      W.innerHTML = '';
      W.className = `hall__world hall__world--${K}`;
      const back = 800;
      const len = L + back;
      const el = (cls, css, html) => this.el(W, cls, css, html);

      // ---- floor, ceiling, walls, end wall ----
      el('hw hw--floor', { width: g.HW * 2 + 'px', height: len + 'px', transformOrigin: '0 0', transform: `translate3d(${-g.HW}px, ${g.FY}px, ${back}px) rotateX(-90deg)` }, '<i class="hw__sheen"></i>');
      el('hw hw--ceil', { width: g.HW * 2 + 'px', height: len + 'px', transformOrigin: '0 0', transform: `translate3d(${-g.HW}px, ${g.CY}px, ${back}px) rotateX(-90deg)` });
      const wallHTML = (right) => `
        <i class="hw__upper"></i><i class="hw__lower"></i><i class="hw__rail"></i><i class="hw__crown"></i><i class="hw__skirt"></i><i class="hw__ao"></i>`;
      const lw = el('hw hw--wall hw--left', { width: len + 'px', height: H + 'px', transformOrigin: '0 0', transform: `translate3d(${-g.HW}px, ${g.CY}px, ${back}px) rotateY(90deg)` }, wallHTML(false));
      const rw = el('hw hw--wall hw--right', { width: len + 'px', height: H + 'px', transformOrigin: '0 0', transform: `translate3d(${g.HW}px, ${g.CY}px, ${back}px) rotateY(90deg)` }, wallHTML(true));

      // wall dressing: windows on the right wall, shelves + lamps on the left
      const step = 760;
      for (let x = 500; x < len - 700; x += step) {
        this.el(rw, 'hw-win', { left: x + 'px' }, '<i class="hw-win__sky"></i><i class="hw-win__bars"></i><i class="hw-win__sill"></i>');
        if (((x / step) | 0) % 2 === 0) {
          const sh = this.el(lw, 'hw-shelf', { left: x + 'px' });
          sh.innerHTML = this.shelfItems();
          this.el(lw, 'hw-shelf hw-shelf--low', { left: x + 'px' }).innerHTML = this.shelfItems(true);
        } else {
          this.el(lw, 'hw-poster', { left: x + 60 + 'px' }, `<img src="${this.items[((x / step) | 0) % n].img}" alt="" loading="lazy"/>`);
        }
        this.el(lw, 'hw-sconce', { left: x + step / 2 + 'px' });
        this.el(rw, 'hw-sconce', { left: x + step / 2 + 'px' });
      }

      // the far end of the shop: sign, menu board, doorway
      const menuRows = this.items.map((it) => `<li><span>${it.name}</span><b>${it.price}</b></li>`).join('');
      el('hw hw--end', { width: g.HW * 2 + 'px', height: H + 'px', transform: `translate3d(${-g.HW}px, ${g.CY}px, ${-L}px)` },
        `<i class="hw__upper"></i><i class="hw__lower"></i><i class="hw__rail"></i>
         <div class="hw-door"><i></i></div>
         <div class="hw-neon">HOKKAI<small>${K === 'ice' ? 'gelato · since 2019' : 'chocolat · since 2019'}</small></div>
         <div class="hw-board hw-board--l"><h5>${K === 'ice' ? 'Today’s flavours' : 'Tonight’s pours'}</h5><ul>${menuRows}</ul></div>
         <div class="hw-board hw-board--r"><h5>${K === 'ice' ? 'Cones & cups' : 'Take home'}</h5><ul>${K === 'ice'
          ? '<li><span>Single</span><b>₹ 180</b></li><li><span>Double</span><b>₹ 320</b></li><li><span>Waffle cone</span><b>+ ₹ 40</b></li><li><span>Pint</span><b>₹ 650</b></li>'
          : '<li><span>Bar · 80 g</span><b>₹ 450</b></li><li><span>Drops · 250 g</span><b>₹ 340</b></li><li><span>Drinking · 250 g</span><b>₹ 620</b></li><li><span>Gift tin</span><b>₹ 1,250</b></li>'}</ul></div>`);

      // ceiling lights running down the shop
      for (let z = 200; z < L - 400; z += 520) {
        el('hw-cove', { width: '220px', height: '220px', transform: `translate3d(-110px, ${g.CY + 1}px, ${-z}px) rotateX(-90deg)` });
      }

      // ---- counters ----
      this.frames = this.items.map((it, i) => {
        const side = i % 2 ? 1 : -1;
        const x = side * g.PX, z = this.zs[i];
        const shadow = el('hw-shadow', { width: g.PW * 1.25 + 'px', height: '340px', transformOrigin: '50% 0', transform: `translate3d(${x - g.PW * 0.625}px, ${g.FY - 1}px, ${z + 120}px) rotateX(-90deg) rotateZ(${-side * g.ROT}deg)` });
        const pool = el('hw-pool', { width: g.PW * 1.6 + 'px', height: g.PW * 1.1 + 'px', transformOrigin: '50% 0', transform: `translate3d(${x - g.PW * 0.8}px, ${g.FY - 2}px, ${z + 360}px) rotateX(-90deg)` });
        const grp = el('hw-st', { transform: `translate3d(${x}px, ${g.FY}px, ${z}px) rotateY(${-side * g.ROT}deg)` });
        this.station(grp, it, i, g);
        grp.querySelector('.hw-frame').addEventListener('click', () => this.open(i));
        grp.querySelector('.hw-plaque').addEventListener('click', () => this.open(i));
        return { el: grp, shadow, pool, side, z };
      });

      // minimap
      this.dotsEl.innerHTML = this.items.map((_, i) => {
        const mx = this.mapX(-this.zs[i]);
        return `<circle cx="${mx}" cy="${i % 2 ? 42 : 22}" r="3.2"></circle>`;
      }).join('');
      this.layout();
    }

    shelfItems(low) {
      const K = this.kind;
      let h = '<i class="hw-shelf__plank"></i><div class="hw-shelf__row">';
      for (let k = 0; k < 7; k++) {
        if (K === 'ice') {
          h += low ? `<span class="jar" style="--c:${['#f6b2c0', '#c3d48f', '#f8c96a', '#fbf6ee', '#a8d8ea'][k % 5]}"></span>`
                   : `<span class="cone"><b style="--c:${['#f6b2c0', '#c3d48f', '#f8c96a', '#fbf6ee', '#6b3b26'][k % 5]}"></b></span>`;
        } else {
          h += low ? `<span class="tin" style="--c:${['#7d1f2b', '#21443a', '#b07a3e', '#3b1f12', '#5a2d6b'][k % 5]}"></span>`
                   : `<span class="bar" style="--c:${['#7d1f2b', '#b07a3e', '#21443a', '#e9d6bf', '#3b1f12'][k % 5]}"></span>`;
        }
      }
      return h + '</div>';
    }

    station(grp, it, i, g) {
      const K = this.kind;
      const PW = g.PW, PH = g.PH, CW = PW * 0.94, CH = g.CH, CD = g.CD;
      const zf = 130;                 // counter front z (relative)
      const e = (cls, css, html) => this.el(grp, cls, css, html);
      // the back panel
      const [rw, rh] = it.ratio.split('/').map(Number);
      const maxW = PW * 0.66, maxH = PH * 0.36;
      let fw = maxW, fh = (maxW * rh) / rw;
      if (fh > maxH) { fh = maxH; fw = (maxH * rw) / rh; }
      e('hw-panel', { width: PW + 'px', height: PH + 'px', transform: `translate3d(${-PW / 2}px, ${-PH}px, -40px)` }, `
        <div class="hw-awning"></div>
        <div class="hw-panel__in">
          <button class="hw-frame" style="width:${fw}px;height:${fh}px" aria-label="Open ${it.name}">
            <img src="${it.img}" alt="${it.name}" loading="lazy"/><span class="hw-frame__glass"></span>
          </button>
        </div>`);
      // panel sides (thickness)
      e('hw-panel__side', { width: '40px', height: PH + 'px', transformOrigin: '0 0', transform: `translate3d(${-PW / 2}px, ${-PH}px, -40px) rotateY(90deg)` });
      e('hw-panel__side', { width: '40px', height: PH + 'px', transformOrigin: '0 0', transform: `translate3d(${PW / 2}px, ${-PH}px, -40px) rotateY(90deg)` });
      // the counter: front, top, sides
      e('hw-cnt hw-cnt--front', { width: CW + 'px', height: CH + 'px', transform: `translate3d(${-CW / 2}px, ${-CH}px, ${zf}px)` },
        `<i></i><i></i><i></i><div class="hw-plaque"><strong>${it.name}</strong><span>${it.cat} · ${it.year}</span><em>${it.price}</em></div>`);
      e('hw-cnt hw-cnt--top', { width: CW + 24 + 'px', height: CD + 18 + 'px', transformOrigin: '0 0', transform: `translate3d(${-CW / 2 - 12}px, ${-CH}px, ${zf + 14}px) rotateX(-90deg)` });
      e('hw-cnt hw-cnt--edge', { width: CW + 24 + 'px', height: '14px', transform: `translate3d(${-CW / 2 - 12}px, ${-CH}px, ${zf + 14}px)` });
      e('hw-cnt hw-cnt--side', { width: CD + 'px', height: CH + 'px', transformOrigin: '0 0', transform: `translate3d(${-CW / 2}px, ${-CH}px, ${zf}px) rotateY(90deg)` });
      e('hw-cnt hw-cnt--side', { width: CD + 'px', height: CH + 'px', transformOrigin: '0 0', transform: `translate3d(${CW / 2}px, ${-CH}px, ${zf}px) rotateY(90deg)` });
      // the display: tubs (gelato) or trays (chocolate) behind sloped glass
      const cols = TUBS[K][i % TUBS[K].length];
      const VW = CW - 40, VH = K === 'ice' ? 120 : 100;
      const tubs = cols.map((c, k) => K === 'ice'
        ? `<span class="tub" style="--c:${c}"><b></b></span>`
        : `<span class="tray" style="--c:${c}">${'<b></b>'.repeat(5)}</span>`).join('');
      e('hw-case__items', { width: VW + 'px', height: VH + 'px', transform: `translate3d(${-VW / 2}px, ${-CH - VH}px, ${zf - 30}px)` }, tubs);
      e('hw-case__glass', { width: VW + 8 + 'px', height: VH + 40 + 'px', transformOrigin: '0 100%', transform: `translate3d(${-VW / 2 - 4}px, ${-CH - VH - 40}px, ${zf + 6}px) rotateX(24deg)` });
      e('hw-case__lid', { width: VW + 8 + 'px', height: '64px', transformOrigin: '0 0', transform: `translate3d(${-VW / 2 - 4}px, ${-CH - VH - 32}px, ${zf - 46}px) rotateX(-90deg)` });
      // pendant lamps over the counter
      const lampY = -CH - (K === 'ice' ? 300 : 330);
      const cord = (g.CY - g.FY) - lampY;          // negative: up to the ceiling
      [-CW * 0.43, CW * 0.43].forEach((lx) => {
        e('hw-lamp', { transform: `translate3d(${lx - 40}px, ${lampY}px, ${zf - 40}px)` }, `<i class="hw-lamp__cord" style="height:${-cord}px"></i><i class="hw-lamp__shade"></i><i class="hw-lamp__glow"></i>`);
      });
    }

    mapX(dist) { return 14 + (dist / (this.L - 600)) * 172; }

    layout() {
      const vh = window.innerHeight;
      this.vh = vh;
      this.top = this.sec.getBoundingClientRect().top + window.scrollY;
      this.len = this.sec.offsetHeight - vh;
      const g = this.G;
      this.camMax = -this.zs[this.zs.length - 1] - g.VIEW;
      this.stops = this.zs.map((z) => clamp((-z - g.VIEW) / this.camMax));
      if (this.lastW !== window.innerWidth) { this.lastW = window.innerWidth; const ng = this.geom(); if (ng.P !== g.P) this.build(); }
      this.view.style.perspective = this.G.P + 'px';
    }

    nearest() {
      const p = clamp((window.scrollY - this.top) / this.len);
      let best = 0, bd = 9;
      this.stops.forEach((s, i) => { const d = Math.abs(s - p); if (d < bd) { bd = d; best = i; } });
      return best;
    }

    go(i) {
      i = Math.max(0, Math.min(this.items.length - 1, i));
      const y = this.top + this.stops[i] * this.len;
      window.HokkaiScroll ? window.HokkaiScroll.to(y) : window.scrollTo(0, y);
    }

    open(i) {
      this.go(i);
      this.onOpen && this.onOpen(this.items, i);
    }

    snap() { this.layout(); this.camZ = null; }

    tick(now) {
      const dt = Math.min(3, (now - this.lastT) / 16.67);
      this.lastT = now;
      if (!this.active || this.sec.closest('[hidden]')) return;
      const g = this.G;
      const p = clamp((window.scrollY - this.top) / this.len);
      const target = p * this.camMax;
      const k = reduce ? 1 : 1 - Math.pow(1 - 0.09, dt);
      if (this.camZ == null) this.camZ = target;
      this.camZ += (target - this.camZ) * k;

      // which counter are we approaching? turn toward it, drift to its side
      let yawT = 0, xT = 0, near = 0, nd = 1e9;
      this.frames.forEach((f, i) => {
        const dist = -f.z - this.camZ;
        const w = smooth(g.VIEW + 900, g.VIEW, dist) * (1 - smooth(g.VIEW - 120, g.VIEW - 520, dist));
        yawT += f.side * 9 * w;
        xT += f.side * g.PX * 0.2 * w;
        if (Math.abs(dist - g.VIEW) < nd) { nd = Math.abs(dist - g.VIEW); near = i; }
        // counters you have walked past fade away instead of clipping through the camera
        const vis = smooth(80, 420, dist);
        if (Math.abs(vis - (f.vis ?? -1)) > 0.004) {
          f.vis = vis;
          f.el.style.opacity = vis.toFixed(3);
          f.shadow.style.opacity = vis.toFixed(3);
          f.pool.style.opacity = vis.toFixed(3);
          f.el.style.visibility = vis < 0.01 ? 'hidden' : '';
        }
      });
      this.lx += (this.mx - this.lx) * 0.05; this.ly += (this.my - this.ly) * 0.05;
      yawT += this.lx * 5;
      this.yaw += (yawT - this.yaw) * (reduce ? 1 : 1 - Math.pow(1 - 0.05, dt));
      this.camX += (xT - this.camX) * (reduce ? 1 : 1 - Math.pow(1 - 0.05, dt));
      const pitch = this.ly * 2.5;
      const bob = reduce ? 0 : Math.sin(this.camZ / 260) * 3;

      this.world.style.transform =
        `translateZ(${g.P}px) rotateX(${pitch.toFixed(3)}deg) rotateY(${this.yaw.toFixed(3)}deg) translateZ(${-g.P}px) ` +
        `translate3d(${(-this.camX).toFixed(1)}px, ${bob.toFixed(1)}px, ${this.camZ.toFixed(1)}px)`;

      this.titleEl.style.opacity = (1 - smooth(0.02, 0.12, p)).toFixed(3);
      if (this.stepEl) this.stepEl.style.opacity = smooth(0.08, 0.16, p).toFixed(3);
      this.titleEl.style.transform = `translate3d(0, ${(smooth(0.02, 0.12, p) * -20).toFixed(1)}px, 0)`;
      this.you.setAttribute('cx', this.mapX(this.camZ + 500).toFixed(1));
      this.you.setAttribute('cy', (32 + (this.camX / g.PX) * 20).toFixed(1));
      if (near !== this.cur) {
        this.cur = near;
        this.countEl.textContent = `${pad(near + 1)} / ${pad(this.items.length)}`;
        [...this.dotsEl.children].forEach((c, i) => c.classList.toggle('is-on', i === near));
      }
    }
  }

  /* ---------- detail view ---------- */
  function Detail() {
    const el = document.getElementById('detail');
    const $ = (s) => el.querySelector(s);
    let list = [], idx = 0;
    function fill() {
      const it = list[idx];
      const [rw, rh] = it.ratio.split('/').map(Number);
      $('.detail__frame').style.aspectRatio = `${rw}/${rh}`;
      $('.detail__frame img').src = it.img;
      $('.detail__frame img').alt = it.name;
      $('.detail__slug').textContent = `${pad(idx + 1)} — ${it.cat}`;
      $('.detail__name').textContent = it.name;
      $('.detail__blurb').textContent = it.blurb;
      $('.js-taste').textContent = it.taste;
      $('.js-making').textContent = it.making;
      $('.js-pairs').textContent = it.pairs;
      $('.detail__specs').innerHTML = [['Price', it.price], ...it.specs, ['Year', it.year]]
        .map(([a, b]) => `<div><span>${a}</span><strong>${b}</strong></div>`).join('');
      $('.detail__order').dataset.product = it.name;
      $('.detail__scroll').scrollTop = 0;
      el.classList.remove('is-swap'); void el.offsetWidth; el.classList.add('is-swap');
    }
    function open(items, i) {
      list = items; idx = i; fill();
      el.classList.add('is-open');
      el.setAttribute('aria-hidden', 'false');
      window.HokkaiScroll && window.HokkaiScroll.lock(true);
      document.body.classList.add('detail-open');
    }
    function close() {
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
      window.HokkaiScroll && window.HokkaiScroll.lock(false);
      document.body.classList.remove('detail-open');
    }
    $('.detail__close').addEventListener('click', close);
    $('.detail__prev').addEventListener('click', () => { idx = (idx - 1 + list.length) % list.length; fill(); });
    $('.detail__next').addEventListener('click', () => { idx = (idx + 1) % list.length; fill(); });
    el.addEventListener('click', (e) => { if (e.target === el || e.target.classList.contains('detail__wall')) close(); });
    document.addEventListener('keydown', (e) => {
      if (!el.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') { idx = (idx + 1) % list.length; fill(); }
      if (e.key === 'ArrowLeft') { idx = (idx - 1 + list.length) % list.length; fill(); }
    });
    return { open, close };
  }

  window.HokkaiHall = Hall;
  window.HokkaiDetail = Detail;
})();
