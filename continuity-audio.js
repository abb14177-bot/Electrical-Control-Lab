const continuityAudio = (() => {
  const player = new Audio(new URL('audio/continuity.mp3?v=20.0.3', document.currentScript.src).href);
  player.preload = 'auto';
  player.setAttribute('playsinline','');
  let requested = false;
  let timer = 0;
  let testing = false;
  let primed = false;
  let priming = false;
  let mode = 'V';

  function stop() {
    if (!player.paused) player.pause();
  }

  function preparePlayback() {
    // Where available, request the media playback category on iOS.
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch {}
  }

  function play() {
    if (document.hidden) return;
    preparePlayback();
    player.muted = false;
    player.play().then(() => {
      primed = true;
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
      testing = false;
      const status = document.querySelector('[data-sound-status]');
      if (status && error.name !== 'AbortError' && mode === 'C') {
        status.textContent = error.name === 'NotAllowedError'
          ? 'اضغط اختبار الصوت لتشغيله.'
          : 'تعذّر تشغيل الصوت. أعد تحميل الصفحة.';
      }
    });
  }

  // Prepare the same audio element on the first probe tap, with no audible output.
  // The tap that completes the measurement can then unmute or start it immediately.
  document.addEventListener('click', event => {
    if (mode !== 'C' || primed || priming || requested || !event.isTrusted ||
        !event.target.closest('[data-terminal], [data-node]')) return;
    preparePlayback();
    priming = true;
    player.muted = true;
    player.play().then(() => {
      primed = true;
      if (!requested && !testing) stop();
    }).catch(() => {}).finally(() => { priming = false; });
  }, true);

  document.addEventListener('click', event => {
    if (event.target.closest('[data-test-sound]')) {
      testing = true;
      play();
    } else if (requested && player.paused) {
      play();
    }
  });
  player.addEventListener('ended', () => { if (requested) play(); });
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
      const next = mode === 'C' && reading === '● BEEP';
      if (next) {
        const started = !requested;
        requested = true;
        if (started || player.paused) play();
      } else {
        requested = false;
        if (!testing && !(priming && mode === 'C' && reading === '—')) stop();
      }
    }
  };
})();
