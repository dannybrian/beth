// Links that only resolve ON THE MAC — docs/vantage.md.
//
// From the iPad a `localhost` link is not broken-looking, it is a link: it
// takes the tap, leaves the page, and fails somewhere else. So when the server
// says this page is remote (`hello.remote`), such a link is drawn as text that
// says why instead. Whether a url is one of those is the only judgement here,
// and it is pure so it is tested in node.

/**
 * True for an http(s) url whose host is this-machine-only wherever it is
 * opened: `localhost`, anything in 127/8, `[::1]`, `0.0.0.0`.
 *
 * ⚠ Anything unparseable, or with another scheme, is NOT mac-only: taking a
 * working link away is the worse mistake, and the bench url was already vetted
 * as http(s) on the server (workbench.ts).
 */
export function macOnly(url) {
  let u;
  try {
    u = new URL(String(url));
  } catch {
    return false;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  const host = u.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '0.0.0.0' ||
    host === '[::1]' ||
    /^127\.\d+\.\d+\.\d+$/.test(host)
  );
}

/** What the hover says in place of the link. */
export const MAC_ONLY_WHY = 'on the Mac — it will not open from this device';
