"""Build video/ad/script.html: the product ad's script as a self-contained review page.

  runtime/voice/.venv/Scripts/python video/ad/build_script_page.py [--thumbs .demo/review/ad_page/thumbs]

Thumbnails are stills from the story film v3, the real-app captures and the Synapse look-dev, embedded as base64 so the
page opens anywhere. The questions at the top are what the director is asked to decide; "Copy my answers" puts the
choices and notes on the clipboard as plain text.
"""
from __future__ import annotations

import argparse
import base64
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

QUESTIONS = [
    ("Opening", "How should the ad open (0:00 to 0:16)?",
     ["The handover", "“Or.”", "Something else"], 0,
     "The handover uses Theo's recorded line and makes the pitch straight away. “Or.” is funnier but spends 12 s on someone else's product; I'd keep it for a 30 s social cut."),
    ("Martin's line", "Your new line: “I fix bikes. I don't do computers.”",
     ["Keep it", "Change it (write it in the note)"], 0,
     "It says who Barnaby is for, in the owner's own words, within 15 s, the way “I'm a steelworker, not an IT guy” does in OpenAI's salvage-yard ad."),
    ("Barnaby's first line", "“Good morning, Martin. Leave the computer to me. And I won't change a thing until you say so.”",
     ["Keep it", "Shorter: “Good morning, Martin. I won't change a thing until you say so.”", "Change it"], 0,
     "The second sentence is the pitch: none of the big ads shows its AI asking first, and Barnaby always does."),
    ("Title card", "The title at 0:14: “Barnaby. A butler for the software you already run.”",
     ["Keep it", "Use the film's line: “Every system deserves a butler. Even the old ones.”", "Change it"], 0,
     "The film's line stays on the end card either way."),
    ("Length", "It runs about 2:00 with all four steps. Keep them all?",
     ["Keep all four steps", "Drop Compose and give the time to Build (about 1:45)", "Drop “Any system” (about 1:54)"], 0,
     "All four show the whole product. Compose is the one a judge could most easily lose."),
    ("Build", "The centrepiece (0:58 to 1:36): plan on tracing paper, the real app's checklist ticking, a readable receipt, the Build card and “That one needs your click”, “fussy”, the report inside Theo's own app, then Priya the next morning. Does it work?",
     ["It works", "It needs changes (note below)"], 0,
     "Every line in it is already recorded."),
    ("Closing line", "Before the end card, alone on black: “He asks first.”",
     ["Keep it", "No closing line, straight to the end card", "Change it"], 0,
     "It's the one idea the ad should leave behind."),
    ("Captions", "Every line on screen as large captions, Martin in a plain sans and Barnaby in his serif with the bell?",
     ["Yes", "No, only a captions file"], 0,
     "It makes the ad work muted, which the Claude Cowork film does with no voice at all."),
]

