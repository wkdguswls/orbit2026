/* =========================================================
   상세페이지 Preview 인터랙션 — 피그마 프로토타입을 옮김
   · 호버 교체 (Mumchit 워드마크 → 그리드, COMPASS 앱 아이콘 → 그린 최종안, Typo 글자 카드) : CSS
   · 클릭 교체 (Typo 조형 요소) : 누를 때마다 Default ↔ Variant2
   · 영상 (COMPASS 로고 모션, FIT LINK 화면 1) : 화면에 보일 때 자동 재생 · 반복, 벗어나면 일시정지
   · 자동 전환 (Dr.Martens 인스타그램 오른쪽 이미지) : 1.6초마다 다음 이미지, 0.3초 디졸브 (9장 반복)
   · 아이콘 라인 드로잉 (COMPASS · FIT LINK) : 화면에 들어오면 한 번, 끝나면 원래 디자인 그대로
   ========================================================= */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const whenVisible = (el, onIn, onOut, threshold = 0.25) => {
    if (!hasIO) { onIn(); return; }
    new IntersectionObserver(([e]) => { if (e.isIntersecting) onIn(); else if (onOut) onOut(); }, { threshold }).observe(el);
  };

  /* 클릭 교체 */
  document.querySelectorAll('.pv__ov--click').forEach((el) => {
    const toggle = () => { const on = el.classList.toggle('is-on'); el.setAttribute('aria-pressed', on); };
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  /* 터치 기기: 호버 대신 탭으로 */
  if (!window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.pv--hover, .pv__ov--hover').forEach((el) => el.addEventListener('click', () => el.classList.toggle('is-on')));
  }

  /* 영상 */
  document.querySelectorAll('.pv__video').forEach((v) => {
    if (reduce) { v.preload = 'metadata'; return; } // 움직임 줄이기: 자동 재생하지 않음 (첫 프레임만)
    whenVisible(v, () => { v.preload = 'auto'; const p = v.play(); if (p) p.catch(() => {}); }, () => v.pause(), 0.2);
  });

  /* 자동 전환 (피그마: After delay 1.6s → Dissolve 0.3s ease-in-out, 1→9→1) */
  document.querySelectorAll('.pv__cycle').forEach((box) => {
    const imgs = [...box.querySelectorAll('img')];
    let i = 0, timer = 0;
    const tick = () => {
      imgs[i].classList.remove('is-on');
      i = (i + 1) % imgs.length;
      imgs[i].classList.add('is-on');
    };
    if (reduce) return;
    whenVisible(box, () => { if (!timer) timer = setInterval(tick, 1600); }, () => { clearInterval(timer); timer = 0; }, 0.1);
  });

  /* ───────── 아이콘 라인 드로잉 ───────── */
  const EASE = 'cubic-bezier(.65,0,.35,1)';

  // COMPASS: 피그마에서 내보낸 SVG 를 아이콘 자리에 그대로 겹치고, 선을 그린 뒤 면을 채운다
  async function drawCompass(block) {
    const W = 1570, H = 660;
    const parts = [
      { src: 'assets/pv/compass/icon-big.svg', x: 58.3242, y: 58.3252, w: 364, h: 364 },
      { src: 'assets/pv/compass/icon-set.svg', x: 531.77, y: 60, w: 979, h: 542 },
    ];
    const svgs = [];
    for (const p of parts) {
      let t;
      try { t = await (await fetch(p.src)).text(); } catch (e) { return; }
      // 내보낼 때 같이 딸려온 바탕 사각형(캔버스·페이지·블록)을 지운다
      t = t.replace(/<rect width="364" height="364" fill="#F5F5F5"\/>|<rect width="979" height="542" fill="#F5F5F5"\/>|<rect width="1920" height="8142"[^>]*\/>|<rect width="1570" height="660"[^>]*\/>/g, '');
      // 두 SVG 가 같은 clipPath id 를 써서 한 페이지에 넣으면 서로 엉킨다 → id 를 파일별로 구분
      const pre = `pv${svgs.length}_`;
      t = t.replace(/id="(clip[^"]*)"/g, `id="${pre}$1"`).replace(/url\(#(clip[^)]*)\)/g, `url(#${pre}$1)`);
      const wrap = document.createElement('span');
      wrap.className = 'pv__draw';
      wrap.style.cssText = `left:${p.x / W * 100}%;top:${p.y / H * 100}%;width:${p.w / W * 100}%;height:${p.h / H * 100}%;background:#25282B`;
      wrap.innerHTML = t;
      const svg = wrap.querySelector('svg');
      svg.removeAttribute('width'); svg.removeAttribute('height');
      block.appendChild(wrap);
      svgs.push({ svg, p });
    }
    const jobs = [];
    for (const { svg, p } of svgs) {
      const shapes = [...svg.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon')].filter((el) => !el.closest('defs, clipPath, mask'));
      for (const el of shapes) {
        const cs = getComputedStyle(el);
        const stroke = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0;
        const fill = cs.fill !== 'none' && el.tagName !== 'line';
        let b; try { b = el.getBBox(); } catch (e) { b = { x: 0, y: 0 }; }
        const gx = (p.x + b.x) / W, gy = (p.y + b.y) / H;
        // 왼쪽 큰 아이콘(키라인 → 아이콘) 다음 오른쪽 아이콘 세트가 왼→오, 위→아래로 이어서
        const delay = (p.w === 364 ? 0 : 350) + gx * 900 + gy * 500 + (cs.stroke === 'rgb(70, 71, 76)' ? 0 : 120);
        el.setAttribute('pathLength', '1');
        if (stroke) {
          el.style.strokeDasharray = '1'; el.style.strokeDashoffset = '1';
          jobs.push(() => el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1100, delay, easing: EASE, fill: 'forwards' }));
        }
        if (fill) {
          // 면은 윤곽을 먼저 그리고(임시 선, 같은 색) 채운 다음 임시 선은 없앤다 → 끝나면 원본과 같다
          const tmp = !stroke;
          el.style.fillOpacity = '0';
          if (tmp) { el.style.stroke = cs.fill; el.style.strokeWidth = '1.5'; el.style.strokeDasharray = '1'; el.style.strokeDashoffset = '1'; }
          jobs.push(() => {
            if (tmp) el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, delay, easing: EASE, fill: 'forwards' });
            const f = el.animate([{ fillOpacity: 0 }, { fillOpacity: 1 }], { duration: 450, delay: delay + 700, easing: 'ease-out', fill: 'forwards' });
            if (tmp) f.finished.then(() => { el.style.stroke = ''; el.style.strokeWidth = ''; el.style.strokeDasharray = ''; el.style.strokeDashoffset = ''; el.getAnimations().forEach((a) => a.cancel()); el.style.fillOpacity = ''; }).catch(() => {});
          });
        }
      }
    }
    return () => jobs.forEach((j) => j());
  }

  // FIT LINK: 아이콘이 이미지(래스터)라 윤곽을 벡터로 따 둔 것(icons.json)을 아이콘 자리에 겹쳐
  //           COMPASS 와 같은 방식(선 그리기 → 면 채우기)으로 그린 뒤, 원본 이미지로 돌아간다
  async function drawFitlink(block) {
    let data;
    try { data = await (await fetch('assets/pv/fitlink/icons.json')).json(); } catch (e) { return; }
    const { colors } = data.pop();
    const rgb = (c) => `rgb(${c.r},${c.g},${c.b})`;
    const NS = 'http://www.w3.org/2000/svg';
    const wrap = document.createElement('span');
    wrap.className = 'pv__draw';
    wrap.style.cssText = 'left:0;top:0;width:100%;height:100%;transition:opacity .4s ease';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 3140 1328');
    svg.setAttribute('preserveAspectRatio', 'none');
    wrap.appendChild(svg);
    const items = [];
    for (const g of data) {
      const cover = document.createElementNS(NS, 'rect');
      Object.entries({ x: g.x, y: g.y, width: g.w, height: g.h, fill: g.bg }).forEach(([k, v]) => cover.setAttribute(k, v));
      svg.appendChild(cover);
      const grp = document.createElementNS(NS, 'g');
      grp.setAttribute('transform', `translate(${g.x} ${g.y})`);
      svg.appendChild(grp);
      const base = g.name === 'big' ? 0 : 350 + (g.x / 3140) * 900 + (g.y / 1328) * 500;
      [[g.guide, rgb(colors.guide), base], [g.dark, rgb(colors.dark), base + (g.name === 'big' ? 250 : 120)]].forEach(([d, color, delay]) => {
        if (!d) return;
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d); p.setAttribute('fill', color); p.setAttribute('fill-rule', 'evenodd'); p.setAttribute('pathLength', '1');
        p.style.cssText = `fill-opacity:0;stroke:${color};stroke-width:3;stroke-dasharray:1;stroke-dashoffset:1`;
        grp.appendChild(p);
        items.push({ p, delay });
      });
    }
    block.appendChild(wrap);
    return () => {
      let last = 0;
      for (const { p, delay } of items) {
        p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, delay, easing: EASE, fill: 'forwards' });
        p.animate([{ fillOpacity: 0 }, { fillOpacity: 1 }], { duration: 450, delay: delay + 700, easing: 'ease-out', fill: 'forwards' });
        last = Math.max(last, delay + 1150);
      }
      // 다 그려지면 덮개를 걷어 원본 이미지 그대로 남긴다
      setTimeout(() => { wrap.style.opacity = '0'; setTimeout(() => wrap.remove(), 450); }, last + 150);
    };
  }
  document.querySelectorAll('.pv--draw').forEach(async (block) => {
    if (reduce) return;
    const kind = block.querySelector('[data-draw]').dataset.draw;
    const run = kind === 'compass' ? await drawCompass(block) : await drawFitlink(block);
    if (!run) return;
    let done = false;
    whenVisible(block, () => { if (done) return; done = true; run(); }, null, 0.35);
  });
})();
