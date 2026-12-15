/* =========================================================
   배경 인터랙션 (메인페이지)
   ① HOME 입자: 피그마 히어로 이미지(hero.png)의 점을 그대로 떼어내 궤도를 따라 돌게 한다.
      글자(ORBIT · Center·Orbit·Expand · Scroll)는 이미지에 남겨 두어 절대 움직이지 않는다.
   ② Cursor Ripple: 마우스 주변에 물결이 퍼지고, 멈추면 서서히 잦아든다. (전 섹션 배경)
   ③ Particle Trail: 히어로 입자와 같은 점들이 커서 경로를 따라 딸려오다 사라진다.

   레이어 (모두 콘텐츠 뒤, 클릭·호버·스크롤에 관여하지 않음 — pointer-events: none)
     z -3  섹션 배경색(::before) · 히어로 바탕 이미지(점을 지운 hero.png)
     z -2  #fx    물결 + 입자 잔상 (화면 고정 캔버스)
     z -1  #heroDots  히어로 입자
     z  0~ 텍스트 · 이미지 · 버튼 · 카드 (아무 효과도 받지 않음)
   ========================================================= */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches; // 터치 기기는 마우스 효과 끔
  // 상세페이지(히어로 없음): 배경 물결 + 입자 잔상만. 잔상 입자 모양은 메인 hero.png 의 점을 그대로 쓴다
  const detail = !document.getElementById('home');
  let img = document.querySelector('.hero__img');
  if (detail) { img = new Image(); img.src = 'assets/hero.png'; }
  const heroCvs = document.getElementById('heroDots');
  const hero = document.getElementById('home');
  if (reduce || !img || (!detail && (!heroCvs || !hero))) return;
  if (detail && !finePointer) return;

  const TEXT_ZONES = [[750, 442, 1170, 582], [895, 995, 1015, 1042]]; // 히어로 글자 영역 (ORBIT · Scroll) — 입자 원 중심 = (960, 540)
  const CX = 960, CY = 540;
  const ORBIT_SEC = 140;
  const MOUSE_R = 150, PUSH = 1.6, DRAG = 0.22, SPRING = 0.035, DAMP = 0.88;

  /* ── 공유 포인터 ── */
  const P = { x: -1e4, y: -1e4, px: -1e4, py: -1e4, vx: 0, vy: 0, inside: false };
  /* ── 물결 시뮬레이션 (화면 고정 격자, 10px 칸) ── */
  const CELL = 10;
  let cols = 0, rows = 0, hA, hB, energy = 0;
  function resizeSim() {
    cols = Math.ceil(window.innerWidth / CELL) + 2; rows = Math.ceil(window.innerHeight / CELL) + 2;
    hA = new Float32Array(cols * rows); hB = new Float32Array(cols * rows); energy = 0;
  }
  function inject(x, y, s) {
    const c = Math.floor(x / CELL) + 1, r = Math.floor(y / CELL) + 1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cc = c + dx, rr = r + dy;
      if (cc < 1 || rr < 1 || cc >= cols - 1 || rr >= rows - 1) continue;
      hA[rr * cols + cc] += s * (dx || dy ? 0.5 : 1);
    }
  }
  function stepSim() {
    let m = 0;
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1, i = r * cols + 1; c < cols - 1; c++, i++) {
        const v = ((hA[i - 1] + hA[i + 1] + hA[i - cols] + hA[i + cols]) * 0.5 - hB[i]) * 0.968;
        hB[i] = v; const a = v < 0 ? -v : v; if (a > m) m = a;
      }
    }
    const t = hA; hA = hB; hB = t; energy = m;
  }
  // 화면 좌표의 물결 기울기 (히어로 입자 흔들기용)
  function gradAt(x, y) {
    const c = Math.floor(x / CELL) + 1, r = Math.floor(y / CELL) + 1;
    if (c < 2 || r < 2 || c >= cols - 2 || r >= rows - 2) return null;
    const i = r * cols + c;
    return [hA[i + 1] - hA[i - 1], hA[i + cols] - hA[i - cols]];
  }

  /* ───────── ① 히어로 입자 준비 ───────── */
  let heroState = null;
  function prepareHero() {
    const W = img.naturalWidth, H = img.naturalHeight;
    let src;
    try {
      const off = document.createElement('canvas'); off.width = W; off.height = H;
      const octx = off.getContext('2d', { willReadFrequently: true }); octx.drawImage(img, 0, 0);
      src = octx.getImageData(0, 0, W, H);
    } catch (e) { return null; } // file:// 로 열면 픽셀을 읽을 수 없음 → 정적 이미지 그대로
    const px = src.data, N = W * H;
    const lum = new Uint8Array(N);
    for (let i = 0; i < N; i++) lum[i] = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    const R = 4, tmp = new Uint8Array(N), bg = new Uint8Array(N); // 9×9 최솟값 = 점을 지운 바탕
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let m = 255; for (let k = Math.max(0, x - R); k <= Math.min(W - 1, x + R); k++) { const v = lum[y * W + k]; if (v < m) m = v; }
      tmp[y * W + x] = m;
    }
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      let m = 255; for (let k = Math.max(0, y - R); k <= Math.min(H - 1, y + R); k++) { const v = tmp[k * W + x]; if (v < m) m = v; }
      bg[y * W + x] = m;
    }
    const inText = (x, y) => TEXT_ZONES.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
    const mask = new Uint8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (lum[i] - bg[i] > 10 && !inText(x, y)) mask[i] = 1; }

    const base = new Uint8ClampedArray(px), src32 = new Uint32Array(px.buffer);
    const dots = [], stack = [];
    for (let i = 0; i < N; i++) {
      if (mask[i] !== 1) continue;
      const pix = []; let sx = 0, sy = 0; stack.push(i); mask[i] = 2;
      while (stack.length) {
        const j = stack.pop(), x = j % W, y = (j / W) | 0;
        pix.push(j); sx += x; sy += y;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const k = ny * W + nx; if (mask[k] === 1) { mask[k] = 2; stack.push(k); }
        }
      }
      if (pix.length > 60) continue;
      const cx = sx / pix.length, cy = sy / pix.length, rx = Math.round(cx), ry = Math.round(cy);
      dots.push({ ox: cx, oy: cy, pix: pix.map((j) => [j % W - rx, ((j / W) | 0) - ry, src32[j]]), vx: 0, vy: 0, dx: 0, dy: 0 });
      for (const j of pix) { const b = bg[j]; base[j * 4] = base[j * 4 + 1] = base[j * 4 + 2] = b; }
    }
    for (const d of dots) {
      const ex = (d.ox - CX) / 1.12, ey = d.oy - CY;
      d.r = Math.hypot(ex, ey); d.a = Math.atan2(ey, ex);
      d.w = (Math.PI * 2 / ORBIT_SEC) * (0.75 + 0.5 * (1 - Math.min(d.r, 700) / 700)) * (0.9 + Math.random() * 0.2);
    }
    // 점 모양 아틀라스 (점마다 원본 픽셀 그대로)
    let ax = 0, ay = 0, rowH = 0; const AW = 1024;
    for (const d of dots) {
      let x0 = 99, y0 = 99, x1 = -99, y1 = -99;
      for (const [ox, oy] of d.pix) { x0 = Math.min(x0, ox); y0 = Math.min(y0, oy); x1 = Math.max(x1, ox); y1 = Math.max(y1, oy); }
      d.w0 = x1 - x0 + 1; d.h0 = y1 - y0 + 1; d.x0 = x0; d.y0 = y0;
      if (ax + d.w0 > AW) { ax = 0; ay += rowH + 1; rowH = 0; }
      d.sx = ax; d.sy = ay; ax += d.w0 + 1; rowH = Math.max(rowH, d.h0);
    }
    const AH = ay + rowH + 1;
    const atlas = document.createElement('canvas'); atlas.width = AW; atlas.height = AH;
    const aImg = new ImageData(AW, AH), a32 = new Uint32Array(aImg.data.buffer);
    for (const d of dots) for (const [ox, oy, c] of d.pix) a32[(d.sy + oy - d.y0) * AW + d.sx + ox - d.x0] = c;
    atlas.getContext('2d').putImageData(aImg, 0, 0);
    const baseCvs = document.createElement('canvas'); baseCvs.width = W; baseCvs.height = H;
    baseCvs.getContext('2d').putImageData(new ImageData(base, W, H), 0, 0);
    return { W, H, dots, atlas, AW, AH, baseCvs };
  }

  /* ── WebGL 공통 ── */
  function program(gl, vs, fs) {
    const sh = (t, c) => { const s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }
  function texture(gl, source, linear) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  // 점 스프라이트 그리기 (픽셀 좌표 → 클립 좌표). a 는 투명도
  const SPRITE_VS = `attribute vec2 p; attribute vec2 uv; attribute float a; uniform vec2 S; varying vec2 v; varying float al;
    void main(){ v = uv; al = a; gl_Position = vec4(p.x / S.x * 2.0 - 1.0, 1.0 - p.y / S.y * 2.0, 0, 1); }`;

  /* 히어로 입자 캔버스: 투명 바탕 위에 점만. 글자 영역에는 그리지 않는다 */
  function heroRenderer(hs) {
    const { W, H, dots, atlas, AW, AH } = hs;
    heroCvs.width = W; heroCvs.height = H;
    const gl = heroCvs.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    const fs = `precision mediump float; varying vec2 v; varying float al; uniform sampler2D T; uniform vec4 Z[3];
      void main(){
        vec4 c = texture2D(T, v); if (c.a < 0.5) discard;
        vec2 q = gl_FragCoord.xy; q.y = ${H}.0 - q.y;
        for (int i = 0; i < 3; i++) if (q.x >= Z[i].x && q.x <= Z[i].z + 1.0 && q.y >= Z[i].y && q.y <= Z[i].w + 1.0) discard;
        gl_FragColor = vec4(c.rgb, 1.0);
      }`;
    const prog = gl && program(gl, SPRITE_VS, fs);
    const n = dots.length;
    if (!prog) { // 2D 대체
      const ctx = heroCvs.getContext('2d');
      if (!ctx) return null;
      const clip = new Path2D(); clip.rect(0, 0, W, H);
      for (const [a, b, c, d] of TEXT_ZONES) clip.rect(a, b, c - a + 1, d - b + 1);
      return (pos) => {
        ctx.clearRect(0, 0, W, H); ctx.save(); ctx.clip(clip, 'evenodd');
        for (let i = 0; i < n; i++) { const d = dots[i]; ctx.drawImage(atlas, d.sx, d.sy, d.w0, d.h0, pos[i * 2] + d.x0, pos[i * 2 + 1] + d.y0, d.w0, d.h0); }
        ctx.restore();
      };
    }
    gl.useProgram(prog);
    texture(gl, atlas, false);
    gl.uniform2f(gl.getUniformLocation(prog, 'S'), W, H);
    gl.uniform4fv(gl.getUniformLocation(prog, 'Z'), TEXT_ZONES.flat());
    const verts = new Float32Array(n * 30); // 6꼭짓점 × (x,y,u,v,a)
    for (let i = 0; i < n; i++) {
      const d = dots[i], u0 = d.sx / AW, v0 = d.sy / AH, u1 = (d.sx + d.w0) / AW, v1 = (d.sy + d.h0) / AH;
      verts.set([0, 0, u0, v0, 1, 0, 0, u1, v0, 1, 0, 0, u0, v1, 1, 0, 0, u0, v1, 1, 0, 0, u1, v0, 1, 0, 0, u1, v1, 1], i * 30);
    }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
    const aP = gl.getAttribLocation(prog, 'p'), aUV = gl.getAttribLocation(prog, 'uv'), aA = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(aUV); gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(aA); gl.vertexAttribPointer(aA, 1, gl.FLOAT, false, 20, 16);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0);
    return (pos) => {
      for (let i = 0; i < n; i++) {
        const d = dots[i], x0 = pos[i * 2] + d.x0, y0 = pos[i * 2 + 1] + d.y0, x1 = x0 + d.w0, y1 = y0 + d.h0, o = i * 30;
        verts[o] = x0; verts[o + 1] = y0; verts[o + 5] = x1; verts[o + 6] = y0; verts[o + 10] = x0; verts[o + 11] = y1;
        verts[o + 15] = x0; verts[o + 16] = y1; verts[o + 20] = x1; verts[o + 21] = y0; verts[o + 25] = x1; verts[o + 26] = y1;
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts);
      gl.drawArrays(gl.TRIANGLES, 0, n * 6);
    };
  }

  /* ───────── ②③ 화면 고정 배경 레이어: 물결 + 입자 잔상 ───────── */
  function fxLayer(hs) {
    const cvs = document.createElement('canvas');
    cvs.id = 'fx'; cvs.setAttribute('aria-hidden', 'true');
    document.body.prepend(cvs);
    const gl = cvs.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { cvs.remove(); return null; }
    // 히어로 글자(ORBIT 등) 위에는 물결 빛도 잔상도 그리지 않는다 — 화면 px 기준 사각형 3개
    const ZONE_GLSL = `uniform vec4 Z[3];
      bool inZone(vec2 p){ for (int i = 0; i < 3; i++) if (p.x >= Z[i].x && p.x <= Z[i].z && p.y >= Z[i].y && p.y <= Z[i].w) return true; return false; }
      float zoneFade(vec2 p){ float f = 1.0; for (int i = 0; i < 3; i++) { vec2 d = max(max(Z[i].xy - p, p - Z[i].zw), 0.0); f = min(f, smoothstep(0.0, 56.0, length(d))); } return f; }`;
    const zones = new Float32Array(12);
    const rippleVS = `attribute vec2 p; uniform vec2 S; varying vec2 q;
      void main(){ q = p; gl_Position = vec4(p.x / S.x * 2.0 - 1.0, 1.0 - p.y / S.y * 2.0, 0, 1); }`;
    // 물결 높이의 기울기로 빛을 만든다 (왼쪽 위에서 비추는 빛). 밝은 쪽은 흰빛, 어두운 쪽은 그림자
    const rippleFS = `precision mediump float; varying vec2 q; uniform sampler2D Hm; uniform vec2 G; uniform float C; uniform float AMP; ${ZONE_GLSL}
      float h(vec2 p){ return texture2D(Hm, (p / C + 1.0) / G).r; }
      void main(){
        vec2 g = vec2(h(q + vec2(C, 0.0)) - h(q - vec2(C, 0.0)), h(q + vec2(0.0, C)) - h(q - vec2(0.0, C)));
        float s = clamp(dot(g, vec2(-0.55, -0.83)) * AMP, -0.07, 0.07) * zoneFade(q); // 글자 주변은 부드럽게 0으로
        gl_FragColor = s > 0.0 ? vec4(s, s, s, s) : vec4(0.0, 0.0, 0.0, -s);
      }`;
    const trailFS = `precision mediump float; varying vec2 v; varying float al; uniform sampler2D T; uniform float DPR; uniform float VH; ${ZONE_GLSL}
      void main(){ vec4 c = texture2D(T, v); if (c.a < 0.5) discard;
        if (inZone(vec2(gl_FragCoord.x / DPR, VH - gl_FragCoord.y / DPR))) discard; gl_FragColor = vec4(c.rgb * al, al); }`;
    const pR = program(gl, rippleVS, rippleFS), pT = program(gl, SPRITE_VS, trailFS);
    if (!pR || !pT) { cvs.remove(); return null; }

    const hTex = texture(gl, null, true);
    const atlasTex = texture(gl, hs.atlas, false);
    const quad = gl.createBuffer();
    const tBuf = gl.createBuffer();
    const MAXP = 700, tVerts = new Float32Array(MAXP * 30);
    const parts = [];
    let bytes = new Uint8Array(0), vw = 0, vh = 0, dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      vw = window.innerWidth; vh = window.innerHeight;
      cvs.width = Math.round(vw * dpr); cvs.height = Math.round(vh * dpr);
      resizeSim(); bytes = new Uint8Array(cols * rows);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, vw, 0, 0, vh, 0, vh, vw, 0, vw, vh]), gl.STATIC_DRAW);
    }
    resize();

    function spawn(dist) {
      // 이동 거리(속도)에 비례해 개수와 수명이 늘어난다 → 빠를수록 긴 잔상
      const count = Math.min(14, Math.floor(dist / 6));
      const speedK = Math.min(dist / 40, 1);
      for (let i = 0; i < count && parts.length < MAXP; i++) {
        const t = Math.random();
        const d = hs.dots[(Math.random() * hs.dots.length) | 0];
        parts.push({
          x: P.px + (P.x - P.px) * t + (Math.random() - 0.5) * 14,
          y: P.py + (P.y - P.py) * t + (Math.random() - 0.5) * 14,
          vx: P.vx * (0.12 + Math.random() * 0.2) + (Math.random() - 0.5) * 0.6,
          vy: P.vy * (0.12 + Math.random() * 0.2) + (Math.random() - 0.5) * 0.6,
          age: 0, life: 0.45 + speedK * 0.9 + Math.random() * 0.35, d,
        });
      }
    }

    function frame(dt) {
      // 포인터 이동 → 물결 + 잔상
      const mx = P.x - P.px, my = P.y - P.py, dist = Math.hypot(mx, my);
      P.vx = mx; P.vy = my;
      if (P.inside && dist > 0.5 && P.px > -1e3) {
        const steps = Math.ceil(dist / CELL), s = -Math.min(dist / 28, 1) * 0.55;
        for (let k = 1; k <= steps; k++) inject(P.px + mx * (k / steps), P.py + my * (k / steps), s / Math.sqrt(steps));
        spawn(dist);
      }
      P.px = P.x; P.py = P.y;
      stepSim();

      gl.viewport(0, 0, cvs.width, cvs.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      // 히어로 글자 영역을 화면 좌표로 (히어로가 화면 밖이면 영향 없음)
      // 상세페이지는 글자 영역이 없으므로 화면 밖으로 보낸다 (입자 크기는 1920 기준 화면 폭 비율)
      const hr = detail ? { left: -9000, top: -9000, width: document.documentElement.clientWidth, height: document.documentElement.clientWidth * 9 / 16 } : hero.getBoundingClientRect();
      const sc = Math.max(hr.width / hs.W, hr.height / hs.H);
      const ox = hr.left + (hr.width - hs.W * sc) / 2, oy = hr.top + (hr.height - hs.H * sc) / 2;
      TEXT_ZONES.forEach(([a, b, c, d], k) => zones.set([ox + a * sc, oy + b * sc, ox + (c + 1) * sc, oy + (d + 1) * sc], k * 4));

      if (energy > 0.003) {
        for (let i = 0; i < bytes.length; i++) { const v = hA[i]; bytes[i] = v > 1 ? 255 : v < -1 ? 0 : 128 + v * 127; }
        gl.useProgram(pR); gl.disable(gl.BLEND);
        gl.bindTexture(gl.TEXTURE_2D, hTex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, cols, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
        gl.uniform2f(gl.getUniformLocation(pR, 'S'), vw, vh);
        gl.uniform2f(gl.getUniformLocation(pR, 'G'), cols, rows);
        gl.uniform1f(gl.getUniformLocation(pR, 'C'), CELL);
        gl.uniform1f(gl.getUniformLocation(pR, 'AMP'), 0.32);
        gl.uniform4fv(gl.getUniformLocation(pR, 'Z'), zones);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        const a = gl.getAttribLocation(pR, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 8, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.disableVertexAttribArray(a);
      }

      // 잔상 입자: 커서를 살짝 따라가며 감속, 수명이 다할수록 투명해진다
      let n = 0; // 입자 크기는 히어로 입자와 같게 (sc)
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (p.age >= p.life) { parts.splice(i, 1); continue; }
        if (P.inside) { p.vx += (P.x - p.x) * 0.0025; p.vy += (P.y - p.y) * 0.0025; }
        p.vx *= 0.93; p.vy *= 0.93; p.x += p.vx; p.y += p.vy;
        const al = Math.pow(1 - p.age / p.life, 1.6) * 0.95;
        const d = p.d, w = d.w0 * sc, h = d.h0 * sc;
        const x0 = Math.round(p.x), y0 = Math.round(p.y), x1 = x0 + Math.max(1, Math.round(w)), y1 = y0 + Math.max(1, Math.round(h));
        const u0 = d.sx / hs.AW, v0 = d.sy / hs.AH, u1 = (d.sx + d.w0) / hs.AW, v1 = (d.sy + d.h0) / hs.AH;
        tVerts.set([x0, y0, u0, v0, al, x1, y0, u1, v0, al, x0, y1, u0, v1, al, x0, y1, u0, v1, al, x1, y0, u1, v0, al, x1, y1, u1, v1, al], n * 30);
        n++;
      }
      if (n) {
        gl.useProgram(pT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.uniform2f(gl.getUniformLocation(pT, 'S'), vw, vh);
        gl.uniform1f(gl.getUniformLocation(pT, 'DPR'), dpr);
        gl.uniform1f(gl.getUniformLocation(pT, 'VH'), vh);
        gl.uniform4fv(gl.getUniformLocation(pT, 'Z'), zones);
        gl.bindBuffer(gl.ARRAY_BUFFER, tBuf); gl.bufferData(gl.ARRAY_BUFFER, tVerts.subarray(0, n * 30), gl.STREAM_DRAW);
        const aP = gl.getAttribLocation(pT, 'p'), aUV = gl.getAttribLocation(pT, 'uv'), aA = gl.getAttribLocation(pT, 'a');
        gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 20, 0);
        gl.enableVertexAttribArray(aUV); gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 20, 8);
        gl.enableVertexAttribArray(aA); gl.vertexAttribPointer(aA, 1, gl.FLOAT, false, 20, 16);
        gl.drawArrays(gl.TRIANGLES, 0, n * 6);
        gl.disableVertexAttribArray(aP); gl.disableVertexAttribArray(aUV); gl.disableVertexAttribArray(aA);
      }
      // 물결도 잔상도 남아 있지 않으면 쉰다
      return energy > 0.003 || parts.length > 0 || dist > 0.5;
    }
    return { frame, resize };
  }

  /* ───────── 실행 ───────── */
  function start() {
    const hs = prepareHero();
    if (!hs) return;
    if (detail) { startDetail(hs); return; }
    const renderHero = heroRenderer(hs);
    if (!renderHero) return;
    const fx = finePointer ? fxLayer(hs) : null;
    if (!fx) resizeSim();

    const { dots, W, H } = hs, n = dots.length;
    const pos = new Int16Array(n * 2);
    let t0 = performance.now(), heroVisible = true, fxActive = false, raf = 0, last = performance.now();

    function heroStep(t) {
      const hr = hero.getBoundingClientRect();
      const s = Math.max(hr.width / W, hr.height / H), offX = hr.left + (hr.width - W * s) / 2, offY = hr.top + (hr.height - H * s) / 2;
      const mx = P.inside ? (P.x - offX) / s : -1e4, my = P.inside ? (P.y - offY) / s : -1e4;
      const mvx = P.vx / s, mvy = P.vy / s, speed = Math.min(Math.hypot(mvx, mvy), 60);
      const useRipple = energy > 0.003;
      for (let i = 0; i < n; i++) {
        const d = dots[i], a = d.a + d.w * t;
        const hx = CX + Math.cos(a) * d.r * 1.12, hy = CY + Math.sin(a) * d.r;
        const qx = hx + d.dx - mx, qy = hy + d.dy - my, dist = Math.hypot(qx, qy);
        if (dist < MOUSE_R && dist > 0.01) {
          const f = (1 - dist / MOUSE_R) ** 2;
          d.vx += (qx / dist) * f * (PUSH + speed * 0.08) + mvx * f * DRAG; // 밀려나며 + 커서 방향으로 딸려감
          d.vy += (qy / dist) * f * (PUSH + speed * 0.08) + mvy * f * DRAG;
        }
        if (useRipple) { // 배경 물결에 같이 일렁임
          const g = gradAt(offX + (hx + d.dx) * s, offY + (hy + d.dy) * s);
          if (g) { d.vx -= g[0] * 0.9; d.vy -= g[1] * 0.9; }
        }
        d.vx = (d.vx - d.dx * SPRING) * DAMP; d.vy = (d.vy - d.dy * SPRING) * DAMP;
        d.dx += d.vx; d.dy += d.vy;
        pos[i * 2] = Math.round(hx + d.dx); pos[i * 2 + 1] = Math.round(hy + d.dy);
      }
      renderHero(pos);
    }

    function loop(now) {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (fx) fxActive = fx.frame(dt);
      if (heroVisible) heroStep((now - t0) / 1000);
      if (!document.hidden && (heroVisible || fxActive)) raf = requestAnimationFrame(loop);
      else pausedAt = now;
    }
    let pausedAt = 0;
    const wake = () => {
      if (raf || document.hidden) return;
      const now = performance.now();
      if (pausedAt) { t0 += now - pausedAt; pausedAt = 0; } // 쉬는 동안 궤도 시간은 멈춘다
      last = now; raf = requestAnimationFrame(loop);
    };

    if (fx) {
      window.addEventListener('pointermove', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        if (!P.inside) { P.px = e.clientX; P.py = e.clientY; }
        P.x = e.clientX; P.y = e.clientY; P.inside = true; wake();
      }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => { P.inside = false; P.vx = P.vy = 0; });
      window.addEventListener('blur', () => { P.inside = false; });
      let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { fx.resize(); wake(); }, 150); });
    }
    new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; if (heroVisible) wake(); }).observe(hero);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); else if (raf) { cancelAnimationFrame(raf); raf = 0; pausedAt = performance.now(); } });

    heroStep(0); // 첫 화면 = 원본과 같은 위치
    // 바탕 이미지를 '점을 지운 hero.png' 로 바꾸고 입자 캔버스를 켠다
    hs.baseCvs.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const probe = new Image();
      probe.onload = () => { img.src = url; heroCvs.classList.add('is-ready'); wake(); };
      probe.src = url;
    });
  }
  // 상세페이지: 히어로 입자 없이 배경 물결 + 잔상만 돌린다 (움직임이 없으면 쉰다)
  function startDetail(hs) {
    const fx = fxLayer(hs);
    if (!fx) return;
    let raf = 0, last = performance.now(), active = false;
    function loop(now) {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      active = fx.frame(dt);
      if (!document.hidden && active) raf = requestAnimationFrame(loop);
    }
    const wake = () => { if (raf || document.hidden) return; last = performance.now(); raf = requestAnimationFrame(loop); };
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (!P.inside) { P.px = e.clientX; P.py = e.clientY; }
      P.x = e.clientX; P.y = e.clientY; P.inside = true; wake();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { P.inside = false; P.vx = P.vy = 0; });
    window.addEventListener('blur', () => { P.inside = false; });
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { fx.resize(); wake(); }, 150); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  }
  if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });
})();
