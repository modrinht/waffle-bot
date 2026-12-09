# Functs Bot

A complete Discord ticket bot with a monochrome function avatar and a web dashboard: tickets, giveaways, welcomes, vouches, suggestions, sticky notes, honeypot, notification roles and webhook messages. Everything is configured on the website with live Discord previews; no command memorizing.

![Functs Bot](assets/avatar.png)

## What it does

| Feature | How it behaves |
| --- | --- |
| **Tickets** | A dropdown panel (up to 25 types) opens a private channel per type. Each type has 1–30 custom questions, shown 5 per form page. Claim and Close buttons, transcript log. |
| **Giveaways** | `/giveaway` opens a form: title, prize, winners, duration. The panel shows prize, winners, live entries, exact end time and a light **Enter** button. Persistent across restarts, automatic winners, reroll. |
| **Welcome** | Custom message with `{user}`, `{username}`, `{mention}`, `{server}`, `{count}`, `{id}` placeholders, optional embed and avatar. |
| **Vouches** | Panel with a "Leave a vouch" button, star rating form and a clean vouch card. |
| **Suggestions** | Submit button opens a form; each suggestion gets 👍/👎 buttons, optional thread, staff approve/reject. |
| **Sticky notes** | Pin a message to the bottom of a channel; it reposts whenever someone talks. Up to 10 channels. |
| **Honeypot** | Trap channel: anyone who posts gets timeout/kick/ban and the message is deleted, logged to your log channel. |
| **Notifier** | Up to 5 role buttons; members click to add or remove a ping role. |
| **Messages** | Broadcast as Functs Bot, or with a custom webhook name and avatar, plus an embed. |

The bot also:

- uploads its 30 monochrome functs emojis into each server it joins,
- creates (and wears) a silver **Functs Bot** role with Administrator permissions,
- registers the slash commands per server,
- sends a short onboarding message with the dashboard link,
- sets its avatar and goes online.

## Try it in 2 minutes (no Discord app needed)

```bash
npm install
npm run demo
```

Open http://localhost:3000 and click **Try the demo**. Demo mode uses seeded data, so every tab and preview works without a token. Press Ctrl+C to stop.

## 10-minute production setup

You need two things: a Discord application (free) and somewhere to run Node.js 24/7 (free options below). You never paste your password or token into a chat — everything goes in the `.env` file on your own machine or server.

### 1. Create the Discord application

1. Go to https://discord.com/developers/applications and click **New Application**. Name it **Functs Bot**.
2. **General Information**: copy the **Application ID** (this is `DISCORD_CLIENT_ID`).
3. **OAuth2**: click **Reset Secret**, copy the **Client Secret** (`DISCORD_CLIENT_SECRET`).
4. **OAuth2**: add a redirect URL: `PUBLIC_URL/auth/callback` (for local testing: `http://localhost:3000/auth/callback`).
5. **Bot**: click **Reset Token** and copy the token (`DISCORD_TOKEN`).
6. **Bot**: enable **Server Members Intent** (required for welcome messages and the notifier).
7. **Installation**: make sure **Guild Install** is enabled; the invite link the dashboard builds uses the `bot` and `applications.commands` scopes with the Administrator permission.

### 2. Configure and start (one command)

```bash
npm install
npm run setup   # asks for the bot token and client secret, checks them with Discord, writes .env
npm start
```

The wizard hides what you type, finds your Application ID from the token, and prints the exact redirect URL and invite link. On Windows you can double-click `setup.cmd` instead. Prefer editing by hand? Copy `.env.example` to `.env` instead.

Open `PUBLIC_URL` in the browser, log in with Discord, pick your server and click **Invite bot**. After the invite, click **I invited it** to refresh the list.

### 3. Configure and post

On the dashboard:

1. Pick your server.
2. Set channels and roles on each tab (Tickets, Welcome, Giveaways, Vouches, Suggestions, Sticky note, Honeypot, Notifier). The right-hand card is a live Discord preview.
3. Click **Save changes**, then **Post panel** for tickets, vouches, suggestions and the notifier.
4. Sticky notes are posted automatically when saved.
5. Use `/giveaway` in Discord to create a giveaway with the entry panel.

## 24/7 hosting, free

