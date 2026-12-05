(() => {
  const clips = [...document.querySelectorAll('.river-motion video[data-motion-src]')];
  if (!clips.length || !('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set(), completed = new WeakSet(), waiting = new Map();
  const cancel = v => {
    if (waiting.has(v)) {
      clearTimeout(waiting.get(v));
      waiting.delete(v);
    }
  };
  function start(v, delay) {
    if (reduced.matches || document.hidden || completed.has(v) || !v.paused || waiting.has(v)) return;
    waiting.set(v, setTimeout(() => {
      waiting.delete(v);
      if (reduced.matches || document.hidden || !visible.has(v) || completed.has(v)) return;
      if (!v.hasAttribute('src')) v.src = v.dataset.motionSrc;
      v.muted = true;
      v.play().catch(() => {});
    }, delay));
  }
  const observer = new IntersectionObserver(entries => {
    let stagger = 0;
    for (const entry of entries) {
      const v = entry.target;
      if (entry.isIntersecting && entry.intersectionRatio >= .55) {
        visible.add(v);
        start(v, stagger++ * 160);
      } else {
        visible.delete(v);
        cancel(v);
        if (!v.paused) v.pause();
      }
    }
  }, {threshold: [.55]});
  for (const v of clips) {
    v.addEventListener('ended', () => completed.add(v));
    v.addEventListener('error', () => {
      if (!v.hasAttribute('src')) return;
      completed.add(v);
      v.removeAttribute('src');
      v.load();
    });
    observer.observe(v);
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      for (const v of clips) {
        cancel(v);
        v.pause();
        if (v.hasAttribute('src')) {
          v.removeAttribute('src');
          v.load();
        }
      }
    } else {
      for (const v of visible) start(v, 0);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) for (const v of clips) {cancel(v);v.pause();}
    else for (const v of visible) start(v, 0);
  });
})();