# (time, title, thumbs, picture notes, lines); a line is (who, text, tag); tag: rec | you | eleven | super
BEATS = [
    ("0:00 to 0:16", "Hook: the handover, and what this is", ["hook_room", "hook_plan", "hook_app"],
     "Night at Theo's desk; his key lands on the keyboard. The bell wakes, and Synapse inks the shop's plan room by room "
     "as it reads Theo's code. The title block reads Drawn by Synapse CLI, from Theo's code; revision A is stamped: "
     "23 things, 6 open. Morning: Martin at the same desk, then the real app's greeting.",
     [("THEO", "I wrote it when I was fourteen, so be kind. Look after them for me.", "rec"),
      ("MARTIN", "I fix bikes. I don't do computers.", "you"),
      ("BARNABY", "Good morning, Martin. Leave the computer to me. And I won't change a thing until you say so.", "eleven"),
      ("TITLE", "Barnaby. A butler for the software you already run.", "super")]),
    ("0:16 to 0:28", "Ask", ["ask_plan", "ask_app"],
     "On the plan, Barnaby walks the rooms he may enter. In the real app, the answer appears beside tomorrow's jobs, "
     "with Anika's job flagged.",
     [("MARTIN", "Can you tell me what's due tomorrow — and are we short on anything?", "rec"),
      ("BARNABY", "Five bikes due tomorrow. Only Anika's is a problem — her brakes need two pairs of pads, and we've one left.", "rec")]),
    ("0:28 to 0:42", "Unlock", ["unlock_card", "unlock_rev", "unlock_order"],
     "The real key card: what it opens, what stays locked, and that he'll still ask each time. Martin clicks. On the "
     "plan the key turns at the back door and revision B is stamped (0.33 s). The order: 10 pairs of brake pads from "
     "Madison, £65.00.",
     [("MARTIN", "Alright, order ten from Madison, then.", "rec"),
      ("BARNABY", "Theo built the system a way to order. I'd need the key. Shall I?", "eleven"),
      ("MARTIN", "Yes.", "rec")]),
    ("0:42 to 0:58", "Compose", ["compose_walk", "compose_rev"],
     "Three bikes handed back, the same four rooms walked three times. Then the passage is drawn, and revision D is "
     "stamped: Synapse Custom mode, from the shop's own functions, 45 s. A customer's phone lights up: her bike is "
     "ready.",
     [("MARTIN", "Barnaby — Sofia's bike's done.", "rec"),
      ("MARTIN", "Kwame's.", "rec"),
      ("MARTIN", "And Jana's.", "rec"),
      ("BARNABY", "That's three bikes handed back, and the same four steps each time. Shall I make it one?", "rec"),
      ("MARTIN", "Can you?", "rec")]),
    ("0:58 to 1:36", "Build, the centrepiece", ["build_soon", "build_ticks", "build_passed", "build_card", "build_workload", "build_rev"],
     "Theo's Reports page, “coming soon!!” since 2011. The new room drawn on tracing paper; the real app's plan "
     "ticking off its steps with the real run's times; 23 checks stamped, Theo's 19 and 4 new. The real Build card; "
     "the cursor waits; the click lands on “fussy”. Theo's own app now shows the workload: Dev 31 hours of 20. "
     "On the plan, the new room with NEW and revision E.",
     [("MARTIN", "Okay, who's got too much on this week?", "rec"),
      ("BARNABY", "The system can't tell me — there's no report for it. Theo always meant to write one.", "rec"),
      ("BARNABY", "I could write it, if you like.", "rec"),
      ("MARTIN", "You can do that?", "rec"),
      ("BARNABY", "With your say-so. I'll work on a copy — nothing changes until you've seen it.", "rec"),
      ("BARNABY", "Done. It adds up each mechanic's hours, the way Theo's notes count them. It only reads, and all of Theo's checks still pass. Shall I add it?", "rec"),
      ("MARTIN", "Mm-hmm. Add it.", "rec"),
      ("BARNABY", "That one needs your click, Martin. I don't change the system on a word.", "rec"),
      ("MARTIN", "Ah… fussy.", "rec"),
      ("BARNABY", "Dev's carrying thirty-one hours against his twenty. Priya starts tomorrow — shall I give her the two wheel builds?", "rec"),
      ("MARTIN", "Good idea.", "rec")]),
    ("1:36 to 1:44", "The proof, the next morning", ["proof_priya"],
     "Tuesday. Priya's bench, her two wheel builds on the tickets.",
     [("PRIYA", "So you're why I've got two wheel builds on my first day?", "rec"),
      ("BARNABY", "Guilty.", "rec")]),
    ("1:44 to 1:50", "Any system", ["any_lisbon"],
     "Theo's own desk in Lisbon and the real connect form. One line of type changes its last words: looks after a bike "
     "shop, then a crew's notes, then a render box.",
     []),
    ("1:50 to 2:00", "End", ["end_card"],
     "Black, and one line. Then the end card: the film's line, the four steps each with its Synapse command, Built on "
     "Synapse CLI, the repo address, and the voice credit.",
     [("SUPER", "He asks first.", "super"),
      ("CARD", "Every system deserves a butler. Even the old ones.", "super")]),
]

SEGMENTS = [("Hook", 16), ("Ask", 12), ("Unlock", 14), ("Compose", 16), ("Build", 38), ("Proof", 8), ("Any system", 6), ("End", 10)]

