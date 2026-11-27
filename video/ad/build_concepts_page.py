"""Build video/ad/concepts.html: the three product-ad concepts side by side, for the director to pick one.

  runtime/voice/.venv/Scripts/python video/ad/build_concepts_page.py

Rough cut 1 (the story film compressed) was rejected: "Lacks any sense of story or pacing altogether ... give this its
own style and own design, look at the analysis we did on the famous ads". Three agents each developed one direction on
their own from .demo/review/ad/CONCEPT_BRIEF.md; their full pitches are in .demo/review/ad/concepts/<dir>/PITCH.md and
their style frames beside them. The frames are embedded as base64 so the page opens anywhere. "Copy my answers" puts
the pick and the notes on the clipboard as plain text.
"""
from __future__ import annotations

import base64
import html
import io
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CON = ROOT / ".demo" / "review" / "ad" / "concepts"
OUT = ROOT / "video" / "ad" / "concepts.html"


def still(rel: str, width: int = 1280) -> str:
    im = Image.open(CON / rel).convert("RGB")
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=82)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


# Each concept: key, letter, name, tagline (the style in a phrase), length, logline, frames [(file, caption)],
# plays [(time, beat)], sells [str], look [str], record str, build str, risks [str]
CONCEPTS = [
    {
        "key": "a", "letter": "A", "name": "The Stop",
        "tag": "The product is the set",
        "length": "About 1:55 (a 60 s cut inside it)",
        "logline": "One Monday in a bike shop, told entirely through the software that runs it. Nobody is seen: "
                   "people are heard, and their words arrive in the app as they speak. A man who doesn't do computers "
                   "asks for help four times, and four times Barnaby asks him first. Every time he asks, the film "
                   "itself stops: the picture letterboxes, the music cuts out, and only the pointer moves until the "
                   "click.",
        "frames": [
            ("a-interface/1_the_old_house.png", "The open: Theo's real 2009 Reports page up close, with Martin's "
                                                "Lisbon line"),
            ("a-interface/2_voice_becomes_type.png", "Voice becomes type: Theo's handover under Earlier "
                                                     "conversations, Martin's words arriving as he speaks"),
            ("a-interface/3_the_stop.png", "The Stop: every ask letterboxes the frame, the music cuts, only the "
                                           "pointer moves"),
            ("a-interface/4_request_and_result.png", "Request and result in one frame: his question pinned over "
                                                     "Dev's 31 hours"),
        ],
        "plays": [
            ("0:00", "Cold open: Theo's 2009 Reports page, \"coming soon!!\"; Martin's Lisbon line; Theo hands the "
                     "shop to Barnaby at night, in dark mode"),
            ("0:11", "Monday: the theme switch turns night into day. \"I fix bikes. I don't do computers.\" Title at "
                     "0:17"),
            ("0:19", "Ask: five bikes due, Anika's brakes a pair of pads short"),
            ("0:27", "Unlock: Stop 1, the key by click; the order by a spoken yes"),
            ("0:40", "Compose: a montage of three hand-backs, Stop 2, then one step; Tom's phone lights in a café"),
            ("0:59", "Build, the turn: \"You can do that?\" The plan ticks; Stop 3 holds 9 s: \"Mm-hmm. Add it.\" "
                     "\"That one needs your click, Martin.\" \"Ah... fussy.\""),
            ("1:32", "The result pinned under the question: Dev 31 h of 20; Priya gets the two wheel builds"),
            ("1:41", "Tuesday: Priya's line, \"Guilty.\""),
            ("1:46", "Pull back to the whole window for the first time: every change since Thursday, each one "
                     "\"your click\". End card in silence"),
        ],
        "sells": [
            "The product fills the frame for about 84% of the runtime, as in Google's \"New Home\" and Claude's "
            "\"Introducing Cowork\": nobody knows Barnaby yet, so he has to be demonstrated.",
            "Asking first is the editing, never a line: the Stops escalate (2.7 s, 2.5 s, then 9 s for the Build), "
            "so the one Martin tries to skip is the one that holds longest (pattern 2).",
            "Every plant is real: Theo's own pages say \"Reports (coming soon!!)\" and \"TODO (Theo, 2012): show how "
            "busy everyone is this week\", and the Build pays them off.",
        ],
        "look": [
            "The app in its own palette: ivory, ink, one brass thing per frame. Night is its real dark mode; Theo's "
            "2009 web blue only for the past. No desk, monitor or desktop: the interface is cropped edge to edge.",
            "Three scales (the whole window once, a card, a single word up to 7x), vector-sharp; the camera moves "
            "only for an arrival, the pointer or a tick. No music under talk, silence on every ask; the shop exists "
            "only in sound.",
        ],
        "record": "Nothing required: every line is already recorded. Optionally, two Barnaby re-takes (ElevenLabs).",
        "build": "About 1.5 days with three agents.",
        "risks": [
            "Done loosely, it reads as a zoomed screen recording.",
            "It looks related to Claude's Cowork ad (our app is modelled on Claude's), so the letterbox and the "
            "voices have to carry its identity.",
            "Its story is the film's, in the film's order: handover, four steps, Priya.",
            "With no faces, the feeling rides on Martin's voice alone.",
        ],
    },
    {
        "key": "b", "letter": "B", "name": "Shall I?", "recommended": True,
        "tag": "Defined by what he won't do",
        "length": "About 1:58 (trims to 1:50)",
        "logline": "A made-up, generic AI assistant hears Martin's one question and goes ahead: four hundred brake pads "
                   "ordered, all twenty-nine customers texted, Theo's 2009 system rebuilt into an empty dashboard. Hard "
                   "stop. \"...I only asked what's due tomorrow.\" Rewind. The same question, and Barnaby answers that "
                   "and nothing more, then asks before every step past it. By the end Martin trusts him enough to test "
                   "him: \"Order four hundred brake pads.\" \"Four hundred, Martin?\" \"...Just checking.\"",
        "frames": [
            ("b-refusal/frame_1_went_ahead.png", "Act 1, the made-up assistant: too close, tilted, shouting, a "
                                                 "violet widget bolted onto Theo's page"),
            ("b-refusal/frame_2_needs_your_click.png", "Act 2, the real app full frame: Martin waves the Build "
                                                       "through by voice, Barnaby still wants the click"),
            ("b-refusal/frame_3_just_checking.png", "The ending: the four hundred come back as a question, and "
                                                    "Martin says Not now"),
        ],
        "plays": [
            ("0:00", "Went ahead: three escalations in 14 s, a hard stop, 1.3 s of silence, Martin's deadpan, the "
                     "rewind"),
            ("0:19", "The turn: cold violet cuts to the app's ivory on one brass bell; the title"),
            ("0:23", "Ask: the audience braces for \"I went ahead\" and nothing happens. \"...That's it?\" \"That's "
                     "all you asked.\""),
            ("0:39", "Unlock: the key card; the first yes is Martin's, \"Go right ahead.\" Theo's Purchase Orders "
                     "gets one row"),
            ("0:55", "Compose: act 1's tempo comes back, but every fast card is a question answered; one phone "
                     "lights in a café, not twenty-nine"),
            ("1:15", "Build: Martin waves it through by voice; Barnaby still wants a click. \"Ah... fussy.\" The "
                     "report inside Theo's own app"),
            ("1:45", "The callback: \"Order four hundred brake pads.\" \"Four hundred, Martin?\" Not now. "
                     "\"...Just checking.\""),
            ("1:53", "End card, opening in silence"),
        ],
        "sells": [
            "Asking first is the plot, not a claim. None of the market leaders we studied shows its AI asking; "
            "here, by the time Barnaby asks, the audience wants the question (study pattern 2).",
            "Act 1 plants three disasters and act 2 pays each off with its opposite: 400 pads become 10 on a card, "
            "29 phones become Tom's one, \"rebuilt your system\" becomes one page inside Theo's (pattern 4).",
            "The thesis is never said: the made-up AI says \"I went ahead\", the human says \"Go right ahead\".",
        ],
        "look": [
            "Two worlds. Act 1, the feed: white and a flat generic violet, tilted and too close, crash zooms, shouted "
            "captions, 0.6 to 1.3 s shots, pings over a relentless upbeat bed.",
            "Act 2, the counter: the real app full frame in its own ivory, level and centred, slow pushes, 2.5 to 5 s "
            "shots; no music under talk, short phrases only after each yes, true silences before every turn.",
        ],
        "record": "Martin: 4 short new lines. Barnaby: 2 (ElevenLabs). The made-up assistant: 4 lines in a different, "
                  "credited voice.",
        "build": "About 2 days in three lanes.",
        "risks": [
            "Act 1 is hasty on purpose; it only works if act 2 gives every beat its time.",
            "The made-up assistant must stay generic: no real product's shape, colour or voice.",
            "\"Four hundred, Martin?\" is staged unless we get it from the app live (the end card says so).",
            "Barnaby is named at 0:20, just past the study's 15 s (Martin names the problem at 0:15).",
        ],
    },
    {
        "key": "c", "letter": "C", "name": "Whoever looks after it next",
        "tag": "Grey Monday, brass Barnaby, colour on yes",
        "length": "1:40 (cap 1:45)",
        "logline": "Monday, 08:52. Martin shouts \"Theo! What's due tomorrow?\" at an empty chair. Theo wrote the "
                   "shop's system at fourteen and he's in Lisbon now; Priya starts tomorrow. All he left is a README, "
                   "five habits typed \"for whoever looks after it next\". Over one grey day Barnaby works down the "
                   "list, and the film stops dead every time he asks. The one time Martin tries to skip the ask, "
                   "Barnaby won't. Martin clicks, and colour comes back into the world.",
        "frames": [
            ("c-story/sf1_readme_monday.png", "Theo's README, struck one line per ability; Martin's words as big "
                                              "type in the shot's empty space (a draft: the README's lines will "
                                              "match the script)"),
            ("c-story/sf2_the_ask.png", "Every ask: the world cuts to black, the clock stops, only the card and "
                                        "the pointer"),
            ("c-story/sf3_yes_in_colour.png", "After the click: the room stays grey, and only what the yes changed "
                                              "comes back in colour"),
        ],
        "plays": [
            ("0:00", "Hook: the empty chair, Theo's last day, the README, \"I fix bikes. Theo did the computer.\" "
                     "The brass bell is the first colour; title at 0:12"),
            ("0:14", "Ask: what's due and what's short, beside Theo's Jobs tab; a README line struck"),
            ("0:24", "Unlock: the red binder of logins against the key card on black; order no. 3 turns to colour "
                     "in Theo's list"),
            ("0:37", "Compose: three hand-backs, each faster, then one step; Tom's phone lights in colour in a "
                     "grey café"),
            ("0:51", "Build: a 3 s burst of the plan's real ticks, then the turn: \"Mm-hmm. Add it.\" \"That one "
                     "needs your click, Martin.\" 1.4 s of silence, \"fussy\", the click, colour"),
            ("1:27", "Tuesday in full colour: Priya's line, \"Guilty.\", the README with four lines struck and "
                     "\"Look after him. - T\""),
            ("1:35", "End card in silence"),
        ],
        "sells": [
            "Each ability retires one of Theo's habits, so the product's four steps are the story's four beats "
            "(pattern 7, like the Underdogs ad).",
            "Asking first is built into the edit, not said: every ask cuts to black and stops the clock, so by the "
            "Build the audience knows the rule and feels it hold (pattern 2).",
            "Colour returns only where a yes changed something: consent you can see.",
        ],
        "look": [
            "Hard silver monochrome; brass belongs to Barnaby alone; a yes brings colour back to exactly what it "
            "changed. Tuesday is in full colour.",
            "Static, flat-on, macro, centred: no camera moves. About 58 shots averaging 1.7 s, asks held 3 to 5 s. "
            "A bicycle freewheel is the clock (it stops dead on every ask); plucked, tuned spokes are the score.",
        ],
        "record": "Martin: 4 short new lines (and an optional fifth). Barnaby: 1 (ElevenLabs). Everything else is "
                  "already recorded.",
        "build": "About 1.5 days with three agents.",
        "risks": [
            "Monochrome could feel bleak or arty; the humour and the app keep about half of it in colour.",
            "Colour-on-yes is a gimmick unless the rule is strict (fallback: grey Monday, colour Tuesday).",
            "The README has to read on a phone.",
            "The spoke score could sound like a toy; a 20 s test comes first.",
        ],
    },
]

