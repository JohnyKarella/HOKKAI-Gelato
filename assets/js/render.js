/* =============================================================
   HOKKAI — builds both worlds (Ice Cream / Hot Chocolate)
   from assets/js/content.js
============================================================= */
(function () {
  const C = window.HOKKAI;
  const pad = (n) => String(n).padStart(2, '0');
  const ICONS = {
    leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z"/><path d="M5 19 13 11"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/>',
  };
  const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
  const arrow = '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';


  /* a living wave edge (hero bottom / footer top). Each layer is twice as wide
     as the screen and repeats every half, so sliding it by -50% loops forever. */
  function wavePath(period, amp, base, H) {
    let d = `M0 ${base}`;
    for (let x = 0; x < 2880; x += period) {
      const h = period / 2;
      d += ` Q ${x + h / 2} ${base - amp} ${x + h} ${base} Q ${x + h * 1.5} ${base + amp} ${x + period} ${base}`;
    }
    return d + ` V ${H} H 0 Z`;
  }
  function wave(cls) {
    const H = 120;
    const L = [[1440, 16, 52], [960, 13, 66], [720, 10, 80]];
    return `<div class="wave ${cls}" aria-hidden="true">${L.map(([per, amp, base], i) =>
      `<svg class="wave__l wave__l${i + 1}" viewBox="0 0 2880 ${H}" preserveAspectRatio="none"><path d="${wavePath(per, amp, base, H)}"/></svg>`).join('')}</div>`;
  }

  function hero(k, d) {
    const h = d.hero;
    const word = `<span>${h.marquee}</span>`.repeat(4);
    const badge = h.badge + ' · ';
    return `
<section class="hero hero--${k}" id="${k}-top" data-hero>
  <div class="hero__bg" aria-hidden="true"><i class="hero__blob b1"></i><i class="hero__blob b2"></i><i class="hero__blob b3"></i><i class="hero__grain"></i></div>
  <div class="hero__marquee" aria-hidden="true"><div>${word}${word}</div></div>
  <div class="hero__media">
    <img class="hero__fallback" src="${h.img}" alt="" style="object-position:${h.pos}"/>
    <canvas class="hero__gl" data-hero-gl="${k}" aria-label="${h.alt}" role="img"></canvas>
  </div>
  <div class="hero__inner wrap">
    <div class="hero__copy">
      <p class="pilltag" data-rise><span class="tag">${h.tag}</span>${h.eyebrow}</p>
      <h1 class="display display--bold" data-rise>${h.title}</h1>
      <p class="lead" data-rise>${h.text}</p>
      <div class="actions" data-rise>
        <a class="btn btn--dark btn--lg" href="${h.cta[1]}" data-jump>${h.cta[0]} ${arrow}</a>
        <button class="btn btn--light btn--lg" data-open="${h.cta2[1]}">${h.cta2[0]}</button>
      </div>
      <ul class="hero__facts" data-rise>${h.facts.map((f) => `<li><strong>${f[0]}</strong><span>${f[1]}</span></li>`).join('')}</ul>
    </div>
  </div>
  <div class="hero__badge" aria-hidden="true">
    <svg viewBox="0 0 120 120"><defs><path id="hb-${k}" d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1 -92 0"/></defs><text><textPath href="#hb-${k}" textLength="286" lengthAdjust="spacing">${badge}</textPath></text></svg>
    <span>${h.badgeMid}</span>
  </div>
  <div class="hero__scroll" aria-hidden="true"><span></span>Scroll</div>
  ${wave('wave--hero')}
</section>`;
  }

  const HI = {
    scoop: '<circle cx="12" cy="8.5" r="5"/><path d="M7.6 11 12 21l4.4-10"/><path d="M9.5 6.5c.8-.9 2-1.3 3.2-1"/>',
    drop: '<path d="M12 3.5c3.4 4.3 5.5 7.4 5.5 10a5.5 5.5 0 0 1-11 0c0-2.6 2.1-5.7 5.5-10Z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.4 2.3"/>',
    milk: '<path d="M8.5 3.5h7M9 3.5v3L6.5 10v10.5h11V10L15 6.5v-3"/><path d="M6.5 13.5c2-1 3.5 1 5.5 0s3.5-1 5.5 0"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z"/><path d="M5 19 13 11"/>',
  };
  const num = (big) => {
    // "85 g" → counts up from 0; words stay as they are
    const m = String(big).match(/^(\d+)(.*)$/);
    return m ? `<span class="js-count" data-to="${m[1]}">0</span>${m[2]}` : big;
  };

  function promise(k, d) {
    const h = d.highlights;
    if (!h) return '';
    if (k === 'ice') {
      const card = (it, i) => `
        <article class="pfact" data-reveal style="--tint:${it.tint}">
          <span class="pfact__ico"><svg viewBox="0 0 24 24" aria-hidden="true">${HI[it.ico]}</svg></span>
          <div>
            <h3 class="pfact__big">${num(it.big)}</h3>
            <p class="pfact__small">${it.small}</p>
            <p class="pfact__text">${it.text}</p>
          </div>
        </article>`;
      const ring = (h.ring || 'Hokkaido-style milk · 85 g per scoop · pure milk · quality ingredients · ') ;
      return `
<section class="promise promise--ice" id="${k}-promise" data-promise="ice">
  <div class="promise__bg" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="wrap">
    <div class="promise__head" data-reveal><p class="label pill">${h.label}</p><h2 class="h2">${h.title}</h2></div>
    <div class="promise__stage">
      <div class="promise__col promise__col--l">${h.items.slice(0, 2).map(card).join('')}</div>
      <div class="promise__visual" data-reveal>
        <div class="promise__disc" aria-hidden="true"></div>
        <svg class="promise__ring" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="pr-${k}" d="M100 100m-86 0a86 86 0 1 1 172 0a86 86 0 1 1 -172 0"/></defs><text><textPath href="#pr-${k}" textLength="535" lengthAdjust="spacing">${ring}</textPath></text></svg>
        <div class="pstack" aria-label="HOKKAI flavours">
          ${(h.photos || []).map(([img, name], i) => `<figure class="pshot" data-pos="${i}"><img src="${img}" alt="${name}" loading="lazy"/><figcaption><b>${name}</b><span>85 g scoop</span></figcaption></figure>`).join('')}
        </div>
      </div>
      <div class="promise__col promise__col--r">${h.items.slice(2).map(card).join('')}</div>
    </div>
  </div>
</section>`;
    }
    const V = h.varieties;
    return `
<section class="promise promise--choc" id="${k}-promise" data-promise="choc">
  <div class="promise__bg" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="wrap promise__grid">
    <div class="promise__copy">
      <div class="promise__head" data-reveal><p class="label pill">${h.label}</p><h2 class="h2">${h.title}</h2></div>
      <div class="ppure" data-reveal>
        <b class="ppure__big"><span class="js-count" data-to="100">0</span><small>%</small></b>
        <div><p class="ppure__small">${h.pure.small}</p><p class="ppure__text">${h.pure.text}</p></div>
      </div>
      <div class="pvars" role="tablist" aria-label="Choose a variety" data-reveal>
        ${V.map((v, i) => `
        <button class="pvar${i === 0 ? ' is-on' : ''}" role="tab" aria-selected="${i === 0}" data-pvar="${i}" style="--p:${v.pct}">
          <b class="pvar__pct">${v.pct}<small>%</small></b>
          <span class="pvar__txt"><strong>${v.name}</strong><small>${v.text}</small></span>
          <i class="pvar__bar" aria-hidden="true"></i>
        </button>`).join('')}
      </div>
    </div>
    <div class="promise__visual promise__visual--cup" data-reveal>
      <div class="promise__disc" aria-hidden="true"></div>
      <div class="pbig" aria-hidden="true">${V.map((v, i) => `<span class="${i === 0 ? 'is-on' : ''}">${v.pct}%</span>`).join('')}</div>
      <figure class="pchip c1" aria-hidden="true"><img src="assets/img/choc-cacao.jpg" alt="" loading="lazy"/></figure>
      <figure class="pchip c2" aria-hidden="true"><img src="assets/img/choc-bar.jpg" alt="" loading="lazy"/></figure>
      <div class="pmug">
        <svg class="pmug__steam" viewBox="0 0 200 160" aria-hidden="true"><path d="M60 150c-14-18 14-28 0-48s10-30 0-44"/><path d="M100 146c-14-18 14-28 0-48s10-30 0-44"/><path d="M140 150c-14-18 14-28 0-48s10-30 0-44"/></svg>
        <img class="pmug__img" src="assets/img/p/choc-mug-cut.webp" alt="A glass mug of HOKKAI hot chocolate topped with cocoa cream and chocolate shavings" loading="lazy"/>
        <i class="pmug__shadow" aria-hidden="true"></i>
      </div>
      <p class="pcup__tag" aria-live="polite"><b>${V[0].pct}%</b> ${V[0].name}</p>
    </div>
  </div>
</section>`;
  }

  /* ---------- the process: a full-screen walk-through, like the hall ---------- */
  // each step of the making becomes a station you walk past (see content.js → process)
  window.HOKKAI_PROC_ITEMS = window.HOKKAI_PROC_ITEMS || {};
  function procItems(k, d) {
    const p = d.process;
    return p.stages.map((s, i) => ({
      slug: `step-${i + 1}`, name: s.title, cat: `Step ${pad(i + 1)}`, year: s.stat.join(' '), price: s.stat[0],
      img: `assets/img/process/${k}-${pad(i + 1)}.jpg`, ratio: '16/9', line: s.line, stat: s.stat,
    }));
  }
  // the process film: frames of your process video, played by scrolling
  const FILM = { ice: { frames: 329, from: 12 }, choc: { frames: 360, from: 0 } };
  function proc(k, d) {
    const p = d.process, items = procItems(k, d), N = items.length;
    window.HOKKAI_PROC_ITEMS[k] = items;
    const secs = (FILM[k].frames - FILM[k].from) / 24;
    return `
<section class="pz pz--${k}" id="${k}-process" data-pz="${k}" style="--n:${N};--film:${Math.round(secs * 78)}vh;--film-m:${Math.round(secs * 62)}svh">
  <div class="pz__stage">
    <div class="pz__floats" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((n) => `<figure class="pz__float f${n}"><img alt="" src="${items[(n + 1) % N].img}"/></figure>`).join('')}</div>
    <div class="pz__win"><canvas class="pz__canvas" role="img" aria-label="${p.label}: ${items.map((it) => it.name).join(', ')}"></canvas><i class="pz__ring" aria-hidden="true"></i><i class="pz__bar" aria-hidden="true"></i></div>
    <div class="pz__shade" aria-hidden="true"></div>
    <p class="pz__load" aria-hidden="true"><span>Loading the film</span><b>0%</b></p>
    <div class="pz__intro">
      <p class="label">${p.label}</p>
      <h2 class="pz__headline">${p.giant.replace('<br/>', ' ')}</h2>
      <p class="pz__introtext">${p.intro}</p>
      <p class="pz__cue"><span></span>Scroll to step inside</p>
    </div>
    <article class="pz__card" aria-live="polite">
      <p class="pz__num"><b class="js-pz-num">01</b> / ${pad(N)}</p>
      <h3 class="pz__title js-pz-title">${items[0].name}</h3>
      <p class="pz__line js-pz-line">${items[0].line}</p>
      <p class="pz__stat"><strong class="js-pz-stat">${items[0].stat[0]}</strong> <span class="js-pz-stat2">${items[0].stat[1]}</span></p>
    </article>
    <ol class="pz__steps">${items.map((it, i) => `<li><button data-pz-go="${i}" aria-label="Step ${pad(i + 1)}: ${it.name}"><i></i><span>${pad(i + 1)} ${it.name}</span></button></li>`).join('')}</ol>
  </div>
</section>`;
  }

  function hall(k, d) {
    const c = d.collection;
    return `
<section class="hall hall--shop" id="${k}-collection" data-hall="${k}" data-mode="shop" style="--n:${c.items.length}">
  <div class="hall__view">
    <div class="hall__world"></div>
    <div class="hall__fog"></div>
    <div class="hall__light" aria-hidden="true"></div>
    <div class="hall__title">
      <p class="label">${c.label}</p>
      <h2 class="h2">${c.title}</h2>
    </div>
    <p class="hall__tap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1a1.5 1.5 0 0 1 3 0v1.5m0-.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.6-2.2L4.2 15a1.6 1.6 0 0 1 2.4-2.1L9 15"/></svg><span class="tap-long">${c.hint}</span><span class="tap-short">Tap a photo or a name for details</span></p>
    <div class="hall__rail" aria-label="${c.label}">
      ${c.items.map((it, i) => `<button class="hall__chip${i === 0 ? ' is-on' : ''}" data-hall-open="${i}" aria-label="See details: ${it.name}"><img src="${it.img}" alt="" loading="lazy"/><span><b>${it.name}</b><small>${it.price}</small></span></button>`).join('')}
    </div>
    <div class="hall__map">
      <svg viewBox="0 0 200 64" aria-hidden="true"><rect x="2" y="10" width="196" height="44" rx="22"/><g class="hall__dots"></g><circle class="hall__you" r="4" cx="14" cy="32"/></svg>
      <div class="hall__nav"><button data-hall-prev>Previous</button><span class="js-hall-count">01 / ${pad(c.items.length)}</span><button data-hall-next>Next</button></div>
    </div>
  </div>
</section>`;
  }

  function shop(k, d) {
    const s = d.shop;
    return `
<section class="shop" id="${k}-shop">
  <div class="sec-head wrap" data-reveal><p class="label pill">${s.label}</p><h2 class="h2">${s.title}</h2></div>
  <div class="shop__grid wrap">
    ${s.items.map((p) => `
    <article class="pcard" data-reveal>
      <div class="pcard__media">
        <span class="tag tag--float">New</span>
        <img src="${p.img}" alt="${p.name}" loading="lazy"/>
        <img class="pcard__alt" src="${p.img2}" alt="" loading="lazy"/>
        <button class="pcard__quick" data-open="enquiry" data-product="${p.name}">Order ${arrow}</button>
      </div>
      <div class="pcard__body">
        <div><h3>${p.name}</h3><p class="price">${p.price} <s>${p.was}</s></p></div>
        <div class="pcard__dots">${p.dots.map((c) => `<i style="background:${c}"></i>`).join('')}</div>
      </div>
    </article>`).join('')}
  </div>
  <div class="center" data-reveal><a class="btn btn--light" href="#${k}-collection" data-jump>${s.more} ${arrow}</a></div>
</section>`;
  }

  function occasions(k, d) {
    const o = d.occasions, n = o.items.length;
    const split = (t) => t.split(' ').map((w, i) => `<span class="w"><span style="--w:${i}">${w}</span></span>`).join(' ');
    return `
<section class="occ occ--${k}" id="${k}-occasions" data-occ style="--n:${n}">
  <div class="occ__pin">
    <div class="occ__tint" aria-hidden="true"></div>
    <canvas class="occ__fx" aria-hidden="true"></canvas>
    <div class="occ__word" aria-hidden="true">${o.items.map((it) => `<span>${it.word}</span>`).join('')}</div>
    <div class="occ__head wrap"><p class="label pill">${o.label}</p><h2 class="h2">${o.title}</h2></div>
    <div class="occ__ring">
      ${o.items.map((it, i) => `
      <figure class="ocard" data-i="${i}" style="--tint:${it.tint}">
        <div class="ocard__img"><img src="${it.img}" alt="${it.name}" loading="lazy" style="object-position:${it.pos}"/></div>
        <figcaption><b>${pad(i + 1)}</b>${it.name}</figcaption>
        <span class="ocard__sheen"></span>
      </figure>`).join('')}
    </div>
    <div class="occ__info">
      ${o.items.map((it, i) => `
      <div class="oinfo" data-i="${i}">
        <p class="oinfo__num"><span>${pad(i + 1)}</span> / ${pad(n)} · ${it.kicker}</p>
        <h3 class="h3 oinfo__name">${split(it.name)}</h3>
        <p class="oinfo__text">${it.text}</p>
        <div class="oinfo__foot">
          <div class="oinfo__price"><small>From</small><strong data-count="${it.from.replace(/[^0-9]/g, '')}">${it.from}</strong></div>
          <button class="btn btn--dark btn--sm" data-open="enquiry" data-product="${it.name}">Plan this ${arrow}</button>
        </div>
      </div>`).join('')}
    </div>
    <div class="occ__nav">
      <button class="occ__arrow" data-occ-prev aria-label="Previous occasion">←</button>
      <div class="occ__dots">${o.items.map((it, i) => `<button data-occ-go="${i}" aria-label="${it.name}"><i></i></button>`).join('')}</div>
      <button class="occ__arrow" data-occ-next aria-label="Next occasion">→</button>
    </div>
  </div>
</section>`;
  }

  const SOCIAL = {
    insta: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".9" fill="currentColor" stroke="none"/>',
    wa: '<path d="M4.5 19.5l1.2-3.6A8 8 0 1 1 8.6 18.6Z"/><path d="M9.2 8.6c.2 2.9 2.9 5.7 6 6l1-1.2-1.9-1-1 .8c-1-.5-1.8-1.3-2.3-2.3l.8-1-1-1.9Z"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7 7.5 6 7.5-6"/>',
    pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>',
  };
  const sico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${SOCIAL[k]}</svg>`;

  function footer(k, d) {
    const f = d.footer, ct = C.contact;
    const wa = `https://wa.me/${ct.tel.replace(/[^0-9]/g, '')}`;
    const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ct.place)}`;
    const star = '<i class="foot__star" aria-hidden="true">✦</i>';
    const run = f.ribbon.map((t) => `<span>${t}</span>${star}`).join('');
    return `
