HOKKAI — Gelato & Hot Chocolate website
=======================================
Open index.html through a local server (e.g. VS Code "Live Server").
The two 3D walk-throughs (process + hall) need it: opened straight from
the folder, browsers block their photos and a simpler flat version shows.

Page flow (the same for Ice Cream and Hot Chocolate)
  1. Hero            – bright colour field with the live 3D scene. A little shorter
                       than the screen; all the copy (tag, title, text, buttons and the
                       facts row) sits above the moving wave on every screen size.
  2. Toggle          – Ice Cream / Hot Chocolate, under the hero wave, then sticky.
  3. The promise     – real photography.
                       Ice Cream: a stack of real scoop photos (Fior di Latte,
                       Pistachio, Strawberry, Mango) that shuffles on its own (tap to
                       shuffle), inside a turning ring of words, with the four
                       promises around it. Photos: content.js → ice.highlights.photos
                       Hot Chocolate: a real cut-out mug of hot chocolate with rising
                       steam, cacao and bar photos floating behind; the 100 / 80 / 50 %
                       varieties take turns (or click one) and the cup deepens /
                       lightens to match.
  4. The process     – your process video, FULL SCREEN (it runs right up behind the
                       logo and the menu bar).
                       Opening (zoom-in parallax): the film starts in a small centre
                       window with stills floating around it; scroll and it grows to
                       fill the screen while the stills fly out.
                       The film is moved by SCROLLING ONLY (no autoplay); the last frame lands exactly
                       where the section ends, so the next section follows straight on.
                       Down = forwards, up = backwards.
                       While you scroll, a pale soft glow breathes in from the edges.
                       Step card over the film: right (Ice Cream) / left (Hot Chocolate)
                       / bottom on phones; step dots on the opposite side (a row at the
                       bottom on phones); a thin bar shows progress.
                       Frames: assets/video-frames/ (desktop + upright phone crops).
                       Code + where each step starts: assets/js/process-zoom.js
  5. The hall        – the shop walk-through (same controls); ice cream hall follows
                       your reference photo. One click on a photo / name opens details.
  6. Take home, 7. Occasions – as before
  8. Footer          – moving wave on top, ribbon below it; the HOKKAI logo in cream
                       with the yellow drip so it reads on teal and on dark chocolate.

Files
  index.html               – page shell (header, toggle, enquiry pop-up, product detail)
  assets/js/content.js     – ALL text, products, prices and pictures  ← edit here
  assets/js/render.js      – builds both pages from content.js
  assets/js/hero.js        – the live 3D hero scenes (WebGL shaders)
  assets/js/promise.js     – the promise section (cone / cup, count-ups, varieties)
  assets/js/hall3d.js      – the 3D hall AND the 3D process walk (built file — edit the source below)
  assets/js/src/hall3d.src.js – source of the 3D hall (rebuild with esbuild, see below)
  assets/js/hall.js        – CSS fallback hall + product detail view
  assets/js/ui.js          – header menu, sticky toggle, back-to-top, parallax
  assets/js/enquiry.js     – the three-step enquiry
  assets/js/occasions.js   – the occasions carousel + particles
  assets/js/footer.js      – footer invitation band motion
  assets/js/sections.js    – hero parallax / reveals
  assets/js/pour.js        – milk / chocolate pour when switching category
  assets/js/main.js        – smooth scroll, category switch, tabs, enquiry
  assets/css/style.css     – all styles; colours per category at the top
  assets/img/p/            – product photos (choc-mug-cut.webp = the cut-out mug)
  assets/img/process/      – one photo per process step
  assets/js/process-zoom.js – the process film (scroll-played) + zoom-in opening
  assets/video-frames/     – the process videos as frames (desktop + phone crops)
  assets/img/brand/        – HOKKAI logo (header) and hokkai-logo-light.png (footer)
  assets/img/hall/         – marble, oak, walnut, plaster textures for the 3D hall
  assets/img/shop/         – floor, tile, marble and wood textures for the CSS hall,
                             and the soft chocolate background for the Chocolate page

Quick edits
  • Products, prices, flavours:  assets/js/content.js  (collection / shop / occasions)
  • Phone / email / address:     assets/js/content.js  (contact, at the bottom)
  • Colours:                     assets/css/style.css  (body[data-theme='ice'] / ['choc'])
  • Hero colours:                assets/css/style.css  (.hero--ice / .hero--choc)
  • Occasion card tint / word:   assets/js/content.js  (occasions → tint, word, kicker)
  • Logo:                        assets/img/brand/hokkai-logo.png (header) and
                                 assets/img/hall/logo-wall.png (end wall of the hall)

Product photos
  The pistachio, strawberry and mango pictures are your own vanilla scoop
  footage with the scoop recoloured. Swap in real product photography any time:
  replace the file in assets/img/p/ (same name), or point content.js at a new file.

Rebuilding the 3D hall after editing assets/js/src/hall3d.src.js
  npm install three@0.170.0 esbuild
  npx esbuild assets/js/src/hall3d.src.js --bundle --format=iife --minify --outfile=assets/js/hall3d.js
  (the hall's photos, names and prices still come from content.js — no rebuild
  needed for those)

Address
  The footer shows "HOKKAI Parlour, Bengaluru / Karnataka, India". Put the real
  street address in content.js → contact.address, and the real phone number in
  contact.phone / contact.tel.
