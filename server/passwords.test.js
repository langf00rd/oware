import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from './passwords.js';

test('a password verifies against its own hash only', async () => {
  const stored = await hashPassword('kumasi-2026');
  assert.match(stored, /^scrypt:16384:8:1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$/);
  assert.equal(await verifyPassword('kumasi-2026', stored), true);
  assert.equal(await verifyPassword('kumasi-2027', stored), false);
});

test('the same password gets a different hash each time (salted)', async () => {
  assert.notEqual(await hashPassword('same'), await hashPassword('same'));
});

test('garbage or missing hashes never verify', async () => {
  assert.equal(await verifyPassword('x', null), false);
  assert.equal(await verifyPassword('x', 'bcrypt:whatever'), false);
});

test('hashes made with other settings still verify', async () => {
  // A hash recorded with lower settings (as a future change of cost would leave behind).
  const { scryptSync } = await import('node:crypto');
  const salt = Buffer.from('0123456789abcdef');
  const key = scryptSync('legacy', salt, 64, { N: 1024, r: 8, p: 1 });
  const stored = ['scrypt', 1024, 8, 1, salt.toString('base64'), key.toString('base64')].join(':');
  assert.equal(await verifyPassword('legacy', stored), true);
});
