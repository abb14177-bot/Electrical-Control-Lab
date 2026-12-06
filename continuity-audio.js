/* One tone for the current continuity reading, shared by every circuit. */
const continuityAudio = (() => {
  let context, tone, requested = false;

  function stop() {
    if (!tone) return;
    tone.oscillator.stop();
    tone.oscillator.disconnect();
    tone.gain.disconnect();
    tone = null;
  }

  function sync() {
    if (!requested || document.hidden) {
      stop();
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context ||= new Audio();

    if (context.state !== 'running') {
      context.resume().then(() => {
        if (context.state === 'running' && requested && !document.hidden) sync();
      }).catch(() => {});
      return;
    }
    if (tone) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 2200;
    gain.gain.value = 0.055;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    tone = {oscillator,gain};
  }

  // Safari can require a trusted tap to resume audio after an interruption.
  document.addEventListener('click', () => {
    if (requested && context?.state !== 'running') sync();
  }, true);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', stop);

  return {
    update(mode, reading) {
      requested = mode === 'C' && reading === '● BEEP';
      sync();
    }
  };
})();
