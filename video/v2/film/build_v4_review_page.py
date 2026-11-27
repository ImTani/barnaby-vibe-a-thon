"""Build the v4 review answer page (video/v2/film/v4_review.html): the decisions the director's v4 review asked for,
every note from it as a checklist with what will be done, the answers to his questions, and what the product ad
still needs. Styling is shared with build_fix_page.py.

Run: runtime/voice/.venv/Scripts/python video/v2/film/build_v4_review_page.py
"""
from __future__ import annotations

import html
import importlib.util
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("fixpage", HERE / "build_fix_page.py")
_fix = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_fix)
OUT = HERE / "v4_review.html"

QUESTIONS = [
    ("Martin leaves, Theo takes the chair",
     "Scene 1 shows Martin at the PC; scene 2 shows Theo at it, with nothing in between. How do we show the swap?",
     ["Line 55 moves to Martin's exit: he gives up on the tabs, gets up and asks \"And when you're in Lisbon... who "
      "looks after all this, then?\" Theo's answer is what he does: his headphones go down on the desk, the chair "
      "takes his weight, and he brings in Barnaby",
      "Keep line 55 at the start; show the swap with pictures and sound only (Martin's chair and footsteps out, "
      "Theo's headphones down and his chair in)",
      "A new two-line exchange (\"I'll leave you to it.\" / \"Go on, I've got it.\"), which needs Theo's actor"], 0,
     "Line 55 isn't recorded yet, so moving it costs nothing. The question then sets up the whole film, and \"Look "
     "after them for me.\" answers it. Theo replies by doing, not saying, which is the show-don't-tell you asked for. "
     "The headphones are already on that desk in canon, and their insert exists as a still."),
    ("Recording line 55",
     "DubMate or a one-off recording?",
     ["A one-off: same mic, same room, same distance as your other Martin takes, 3 or 4 reads, in the same session "
      "as the ad's line", "DubMate, with a pack rebuilt for the new timing"], 0,
     "The processing isn't DubMate's, it's ours: the drop-in script runs your take through Martin's whole chain "
     "(Supertone Clear, his matched EQ, de-esser, compressor, the same loudness as every line). DubMate's value is "
     "seeing the picture while you speak, and this line is said off screen as he gets up, with no lips to match. "
     "If you'd rather act against the picture, I'll rebuild the pack after the re-time."),
    ("\"Noted.\" and Theo's handover clicks",
     "How close are we when Barnaby says \"Noted.\" and when Theo switches him to light and tucks him in?",
     ["Cut from the room to the screen on \"Noted.\" (his window, his line landing), and stay on the screen for the "
      "handover: the sun, the restore into the slot, the close. Then the mug",
      "Stay in the room and push in closer to the monitor for the handover",
      "Keep it as v4"], 0,
     "The room pan you liked keeps \"It's Theo...\". The cut lands on his reply, so the close-up is Barnaby's, and "
     "the clicks become readable without inventing a new camera move."),
    ("How talking shows in the app",
     "While someone holds Hold to talk, what does the composer do?",
     ["Live words: what Barnaby hears appears in the composer in a muted grey as it's spoken, and settles into the "
      "bubble on release (the way Claude does it)",
      "A waveform: the composer turns into a level visualiser (the way ChatGPT and Gemini do it)",
      "Bars in the button only (as now)"], 0,
     "It's the most honest of the three: the app's speech layer already streams partial words (sherpa-onnx), so "
     "this is a real feature the app gains, not a film trick. It also gives the eye something in sync with the "
     "voice. Either way, every line gets a human beat: click, see Listening, about 0.7 s, then speak; and "
     "Barnaby's reply starts after a visible pause, not instantly."),
    ("Priya's first words",
     "Martin's chat is still open on Tuesday and nobody presses anything when she speaks. What does she do?",
     ["She clicks New conversation (a small new app feature: Martin's chat moves to the history), then presses and "
      "holds Hold to talk with the mouse, like Martin",
      "Same chat; she presses and holds Hold to talk with the mouse",
      "She types her questions"], 0,
     "Barnaby still knows about Monday, because that lives in the shop's record of changes, not in Martin's chat. "
     "A fresh conversation for a new person is what any chat app does, and the mouse makes the cause visible."),
    ("The \"He can use\" cell on Martin's band",
     "You don't like that cell where it is, and its alignment is off.",
     ["Remove the cell: \"Can use 6 of 23\" becomes a fifth labelled row under DRAWN BY, FROM, AS, FOR; the dot key "
      "moves to one line under the plan; the record table gets the freed width, which also fixes \"DRAWN IN\" "
      "touching its rule",
      "Keep the cell, fix the alignment (one column for the dots, one for the numbers)"], 0,
     "One less box in the band, the same information, and the record (the part that matters) gets room to breathe."),
    ("Theo's screens at night",
     "Martin's old LCD fades slowly with its colour wash. What do Theo's do?",
     ["His monitors snap off (about 0.1 s), one after the other, and the laptop a beat later; Martin's old LCD keeps "
      "its slow fade", "Everything fades the same way"], 0,
     "Modern panels cut to black; a 2009 LCD dims. The difference is a small detail that says which desk is which."),
]

