/* =========================================================
   In my ORBIT 포트폴리오 — 피그마 프로토타입에 있는 동작만 구현
   1. ABOUT 큰 문구: 스크롤 1번 → 작업 이미지가 지나감, 2번 → 한글, 3번 → 다음 섹션
   2. WORKS: 카드 그리드 + 상세페이지 링크
   3. TOP 버튼: 맨 위로 스크롤
   + 요청 인터랙션: HOME 입자가 궤도를 따라 돌고, 마우스를 움직이면 물결처럼 흩어졌다 돌아옴
   (호버 상태들은 style.css 에 있음)
   ========================================================= */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* HOME 입자 · 배경 물결 · 입자 잔상은 fx.js */

/* ───────── 1. ABOUT ───────── */
(() => {
  /* 피그마 Frame 2147224728: Default → Variant2, On click, Smart Animate 2s ease-in-out */
  const S_IMGS = [ // [left, top, w, h, 이미지들, 배경, 투명도] — 피그마 Default 상태 위치
    [483, 950, 390, 292.5, [['mumchit.jpg']]],
    [955, 1082, 390, 292.5, [['compass.jpg', 'left:-7.77%;top:-7.63%;width:115.45%;height:115.45%']], '#d9e5ec'],
    [144, 1460, 276, 206.814, [['poster.jpg']]],
    [597, 1728, 276, 206.814, [['icon.jpg', 'left:0;top:-0.06%;width:200.48%;height:201.92%']]],
    [1498, 1486, 276, 206.814, [['rock.png', 'left:-16.2%;top:-9.05%;width:132.42%;height:117.81%']]],
    [282, 2357, 390, 292.5, [['fitlink-new.jpg']], '#d9e5ec'],
    [1202, 2072, 390, 292.5, [['typo.jpg', 'left:-0.02%;top:0;width:112.5%;height:100%']], '#d9e5ec', 0.94],
    [540, 3063, 390, 292.5, [['martens-b.jpg']]],
    [1166, 2770, 390, 292.5, [['ridi-a.jpg'], ['ridi-b.jpg', 'left:-10.56%;top:-10.7%;width:121.02%;height:121.13%'],
      ['ridi-c.png', 'inset:0;width:100%;height:100%'], ['ridi-d.png', 'left:-10.56%;top:-10.7%;width:121.02%;height:121.13%']]],
  ];
  const statementEl = document.getElementById('statement');
  const imagesEl = document.getElementById('statementImages');
  const u = (n) => `calc(${n} * var(--u))`;
  imagesEl.innerHTML = S_IMGS.map(([l, t, w, h, imgs, bg, op]) => {
    const style = `left:${u(l)};top:${u(t)};width:${u(w)};height:${u(h)};${bg ? `background:${bg};` : ''}${op ? `opacity:${op};` : ''}`;
    const inner = imgs.map(([src, css]) => css
      ? `<img src="assets/${src}" alt="" decoding="async" style="${css}">`
      : `<img class="cover" src="assets/${src}" alt="" decoding="async">`).join('');
    return `<div class="s-img" style="${style}">${inner}</div>`;
  }).join('');

  /* Text Roll-over: 피그마 Default(영문) → 클릭 → Variant2(이미지) → Variant3(한글), Variant4(한글) → … → 영문
     글자 전환을 X축 3D 롤로: 보이던 줄은 위로 넘어가고, 다른 언어 줄이 아래에서 올라온다 */
  let lang = 'en';
  const lines = [...statementEl.querySelectorAll('.statement__line')];
  function rollText() {
    const next = lang === 'en' ? 'kr' : 'en';
    const incoming = lines.filter((l) => l.dataset.lang === next);
    const outgoing = lines.filter((l) => l.dataset.lang === lang);
    // 들어올 줄은 '아래' 출발 위치로 즉시 되돌린 뒤 회전시킨다
    incoming.forEach((l) => { l.classList.add('no-anim'); l.classList.remove('is-out', 'is-shown'); });
    void statementEl.offsetWidth;
    incoming.forEach((l) => { l.classList.remove('no-anim'); l.classList.add('is-shown'); l.removeAttribute('aria-hidden'); });
    outgoing.forEach((l) => { l.classList.remove('is-shown'); l.classList.add('is-out'); l.setAttribute('aria-hidden', 'true'); });
    lang = next;
    statementEl.setAttribute('aria-label', lang === 'en'
      ? 'I am grounded in my perspective, free to explore new trajectories'
      : '저는 저만의 시선을 하나의 중심으로 삼아, 새로운 디자인 궤적을 자유롭게 그려갑니다');
  }

  /* ── 스크롤 단계 (데스크톱): 큰 문장이 화면 가운데에 오면 페이지 스크롤을 잠시 멈추고
       스크롤 1번 → 작업 썸네일이 아래에서 위로 지나감 (피그마 Variant2, 2s ease-in-out)
       스크롤 2번 → 한글로 전환 (X축 롤)
       스크롤 3번 → 잠금이 풀려 아래로 내려감
     위로 스크롤하면 언제든 잠금이 풀린다. 문장이 화면 아래로 완전히 벗어나면 영문으로 되돌려 다시 볼 수 있게 한다. */
  let stage = 0, busy = false, locked = false, swallow = false, lastWheel = 0, lastInput = 0, prevY = window.scrollY;
  const canLock = () => window.innerWidth > 900 && !reduceMotion;
  const anchor = () => {
    const r = statementEl.getBoundingClientRect();
    return Math.round(r.top + window.scrollY - Math.max(0, (window.innerHeight - r.height) / 2));
  };

  function playImages(done) {
    statementEl.classList.add('is-playing');
    imagesEl.classList.add('is-playing');
    imagesEl.addEventListener('transitionend', function end(e) {
      if (e.target !== imagesEl) return;
      imagesEl.removeEventListener('transitionend', end);
      // 다 지나가면 제자리로 (안 보이게) 돌려 둔다
      imagesEl.style.visibility = 'hidden';
      imagesEl.classList.remove('is-playing');
      statementEl.classList.remove('is-playing');
      requestAnimationFrame(() => requestAnimationFrame(() => { imagesEl.style.visibility = ''; done(); }));
    });
  }
  function advance() {
    if (busy) return;
    if (stage === 0) {
      busy = true;
      playImages(() => { stage = 1; busy = false; });
    } else if (stage === 1) {
      busy = true;
      rollText(); updateMask();
      setTimeout(() => { stage = 2; busy = false; locked = false; swallow = true; }, 1300); // 롤이 끝날 때까지
    }
  }
  function lockHere() { locked = true; window.scrollTo({ top: anchor(), behavior: 'instant' }); }

  window.addEventListener('wheel', (e) => {
    const now = performance.now();
    const newGesture = now - lastWheel > 200; // 트랙패드 관성은 한 번의 스크롤로 본다
    lastWheel = now; lastInput = now;
    if (swallow) { if (!newGesture) { e.preventDefault(); return; } swallow = false; }
    if (!locked) return;
    e.preventDefault();
    if (!newGesture) return;
    if (e.deltaY > 0) advance();
    else if (e.deltaY < 0 && !busy) locked = false; // 위로는 언제든 빠져나갈 수 있다
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    lastInput = performance.now();
    if (!locked) return;
    if ([' ', 'PageDown', 'ArrowDown', 'End'].includes(e.key)) { e.preventDefault(); advance(); }
    else if (['PageUp', 'ArrowUp', 'Home'].includes(e.key) && !busy) locked = false;
  });
  let touchY = 0;
  window.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; lastInput = performance.now(); }, { passive: true });
  window.addEventListener('touchmove', (e) => { lastInput = performance.now(); if (locked) e.preventDefault(); }, { passive: false });
  window.addEventListener('touchend', (e) => {
    if (!locked) return;
    const dy = touchY - e.changedTouches[0].clientY;
    if (dy > 30) advance(); else if (dy < -30 && !busy) locked = false;
  });
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (canLock()) {
      const a = anchor();
      // 사용자가 직접 스크롤해서 문장 자리를 지나갈 때만 멈춘다 (메뉴 이동 같은 자동 스크롤은 그대로 통과)
      if (!locked && stage < 2 && prevY < a && y >= a && y - a < window.innerHeight * 0.5 && performance.now() - lastInput < 250) lockHere();
      else if (locked && Math.abs(y - a) > 2) window.scrollTo({ top: a, behavior: 'instant' });
      // 문장이 화면 아래로 완전히 내려가면 처음 상태(영문)로
      if (stage === 2 && !busy && statementEl.getBoundingClientRect().top > window.innerHeight) { rollText(); updateMask(); stage = 0; }
    }
    prevY = y;
  }, { passive: true });
  window.About = { advance, get stage() { return stage; }, get locked() { return locked; }, lockHere }; // 확인용

  // 모바일 · 동작 줄이기: 잠금 없이 화면에 들어오면 한글로 전환
  if ('IntersectionObserver' in window) {
    let armed = true;
    new IntersectionObserver(([e]) => {
      if (canLock()) return;
      if (e.isIntersecting && e.intersectionRatio >= 0.55) { if (armed && lang === 'en') { armed = false; rollText(); } }
      else if (!e.isIntersecting) { armed = true; if (lang === 'kr') rollText(); }
    }, { threshold: [0, 0.55] }).observe(statementEl);
  }

  /* ── 궤도선: 글자와 겹치는 부분은 투명도 0 으로 서서히 사라진다 (글자 영역을 부드럽게 뚫은 마스크) ── */
  const orbitWrap = statementEl.querySelector('.statement__orbitwrap');
  function updateMask() {
    if (!orbitWrap || window.innerWidth <= 900) return;
    const W = statementEl.clientWidth, H = statementEl.clientHeight;
    if (!W || !H) return;
    const k = 0.5, uu = W / 1920; // 마스크는 절반 해상도로 (부드럽게 번지므로 충분)
    const c = document.createElement('canvas'); c.width = Math.ceil(W * k); c.height = Math.ceil(H * k);
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); // 보이는 영역
    g.globalCompositeOperation = 'destination-out';
    g.filter = `blur(${Math.max(4, 26 * uu * k)}px)`;
    const pad = 14 * uu;
    lines.filter((l) => l.dataset.lang === lang).forEach((l) => {
      l.querySelectorAll('.statement__big, .statement__iam, .statement__tags > span').forEach((sp) => {
        let x = sp.offsetLeft, y = sp.offsetTop; // transform(롤 회전)과 무관한 원래 자리
        for (let p = sp.offsetParent; p && p !== statementEl; p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop; }
        g.fillRect((x - pad) * k, (y - pad) * k, (sp.offsetWidth + pad * 2) * k, (sp.offsetHeight + pad * 2) * k);
      });
    });
    const url = c.toDataURL('image/png');
    orbitWrap.style.webkitMaskImage = orbitWrap.style.maskImage = `url(${url})`;
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(updateMask);
  let mt; window.addEventListener('resize', () => { clearTimeout(mt); mt = setTimeout(updateMask, 200); });

  /* ── 궤도 위를 공전하는 작은 원 5개 (궤도선과 같은 타원 · 같은 그라데이션 투명도) ── */
  const planets = [...statementEl.querySelectorAll('.statement__planet')];
  if (planets.length) {
    const P = [{ t: 0.55, speed: 0.068 }, { t: 3.6, speed: 0.105 }, { t: 1.9, speed: 0.083 }, { t: 5.0, speed: 0.128 }, { t: 2.8, speed: 0.057 }]; // 한 바퀴 약 50~110초 (이전보다 1.5배 빠르게), 서로 다른 속도
    const alphaAt = (y) => { // orbit-line.svg 의 세로 그라데이션 (아래 0 → 0.29 → 0.66 → 위 0)
      const t = Math.min(1, Math.max(0, (622.6 - y) / 626.9));
      return t < 0.288 ? t / 0.288 : t > 0.66 ? (1 - t) / 0.34 : 1;
    };
    let visible = false, last = 0, praf = 0;
    const place = () => planets.forEach((el, i) => {
      const x = 806.5 + 805.5 * Math.cos(P[i].t), y = 308.692 + 307.692 * Math.sin(P[i].t);
      el.style.left = `calc(${x.toFixed(2)} * var(--u))`; el.style.top = `calc(${y.toFixed(2)} * var(--u))`;
      el.style.opacity = (0.15 + 0.85 * alphaAt(y)).toFixed(3);
    });
    const tick = (now) => {
      praf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
      P.forEach((p) => { p.t += p.speed * dt; });
      place();
      if (visible) praf = requestAnimationFrame(tick);
    };
    place();
    if (!reduceMotion && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !praf) { last = 0; praf = requestAnimationFrame(tick); }
      }).observe(statementEl);
    }
  }
})();