# the comparison grid: label, then a value per concept (A, B, C)
COMPARE = [
    ("Length", ["About 1:55", "About 1:58", "1:40"]),
    ("The story", ["Theo's handover, then Martin's Monday, told only through the app",
                   "A made-up assistant goes ahead; rewind; Barnaby asks",
                   "Theo's gone; Barnaby works down his README"]),
    ("Where asking first lives", ["The frame: every ask letterboxes the picture and stops the music",
                                  "The whole plot, and the last joke", "The edit: every ask cuts to black and stops the clock"]),
    ("The look", ["The real app as the set, cropped edge to edge, huge type",
                  "A garish feed, then the app's own ivory", "Grey world, brass Barnaby, colour on yes"]),
    ("People on screen", ["None: voices only", "None: voices only", "None: the shop's objects, in grey"]),
    ("New lines", ["None", "Martin 4, Barnaby 2, a new voice 4", "Martin 4 or 5, Barnaby 1"]),
    ("Build", ["About 1.5 days", "About 2 days", "About 1.5 days"]),
]

RECOMMEND = (
    "<p><b>B, \"Shall I?\"</b> It's the only one of the three with a real turn and a payoff you'll remember. The "
    "first 19 seconds show what people fear an AI will do, so by the time Barnaby asks, the audience wants him to. The "
    "last line is a joke built on that fear: \"Four hundred, Martin?\" \"...Just checking.\" And its second act does "
    "what A does best: the real app, full frame, in its own ivory.</p>"
    "<p><b>C is a close second.</b> It has the most heart and the boldest look, and colour coming back only where a "
    "yes changed something is the best single visual idea of the three. But it's the hardest to execute well (a "
    "monochrome grade with colour masks on nearly every shot), and it keeps the film's world, so it's the easiest of "
    "the three to read as the film again.</p>"
    "<p><b>Why not A.</b> It's the cleanest and needs no new recordings, but its story is the film's story in the "
    "film's order (handover, four steps, Priya), which is what rough cut 1 was. Its letterbox Stop is a strong device, "
    "though: B could borrow it for its asks, if you like it.</p>"
    "<p class=\"fine\">Worth knowing: B is the \"Or.\" cold open from script draft 1 grown into the whole ad. I "
    "recommended against it then because it spent 12 s on someone else's product and dropped Theo's "
    "handover. Here it still drops the handover, but it's the spine: every beat after it answers it.</p>"
)

