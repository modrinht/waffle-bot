import { env } from './core/env.js';
import { initDb, closeDb } from './core/db.js';
import { startBot, stopBot } from './bot.js';
import { startWeb } from './web/server.js';

initDb();

let server;

try {
  server = await startWeb();
} catch (error) {
  console.error('[web] failed to start:', error);
  process.exitCode = 1;
}

try {
  await startBot();
} catch (error) {
  console.error('[bot] failed to start:', error.message);
  console.error(
    '[bot] Check: is the token correct, is the Server Members intent enabled, and does the invite include the applications.commands scope?'
  );
}

async function shutdown(signal) {
  console.log(`\n[app] ${signal}, shutting down...`);
  server?.close?.();
  await stopBot().catch(() => null);
  closeDb();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (error) => console.error('[unhandled rejection]', error));

console.log(`[app] Functs Bot dashboard: ${env.publicUrl}`);
