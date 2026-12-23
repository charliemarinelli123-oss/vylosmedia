/* Vylos Media home page.
   The Instagram feed drives everything: the newest Reel mixes the paint color,
   the latest posts become full-screen worlds, the rest fill the wall. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = matchMedia('(hover: none)').matches;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  // Posts that should never show here: add the code from the Instagram link (instagram.com/reel/CODE/)
  var SKIP = [];
  var WORLDS = 4, nav = $('nav');
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var span = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var out = function (t) { return 1 - Math.pow(1 - t, 4); };
  var inOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2; };

  /* ---------- Color: OKLCH keeps every mix equally rich, whatever the footage ---------- */
  function lin(c) { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }
  function gam(c) { return clamp(c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055, 0, 1); }
  function toLch(rgb) {
    var r = lin(rgb[0]), g = lin(rgb[1]), b = lin(rgb[2]);
    var l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    var m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    var s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    var A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return { l: .2104542553 * l + .793617785 * m - .0040720468 * s, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
  }
  function toRgb(o) {
    var A = o.c * Math.cos(o.h * Math.PI / 180), B = o.c * Math.sin(o.h * Math.PI / 180);
    var l = Math.pow(o.l + .3963377774 * A + .2158037573 * B, 3), m = Math.pow(o.l - .1055613458 * A - .0638541728 * B, 3), s = Math.pow(o.l - .0894841775 * A - 1.291485548 * B, 3);
    return [gam(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), gam(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)];
  }
  function css(c) { return 'rgb(' + c.map(function (v) { return Math.round(v * 255); }).join(',') + ')'; }
  function luma(c) { return .2126 * lin(c[0] * 255) + .7152 * lin(c[1] * 255) + .0722 * lin(c[2] * 255); }
  // Dark ink or white, whichever reads better on this color
  function tone(c) { return luma(c) > .19 ? 'dark' : 'light'; }

  // Pick the paint from the palette the feed supplies with each post
  function mix(palette) {
    var all = [];
    ['vibrant', 'dominant', 'muted', 'vibrantDark', 'mutedLight', 'mutedDark', 'vibrantLight'].forEach(function (k, i) {
      var v = palette && palette[k]; if (!v) return;
      var o = toLch(String(v).split(',').map(Number)); if (!isFinite(o.l)) return;
      o.purple = o.c > .03 && o.h > 280 && o.h < 345;
      o.score = Math.min(o.c, .16) * 5 - i * .07 - (o.purple ? 9 : 0); all.push(o);
    });
    all.sort(function (a, b) { return b.score - a.score; });
    var o = all[0] || { l: .5, c: .01, h: 240 };
    if (o.purple) o.c = .012;                                   // never purple
    if (o.c < .035) o.c *= .35;                                 // greys read as clean silver, not khaki
    return toRgb({ l: clamp(o.l, .36, .66), c: Math.min(o.c, .15), h: o.h });
  }

  /* ---------- Names: read the vehicle out of the caption ---------- */
  var MAKES = [
    ['BMW', /\b(?:bmw\s*)?(m[2-8]\s*(?:cs|comp(?:etition)?|csl)?|i8|z4)\b/i, /\bbmw/i],
    ['Porsche', /\b(gt[234](?:\s?rs)?|9(?:11|18|64|92|93|97)|taycan|cayman|carrera|turbo\s?s)\b/i, /\bporsche/i],
    ['Ferrari', /\b(296|f8|sf90|488|458|812|360|f40|f50|roma|purosangue)\b/i, /\bferrari/i],
    ['Lamborghini', /\b(hurac[aá]n|aventador|urus|revuelto|gallardo)\b/i, /\blambo/i],
    ['Mercedes', /\b(?:amg\s*)?(e55|e63|c63|g63|g\s?wagon|sls|gt\s?black|amg(?:\s?gt)?)\b/i, /\b(mercedes|amg)/i],
    ['McLaren', /\b(720s|765lt|750s|artura|p1|senna|600lt)\b/i, /\bmclaren/i],
    ['Audi', /\b(r8|rs\s?\d|s\d)\b/i, /\baudi/i],
    ['Lexus', /\b(lfa|lc\s?500|rc\s?f|is\s?\d{3})\b/i, /\blexus/i],
    ['Nissan', /\b(gt-?r|r3[2-5]|350z|370z)\b/i, /\b(nissan|gt-?r)\b/i],
    ['Toyota', /\b(supra|gr86)\b/i, /\b(toyota|supra)/i],
    ['Aston Martin', /\b(vantage|dbs|db1[12]|valkyrie)\b/i, /\baston/i],
    ['Bentley', /\b(continental|bentayga)\b/i, /\bbentley/i],
    ['Rolls-Royce', /\b(ghost|cullinan|wraith|spectre|phantom)\b/i, /\brolls/i],
    ['Corvette', /\b(c[678]|z06|zr1)\b/i, /\bcorvette/i]
  ];
  function tidy(s) {
    s = s.replace(/competition/i, 'Comp').replace(/\s+/g, ' ').trim();
    return s.length <= 3 || /\d/.test(s) ? s.toUpperCase().replace(/COMP$/, 'Comp') : s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  }
  function name(caption) {
    var text = (caption || '').replace(/([a-z])(?=[A-Z])/g, '$1 '), i, m;
    for (i = 0; i < MAKES.length; i++) if (MAKES[i][2].test(text) && (m = text.match(MAKES[i][1]))) return [MAKES[i][0], tidy(m[1])];
    for (i = 0; i < MAKES.length; i++) if (MAKES[i][2].test(text)) return [MAKES[i][0], 'Film'];
    for (i = 0; i < 4; i++) if ((m = text.match(MAKES[i][1])) && /[a-z]/i.test(m[1])) return [MAKES[i][0], tidy(m[1])];
    var w = text.split('\n')[0].replace(/[#@]\S+/g, '').replace(/[^\p{L}\p{N}\s'’-]/gu, '').trim().split(/\s+/).filter(Boolean).slice(0, 2);
    return w.length === 2 && w.join('').length <= 16 ? [w[0].charAt(0).toUpperCase() + w[0].slice(1), w[1]] : ['Vylos', 'Film'];
  }

  /* ---------- Paint ---------- */
  var paint = window.VylosPaint ? window.VylosPaint($('paint'), still) : null;
  function spray(rgb) {
    var o = toLch(rgb.map(function (v) { return v * 255; }));
    root.style.setProperty('--deep', css(toRgb({ l: .17, c: Math.min(o.c * .3, .03), h: o.h })));   // the dark sections are a shade of the paint
    if (paint) paint.spray(rgb); else document.body.style.background = css(rgb.map(function (v) { return v * .5; }));
  }

  /* ---------- Playback: one video at a time ---------- */
  var current = null;
  function stop() { if (current) { var v = current.querySelector('video'); if (v) v.pause(); current.classList.remove('playing'); current = null; } }
  function play(box) {
    if (current === box) return;
    stop();
    var v = box && box.querySelector('video'); if (!v) return;
    current = box;
    if (!v.src) v.src = v.dataset.src;
    var p = v.play();
    var ok = function () { if (current === box) box.classList.add('playing'); else v.pause(); };
    if (p && p.then) p.then(ok, function () { if (current === box) current = null; }); else ok();
  }
  function media(box, post, lazy) {
    var img = document.createElement('img');
    img.alt = ''; img.decoding = 'async'; if (lazy) img.loading = 'lazy';
    img.src = post.big; box.appendChild(img);
    if (post.video) {
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
      v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.dataset.src = post.video; box.appendChild(v);
    }
  }

  /* ---------- Work: the scroll-driven worlds ---------- */
  var work = $('work'), stage = $('stage'), worlds = [], pos = 0, aim = 0, live = -1, paused = still || saveData, vw = 0, vh = 0, tall = false;
  var tilt = [0, 0], tiltAim = [0, 0], raf = 0, last = 0;
  var probe = document.createElement('span');
  probe.className = 'half'; probe.style.cssText = 'visibility:hidden;font-size:100px'; probe.setAttribute('aria-hidden', 'true');

  function widthAt(text, stretch) { probe.style.fontStretch = stretch + '%'; probe.textContent = text; return probe.offsetWidth; }
  // Each half fills the room beside the Reel: size first, then the width of the letters themselves
  function fit(w, rooms, cap) {
    var size = cap;
    w.halves.forEach(function (h, i) { h.narrow = widthAt(h.text, 75); h.wide = widthAt(h.text, 125); size = Math.min(size, rooms[i] / h.narrow * 100); });
    w.halves.forEach(function (h, i) {
      var k = clamp((rooms[i] / size * 100 - h.narrow) / (h.wide - h.narrow || 1), 0, 1);
      h.el.style.fontSize = size + 'px'; h.el.style.fontStretch = (75 + 50 * k) + '%';
      // The width axis isn't perfectly even, so measure the result and trim any overshoot
      var real = h.el.offsetWidth; if (real > rooms[i]) { h.el.style.fontSize = size * rooms[i] / real + 'px'; real = rooms[i]; }
      h.w = real; h.h = size * .8;
    });
    w.size = size;
  }
  function layout() {
    vw = stage.clientWidth; vh = stage.clientHeight; tall = vw < 760 || vw / vh < .85;
    var gut = parseFloat(getComputedStyle($('more').querySelector('.head')).paddingLeft);
    var high = $('nav').getBoundingClientRect().height + 34, low = vh - document.querySelector('.dock').offsetHeight - 40;
    work.style.height = (worlds.length - .22) * vh * 1.25 + vh + 'px';
    worlds.forEach(function (w) {
      var r = w.post.ratio, H, W;
      if (tall) { H = Math.min((low - high) * .62, (vw - gut * 2) / r); W = H * r; w.cy = (low + high) / 2; }
      else { H = Math.min(low - high - 28, vw * .50 / r); W = H * r; w.cy = (low + high) / 2; }
      w.W = W; w.H = H;
      w.reel.style.width = W + 'px'; w.reel.style.height = H + 'px';
      w.reel.style.marginLeft = -W / 2 + 'px'; w.reel.style.marginTop = w.cy - vh / 2 - H / 2 + 'px';
      if (tall) fit(w, [vw - gut * 2, vw - gut * 2], (low - high) * .17);
      else fit(w, [(vw - W) / 2 - gut - vw * .022, (vw - W) / 2 - gut - vw * .022], vh * .46);
      var a = w.halves[0], b = w.halves[1], gap = tall ? vh * .024 : vw * .022;
      // Together: one name in the middle of the screen. Apart: hugging the Reel.
      var joined = a.w + b.w + w.size * .24;
      if (tall) {
        a.x0 = gut; a.y0 = w.cy - a.h - gap / 2; b.x0 = gut; b.y0 = w.cy + gap / 2;
        a.x1 = gut; a.y1 = w.cy - w.H / 2 - gap - a.h; b.x1 = gut; b.y1 = w.cy + w.H / 2 + gap;
        b.x0 = b.x1 = vw - gut - b.w;
      } else {
        a.x0 = (vw - joined) / 2; b.x0 = a.x0 + joined - b.w;
        a.x1 = vw / 2 - W / 2 - gap - a.w; b.x1 = vw / 2 + W / 2 + gap;
        a.y0 = a.y1 = b.y0 = b.y1 = w.cy - a.h / 2;
      }
    });
  }
  function progress() { return clamp(-work.getBoundingClientRect().top / (work.offsetHeight - vh), 0, 1) * (worlds.length - .22); }

  function setLive(i) {
    if (i === live) return; live = i;
    var w = worlds[i];
    [].forEach.call($('strip').children, function (b, n) { b.setAttribute('aria-current', n === i ? 'true' : 'false'); });
    $('openPost').href = w.post.link;
    $('playToggle').hidden = !w.post.video;
  }
  function render() {
    var n = worlds.length, i0 = clamp(Math.floor(pos), 0, n - 1), local = pos - i0;
    var k = i0 < n - 1 ? inOut(span(local, .84, 1.0)) : 0;
    var a = worlds[i0].color, b = (worlds[i0 + 1] || worlds[i0]).color;
    var c = [0, 1, 2].map(function (j) { return a[j] + (b[j] - a[j]) * k; });
    work.style.setProperty('--world', css(c)); work.dataset.tone = tone(c);
    setLive(k > .5 ? i0 + 1 : i0);
    worlds.forEach(function (w, i) {
      var t = still ? (i === i0 ? .6 : 9) : pos - i;
      var on = t > -.14 && t < 1.02; w.el.classList.toggle('on', on); if (!on) return;
      var rise = i === 0 && t < 0 ? 0 : out(span(t, .02, .36)), split = inOut(span(t, .02, .34));
      var leave = i === n - 1 || still ? 0 : inOut(span(t, .78, 1.0));
      var enter = i === 0 ? 1 : out(span(t, -.14, .06));
      var y = (1 - rise) * vh * 1.05 - leave * vh * 1.1;
      w.reel.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0) rotateX(' + ((1 - rise) * -34 + leave * 24 + tilt[1] * -3).toFixed(3) + 'deg) rotateY(' + (tilt[0] * 5).toFixed(3) + 'deg)';
      w.halves.forEach(function (h, s) {
        var side = s ? 1 : -1;
        var x = h.x0 + (h.x1 - h.x0) * split + (tall ? 0 : side * leave * vw * .62);
        var yy = h.y0 + (h.y1 - h.y0) * split + (1 - enter) * vh * .75 + (tall ? side * leave * vh * .75 : 0);
        h.el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + yy.toFixed(2) + 'px,0)';
      });
      w.settled = t > .26 && t < .84;
    });
    var w = worlds[i0];
    if (inStage && !paused && w.settled) play(w.reel); else if (current && current.classList.contains('reel') && (paused || !inStage || !w.settled || current !== w.reel)) stop();
  }
  function tick(t) {
    raf = 0;
    var dt = last ? Math.min(50, t - last) / 1000 : .016; last = t;
    var f = still ? 1 : 1 - Math.exp(-dt * 13), g = 1 - Math.exp(-dt * 5);
    pos += (aim - pos) * f; if (Math.abs(aim - pos) < .0004) pos = aim;
    tilt[0] += (tiltAim[0] - tilt[0]) * g; tilt[1] += (tiltAim[1] - tilt[1]) * g;
    render();
    if (inStage && (pos !== aim || Math.abs(tiltAim[0] - tilt[0]) + Math.abs(tiltAim[1] - tilt[1]) > .003)) wake(); else last = 0;
  }
  function wake() { if (!raf && worlds.length) raf = requestAnimationFrame(tick); }
  var inStage = false;

  function goTo(i) { scrollTo({ top: work.offsetTop + (i + (still ? .5 : .55)) / (worlds.length - .22) * (work.offsetHeight - vh), behavior: still ? 'auto' : 'smooth' }); }

  function buildWorlds(posts) {
    stage.appendChild(probe);
    posts.forEach(function (p, i) {
      var el = document.createElement('article'); el.className = 'world';
      var h3 = document.createElement('h3'); h3.className = 'sr'; h3.textContent = p.name.join(' '); el.appendChild(h3);
      var halves = p.name.map(function (t) { var s = document.createElement('span'); s.className = 'half'; s.setAttribute('aria-hidden', 'true'); s.textContent = t; el.appendChild(s); return { el: s, text: t }; });
      var reel = document.createElement('div'); reel.className = 'reel'; media(reel, p, i > 0); el.appendChild(reel);
      $('worlds').appendChild(el);
      worlds.push({ el: el, reel: reel, halves: halves, post: p, color: p.color });
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', p.name.join(' '));
      var im = document.createElement('img'); im.src = p.small; im.alt = ''; b.appendChild(im);
      b.addEventListener('click', function () { goTo(i); });
      $('strip').appendChild(b);
    });
    var tog = $('playToggle');
    function label() { tog.textContent = paused ? 'Play' : 'Pause'; }
    label(); tog.addEventListener('click', function () { paused = !paused; label(); render(); });
    layout(); aim = pos = progress(); render();
    new IntersectionObserver(function (e) { inStage = e[0].isIntersecting; aim = progress(); wake(); if (!inStage) render(); }).observe(work);
    if (!touch && !still) stage.addEventListener('pointermove', function (e) { tiltAim = [e.clientX / vw * 2 - 1, e.clientY / vh * 2 - 1]; wake(); });
    // Phone browsers resize when their bars slide; only a real width change needs new measurements there
    var lastW = innerWidth;
    addEventListener('resize', function () { if (touch && innerWidth === lastW) return; lastW = innerWidth; layout(); aim = pos = progress(); render(); });
    if (document.fonts && document.fonts.load) document.fonts.load('620 100px "Mona Sans"').then(function () { layout(); aim = pos = progress(); render(); });
  }

  /* ---------- Wall: the rest of the feed in edge-to-edge rows, hover to play ---------- */
  function buildWall(posts) {
    var wall = $('wall'), shots = posts.map(function (p) {
      var a = document.createElement('a'); a.className = 'shot'; a.href = p.link; a.target = '_blank'; a.rel = 'noopener';
      a.style.setProperty('--r', p.ratio.toFixed(4)); a.style.setProperty('--c', css(p.color)); a.r = p.ratio;
      a.setAttribute('aria-label', p.name.join(' ') + ', view on Instagram');
      var f = document.createElement('span'); f.className = 'frame'; media(f, p, true); a.appendChild(f);
      var n = document.createElement('span'); n.className = 'name'; n.textContent = p.name.join(' ');
      var e = document.createElement('em'); e.textContent = 'Instagram'; n.appendChild(e); a.appendChild(n);
      if (p.video && !still) {
        if (touch) a.addEventListener('click', function (ev) { if (current !== a) { ev.preventDefault(); play(a); } });
        else {
          a.addEventListener('mouseenter', function () { play(a); }); a.addEventListener('mouseleave', function () { if (current === a) stop(); });
          a.addEventListener('focus', function () { play(a); }); a.addEventListener('blur', function () { if (current === a) stop(); });
        }
      }
      return a;
    });
    function flow() {
      var target = innerWidth < 700 ? 1.1 : 2.2, row = null, sum = 0;
      wall.textContent = '';
      shots.forEach(function (s, i) {
        if (!row) { row = document.createElement('div'); row.className = 'row'; wall.appendChild(row); sum = 0; }
        row.appendChild(s); sum += s.r;
if (sum >= target) row = null;
      });
      // A short last row joins the one above instead of blowing up to full width
      var end = wall.lastChild, up = end && end.previousSibling;
      if (row && up && sum < target * .75) { while (end.firstChild) up.appendChild(end.firstChild); end.remove(); }
    }
    flow(); var w = innerWidth;
    addEventListener('resize', function () { if (innerWidth !== w) { w = innerWidth; flow(); } });
    if (touch && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { if (!es[0].isIntersecting && current && current.classList.contains('shot')) stop(); }).observe(wall);
  }

  /* ---------- Feed ---------- */
  function read(p) {
    var s = p.sizes || {}, big = s.large || s.full || s.medium || {}, small = s.small || s.medium || big;
    var poster = big.mediaUrl || p.thumbnailUrl || (p.mediaType !== 'VIDEO' && p.mediaUrl);
    if (!poster) return null;
    var cap = (p.prunedCaption || p.caption || '').trim();
    return {
      big: poster, small: small.mediaUrl || poster, video: p.mediaType === 'VIDEO' ? p.mediaUrl : '', link: p.permalink || 'https://instagram.com/vylosmedia',
      ratio: clamp(big.width && big.height ? big.width / big.height : 9 / 16, 9 / 16, 16 / 9),
      line: cap.split('\n')[0].replace(/#\S+/g, '').trim(), name: name(p.caption || cap), color: mix(p.colorPalette)
    };
  }
  function noFeed() {
    work.hidden = true; $('more').hidden = true;
    [].forEach.call(document.querySelectorAll('[data-needs-feed]'), function (a) { a.href = 'https://instagram.com/vylosmedia'; });
    spray(toRgb({ l: .56, c: .012, h: 250 }));
  }
  fetch(document.body.dataset.feed).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    var posts = (Array.isArray(d) ? d : d.posts || []).filter(function (p) { return !SKIP.some(function (k) { return (p.permalink || '').indexOf(k) > -1; }); }).slice(0, 14).map(read).filter(Boolean);
    if (!posts.length) return noFeed();
    spray(posts[0].color); dress(posts);
    work.hidden = false; buildWorlds(posts.slice(0, WORLDS));
    if (posts.length > WORLDS) { $('more').hidden = false; buildWall(posts.slice(WORLDS)); }
    if (location.hash.length > 1) { var h = document.getElementById(location.hash.slice(1)); if (h) h.scrollIntoView(); }
    onScroll();
  }).catch(noFeed);

  /* ---------- Scroll: paint visibility, navigation color, light position ---------- */
  var zones = [].slice.call(document.querySelectorAll('[data-paint]')), queued = false;
  function onScroll() {
    queued = false;
    var y = scrollY, h = innerHeight, seen = false;
    if (worlds.length) { aim = progress(); if (inStage) wake(); }
    zones.forEach(function (z) { var r = z.getBoundingClientRect(); if (r.bottom > 0 && r.top < h) seen = true; });
    if (paint) {
      paint.show(seen);
      if (seen) {
        paint.dim(y < h * .9 ? 0 : 1);
        paint.scroll(y < h * 1.2 ? y / h * .8 : .04 + .05 * Math.sin(y / h * 1.4));
      }
    }
  }
  addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  if (paint && !still && !touch) addEventListener('pointermove', function (e) { paint.light(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); }, { passive: true });
  onScroll();

  /* ---------- Headline: each letter comes on in turn, in step with the headlight ---------- */
  var led = $('led');
  led.innerHTML = '<span class="sr">' + led.textContent + '</span>' + led.textContent.split('').map(function (c, i) { return '<i aria-hidden="true" style="--i:' + i + '">' + c + '</i>'; }).join('');
  setTimeout(function () { led.classList.add('on'); if (paint) paint.ignite(); }, still ? 0 : 900);

  /* ---------- Who we work with: three frosted glass bays, the open one clears ---------- */
  var bays = [].slice.call(document.querySelectorAll('.bay')), whoSeen = false;
  function openBay(b) {
    bays.forEach(function (x) { var on = x === b; x.classList.toggle('open', on); x.querySelector('button').setAttribute('aria-expanded', on); });
    if (paint) paint.finish(b.dataset.finish);
    if (whoSeen && !still && !saveData) play(b);
  }
  bays.forEach(function (b) {
    b.addEventListener('click', function () { openBay(b); });
    b.querySelector('button').addEventListener('focus', function () { openBay(b); });
    if (!touch) b.addEventListener('mouseenter', function () { openBay(b); });
  });
  if (!touch) $('bays').addEventListener('pointermove', function (e) { var b = e.target.closest('.bay'); if (!b) return; var r = b.getBoundingClientRect(); b.style.setProperty('--mx', (e.clientX - r.left) + 'px'); b.style.setProperty('--my', (e.clientY - r.top) + 'px'); }, { passive: true });
  function dress(posts) {
    bays.forEach(function (b, i) {
      var p = posts[(i + 1) % posts.length], m = document.createElement('div'), f = document.createElement('img');
      m.className = 'bay-media'; media(m, p, true); f.src = p.small; f.alt = ''; f.className = 'frost'; f.loading = 'lazy'; m.appendChild(f); b.insertBefore(m, b.firstChild);
    });
    new IntersectionObserver(function (e) {
      whoSeen = e[0].isIntersecting; var b = document.querySelector('.bay.open');
      if (whoSeen) { if (!still && !saveData) play(b); if (paint) paint.finish(b.dataset.finish); } else { if (current && current.classList.contains('bay')) stop(); if (paint) paint.finish('gloss'); }
    }, { threshold: .35 }).observe($('bays'));
  }

  /* ---------- Phone menu ---------- */
  var btn = $('menuToggle');
  function menu(open) { nav.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); btn.textContent = open ? 'Close' : 'Menu'; root.style.overflow = open ? 'hidden' : ''; }
  btn.addEventListener('click', function () { menu(!nav.classList.contains('open')); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); btn.focus(); } });
  matchMedia('(min-width:901px)').addEventListener('change', function (e) { if (e.matches) menu(false); });

  /* ---------- Contact form ---------- */
  var form = $('leadForm'), status = $('formStatus');
  function say(msg, bad) { status.hidden = false; status.className = 'status wide' + (bad ? ' error' : ''); status.textContent = msg; }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new FormData(form), get = function (k) { return String(data.get(k) || '').trim(); }, bad = [];
    [['f-name', !get('name')], ['f-biz', !get('business')], ['f-email', !/^\S+@\S+\.\S+$/.test(get('email'))]].forEach(function (c) { $(c[0]).setAttribute('aria-invalid', c[1] ? 'true' : 'false'); if (c[1]) bad.push($(c[0])); });
    if (bad.length) { say('Please add your name, business and a valid email, then send again.', true); bad[0].focus(); return; }
    if (document.body.hasAttribute('data-preview')) { say('This is a preview, so nothing was sent. On the live site this goes to charlie@vylosmedia.com.'); return; }
    var send = form.querySelector('button'); send.disabled = true; send.textContent = 'Sending…';
    data.set('_subject', 'New inquiry: ' + get('business'));
    fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw 0; form.reset(); location.href = '/thanks/'; })
      .catch(function () { say('That didn’t go through. Please try again, or email charlie@vylosmedia.com.', true); send.disabled = false; send.textContent = 'Send message'; });
  });
  $('year').textContent = new Date().getFullYear();
})();