CSS = """
:root{--paper:#f6f1e6;--ink:#24211c;--ink-2:#5b5448;--muted:#8a8172;--hair:#ddd3bf;--brass:#a77a2e;--brass-dk:#8a6418;
--ok:#5f6f3a;--serif:"Palatino Linotype","Book Antiqua",Palatino,Georgia,serif;--sans:"Segoe UI",system-ui,sans-serif}
*{box-sizing:border-box}
body{margin:0;background:#d9d0bd;color:var(--ink);font:16px/1.55 var(--sans)}
.page{max-width:1180px;margin:28px auto;background:var(--paper);box-shadow:0 18px 50px rgba(60,45,20,.25);border-radius:4px;padding:52px 60px 72px}
.eyebrow{font:600 12px var(--sans);letter-spacing:.18em;text-transform:uppercase;color:var(--brass);margin:0 0 10px}
h1{font:normal 48px/1.05 var(--serif);margin:0 0 12px}
h2{font:normal 30px/1.2 var(--serif);margin:48px 0 14px;padding-top:26px;border-top:1px solid var(--hair)}
h3{font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brass);margin:22px 0 6px}
.lede{font-size:18px;color:var(--ink-2);max-width:74ch}
.fine{font-size:13.5px;color:var(--muted)}
table.cmp{width:100%;border-collapse:collapse;margin:8px 0 0;font-size:15px}
.cmp th,.cmp td{text-align:left;vertical-align:top;padding:9px 12px;border-bottom:1px solid var(--hair)}
.cmp thead th{font:normal 20px/1.2 var(--serif);border-bottom:2px solid var(--hair)}
.cmp thead th a{color:var(--ink);text-decoration:none}.cmp thead th a:hover{color:var(--brass-dk)}
.cmpwrap{overflow-x:auto}
.cmp thead th small{display:block;font:13px var(--sans);color:var(--muted);margin-top:2px}
.cmp tbody th{font:600 12px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);width:150px}
.concept{margin-top:56px;padding-top:30px;border-top:1px solid var(--hair)}
.concept .head{display:flex;align-items:baseline;gap:16px;flex-wrap:wrap}
.concept .letter{font:normal 54px/1 var(--serif);color:var(--brass)}
.concept .name{font:normal 36px/1.1 var(--serif)}
.concept .meta{font-size:14px;color:var(--muted);margin:4px 0 14px}
.concept .log{font:19px/1.5 var(--serif);max-width:78ch;margin:0 0 16px}
.frames{display:grid;gap:14px}
figure{margin:0}figure img{width:100%;border-radius:6px;border:1px solid var(--hair);display:block}
figcaption{font-size:13.5px;color:var(--muted);margin-top:6px}
.plays{display:grid;grid-template-columns:56px 1fr;gap:6px 14px;margin:0}
.plays dt{font:600 13px var(--sans);color:var(--muted);padding-top:2px}
.plays dd{margin:0;color:var(--ink-2)}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:4px 36px}
ul.pts{margin:0;padding-left:20px}ul.pts li{margin:0 0 6px;color:var(--ink-2)}
.rec{background:#fff;border:1px solid var(--hair);border-left:4px solid var(--brass);border-radius:10px;padding:16px 22px;margin-top:8px}
.rec p{margin:0 0 8px;max-width:80ch}
.q{background:#fff;border:1px solid var(--hair);border-radius:12px;padding:16px 20px;margin-top:14px}
.q .n{font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--brass)}
.q .ask{font:19px/1.4 var(--serif);margin:4px 0 10px}
.opts{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.opt{font:15px var(--sans);text-align:left;border:1px solid #cdbf9f;background:var(--paper);color:var(--ink);border-radius:18px;padding:7px 14px;cursor:pointer;max-width:100%}
.opt.rec2::after{content:"recommended";font:600 10.5px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--brass);margin-left:8px}
.opt.on{background:var(--brass-dk);border-color:var(--brass-dk);color:#fff}.opt.on.rec2::after{color:#f3dcae}
textarea{width:100%;min-height:42px;font:15px var(--sans);border:1px solid var(--hair);border-radius:8px;padding:8px 10px;background:var(--paper);resize:vertical}
.copybar{display:flex;align-items:center;gap:14px;margin-top:16px}
.btn{font:600 15px var(--sans);background:var(--brass-dk);color:#fff;border:0;border-radius:999px;padding:11px 20px;cursor:pointer}
.copied{color:var(--ok);font-weight:600}
@media (max-width:860px){.page{padding:30px 20px}.cols{grid-template-columns:1fr}.cmp{min-width:680px}.cmp tbody th{width:110px}h1{font-size:40px}}
"""