CHECKLIST = [
    ("Scenes 1-2, the handover", [
        "Martin leaves and Theo takes the chair (decision 1).",
        "The tab closes slowed down: each one reads.",
        "Opening Barnaby gets its pauses: the double-click, the window opening and the empty page each get a beat.",
        "Typing like a person: one letter at a time, uneven rhythm by finger position, short bursts and pauses; each "
        "keystroke's sound on its letter.",
        "Bug: the code folder and web address filled themselves. Theo types or visibly pastes each field.",
        "The connecting card holds about a second longer before we dive into the hologram.",
        "The hologram looks like a proper hologram (scanlines, flicker, glow, a projection base) and is built out of "
        "Theo's code: lines of his code stream in and Barnaby arranges them into rooms while Theo talks, so there's "
        "no dead time after the build.",
        "\"Noted.\" and the handover on the screen (decision 3).",
        "Barnaby's taskbar button is taller than the other icons: fixed.",
    ]),
    ("Scenes 3-4, Monday", [
        "Click sounds on every click, loud enough to hear.",
        "Talking: Listening appears, a beat, then he speaks; and Barnaby reacts after a human beat (decision 4).",
        "The key landing on the plan (1:47): the pen, the cloud and the writing at a hand-drawn pace.",
        "Martin's band: the cell and the spacing (decision 6).",
    ]),
    ("Scene 5, Compose", [
        "From 2:25: the pen, the bubbles and the writing slowed to a hand's pace; the pen stops darting about.",
    ]),
    ("Scene 6, the Build", [
        "2:45-2:50: no cut out to the desk and back in; we stay on the screen.",
        "2:59: the progress panel animates the whole time it's on screen (timer, spinner, steps).",
        "The scroll when Barnaby asks to add it, and every other animation, at the film's full frame rate. I'll sweep "
        "the whole film for anything moving in steps, including the screen dimming at the end.",
        "3:30: the drawing sound lands with the drawing, and the pen slows down.",
        "The hesitating cursor stays. A little more of that personality elsewhere, without overdoing it.",
    ]),
    ("Scene 7, Priya", [
        "Her first words (decision 5).",
        "App bug: the layout jumps when the title changes (Barnaby, Looking into it, Barnaby) and when the floor plan is "
        "clicked. Fixed in the product.",
    ]),
    ("Scene 8, Lisbon", [
        "One approach into Theo's desk, not a second zoom and pan into a setup we've already seen.",
        "The Barnaby window on his monitor gets the window's light and colour, matched to the monitor beside it.",
        "Typing consistent across all the fields (the same human typing, or a visible paste).",
        "The hologram builds at the same pace as Thursday's, with the same new hologram look.",
        "After the hologram we stay on his screen instead of cutting straight to the room, and the room's monitor "
        "shows the same state (not \"What he can do\" with Connect open).",
    ]),
    ("Scene 9 and the end card", [
        "The dimming at full frame rate; Theo's screens (decision 7).",
        "Voices: zoonie, sylenthsnares and Tani.",
    ]),
]

