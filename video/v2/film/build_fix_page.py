"""Build the v4 fix-plan review page (video/v2/film/v4_plan.html): the decisions the director still owns, the
film's new rules, and what changes scene by scene, with stills from the six brainstorm agents' scratch.

Run: runtime/voice/.venv/Scripts/python video/v2/film/build_fix_page.py
"""
from __future__ import annotations

import base64
import html
import io
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
FIX = ROOT / ".demo" / "review" / "v3_fix"
OUT = ROOT / "video" / "v2" / "film" / "v4_plan.html"

QUESTIONS = [
    ("Theo's app on Thursday",
     "Theo opens Barnaby for the first time. Which way does his app look, and how does he leave it for Martin?",
     ["Dark and full-screen; after \"Noted.\" he docks it beside the back office and switches it to light",
      "Light and full-screen throughout", "Light, already in its small window"], 0,
     "Dark is his setting as a developer, and its charcoal and brass lead straight into his hologram. Switching it to "
     "light and docking it is his last act of the handover, and it shows the product has both themes without a word."),
    ("Martin's app from Monday",
     "Where does Barnaby live on Martin's old PC?",
     ["A small window beside Theo's system, opened from the taskbar", "Full-screen over Theo's system"], 0,
     "Side by side, every app shot can be placed, and cause and effect share a frame: the order lands in his window "
     "while Theo's Purchase Orders page changes next to it."),
    ("Compose's shortcut card",
     "Where does \"Hand back a bike in one step?\" appear, and where does Martin click it?",
     ["On Martin's plan, pinned at the counter", "In the real app"], 0,
     "Your 26 Nov call was that order, compose and reassign stay under the hood on the plan. The real app still "
     "appears for the greeting, the first key, the Build and Priya."),
    ("Lisbon",
     "Theo connects two more systems. What do we see?",
     ["His hologram holds both: the crew's memory, then the render box assembling beside it",
      "Keep the separate render-box monitor shot"], 0,
     "One world, Barnaby moving inside it, the same language as Thursday. It also removes the caption printed across "
     "his screen; the staging note moves to the end card's small print."),
    ("The end card",
     "What does the last card carry?",
     ["Two beats, about 9 s: the four verbs with Synapse's real times, then what Synapse is and what changed at the "
      "shop. No revision plate", "Keep a short version of the shop's record"], 0,
     "The plate carried the \"REV\" letters you didn't understand, at 14 to 20 px. The new line \"At the shop: Thursday, "
     "6 of 23 things. By Tuesday, 11 of 24 and one shortcut.\" says the same thing in the app's own words."),
    ("Runtime",
     "The fixes add about 9.5 s (5:05 to about 5:14). Accept it?",
     ["Yes, the time buys clarity", "No, hold 5:05 and trim elsewhere"], 0,
     "Most of it is the click that opens Barnaby, the empty page and the connect (+3.0 s), the honest Compose "
     "time-lapse (+3.0 s) and the lull before the lights (+1.4 s net). The key drop is gone."),
    ("Two times on screen",
     "The taskbar clock is now visible in more shots, so two canon times would show a jump.",
     ["Move the order to 08:56 and the workload question to 16:14", "Keep 09:04 and 16:08"], 0,
     "The order is now one continuous beat from 08:55; the real build takes 1:08, so asking at 16:14 lands the click at "
     "16:16 as before."),
    ("The app's history of every yes",
     "Add a Changes list to the real app: every key, shortcut and built piece, with its time and who said yes?",
     ["Yes, and make it match the film's record", "Not now"], 0,
     "It's the same reassurance the plan gives Martin, in the product: nothing changed without a yes, and here is each "
     "one. Small change to an existing panel."),
]

RULES = [
    ("Nothing appears without a cause", "a click, a voice holding Space, or the app's own reply. Barnaby is opened "
     "by a double-click on Thursday and from the taskbar after that."),
    ("Establish, then move", "every screen arrives whole, holds, then at most one slow move to a framing that still "
     "shows where you are. Never a cut into a detail, never corner to corner."),
    ("Never blown up", "the app is captured at three times its size, so even the tightest framing is sharp, and it "
     "always sits inside its window."),
    ("The cursor is always somewhere", "it moves at human speed, rests where it was left, and never vanishes."),
    ("Live, not stills", "timers count, the thinking line changes, the listening bars move. Recorded frame by frame "
     "from the real app."),
    ("Time is honest", "a number never jumps on screen. Long waits pass across a cut, or the clock visibly runs fast "
     "and lands on the real figure."),
    ("One state everywhere", "the 3D monitor and the 2D screen show exactly the same thing at the same moment."),
    ("Each person's own world", "Theo sees the hologram and command lines; Martin sees his floor plan in plain words; "
     "Priya her bench. A world opens out of the thing on screen that causes it and closes back into it."),
    ("A change is read where it happens", "Synapse's pen draws the change on the plan and signs it with Martin's yes, "
     "then it files into the record at the top. No pans to a corner."),
    ("Show, don't tell", "repetition is shown by doing it three times; the asking-first is shown by every card."),
]