CSS = """
:root{--paper:#f6f1e6;--paper-2:#efe7d6;--ink:#24211c;--ink-2:#5b5448;--muted:#8a8172;--hair:#ddd3bf;
--brass:#a77a2e;--brass-dk:#8a6418;--theo:#3e6e8e;--martin:#7a4b2a;--priya:#5f6f3a;--barnaby:#8a6418;
--serif:"Palatino Linotype","Book Antiqua",Palatino,Georgia,serif;--sans:"Segoe UI",system-ui,sans-serif}
*{box-sizing:border-box}
body{margin:0;background:#d9d0bd;color:var(--ink);font:16px/1.55 var(--sans)}
.page{max-width:1120px;margin:28px auto;background:var(--paper);box-shadow:0 18px 50px rgba(60,45,20,.25);border-radius:4px;padding:52px 60px 72px}
.eyebrow{font:600 12px var(--sans);letter-spacing:.18em;text-transform:uppercase;color:var(--brass);margin:0 0 10px}
h1{font:normal 50px/1.05 var(--serif);margin:0 0 10px}
h2{font:normal 30px/1.2 var(--serif);margin:48px 0 14px;padding-top:26px;border-top:1px solid var(--hair)}
.lede{font-size:18px;color:var(--ink-2);max-width:72ch}
.pill{display:inline-block;font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;background:var(--brass);color:#fff;border-radius:999px;padding:4px 11px;vertical-align:middle;margin-left:10px}
.fine{font-size:13.5px;color:var(--muted)}
/* questions */
.qs{display:grid;gap:14px;margin-top:8px}
.q{background:#fff;border:1px solid var(--hair);border-radius:12px;padding:16px 20px}
.q .n{font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brass)}
.q .ask{font:19px/1.4 var(--serif);margin:4px 0 10px}
.opts{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.opt{font:15px var(--sans);border:1px solid #cdbf9f;background:var(--paper);color:var(--ink);border-radius:999px;padding:7px 14px;cursor:pointer}
.opt.rec::after{content:"recommended";font:600 10.5px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--brass);margin-left:8px}
.opt.on{background:var(--brass-dk);border-color:var(--brass-dk);color:#fff}
.opt.on.rec::after{color:#f3dcae}
.why{font-size:14px;color:var(--ink-2);margin:0 0 8px}
textarea{width:100%;min-height:42px;font:15px var(--sans);border:1px solid var(--hair);border-radius:8px;padding:8px 10px;background:var(--paper);resize:vertical}
.copybar{display:flex;align-items:center;gap:14px;margin-top:16px}
.btn{font:600 15px var(--sans);background:var(--brass-dk);color:#fff;border:0;border-radius:999px;padding:11px 20px;cursor:pointer}
.copied{color:var(--priya);font-weight:600}
/* timeline */
.tl{display:flex;height:54px;border-radius:8px;overflow:hidden;margin:6px 0 6px;border:1px solid var(--hair)}
.tl div{display:flex;flex-direction:column;justify-content:center;padding:0 8px;font:600 13px var(--sans);color:#fff;white-space:nowrap;overflow:hidden}
.tl small{font-weight:400;opacity:.85}
/* grammar */
.grammar{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.grammar figure{margin:0}.grammar img{width:100%;border-radius:6px;border:1px solid var(--hair);display:block}
.grammar figcaption{font-size:14px;color:var(--ink-2);margin-top:6px}
.grammar b{display:block;color:var(--ink);font-size:15px}
/* beats */
.beat{margin:34px 0 0;padding-top:20px;border-top:1px dashed var(--hair)}
.beat .head{display:flex;align-items:baseline;gap:14px;margin-bottom:10px}
.beat .time{font:600 13px var(--sans);letter-spacing:.06em;color:var(--muted)}
.beat .title{font:normal 24px var(--serif)}
.thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-bottom:12px}
.thumbs img{width:100%;border-radius:6px;border:1px solid var(--hair);display:block}
.pic{color:var(--ink-2);font-size:15px;margin:0 0 12px;max-width:80ch}
.lines{display:grid;gap:6px}
.l{display:grid;grid-template-columns:96px 1fr auto;gap:12px;align-items:baseline;padding:6px 10px;border-radius:8px;background:#fffdf7}
.who{font:700 12.5px var(--sans);letter-spacing:.08em}
.w-THEO{color:var(--theo)}.w-MARTIN{color:var(--martin)}.w-PRIYA{color:var(--priya)}.w-BARNABY{color:var(--barnaby)}
.w-TITLE,.w-SUPER,.w-CARD{color:var(--muted)}
.txt{font:17px/1.45 var(--serif)}
.tag{font:600 11px var(--sans);letter-spacing:.06em;text-transform:uppercase;border-radius:999px;padding:3px 9px;white-space:nowrap}
.t-rec{background:#e8e1d0;color:var(--ink-2)}
.t-you{background:#f3dfc9;color:var(--martin)}
.t-eleven{background:#f1e4c4;color:var(--brass-dk)}
.t-super{background:#e6e6e0;color:var(--muted)}
.rec-list{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.card{background:#fff;border:1px solid var(--hair);border-radius:12px;padding:14px 18px}
.card h3{font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brass);margin:0 0 6px}
.card p{margin:0 0 6px}
.alt .l{background:#f4efe3}
@media (max-width:860px){.page{padding:30px 20px}.grammar,.rec-list{grid-template-columns:1fr 1fr}.l{grid-template-columns:70px 1fr}.l .tag{grid-column:2}}
"""

