/* Functs Bot UI sounds — tiny WebAudio synth, no audio files. */
(function () {
  const KEY = 'functs.sound';
  let enabled = localStorage.getItem(KEY) !== 'off';
  let ctx = null;
  let master = null;
  let lastHover = 0;
  let lastHoverTarget = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => null);
      return ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  function note(freq, start, duration, type, peak) {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak || 0.08, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  const recipes = {
    hover: (t) => note(1240, t, 0.045, 'sine', 0.02),
    click: (t) => {
      note(523.25, t, 0.07, 'triangle', 0.07);
      note(783.99, t + 0.045, 0.09, 'triangle', 0.055);
    },
    toggle: (t) => {
      note(392, t, 0.06, 'triangle', 0.07);
      note(587.33, t + 0.05, 0.1, 'triangle', 0.06);
    },
    success: (t) => {
      note(523.25, t, 0.1, 'sine', 0.07);
      note(659.25, t + 0.075, 0.1, 'sine', 0.065);
      note(783.99, t + 0.15, 0.16, 'sine', 0.06);
    },
    error: (t) => {
      note(233.08, t, 0.09, 'square', 0.035);
      note(174.61, t + 0.09, 0.13, 'square', 0.035);
    },
    save: (t) => {
      note(659.25, t, 0.08, 'triangle', 0.06);
      note(987.77, t + 0.07, 0.12, 'sine', 0.06);
    },
    open: (t) => {
      note(392, t, 0.09, 'triangle', 0.05);
      note(523.25, t + 0.06, 0.13, 'sine', 0.045);
    },
    tick: (t) => note(880, t, 0.03, 'sine', 0.02),
    pop: (t) => {
      note(659.25, t, 0.05, 'triangle', 0.05);
      note(880, t + 0.04, 0.07, 'sine', 0.04);
    }
  };

  function play(name) {
    if (!enabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const recipe = recipes[name] || recipes.click;
    recipe(audio.currentTime + 0.005);
  }

  function eligible(element) {
    if (!element || !(element instanceof Element)) return null;
    return element.closest(
      'a[href], button, .switch, .check, .guild-card, .server-switch, .nav a, summary, .dc-btn'
    );
  }

  function wire() {
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (event.button !== undefined && event.button !== 0) return;
        const target = eligible(event.target);
        if (!target || target.closest('[data-sound="off"]')) return;
        if (target.matches('.switch, input[type="checkbox"]') || target.closest('.switch')) {
          play('toggle');
        } else {
          play('click');
        }
      },
      { passive: true }
    );

    document.addEventListener(
      'pointerover',
      (event) => {
        if (!enabled) return;
        const target = eligible(event.target);
        if (!target) return;
        const now = performance.now();
        if (target === lastHoverTarget && now - lastHover < 300) return;
        if (now - lastHover < 55) return;
        lastHover = now;
        lastHoverTarget = target;
        play('hover');
      },
      { passive: true }
    );

    document.addEventListener('keydown', () => ensureContext(), { once: true, passive: true });
    document.addEventListener('pointerdown', () => ensureContext(), { once: true, passive: true });
  }

  function paintToggle() {
    const button = document.getElementById('sound-toggle');
    if (!button) return;
    if (document.querySelector('.layout')) document.body.classList.add('has-dash');
    button.classList.toggle('is-on', enabled);
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Sounds on — click to mute' : 'Sounds off — click to unmute';
  }

  function injectToggle() {
    if (document.getElementById('sound-toggle')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'sound-toggle';
    button.className = 'sound-toggle';
    button.setAttribute('aria-label', 'Toggle interface sounds');
    button.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
      '<path class="snd-waves" d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>' +
      '<path class="snd-wave" d="M16.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path class="snd-wave2" d="M18.8 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
      '</svg>';
    button.addEventListener('click', () => {
      enabled = !enabled;
      localStorage.setItem(KEY, enabled ? 'on' : 'off');
      paintToggle();
      if (enabled) play('success');
    });
    document.body.appendChild(button);
    paintToggle();
  }

  window.FunctsSound = { play: play, get enabled() { return enabled; } };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      injectToggle();
      wire();
    });
  } else {
    injectToggle();
    wire();
  }
})();