def concept_html(c: dict) -> str:
    e = html.escape
    figs = "".join(f'<figure><img src="{still(f)}" alt="{e(cap)}"><figcaption>{e(cap)}</figcaption></figure>'
                   for f, cap in c["frames"])
    plays = "".join(f"<dt>{e(t)}</dt><dd>{e(b)}</dd>" for t, b in c["plays"])
    sells = "".join(f"<li>{e(s)}</li>" for s in c["sells"])
    look = "".join(f"<li>{e(s)}</li>" for s in c["look"])
    risks = "".join(f"<li>{e(s)}</li>" for s in c["risks"])
    return f"""<section class="concept" id="{c['key']}">
<div class="head"><span class="letter">{c['letter']}</span><span class="name">{e(c['name'])}</span></div>
<p class="meta">{e(c['tag'])}. {e(c['length'])}.</p>
<p class="log">{e(c['logline'])}</p>
<div class="frames">{figs}</div>
<h3>How it plays</h3><dl class="plays">{plays}</dl>
<div class="cols">
<div><h3>Why it should sell</h3><ul class="pts">{sells}</ul></div>
<div><h3>The look and sound</h3><ul class="pts">{look}</ul></div>
<div><h3>What you'd record</h3><p>{e(c['record'])}</p><h3>Build</h3><p>{e(c['build'])}</p></div>
<div><h3>Risks</h3><ul class="pts">{risks}</ul></div>
</div>
</section>"""


