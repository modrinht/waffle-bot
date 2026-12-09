/* Functs Bot — landing system demos. Each tile opens a sheet that replays a
   short Discord scene with the same timing rules Discord panels use. Scenes
   can pause and wait for a click on a real control, and switch channels so
   every scene stays in the channel it belongs to. */
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = (name) => {
    if (!reduceMotion) window.FunctsSound?.play(name);
  };

  const esc = (value) =>
    String(value).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));

  const icon = (name, big = false) =>
    `<img class="dc-emoji${big ? ' big' : ''}" src="/assets/emojis/${name}.png" alt="" />`;

  const msg = ({ text = '', embed = '', buttons = '', extra = '', name = 'Functs Bot', app = true }) => `
    <div class="dc-msg">
      ${app ? '<img class="dc-avatar" src="/assets/avatar.png" alt="" />' : `<span class="dc-avatar dc-avatar-user">${esc(name.slice(0, 1))}</span>`}
      <div class="dc-content">
        <div class="dc-meta">
          <span class="dc-name">${esc(name)}</span>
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

  const btn = (label, { ic = '', kind = '', tap = '', attr = '' } = {}) =>
    `<span class="dc-btn ${kind}"${tap ? ` data-tap="${tap}"` : ''}${attr}>${ic ? icon(ic) : ''}${label}</span>`;

  const line = (html) => `<div class="stage-line">${html}</div>`;
  const tag = (text) => `<div class="stage-tag">${text}</div>`;

  const composer = ({ text = '', placeholder = 'Message', send = 'send' } = {}) => `
    <div class="dc-composer">
      <span class="dc-avatar dc-avatar-user">Y</span>
      <div class="dc-inputwrap">
        <input class="dc-input" type="text" value="${esc(text)}" placeholder="${esc(placeholder)}" spellcheck="false" aria-label="Type a message" />
        <span class="dc-send" data-tap="${send}" role="button" aria-label="Send">↵</span>
      </div>
    </div>`;

  const options = (items, attr = 'data-option') => `
    <div class="dc-options">
      ${items
        .map(
          (item) =>
            `<div class="dc-option" ${attr}="${esc(item)}">${icon('functs_ticket')}<span>${esc(item)}</span></div>`
        )
        .join('')}
    </div>`;

  const modal = ({ title, desc = '', input = '', field = false, stars = false, submit = 'Submit' }) => `
    <div class="dc-modal">
      <div class="dc-modal-head">${title}</div>
      ${desc ? `<div class="dc-modal-desc">${desc}</div>` : ''}
      ${input || field ? `<div class="dc-modal-field"><input class="dc-input modal-input" type="text" value="${esc(input)}" placeholder="${esc(field ? 'Say something nice' : '')}" spellcheck="false" /></div>` : ''}
      ${stars ? `<div class="dc-stars">${[1, 2, 3, 4, 5]
        .map((n) => `<button type="button" class="dc-star" data-star="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">★</button>`)
        .join('')}</div><div class="modal-note">Tap a star</div>` : ''}
      <div class="dc-modal-actions">
        <button type="button" class="dc-btn dc-btn-submit" data-tap="submit">${submit}</button>
      </div>
    </div>`;

  const xp = ({ level, xpText }) => `
    <div class="xp-wrap">
      <div class="xp-top"><span>Level ${level}</span><span>${xpText}</span></div>
      <div class="xp-track"><div class="xp-fill"></div></div>
    </div>`;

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

  const disableComposer = (node) => {
    node.querySelectorAll('.dc-input').forEach((input) => {
      input.disabled = true;
    });
    node.querySelectorAll('.dc-send').forEach((send) => send.classList.add('used'));
  };

  const RATING_NOTE = ['', 'Bad', 'Meh', 'Okay', 'Good', 'Excellent'];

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
            extra: `<div class="stage-select" data-tap="open"><span>${icon('functs_pin')} Choose a ticket type</span><b>⌄</b></div>`
          }),
          tap: {
            select: '[data-tap="open"],[data-option]',
            onPick: (el, root, ctx) => {
              if (el.matches('[data-tap="open"]')) {
                el.classList.add('open');
                if (!root.querySelector('.dc-options')) {
                  el.insertAdjacentHTML('afterend', options(['Support', 'Purchase help', 'Report a user']));
                  root.querySelectorAll('[data-option]').forEach((option) => option.classList.add('tappable'));
                }
                return false;
              }
              ctx.type = el.dataset.option;
              return true;
            }
          }
        },
        {
          channel: '#ticket-0001',
          html: (ctx) => line(`${icon('functs_ticket')} Created <b>#ticket-0001</b> for ${esc(ctx.type || 'Support')}`),
          wait: 620
        },
        {
          html: (ctx) =>
            msg({
              name: 'Alex',
              app: false,
              text: 'Hi! I need help with an order.',
              embed: embed({
                title: `Ticket #0001 · ${esc(ctx.type || 'Support')}`,
                ic: 'functs_users',
                desc: 'Only you and the staff can see this channel.'
              }),
              buttons: btn('Claim', { ic: 'functs_check', tap: 'claim' })
            }),
          tap: { select: '[data-tap="claim"]' }
        },
        { html: line(`${icon('functs_check')} Claimed by you · close saves a transcript`) }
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
        {
          html: composer({ text: '/giveaway prize: Nitro winners: 1 4d' }),
          tap: { select: '[data-tap="send"]', onPick: (el, root) => { disableComposer(root); return true; } }
        },
        {
          html: msg({
            embed: embed({
              title: 'Giveaway',
              ic: 'functs_gift',
              fields: [
                ['functs_star', '<strong>Prize:</strong> 1x Nitro'],
                ['functs_users', '<strong>Entries:</strong> <b data-count="121">0</b>'],
                ['functs_clock', '<strong>Ends:</strong> in 4 days']
              ]
            }),
            buttons: btn('Enter', { ic: 'functs_heart', kind: 'green', tap: 'enter' })
          }),
          after: countUp,
          tap: { select: '[data-tap="enter"]' }
        },
        {
          replace: true,
          html: msg({
            embed: embed({
              title: 'Giveaway',
              ic: 'functs_gift',
              fields: [
                ['functs_star', '<strong>Prize:</strong> 1x Nitro'],
                ['functs_users', '<strong>Entries:</strong> <b data-count="122">0</b>'],
                ['functs_clock', '<strong>Ends:</strong> in 4 days']
              ]
            }),
            buttons: btn('Entered', { ic: 'functs_check', kind: 'green', attr: ' entered' })
          }),
          after: countUp,
          wait: 900
        },
        { html: line(`${icon('functs_trophy')} Winner picked automatically`), wait: 700 }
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
        { html: line('Alex joined the server.'), wait: 600 },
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
        },
        { html: line(`${icon('functs_check')} Sent automatically, every time`) }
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
            buttons: btn('Leave a vouch', { ic: 'functs_pencil', kind: 'green', tap: 'vouch' })
          }),
          tap: { select: '[data-tap="vouch"]' }
        },
        {
          html: modal({ title: 'Vouch for Alex', input: '', field: true, stars: true, submit: 'Post vouch' }),
          tap: {
            select: '[data-star],[data-tap="submit"]',
            onPick: (el, root, ctx) => {
              if (el.dataset.star) {
                const n = Number(el.dataset.star);
                ctx.rating = n;
                root.querySelectorAll('[data-star]').forEach((star) => {
                  star.classList.toggle('on', Number(star.dataset.star) <= n);
                });
                const note = root.querySelector('.modal-note');
                if (note) note.textContent = RATING_NOTE[n];
                return false;
              }
              ctx.rating = ctx.rating || 5;
              root.querySelectorAll('[data-star]').forEach((star) => {
                star.classList.toggle('on', Number(star.dataset.star) <= ctx.rating);
              });
              const input = root.querySelector('.modal-input');
              ctx.quote = (input?.value || '').trim() || 'quick and easy, thanks!';
              return true;
            }
          }
        },
        {
          replace: true,
          html: (ctx) => {
            const rating = ctx.rating || 5;
            return msg({
              embed: embed({
                title: 'Vouch submitted',
                ic: 'functs_check',
                desc: `<strong>Vouched for Alex</strong> — they now have <strong>12</strong> vouches.<br>${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}<span class="dc-quote">${esc(ctx.quote || 'quick and easy, thanks!')}</span>`
              }),
              buttons: btn('Vouch history', { ic: 'functs_clock' })
            });
          },
          wait: 750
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
            buttons: btn('Make a suggestion', { ic: 'functs_pencil', kind: 'green', tap: 'suggest' })
          }),
          tap: { select: '[data-tap="suggest"]' }
        },
        {
          html: modal({ title: 'New suggestion', input: 'Add a movie night channel.', submit: 'Post' }),
          tap: {
            select: '[data-tap="submit"]',
            onPick: (el, root, ctx) => {
              ctx.idea = (root.querySelector('.modal-input')?.value || '').trim() || 'Add a movie night channel.';
              return true;
            }
          }
        },
        {
          replace: true,
          html: (ctx) =>
            msg({
              embed: embed({
                title: 'Suggestion #12',
                ic: 'functs_chart',
                desc: esc(ctx.idea || 'Add a movie night channel.'),
                fields: [['functs_check', '<strong>14</strong> up · <strong>2</strong> down']]
              }),
              buttons: btn('Upvote', { ic: 'functs_check', kind: 'green', tap: 'up' }) + btn('Downvote', { ic: 'functs_lock' })
            }),
          tap: { select: '[data-tap="up"]' }
        },
        {
          replace: true,
          html: (ctx) =>
            msg({
              embed: embed({
                title: 'Suggestion #12',
                ic: 'functs_chart',
                desc: esc(ctx.idea || 'Add a movie night channel.'),
                fields: [
                  ['functs_check', '<strong>15</strong> up · <strong>2</strong> down'],
                  ['functs_star', '<strong>Approved</strong> by staff']
                ]
              }),
              buttons: btn('Upvote', { ic: 'functs_check', kind: 'green', attr: ' entered' }) + btn('Downvote', { ic: 'functs_lock' })
            }),
          wait: 800
        }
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
        {
          html: composer({ text: '!sticky Read the rules before trading.' }),
          tap: { select: '[data-tap="send"]', onPick: (el, root) => { disableComposer(root); return true; } }
        },
        { html: `<div class="dc-sticky"><b>Sticky:</b> Read the rules before trading.</div>`, wait: 620 },
        { html: msg({ name: 'Alex', app: false, text: 'anybody trading?' }) },
        {
          html: `<div class="dc-sticky restick"><b>Sticky:</b> Read the rules before trading.</div>${tag('reposted under the new message')}`,
          wait: 800
        }
      ]
    },
    {
      key: 'honeypot',
      name: 'Honeypot',
      icon: 'functs_shield',
      line: 'Trap channel for bots.',
      channel: '#functspot',
      points: ['Instant delete', 'Timeout / kick / ban', 'Every hit logged'],
      steps: () => [
        {
          html: msg({
            embed: embed({
              title: 'DO NOT SEND MESSAGES IN THIS CHANNEL',
              ic: 'functs_shield',
              desc: 'This channel is used to catch spam bots. Any messages sent here will be <strong>softbanned</strong>.'
            }),
            buttons: btn('Kicks: 0', { ic: 'functs_logo' })
          }),
          wait: 700
        },
        {
          html: msg({
            name: 'nitro-drops',
            app: false,
            text: 'free nitro → claim now',
            buttons: btn('Catch it', { ic: 'functs_shield', kind: 'red', tap: 'catch' })
          }),
          tap: { select: '[data-tap="catch"]' }
        },
        { replace: true, html: `<div class="stage-flash">Message deleted · user banned</div>`, wait: 900 },
        {
          channel: '#mod-logs',
          html: msg({
            embed: embed({
              title: 'Functspot triggered',
              ic: 'functs_shield',
              fields: [
                ['functs_users', '<strong>User:</strong> nitro-drops'],
                ['functs_lock', '<strong>Action:</strong> banned'],
                ['functs_eye', '<strong>Total kicks:</strong> 1'],
                ['functs_pin', '<strong>Message:</strong> free nitro → claim now']
              ]
            })
          }),
          wait: 800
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
              btn('Updates', { ic: 'functs_megaphone', tap: 'role', attr: ' data-role="Updates"' }) +
              btn('Giveaways', { ic: 'functs_gift', kind: 'green', tap: 'role', attr: ' data-role="Giveaways"' }) +
              btn('Events', { ic: 'functs_calendar', tap: 'role', attr: ' data-role="Events"' }) +
              btn('Trades', { ic: 'functs_coin', tap: 'role', attr: ' data-role="Trades"' })
          }),
          tap: {
            select: '[data-role]',
            onPick: (el, root, ctx) => {
              ctx.role = el.dataset.role;
              root.querySelectorAll('[data-role]').forEach((button) => button.classList.remove('is-on'));
              el.classList.add('is-on');
              el.insertAdjacentHTML('beforeend', ` ${icon('functs_check')}`);
              return true;
            }
          }
        },
        {
          html: (ctx) => line(`${icon('functs_check')} You now get pinged for <b>${esc(ctx.role || 'Giveaways')}</b>`),
          wait: 500
        },
        { html: line('Press again to remove it — no ping spam') }
      ]
    },
    {
      key: 'levels',
      name: 'Levels',
      icon: 'functs_trophy',
      line: 'XP, ranks, level roles.',
      channel: '#general',
      points: ['Chat + voice XP', 'A role per level', 'Backed up daily'],
      steps: () => [
        {
          html: composer({ text: 'gg' }),
          tap: { select: '[data-tap="send"]', onPick: (el, root) => { disableComposer(root); return true; } }
        },
        {
          html: `${msg({ name: 'Alex', app: false, text: 'gg' })}${xp({ level: 4, xpText: '120 / 700 XP' })}`,
          after: fillBar
        },
        { html: line(`${icon('functs_trophy')} <b>Level 5</b> reached · role <b>Level 5</b> given`), wait: 950 }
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
        {
          html: composer({ text: 'ban the spammer in #general' }),
          tap: { select: '[data-tap="send"]', onPick: (el, root) => { disableComposer(root); return true; } }
        },
        {
          type: 'thinking',
          wait: 1000
        },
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
          wait: 800
        }
      ]
    }
  ];

  let sheet = null;
  let stage = null;
  let sceneEl = null;
  let channelEl = null;
  let tryEl = null;
  let config = null;
  let current = null;
  let channel = '';
  let ctx = {};
  let timers = [];
  let token = 0;
  let armed = null;

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function later(fn, ms) {
    const stamp = token;
    timers.push(setTimeout(() => {
      if (stamp === token) fn();
    }, ms));
  }

  function setTry(visible, text) {
    if (!tryEl) return;
    if (text) tryEl.textContent = text;
    tryEl.classList.toggle('show', visible);
  }

  function typeText(node, text) {
    const target = node.querySelector('.cmd-text');
    if (!target) return;
    if (reduceMotion) {
      target.textContent = text;
      return;
    }
    let index = 0;
    const typer = setInterval(() => {
      target.textContent = text.slice(0, ++index);
      if (index >= text.length) clearInterval(typer);
    }, 22);
    timers.push(typer);
  }

  function arm(node, tap, index) {
    armed = { root: node, spec: tap, index };
    node.classList.add('armed');
    stage.classList.add('is-armed');
    node.querySelectorAll(tap.select).forEach((el) => el.classList.add('tappable'));
    setTry(true, tap.hint || 'Your turn — click the highlighted control');
  }

  function play(index) {
    if (!current) return;
    if (index >= current.length) {
      armed = null;
      stage.classList.remove('is-armed');
      setTry(true, 'That’s the whole flow — Replay to run it again');
      return;
    }
    clearTimers();
    token += 1;
    armed = null;
    stage.classList.remove('is-armed');

    const step = current[index];

    if (step.channel && step.channel !== channel) {
      channel = step.channel;
      channelEl.textContent = channel;
      sceneEl.innerHTML = '';
      sceneEl.classList.remove('swap');
      void sceneEl.offsetWidth;
      sceneEl.classList.add('swap');
      sound('open');
    }

    const node = document.createElement('div');
    node.className = 'stage-item';
    if (step.replace && sceneEl.lastElementChild) sceneEl.lastElementChild.remove();
    sceneEl.appendChild(node);

    if (step.type === 'typing') {
      node.innerHTML = `<div class="stage-cmd"><span class="cmd-text"></span><i class="caret"></i></div>`;
      typeText(node, step.text);
    } else if (step.type === 'thinking') {
      node.innerHTML = `<div class="dc-thinking"><img class="dc-avatar" src="/assets/avatar.png" alt="" /><span class="dots"><i></i><i></i><i></i></span></div>`;
    } else {
      node.innerHTML = typeof step.html === 'function' ? step.html(ctx) : step.html || '';
    }

    if (reduceMotion) node.classList.add('in');
    else requestAnimationFrame(() => node.classList.add('in'));

    sound('tick');
    step.after?.(node, ctx);
    sceneEl.scrollTop = sceneEl.scrollHeight;

    if (step.tap) arm(node, step.tap, index);
    else later(() => play(index + 1), step.wait || (index === 0 ? 520 : 460));
  }

  function onStageClick(event) {
    if (!armed) return;
    const el = event.target.closest(armed.spec.select);
    if (!el) return;
    const { root, spec, index } = armed;
    const done = spec.onPick ? spec.onPick(el, root, ctx) : true;
    if (done === false) return;
    sound('pop');
    root.querySelectorAll('.tappable').forEach((item) => item.classList.remove('tappable'));
    armed = null;
    stage.classList.remove('is-armed');
    setTry(false);
    later(() => play(index + 1), 320);
  }

  function onStageKey(event) {
    if (event.key !== 'Enter' || !armed) return;
    const input = event.target.closest('.dc-input');
    if (!input || input.disabled) return;
    event.preventDefault();
    const send = input.closest('.dc-inputwrap')?.querySelector('.dc-send');
    if (send) onStageClick({ target: send });
  }

  function openSheet(key) {
    const system = SYSTEMS.find((item) => item.key === key);
    if (!system) return;
    current = system.steps();
    channel = system.channel;
    channelEl.textContent = channel;
    sceneEl.innerHTML = '';
    ctx = {};
    clearTimers();
    token += 1;
    armed = null;
    stage.classList.remove('is-armed');
    setTry(false);

    document.getElementById('sheet-icon').src = `/assets/emojis/${system.icon}.png`;
    document.getElementById('sheet-title').textContent = system.name;
    document.getElementById('sheet-line').textContent = system.line;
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
    play(0);
  }

  function boot() {
    sheet = document.getElementById('sys-sheet');
    stage = document.getElementById('sheet-stage');
    sceneEl = document.getElementById('sheet-scene');
    channelEl = document.getElementById('sheet-channel');
    tryEl = document.getElementById('sheet-try');

    const grid = document.getElementById('sys-grid');
    grid.innerHTML = SYSTEMS.map(
      (system) => `
      <button class="sys-tile" type="button" data-system="${system.key}" data-tilt="9" data-sound="off">
        <img src="/assets/emojis/${system.icon}.png" alt="" />
        <b>${system.name}</b>
        <span>${system.line}</span>
      </button>`
    ).join('');

    grid.addEventListener('click', (event) => {
      const tile = event.target.closest('[data-system]');
      if (tile) openSheet(tile.dataset.system);
    });

    sceneEl.addEventListener('click', onStageClick);
    sceneEl.addEventListener('keydown', onStageKey);

    document.getElementById('sheet-close').addEventListener('click', () => sheet.close());
    sheet.addEventListener('click', (event) => {
      if (event.target === sheet) sheet.close();
    });
    sheet.addEventListener('close', () => {
      clearTimers();
      token += 1;
      current = null;
      armed = null;
    });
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
