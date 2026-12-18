// Which links only resolve on the Mac. A wrong yes takes a working link away
// from him on the phone; a wrong no leaves a link that takes the tap and fails
// somewhere else. Neither throws.
import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error — browser module, plain JS on purpose
import { macOnly } from '../ui/vantage.js';

test('the urls the run button and the bench actually carry are mac-only', () => {
  // The three apps' declared run urls, and the shapes their banners print
  // (src/fixtures/run/).
  for (const url of [
    'http://localhost:3000',
    'http://localhost:5173/',
    'http://127.0.0.1:8080/app',
    'http://[::1]:3000/',
    'http://0.0.0.0:4321',
    'https://localhost:8443/x?y=1',
    'http://app.localhost:3000',
  ])
    assert.equal(macOnly(url), true, url);
});

test('a link that works from the phone is left alone', () => {
  for (const url of [
    'https://macbook-air-6.tail63e175.ts.net:5443/',
    'https://github.com/owner/repo',
    'http://192.168.1.20:3000', // a LAN url appresent2 prints — reachable or not, not ours to judge
    'http://100.93.42.40:3000',
    'https://localhost.example.com/',
    'https://notlocalhost:3000/',
  ])
    assert.equal(macOnly(url), false, url);
});

test('anything that is not a web url is not mac-only — never take a link away on a guess', () => {
  for (const url of ['', 'localhost:3000', 'vscode://file/Users/x/a.ts', 'javascript:alert(1)', 'not a url', undefined, null])
    assert.equal(macOnly(url), false, String(url));
});
