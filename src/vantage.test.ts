// Where he is looking from. Both mistakes are invisible: a remote turn read as
// local leaves her pointing him at a localhost link from his phone, and a local
// one read as remote has her telling him he cannot see the screen in front of
// him. And a note that rides every turn is one she starts answering.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { VANTAGE_NOTE, VantageNote, vantageOf } from './vantage.ts';

// The names this Mac is actually served under — `tailscale serve status`,
// 2026-12-18 — and the loopback addresses `beth` opens. ⚠ These are the real
// HOSTS, not a captured request: every served port had a live harness on it,
// so nothing could be put behind one to record what the proxy sends. Host
// preservation itself was verified on 2026-08-26 (origin.ts).
const SERVED = [
  'macbook-air-6.tail63e175.ts.net',
  'macbook-air-6.tail63e175.ts.net:8443',
  'macbook-air-6.tail63e175.ts.net:10000',
];
const LOCAL = ['127.0.0.1:4620', '127.0.0.1:4621', 'localhost:4620', '127.0.0.1', '[::1]:4620'];

test('the served names are remote and the loopback ones are local', () => {
  for (const host of SERVED) assert.equal(vantageOf({ host }), 'remote', host);
  for (const host of LOCAL) assert.equal(vantageOf({ host }), 'local', host);
  assert.equal(vantageOf({ host: 'MacBook-Air-6.Tail63e175.ts.net' }), 'remote', 'case is not a difference');
  assert.equal(vantageOf({ host: '127.0.0.53:4620' }), 'local', 'all of 127/8 is this machine');
  assert.equal(vantageOf({ host: 'beth.localhost:4620' }), 'local', 'every *.localhost name is loopback');
  assert.equal(vantageOf({ host: 'localhost.example.com' }), 'remote');
  assert.equal(vantageOf({ host: '100.93.42.40:4620' }), 'remote', 'a tailnet address is not loopback');
});

test('when in doubt, local — the degrade is that nothing changes', () => {
  assert.equal(vantageOf({}), 'local');
  assert.equal(vantageOf({ host: '' }), 'local');
  assert.equal(vantageOf({ host: 'not a host at all' }), 'local');
  assert.equal(vantageOf({ host: ['127.0.0.1:4620', 'evil.example'] }), 'local', 'the first Host is the one node routed on');
});

test('a session that is only ever local hears nothing', () => {
  const n = new VantageNote();
  assert.equal(n.note('local'), '');
  assert.equal(n.note('local'), '');
  assert.equal(n.note(undefined), '');
});

test('she is told on the edge, once, in both directions', () => {
  const n = new VantageNote();
  assert.equal(n.note('remote'), VANTAGE_NOTE.remote);
  assert.equal(n.note('remote'), '', 'not again while it stands');
  assert.equal(n.note('remote'), '');
  assert.equal(n.note('local'), VANTAGE_NOTE.local);
  assert.equal(n.note('local'), '');
  assert.equal(n.note('remote'), VANTAGE_NOTE.remote, 'leaving again is news again');
});

test('a turn with no sender says nothing and moves nothing', () => {
  const n = new VantageNote();
  n.note('remote');
  // A worker's report resuming her, between two of his turns from the phone.
  assert.equal(n.note(undefined), '');
  assert.equal(n.believed(), 'remote');
  assert.equal(n.note('remote'), '', 'and his next turn is not an edge');
});

test('after a clear a remote turn says it again, and a local one says nothing', () => {
  const n = new VantageNote();
  n.note('remote');
  n.forget();
  assert.equal(n.note('remote'), VANTAGE_NOTE.remote);
  n.forget();
  // A new session assumes the desk unprompted, so "back at this Mac" would
  // answer a note it never had.
  assert.equal(n.note('local'), '');
});

test('after a compaction while remote, the next turn says where he is whichever way it came', () => {
  // The summary may have kept the line or dropped it; both answers must be safe.
  const stayed = new VantageNote();
  stayed.note('remote');
  stayed.unsure();
  assert.equal(stayed.note(undefined), '', 'a worker report in between settles nothing');
  assert.equal(stayed.note('remote'), VANTAGE_NOTE.remote);
  assert.equal(stayed.note('remote'), '');

  const returned = new VantageNote();
  returned.note('remote');
  returned.unsure();
  assert.equal(returned.note('local'), VANTAGE_NOTE.local);
});

test('a compaction at the desk changes nothing — a summary cannot invent that he left', () => {
  const n = new VantageNote();
  n.unsure();
  assert.equal(n.note('local'), '');
  n.note('remote');
  n.note('local');
  n.unsure();
  assert.equal(n.note('local'), '');
});

test('what she was told survives a restart, because her session does', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vantage-')), 'vantage.json');
  new VantageNote(file).note('remote');
  // /restart: a new process, the same resumed conversation. Still on the phone
  // is not news; back at the desk is.
  assert.equal(new VantageNote(file).note('remote'), '');
  assert.equal(new VantageNote(file).note('local'), VANTAGE_NOTE.local);
  assert.equal(new VantageNote(file).note('local'), '');
  // And a broken file is the unprompted assumption, not a crash.
  fs.writeFileSync(file, '{ nope');
  assert.equal(new VantageNote(file).believed(), 'local');
});

test('the remote line states the three facts and asks her not to remark on it', () => {
  const line = VANTAGE_NOTE.remote;
  assert.match(line, /^\[harness: .*\]$/s);
  assert.match(line, /cannot see this Mac's screen/);
  assert.match(line, /localhost links will not open/);
  assert.match(line, /runs on the Mac/);
  assert.match(line, /do not remark on it/);
});
