"""Build video/ad/concept_d.html: concept D ("The Butler of a 2009 Back Office") for the director's approval: the
reference list as he shaped it, every style frame, the beat sheet on the recorded lines, the sound plan, and the few
decisions left. Styling is shared with build_concepts_page.py.

  runtime/voice/.venv/Scripts/python video/ad/build_concept_d_page.py

Frames come from .demo/review/ad/concepts/d-mix/ (gitignored) and are embedded as base64 so the page opens anywhere.
"""
from __future__ import annotations

import html
import importlib.util
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("conceptspage", HERE / "build_concepts_page.py")
_cp = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_cp)
OUT = HERE / "concept_d.html"

# (time, beat, picture, words, reference, sound)
BEATS = [
    ("0:00", "Cold open", "Theo's 2009 Jobs page, crash-zoomed and tilted; the title slams in",
     "Title: THAT TIME I GOT SUMMONED INTO A BIKE SHOP'S 2009 BACK OFFICE", "Isekai light-novel title", "drum fill into a power-chord hit"),
    ("0:05", "The summoning", "Theo, at night, connects Barnaby: the real connect plan, then the System window over it",
     "THEO: \"I wrote it when I was fourteen, so be kind.\" Window: 23 skills found, 6 usable now, 16 need a key, 1 sealed, 9.1 s",
     "Solo Leveling's System window", "the System chime (guitar harmonics, shimmer)"),
    ("0:12", "The handover", "Theo's last line; the README he leaves (if you want the quest log, decision 2)",
     "THEO: \"Look after them for me.\"", "", ""),
    ("0:14", "Title", "Barnaby's mark", "Barnaby. A butler for the software you already run.", "", "the hit resolves"),
    ("0:17", "EP. 1, Ask", "Martin holds Hold to talk; the real answer; the scouter locks on Anika's row",
     "MARTIN: \"I fix bikes. I don't do computers.\" / \"Can you tell me what's due tomorrow, and are we short on anything?\" "
     "BARNABY answers. Caption: THE BRAKE PAD LEVEL... IT'S UNDER TWO!", "Dragon Ball's scouter", "palm-muted chugs racing up, a squeal"),
    ("0:33", "EP. 2, Unlock", "Episode title; the key card; the order card; the receipt; the text box",
     "\"Alright, order ten from Madison, then.\" / \"Theo built the system a way to order. I'd need the key. Shall I?\" / "
     "\"Go right ahead.\" / \"Yes.\" Box: BARNABY learned ORDER PARTS!", "Pokémon's text box", "the move fanfare on the chip, doubled by guitar"),
    ("0:52", "EP. 3, Compose", "Episode title; three hand-backs at speed; the offer; the three steps fuse; Tom's phone lights in the café",
     "\"Sofia's bike's done.\" / \"Kwame's.\" / \"And Jana's.\" / \"...Shall I make it one?\" / \"Can you?\" / FU... SION... HA! / "
     "\"Tom's Brompton.\" / \"Tom's been texted, and it's marked ready.\"", "Dragon Ball's Fusion", "FU (kick, bass), SION (chord), HA! (the band)"),
    ("1:12", "EP. 4, Build", "Episode title; Theo's \"Reports (coming soon!!)\"; the plan ticks on a copy; the Build card becomes a spell card",
     "\"Okay, who's got too much on this week?\" / \"I could write it, if you like.\" / \"You can do that?\" / \"With your say-so. "
     "I'll work on a copy...\" / \"Done... Shall I add it?\" / \"Mm-hmm. Add it.\" / \"That one needs your click, Martin. I don't "
     "change the system on a word.\" Caption: I ACTIVATE IT... WITH A CLICK. / \"Ah... fussy.\"",
     "Yu-Gi-Oh! card", "a swell into a riff stab on the click"),
    ("1:35", "The evolution", "Theo's old back office flickers between forms in pixel art, then the built Reports page",
     "Box: What? THE SHOP'S BACK OFFICE is evolving! / Congratulations! ... evolved into BACK OFFICE + WORKLOAD REPORT!",
     "GBA (3rd gen) evolution", "the evolution loop on the chip, the band on the reveal, the fanfare"),
    ("1:41", "The proof", "Your question pinned over the hour bars, held quietly; Theo's own Reports page",
     "BARNABY: \"Dev's carrying thirty-one hours against his twenty. Priya starts tomorrow, shall I give her the two wheel builds?\" "
     "MARTIN: \"Good idea.\"", "none: the result, plainly", "near silence"),
    ("1:50", "Tuesday", "Priya's first words in the app; the freeze",
     "PRIYA: \"So you're why I've got two wheel builds on my first day?\" BARNABY: \"Guilty.\" Arrow: TO BE CONTINUED",
     "JoJo's To Be Continued", "the Roundabout intro, in free time as on the record"),
    ("1:56", "Next time", "A next-episode card over the other systems",
     "NEXT TIME: THAT TIME I GOT SUMMONED INTO A FILM CREW'S NOTES APP", "Anime next-episode card", "the System chime"),
    ("2:00", "End card", "In silence: the mark, the four verbs with their figures",
     "Barnaby. A butler for the software you already run. Built on Synapse CLI. The repo. Credits, and a line that the "
     "references belong to their owners", "", "silence"),
]