ANSWERS = [
    ("Is the floor plan in the app only for this demo?",
     "No. The shop has a hand-drawn plan (ui/plans.js), used because it places at least 80% of the shop's abilities. "
     "Any other system gets one automatically: one room per area of its code (the first part of each endpoint's "
     "address, so /api/jobs becomes a Jobs room), at most eight rooms, the biggest seven plus \"Other things\". "
     "Quorum or ComfyUI would get that automatic plan."),
    ("Why did 1:04 look soft?",
     "That was the phone copy (720p). The 1080p file is the one to judge detail on."),
]

AD = [
    ("Your line", "\"I fix bikes. I don't do computers.\" Record it in the same session as line 55."),
    ("Two Barnaby lines", "\"Good morning, Martin. Leave the computer to me.\" and \"Theo built the system a way to "
     "order. I'd need the key. Shall I?\" (about 120 characters of ElevenLabs; I can generate them)."),
    ("The cut", "It reuses the story film's fixed scenes, so it waits for these fixes. Then its own timing, cut tighter "
     "to about two minutes, with every line captioned (a caption style to design)."),
    ("Proof in the world", "The script's phone lighting up on a café table after Compose doesn't exist yet (a short "
     "insert, 2D or Blender). Priya's bench exists."),
    ("Title, end card and music", "The title card, the end card (from the film's) and a music bed cut to the ad's "
     "length."),
    ("A rough cut for you", "Before the final, as with the film."),
]


def main() -> int:
    e = html.escape
    qs = []
    for i, (label, ask, opts, rec, why) in enumerate(QUESTIONS, 1):
        buttons = "".join(f'<button class="opt{" rec" if j == rec else ""}" data-q="{i}" data-o="{j}">{e(o)}</button>'
                          for j, o in enumerate(opts))
        qs.append(f'<div class="q" data-q="{i}"><div class="n">{i}. {e(label)}</div><div class="ask">{e(ask)}</div>'
                  f'<div class="opts">{buttons}</div><p class="why">{e(why)}</p>'
                  f'<textarea placeholder="A note, if you have one" data-note="{i}"></textarea></div>')
    checks = "".join(f'<section class="scene"><div class="head"><span class="title">{e(h)}</span></div>'
                     f'<ul class="ticks">{"".join(f"<li>{e(x)}</li>" for x in items)}</ul></section>'
                     for h, items in CHECKLIST)
    answers = "".join(f'<div class="card"><h3>{e(q)}</h3><p>{e(a)}</p></div>' for q, a in ANSWERS)
    ad = "".join(f'<div class="card"><h3>{e(h)}</h3><p>{e(t)}</p></div>' for h, t in AD)
    qjs = json.dumps([[label, opts] for label, _, opts, _, _ in QUESTIONS])
    css = _fix.CSS + ".ticks{margin:0;padding-left:20px}.ticks li{margin:0 0 6px;max-width:84ch;color:var(--ink-2)}" \
                     ".opt{max-width:100%}"
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Barnaby, the story film: your v4 review</title><style>{css}</style></head>
<body><main class="page">
<p class="eyebrow">Barnaby, the story film</p>
<h1>Your v4 review</h1>
<p class="lede">Seven decisions first, with my recommendation pre-selected. Below them, every note from your review
and what I'll do about it, so you can check nothing was missed; then your two questions, and what the product ad
still needs. Nothing changes until you send the answers.</p>

<h2>What I need from you</h2>
<div class="qs">{"".join(qs)}</div>
<div class="q" style="margin-top:14px"><div class="n">Anything else</div><textarea data-note="general" placeholder="Anything about the plan as a whole"></textarea></div>
<div class="copybar"><button class="btn" id="copy">Copy my answers</button><span id="copied" class="copied" hidden>Copied. Paste it into the chat.</span></div>

<h2>Every note, and what happens to it</h2>
<p class="fine">Pacing first everywhere: you said length doesn't matter, execution does, so beats get the time they
need and the film will run longer.</p>
{checks}

<h2>Your questions</h2>
<div class="cards">{answers}</div>

<h2>The product ad: what's still missing</h2>
<p class="fine">The script (draft 2) has your answers in it. What it still needs:</p>
<div class="cards">{ad}</div>
<p class="fine">Built from <code>video/v2/film/build_v4_review_page.py</code>.</p>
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
  const out = ['Story film v4 review: my answers'];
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
