async function boot() {
  let config = null;
  try {
    const response = await fetch('/api/config');
    config = await response.json();
  } catch {
    config = null;
  }

  if (config) {
    if (config.demo) {
      document.getElementById('demo-link').style.display = '';
    }
    if (config.supportServer) {
      for (const id of ['support-link', 'support-link-nav']) {
        const link = document.getElementById(id);
        if (link) link.href = config.supportServer;
      }
    }
    if (!config.oauthReady) {
      const warning = document.getElementById('config-warning');
      warning.style.display = 'block';
      for (const id of ['login-link', 'login-hero', 'login-cta']) {
        const button = document.getElementById(id);
        if (button) button.href = config.demo ? '/demo' : '/auth/login';
      }
      if (config.demo) {
        warning.classList.add('info');
        warning.textContent =
          'Demo mode is on. Open the demo dashboard to explore every feature without a Discord login.';
      } else {
        warning.textContent =
          'Discord login is not configured yet. Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET to .env, then restart.';
      }
    }
  }

  const params = new URLSearchParams(location.search);
  if (params.get('error')) {
    const map = {
      oauth: 'Discord login is not configured on this server yet.',
      state: 'The login attempt expired. Please try again.',
      token: 'Discord rejected the login. Check the client secret and redirect URL.'
    };
    toast(map[params.get('error')] || 'Login failed. Try again.', true);
  }
  if (params.get('login')) {
    toast('Log in with Discord to open your dashboard.', false, 'info');
  }

  animate();
}

function animate() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  const targets = document.querySelectorAll(
    '[data-reveal], .feature-card, .feature-block, .step, .section-head, .cta-band'
  );
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  targets.forEach((node) => {
    node.classList.add('reveal');
    observer.observe(node);
  });

  const visual = document.querySelector('.hero-visual');
  if (visual && window.matchMedia('(hover: hover)').matches) {
    visual.addEventListener('pointermove', (event) => {
      const box = visual.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      visual.style.setProperty('--tilt-y', `${x * 7}deg`);
      visual.style.setProperty('--tilt-x', `${-y * 5}deg`);
    });
    visual.addEventListener('pointerleave', () => {
      visual.style.setProperty('--tilt-y', '0deg');
      visual.style.setProperty('--tilt-x', '0deg');
    });
  }
}

function toast(message, error = false, kind = '') {
  const wrap = document.getElementById('toasts');
  const node = document.createElement('div');
  node.className = `toast ${error ? 'error' : kind}`;
  node.textContent = message;
  wrap.appendChild(node);
  window.WaffleSound?.play(error ? 'error' : 'success');
  setTimeout(() => node.remove(), 5000);
}

boot();