SCENES = [
    ("0:00 to 1:12", "The handover", ["empty_dark"],
     "Scene 1 is re-staged by sound alone: Martin walks in, sits, hunts for the tab and calls over his shoulder; Theo "
     "answers from across the room while packing his box. Then Theo double-clicks a Barnaby icon, the empty page fills "
     "the screen (in his dark theme), he connects the shop's back office, and his hologram builds the shop from his "
     "code. Barnaby's survey plays in the hologram (the six rooms he may read light up one by one), and the world "
     "closes back into the same window, now connected. After \"Noted.\" he docks it for Martin and switches it to "
     "light. The key drop is gone. The bits you praised are untouched."),
    ("1:12 to 1:54", "Monday: Ask and Unlock", ["side_by_side"],
     "Martin clicks the bell on his taskbar; the window opens beside Theo's system. Listening bars while he talks, a "
     "live thinking line, the answer. His plan opens out of the thinking line. The key card arrives in the window, "
     "seen whole; he clicks it on \"Go right ahead.\"; the key turns at the back door and Synapse signs the change in "
     "place. The order lands in Theo's Purchase Orders page beside Barnaby's receipt."),
    ("1:54 to 2:30", "Four steps and Compose", ["plan_unlock"],
     "Each of the three hand-backs leaves something behind (a text bubble at the counter phone, a READY ticket on the "
     "job rail), and the trail darkens into a worn path, so the viewer counts the repetition before Barnaby names it. "
     "On \"Can you?\" the cursor clicks the shortcut. Synapse's pen pulls the worn loop taut into one passage while the "
     "timer runs visibly fast to the real 45 s. Tom's bike then goes down the passage in one move."),
    ("2:30 to 3:38", "The Build", [],
     "A lull: the empty desk in the afternoon light dissolves to dusk on the same locked camera, the workshop sounds "
     "behind, then the chair creaks and the lamp goes on. Barnaby's window is on screen in every shot, 2D and 3D alike. "
     "The live build plan runs in his window (19 of 19 of Theo's checks first), his plan shows the room pencilled on "
     "tracing paper inside Theo's own dashed outline, then back in the window 23 of 23 pass and it waits for Martin. "
     "The click on \"fussy\"; Theo's page gets its Workload tab; the room goes to ink. The chair into Tuesday is back to "
     "v2."),
    ("3:38 to 5:14", "Priya, Lisbon, goodnight", ["lisbon_dark"],
     "Priya talks to his window, clicks What he can do in the pause after \"Fair.\", and his answer opens her bench. "
     "In Lisbon Theo's app is dark; he clicks Connect a system, and his hologram builds the crew's memory, strikes "
     "\"sir\" and writes \"Theo\", then assembles the render box beside it. The screens now sleep after each goodnight, "
     "not before. The end card loses the plate."),
]


def still(rel: str, width: int = 1200) -> str:
    im = Image.open(FIX / rel).convert("RGB")
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=84)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


STILLS = {
    "empty_dark": ("handover/shots/10_dark_empty_panel_closed.png", "Thursday: the real empty page Theo opens, dark"),
    "side_by_side": ("screen_grammar/ld_po_side.png",
                     "Monday: his window beside Theo's system, the order and the receipt in one frame (mock; the "
                     "title bar becomes opaque and the taskbar gets the bell)"),
    "plan_unlock": ("plan_page/mock_unlock.png",
                    "Martin's page, redesigned: the plan fills the sheet; the band on top says whose shop, who drew "
                    "it, what he can use and every change with its yes (mock)"),
    "lisbon_dark": ("ending/cap/dark_compact_welcome.png", "Lisbon: Theo's own app in his dark theme"),
}

