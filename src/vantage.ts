// Where Danny is looking from — docs/vantage.md.
//
// Every page used to be a tab on the Mac. Since the tailnet serve he reaches
// her from the iPad and the phone, and some of what she says there is WRONG
// rather than badly formatted: a localhost link that does not open, something
// "opened for you" on a screen he cannot see.
//
// ONE fact, local or remote, read on the server from the request itself.
// `tailscale serve` forwards to 127.0.0.1 and preserves the original Host
// (verified 2026-08-26 — origin.ts rests on the same thing), so the page need
// say nothing about itself.
//
// ⚠ ADVISORY, never a gate. Host is whatever the client says it is. Nothing
// may be allowed or refused on this; `originAllowed` stays the only check on
// a write.
import fs from 'node:fs';

export type Vantage = 'local' | 'remote';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

/**
 * ⚠ When in doubt, LOCAL. Local is the behaviour before any of this existed,
 * so a missing or unparseable Host degrades to "nothing changes" — never to
 * her telling him he cannot see a screen he is sitting at.
 *
 * Known wrong answer: the ts.net name opened in a browser ON the Mac reads as
 * remote. `beth` opens 127.0.0.1, so it should be rare; the doc names the
 * refinement (the proxy's forwarded address against this machine's own) and
 * that it is unverified.
 */
export function vantageOf(headers: { host?: string | string[] | undefined }): Vantage {
  const raw = Array.isArray(headers.host) ? headers.host[0] : headers.host;
  if (!raw) return 'local';
  let name: string;
  try {
    // The Host header has no scheme; borrow one so ports and IPv6 brackets
    // parse the way the browser parsed them.
    name = new URL(`http://${raw}`).hostname.toLowerCase();
  } catch {
    return 'local';
  }
  if (!name) return 'local';
  // The 127/8 block is all loopback, and a harness is sometimes opened by one
  // of its other addresses.
  // …and every `*.localhost` name resolves to it (RFC 6761).
  if (LOOPBACK.has(name) || name.endsWith('.localhost') || /^127\.\d+\.\d+\.\d+$/.test(name)) return 'local';
  return 'remote';
}

/**
 * The lines she is told. Facts about where he is, and nothing about how to
 * write: how a director adapts is the persona's or the repo's to say.
 *
 * ⚠ The last sentence of the remote line is load-bearing. Everything she
 * writes is heard, so a director who opens each reply with "since you're on
 * your phone" is the failure this is most likely to produce.
 */
export const VANTAGE_NOTE: Record<Vantage, string> = {
  remote:
    '[harness: Danny is now reaching you from another device, not at this Mac. ' +
    'He cannot see this Mac\'s screen, and localhost links will not open for him. ' +
    'Anything you open or start runs on the Mac. ' +
    'This is where he is, not a request: let it change what you tell him to DO, and do not remark on it.]',
  local: '[harness: Danny is back at this Mac.]',
};

/**
 * What she has been TOLD, against where this turn came from. She is told on
 * the edge and never otherwise: the same line on every turn would be read as
 * something to act on every turn.
 */
export class VantageNote {
  // With no note at all she assumes he is at the Mac, so that is where "told"
  // starts — a session that is only ever local never hears a word of this.
  // `unsure` is the state after a compaction that happened while she believed
  // remote: the next turn says where he is whichever way it came.
  private told: Vantage | 'unsure' = 'local';
  private file: string | undefined;

  /**
   * `file` is where "told" survives a /restart. The harness process is replaced
   * but the SDK session is RESUMED, so she still remembers the note while a
   * fresh tracker would not: told remote before the restart and back at the
   * desk after it, she would never hear that he had come back.
   */
  constructor(file?: string) {
    this.file = file;
    if (!file) return;
    try {
      const told = JSON.parse(fs.readFileSync(file, 'utf8'))?.told;
      if (told === 'local' || told === 'remote' || told === 'unsure') this.told = told;
    } catch {
      /* first boot here, or unreadable: the unprompted assumption stands */
    }
  }

  private set(told: Vantage | 'unsure') {
    if (told === this.told) return;
    this.told = told;
    if (!this.file) return;
    try {
      fs.writeFileSync(this.file, JSON.stringify({ told }));
    } catch {
      /* a note said twice after a restart beats a harness that will not run */
    }
  }

  /**
   * The line for a turn sent from `v`, or '' when she already knows. A turn
   * with no sender (a worker's report, the greeting) passes nothing and
   * changes nothing: where he is has not moved.
   */
  note(v: Vantage | undefined): string {
    if (!v || v === this.told) return '';
    this.set(v);
    return VANTAGE_NOTE[v];
  }

  /**
   * A /clear built a session that knows nothing, so she is back to the
   * assumption she makes unprompted. A remote turn says it again; a local one
   * says nothing, because "back at this Mac" would answer a note she never had.
   */
  forget() {
    this.set('local');
  }

  /**
   * A compaction MAY have dropped the line from its summary, and may not have —
   * there is no telling from here. Only matters if she believed remote: then
   * the next turn restates it, or tells her he is back, and either is true.
   * Restating once is cheap; pointing him at localhost from his phone, or
   * telling him he cannot see the screen in front of him, is the bug.
   */
  unsure() {
    if (this.told === 'remote') this.set('unsure');
  }

  /** Where she was last told he is; `unsure` after a compaction while remote. */
  believed = (): Vantage | 'unsure' => this.told;
}
