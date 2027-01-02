(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var dev = $('dev'), timer = $('timer'), stage = $('stage'), stageIn = $('stage-in');
  if (!dev || !timer) return;

  var KO = document.documentElement.lang === 'ko';
  var T = window.CT_I18N || (KO ? {
    lab: { idle: '\uc2a4\ud398\uc774\uc2a4 \ub204\ub974\uae30', hold: '\ub204\ub974\ub294 \uc911\u2026', ready: '\uc900\ube44 \uc644\ub8cc', running: '', stopped: '\uc644\ub8cc' },
    hint: { idle: 'Space \ub97c \uae38\uac8c \ub204\ub974\uc138\uc694', hold: '\uacc4\uc18d \ub204\ub974\uc138\uc694\u2026', ready: '\ucd08\ub85d\uc0c9 \u2013 \ub5bc\uba74 \uc2dc\uc791', running: 'Space \ub97c \ub20c\ub7ec \uc815\uc9c0', stopped: '\uae30\ub85d \uc800\uc7a5\ub428' },
    none: '\uc544\uc9c1 \uae30\ub85d\uc774 \uc5c6\uc2b5\ub2c8\ub2e4', on: '\ud6a8\uacfc\uc74c \ucf1c\uc9d0', off: '\ud6a8\uacfc\uc74c \uaebc\uc9d0'
  } : {
    lab: { idle: 'HOLD SPACE', hold: 'HOLD\u2026', ready: 'READY', running: '', stopped: 'DONE' },
    hint: { idle: 'Hold Space', hold: 'Keep holding\u2026', ready: 'Green \u2013 release to start', running: 'Press Space to stop', stopped: 'Solve saved' },
    none: 'No solves yet', on: 'Sound on', off: 'Sound off'
  });

  /* ---------- 폰(터치) 문구 ---------- */
  var TT = T.touch || (KO ? {
    open: '\ub20c\ub7ec\uc11c \ud0c0\uc774\uba38 \uc5f4\uae30', lab: '\uae38\uac8c \ub204\ub974\uae30', idle: '\ud328\ub4dc\ub97c \uae38\uac8c \ub204\ub974\uc138\uc694', running: '\ud654\uba74\uc744 \ub20c\ub7ec \uc815\uc9c0',
    how: '\ud328\ub4dc\ub97c \uae38\uac8c \ub20c\ub7ec \ucd08\ub85d\uc0c9\uc774 \ub418\uba74 \ub5bc\uc11c \uc2dc\uc791\ud558\uace0, \ud654\uba74\uc744 \ub204\ub974\uba74 \uc815\uc9c0\ud569\ub2c8\ub2e4.'
  } : {
    open: 'Tap to open the timer', lab: 'HOLD', idle: 'Hold the pads', running: 'Tap to stop',
    how: 'Hold the pads until they turn green, lift to start, tap to stop.'
  });
  var SMALL = window.matchMedia ? window.matchMedia('(max-width:899px),(hover:none) and (pointer:coarse)') : { matches: false };
  var full = false;          // true = 폰에서 화면 전체로 연 상태

  var AD_AFTER = 5;          // 앱 설치 안내를 보여줄 풀이 횟수(페이지 방문당 1회)
  var READY_DELAY = 300;     // 앱 기본 준비 지연(0.3초)

  /* ---------- 효과음(앱과 같은 wav) ---------- */
  var actx = null, bufs = {}, sndOn = true;
  function audioInit() {
    try {
      if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
      actx = new (window.AudioContext || window.webkitAudioContext)();
      ['press', 'ready', 'start', 'stop', 'best', 'click'].forEach(function (n) {
        fetch('/cubetimer/audio/' + n + '.wav').then(function (r) { return r.arrayBuffer(); })
          .then(function (b) { return actx.decodeAudioData(b); })
          .then(function (d) { bufs[n] = d; }).catch(function () {});
      });
    } catch (e) { actx = null; }
  }
  function sfx(n) {
    if (!sndOn || !actx || !bufs[n]) return;
    try { var src = actx.createBufferSource(); src.buffer = bufs[n]; src.connect(actx.destination); src.start(0); } catch (e) {}
  }
  window.__cubeAudio = function () { return { state: actx && actx.state, loaded: Object.keys(bufs) }; };

  function ev(name, params) { try { if (window.gtag) window.gtag('event', name, params || {}); } catch (e) {} }

  /* ---------- 화면 맞춤 ---------- */
  var fitW = 0, keyText = null;
  function fit() {
    var sm = SMALL.matches, kh = $('keyhint'), tip = $('start').querySelector('span');
    if (keyText === null) keyText = [kh ? kh.innerHTML : '', tip ? tip.textContent : ''];
    if (kh) { if (sm) kh.textContent = TT.how; else kh.innerHTML = keyText[0]; }
    if (tip) tip.textContent = sm ? TT.open : keyText[1];
    if (sm && fitW === window.innerWidth) return;
    fitW = window.innerWidth;
    var k = Math.min(1, (window.innerWidth - 32) / (sm ? 460 : 780), (window.innerHeight - 70) / 780);
    k = Math.max(k, 0.5);
    stage.style.height = Math.round(780 * k) + 'px';
    stageIn.style.transform = 'scale(' + k + ')';
    stageIn.style.setProperty('--k', k);
  }
  window.addEventListener('resize', fit); fit();

  /* ---------- 스크램블(3x3, 무작위 이동 20수) ---------- */
  var FACES = ['U', 'D', 'L', 'R', 'F', 'B'], AXIS = { U: 0, D: 0, L: 1, R: 1, F: 2, B: 2 };
  function scramble() {
    var out = [], last = '', prev = '';
    while (out.length < 20) {
      var f = FACES[Math.floor(Math.random() * 6)];
      if (f === last) continue;
      if (prev && AXIS[f] === AXIS[last] && AXIS[f] === AXIS[prev]) continue;
      prev = last; last = f;
      out.push(f + ['', "'", '2'][Math.floor(Math.random() * 3)]);
    }
    return out.join(' ');
  }

  /* ---------- 기록·통계 ---------- */
  var solves = [];
  function fmt(ms) {
    var cs = Math.floor(ms / 10), s = Math.floor(cs / 100), c = cs % 100;
    var cc = (c < 10 ? '0' : '') + c;
    if (s >= 60) { var m = Math.floor(s / 60), ss = s % 60; return m + ':' + (ss < 10 ? '0' : '') + ss + '.' + cc; }
    return s + '.' + cc;
  }
  function ao(n) {
    if (solves.length < n) return null;
    var a = solves.slice(-n).slice().sort(function (x, y) { return x - y; });
    var t = Math.ceil(n * 0.05), sum = 0, i;
    a = a.slice(t, a.length - t);
    for (i = 0; i < a.length; i++) sum += a[i];
    return sum / a.length;
  }
  function setT(id, v) { $(id).textContent = v == null ? '–' : fmt(v); }
  function renderStats() {
    var n = solves.length, sum = 0, best = null, i;
    for (i = 0; i < n; i++) { sum += solves[i]; if (best === null || solves[i] < best) best = solves[i]; }
    setT('sBest', best); setT('sMean', n ? sum / n : null);
    $('sN').textContent = n; setT('sA5', ao(5)); setT('sA12', ao(12)); setT('sA100', ao(100));
    $('solveno').textContent = '#' + (n + 1);
    var ol = $('recentlist'), h = '';
    if (!n) h = '<li class="empty">' + T.none + '</li>';
    for (i = n - 1; i >= 0 && i >= n - 8; i--) h += '<li><small>#' + (i + 1) + '</small>' + fmt(solves[i]) + '</li>';
    ol.innerHTML = h;
  }

  /* ---------- 타이머 상태기계 ---------- */
  var view = 'home';         // home | rotating | timer
  var state = 'idle';        // idle | hold | ready | running | stopped
  var holdTimer = 0, t0 = 0, raf = 0, swallowUp = false, adShown = false, adPending = false;
  var LAB = T.lab, HINT = T.hint;

  function setState(s) {
    state = s; timer.setAttribute('data-state', s);
    var labs = timer.querySelectorAll('.plab'), i;
    for (i = 0; i < labs.length; i++) labs[i].textContent = full && s === 'idle' ? TT.lab : LAB[s];
    $('hint').textContent = full && TT[s] ? TT[s] : HINT[s];
  }
  function showTime(txt) {
    var el = $('time'); el.textContent = txt; el.className = txt.length > 6 ? 'long' : '';
    if (full) fitTime(txt.length);
  }
  var timeKey = '';
  function fitTime(n, force) {   // 폰: 남은 칸 안에서 시간 글자를 가장 크게
    n = Math.max(5, n);
    var el = $('time'), key = n + '/' + window.innerWidth + '/' + window.innerHeight;
    if (!force && key === timeKey) return;
    timeKey = key;
    var m = $('mini'); m.style.fontSize = '';
    var fs = parseFloat(window.getComputedStyle(m).fontSize);
    if (m.scrollWidth > m.clientWidth) m.style.fontSize = Math.max(10, Math.floor(fs * m.clientWidth / m.scrollWidth * 10) / 10) + 'px';
    el.style.fontSize = Math.floor(Math.min(el.clientWidth / (n * 0.62), el.clientHeight * 0.94)) + 'px';
  }
  window.addEventListener('resize', function () { if (full) fitTime($('time').textContent.length, true); });
  function newScramble() { $('scramble').textContent = scramble(); if (full) fitTime($('time').textContent.length, true); }
  function tick() {
    if (state !== 'running') return;
    showTime(fmt(performance.now() - t0));
    raf = requestAnimationFrame(tick);
  }
  function adOpen() { return !$('adwrap').hidden; }

  function down(at) {
    if (view !== 'timer' || adOpen()) return;
    if (state === 'idle' || state === 'stopped') {
      if (state === 'stopped') return;   // 손을 뗀 뒤 다음 풀이
      sfx('press'); setState('hold'); showTime('0.00');
      holdTimer = setTimeout(function () { if (state === 'hold') { setState('ready'); sfx('ready'); } }, READY_DELAY);
    } else if (state === 'running') {
      var ms = (at || performance.now()) - t0;
      cancelAnimationFrame(raf);
      var prevBest = solves.length ? Math.min.apply(null, solves) : null;
      solves.push(ms); swallowUp = true;
      sfx(prevBest !== null && ms < prevBest ? 'best' : 'stop');
      showTime(fmt(ms)); setState('stopped'); renderStats(); newScramble();
      ev('cube_demo_solve', { solve_count: solves.length });
      if (solves.length === AD_AFTER && !adShown) adPending = true;
    }
  }
  function up(at) {
    if (view !== 'timer') return;
    if (swallowUp) { swallowUp = false; setState('idle'); maybeAd(); return; }
    if (state === 'hold') { clearTimeout(holdTimer); setState('idle'); }
    else if (state === 'ready') { sfx('start'); t0 = at || performance.now(); setState('running'); raf = requestAnimationFrame(tick); }
  }

  document.addEventListener('keydown', function (e) {
    if (e.code !== 'Space' && e.key !== ' ') return;
    if (view !== 'timer' || adOpen()) return;
    e.preventDefault(); audioInit();
    if (!e.repeat) down();
  });
  document.addEventListener('keyup', function (e) {
    if (e.code !== 'Space' && e.key !== ' ') return;
    if (view !== 'timer' || adOpen()) return;
    e.preventDefault(); up();
  });
  window.addEventListener('blur', function () {
    if (state === 'hold' || state === 'ready') { clearTimeout(holdTimer); setState('idle'); }
  });

  /* ---------- 가로 회전 ---------- */
  var busy = false;
  function openTimer() {
    if (busy || view !== 'home') return; busy = true; view = 'rotating';
    ev('cube_demo_open'); audioInit();
    bgmStop();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    try { stage.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { }
    dev.classList.add('rot');
    setTimeout(function () {
      dev.classList.add('notrans');
      dev.classList.remove('rot', 'portrait'); dev.classList.add('landscape');
      timer.classList.add('show');
      newScramble(); setState('idle'); showTime('0.00'); renderStats();
      void dev.offsetWidth; dev.classList.remove('notrans');
      view = 'timer'; busy = false;
    }, 1000);
  }
  function closeTimer() {
    if (busy || view !== 'timer' || state === 'running') return; busy = true; view = 'rotating';
    heroNext();
    clearTimeout(holdTimer);
    dev.classList.add('notrans');
    timer.classList.remove('show');
    dev.classList.remove('landscape'); dev.classList.add('portrait', 'rot');
    void dev.offsetWidth; dev.classList.remove('notrans');
    requestAnimationFrame(function () { dev.classList.remove('rot'); });
    setTimeout(function () { view = 'home'; busy = false; bgmPlay(); }, 1000);
  }
  /* ---------- 폰: 화면 전체로 열고 손으로 조작 ---------- */
  var pushed = false, pts = {}, wl = null, eat = false;   // eat = 멈추려고 친 손이 위쪽 단추까지 누르지 않게
  function wake() {          // 푸는 동안 화면이 꺼지지 않게
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { if (full) wl = w; else w.release(); }).catch(function () {}); } catch (e) {}
  }
  function openFull() {
    if (busy || view !== 'home') return;
    full = true; view = 'timer'; pts = {}; eat = false;
    if (!$('sndbtn').querySelector('svg')) $('sndbtn').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-on" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/><path class="i-off" d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>';
    ev('cube_demo_open', { mode: 'touch' }); audioInit(); bgmStop();
    document.body.appendChild(timer); timer.classList.add('full', 'show');
    document.documentElement.classList.add('ct-full');
    try { history.pushState({ ct: 1 }, ''); pushed = true; } catch (e) { pushed = false; }
    newScramble(); setState('idle'); showTime('0.00'); renderStats(); wake();
  }
  function closeFull() {
    if (!full) return;
    clearTimeout(holdTimer); cancelAnimationFrame(raf); swallowUp = false;
    full = false; setState('idle'); showTime('0.00'); $('time').style.fontSize = ''; $('mini').style.fontSize = ''; timeKey = ''; view = 'home'; closeAd();
    timer.classList.remove('full', 'show'); $('scr').appendChild(timer);
    document.documentElement.classList.remove('ct-full');
    if (wl) { try { wl.release(); } catch (e) {} wl = null; }
    heroNext(); bgmPlay();
  }
  window.addEventListener('popstate', closeFull);
  document.addEventListener('visibilitychange', function () { if (full && !document.hidden) wake(); });
  function when(e) { var n = performance.now(), t = e.timeStamp; return t > 0 && t <= n && n - t < 500 ? t : n; }
  timer.addEventListener('pointerdown', function (e) {
    if (!full || adOpen() || (e.pointerType === 'mouse' && e.button)) return;
    if (state === 'running') eat = true; else if (!Object.keys(pts).length) eat = false;
    if (state !== 'running' && e.target.closest && e.target.closest('button')) return;
    pts[e.pointerId] = 1; audioInit(); down(when(e));
  });
  timer.addEventListener('pointerup', function (e) {
    if (!full || !pts[e.pointerId]) return;
    delete pts[e.pointerId]; up(when(e));
  });
  timer.addEventListener('pointercancel', function (e) {
    if (!full || !pts[e.pointerId]) return;
    delete pts[e.pointerId];
    if (state === 'hold' || state === 'ready') { clearTimeout(holdTimer); setState('idle'); }
    else if (swallowUp) up();
  });
  timer.addEventListener('click', function (e) { if (full && eat) { eat = false; e.stopPropagation(); e.preventDefault(); } }, true);
  timer.addEventListener('contextmenu', function (e) { if (full) e.preventDefault(); });

  $('start').addEventListener('click', function () { if (SMALL.matches) openFull(); else openTimer(); });
  $('back').addEventListener('click', function () { this.blur(); if (!full) closeTimer(); else if (pushed) history.back(); else closeFull(); });
  $('sndbtn').addEventListener('click', function () {
    this.blur(); sndOn = !sndOn; this.classList.toggle('off', !sndOn);
    this.setAttribute('aria-pressed', sndOn); this.setAttribute('aria-label', sndOn ? T.on : T.off);
    if (sndOn) { audioInit(); sfx('ready'); }
  });
  $('resetbtn').addEventListener('click', function () {
    this.blur(); if (state === 'running') return;
    solves = []; renderStats(); showTime('0.00'); newScramble(); setState('idle');
  });

  /* ---------- 앱 설치 안내(풀이 사이, 닫기 가능) ---------- */
  function maybeAd() {
    if (!adPending || adShown) return;
    if (view === 'timer' && state === 'idle') {
      setTimeout(function () {
        if (state !== 'idle' || adShown) { maybeAd(); return; }
        adShown = true; adPending = false;
        $('adwrap').hidden = false; $('adx').focus();
        ev('cube_demo_ad_shown');
      }, 700);
    } else { setTimeout(maybeAd, 500); }
  }
  function closeAd() {
    if (!adOpen()) return;
    $('adwrap').hidden = true; ev('cube_demo_ad_close');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  $('adx').addEventListener('click', closeAd);
  $('adlater').addEventListener('click', closeAd);
  $('adwrap').addEventListener('click', function (e) { if (e.target === this) closeAd(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAd(); });

  /* ---------- 플레이 버튼 위치별 측정 ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[data-place]') : null;
    if (a) ev('cube_demo_play_click', { place: a.getAttribute('data-place'), link_id: 'play-' + a.getAttribute('data-place') });
  });
  (function () { var L = document.querySelectorAll('a[data-place]'), i; for (i = 0; i < L.length; i++) if (!L[i].id) L[i].id = 'play-' + L[i].getAttribute('data-place'); })();

  /* ---------- 유튜브 영상: 클릭 시 플레이어 로드 ---------- */
  (function () {
    var box = $('appvideo'); if (!box) return;
    var b = box.querySelector('.ytplay'); if (!b) return;
    b.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + box.getAttribute('data-yt') + '?autoplay=1&rel=0&hl=' + (document.documentElement.lang || 'en');
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
      f.title = 'TwoHand Cube Timer app video';
      box.innerHTML = ''; box.appendChild(f); ev('cube_demo_video_play');
    });
  })();

  /* ---------- 앱 1.7.0 홈 재현: 히어로 무작위 교체 · 음악 단추 · 설정 단추 · 클릭음 ---------- */
  var HERO_N = 11, heroLast = -1, heroEl = null;
  function heroSrc(i) { return '/cubetimer/img/hero/twohand-cube-timer-home-hero-' + ('0' + (i + 1)).slice(-2) + '.webp'; }
  function heroPick() {
    var i;
    if (heroLast < 0) i = Math.floor(Math.random() * HERO_N);
    else { var k = Math.floor(Math.random() * (HERO_N - 1)); i = k >= heroLast ? k + 1 : k; }
    heroLast = i; return i;
  }
  function heroNext() {
    if (!heroEl) return;
    var src = heroSrc(heroPick()), im = new Image();
    im.onload = function () { heroEl.src = src; };
    im.src = src;
  }
  var bgm = null, bgmOn = false, bgmLast = -1;
  function bgmNext() {
    var k = Math.floor(Math.random() * 3), i = k >= bgmLast && bgmLast >= 0 ? k + 1 : k;
    if (bgmLast < 0) i = Math.floor(Math.random() * 4);
    bgmLast = i; bgm.src = '/cubetimer/audio/bgm/house_' + (i + 1) + '.ogg';
    var p = bgm.play(); if (p && p.catch) p.catch(function () {});
  }
  function bgmPlay() {
    if (!bgmOn || view !== 'home' || document.hidden) return;
    if (!bgm) { bgm = new Audio(); bgm.volume = 0.5; bgm.addEventListener('ended', bgmNext); }
    if (!bgm.src) bgmNext(); else { var p = bgm.play(); if (p && p.catch) p.catch(function () {}); }
  }
  function bgmStop() { if (bgm) bgm.pause(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) bgmStop(); else bgmPlay(); });
  (function () {
    var home = $('home'), start = $('start');
    if (!home || !start) return;
    heroEl = document.createElement('img');
    heroEl.className = 'hhero'; heroEl.alt = ''; heroEl.draggable = false; heroEl.setAttribute('aria-hidden', 'true');
    heroEl.src = heroSrc(heroPick());
    var key = document.createElement('img');
    key.className = 'hkey'; key.alt = ''; key.draggable = false; key.setAttribute('aria-hidden', 'true');
    key.src = '/cubetimer/img/twohand-cube-timer-home-settings-key.webp';
    home.insertBefore(heroEl, start); home.insertBefore(key, start);
    var probe = document.createElement('audio');
    if (!probe.canPlayType || !probe.canPlayType('audio/ogg')) return;
    var mb = document.createElement('button');
    mb.id = 'musicbtn'; mb.type = 'button'; mb.className = 'off'; mb.setAttribute('aria-pressed', 'false'); mb.setAttribute('aria-label', T.music || 'Music');
    mb.innerHTML = '<svg class="i-on" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>' +
      '<svg class="i-off" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.27 3L3 4.27l9 9v.28c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4v-1.73L19.73 21 21 19.73 4.27 3zM14 7h4V3h-6v5.18l2 2z"/></svg>';
    home.insertBefore(mb, start);
    mb.addEventListener('click', function () {
      this.blur(); bgmOn = !bgmOn; this.className = bgmOn ? 'on' : 'off'; this.setAttribute('aria-pressed', bgmOn ? 'true' : 'false');
      if (bgmOn) bgmPlay(); else bgmStop();
      ev('cube_demo_music', { on: bgmOn ? 1 : 0 });
    });
  })();
  ['start', 'back', 'resetbtn', 'adx', 'adlater', 'musicbtn'].forEach(function (id) {
    var el = $(id); if (el) el.addEventListener('click', function () { audioInit(); sfx('click'); });
  });

  renderStats();
})();
