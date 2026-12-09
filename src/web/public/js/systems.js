/* Functs Bot — landing system demos. Each tile opens a sheet that replays a
   short Discord scene with the same timing rules Discord panels use. */
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = (name) => {
    if (!reduceMotion) window.FunctsSound?.play(name);
  };

  const icon = (name, big = false) =>
    `<img class="dc-emoji${big ? ' big' : ''}" src="/assets/emojis/${name}.png" alt="" />`;

  const msg = ({ text = '', embed = '', buttons = '', extra = '', name = 'Functs Bot', app = true }) => `
    <div class="dc-msg">
      ${app ? '<img class="dc-avatar" src="/assets/avatar.png" alt="" />' : `<span class="dc-avatar dc-avatar-user">${name.slice(0, 1)}</span>`}
      <div class="dc-content">
        <div class="dc-meta">
          <span class="dc-name">${name}</span>
          ${app ? '<span class="dc-app">APP</span>' : ''}
          <span class="dc-time">Today</span>
        </div>
        ${text ? `<div class="dc-text">${text}</div>` : ''}
        ${embed}
        ${buttons ? `<div class="dc-buttons">${buttons}</div>` : ''}
        ${extra}
      </div>
    </div>`;

  const embed = ({ title, ic = '', desc = '', fields = [] }) => `
    <div class="dc-embed">
      <div class="dc-embed-title">${ic ? icon(ic, true) : ''}${title}</div>
      ${desc ? `<div class="dc-embed-desc">${desc}</div>` : ''}
      ${fields.map(([label, value]) => `<div class="dc-field">${icon(label)}<span>${value}</span></div>`).join('')}
    </div>`;

  const btn = (label, { ic = '', kind = '' } = {}) =>
    `<span class="dc-btn ${kind}">${ic ? icon(ic) : ''}${label}</span>`;

  const line = (html) => `<div class="stage-line">${html}</div>`;

  const fillBar = (node) => {
    const bar = node.querySelector('.xp-fill');
    if (bar) requestAnimationFrame(() => bar.classList.add('go'));
  };

  const countUp = (node) => {
    const out = node.querySelector('[data-count]');
    if (!out) return;
    const end = Number(out.dataset.count) || 0;
    const started = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - started) / 900);
      out.textContent = String(Math.round(end * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const SYSTEMS = [
    {
      key: 'tickets',
      name: 'Tickets',
      icon: 'functs_ticket',
      line: 'Panels, private channels, claims.',
      channel: '#create-a-ticket',
      points: ['Dropdown or buttons', 'One private channel', 'Claim, close, transcript'],
      steps: () => [
        {
          html: msg({
            embed: embed({
              title: 'Open a ticket',
              ic: 'functs_ticket',
              desc: 'Pick a type and a private channel opens for you.'
            }),
            extra: `<div class="stage-select"><span>${icon('functs_pin')} Choose a ticket type</span><b>⌄</b></div>`
          })
        },
        { html: line(`${icon('functs_ticket')} Created <b>#ticket-0001</b> for you`) },
        {
          html: msg({
            name: 'Alex',
            app: false,
            text: 'Hi! I need help with an order.',
            embed: embed({
              title: 'Ticket #0001',
              ic: 'functs_users',
              fields: [['functs_check', '<strong>Claimed by</strong> Alex']]
            })
          }),
          wait: 700
        }
      ]
    },
    {
      key: 'giveaways',
      name: 'Giveaways',
      icon: 'functs_gift',
      line: 'Click to enter, auto winners.',
      channel: '#giveaways',
      points: ['Host can enter too', 'Live entry count', 'Preset winner option'],
      steps: () => [
        { type: 'typing', text: '/giveaway prize: Nitro | winners: 1 | 4d' },
        {
          html: msg({
            embed: embed({
              title: 'Giveaway',
              ic: 'functs_gift',
              fields: [
                ['functs_star', '<strong>Prize:</strong> 1x Nitro'],
                ['functs_users', `<strong>Entries:</strong> <b data-count="121">0</b>`],
                ['functs_clock', '<strong>Ends:</strong> in 4 days']
              ]
            }),
            buttons: btn('Enter', { ic: 'functs_heart', kind: 'green' })
          }),
          after: countUp,
          wait: 650
        },
        { html: line(`${icon('functs_trophy')} Winner picked automatically`) }
      ]
    },
    {
      key: 'welcome',
      name: 'Welcome',
      icon: 'functs_users',
      line: 'Greet every join.',
      channel: '#welcome',
      points: ['Your own words', '{user} and {count}', 'Test without joining'],
      steps: () => [
        { html: line('Alex joined the server.') },
        {
          html: msg({
            embed: embed({
              title: 'Welcome to the server',
              ic: 'functs_sparkles',
              desc: 'You are member <strong>#1,204</strong>. Read the rules and say hi.'
            }),
            buttons: btn('Rules', { ic: 'functs_pin' })
          }),
          wait: 650
        }
      ]
    },
    {
      key: 'vouches',
      name: 'Vouches',
      icon: 'functs_heart',
      line: 'Star ratings, clean embeds.',
      channel: '#vouches',
      points: ['One vouch panel', '1–5 star rating', 'Scam vouches too'],
      steps: () => [
        {
          html: msg({
            embed: embed({
              title: 'Vouch for a member',
              ic: 'functs_heart',
              desc: 'Had a good trade? Leave a vouch so others can see.'
            }),
            buttons: btn('Leave a vouch', { ic: 'functs_pencil', kind: 'green' })
          })
        },
        {
          html: msg({
            embed: embed({
              title: 'Vouch Submitted',
              ic: 'functs_check',
              desc: '<strong>Vouched for Alex</strong> — they now have <strong>12</strong> vouches.<br>★★★★★<span class="dc-quote">quick and easy, thanks!</span>'
            }),
            buttons: btn('Vouch history', { ic: 'functs_clock' })
          }),
          wait: 650
        }
      ]
    },
    {
      key: 'suggestions',
      name: 'Suggestions',
      icon: 'functs_sparkles',
      line: 'Votes and staff decisions.',
      channel: '#suggestions',
      points: ['Button panel', 'Up / down votes', 'Approve or deny'],
      steps: () => [
        {
          html: msg({
            embed: embed({
              title: 'Have an idea?',
              ic: 'functs_sparkles',
              desc: 'Send it here and the server votes on it.'
            }),
            buttons: btn('Make a suggestion', { ic: 'functs_pencil', kind: 'green' })
          })
        },
        {
          html: msg({
            embed: embed({
              title: 'Suggestion #12',
              ic: 'functs_chart',
              desc: 'Add a movie night channel.',
              fields: [['functs_check', '<strong>14</strong> up · <strong>2</strong> down']]
            })
          }),
          wait: 650
        },
        { html: line(`${icon('functs_check')} Approved by staff`) }
      ]
    },
    {
      key: 'sticky',
      name: 'Sticky notes',
      icon: 'functs_pin',
      line: 'Rules that stay at the bottom.',
      channel: '#rules',
      points: ['Type !sticky once', 'Reposts after chat', 'One per channel'],
      steps: () => [
        { type: 'typing', text: '!sticky Read the rules before trading.' },
        {
          html: `<div class="dc-sticky"><b>Sticky:</b> Read the rules before trading.</div>`,
          wait: 500
        },
        { html: msg({ name: 'Alex', app: false, text: 'anyone online?' }) },
        {
          html: `<div class="dc-sticky restick"><b>Sticky:</b> Read the rules before trading.</div>
            <div class="stage-tag">reposted under the new message</div>`,
          wait: 700
        }
      ]
    },
    {
      key: 'honeypot',
      name: 'Honeypot',
      icon: 'functs_shield',
      line: 'Trap channel for bots.',
      channel: '#honeypot',
      points: ['Instant delete', 'Timeout / kick / ban', 'Every hit logged'],
      steps: () => [
        { html: line('Free nitro here → some-random-bot') },
        { html: `<div class="stage-flash">Message deleted</div>`, wait: 500 },
        {
          html: msg({
            embed: embed({
              title: 'Honeypot',
              ic: 'functs_shield',
              fields: [
                ['functs_lock', '<strong>Action:</strong> timed out 1 hour'],
                ['functs_eye', '<strong>Logged</strong> to #mod-logs']
              ]
            })
          }),
          wait: 600
        }
      ]
    },
    {
      key: 'notifier',
      name: 'Notifier',
      icon: 'functs_bell',
      line: 'Ping only what they want.',
      channel: '#roles',
      points: ['One button per role', 'Add or remove', 'No ping spam'],
      steps: () => [
        {
          html: msg({
            embed: embed({
              title: 'Notification roles',
              ic: 'functs_bell',
              desc: 'Pick what you want to be pinged for.'
            }),
            buttons:
              btn('Updates', { ic: 'functs_megaphone' }) +
              btn('Giveaways', { ic: 'functs_gift', kind: 'green' }) +
              btn('Events', { ic: 'functs_calendar' }) +
              btn('Trades', { ic: 'functs_coin' })
          })
        },
        { html: line(`${icon('functs_check')} You now get pinged for <b>Giveaways</b>`) }
      ]
    },
    {
      key: 'levels',
      name: 'Levels',
      icon: 'functs_trophy',
      line: 'XP, ranks, level roles.',
      channel: '#levels',
      points: ['Chat + voice XP', 'A role per level', 'Backed up daily'],
      steps: () => [
        { html: msg({ name: 'Alex', app: false, text: 'gg' }) },
        {
          html: `<div class="xp-wrap">
            <div class="xp-top"><span>Level 4</span><span>120 / 700 XP</span></div>
            <div class="xp-track"><div class="xp-fill"></div></div>
          </div>`,
          after: fillBar
        },
        {
          html: line(`${icon('functs_trophy')} <b>Level 5</b> reached · role <b>Level 5</b> given`),
          wait: 900
        }
      ]
    },
    {
      key: 'assistant',
      name: 'Assistant',
      icon: 'functs_bolt',
      line: 'Ask in chat, it acts.',
      channel: '#staff',
      points: ['41 real actions', 'Reads screenshots', 'Gemini + Groq'],
      steps: () => [
        { type: 'typing', text: 'ban the spammer in #general' },
        {
          html: msg({
            embed: embed({
              title: 'Done',
              ic: 'functs_check',
              fields: [
                ['functs_search', 'Found the member'],
                ['functs_lock', 'Banned and logged'],
                ['functs_eye', 'Screenshot read']
              ]
            })
          }),
          wait: 700
        }
      ]
    }
  ];

  let cancelScene = () => {};
  let config = null;

  function runScene(steps) {
    cancelScene();
    const host = document.getElementById('sheet-scene');
    host.innerHTML = '';
    const timers = [];
    let at = 120;
    for (const step of steps) {
      at += step.wait || 420;
      timers.push(setTimeout(() => renderStep(host, step), at));
    }
    cancelScene = () => timers.forEach(clearTimeout);
  }

  function renderStep(host, step) {
    const node = document.createElement('div');
    node.className = 'stage-item';
    host.appendChild(node);

    if (step.type === 'typing') {
      node.innerHTML = `<div class="stage-cmd"><span class="cmd-text"></span><i class="caret"></i></div>`;
      const target = node.querySelector('.cmd-text');
      if (reduceMotion) {
        target.textContent = step.text;
      } else {
        let index = 0;
        const typer = setInterval(() => {
          target.textContent = step.text.slice(0, ++index);
          if (index >= step.text.length) clearInterval(typer);
        }, 22);
      }
    } else {
      node.innerHTML = step.html;
    }

    if (reduceMotion) node.classList.add('in');
    else requestAnimationFrame(() => node.classList.add('in'));

    sound('tick');
    step.after?.(node);
    host.scrollTop = host.scrollHeight;
  }

  function openSheet(key) {
    const system = SYSTEMS.find((item) => item.key === key);
    if (!system) return;
    const sheet = document.getElementById('sys-sheet');
    document.getElementById('sheet-icon').src = `/assets/emojis/${system.icon}.png`;
    document.getElementById('sheet-title').textContent = system.name;
    document.getElementById('sheet-line').textContent = system.line;
    document.getElementById('sheet-channel').textContent = system.channel;
    document.getElementById('sheet-points').innerHTML = system.points
      .map((point) => `<li>${point}</li>`)
      .join('');
    const invite = document.getElementById('sheet-invite');
    if (config?.clientId) {
      invite.href = `https://discord.com/oauth2/authorize?client_id=${config.clientId}&permissions=8&scope=bot%20applications.commands`;
      invite.textContent = 'Add to server';
    } else {
      invite.href = '/auth/login';
      invite.textContent = 'Login';
    }
    if (!sheet.open) sheet.showModal();
    sound('open');
    runScene(system.steps());
  }

  function boot() {
    const grid = document.getElementById('sys-grid');
    grid.innerHTML = SYSTEMS.map(
      (system) => `
      <button class="sys-tile" type="button" data-system="${system.key}" data-sound="off">
        <img src="/assets/emojis/${system.icon}.png" alt="" />
        <b>${system.name}</b>
        <span>${system.line}</span>
      </button>`
    ).join('');

    grid.addEventListener('click', (event) => {
      const tile = event.target.closest('[data-system]');
      if (tile) openSheet(tile.dataset.system);
    });

    const sheet = document.getElementById('sys-sheet');
    document.getElementById('sheet-close').addEventListener('click', () => sheet.close());
    sheet.addEventListener('click', (event) => {
      if (event.target === sheet) sheet.close();
    });
    sheet.addEventListener('close', () => cancelScene());
    document.getElementById('sheet-replay').addEventListener('click', () => {
      const key = SYSTEMS.find((item) => item.name === document.getElementById('sheet-title').textContent)?.key;
      if (key) openSheet(key);
    });

    fetch('/api/config')
      .then((response) => response.json())
      .then((data) => {
        config = data;
      })
      .catch(() => null);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
