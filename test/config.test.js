import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps the user values and trims the pasted token', () => {
  const config = normalizeConfig({
    access_token: '  abc123\n',
    environment: 'sandbox',
    poll_frequency: 600,
  });
  assert.equal(config.access_token, 'abc123');
  assert.equal(config.environment, 'sandbox');
  assert.equal(config.poll_frequency, 600);
});

test('normalizeConfig coerces a numeric string coming from a form', () => {
  const config = normalizeConfig({ poll_frequency: '900' });
  assert.equal(config.poll_frequency, 900);
});

test('normalizeConfig clamps the refresh interval and rejects garbage', () => {
  assert.equal(normalizeConfig({ poll_frequency: 5 }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 99999 }).poll_frequency, 3600);
  assert.equal(
    normalizeConfig({ poll_frequency: 'often' }).poll_frequency,
    DEFAULT_CONFIG.poll_frequency,
  );
});

test('an unknown environment falls back to production', () => {
  assert.equal(normalizeConfig({ environment: 'staging' }).environment, 'production');
  assert.equal(normalizeConfig({ access_token: 42 }).access_token, '');
});