FRAMES = [
    ("d1_the_summoning.png", "Cold open: the title over Theo's real 2009 Jobs page"),
    ("d2_the_system.png", "The summoning: the System window beside the real connect plan"),
    ("d6_scouter.png", "Ask: the scouter over the real answer, locked on Anika's row"),
    ("d3_learned_order_parts.png", "Unlock: the receipt and the text box (true pixel art)"),
    ("d7_fusion.png", "Compose: the three steps fused into one card"),
    ("d8_activate.png", "Build: the spell card beside the real Build card"),
    ("d9_evolution.png", "The evolution, in 240x160 pixel art"),
    ("d9b_evolved.png", "The reveal: the built Reports page"),
    ("d4_proof.png", "The proof: your question pinned over the hour bars"),
    ("d5_to_be_continued.png", "Tuesday: \"Guilty.\" and the freeze"),
]

QUESTIONS = [
    ("Episode titles", "Who reads the light-novel titles (the opening one and the four episodes)?",
     ["Barnaby, deadpan (ElevenLabs, 5 short lines)", "Nobody: on screen only", "You, as an over-the-top narrator"], 0,
     "A posh butler reading \"That Time I Got Summoned Into a Bike Shop's 2009 Back Office\" with a straight face is the "
     "funniest version, and it's his voice selling him. On screen only is the classic format and costs nothing."),
    ("Theo's README", "Keep Theo's README as a quest log (C's idea), one line struck at the end of each episode?",
     ["Yes, a 1 s QUEST CLEARED at each episode's end", "No, the references carry the structure"], 0,
     "It gives the four episodes a spine and pays off \"Look after them for me\" without a word. It costs about 4 s."),
    ("Post-credits", "B's ending as a post-credits scene: \"Order four hundred brake pads.\" \"Four hundred, Martin?\" "
     "\"...Just checking.\"",
     ["Skip it", "Include it (you record 2 short lines, Barnaby 1)"], 0,
     "It's funny, but it's about asking first, which you said isn't the point. The To Be Continued freeze is a stronger "
     "last laugh."),
    ("Length", "It runs about 2:00 with all four episodes. OK?",
     ["About 2:00 is fine", "Tighter: aim for 1:45"], 0,
     "Each episode is a joke plus its proof; cutting time would cut the proof, which is the part that sells."),
]

EXTRA_CSS = """
table.beats{width:100%;border-collapse:collapse;font-size:14.5px;margin-top:8px}
.beats th,.beats td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--hair)}
.beats thead th{font:600 11.5px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.beats td.t{font-weight:600;color:var(--muted);white-space:nowrap}.beats td.b{font-weight:600;white-space:nowrap}
.beats td.r{color:var(--brass-dk)}
.gal{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.q .why{font-size:14px;color:var(--ink-2);margin:0 0 8px}
@media (max-width:860px){.gal{grid-template-columns:1fr}}
"""