CSS = """
:root{--paper:#f6f1e6;--ink:#24211c;--ink-2:#5b5448;--muted:#8a8172;--hair:#ddd3bf;--brass:#a77a2e;--brass-dk:#8a6418;
--ok:#5f6f3a;--serif:"Palatino Linotype","Book Antiqua",Palatino,Georgia,serif;--sans:"Segoe UI",system-ui,sans-serif}
*{box-sizing:border-box}
body{margin:0;background:#d9d0bd;color:var(--ink);font:16px/1.55 var(--sans)}
.page{max-width:1120px;margin:28px auto;background:var(--paper);box-shadow:0 18px 50px rgba(60,45,20,.25);border-radius:4px;padding:52px 60px 72px}
.eyebrow{font:600 12px var(--sans);letter-spacing:.18em;text-transform:uppercase;color:var(--brass);margin:0 0 10px}
h1{font:normal 48px/1.05 var(--serif);margin:0 0 12px}
h2{font:normal 30px/1.2 var(--serif);margin:48px 0 14px;padding-top:26px;border-top:1px solid var(--hair)}
.lede{font-size:18px;color:var(--ink-2);max-width:72ch}
.fine{font-size:13.5px;color:var(--muted)}
.qs{display:grid;gap:14px;margin-top:8px}
.q{background:#fff;border:1px solid var(--hair);border-radius:12px;padding:16px 20px}
.q .n{font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brass)}
.q .ask{font:19px/1.4 var(--serif);margin:4px 0 10px}
.opts{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.opt{font:15px var(--sans);text-align:left;border:1px solid #cdbf9f;background:var(--paper);color:var(--ink);border-radius:18px;padding:7px 14px;cursor:pointer}
.opt.rec::after{content:"recommended";font:600 10.5px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--brass);margin-left:8px}
.opt.on{background:var(--brass-dk);border-color:var(--brass-dk);color:#fff}.opt.on.rec::after{color:#f3dcae}
.why{font-size:14px;color:var(--ink-2);margin:0 0 8px}
textarea{width:100%;min-height:42px;font:15px var(--sans);border:1px solid var(--hair);border-radius:8px;padding:8px 10px;background:var(--paper);resize:vertical}
.copybar{display:flex;align-items:center;gap:14px;margin-top:16px}
.btn{font:600 15px var(--sans);background:var(--brass-dk);color:#fff;border:0;border-radius:999px;padding:11px 20px;cursor:pointer}
.copied{color:var(--ok);font-weight:600}
.rules{display:grid;grid-template-columns:1fr 1fr;gap:10px 28px;padding:0;margin:0;list-style:none;counter-reset:r}
.rules li{counter-increment:r;padding-left:34px;position:relative}
.rules li::before{content:counter(r);position:absolute;left:0;top:1px;width:24px;height:24px;border-radius:50%;background:var(--brass);color:#fff;font:600 13px/24px var(--sans);text-align:center}
.rules b{display:block}
.scene{margin:30px 0 0;padding-top:18px;border-top:1px dashed var(--hair)}
.scene .head{display:flex;align-items:baseline;gap:14px;margin-bottom:8px}
.scene .time{font:600 13px var(--sans);letter-spacing:.06em;color:var(--muted)}
.scene .title{font:normal 24px var(--serif)}
.scene p{max-width:80ch;color:var(--ink-2);margin:0 0 12px}
figure{margin:0 0 6px}figure img{width:100%;border-radius:6px;border:1px solid var(--hair);display:block}
figcaption{font-size:13.5px;color:var(--muted);margin-top:6px}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.card{background:#fff;border:1px solid var(--hair);border-radius:12px;padding:14px 18px}
.card h3{font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brass);margin:0 0 6px}
.card p{margin:0 0 6px}
@media (max-width:860px){.page{padding:30px 20px}.rules,.cards{grid-template-columns:1fr}}
"""


