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
      for (const id of ['support-link', 'support-link-contact', 'foot-support']) {
        const link = document.getElementById(id);
        if (link) link.href = config.supportServer;
      }
    }
    if (!config.oauthReady) {
      const warning = document.getElementById('config-warning');
      warning.style.display = 'block';
      for (const id of ['login-link', 'login-hero', 'login-cta', 'contact-login']) {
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', motion, { once: true });
  } else {
    motion();
  }
}

function motion() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const wide = () => window.innerWidth > 900;

  scrollRail(reduce);

  if (reduce) {
    for (const node of document.querySelectorAll(
      '[data-reveal], .section-head, .stat-band, .sys-grid, .setup-head, .why-grid, .data-grid, .faq-grid, .contact-grid, .cta-band'
    )) {
      node.classList.add('is-in');
    }
    return;
  }

  revealOnScroll();
  tiltCards(hover);
  depthOnScroll(wide);
}

function scrollRail() {
  const bar = document.getElementById('scroll-bar');
  const nav = document.getElementById('landing-nav');
  if (!bar) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${progress})`;
    if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 6);
  };
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
}

function revealOnScroll() {
  const targets = document.querySelectorAll(
    '[data-reveal], .section-head, .stat-band, .sys-grid, .setup-head, .why-grid, .data-grid, .faq-grid, .contact-grid, .cta-band'
  );
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });

  targets.forEach((node) => {
    node.classList.add('reveal3d');
    observer.observe(node);
  });
}

function tiltCards(hover) {
  if (!hover) return;
  const cards = document.querySelectorAll('[data-tilt]');
  const MAX = 7;
  for (const card of cards) {
    const strength = Number(card.dataset.tilt) || MAX;
    card.addEventListener('pointermove', (event) => {
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      card.style.setProperty('--ry', `${(x * strength).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${(-y * strength).toFixed(2)}deg`);
      card.classList.add('is-tilting');
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--rx', '0deg');
      card.classList.remove('is-tilting');
    });
  }
}

function depthOnScroll(wide) {
  const hero = document.querySelector('.hero');
  const heroVisual = document.querySelector('.hero-visual');
  const setupSection = document.getElementById('how');
  const setupStage = document.getElementById('setup-stage');
  const setupBar = document.getElementById('setup-bar');
  const setupCards = [...document.querySelectorAll('.setup-card')];
  const layers = [...document.querySelectorAll('[data-para]')];
  let ticking = false;

  const frame = () => {
    ticking = false;
    const y = window.scrollY;

    if (hero) {
      const depth = Math.max(0, 1 - y / (window.innerHeight * 0.78));
      hero.style.setProperty('--hero-p', depth.toFixed(3));
    }

    for (const layer of layers) {
      const speed = Number(layer.dataset.para) || 0;
      const box = layer.getBoundingClientRect();
      if (box.bottom < -140 || box.top > window.innerHeight + 140) continue;
      const offset = (box.top - window.innerHeight / 2) * speed;
      layer.style.setProperty('--py', `${offset.toFixed(1)}px`);
    }

    if (setupSection && setupStage) {
      const live = wide();
      setupStage.classList.toggle('is-live', live);
      if (live) {
        const box = setupSection.getBoundingClientRect();
        const total = Math.max(1, setupSection.offsetHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, -box.top / total));
        setupSection.style.setProperty('--p', progress.toFixed(3));
        if (setupBar) setupBar.style.transform = `scaleX(${progress})`;
        setupCards.forEach((card, index) => {
          const q = Math.min(1, Math.max(0, (progress - index * 0.1) / 0.72));
          card.style.setProperty('--q', q.toFixed(3));
        });
      }
    }
  };

  const request = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(frame);
  };

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);

  if (heroVisual && window.matchMedia('(hover: hover)').matches) {
    heroVisual.addEventListener('pointermove', (event) => {
      const box = heroVisual.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      heroVisual.style.setProperty('--tilt-y', `${(x * 6).toFixed(2)}deg`);
      heroVisual.style.setProperty('--tilt-x', `${(-y * 4).toFixed(2)}deg`);
      heroVisual.style.setProperty('--mx', `${(x * 16).toFixed(1)}px`);
      heroVisual.style.setProperty('--my', `${(y * 12).toFixed(1)}px`);
    });
    heroVisual.addEventListener('pointerleave', () => {
      heroVisual.style.setProperty('--tilt-y', '0deg');
      heroVisual.style.setProperty('--tilt-x', '0deg');
      heroVisual.style.setProperty('--mx', '0px');
      heroVisual.style.setProperty('--my', '0px');
    });
  }

  frame();
}

function toast(message, error = false, kind = '') {
  const wrap = document.getElementById('toasts');
  const node = document.createElement('div');
  node.className = `toast ${error ? 'error' : kind}`;
  node.textContent = message;
  wrap.appendChild(node);
  window.FunctsSound?.play(error ? 'error' : 'success');
  setTimeout(() => node.remove(), 5000);
}

boot();