/* ───────── 2. WORKS ───────── */
const CROP_121 = 'left:-10.56%;top:-10.7%;width:121.02%;height:121.13%';
/* page: 상세페이지 주소. 비워 두면(null) 카드는 목록에만 보이고 어디로도 이동하지 않는다.
   Poster / Icon / Back to ROCK 은 상세페이지 제작 전 — 완성되면 page: 'poster.html' 처럼 넣기만 하면 Grid·Circular 모두 연결된다. */
const WORKS = [
  { name: 'Mumchit', cat: 'UIUX Design', contrib: '30%', date: '2026.03~06', size: 'l', page: 'mumchit.html',
    imgs: [{ src: 'mumchit.jpg' }] },
  { name: 'COMPASS', cat: 'UIUX Design', contrib: '25%', date: '2026.08~11', size: 'l', bg: '#d9e5ec', page: 'compass.html',
    imgs: [{ src: 'compass.jpg', css: 'left:-7.77%;top:-7.63%;width:115.45%;height:115.45%' }] },
  { name: 'Poster Designs', cat: 'Graphic Design', contrib: '100%', date: '2026.07~12', size: 's', page: null,
    imgs: [{ src: 'poster.jpg' }] },
  { name: 'Icon Designs', cat: 'Graphic Design', contrib: '100%', date: '2026.04~12', size: 's', page: null,
    imgs: [{ src: 'icon.jpg', css: 'left:0;top:-0.06%;width:200.48%;height:201.92%' }] },
  { name: 'Back to ROCK', cat: 'Web Design', contrib: '100%', date: '2025.04~06', size: 's', page: null,
    imgs: [{ src: 'rock.png', css: 'inset:0;width:100%;height:100%;object-fit:cover;object-position:bottom' }] },
  { name: 'FIT LINK', cat: 'UIUX Design', contrib: '100%', date: '2026.09~12', size: 'l', page: 'fitlink.html',
    imgs: [{ src: 'fitlink-new.jpg' }] },
  { name: 'Typo Essay', cat: 'Web Design', contrib: '100%', date: '2026.03~06', size: 'l', bg: '#d9e5ec', opacity: 0.94, page: 'typo.html',
    imgs: [{ src: 'typo.jpg', css: 'left:-0.02%;top:0;width:112.5%;height:100%' }] },
  { name: 'Dr. Martens Campaign', cat: 'BX Design', contrib: '100%', date: '2026.09~12', size: 'l', page: 'martens.html',
    imgs: [{ src: 'martens-b.jpg' }] },
  { name: 'RIDI UI Redesign', cat: 'UIUX Design', contrib: '100%', date: '2026.04~06', size: 'l', page: 'ridi.html',
    imgs: [{ src: 'ridi-a.jpg' }, { src: 'ridi-b.jpg', css: CROP_121 }, { src: 'ridi-c.png', fill: true }, { src: 'ridi-d.png', css: CROP_121 }] },
];
const ROWS = [['a', [0, 1]], ['b', [2, 3, 4]], ['c', [5, 6]], ['d', [7, 8]]];

