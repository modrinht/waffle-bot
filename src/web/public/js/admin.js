(() => {
  const app = document.getElementById('app');
  const state = {
    view: 'loading',
    overview: null,
    busyId: null
  };

  const esc = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const fmtNum = (value) => Number(value || 0).toLocaleString('en-US');
  const fmtDate = (ms) =>
    ms ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
  const fmtUptime = (seconds) => {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (days) return `${days}d ${hours}h`;
    if (hours) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok) {
      if (response.status === 401 && path !== '/api/admin/login') {
        state.view = 'gate';
        state.overview = null;
        render();
      }
      throw new Error(data?.error || `Request failed (${response.status})`);
    }
    return data;
  }

  function showNotice(text, kind = 'ok') {
    const box = document.getElementById('adm-notice');
    if (!box) return;
    box.hidden = false;
    box.className = `adm-notice${kind === 'err' ? ' err' : ''}`;
    box.textContent = text;
  }

  function renderGate() {
    const error = state.gateError ? `<p class="adm-error" id="gate-error" role="alert">${esc(state.gateError)}</p>` : '<p class="adm-error" id="gate-error" role="alert"></p>';
    app.innerHTML = `
      <section class="adm-gate">
        <form class="adm-gate-card" id="gate-form" autocomplete="off">
          <img class="adm-gate-logo" src="/assets/avatar.png" alt="" />
          <h1>Admin access</h1>
          <p>Enter the admin key to see every server Polar Bot is in and control the bot.</p>
          <label class="adm-label" for="admin-key">Admin key</label>
          <input class="adm-input" id="admin-key" name="key" type="password" placeholder="Key" required autofocus />
          ${error}
          <button class="btn btn-primary adm-submit" type="submit">Unlock</button>
          <a class="adm-back" href="/">← Back to Polar Bot</a>
        </form>
      </section>`;
    app.querySelector('#admin-key')?.focus();
  }

  function guildRow(guild, config) {
    const initial = (guild.name || '?').trim().charAt(0).toUpperCase() || '?';
    const icon = guild.icon
      ? `<img class="adm-guild-icon" src="${esc(guild.icon)}" alt="" loading="lazy" />`
      : `<div class="adm-guild-icon">${esc(initial)}</div>`;
    const badge = config.privateMode
      ? `<span class="adm-badge ${guild.allowed ? 'ok' : 'warn'}">${guild.allowed ? 'Approved' : 'Not approved'}</span>`
      : '';
    const busy = state.busyId === guild.id;
    return `
      <article class="adm-guild">
        ${icon}
        <div class="adm-guild-main">
          <div class="adm-guild-name">${esc(guild.name)} ${badge}</div>
          <div class="adm-guild-meta">
            <span><b>ID</b> ${esc(guild.id)}</span>
            <span>${fmtNum(guild.memberCount)} members</span>
            <span>Joined ${fmtDate(guild.joinedAt)}</span>
            ${guild.owner ? `<span>Owner ${esc(guild.owner)}</span>` : ''}
          </div>
        </div>
        <button class="btn btn-danger adm-remove" type="button" data-action="leave" data-id="${esc(guild.id)}" data-name="${esc(guild.name)}" ${busy ? 'disabled' : ''}>${busy ? 'Removing…' : 'Remove bot'}</button>
      </article>`;
  }

  function renderPanel() {
    const data = state.overview;
    if (!data) return;
    const { bot, totals, config, guilds } = data;
    const statusOptions = [
      ['online', 'Online'],
      ['idle', 'Idle'],
      ['dnd', 'Do not disturb'],
      ['invisible', 'Invisible']
    ]
      .map(([value, label]) => `<option value="${value}" ${config.presence.status === value ? 'selected' : ''}>${label}</option>`)
      .join('');
    const typeOptions = ['Playing', 'Watching', 'Listening', 'Competing']
      .map((value) => `<option value="${value}" ${config.presence.activityType === value ? 'selected' : ''}>${value}</option>`)
      .join('');
    app.innerHTML = `
      <header class="adm-header">
        <div class="adm-brand">
          <img class="adm-avatar" src="${esc(bot.avatar || '/assets/avatar.png')}" alt="" />
          <div>
            <div class="adm-kicker">Polar Bot · Admin panel</div>
            <h1>${esc(bot.username)} <span class="adm-app">${esc(bot.application)}</span></h1>
          </div>
        </div>
        <div class="adm-header-actions">
          <button class="btn btn-ghost" type="button" data-action="refresh">Refresh</button>
          <button class="btn btn-ghost" type="button" data-action="logout">Log out</button>
        </div>
      </header>
      <div class="adm-notice" id="adm-notice" hidden></div>
      <section class="adm-stats" aria-label="Bot overview">
        <div class="adm-stat"><b>${fmtNum(totals.servers)}</b><span>Servers</span></div>
        <div class="adm-stat"><b>${fmtNum(totals.members)}</b><span>Members reached</span></div>
        <div class="adm-stat"><b><span class="dot ${bot.ready ? 'on' : 'off'}"></span>${bot.ready ? 'Online' : 'Offline'}</b><span>${bot.ready ? `${Math.max(0, Math.round(bot.ping || 0))} ms ping` : 'Not connected'}</span></div>
        <div class="adm-stat"><b>${fmtUptime(bot.uptimeSeconds)}</b><span>Uptime</span></div>
      </section>
      <section class="adm-card adm-private ${config.privateMode ? 'is-on' : ''}">
        <div class="adm-card-head">
          <div>
            <h2>Private bot</h2>
            <p>${
              config.privateMode
                ? `On — Polar Bot stays only in the ${fmtNum(config.allowedGuildIds.length)} approved server(s) listed below and removes itself from any other server it is added to.`
                : 'Off — anyone with the invite link can add Polar Bot and it stays. Turn this on to lock the bot to the servers listed below and auto-remove it from new servers.'
            }</p>
          </div>
          <label class="switch adm-switch" title="Private bot">
            <input type="checkbox" data-action="private" ${config.privateMode ? 'checked' : ''} />
            <span></span>
          </label>
        </div>
        ${
          config.privateMode
            ? '<p class="adm-hint">To approve a new server, turn private mode off, add Polar Bot there, then turn it back on. The servers in the list at that moment become the approved ones.</p>'
            : '<p class="adm-hint">The approved list is a snapshot of the servers below when you turn this on. You can still remove the bot from any server at any time.</p>'
        }
      </section>
      <section class="adm-card">
        <div class="adm-card-head">
          <div>
            <h2>Servers <span class="adm-count">${guilds.length}</span></h2>
            <p>Every server Polar Bot currently has access to. Removing it makes the bot leave that server immediately.</p>
          </div>
        </div>
        <div class="adm-guilds">
          ${guilds.length ? guilds.map((guild) => guildRow(guild, config)).join('') : '<div class="adm-empty">Polar Bot is not in any server right now.</div>'}
        </div>
      </section>
      <section class="adm-card">
        <div class="adm-card-head">
          <div>
            <h2>Bot controls</h2>
            <p>Change how Polar Bot appears in Discord. Changes apply live and survive restarts.</p>
          </div>
        </div>
        <form class="adm-form" id="profile-form" autocomplete="off">
          <div class="adm-field adm-field-wide">
            <label class="adm-label" for="bot-username">Bot username</label>
            <input class="adm-input" id="bot-username" name="username" type="text" maxlength="32" value="${esc(config.username)}" required />
            <span class="adm-hint">2–32 characters: letters, numbers, spaces, _ . or -. Discord limits username changes to about two per hour.</span>
          </div>
          <div class="adm-field">
            <label class="adm-label" for="bot-status">Status</label>
            <select class="adm-input" id="bot-status" name="status">${statusOptions}</select>
          </div>
          <div class="adm-field">
            <label class="adm-label" for="bot-activity-type">Activity type</label>
            <select class="adm-input" id="bot-activity-type" name="activityType">${typeOptions}</select>
          </div>
          <div class="adm-field adm-field-wide">
            <label class="adm-label" for="bot-activity">Activity text</label>
            <input class="adm-input" id="bot-activity" name="activity" type="text" maxlength="128" value="${esc(config.presence.activity)}" placeholder="Best Discord Bot | Polar Bot" />
            <span class="adm-hint">Leave empty to show no activity text.</span>
          </div>
          <div class="adm-form-actions">
            <button class="btn btn-primary" type="submit">Save bot changes</button>
          </div>
        </form>
      </section>`;
  }

  function render() {
    if (state.view === 'gate') renderGate();
    else if (state.view === 'panel') renderPanel();
    else app.innerHTML = '<div class="adm-loading">Loading admin panel…</div>';
  }

  async function loadOverview(showSuccess = false) {
    const data = await api('/api/admin/overview');
    state.overview = data;
    state.view = 'panel';
    render();
    if (showSuccess) showNotice('Refreshed.', 'ok');
  }

  app.addEventListener('submit', async (event) => {
    if (event.target.id === 'gate-form') {
      event.preventDefault();
      const input = event.target.querySelector('#admin-key');
      const button = event.target.querySelector('button[type="submit"]');
      const key = String(input?.value || '');
      if (!key) return;
      button.disabled = true;
      button.textContent = 'Checking…';
      try {
        await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ key }) });
        state.gateError = '';
        await loadOverview();
      } catch (error) {
        state.gateError = error.message;
        render();
      }
      return;
    }
    if (event.target.id === 'profile-form') {
      event.preventDefault();
      const form = new FormData(event.target);
      const button = event.target.querySelector('button[type="submit"]');
      const label = button.textContent;
      const body = {
        username: String(form.get('username') || '').trim(),
        status: String(form.get('status') || 'online'),
        activityType: String(form.get('activityType') || 'Watching'),
        activity: String(form.get('activity') || '').trim()
      };
      button.disabled = true;
      button.textContent = 'Saving…';
      try {
        const data = await api('/api/admin/profile', { method: 'POST', body: JSON.stringify(body) });
        state.overview = data;
        render();
        showNotice('Bot updated live.', 'ok');
      } catch (error) {
        showNotice(error.message, 'err');
        button.disabled = false;
        button.textContent = label;
      }
    }
  });

  app.addEventListener('change', async (event) => {
    const toggle = event.target.closest('input[data-action="private"]');
    if (!toggle) return;
    const next = toggle.checked;
    toggle.disabled = true;
    try {
      const data = await api('/api/admin/private', { method: 'POST', body: JSON.stringify({ privateMode: next }) });
      state.overview = data;
      render();
      showNotice(next ? 'Private mode is on. New servers will be removed automatically.' : 'Private mode is off.', 'ok');
    } catch (error) {
      render();
      showNotice(error.message, 'err');
    }
  });

  app.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'refresh') {
      try {
        await loadOverview(true);
      } catch (error) {
        showNotice(error.message, 'err');
      }
      return;
    }
    if (action === 'logout') {
      try {
        await api('/api/admin/logout', { method: 'POST' });
      } catch {
        /* ignore */
      }
      state.overview = null;
      state.gateError = '';
      state.view = 'gate';
      render();
      return;
    }
    if (action === 'leave') {
      const id = button.dataset.id;
      const name = button.dataset.name || 'this server';
      if (!id) return;
      if (!window.confirm(`Remove Polar Bot from "${name}"?\n\nIt will leave the server immediately.`)) return;
      state.busyId = id;
      render();
      try {
        const data = await api(`/api/admin/guilds/${encodeURIComponent(id)}/leave`, { method: 'POST', body: '{}' });
        state.busyId = null;
        state.overview = data;
        render();
        showNotice(`Polar Bot left ${name}.`, 'ok');
      } catch (error) {
        state.busyId = null;
        render();
        showNotice(error.message, 'err');
      }
    }
  });

  async function boot() {
    try {
      const session = await api('/api/admin/session');
      if (session.authed) {
        await loadOverview();
        return;
      }
    } catch {
      /* fall through to gate */
    }
    state.view = 'gate';
    render();
  }

  boot();
})();
