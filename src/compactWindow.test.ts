// The window asked for against the one in force — a place a mistake is
// invisible both ways: a missed shortfall is a director compacted ten times in
// two days with no line anywhere, and a warning that repeats every turn is one
// nobody reads by the second day.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WindowWatch, configuredWindow, shortfallNote } from './compactWindow.ts';

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'window-'));
const write = (d: string, name: string, body: unknown) => {
  const file = path.join(d, name);
  fs.writeFileSync(file, typeof body === 'string' ? body : JSON.stringify(body));
  return file;
};

// Danny's real block, 2026-11-14.
const USER = {
  modelSettings: {
    'claude-opus-5-5': { autoCompactWindow: 400000 },
    'claude-fable-5-1': { autoCompactWindow: 400000 },
    'claude-fable-5-2': { autoCompactWindow: 400000 },
  },
};
// What /api/context actually returned on beadgame's harness that day, and on
// the Opus harness beside it.
const BEADGAME = { maxTokens: 200000, rawMaxTokens: 200000, autoCompactThreshold: 167000, model: 'claude-fable-5-2' };
const HEALTHY = { maxTokens: 400000, rawMaxTokens: 400000, autoCompactThreshold: 367000, model: 'claude-opus-5-5' };

test('the setting is read per model, and the more specific file wins', () => {
  const d = dir();
  const user = write(d, 'user.json', USER);
  const project = write(d, 'project.json', { modelSettings: { 'claude-fable-5-2': { autoCompactWindow: 600000 } } });
  assert.equal(configuredWindow('claude-fable-5-2', [user]), 400000);
  assert.equal(configuredWindow('claude-fable-5-2', [user, project]), 600000);
  assert.equal(configuredWindow('claude-opus-5-5', [user, project]), 400000, 'a layer silent on a model leaves it alone');
  assert.equal(configuredWindow('claude-fable-5-2[1m]', [user]), 400000, 'the variant suffix is the same model');
  assert.equal(configuredWindow('claude-haiku-5-5', [user]), null);
});

test('a value the CLI would ignore is ignored here too', () => {
  // Probed against the real CLI: 2,000,000 and 50,000 in a project layer left
  // the user layer's 400k in force; 100,000 and 1,000,000 were each honoured.
  const d = dir();
  const user = write(d, 'user.json', USER);
  const ask = (n: number) => configuredWindow('claude-opus-5-5', [user, write(d, 'project.json', { modelSettings: { 'claude-opus-5-5': { autoCompactWindow: n } } })]);
  assert.equal(ask(2000000), 400000);
  assert.equal(ask(1000001), 400000);
  assert.equal(ask(50000), 400000);
  assert.equal(ask(1000000), 1000000);
  assert.equal(ask(100000), 100000);
});

test('a missing or broken settings file asks for nothing rather than throwing', () => {
  const d = dir();
  const broken = write(d, 'broken.json', '{ not json');
  const odd = write(d, 'odd.json', { modelSettings: { 'claude-fable-5-2': { autoCompactWindow: '400k' } } });
  assert.equal(configuredWindow('claude-fable-5-2', [path.join(d, 'absent.json'), broken, odd]), null);
});

test('the beadgame shortfall is said once, in numbers, and not again while it stands', () => {
  const d = dir();
  const w = new WindowWatch([write(d, 'user.json', USER)]);
  const s = w.check('claude-fable-5-2', BEADGAME);
  assert.deepEqual(s, { model: 'claude-fable-5-2', asked: 400000, inForce: 200000, threshold: 167000 });
  const note = shortfallNote(s!);
  assert.match(note, /fires near 167k, not the 400k/);
  assert.match(note, /claude-fable-5-2/);
  assert.match(note, /reports a 200k window/);
  assert.match(note, /restart/);
  // Every turn end calls this.
  assert.equal(w.check('claude-fable-5-2', BEADGAME), null);
  assert.equal(w.check('claude-fable-5-2', BEADGAME), null);
});

test('a healthy window, or no setting at all, is silence', () => {
  const d = dir();
  const w = new WindowWatch([write(d, 'user.json', USER)]);
  assert.equal(w.check('claude-opus-5-5', HEALTHY), null);
  assert.equal(w.check('claude-haiku-5-5', { maxTokens: 200000 }), null, 'nothing was asked for');
  assert.equal(w.check('claude-fable-5-2', {}), null, 'a failed context read is not a shortfall');
});

test('it speaks again when the facts change, and after a shortfall that had cleared', () => {
  const d = dir();
  const w = new WindowWatch([write(d, 'user.json', USER)]);
  assert.ok(w.check('claude-fable-5-2', BEADGAME));
  // Switched away to a model that is fine, then back: that is news again.
  assert.equal(w.check('claude-opus-5-5', HEALTHY), null);
  assert.ok(w.check('claude-fable-5-2', BEADGAME));
  // A different model with the same fault is a different fact.
  assert.ok(w.check('claude-fable-5-1', { ...BEADGAME, model: 'claude-fable-5-1' }));
});

test('the setting is re-read on every check, because it is edited while she runs', () => {
  const d = dir();
  const file = write(d, 'user.json', {});
  const w = new WindowWatch([file]);
  assert.equal(w.check('claude-fable-5-2', BEADGAME), null);
  fs.writeFileSync(file, JSON.stringify(USER));
  assert.ok(w.check('claude-fable-5-2', BEADGAME));
});