function mediaHTML(w) {
  const imgs = w.imgs.map((i) => i.css
    ? `<img src="assets/${i.src}" alt="" loading="lazy" draggable="false" style="${i.css}">`
    : `<img class="${i.fill ? 'fill' : 'cover'}" src="assets/${i.src}" alt="" loading="lazy" draggable="false">`).join('');
  const style = [w.bg ? `background:${w.bg}` : '', w.opacity ? `opacity:${w.opacity}` : ''].filter(Boolean).join(';');
  return `<div class="card__media-inner" style="${style}">${imgs}</div>`;
}
/* Circular 정보 줄: 썸네일 폭 안에서 — 작품명(박스 160px, Dr. Martens 232 · RIDI 171) 좌측 정렬,
   60px 뒤에 분야·기여도, 날짜는 썸네일 오른쪽 끝에 우측 정렬 */
const NAME_W = { 'Dr. Martens Campaign': 232, 'RIDI UI Redesign': 171 };
function cgMetaHTML(w) {
  return `<div class="cg__meta"><p class="cg__name" style="width:calc(${NAME_W[w.name] || 160} * var(--u))">${w.name}</p>`
    + `<div class="cg__cat"><span>${w.cat}</span><span>contrib. ${w.contrib}</span></div><p class="cg__date">${w.date}</p></div>`;
}
function metaHTML(w) {
  return `
      <div class="card__meta">
        <div class="card__left">
          <p class="card__name"><span>${w.name}</span></p>
          <div class="card__cat"><span>${w.cat}</span><span>contrib. ${w.contrib}</span></div>
        </div>
        <p class="card__date">${w.date}</p>
      </div>`;
}
// 상세페이지가 있으면 링크(<a>), 없으면 이동 기능이 없는 <div> — 디자인은 같다
function cardHTML(w) {
  const open = w.page ? `a href="${w.page}" class="card card--${w.size}"` : `div class="card card--${w.size} is-soon" aria-disabled="true"`;
  return `
    <${open}>
      <div class="card__media">${mediaHTML(w)}</div>${metaHTML(w)}
    </${w.page ? 'a' : 'div'}>`;
}
document.getElementById('grid').innerHTML = ROWS.map(([k, idx]) =>
  `<div class="row row--${k}">${idx.map((i) => cardHTML(WORKS[i])).join('')}</div>`).join('');

