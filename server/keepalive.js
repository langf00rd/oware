// Keeps a free Supabase project from being paused for inactivity (it pauses after 7 idle days).
// Meant to run once a day from a scheduler (see .github/workflows/keepalive.yml).
// It only writes on some days, at random, so activity lands every 1–2 days:
// - if the last ping was 30+ hours ago it always pings (so the gap never passes ~2 days);
// - otherwise it pings with a 50% chance.
// Harmless on a self-hosted Postgres; delete the scheduler once you move off Supabase.
import { heartbeat, hoursSinceHeartbeat, pool } from './db.js';

const MUST_PING_AFTER_HOURS = 30;

try {
  const hours = await hoursSinceHeartbeat();
  if (hours >= MUST_PING_AFTER_HOURS || Math.random() < 0.5) {
    await heartbeat();
    console.log(`pinged (last ping ${Number.isFinite(hours) ? hours.toFixed(1) + 'h' : 'never'} ago)`);
  } else {
    console.log(`skipped today (last ping ${hours.toFixed(1)}h ago)`);
  }
} finally {
  await pool.end();
}