Run it on any always-on machine. The complete walkthrough is in [docs/oracle-free-hosting.md](docs/oracle-free-hosting.md) (Oracle Cloud **Always Free** VM + Docker + HTTPS with Caddy). Any free-tier VPS, home server or Raspberry Pi works too.

On a fresh Ubuntu server you can run the whole setup with one command after copying the folder to it:

```bash
bash deploy/oracle-bootstrap.sh
```

It asks for the bot token and client secret once, installs Docker and Caddy, writes `.env`, configures HTTPS through sslip.io, starts the bot and prints the redirect URL to add in the Developer Portal. On Windows, double-click `deploy\deploy-to-server.cmd` after the server exists; it asks for the IP and SSH key path and runs everything for you.

### Docker (recommended)

```bash
cp .env.example .env   # fill it in, set COOKIE_SECURE=1 with HTTPS
mkdir -p data
sudo chown -R 1000:1000 data   # the container runs as the non-root node user
docker compose up -d --build
```

The SQLite database lives in `./data` and survives rebuilds. `restart: unless-stopped` brings the bot back after reboots and crashes.

### systemd (without Docker)

```bash
sudo useradd -r -m -d /opt/functs-bot functs
sudo cp -r . /opt/functs-bot
sudo cp deploy/functs-bot.service /etc/systemd/system/
sudo systemctl enable --now functs-bot
```

Adjust `User`, `WorkingDirectory` and `ExecStart` if you install somewhere else. The unit restarts on failure.

### Reverse proxy / HTTPS

Discord OAuth2 needs a real HTTPS address in production (only `localhost` may use HTTP). Point a domain at your server and proxy to port 3000, then set:

```dotenv
PUBLIC_URL=https://bot.example.com
COOKIE_SECURE=1
```

and add `https://bot.example.com/auth/callback` to the Discord OAuth2 redirect URLs.

## Login, privacy and safety

- Login uses **Discord OAuth2** with the `identify` and `guilds` scopes. It reads your username, avatar and the list of servers where **you** have Manage Server or Administrator. It never sees your password, your token, or your messages, and it cannot act as you.
- This is **not a self-bot**. The bot only ever acts with its own token.
- The dashboard only lists servers where you can manage the bot. Other people cannot open your server's settings.
- The invite uses **Administrator** because tickets need to create and delete channels, manage roles and read messages. You can lower the bot's permissions later if you prefer, but some features will stop working.
- Every server gets a silver **Functs Bot** role with Administrator. The bot wears it so it can always manage its channels; remove the role if you don't want it.
- Keep `.env` private. It is ignored by git. Never share the bot token; if it leaks, reset it in the Developer Portal.

## Limits

- 25 ticket types, 30 questions per type, 5 questions per form page.
- 5 notifier buttons, 10 sticky channels.
- Giveaway durations: minutes (`30m`), hours (`12h`), days (`4d`), up to 999.

## Commands

| Command | Purpose |
| --- | --- |
| `/giveaway` | Create a giveaway panel with an Enter button. |
| `/ticketpanel` | Post the ticket panel configured on the dashboard. |
| `/vouchpanel` | Post the vouch panel. |
| `/suggestionpanel` | Post the suggestion panel. |
| `/notifierpanel` | Post the notification-role panel. |
| `/vouch` | Leave a vouch from anywhere. |
| `/functs` | Show the dashboard link and bot status. |

All commands require **Manage Server** except `/vouch` and `/functs`.

## Project layout

```
src/
  index.js            entry point: web + bot
  bot.js              Discord client, setup, events
  commands/           slash commands
  core/               env, sqlite, settings, panels, assets, templates
  features/           tickets, giveaways, welcome, vouches, suggestions,
                      sticky, honeypot, notifier, webhook
  web/                Express server + dashboard (vanilla JS, no build)
assets/               brand images and monochrome functs emojis
tests/                node:test suite
scripts/              demo, emoji generator, syntax check
deploy/               systemd unit
docs/                 hosting guide
```

## Development

```bash
npm run demo    # seeded dashboard, no Discord
npm test        # node:test suite
npm run check   # syntax check every source file
```

## Support

Join https://discord.gg/6zgHXYbKYh and open a ticket with `/ticketpanel` once the bot is configured.