def main() -> int:
    e = html.escape
    missing = [c["letter"] for c in CONCEPTS if not c["logline"]]
    if missing:
        raise SystemExit(f"concept(s) {', '.join(missing)} not written yet")
    head = "".join(f'<th><a href="#{c["key"]}">{c["letter"]}. {e(c["name"])}</a><small>{e(c["tag"])}</small></th>'
                   for c in CONCEPTS)
    rows = "".join(f"<tr><th>{e(label)}</th>{''.join(f'<td>{e(v)}</td>' for v in vals)}</tr>" for label, vals in COMPARE)
    rec_i = next(i for i, c in enumerate(CONCEPTS) if c.get("recommended"))
    opts = [f'{c["letter"]}. {c["name"]}' for c in CONCEPTS] + ["A mix (say which in the note)"]
    buttons = "".join(f'<button class="opt{" rec2" if j == rec_i else ""}" data-o="{j}">{e(o)}</button>'
                      for j, o in enumerate(opts))
    concepts = "".join(concept_html(c) for c in CONCEPTS)
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Barnaby, the product ad: three concepts</title><style>{CSS}</style></head>
<body><main class="page">
<p class="eyebrow">Barnaby, the product ad</p>
<h1>Three ads. Pick one.</h1>
<p class="lede">Rough cut 1 was the story film squeezed: no story of its own, no pacing of its own. So three agents
each took one direction from the ad study and built an ad from scratch, on their own: its own story, its own pacing,
its own look. All three are built on the real app, Barnaby's voice, and asking first as the thing he's sold on.
None of them uses the film's warm diorama.</p>