<footer class="foot foot--${k}" data-foot="${k}">
  <div class="foot__bg" aria-hidden="true"><img src="${f.bg}" alt="" loading="lazy" data-px-in="0.12"/><i class="foot__glow g1"></i><i class="foot__glow g2"></i></div>
  ${wave('wave--foot')}
  <div class="foot__ribbon" aria-label="${f.ribbon.join(', ')}"><div class="foot__run" aria-hidden="true">${run}${run}${run}</div></div>
  <div class="foot__card wrap">
    <div class="foot__main" data-reveal>
      <h2 class="foot__say">${f.say}</h2>
      <div class="foot__act">
        <button class="fbtn fbtn--solid" data-open="enquiry">Make an enquiry ${arrow}</button>
        <a class="fbtn" href="${wa}" target="_blank" rel="noopener">${sico('wa')} WhatsApp</a>
      </div>
      <div class="foot__info">
      <div><h6>Visit</h6><a class="flink" href="${map}" target="_blank" rel="noopener">${ct.place}</a><p class="foot__hours"><i class="foot__live"></i>${f.open.replace(/ · Bengaluru$/, '')}</p></div>
      <div><h6>Say hello</h6><a class="flink" href="tel:${ct.tel}">${ct.phone}</a><a class="flink" href="mailto:${ct.email}">${ct.email}</a></div>
      </div>
    </div>
    <div class="foot__stack" data-reveal aria-hidden="true">
      ${f.cards.map(([img, name], i) => `<figure class="foot__polaroid p${i}"><img src="${img}" alt="" loading="lazy"/><figcaption>${name}</figcaption></figure>`).join('')}
      <span class="foot__sticker">${k === 'ice' ? '85 g<small>per scoop</small>' : '100%<small>pure cacao</small>'}</span>
    </div>
  </div>
  <div class="foot__bar wrap">
    <a href="#${k}-top" class="foot__logo" data-jump aria-label="HOKKAI — back to top">
      <img src="assets/img/brand/hokkai-logo-light.png" alt="HOKKAI Gelato" width="640" height="166" loading="lazy"/>
    </a>
    <nav class="foot__social" aria-label="HOKKAI elsewhere">
      <a href="#" target="_blank" rel="noopener" aria-label="Instagram ${f.insta}">${sico('insta')}</a>
      <a href="${wa}" target="_blank" rel="noopener" aria-label="WhatsApp">${sico('wa')}</a>
      <a href="mailto:${ct.email}" aria-label="Email ${ct.email}">${sico('mail')}</a>
      <a href="${map}" target="_blank" rel="noopener" aria-label="Find us — ${ct.place}">${sico('pin')}</a>
    </nav>
    <p class="foot__copy">© <span class="js-year"></span> ${d.brand}</p>
  </div>
</footer>`;
  }

  const root = document.getElementById('worlds');
  root.innerHTML = ['ice', 'choc'].map((k) => {
    const d = C[k];
    return `<main class="world" id="${k}" data-world="${k}"${k === 'choc' ? ' hidden' : ''}>
      ${hero(k, d)}${promise(k, d)}${proc(k, d)}${hall(k, d)}${shop(k, d)}${occasions(k, d)}${footer(k, d)}
    </main>`;
  }).join('');
  document.querySelectorAll('.js-year').forEach((el) => (el.textContent = new Date().getFullYear()));
})();