def main() -> int:
    e = html.escape
    qs = []
    for i, (label, ask, opts, rec, why) in enumerate(QUESTIONS, 1):
        buttons = "".join(f'<button class="opt{" rec" if j == rec else ""}" data-q="{i}" data-o="{j}">{e(o)}</button>'
                          for j, o in enumerate(opts))
        qs.append(f'<div class="q" data-q="{i}"><div class="n">{i}. {e(label)}</div><div class="ask">{e(ask)}</div>'
                  f'<div class="opts">{buttons}</div><p class="why">{e(why)}</p>'
                  f'<textarea placeholder="A note, if you have one" data-note="{i}"></textarea></div>')
    rules = "".join(f"<li><b>{e(h)}</b>{e(t)}</li>" for h, t in RULES)
    scenes = []
    for time, title, keys, text in SCENES:
        figs = "".join(f'<figure><img src="{still(STILLS[k][0])}" alt="{e(STILLS[k][1])}"><figcaption>{e(STILLS[k][1])}'
                       f"</figcaption></figure>" for k in keys)
        scenes.append(f'<section class="scene"><div class="head"><span class="time">{e(time)}</span>'
                      f'<span class="title">{e(title)}</span></div><p>{e(text)}</p>{figs}</section>')
    qjs = json.dumps([[label, opts] for label, _, opts, _, _ in QUESTIONS])
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Barnaby, the story film: the v4 fix plan</title><style>{CSS}</style></head>
<body><main class="page">
<p class="eyebrow">Barnaby, the story film</p>
<h1>The v4 fix plan</h1>
<p class="lede">Six agents each took one part of your review and thought it through on their own. They found the same
root cause everywhere: screens were shown, not used. Windows appeared with nothing clicked, captures were blown up
and cropped until you couldn't place them, stills stood in for a working app, and Martin's world turned up inside
Theo's scene. The plan below fixes the cause, not just the moments you named, including the stretch after 2:45 you
didn't get to.</p>

<h2>What I need from you</h2>
<p class="fine">Eight decisions. My recommendation is pre-selected and the build is already going ahead on it, so
only change what you disagree with. Press Copy my answers and paste them into the chat.</p>
<div class="qs">{"".join(qs)}</div>
<div class="q" style="margin-top:14px"><div class="n">Anything else</div><textarea data-note="general" placeholder="Anything about the plan as a whole"></textarea></div>
<div class="copybar"><button class="btn" id="copy">Copy my answers</button><span id="copied" class="copied" hidden>Copied. Paste it into the chat.</span></div>

<h2>The film's new rules</h2>
<p class="fine">Every shot in v4 follows these; they are written for the agents building it.</p>
<ol class="rules">{rules}</ol>

<h2>Scene by scene</h2>
{"".join(scenes)}

<h2>What you'd record</h2>
<div class="cards">
<div class="card"><h3>Line 55, as planned</h3><p>“And when you're in Lisbon… who looks after all this, then?”</p>
<p class="fine">Now performed from the doorway as he walks in: quiet, looking at the room, not at Theo.</p></div>
<div class="card"><h3>Optional, while you're at it</h3><p>A few seconds of Martin sitting down: a breath out and a
quiet “Right.”</p><p class="fine">A fallback for the lull before the lamp, only used if the chair creak alone doesn't
read.</p></div>
</div>
<p class="fine">No other new lines for anyone. The ad's two lines are separate.</p>

<h2>What's being built now</h2>
<p>The new timing and sound; the app fixes and frame-by-frame captures; the old PC's icon, taskbar and window
opening; Martin's redesigned plan page; Theo's building hologram and Priya's bench; and the film engine features
(the cursor, live app tracks, the 3D monitor showing the same screen). After those, the scenes are rebuilt and I
render v4 and check every moment you flagged before sending it.</p>
<p class="fine">Built from <code>video/v2/film/build_fix_page.py</code>. The full plan for the agents is
<code>.demo/review/v3_fix/FIX_PLAN.md</code>; the six proposals are beside it.</p>
</main>
<script>
const Q = {qjs};
const pick = {{}};
document.querySelectorAll('.q[data-q]').forEach(q => {{
  const rec = q.querySelector('.opt.rec'); if (rec) {{ rec.classList.add('on'); pick[q.dataset.q] = +rec.dataset.o; }}
}});
document.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {{
  b.parentNode.querySelectorAll('.opt').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); pick[b.dataset.q] = +b.dataset.o;
}}));
document.getElementById('copy').addEventListener('click', async () => {{
  const out = ['Story film v4 fix plan: my answers'];
  Q.forEach(([label, opts], i) => {{
    const n = i + 1, note = document.querySelector(`[data-note="${{n}}"]`).value.trim();
    out.push(`${{n}}. ${{label}}: ${{opts[pick[n]]}}` + (note ? `\\n   Note: ${{note}}` : ''));
  }});
  const g = document.querySelector('[data-note="general"]').value.trim();
  if (g) out.push(`Anything else: ${{g}}`);
  const text = out.join('\\n');
  try {{ await navigator.clipboard.writeText(text); }} catch (err) {{
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }}
  document.getElementById('copied').hidden = false;
}});
</script>
</body></html>
"""
    assert "·" not in page, "no middle dots"
    OUT.write_bytes(page.encode("utf-8"))
    print(f"{OUT}: {len(page) // 1024} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
