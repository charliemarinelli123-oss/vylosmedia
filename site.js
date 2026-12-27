(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  function play(v) { var p = v.play(); if (p) p.catch(function () {}); }
  function load(v) { if (v.dataset.src) { v.src = v.dataset.src; v.preload = 'metadata'; delete v.dataset.src; } }

  /* Header */
  var nav = $('.nav'), hero = $('.hero');
  if (!nav.classList.contains('solid')) {
    var header = function () { nav.classList.toggle('solid', window.scrollY > 20); };
    addEventListener('scroll', header, { passive: true });
    header();
  }

  var menu = $('.menu'), drawer = $('.drawer');
  function setMenu(open) {
    menu.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    drawer.classList.toggle('open', open);
    document.documentElement.style.overflow = open ? 'hidden' : '';
    $$('main, .footer').forEach(function (el) { el.inert = open; });
  }
  menu.addEventListener('click', function () { setMenu(menu.getAttribute('aria-expanded') !== 'true'); });
  $$('a', drawer).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawer.classList.contains('open')) { setMenu(false); menu.focus(); }
  });
  matchMedia('(min-width: 821px)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });

  /* Reveals */
  var rv = $$('.rv');
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  rv.forEach(function (el) { seen.observe(el); });

  /* Load previews shortly before they are needed */
  var near = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { load(e.target); near.unobserve(e.target); } });
  }, { rootMargin: '500px 0px' });
  $$('.frame video, .stage video').forEach(function (v) { near.observe(v); });

  /* Hero film */
  var film = $('.hero video'), pause = $('#pause'), halted = still, heroIn = true;
  function runHero() { if (heroIn && !halted && !(player && player.open)) play(film); else film.pause(); }
  var player = $('.player');
  if (film) {
    film.addEventListener('playing', function () { film.classList.add('on'); });
    var label = function () { pause.textContent = halted ? 'Play' : 'Pause'; };
    label();
    pause.hidden = false;
    pause.addEventListener('click', function () { halted = !halted; label(); runHero(); });
    new IntersectionObserver(function (e) { heroIn = e[0].isIntersecting; runHero(); }).observe(hero);
  }

  /* Selected works: hover on a computer, in view on a phone */
  function start(f) { var v = $('video', f); load(v); play(v); }
  function stop(f) { $('video', f).pause(); f.classList.remove('playing'); }
  $$('.work').forEach(function (w) {
    var f = $('.frame', w), v = $('video', f);
    v.addEventListener('playing', function () { f.classList.add('playing'); });
    f.addEventListener('click', function () { openFilm(f); });
    if (hover) {
      w.addEventListener('mouseenter', function () { start(f); });
      w.addEventListener('mouseleave', function () { stop(f); });
    } else if (!still) {
      new IntersectionObserver(function (e) { e[0].isIntersecting ? start(f) : stop(f); }, { threshold: .6 }).observe(f);
    }
  });

  /* Sectors */
  var rows = $$('.row'), shots = $$('.shot'), stage = $('.stage'), active = 0, stageIn = false;
  var wide = matchMedia('(min-width: 821px)');
  function runShots() {
    shots.forEach(function (s, i) {
      var v = $('video', s);
      if (i === active && stageIn && !still) { load(v); play(v); } else v.pause();
    });
  }
  function pick(i, toggle) {
    active = toggle && rows[i].classList.contains('on') ? -1 : i;
    rows.forEach(function (r, n) {
      var on = n === active, v = $('.inline', r);
      r.classList.toggle('on', on);
      $('button', r).setAttribute('aria-expanded', wide.matches || on);
      if (!wide.matches && on) { load(v); if (!still) play(v); } else v.pause();
    });
    if (wide.matches) { shots.forEach(function (s, n) { s.classList.toggle('on', n === active); }); runShots(); }
  }
  rows.forEach(function (r, i) {
    r.addEventListener('mouseenter', function () { if (wide.matches && hover) pick(i); });
    $('button', r).addEventListener('focus', function () { if (wide.matches) pick(i); });
    $('button', r).addEventListener('click', function () { pick(i, !wide.matches); });
  });
  if (rows.length) {
    pick(0);
    wide.addEventListener('change', function () { pick(0); });
    new IntersectionObserver(function (e) { stageIn = e[0].isIntersecting; runShots(); }).observe(stage);
  }

  /* Player */
  var openFilm = function () {};
  if (player) {
    var pv = $('video', player), seek = $('.seek', player), dragging = false, frame, opener, wait;
    var bPlay = $('[data-act=play]', player), bMute = $('[data-act=mute]', player);
    var tick = function () {
      if (pv.duration && !dragging) seek.value = pv.currentTime / pv.duration * 1000;
      seek.style.setProperty('--p', seek.value / 10 + '%');
      if (player.open) frame = requestAnimationFrame(tick);
    };
    openFilm = function (b) {
      opener = b;
      $('.title', player).textContent = b.dataset.title;
      pv.poster = b.dataset.still || $('img', b).src;
      pv.preload = 'auto';
      pv.src = b.dataset.film;
      pv.setAttribute('aria-label', b.dataset.title);
      pv.muted = b.hasAttribute('data-silent');
      bMute.hidden = b.hasAttribute('data-silent');
      bMute.textContent = 'Mute';
      seek.value = 0;
      player.showModal();
      document.documentElement.style.overflow = 'hidden';
      if (film) film.pause();
      $$('.frame').forEach(stop);
      /* Hold on the still until enough has loaded to play without stopping */
      bPlay.textContent = 'Loading';
      clearTimeout(wait);
      wait = setTimeout(begin, 6000);
      cancelAnimationFrame(frame); tick();
      /* Phones hold back the download until play is asked for, so start in the tap itself */
      if (!hover) begin();
    };
    var begin = function () {
      clearTimeout(wait); wait = 0;
      if (!player.open) return;
      var p = pv.play();
      if (p) p.catch(function () { if (player.open && pv.paused) bPlay.textContent = 'Play'; });
    };
    pv.addEventListener('canplaythrough', function () { if (wait) begin(); });
    var toggle = function () {
      if (wait) return begin();
      pv.paused ? play(pv) : pv.pause();
    };
    pv.addEventListener('play', function () { bPlay.textContent = 'Pause'; });
    pv.addEventListener('pause', function () { bPlay.textContent = 'Play'; });
    pv.addEventListener('click', function (e) {
      /* The picture is letterboxed: a click on the empty part counts as the backdrop */
      var r = pv.getBoundingClientRect(), a = pv.videoWidth / pv.videoHeight;
      var w = Math.min(r.width, r.height * a), h = w / a;
      var out = Math.abs(e.clientX - r.left - r.width / 2) > w / 2 || Math.abs(e.clientY - r.top - r.height / 2) > h / 2;
      out ? player.close() : toggle();
    });
    player.addEventListener('click', function (e) { if (e.target === player) player.close(); });
    bPlay.addEventListener('click', toggle);
    bMute.addEventListener('click', function () { pv.muted = !pv.muted; bMute.textContent = pv.muted ? 'Unmute' : 'Mute'; });
    $('[data-act=close]', player).addEventListener('click', function () { player.close(); });
    seek.addEventListener('input', function () { dragging = true; if (pv.duration) pv.currentTime = seek.value / 1000 * pv.duration; });
    seek.addEventListener('change', function () { dragging = false; });
    player.addEventListener('close', function () {
      clearTimeout(wait); wait = 0;
      pv.pause(); pv.removeAttribute('src'); pv.removeAttribute('poster'); pv.load();
      document.documentElement.style.overflow = '';
      if (film) runHero();
      opener.focus({ preventScroll: true });
    });
    $('#reel').addEventListener('click', function () { openFilm(this); });
  }

  /* Copy email */
  var mail = $('#copy');
  var copied;
  if (mail) mail.addEventListener('click', function () {
    var note = $('.copied');
    navigator.clipboard.writeText(mail.dataset.mail).then(function () {
      note.textContent = 'Copied'; note.classList.add('on');
      clearTimeout(copied);
      copied = setTimeout(function () { note.classList.remove('on'); note.textContent = ''; }, 2200);
    }).catch(function () { location.href = 'mailto:' + mail.dataset.mail; });
  });

  /* Inquiry form */
  var form = $('#leadForm');
  if (form) form.addEventListener('input', function (e) {
    if (e.target.getAttribute('aria-invalid') !== 'true') return;
    e.target.setAttribute('aria-invalid', 'false');
    if (!$('[aria-invalid=true]', form)) $('.status', form).hidden = true;
  });
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var status = $('.status', form), send = $('.send', form), data = new FormData(form), bad = [];
    var text = function (k) { return String(data.get(k) || '').trim(); };
    [['f-name', !text('name')], ['f-biz', !text('business')], ['f-email', !/^\S+@\S+\.\S+$/.test(text('email'))]].forEach(function (c) {
      var el = document.getElementById(c[0]);
      el.setAttribute('aria-invalid', c[1]);
      if (c[1]) bad.push(el);
    });
    status.hidden = !bad.length;
    if (bad.length) {
      status.textContent = 'Add your name, business and a valid email, then send again.';
      bad[0].focus();
      return;
    }
    var types = data.getAll('project_type');
    data.delete('project_type');
    data.set('project_type', types.join(', ') || 'Not selected');
    data.set('_subject', 'New inquiry: ' + text('business'));
    send.disabled = true;
    $('span', send).textContent = 'Sending';
    fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } }).then(function (r) {
      if (!r.ok) throw 0;
      form.hidden = true;
      var sent = $('.sent');
      sent.hidden = false;
      sent.focus({ preventScroll: true });
      sent.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
    }).catch(function () {
      status.hidden = false;
      status.textContent = 'That didn’t go through. Try again, or email charlie@vylosmedia.com.';
      send.disabled = false;
      send.focus({ preventScroll: true });
      $('span', send).textContent = 'Send inquiry';
    });
  });
})();
