/* =========================================================
   Scroll Reveal — 메인·상세페이지 공통
   화면에 들어오는 콘텐츠가 아래에서 위로 살짝 올라오며 나타난다 (opacity + translateY).
   같은 순간에 들어온 요소들은 90ms 간격으로 차례대로 (stagger).
   transform 대신 translate 속성을 써서 기존 호버·회전 효과와 겹치지 않는다.
   ========================================================= */
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

  const TARGETS = [
    // 메인
    '.about > .label', '.statement', '.intro__head', '.intro__body', '.pill', '.intro__photo', '.info__block',
    '.works__pin > .label', '.works__title', '.works__toggle', '.works__grid .card',
    '.contact__lead', '.contact__info', '.contact__side',
    // 상세
    '.d-hero', '.d-title', '.d-info__head', '.d-info__body > p', '.d-info__rule', '.d-meta__col', '.d-visit',
    '.page > .d-label', '.d-note', '.pv', '.d-next__rule', '.d-next > .d-label', '.d-next__link',
  ];

  const css = document.createElement('style');
  css.textContent = `
    .rv { opacity: 0; translate: 0 min(48px, 6vh); }
    .rv.rv-in {
      opacity: 1; translate: 0 0;
      transition: opacity .8s cubic-bezier(.2,.7,.2,1) var(--rv-delay, 0ms),
                  translate .9s cubic-bezier(.2,.7,.2,1) var(--rv-delay, 0ms);
    }`;
  document.head.appendChild(css);

  const io = new IntersectionObserver((entries) => {
    const shown = entries.filter((e) => e.isIntersecting).map((e) => e.target);
    // 화면에서 위→아래, 왼→오른 순서로 시간차
    shown.sort((a, b) => {
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return (ra.top - rb.top) || (ra.left - rb.left);
    });
    shown.forEach((el, i) => {
      el.style.setProperty('--rv-delay', `${Math.min(i, 5) * 90}ms`);
      el.classList.add('rv-in');
      io.unobserve(el);
      // 등장이 끝나면 클래스를 정리해 다른 효과와 간섭하지 않게 한다
      setTimeout(() => { el.classList.remove('rv', 'rv-in'); el.style.removeProperty('--rv-delay'); }, 1000 + Math.min(i, 5) * 90);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });

  const start = () => {
    document.querySelectorAll(TARGETS.join(',')).forEach((el) => {
      // 이미 화면 위쪽으로 지나간 요소(앵커로 바로 이동한 경우)는 그대로 보이게 둔다
      if (el.getBoundingClientRect().bottom < 0) return;
      el.classList.add('rv');
      io.observe(el);
    });
  };
  window.Reveal = { add: (el) => { el.classList.add('rv'); io.observe(el); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
