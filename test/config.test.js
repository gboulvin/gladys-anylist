import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, hasCredentials } from '../src/config.js';

test('normalizeConfig returns empty credentials and the default interval with no argument', () => {
  assert.deepEqual(normalizeConfig(), { email: '', password: '', ...DEFAULT_CONFIG });
  assert.equal(hasCredentials(normalizeConfig()), false);
});

test('normalizeConfig trims the email and keeps the password as typed', () => {
  const config = normalizeConfig({ email: '  me@example.com ', password: ' pa ss ' });
  assert.equal(config.email, 'me@example.com');
  assert.equal(config.password, ' pa ss ');
  assert.equal(hasCredentials(config), true);
});

test('normalizeConfig coerces the interval and never goes under one minute', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 10 }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});