TAGS = {"rec": "Recorded", "you": "New: you record", "eleven": "New: ElevenLabs", "super": "On screen"}
SEG_COLOURS = ["#6d5a3f", "#3e6e8e", "#8a6418", "#5f6f3a", "#7a4b2a", "#8a3f6a", "#4f6d6b", "#24211c"]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--thumbs", default=str(ROOT / ".demo" / "review" / "ad_page" / "thumbs"))
    ap.add_argument("--out", default=str(ROOT / "video" / "ad" / "script.html"))
    a = ap.parse_args()
    T = Path(a.thumbs)

    def img(name: str, alt: str = "") -> str:
        b = base64.b64encode((T / f"{name}.jpg").read_bytes()).decode()
        return f'<img src="data:image/jpeg;base64,{b}" alt="{html.escape(alt or name)}" loading="lazy">'

    e = html.escape
    qs = []
    for i, (label, ask, opts, rec, why) in enumerate(QUESTIONS, 1):
        buttons = "".join(f'<button class="opt{" rec" if j == rec else ""}" data-q="{i}" data-o="{j}">{e(o)}</button>'
                          for j, o in enumerate(opts))
        qs.append(f'<div class="q" data-q="{i}" data-label="{e(label)}"><div class="n">{i}. {e(label)}</div>'
                  f'<div class="ask">{e(ask)}</div><div class="opts">{buttons}</div><p class="why">{e(why)}</p>'
                  f'<textarea placeholder="A note, if you have one" data-note="{i}"></textarea></div>')
    total = sum(s for _, s in SEGMENTS)
    tl = "".join(f'<div style="flex:{s};background:{c}">{e(n)}<small>{s} s</small></div>'
                 for (n, s), c in zip(SEGMENTS, SEG_COLOURS))
    beats = []
    for time, title, thumbs, pic, lines in BEATS:
        ls = "".join(f'<div class="l"><span class="who w-{w}">{e(w)}</span><span class="txt">{e(t)}</span>'
                     f'<span class="tag t-{g}">{TAGS[g]}</span></div>' for w, t, g in lines)
        beats.append(f'<section class="beat"><div class="head"><span class="time">{e(time)}</span>'
                     f'<span class="title">{e(title)}</span></div><div class="thumbs">{"".join(img(t) for t in thumbs)}</div>'
                     f'<p class="pic">{e(pic)}</p><div class="lines">{ls}</div></section>')
    questions_js = json.dumps([[label, opts] for label, _, opts, _, _ in QUESTIONS])
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Barnaby: the product ad, script draft 1</title><style>{CSS}</style></head>
<body><main class="page">
<p class="eyebrow">Barnaby, the product ad</p>
<h1>Script, draft 1 <span class="pill">for your review</span></h1>
<p class="lede">Two minutes that sell Barnaby. Same shop, same people and the same voice as the story film, but this one
demonstrates: every exchange moves from the room, to Barnaby's plan, to the real app, and where it can, lands in the
real world. Almost every line is already recorded.</p>

<h2>What I need from you</h2>
<p class="fine">Eight decisions. My recommendation is pre-selected on each; change any you disagree with, add a note
where you want something different, then press Copy my answers and paste them into the chat.</p>
<div class="qs">{"".join(qs)}</div>
<div class="q" style="margin-top:14px"><div class="n">Anything else</div><textarea data-note="general" placeholder="Anything about the script as a whole"></textarea></div>
<div class="copybar"><button class="btn" id="copy">Copy my answers</button><span id="copied" class="copied" hidden>Copied. Paste it into the chat.</span></div>

