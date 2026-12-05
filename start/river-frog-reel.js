(() => {
  const reel = document.getElementById('milk-frog');
  if (!reel) return;
  const find = selector => reel.querySelector(selector);
  const video = find('video'), start = find('.frog-film-start'), counter = find('#frog-count'), name = find('#frog-current');
  const thumbs = [...reel.querySelectorAll('[data-index]')], all = find('[data-reel="all"]'), error = find('.frog-reel-error');
  const fmt = i => String(i + 1).padStart(2, '0');
  let current = 0, continuous = false, request = 0;
  const setContinuous = on => {
    continuous = on;
    all.setAttribute('aria-pressed', String(on));
    all.textContent = on ? '停止连播' : '从头连播';
  };
  const startButton = () => {
    start.hidden = false;
    start.setAttribute('aria-label', '播放第 ' + (current + 1) + ' 段');
  };
  function select(i, play) {
    current = (i + thumbs.length) % thumbs.length;
    const n = fmt(current), title = thumbs[current].dataset.title, ticket = ++request;
    video.pause();
    video.poster = 'milk-frog-' + n + '.webp';
    video.setAttribute('aria-label', '第 ' + (current + 1) + ' 段：' + title);
    counter.textContent = n + ' / ' + fmt(thumbs.length - 1);
    name.textContent = title;
    thumbs.forEach((button, j) => button.setAttribute('aria-pressed', String(j === current)));
    error.hidden = true;
    if (!play) {
      video.removeAttribute('src');
      video.load();
      startButton();
      return;
    }
    start.hidden = true;
    video.muted = true;
    video.src = 'milk-frog-' + n + '.mp4';
    video.play().catch(e => {
      if (ticket !== request) return;
      if (e.name !== 'AbortError') {
        setContinuous(false);
        startButton();
        if (e.name !== 'NotAllowedError') error.hidden = false;
      }
    });
  }
  find('.frog-reel-controls').hidden = false;
  find('.frog-reel-thumbs').hidden = false;
  startButton();
  start.addEventListener('click', () => select(current, true));
  thumbs.forEach((button, i) => button.addEventListener('click', () => {
    setContinuous(false);
    select(i, true);
  }));
  for (const [action, direction] of [['prev', -1], ['next', 1]]) {
    find('[data-reel="' + action + '"]').addEventListener('click', () => {
      setContinuous(false);
      select(current + direction, true);
    });
  }
  all.addEventListener('click', () => {
    if (continuous) {
      setContinuous(false);
      video.pause();
    } else {
      setContinuous(true);
      select(0, true);
    }
  });
  video.addEventListener('ended', () => {
    if (continuous && current + 1 < thumbs.length) select(current + 1, true);
    else setContinuous(false);
  });
  video.addEventListener('error', () => {
    if (!video.hasAttribute('src')) return;
    setContinuous(false);
    error.hidden = false;
    startButton();
  });
})();
