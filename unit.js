/* 1920 기준 단위(--u)를 '스크롤바를 뺀 실제 화면 폭'으로 맞춘다.
   CSS 의 100vw 는 세로 스크롤바 폭까지 포함해서, 1920 창에서 오른쪽 여백이 왼쪽보다 좁아지는 문제가 있었다.
   (스크립트가 꺼져 있으면 CSS 의 기본값 min(100vw,1920px)/1920 이 그대로 쓰인다) */
(() => {
  const root = document.documentElement;
  const set = () => root.style.setProperty('--u', `${Math.min(root.clientWidth, 1920) / 1920}px`);
  set();
  if ('ResizeObserver' in window) new ResizeObserver(set).observe(root);
  else window.addEventListener('resize', set);
})();
