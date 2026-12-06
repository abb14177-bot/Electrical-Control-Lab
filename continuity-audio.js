const continuityAudio = (() => {
  const player = new Audio(new URL('audio/continuity.mp3?v=20.0.3', document.currentScript.src).href);
  player.preload = 'auto';
  player.setAttribute('playsinline','');
  let requested = false;
  let timer = 0;
  let testing = false;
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
    player.play().then(() => {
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

  function bindTerminal(button, select) {
    let start = null;
    button.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.changedTouches[0] : null;
    }, {passive:true});
    button.addEventListener('touchcancel', () => { start = null; });
    button.addEventListener('touchend', event => {
      const origin = start;
      start = null;
      if (mode !== 'C' || !origin || event.touches.length || !event.cancelable) return;
      const end = [...event.changedTouches].find(touch => touch.identifier === origin.identifier);
      if (!end || Math.hypot(end.clientX-origin.clientX, end.clientY-origin.clientY) > 12) return;
      // Complete the measurement in the trusted touch event that authorizes media.
      event.preventDefault();
      select();
    }, {passive:false});
    button.addEventListener('click', select);
  }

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
    bindTerminal,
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
        if (!testing) stop();
      }
    }
  };
})();