<div class="cmpwrap"><table class="cmp"><thead><tr><th></th>{head}</tr></thead><tbody>{rows}</tbody></table></div>

<h2>My recommendation</h2>
<div class="rec">{RECOMMEND}</div>

<div class="q"><div class="n">Your pick</div><div class="ask">Which ad do we make?</div>
<div class="opts">{buttons}</div>
<textarea data-note="pick" placeholder="What you'd change in it, or take from the others"></textarea></div>
<div class="copybar"><button class="btn" id="copy">Copy my answers</button><span id="copied" class="copied" hidden>Copied. Paste it into the chat.</span></div>

{concepts}

<p class="fine" style="margin-top:48px">Built from <code>video/ad/build_concepts_page.py</code>. Each agent's full
pitch, with its line-by-line script and timings, is in <code>.demo/review/ad/concepts/</code>.</p>
</main>
<script>
const OPTS = {json.dumps(opts)};
let pick = {rec_i};
document.querySelectorAll('.opt')[pick].classList.add('on');
document.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {{
  document.querySelectorAll('.opt').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); pick = +b.dataset.o;
}}));
document.getElementById('copy').addEventListener('click', async () => {{
  const note = document.querySelector('[data-note="pick"]').value.trim();
  const text = 'Product ad concepts: my pick\\n' + OPTS[pick] + (note ? '\\nNote: ' + note : '');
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