<h2>At a glance</h2>
<div class="tl">{tl}</div>
<p class="fine">About {total} s. Build gets the most time on purpose: it's the claim nobody else can show.</p>

<h2>How every exchange is shot</h2>
<div class="grammar">
<figure>{img("hook_room")}<figcaption><b>1. The room</b>Martin asks, and his words appear as large captions.</figcaption></figure>
<figure>{img("ask_plan")}<figcaption><b>2. Barnaby's plan</b>His thinking: the rooms he walks, the doors he needs keys for. It stands in for the wait, so there's never a spinner.</figcaption></figure>
<figure>{img("ask_app")}<figcaption><b>3. The real app</b>The result, beside the request, long enough to read.</figcaption></figure>
<figure>{img("proof_priya")}<figcaption><b>4. The real world</b>Where it can, the proof lands with the product out of frame.</figcaption></figure>
</div>
<p class="fine">Synapse is named on the plan, never in dialogue: each step stamps a revision row in the plan's title
block, drawn by Synapse CLI, with the command and the time it took.</p>

<h2>The script</h2>
{"".join(beats)}

<h2>What gets recorded</h2>
<div class="rec-list">
<div class="card"><h3>You, as Martin</h3><p>“I fix bikes. I don't do computers.”</p><p class="fine">Plus the story film's line 55, “And when you're in Lisbon… who looks after all this, then?”</p></div>
<div class="card"><h3>Barnaby, ElevenLabs</h3><p>Two lines, 167 characters: the greeting and the Unlock line.</p></div>
<div class="card"><h3>Theo and Priya</h3><p>Nothing new. Their recorded takes are reused.</p></div>
</div>

<h2>The alternative opening: “Or.”</h2>
<div class="lines alt">
<div class="l"><span class="who w-SUPER">AI</span><span class="txt">Great question! I've updated your stock system, moved your database to the cloud, and emailed all your customers.</span><span class="tag t-eleven">New: ElevenLabs</span></div>
<div class="l"><span class="who w-MARTIN">MARTIN</span><span class="txt">…What?</span><span class="tag t-you">New: you record</span></div>
<div class="l"><span class="who w-SUPER">BLACK</span><span class="txt">One second of silence.</span><span class="tag t-super">On screen</span></div>
<div class="l"><span class="who w-BARNABY">BARNABY</span><span class="txt">Good morning, Martin. I won't change a thing until you say so.</span><span class="tag t-eleven">New: ElevenLabs</span></div>
</div>
<p class="fine">Modelled on Claude's Super Bowl spot, which defined its product by what it refuses to do.</p>

<h2>Not for this review</h2>
<p>The look (it reuses the story film's world, the real app and the plan), the music and sound, and exact timings.
Those come at the next gate, a rough cut you can watch.</p>
<p class="fine">Built from <code>video/ad/build_script_page.py</code>; the script text is <code>video/ad/SCRIPT.md</code>.</p>
</main>
<script>
const Q = {questions_js};
const pick = {{}};
document.querySelectorAll('.q[data-q]').forEach(q => {{
  const rec = q.querySelector('.opt.rec'); if (rec) {{ rec.classList.add('on'); pick[q.dataset.q] = +rec.dataset.o; }}
}});
document.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {{
  b.parentNode.querySelectorAll('.opt').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); pick[b.dataset.q] = +b.dataset.o;
}}));
document.getElementById('copy').addEventListener('click', async () => {{
  const out = ['Ad script, draft 1: my answers'];
  Q.forEach(([label, opts], i) => {{
    const n = i + 1, note = document.querySelector(`[data-note="${{n}}"]`).value.trim();
    out.push(`${{n}}. ${{label}}: ${{opts[pick[n]]}}` + (note ? `\\n   Note: ${{note}}` : ''));
  }});
  const g = document.querySelector('[data-note="general"]').value.trim();
  if (g) out.push(`Anything else: ${{g}}`);
  const text = out.join('\\n');
  try {{ await navigator.clipboard.writeText(text); }} catch (e) {{
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }}
  document.getElementById('copied').hidden = false;
}});
</script>
</body></html>
"""
    assert "·" not in page, "no middle dots"
    Path(a.out).write_bytes(page.encode("utf-8"))
    print(f"{a.out}: {len(page)//1024} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