def main() -> int:
    e = html.escape
    still = _cp.still
    rows = "".join(f'<tr><td class="t">{e(t)}</td><td class="b">{e(b)}</td><td>{e(p)}</td><td>{e(w)}</td>'
                   f'<td class="r">{e(r)}</td><td>{e(s)}</td></tr>' for t, b, p, w, r, s in BEATS)
    gal = "".join(f'<figure><img src="{still("d-mix/" + f, 1100)}" alt="{e(c)}"><figcaption>{e(c)}</figcaption></figure>'
                  for f, c in FRAMES)
    qs = []
    for i, (label, ask, opts, rec, why) in enumerate(QUESTIONS, 1):
        buttons = "".join(f'<button class="opt{" rec2" if j == rec else ""}" data-q="{i}" data-o="{j}">{e(o)}</button>'
                          for j, o in enumerate(opts))
        qs.append(f'<div class="q" data-q="{i}"><div class="n">{i}. {e(label)}</div><div class="ask">{e(ask)}</div>'
                  f'<div class="opts">{buttons}</div><p class="why">{e(why)}</p>'
                  f'<textarea placeholder="A note, if you have one" data-note="{i}"></textarea></div>')
    qjs = json.dumps([[label, opts] for label, _, opts, _, _ in QUESTIONS])
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Barnaby, the product ad: concept D</title><style>{_cp.CSS}{EXTRA_CSS}</style></head>
<body><main class="page">
<p class="eyebrow">Barnaby, the product ad</p>
<h1>That Time I Got Summoned Into a Bike Shop's 2009 Back Office</h1>
<p class="lede">The mix you asked for: an isekai anime about a butler summoned into an old back office. Each of the
four abilities is an episode with a ridiculous light-novel title, each beat lands on one famous anime or game
interface (the System window, the scouter, the Pokémon text box, Fusion, the trading card, the GBA evolution, To Be
Continued), and every screen inside the references is the real app. The jokes carry the claim: it works on the
software you already have, finds what it can do, and grows it.</p>

<h2>Four decisions</h2>
<p class="fine">My recommendation is pre-selected. Change what you disagree with, then press Copy my answers and paste
it into the chat. Production starts on your go-ahead.</p>
<div class="qs">{"".join(qs)}</div>
<div class="q" style="margin-top:14px"><div class="n">Anything else</div><textarea data-note="general" placeholder="Anything about the concept as a whole"></textarea></div>
<div class="copybar"><button class="btn" id="copy">Copy my answers</button><span id="copied" class="copied" hidden>Copied. Paste it into the chat.</span></div>

<h2>Beat by beat</h2>
<p class="fine">Every line is already recorded (the ad's and the film's takes), except Barnaby's title reads if you
pick them.</p>
<table class="beats"><thead><tr><th>Time</th><th>Beat</th><th>Picture</th><th>Words</th><th>Reference</th><th>Sound</th></tr></thead>
<tbody>{rows}</tbody></table>

<h2>The style frames</h2>
<div class="gal">{gal}</div>

<h2>Sound: the music becomes the effects</h2>
<p>Every reference's sound is played on your own instruments (SSD5, Ample Metal Eclipse, MODO Bass, the acoustic,
Soundtoys and Valhalla), plus a GBA-style chip voice of our own, in E minor at 168 BPM, so each effect is also a bar
of the score. The Pokémon quotes come from the game's own published music data. No music under dialogue: the band
plays in the gaps. The To Be Continued cue follows two rhythm-notated transcriptions of the record: the reversed
swell, the harmonics, the phrase, played freely as the record does, and no bass (it enters 36 s into the song,
long after the meme's few seconds).</p>

<h2>How it's built</h2>
<div class="cards">
<div class="card"><h3>The real app</h3><p>Captured frame by frame in film mode on the ad's clock, as before, and shot
with a vector-sharp camera, so cards and text stay crisp at any size.</p></div>
<div class="card"><h3>The references</h3><p>Our own recreations as HTML layers over the captures (the frames on this
page are the real pipeline). No art, sprites or fonts from any show or game; the pixel font is drawn by hand.</p></div>
<div class="card"><h3>The clock</h3><p>A new cue sheet on the recorded takes, with the score's bar lines under every
reference hit, so the edit, the effects and the music share one grid.</p></div>
<div class="card"><h3>Where it goes</h3><p>Drive, for the judges only: the quoted melodies are fine there. Not for
YouTube as is.</p></div>
</div>
<p class="fine" style="margin-top:28px">Built from <code>video/ad/build_concept_d_page.py</code>. The full pitch is
<code>.demo/review/ad/concepts/d-mix/PITCH.md</code>; the sketch's cue list and sources are in its
<code>sound/CUES.md</code>.</p>
</main>
<script>
const Q = {qjs};
const pick = {{}};
document.querySelectorAll('.q[data-q]').forEach(q => {{
  const rec = q.querySelector('.opt.rec2'); if (rec) {{ rec.classList.add('on'); pick[q.dataset.q] = +rec.dataset.o; }}
}});
document.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {{
  b.parentNode.querySelectorAll('.opt').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); pick[b.dataset.q] = +b.dataset.o;
}}));
document.getElementById('copy').addEventListener('click', async () => {{
  const out = ['Product ad, concept D: my answers'];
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
