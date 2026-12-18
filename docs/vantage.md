# Vantage — where Danny is looking from

> Danny, 2026-12-18: *"Does Beth have awareness of the accessing browser? This could be
> useful to inform responses that may differ if she's being accessed locally, remotely,
> via tablet or phone, etc."*

BUILT 2026-12-18, steps 1–3 (`src/vantage.ts`, `ui/vantage.js`); step 4 is use. Driven
on a scratch harness with a served `Host` on the request: `hello.remote` followed the
connection, she was told once on the first remote turn and not on the second, told
"back at this Mac" on the first local one, and none of it reached the transcript. Asked
how to look at an app on port 3999, she answered with the Mac's address from the remote
turn and `http://localhost:3999` from the local one, and did not remark on where he was.

⚠ Still unverified, and both need a real device: the page's remote rendering ON SCREEN
(the labels and the de-linked localhost urls were exercised only through the pure
`macOnly` check — every lesson in this repo about things visible only on screen
applies), and the request as `tailscale serve` actually forwards it. The fixture hosts
are the real served names off `tailscale serve status`, not a captured request: every
served port had a live harness on it, so nothing could be put behind one to record. The
first remote turn after a served harness restarts prints `vantage: remote` in its
terminal, which is the capture.

What the build added to the design below:

- **`told` survives a `/restart`** (`vantage.json` in the state dir). The process is
  replaced but her session is RESUMED, so she remembers the note while a fresh tracker
  would not — told remote before the restart and back at the desk after, she would never
  have heard he was back. Any session that is NOT resumed (a `/clear`, a persona
  switch, `--fresh`) forgets it.
- **A compaction is `unsure`, not `forget`.** The summary may have kept the line or
  dropped it. If she believed remote, the next turn says where he is whichever way it
  came; if she believed local nothing changes, because a summary cannot invent that he
  left. Resetting to local, as first written below, loses the case where the summary
  KEPT "remote" and he then sat down at the desk.
- **File links.** `vscode://file/<abs>` names a path on the Mac, and on the iPad it is
  an "address is invalid" sheet — the commonest link she writes. Remote, markdown still
  reads in the harness and any other file link says where it lives and does nothing.
- **`*.localhost` and all of 127/8 are local**, on both sides.

## What this is, and what it is not

Today she knows nothing about it. The server reads no user agent and no forwarding
header, the page sends nothing about itself with a turn, and nothing in her prompt says
where he is. That was fine while every page was a tab on the Mac. Since the tailnet
serve (2026-08-26) it is not: he reaches her from the iPad and the phone, and some of
what she says there is WRONG rather than badly formatted.

This is ONE fact — **local or remote** — told to her when it changes and shown to the
page so its own controls can say what they do. A second fact (a phone-sized screen) is
recorded below and deliberately not built.

It is not a device profile, not a style switch, and not an authorization. The harness
tells her where he is; what a director should do differently about it belongs to the
persona or the repo's `DIRECTOR.md`, the same split as everything else here.

## Why remote is the fact worth having

Remote is the case where her answer or a control stops being true:

- **A `localhost` link does not open.** She cites the app at `http://localhost:3000`,
  the bench pins it, the run light links it — all dead from the phone.
