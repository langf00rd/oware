// Applies migrations/*.sql in name order, each once, each in its own transaction.
// Works against any Postgres: `DATABASE_URL=... npm run migrate`.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const dir = fileURLToPath(new URL('./migrations/', import.meta.url));

const client = await pool.connect();
try {
  await client.query(
    'create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())',
  );
  const done = new Set((await client.query('select name from schema_migrations')).rows.map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();

  for (const file of files.filter((f) => !done.has(f))) {
    await client.query('begin');
    try {
      await client.query(await readFile(dir + file, 'utf8'));
      await client.query('insert into schema_migrations (name) values ($1)', [file]);
      await client.query('commit');
      console.log('applied', file);
    } catch (err) {
      await client.query('rollback');
      throw new Error(`${file}: ${err.message}`);
    }
  }
  console.log('database is up to date');
} finally {
  client.release();
  await pool.end();
}
