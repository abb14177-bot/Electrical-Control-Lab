const continuityAudio = (() => {
  const player = new Audio(new URL('audio/continuity.wav', document.currentScript.src).href);
  player.preload = 'auto';
  player.loop = true;
  player.setAttribute('playsinline','');
  let requested = false;
  let timer = 0;
  let testing = false;
  let pending = false;
  let mode = 'V';

  function stop() {
    player.pause();
    player.currentTime = 0;
  }

  function play() {
    if (pending || !player.paused || document.hidden) return;
    // Where available, request the media playback category on iOS.
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch {}
    pending = true;
    player.play().then(() => {
      pending = false;
      if (testing) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          testing = false;
          if (!requested) stop();
        }, 450);
      } else if (!requested || document.hidden) {
        stop();
      }
      const status = document.querySelector('[data-sound-status]');
      if (status) status.textContent = '';
    }).catch(error => {
      pending = false;
      testing = false;
      const status = document.querySelector('[data-sound-status]');
      if (status && error.name !== 'AbortError' && mode === 'C') {
        status.textContent = error.name === 'NotAllowedError'
          ? 'اضغط اختبار الصوت لتشغيله.'
          : 'تعذّر تشغيل الصوت. أعد تحميل الصفحة.';
      }
    });
  }

  document.addEventListener('click', event => {
    if (event.target.closest('[data-test-sound]')) {
      testing = true;
      stop();
      play();
    } else if (requested) {
      play();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  window.addEventListener('pagehide', stop);

  return {
    update(nextMode, reading) {
      if (mode !== nextMode) {
        mode = nextMode;
        document.querySelector('[data-test-sound]').hidden = mode !== 'C';
        document.querySelector('[data-sound-status]').textContent = '';
        if (mode !== 'C') {
          testing = false;
          clearTimeout(timer);
        }
      }
      requested = mode === 'C' && reading === '● BEEP';
      if (requested) play();
      else if (!testing) stop();
    }
  };
})();