- **Things that open, open on the Mac.** `>_`, the hand-off and the run button spawn on
  the machine. CLAUDE.md already records this for the terminal ("from the iPad it is a
  window on the Mac"); nothing tells HIM at the moment of the click, and nothing tells
  her when she says "I've opened it for you".
- **He cannot see the Mac's screen.** "Look at the simulator", "check the Terminal
  window" and "it's on your second monitor" are instructions he cannot follow.

A phone-sized screen, by contrast, makes her answers long, not wrong, and most of that
is the page's to fix (see Set aside).

## The shape

### 1. Read on the server, from the request that carried the turn

`tailscale serve` forwards to `127.0.0.1` and preserves the original `Host` (verified
2026-08-26 — `origin.ts` rests on it). So the server can tell without the page saying
anything: a `Host` that is loopback (`127.0.0.1`, `localhost`, `[::1]`, any port) is
**local**; anything else is **remote**.

`src/vantage.ts`, pure: `vantageOf(headers) → 'local' | 'remote'`.

- **When in doubt, local.** A missing or unparseable `Host` is local, because local is
  today's behaviour: the degrade is that nothing changes, never that she starts telling
  him he cannot see a screen he is sitting at.
- **Known wrong answer, with its fix named.** Opening the `ts.net` name in a browser ON
  the Mac reads as remote. `beth` opens `127.0.0.1`, so this should be rare. If it
  bites, the refinement is the proxy's `X-Forwarded-For`: a client address that is one
  of this machine's own interfaces (`os.networkInterfaces()`) is local. ⚠ Unverified —
  check what `tailscale serve` actually sends for a same-machine client before relying
  on it.
- ⚠ **Advisory, never a gate.** `Host` is whatever the client says it is. Nothing may
  be allowed or refused on this fact; `originAllowed` stays the only check on a write.

### 2. It belongs to the TURN, not the session

The Mac and the iPad can both be connected, so there is no "the accessing browser".
The device that sent this turn is the one being answered. `/api/turn` computes the
vantage from its own request and hands it to `sendPointed`.

Turns with no sender — a worker's report resuming her, the boot greeting — carry no
vantage. She goes by what she was last told, which is right: nothing about where he is
has changed.

### 3. She is told on the EDGE, as a fact, on her copy only

A session-held `told` state starts at local, which is what she assumes with no note at
all. When a turn's vantage differs from `told`, one `[harness: …]` line is prepended to
`forModel`, beside the pointing preamble and the inbox arrivals, and `told` moves.
Every other turn carries nothing.

Going remote, roughly:

> [harness: Danny is now reaching you from another device, not at this Mac. He cannot
> see this Mac's screen, and localhost links will not open for him. Anything you open
> or start runs on the Mac. This is where he is, not a request: let it change what you
> tell him to DO, and do not remark on it.]

Coming back: `[harness: Danny is back at this Mac.]`

- **Not the system prompt.** It is fixed when `query()` is built (the persona gotcha),
  and this changes mid-conversation. A line on the turn also leaves the cached prefix
  alone.
- **Not a tool she calls.** She would have to know when to ask, and the moment it
  matters is exactly the moment she has no reason to.
- ⚠ **`text` and `display` stay exactly what he said.** This is the scaffold class that
  already leaked once — the personal beat rendered in the transcript as a sentence Danny
  had typed. It gets the same test in `sendPointed.test.ts`.
- ⚠ **The last sentence of the note is load-bearing.** Everything she writes is heard,
  so a director who opens each reply with "since you're on your phone…" is the failure
  this design is most likely to produce. If the wording does not hold, see What would
  flip this.
- **`told` is forgotten when her memory of it may be.** `/clear` builds a new session
  that knows nothing; a compaction may drop the line from the summary. Both reset
  `told` to local, so the next turn from a remote device says it again. Restating once
  is cheap; her confidently pointing him at `localhost` after a compaction is the bug.

### 4. The page says what its own controls do

`hello` gains `remote: boolean`, read from THAT connection's request. Where it is true:

- `>_` and the hand-off are labelled as opening **on the Mac** — in the tooltip and in
  the activity line the click writes.
- A `localhost` / `127.0.0.1` link (the bench, the run light) is drawn as text with the
  reason on hover, not as a link that fails.

Labelled, not disabled: starting a hand-off from the iPad to come back to at the desk
is a legitimate thing to want, and the run button starting the app is useful to her
even when he cannot open it.

This half is deterministic and needs no model to behave, which is why it is worth more
than her knowing. It is also the half that degrades cleanly: an old server sends no
flag and the page is exactly as it is today; an old page ignores the flag.

## Steps

1. **`src/vantage.ts` and its tests.** `vantageOf` over real header sets — loopback with
   and without a port, IPv6 brackets, the `ts.net` name on each served port, no `Host`.
   And the edge: said once, silent while it stands, said again after a forget, nothing
   on a senderless turn. ⚠ Capture the headers from a real tailnet request for the
   fixture; do not invent them.
2. **The turn.** `/api/turn` → `sendPointed` → the note on `forModel`; the reset on
   `clear()` and on `compact_boundary`. The scaffold test that `display` is untouched.
3. **`hello.remote` and the page labels.**
4. **Use it from the iPad for a few days** before touching anything else. The question
   to answer is whether she remarks on it.

Steps 1–2 and step 3 are independent. If only one is built, build 3.

## Set aside

- **Phone-sized as a second fact.** The page would report CAPABILITIES with the turn —
  a narrow viewport and a coarse pointer — and she would be told on the same edge.
  Not built because the cost is real and the gain is not yet shown: the transcript is
  also the record he reads later at the desk, so an answer trimmed for a glance from
  the phone is a worse record. Wide tables and long fences on a small screen are a CSS
  problem first, and that belongs with the phone's compact mode, which `desk.md`
  already names as its own future record.
- **User-agent sniffing.** iPadOS Safari says it is a Mac. If device class is ever
  needed it comes from capabilities, never the string.
- **Tablet as a category.** It differs from the desktop in nothing she would act on.
- **Style rules in the harness** ("be brief on a phone"). The harness supplies facts;
  how a director adapts is the persona's or the repo's to say.
- **Making the app reachable** — serving the run url over the tailnet so the link
  works from the phone. A different feature, and it widens what is exposed; it would
  need its own argument against `voice-plane.md`'s one-listener rule.
- **Who is asking.** `tailscale serve` can name the tailnet user. One person uses this;
  the header is not read.

## What would flip this

- **She remarks on it.** If the note makes her hedge or announce where he is, shorten
  it to the three facts with no framing; if that fails too, drop steps 1–2 and keep the
  page half, which cannot talk.
- **He uses the `ts.net` name at the Mac as a habit.** Then the `X-Forwarded-For`
  refinement stops being optional, because every turn at the desk would read as remote.
- **A second way in that is not Tailscale.** "Not loopback" would stop meaning "not at
  the Mac", and the rule needs the proxy's own evidence instead of the `Host`.
- **He asks for shorter answers on the phone, after the page's CSS has had its pass.**
  That is the signal for the second fact.