/* ── Circular: 3D 원형 갤러리 ──
   · 썸네일이 원통 둘레에 서 있고, 정면(중앙) 작업만 활성 → 아래 정보 영역에 그 작업 정보만 표시
   · 데스크톱: Works 영역이 화면에 고정되고 세로 스크롤 = 회전. 첫 작업 ↔ 마지막 작업 사이만 고정되므로
     끝까지 내리면 Contact, 끝까지 올리면 About 으로 자연스럽게 빠져나간다 (무한 회전 없음 → 스크롤 갇힘 없음)
   · 좌우 드래그(모바일은 스와이프) + 관성 + 가장 가까운 작업으로 스냅 */
(() => {
  const worksEl = document.getElementById('works');
  const cg = document.getElementById('circular');
  const stage = document.getElementById('cgStage');
  const ring = document.getElementById('cgRing');
  const info = document.getElementById('cgInfo');
  const buttons = [...document.querySelectorAll('.works__toggle button')];
  const N = WORKS.length;

  ring.innerHTML = WORKS.map((w, i) => w.page
    ? `<a class="cg__item" href="${w.page}" data-i="${i}" draggable="false" aria-label="${w.name}">${mediaHTML(w)}<span class="cg__shade"></span></a>`
    : `<div class="cg__item is-soon" data-i="${i}" aria-disabled="true" aria-label="${w.name}">${mediaHTML(w)}<span class="cg__shade"></span></div>`).join('');
  const items = [...ring.children];
  const shades = items.map((el) => el.querySelector('.cg__shade'));

  let mode = 'grid', cur = 0, target = 0, active = -1, W = 0, scrollLen = 0, raf = 0, lockUntil = 0;
  const isPinned = () => mode === 'circular'; // 모바일도 같은 방식 (스크롤로 회전)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mod = (v) => ((v % N) + N) % N;
  const wrap = (v) => { v = mod(v); return v >= N / 2 ? v - N : v; }; // -N/2 ~ N/2 (끝과 처음이 이어진 원형)
  const sectionTop = () => worksEl.getBoundingClientRect().top + window.scrollY;
  let pinOffset = 0;
  const worksTop = () => sectionTop() + (isPinned() ? pinOffset : 0);

  function layout() {
    worksEl.classList.toggle('is-pinned', isPinned());
    W = ring.offsetWidth || 1; // 가운데 썸네일 폭 (피그마 688)
    scrollLen = isPinned() ? Math.round(N * window.innerHeight * 0.42) : 0; // 한 바퀴(작업 전체) = 고정 구간
    worksEl.style.setProperty('--cg-scroll', `${scrollLen}px`);
    pinOffset = 0;
    if (isPinned() && window.innerWidth > 900) {
      const pin = document.getElementById('worksPin');
      // Keep the gallery centered while scrolling, without squeezing its surrounding gaps.
      const galleryTop = cg.getBoundingClientRect().top - pin.getBoundingClientRect().top;
      pinOffset = Math.max(0, galleryTop - Math.max(0, (window.innerHeight - cg.offsetHeight) / 2));
    }
    worksEl.style.setProperty('--cg-pin-offset', `${pinOffset}px`);
  }
  function scrollPosFor(t) { return worksTop() + (t / N) * scrollLen; }
  // t 와 같은 작업 위치(한 바퀴 차이) 가운데 지금 스크롤 위치에서 가장 가까운 곳 (0 ~ N)
  function nearestPos(t) {
    const p = clamp((window.scrollY - worksTop()) / (scrollLen || 1), 0, 1) * N;
    const m = mod(t), c = [m, m + N].filter((v) => v <= N);
    return c.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a));
  }

  function setActive(i) {
    if (i === active) return;
    const first = active === -1;
    active = i;
    items.forEach((el, k) => el.classList.toggle('is-active', k === i));
    const w = WORKS[i];
    const fill = () => {
      info.innerHTML = cgMetaHTML(w);
      info.setAttribute('aria-label', `${i + 1} / ${N} ${w.name}`);
    };
    if (first || reduceMotion) { fill(); return; }
    info.classList.add('is-switching'); // 이전 설명은 내려가며 사라지고 새 설명이 올라온다
    clearTimeout(setActive.t);
    setActive.t = setTimeout(() => { fill(); info.classList.remove('is-switching'); }, 220);
  }

  let renderT = 0;
  function render(now) {
    raf = 0;
    const dt = Math.min(Math.max((now - (renderT || now - 16)) / 16.67, 0.5), 6); renderT = now; // 화면 주사율과 무관하게 같은 속도
    const k0 = dragging ? 0.35 : 0.12;
    const k = reduceMotion ? 1 : 1 - Math.pow(1 - k0, dt); // 감속(관성)하며 목표 각도로
    cur += (target - cur) * k;
    if (Math.abs(target - cur) < 0.0005) cur = target;
    // 피그마 배치: 가운데 1장 정면 + 양옆 1장씩 45° 로 비스듬히 (가운데와 80px 간격, 바깥쪽이 멀어 보임). 그 밖의 작업은 숨김
    // 처음과 끝이 이어진 원형: 마지막 작업 다음에 다시 첫 작업이 온다. 가운데 외 좌우 작업은 opacity 50%
    for (let i = 0; i < N; i++) {
      const rel = wrap(i - cur), a = Math.abs(rel), s = Math.sign(rel), n = Math.min(a, 1);
      const x = (a <= 1 ? rel * 0.936 : s * (0.936 + (a - 1) * 0.7)) * W;
      const el = items[i];
      el.style.transform = `translateX(${x.toFixed(1)}px) translateZ(${(-0.3535 * n * W).toFixed(1)}px) rotateY(${(s * n * 45).toFixed(2)}deg)`;
      const op = a <= 1 ? 1 - 0.5 * a : Math.max(0, 0.5 * (1 - (a - 1) * 2));
      el.style.opacity = op.toFixed(3);
      el.style.visibility = op > 0 ? '' : 'hidden';
      shades[i].style.opacity = 0;
    }
    setActive(mod(Math.round(cur)));
    if (cur !== target || dragging) raf = requestAnimationFrame(render);
    else renderT = 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(render); };

  function goTo(i, smooth = true) {
    target = i;
    if (isPinned()) {
      lockUntil = performance.now() + 900;
      window.scrollTo({ top: scrollPosFor(nearestPos(i)), behavior: smooth && !reduceMotion ? 'smooth' : 'instant' });
    }
    kick();
  }

  /* 세로 스크롤 → 회전 (고정 구간 안에서만) + 멈추면 가장 가까운 작업으로 스냅 */
  let snapT = 0, syncT = 0;
  function syncFromScroll() {
    if (!isPinned() || dragging) return;
    const p = clamp((window.scrollY - worksTop()) / (scrollLen || 1), 0, 1);
    const b = p * N;
    target = b + N * Math.round((cur - b) / N); // 회전이 끊기지 않게 지금 각도에서 가장 가까운 바퀴로
    kick();
  }
  window.addEventListener('scroll', () => {
    if (!isPinned() || dragging) return;
    const now = performance.now();
    if (now > lockUntil) syncFromScroll();
    else { clearTimeout(syncT); syncT = setTimeout(syncFromScroll, lockUntil - now + 30); } // 잠금이 풀리면 스크롤 위치와 다시 맞춘다
    clearTimeout(snapT);
    snapT = setTimeout(() => {
      if (!isPinned() || dragging || performance.now() < lockUntil) return;
      const p = (window.scrollY - worksTop()) / (scrollLen || 1);
      if (p <= 0 || p >= 1) return; // 고정 구간 밖에서는 손대지 않는다
      const r = Math.round(target);
      if (Math.abs(target - r) > 0.02) goTo(r);
    }, 160);
  }, { passive: true });

  /* 회전은 스크롤로만 (드래그 회전 없음). 가운데 작업의 썸네일 · 설명을 누르면 그 상세페이지로 바로 이동 */
  var dragging = false; // (드래그 회전 제거) var: 위쪽 함수들이 먼저 불려도 안전
  const openActive = () => { const w = WORKS[active]; if (w && w.page) location.href = w.page; };
  ring.addEventListener('click', (e) => {
    const el = e.target.closest('.cg__item');
    if (!el) return;
    e.preventDefault();
    if (+el.dataset.i === active) openActive(); // 옆 작업은 눌러도 넘어가지 않는다
  });
  info.addEventListener('click', openActive);
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(Math.round(target) + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(Math.round(target) - 1); }
    if (e.key === 'Enter' && WORKS[active].page) location.href = WORKS[active].page;
  });

  /* Grid ↔ Circular 전환 */
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    buttons.forEach((b) => { const on = b.dataset.view === m; b.classList.toggle('is-selected', on); b.setAttribute('aria-pressed', on); });
    cg.hidden = m !== 'circular';
    worksEl.classList.toggle('is-circular', m === 'circular');
    layout();
    const keep = active < 0 ? 0 : active;
    cur = target = keep; kick();
    // 전환한 보기의 시작 위치로 (Grid 로 돌아가면 고정·스크롤 제어가 풀리고 일반 스크롤)
    window.scrollTo({ top: m === 'circular' && isPinned() && keep !== 0 ? scrollPosFor(keep) : sectionTop(), behavior: 'instant' });
    lockUntil = performance.now() + 120;
  }
  buttons.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.view)));
  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if (mode !== 'circular') return; layout(); if (isPinned()) window.scrollTo({ top: scrollPosFor(nearestPos(Math.round(target))), behavior: 'instant' }); kick(); }, 150);
  });
  setActive(0);
})();

/* ───────── 3. TOP ───────── */
document.getElementById('top').addEventListener('click', () =>
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
/* ── 증명사진의 별: 스크롤하면 돌아간다 (호버 시 작아지는 건 CSS) ── */
(() => {
  const star = document.querySelector('.intro__photo-star');
  if (!star || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let raf = 0;
  const spin = () => { raf = 0; star.style.setProperty('--star-rot', `${(window.scrollY * 0.3).toFixed(1)}deg`); };
  window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(spin); }, { passive: true });
  spin();
})();