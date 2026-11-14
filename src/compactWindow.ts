// The compaction window the user ASKED for against the one in force.
//
// Compaction is the user's setting, not the harness's (CLAUDE.md): the CLI
// reads `modelSettings.<model>.autoCompactWindow` out of the Claude settings
// files and the harness adds no policy. But the CLI can only honour that
// window up to the context window it BELIEVES the model has, and when that
// belief is wrong nothing says so. Found 2026-11-14 in beadgame: a CLI process
// three days old, switched live to Fable 5.2, reported a 200k window for a 1M
// model, so a 400k setting compacted at 167k — ten times in two days, with a
// 67k floor under each one — while a FRESH process on the same binary reported
// 400k. The only symptom was a director who kept losing her place.
//
// So this compares the two and says so, once. It does not fix anything and
// does not guess at the model's real window: it reports what was asked, what
// is in force, and that a restart is what cleared it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * The settings files the session loads, least specific first — the order the
 * CLI resolves them in, so the last one naming the model wins here too.
 */
export const windowSettingsFiles = (repo: string): string[] => [
  path.join(os.homedir(), '.claude', 'settings.json'),
  path.join(repo, '.claude', 'settings.json'),
  path.join(repo, '.claude', 'settings.local.json'),
];

const MIN_WINDOW = 100_000;
const MAX_WINDOW = 1_000_000;

/** What the settings ask for this model, or null when they ask for nothing. */
export function configuredWindow(model: string, files: string[]): number | null {
  // A `[1m]` suffix selects a variant of the same model; the setting is keyed
  // by whichever spelling the user wrote, so try the id as given, then bare.
  const names = [model, model.replace(/\[[^\]]*\]$/, '')];
  let found: number | null = null;
  for (const file of files) {
    let raw: any;
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      continue; // absent or unreadable: that layer asks for nothing
    }
    for (const name of names) {
      const n = raw?.modelSettings?.[name]?.autoCompactWindow;
      // ⚠ Out of range is NOT clamped by the CLI, it is ignored: probed
      // 2026-11-14, a project layer asking 2,000,000 or 50,000 left the user
      // layer's 400k in force, while 100,000 and 1,000,000 were both taken.
      // Mirror that, or a typo in a settings file becomes a warning about a
      // window nobody is being denied.
      if (typeof n === 'number' && n >= MIN_WINDOW && n <= MAX_WINDOW) {
        found = n;
        break;
      }
    }
  }
  return found;
}

export type WindowShortfall = { model: string; asked: number; inForce: number; threshold?: number };

const k = (n: number) => `${Math.round(n / 1000)}k`;

/** The transcript line. Says what is true and what cleared it; guesses nothing. */
export function shortfallNote(s: WindowShortfall): string {
  const fires = s.threshold ? `compaction fires near ${k(s.threshold)}` : `the window in force is ${k(s.inForce)}`;
  return (
    `${fires}, not the ${k(s.asked)} your Claude settings ask for ${s.model} — ` +
    `this session's CLI reports a ${k(s.inForce)} window for it. ` +
    `If the model's window is really larger, restart the harness: a fresh CLI process re-reads it.`
  );
}

/**
 * Watches the context reads the session already makes. `check` returns a
 * shortfall the FIRST time one stands and null after, because it is called at
 * every turn end and a warning repeated per turn is a line the eye learns to
 * skip. It speaks again when the facts change — another model, another size,
 * or the same shortfall coming back after it had cleared.
 */
export class WindowWatch {
  private files: string[];
  private said = '';

  constructor(files: string[]) {
    this.files = files;
  }

  /** What the settings ask for `model` right now — re-read, since Danny edits them live. */
  asked(model: string): number | null {
    return configuredWindow(model, this.files);
  }

  check(model: string, ctx: { maxTokens?: unknown; autoCompactThreshold?: unknown }): WindowShortfall | null {
    const asked = this.asked(model);
    const inForce = typeof ctx.maxTokens === 'number' ? ctx.maxTokens : 0;
    // No setting, or no read: there is nothing to compare, and silence is right.
    if (!asked || !inForce || inForce >= asked) {
      this.said = '';
      return null;
    }
    const key = `${model} ${asked} ${inForce}`;
    if (key === this.said) return null;
    this.said = key;
    const threshold = typeof ctx.autoCompactThreshold === 'number' ? ctx.autoCompactThreshold : undefined;
    return { model, asked, inForce, threshold };
  }
}
