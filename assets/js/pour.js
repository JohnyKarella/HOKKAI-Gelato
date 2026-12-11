/* =============================================================
   HOKKAI — Liquid pour renderer
   Draws a realistic sheet of milk / chocolate falling across a
   canvas, textured with real liquid photography, with a glossy
   lip, hanging drips and splash droplets.
   pour.draw(p)  p: 0 → 1   (0 & 1 = nothing visible, ~0.5 = fully covered)
============================================================= */
(function () {
  const TEX = {};
  function loadTex(src) {
    if (TEX[src]) return TEX[src];
    const img = new Image();
    img.src = src;
    TEX[src] = img;
    return img;
  }

  const PRESETS = {
    milk: {
      tex: 'assets/img/tex-milk.jpg',
      base: '#f4efe6',
      lip: 'rgba(255,255,255,0.95)',
      lipDark: 'rgba(150,140,120,0.35)',
      shadow: 'rgba(60,50,30,0.28)',
      dropCore: '#ffffff',
      dropEdge: '#d9d2c4',
      dripCount: 6,
    },
    choc: {
      tex: 'assets/img/tex-choc.jpg',
      base: '#3a1d12',
      lip: 'rgba(255,214,180,0.55)',
      lipDark: 'rgba(0,0,0,0.55)',
      shadow: 'rgba(0,0,0,0.55)',
      dropCore: '#8a5236',
      dropEdge: '#2a120a',
      dripCount: 5,
    },
  };

  function rand(seed) {
    // deterministic pseudo random
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  class Pour {
    constructor(canvas, kind = 'milk', opts = {}) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.kind = kind;
      this.cfg = Object.assign({}, PRESETS[kind], opts);
      this.tex = loadTex(this.cfg.tex);
      this.seed = opts.seed || 7;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.drops = [];
      this.lastP = 0;
      this.resize();
    }

    setKind(kind) {
      this.kind = kind;
      this.cfg = Object.assign({}, PRESETS[kind]);
      this.tex = loadTex(this.cfg.tex);
    }

    resize() {
      const r = this.c.getBoundingClientRect();
      this.w = Math.max(1, r.width);
      this.h = Math.max(1, r.height);
      this.c.width = Math.round(this.w * this.dpr);
      this.c.height = Math.round(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.buildDrips();
    }

    buildDrips() {
      const R = rand(this.seed * 977 + 13);
      const n = this.cfg.dripCount + Math.round(this.w / 520);
      this.drips = [];
      for (let i = 0; i < n; i++) {
        this.drips.push({
          x: (i + 0.15 + R() * 0.7) / n,
          w: 0.012 + R() * 0.018,
          len: 0.05 + R() * 0.17,
          delay: R() * 0.25,
        });
      }
    }

    /* bottom (leading) edge offset at x (0..1) — a soft, heavy undulation */
    leadEdge(x, t) {
      const H = this.h;
      return (
        Math.sin(x * 4.2 + t * 0.6 + this.seed) * H * 0.022 +
        Math.sin(x * 9.3 - t * 0.9) * H * 0.008 +
        Math.sin(x * 1.7 + t * 0.3) * H * 0.03
      );
    }

    /* teardrop drips hanging from the leading edge (added as sub-paths, clockwise) */
    dripPath(ctx, lead, time, grow) {
      const W = this.w, H = this.h;
      this.dripGeo = [];
      for (const d of this.drips) {
        const g = smooth(d.delay, d.delay + 0.6, grow);
        if (g < 0.02) continue;
        const x = d.x * W;
        const y0 = lead + this.leadEdge(d.x, time) - H * 0.02;
        const L = d.len * H * g + H * 0.02;
        const r = Math.max(3, d.w * W * 0.55) * (0.55 + 0.45 * g);
        const neck = r * 0.55;
        const shoulder = r * 2.4;
        const cy = y0 + L;
        ctx.moveTo(x + shoulder, y0);
        ctx.bezierCurveTo(x + shoulder * 0.35, y0 + 2, x + neck, y0 + L * 0.35, x + neck, cy - r * 1.3);
        ctx.bezierCurveTo(x + neck, cy - r * 0.9, x + r, cy - r * 0.7, x + r, cy);
        ctx.arc(x, cy, r, 0, Math.PI, false);
        ctx.bezierCurveTo(x - r, cy - r * 0.7, x - neck, cy - r * 0.9, x - neck, cy - r * 1.3);
        ctx.bezierCurveTo(x - neck, y0 + L * 0.35, x - shoulder * 0.35, y0 + 2, x - shoulder, y0);
        ctx.closePath();
        this.dripGeo.push({ x, cy, r, g });
      }
    }

    tailEdge(x, t) {
      const H = this.h;
      return (
        Math.sin(x * 5.3 - t * 0.7 + this.seed * 2) * H * 0.035 +
        Math.sin(x * 11.1 + t * 1.1) * H * 0.015
      );
    }

    spawnDrops(leadY, strength) {
      if (this.drops.length > 60) return;
      const count = Math.round(2 * strength);
      for (let i = 0; i < count; i++) {
        const x = Math.random() * this.w;
        this.drops.push({
          x,
          y: leadY + this.h * 0.04 + Math.random() * this.h * 0.08,
          vy: 2 + Math.random() * 5,
          vx: (Math.random() - 0.5) * 0.6,
          r: 1.5 + Math.random() * Math.max(3, this.w / 260),
          life: 1,
        });
      }
    }

    drawDrops(dt) {
      const ctx = this.ctx;
      const cfg = this.cfg;
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        d.vy += 0.35 * dt;
        d.y += d.vy * dt;
        d.x += d.vx * dt;
        d.life -= 0.012 * dt;
        if (d.y > this.h + 20 || d.life <= 0) {
          this.drops.splice(i, 1);
          continue;
        }
        const g = ctx.createRadialGradient(d.x - d.r * 0.35, d.y - d.r * 0.4, d.r * 0.1, d.x, d.y, d.r);
        g.addColorStop(0, cfg.dropCore);
        g.addColorStop(0.7, cfg.dropCore);
        g.addColorStop(1, cfg.dropEdge);
        ctx.globalAlpha = Math.min(1, d.life * 1.4);
        ctx.fillStyle = g;
        ctx.beginPath();
        // slightly elongated falling drop
        ctx.ellipse(d.x, d.y, d.r * 0.85, d.r * (1 + Math.min(0.6, d.vy * 0.04)), 0, 0, Math.PI * 2);
        ctx.fill();
        // specular
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.35, d.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    clear() {
      this.ctx.clearRect(0, 0, this.w, this.h);
      this.drops.length = 0;
    }

    /* p: 0..1 ; time: seconds (for gentle motion) */
    draw(p, time = performance.now() / 1000, dt = 1) {
      const ctx = this.ctx;
      const W = this.w, H = this.h;
      ctx.clearRect(0, 0, W, H);

      if (p <= 0.001 || p >= 0.999) {
        if (this.drops.length) this.drawDrops(dt);
        this.lastP = p;
        return;
      }

      const margin = H * 0.35;
      const band = H * 1.55;
      const travel = H + band + margin * 2;
      const ease = p < 0.5 ? 0.5 * Math.pow(p * 2, 1.35) : 1 - 0.5 * Math.pow((1 - p) * 2, 1.35);
      const lead = -margin + ease * travel;
      const tail = lead - band;
      const grow = Math.min(1, p * 2.2);
      const step = Math.max(6, W / 120);

      // --- build the sheet path
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, tail + this.tailEdge(0, time));
      for (let x = 0; x <= W + step; x += step) {
        const nx = Math.min(1, x / W);
        ctx.lineTo(x, tail + this.tailEdge(nx, time));
      }
      for (let x = W; x >= -step; x -= step) {
        const nx = Math.max(0, x / W);
        ctx.lineTo(x, lead + this.leadEdge(nx, time));
      }
      ctx.closePath();
      this.dripPath(ctx, lead, time, grow);

      // soft cast shadow below the liquid
      ctx.shadowColor = this.cfg.shadow;
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = this.cfg.base;
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // --- texture inside
      ctx.clip();
      if (this.tex.complete && this.tex.naturalWidth) {
        const tw = this.tex.naturalWidth, th = this.tex.naturalHeight;
        // one copy tall enough for the sheet + its drips → no repeat seam
        const scale = Math.max(W / tw, (band + H * 0.6) / th) * 1.12;
        const dw = tw * scale, dh = th * scale;
        const drift = Math.sin(time * 0.3) * W * 0.02 - p * W * 0.06;
        ctx.drawImage(this.tex, (W - dw) / 2 + drift, tail - H * 0.12, dw, dh);
      }

      // vertical shading — light falls from the top
      const sh = ctx.createLinearGradient(0, tail, 0, lead + H * 0.1);
      if (this.kind === 'milk') {
        sh.addColorStop(0, 'rgba(255,253,248,0.55)');
        sh.addColorStop(0.7, 'rgba(255,253,248,0.15)');
        sh.addColorStop(1, 'rgba(150,135,110,0.12)');
      } else {
        sh.addColorStop(0, 'rgba(0,0,0,0.25)');
        sh.addColorStop(0.55, 'rgba(0,0,0,0)');
        sh.addColorStop(1, 'rgba(0,0,0,0.35)');
      }
      ctx.fillStyle = sh;
      ctx.fillRect(0, tail - H * 0.2, W, band + H * 0.6);
      ctx.restore();

      // --- glossy lip along the leading edge
      const lip = (offset, width, color) => {
        ctx.beginPath();
        for (let x = 0; x <= W + step; x += step) {
          const nx = Math.min(1, x / W);
          const y = lead + this.leadEdge(nx, time) - offset;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      };
      ctx.globalAlpha = 0.6;
      lip(1, 2, this.cfg.lipDark);
      ctx.globalAlpha = 0.55;
      lip(Math.max(6, H * 0.011), Math.max(1.5, H * 0.004), this.cfg.lip);
      ctx.globalAlpha = 0.18;
      lip(Math.max(14, H * 0.028), Math.max(5, H * 0.016), this.cfg.lip);
      ctx.globalAlpha = 1;

      // specular highlights on each drip bulb + soft streak down the stem
      for (const d of this.dripGeo) {
        ctx.globalAlpha = 0.85 * d.g;
        const hg = ctx.createRadialGradient(d.x - d.r * 0.35, d.cy - d.r * 0.35, 0, d.x - d.r * 0.35, d.cy - d.r * 0.35, d.r * 0.6);
        hg.addColorStop(0, this.cfg.lip);
        hg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(d.x - d.r * 0.35, d.cy - d.r * 0.35, d.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.25 * d.g;
        ctx.fillStyle = this.cfg.lip;
        ctx.fillRect(d.x - d.r * 0.35, d.cy - d.r * 3.2, Math.max(1.2, d.r * 0.14), d.r * 2.2);
      }
      ctx.globalAlpha = 1;

      // splash droplets while the front is moving through the frame
      const moving = Math.abs(p - this.lastP) > 0.0005;
      if (moving && lead > 0 && lead < H * 1.1) this.spawnDrops(lead, 1 + Math.abs(p - this.lastP) * 60);
      this.drawDrops(dt);
      this.lastP = p;
    }
  }

  window.HokkaiPour = Pour;
})();
