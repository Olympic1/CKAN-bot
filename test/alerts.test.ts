import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { Alerts } from '../src/alerts.ts';

afterEach(() => mock.timers.reset());

function setup() {
  const state = { sent: [] as string[], failures: 0, online: true };
  const alerts = new Alerts({ error: () => { state.failures++; } }, ['secret-token', undefined]);
  const connect = () => alerts.connect([async content => {
    if (!state.online) throw new Error('offline');
    state.sent.push(content);
  }]);
  return { state, alerts, connect };
}

test('only errors are reported, and they are still logged', async () => {
  const { state, alerts, connect } = setup();
  const logged: string[] = [];
  const log = (message: string) => void logged.push(message);
  const logger = alerts.watch({ debug: log, info: log, warn: log, error: log });
  connect();

  logger.warn('careful');
  logger.error('broken', new Error('reason'));
  await alerts.flush();
  assert.deepEqual(logged, ['careful', 'broken']);
  assert.deepEqual(state.sent, ['⚠️ **broken**\n```\nError: reason\n```']);
});

test('errors from before the connection are sent afterwards, in order', async () => {
  const { state, alerts, connect } = setup();
  alerts.report('first');
  alerts.report('second');
  await alerts.flush();
  assert.deepEqual(state.sent, []);

  connect();
  await alerts.flush();
  assert.deepEqual(state.sent, ['⚠️ **first**', '⚠️ **second**']);
});

test('a repeated error is reported once an hour, with the number of repeats', async () => {
  mock.timers.enable({ apis: ['Date'] });
  const { state, alerts, connect } = setup();
  connect();

  for (let i = 0; i < 4; i++) alerts.report('broken');
  mock.timers.tick(60 * 60_000);
  alerts.report('broken');
  await alerts.flush();
  assert.equal(state.sent.length, 2);
  assert.match(state.sent[1] ?? '', /3 more time/);
});

test('a failed report does not throw and is tried again the next time', async () => {
  const { state, alerts, connect } = setup();
  connect();
  state.online = false;
  alerts.report('broken');
  await alerts.flush();
  assert.equal(state.failures, 1);

  state.online = true;
  alerts.report('broken');
  await alerts.flush();
  assert.equal(state.sent.length, 1);
});

test('tokens are hidden and messages fit within the limit of Discord', async () => {
  const { state, alerts, connect } = setup();
  connect();
  alerts.report(`secret-token ${'x'.repeat(3000)}`, new Error(`secret-token ${'y'.repeat(3000)}`));
  await alerts.flush();
  assert.doesNotMatch(state.sent[0] ?? '', /secret-token/);
  assert.ok((state.sent[0]?.length ?? 0) <= 2000);
});

test('every channel receives the errors, also when another one fails', async () => {
  const { state, alerts } = setup();
  const sent: string[] = [];
  const working = (name: string) => async () => void sent.push(name);
  alerts.connect([working('first'), () => { throw new Error('offline'); }, working('third')]);

  alerts.report('broken');
  // Someone has seen it, so it is not repeated.
  alerts.report('broken');
  await alerts.flush();
  assert.deepEqual(sent, ['first', 'third']);
  assert.equal(state.failures, 1);
});
