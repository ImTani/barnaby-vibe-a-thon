---
name: Barnaby App
description: Barnaby's display, modelled on the Claude and Codex desktop apps. One warm column of his words, his work and the objects he produces (choice cards, receipts, plans, results), brass as the one brand colour, a counter bell wearing a bow tie for a mark. Light and dark.
colors:
  ground: "#F6F4EE"
  surface: "#FFFFFF"
  surface-2: "#ECE8DF"
  inspector: "#EFECE5"
  hairline: "#E2DDD2"
  line: "#D3CCBE"
  ink: "#24211C"
  ink-2: "#534F47"
  ink-3: "#6A655B"
  brass: "#A8772A"
  brass-strong: "#87590F"
  on-brass: "#FFFFFF"
  brass-tint: "#F1E5C9"
  brass-select: "#EADBB4"
  ok: "#2B7A4B"
  bad: "#A93A2B"
  bad-tint: "#F8E5E0"
  diff-add: "#E3F1E6"
  diff-add-ink: "#1C5530"
  diff-del: "#F7E2DD"
  diff-del-ink: "#7A2418"
  shade: "rgba(60, 45, 20, 0.08)"
  ground-dark: "#1F1E1C"
  surface-dark: "#2A2926"
  surface-2-dark: "#34322E"
  inspector-dark: "#242321"
  hairline-dark: "#36342F"
  line-dark: "#48453F"
  ink-dark: "#EEEAE1"
  ink-2-dark: "#C2BBAE"
  ink-3-dark: "#9A9488"
  brass-dark: "#D3A14A"
  brass-strong-dark: "#D9A852"
  on-brass-dark: "#1E1709"
  brass-tint-dark: "#3A301E"
  brass-select-dark: "#5A4720"
  ok-dark: "#78C796"
  bad-dark: "#F08F7E"
  bad-tint-dark: "#3B2421"
  diff-add-dark: "#1D3325"
  diff-add-ink-dark: "#AEE2BF"
  diff-del-dark: "#3C2320"
  diff-del-ink-dark: "#F4B6AB"
  shade-dark: "rgba(0, 0, 0, 0.35)"
  icon-brass: "#AA7C27"
  icon-ivory: "#FFF8EB"
typography:
  words:
    fontFamily: "Sitka Text, Constantia, Georgia, serif"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.62
  words-earlier:
    fontFamily: "Sitka Text, Constantia, Georgia, serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.62
  card-ask:
    fontFamily: "Sitka Subheading, Sitka Text, Constantia, Georgia, serif"
    fontSize: "23px"
    fontWeight: 400
    lineHeight: 1.28
  card-lede:
    fontFamily: "Sitka Text, Constantia, Georgia, serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.55
  welcome:
    fontFamily: "Sitka Subheading, Sitka Text, Constantia, Georgia, serif"
    fontSize: "32px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  wordmark:
    fontFamily: "Sitka Subheading, Sitka Text, Constantia, Georgia, serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1
  your-words:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  card-title:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.3
  tally:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.25
  ui:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1
  work-line:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  small:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.3
  code:
    fontFamily: "Cascadia Mono, Consolas, monospace"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: "6px"
  md: "8px"
  control: "10px"
  lg: "12px"
  card: "16px"
  bubble: "18px"
  composer: "22px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "18px"
  2xl: "28px"
components:
  thread-column:
    width: "720px"
    padding: "28px 28px 0"
  barnaby-words:
    textColor: "{colors.ink}"
    typography: "{typography.words}"
  your-words:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    typography: "{typography.your-words}"
    rounded: "{rounded.bubble}"
    padding: "10px 16px"
  work-line:
    textColor: "{colors.ink-3}"
    typography: "{typography.work-line}"
    height: "26px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "18px 20px 0"
  card-tile:
    backgroundColor: "{colors.brass-tint}"
    textColor: "{colors.brass-strong}"
    rounded: "14px"
    size: "48px"
  receipt:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px 20px"
  plan:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "14px 16px"
  sticker:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "14px 18px 16px"
  button-primary:
    backgroundColor: "{colors.brass-strong}"
    textColor: "{colors.on-brass}"
    typography: "{typography.button}"
    rounded: "11px"
    padding: "0 18px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "11px"
    padding: "0 18px"
    height: "44px"
  composer:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.composer}"
    padding: "12px 10px 10px 16px"
  hold-to-talk:
    backgroundColor: "{colors.brass-strong}"
    textColor: "{colors.on-brass}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 18px 0 14px"
    height: "44px"
  send:
    backgroundColor: "{colors.brass-strong}"
    textColor: "{colors.on-brass}"
    rounded: "{rounded.pill}"
    size: "44px"
  inspector:
    backgroundColor: "{colors.inspector}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    width: "clamp(280px, 20vw, 336px)"
  top-bar:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    height: "48px"
  app-icon:
    backgroundColor: "{colors.icon-brass}"
    textColor: "{colors.icon-ivory}"
    rounded: "116px"
    size: "512px"
---

# Design System: Barnaby App

> **Current design, approved by the director (round 3, 25 Nov).** `ui/skins/app3.css` is the default look: the display
> with no `?skin` is this one. For comparison, round 2 (`?skin=app`, the subdued "professional app") and the old look
> (`?skin=classic`, `ui/style.css`) stay reachable, as do last round's themed skins (`?skin=signpost`, `?skin=ticket`).
> The reference study is `video/v2/look/app3/REFERENCE-ANALYSIS.md`; the frames, icon sheet and checks are in
> `video/v2/look/app3/`.

## Overview

**Creative North Star: "The butler at the counter."** Barnaby is an AI assistant, so his display looks like the AI
apps people already use: the Claude and Codex desktop apps. It has one centred column for the conversation, his work
shown inline as quiet grey lines, rich cards when he needs your say-so, a big rounded composer and a side panel where
state lives. What makes it his and no one else's: his words set in an upright reading serif, a warm ground, brass as
the one brand colour, and a mark of his own, a counter bell wearing a bow tie. It is the shop's "ring for service"
bell, and the butler who answers it.

It is light by default (a back office in daylight and strip lights, a glossy panel, a reader with glasses), with a
warm charcoal dark mode. Fonts are the machine's own, nothing is downloaded. Sitka and Segoe are on Windows 10/11;
Constantia and Segoe are on the shop's 2009-era PC.

> **Round 4 (26 Nov, the UI push for the films).** What he does now appears as **objects**, not grey prose: choice cards
> headed by his question, receipts once answered, the build as a live plan that ticks off, results as stickers, the
> request pinned above its answer. A type floor of 15–16 px, a presentation mode and a deterministic film mode. The
> spec is the audit, `.demo/review/ui_audit/AUDIT.md`; the stills are in `.demo/review/ui_work/shots/`.

**Key Characteristics:**
- One 720px column where his words, his work, the cards and what they produced appear in the order they happened.
- His work as collapsed plain-words lines; one live line while he works, with his mark at work and a timer.
- Barnaby speaks in a serif; the interface and your words are in a sans.
- Warm ivory or warm charcoal; brass for the mark, the working animation, the decision and focus, and nothing else.
- Claude-style rich cards for every ask: a plain title, the facts, the change by its counts, a clear yes and no.
- A mark with one silhouette and one inner sign, readable at 16px, with its own animation.

## Colors

**Strategy: Restrained, warm.** Tinted neutrals carry the surface; brass is the single brand colour, used the way
Claude uses coral; green and red appear only where they mean something.

### Primary
- **Brass** (#A8772A light, #D3A14A dark): his mark, in the bar, the margin, the welcome and the live line. A graphic,
  never body text (3.6:1 on ivory, 7.1:1 on charcoal).
- **Brass strong** (#87590F light, #D9A852 dark): the decision button, Hold to talk, Send, "Connect a system", brass
  words ("Waiting for your say-so", "Key given today"). White on it 6.1:1; on dark, #1E1709 on it 8.2:1.
- **Brass tint** (#F1E5C9 / #3A301E): the card's kind-icon tile and the halo while listening. **Brass select**
  (#EADBB4 / #5A4720): text selection.

### Tertiary
- **OK** (#2B7A4B / #78C796): checks that pass, a kept yes, "He can use it", lines added.
- **Bad** (#A93A2B on #F8E5E0 / #F08F7E on #3B2421): errors, "Kept shut", lines removed. Always with an icon and words.
- **Diff:** added #E3F1E6 with #1C5530 (dark #1D3325 with #AEE2BF); removed #F7E2DD with #7A2418 (dark #3C2320 with
  #F4B6AB).

### Neutral
| Role | Light | Dark |
|---|---|---|
| Ground (the page, the top bar) | #F6F4EE warm ivory | #1F1E1C warm charcoal |
| Surface (cards, the composer) | #FFFFFF | #2A2926 |
| Surface 2 (your words, hovers, chips) | #ECE8DF | #34322E |
| Inspector | #EFECE5 | #242321 |
| Hairline / line | #E2DDD2 / #D3CCBE | #36342F / #48453F |
| Ink / ink 2 / ink 3 | #24211C (14.6:1) / #534F47 (7.4:1) / #6A655B (5.3:1; 4.7:1 on the hover tint) | #EEEAE1 (13.9:1) / #C2BBAE (8.7:1) / #9A9488 (5.5:1; 4.8:1 on a surface) |

### Named Rules
**The One Brass Rule.** Brass is his mark, his working animation, the decision you make, Hold to talk and focus.
Nothing else is brass. If it shows up as decoration, it comes out.
**The Never-Colour-Alone Rule.** Every state carries an icon and a word: a tick and "You said yes", a key and "Asks
first", a no-entry sign and "Kept shut".

## Typography

**His words:** Sitka Text (Windows 10/11), falling back to Constantia (the shop's 2009 PC), then Georgia. Upright,
never italic. **Headings in his voice** (the welcome, the wordmark, section titles): Sitka Subheading.
**The interface and your words:** Segoe UI Variable Text / Segoe UI. **Code:** Cascadia Mono / Consolas, only for the
diff, technical records and technical names.

**Character:** the serif is the personality carrier, as in Claude's chat: a warm, legible reading face for the one who
speaks; the sans keeps every control familiar.

### Hierarchy
- **Words** (serif 19px / 1.62): his replies in the current exchange. **Earlier** (the same size, ink 2): replies in
  earlier exchanges. They step back in colour only: a size change would reflow the whole column the moment you ask.
- **Welcome** (serif heading 32px): "Good day. What can I look into?" **Wordmark** (serif heading 19px, 600).
- **Card lede** (serif 16.5px): what a card is for, in his words.
- **Your words** (sans 16px) in a soft bubble; **card title** (sans 17px, 600).
- **His question on a card** (serif heading 23px; 21px on a phone): "May I have the key to ordering parts from your
  suppliers?", "Order 10 pairs of brake pads from Madison?". It is his voice, so it is the serif.
- **UI** (sans 15px); **buttons** (sans 16px, 600, 44px tall); **work lines** (sans 16px / 24px, ink 3; the live line
  17px in ink 2 with his mark at 22px); **small** (15px): the bar, the inspector, hints; **labels** (14px, 600):
  inspector headings, form labels; **facts on a card** (16px); **a tally or a total** (22–28px, 600).
- **Code** (mono 13.5px / 1.6), only in the folded technical record and the diff.
- **The floor:** nothing a person reads is under 15px (the Space keycap and mono aside). At 1.5× (1280×720 CSS to
  1080p) that is 22.5px and up; the key lines are 24px and up.
- Compact window (560): his words 17.5px; nothing else shrinks.

### Named Rules
**The No-Middle-Dot Rule** (director, 26 Nov). Never "·" as a separator: it is overused and reads as machine-made. Say
it in a sentence, with commas, or with layout: a label above a value, a column, a separate muted element ("Looked at
repair job 4488" and, apart, "2s"). Receipts are rows, not "3 files · reads only · 24 checks".
**The Two Voices Rule.** Barnaby speaks in the serif; everything you operate is in the sans. Never set a control, a
label or your own words in the serif, and never set his reply in the sans.

## Layout

- **Shell:** a 48px top bar across the window. Below it sit the conversation (flexible) and the inspector (right,
  `clamp(280px, 20vw, 336px)`, full height, collapsible). The composer floats at the foot of the conversation.
- **Top bar:** the mark (24px) and "Barnaby" in the serif; the connected system as a selector ("The shop's back
  office ⌄", opens "What he can do"); then, on the right, the status sentence, "What he can do", **New conversation**,
  light/dark, and the side-panel switch. **Nothing in the bar moves** when the status changes (Listening, Looking into
  it, Answering, back to idle): the right-hand buttons are pinned to the right, and where the window is too narrow for
  the status beside the system (under 600px), the status takes the system's place, not the name's (the name gives way
  only on a phone, under 420px).
- **The column:** 720px, centred in the space left of the inspector, anchored to the foot. One scroller holds the
  words, the work lines and the cards, ordered as they happened.
- **The inspector:** sections with small grey headings: System (the system; "He can use 6 of 23" with a small brass
  bar), Changes, then "What he can do ›" and how to talk to him. **First run:** with no system the side panel stays
  closed and its switch is hidden (the welcome's "Connect a system" is the one way in); it opens with the first system,
  unless you have opened or closed it yourself.
- **What he can do:** a sheet over the side panel (`clamp(380px, 28vw, 460px)`); the conversation narrows, nothing is
  covered.
- **The composer:** the column's width plus 40px, 18px above the window's foot.
- **The compact window** (`?overlay=1`, about 560): bar (mark, name, status), the column, the composer; no inspector, no
  work lines (the pending line says what he is doing).
- **Below 960px** the inspector folds away and "What he can do" opens as a sheet; **below 600px** the cards stack their
  facts and their buttons.
- **Rhythm:** 4, 8, 12, 16, 18, 28. Your message starts an exchange 30px down; his replies 14–16px apart; work lines
  and kept decisions 12px (the pending line too, so the live line that replaces it lands at the same height).

## Elevation & Depth

Tone and hairlines, as in the references: the ground, a lighter surface for things you act on, the inspector one step
darker. Two things float with a soft shadow: a **card** that needs your say-so (`0 1px 2px` shade +
`0 12px 32px -16px` shade) and the **composer** (`0 1px 2px` + `0 10px 30px -18px`). The "What he can do" sheet casts
`-18px 0 40px -28px` toward the conversation. No glows, no gradients, no glass.

## Shapes

Radii: 6 (small icon buttons), 8 (bar buttons, chips), 10 (card buttons, code blocks), 12 (inspector rows' groups,
grouped lists, the error note), 16 (cards), 18 (your words), 22 (the composer), pill (Hold to talk, Send, Connect). The
app icon's corner is 116 on 512. Icons are one inline SVG set, 2px stroke, round ends.

## Components

### The thread
- **Your words:** a soft surface-2 bubble on the right, 16px sans, at most 80% of the column. A new line in the thread
  (yours, his, a kept decision, a note) rises into place over 0.22s, as a card does.
- **His words:** plain serif prose, full contrast, no bubble. His mark (24px, brass) hangs in the left margin at the
  start of each reply after your message.
- **Kept decisions:** one quiet line, a green tick (or grey cross) and "**You said yes**: ten pairs of the Shimano
  resin pads from Madison…". It names the thing, not the system's arguments, and sits before the work it allowed.
- **Notes:** "Connected", with a plug icon and one sentence. **Errors:** a red-tinted note with a warning icon, a plain
  heading ("Voice isn't available just now"), what to do next, and the raw message under Details.

### Work lines and the live line (signature)
- Consecutive steps collapse into **one grey line** in plain words, with the shared verb said once and repeats counted:
  "Looked at repair jobs due on Tue 24 Nov and 2 other look-ups", with the time apart in its own muted element ("6s")
  and a chevron. At most about 60 characters: what fits, then how many other look-ups (never "and 6 more").
- A line opens to its **steps** (tick, key, cross, warning; a quiet sub-line). A step opens, from a chevron on hover,
  to its **technical record** in mono.
- A line that is only a consent step is not shown; the card and the kept decision say it.
- **While he works**, one **live line** replaces it: his mark at work (brass), what he is doing now in the present
  tense ("Looking at repair job 4475"), and a running timer. Only one thing moves on the screen.

### Choice cards (anything that needs your say-so)
Every card is one of six categories (the approval's `category`; worked out from its kind and arguments when missing),
and reads in about two seconds:
- **Header:** the category tile (48px, brass tint, a 26px icon: key, parcel, speech bubble, pen, two joined rooms, a
  new room); **his question** as the head, in the serif (the approval's `ask`); the tier line under it in the sans
  ("A new key", "An order to a supplier", "A text to a customer", "A change to your records", "A shortcut", "A new
  piece for the system").
- **Body, by category:**
  - **Key:** his reason as the lede, then **Opens** (green tick), **Stays locked** (a padlock; the changes in the same
    part of the system that stay shut, deny-list included) and **Each time** ("I'll still ask you first.").
  - **Order:** a slip: Item, From, and below a dashed rule the **Cost** in the system's currency, large ("£65.00"),
    with the unit price at the right ("£6.50 each").
  - **Text:** a phone-message panel: "To **Sofia Ferreira**", then the **whole message** as a bubble, never cut.
  - **Change to the records:** the facts as sent (Job, Status "booked → ready", Mechanic "Dev → Priya"); using a
    shortcut also shows its steps. Only a fact about money (Cost, Price, Total, Amount, Each…) takes the currency: a
    bare "Job 4481" stays a job number, never "£4481".
  - **Shortcut:** what it does, then **its steps as nodes** joined by arrows (Look up the repair job → Text the
    customer → Change the job's status; stacked on a phone), and Each time.
  - **New piece:** what it does, then the **tally** ("✓ 24 of 24 checks pass", with "Theo's 19 and 5 new, run on a
    copy"), What it reads, What it changes, If you change your mind; "See the change" folds the diff with its counts
    row ("3 files +147 −0").
- **Folded:** Technical detail (the endpoint and arguments), closed. The compact window leaves it out.
- **Footer:** how it may be answered ("Or just say “yes”." / "A new key needs a click, not a spoken yes." / "A
  change like this needs a click, not a spoken yes."), then **Not now** and the brass yes with **a specific verb**
  (the approval's `verb`: "Give him the key", "Yes, order them", "Yes, send it", "Yes, mark it ready", "Yes, make
  it", "Yes, add it"). Both 44px. Hover brightens; pressed gives 1px. The footer docks while the card runs past the
  fold, and a card arriving under the pinned request scrolls so its head stays in view.

### Once answered: a receipt or one kept line
- **A receipt** replaces an order or a new piece, in the place the question was asked: a neutral tile with a green
  tick badge, what happened as the title, how you answered ("With your click", "With your spoken yes") and the time.
  - **Order:** "Order no. 3 placed", Item, From, Each, and the total at the right.
  - **New piece:** "Added to the shop's back office", the tally, Reads, Changes, Files (each with its +/− counts) and
    **To undo:** "Revert commit `3f2a1c9` “Add GET /api/reports/workload/{day}”", for whoever looks after the code,
    and in the live app a quiet **Undo** after it, which opens Settings at What he can do with its confirm (see
    Settings). The replay has no Undo.
- **One kept line** replaces every other card: an icon, the decision in bold, a colon, the thing, and the time at the
  right. "**Key given**: ordering parts from your suppliers", "**Sent to Sofia Ferreira**: “Hi Sofia, your Giant
  Defy…”", "**You said yes**: Mark job 4475 ready", "**You said yes to a shortcut**: Hand back a bike in one step",
  "**Not now**: …". One line per decision, never a second one for the same yes.

### The build (and a connection) as a live plan
- A plan object in the column: his mark (brass, at work, while it runs), the name ("Making a weekly workload report,
  on a copy of the shop's back office"), what he is doing now, a stopwatch ("1:28") and "Step 5 of 9", a segmented
  bar (green done, brass now), then the steps as a checklist that ticks off from events, each with a short result and
  its time:
  1. Make a copy (Yours stays as it is), from \`growth.build.started\`
  2. Run Theo's checks on the copy (19 of 19 pass), from \`growth.build.baseline\`
  3. Read how it stores things (Theo's notes, the files), from steps with phase \`read\`
  4. Write the new piece (the files), phase \`write\`
  5. Write new checks (5 new, the file), phase \`test\`
  6. Run every check (24 of 24 pass), from \`growth.build.written\` and \`.tested\`
  7. Wait for your yes, from the build's \`approval.requested\` and \`.resolved\`
  8. Add it and restart, from \`growth.build.merged\` and \`system.restarted\`
  9. Find it again (It can do 24 things now), from \`synapse.built\` and \`growth.build.done\`
- When the card arrives the plan folds to its head and bar, so the plan and the card share the frame; it can be
  opened again. It folds for good when the next request starts.
- A connection is the same object with three steps: Start it, Read its code (Found 23 things it can do), Open what
  only looks things up (6 of 23, to start); its last line says what he may use.
- **It is alive the whole time it is on screen:** his mark at work in its head, the stopwatch, and a spinner on the
  step under way (the arc turns, 0.9s a turn). There is always a step under way while it runs: once Theo's checks pass
  on the copy, Read how it stores things starts at once.
- The plan replaces the live line while it runs.

### Results as stickers
Drawn from `tool.result.data` and left out when it is missing; one per batch of work, before his answer.
- **Hours against capacity** (any list with a capacity and a workload): a bar per person against a tick at their
  capacity; hours over it hatched in red, and the words "31 h of 20, 11 h over" (never colour alone). Halves as ½.
- **The jobs due:** number, the work in bold, whose bike under it, the mechanic and the hours; a job short of parts is
  tinted, with a warning and "Needs 2 brake pads (Shimano resin, pair), only 1 in stock" (from the job records he
  read after).
- **Anything else listed:** a small table of up to four columns and six rows, then "and N more".

### The request, pinned
While a turn runs and its bubble has scrolled out of view, "You asked" and the request (two lines at most) stay
pinned at the top of the column, so the request and its result share a frame at every width.

### Labelled waits
Every wait has a present-tense live line and a stopwatch: "Reading the shop's back office", "Joining the steps into
one" (Synapse composing, made from the system's own code), "Fitting the new key", "Adding it to the system",
"Restarting". After a yes the status moves on at once ("Going ahead", "Placing the order", "Sending the text").
When the model provider asks for a pause (a per-minute limit) or is busy, the wait is named too: "Waiting for Google
Gemini", with why as its step's sub-line ("It limits how often I may ask, so I'm trying again in 17 seconds"); once it
answers, the step stays as "Waited for Google Gemini". In a build, the step under way says it instead.

### Composer
- A white rounded slab (22px). The placeholder teaches: "Ask Barnaby anything, or hold Space to talk"; on a touch
  screen "Ask Barnaby anything".
- Bottom row: "+" (connect a system) on the left, a Space key hint (not on touch), and the primary control on the
  right: the brass **Hold to talk** pill (44px). When you type, it becomes a round brass **Send**.
- **Held** (the mouse or a finger down on it, or Space): the button is pressed in (1px down, a touch smaller and
  darker) for as long as it is held, level bars replace the mic, the label reads "Listening…", the composer border and
  status turn brass, and there is a soft halo. Letting go sends what was said; it lands as your bubble.
- **What he hears, live** (round 6): while it is held, the words he hears appear in the field, in ink 3 (the muted
  grey, #6A655B / #9A9488), word by word as the speech layer's partial transcripts come in; each new word fades in
  (0.16s). The field shows no placeholder while you hold, so the beat before you speak is an empty, brass-bordered
  field and "Listening…". Let go: the words stay; the final transcript settles them into ink; when your bubble lands
  they leave the field (0.18s, fading and lifting 6px) as the bubble rises. The bar says Listening until then. If a
  pause sends the first part while you still hold, its bubble lands and the field empties and keeps listening; if
  nothing comes of the words (no wake word, he is busy), they go after a few quiet seconds.
- **A long sentence** (v5 polish): the words wrap at word boundaries (never inside a word, unless one is longer than
  the line) and the composer grows to fit them a line at a time, up to three lines: the field is a 25px line inside
  3.5px above and below (one line is the 32px field you type in; two 57; three 82), and each new line eases in over
  0.2s (the app's ease) from the moment its first word comes in. Past three lines the newest three stay in view, the
  start fading off the top. Nothing else in the column moves abruptly: the composer grows upward and the thread keeps
  its foot on it, scrolling up by as much as it grows (a thread too short to scroll stays where it is). When the bubble
  lands, the words leave over the field as it closes back to one line, on the column's own glide, so the thread only
  ever moves one way.
- **Where the words come from.** The voice bot's listening layer (`voice/sherpa_stt.py`, the streaming sherpa-onnx
  server) turns each partial into a Pipecat `InterimTranscriptionFrame` (the segment so far) and each endpoint into a
  `TranscriptionFrame`. Pipecat's RTVI observer (on by default in its `PipelineWorker`) sends both to the page as RTVI
  `user-transcription` (and `user-input`) messages over the WebRTC data channel that `ui/voice.js` opens before its
  offer; `Barnaby.hear` puts them in the composer. `?voicesim=1` (or `?voicesim=<a sentence>`) stands in for the bot
  with the same messages when it isn't running. End to end, with the real bot: `tests/voice/e2e_live_words.js`.

### Inspector
- Quiet sections and rows (15px): an icon, a label, a right-aligned value or a small bar ("He can use 6 of 23"), and
  **Kept shut** with what stays shut for good. A one-sentence foot says how to talk to him. Where state lives, not
  where the story is told.
- **Changes** (it replaces the two lists "Keys you gave him" and "Made with your say-so": they were one history cut in
  two): every change to what he can do, oldest first, one row each, the brass icon of its kind, what changed in the
  owner's words, and under it when and whose yes:
  - "**Connected the shop's back office**", Thu 21:47, you connected it
  - "**Key given: ordering parts from your suppliers**", Mon 08:55, your click
  - "**Keys given: texting or emailing customers and changing a job's status**", Mon 14:20, your clicks (keys given
    for one request, within a minute, are one change)
  - "**A shortcut: hand back a bike in one step**", Mon 14:20, your click
  - "**A new piece: a weekly workload report**", Mon 16:16, your click
  - "**Key given: giving jobs to a different mechanic**", Mon 16:21, your click
  - The time reads "14:20" today, "Mon 14:20" within the week, "23 Nov" before. Whose yes: "your click", "your
    spoken yes", "allowed by your settings"; the app has no accounts, so it says "you". A "not now", and a change
    that didn't happen, add nothing. Orders, texts and changes to records are uses, not changes, and stay in the
    thread.
  - Built from the events: `system.connected` (the first connection); each yes (`approval.resolved`, with its `via`)
    is kept until the change it allowed is done (`growth.unlock.done`, `growth.compose.done`, `growth.build.done`). The live app has what the server replays on
    connecting (its recent history); the replay has the whole run.
- With no system the panel is closed (see Layout). If it is opened anyway, it is one section: "No system yet", what
  connecting does, and the brass **Connect a system**.

### What he can do
- **The floor plan first**, under each system's name and "He can use 11 of the 24 things it can do". It answers four
  questions in about two seconds, and the list under it stays the detail and the source of truth:
  - **What can he do?** Each area is a room with its plain name and an open-of-total count ("Workshop", "**6** of 7").
  - **What's locked?** A room he can use nothing in is hatched, with a padlock before its count ("**0** of 1").
  - **What changed?** A key (a brass disc) hangs at the door of a room he was given a key to; **New** (a brass pill)
    sits in a room holding a piece he built; a shortcut is a dashed passage between the rooms its steps go through,
    in the order of its `chain`.
  - **What did he just use?** The rooms this turn's calls went into (each `tool.call` mapped by its endpoint key; a
    shortcut walks its whole chain; asking for a key goes to that door) take the brass tint and his mark, live while
    he works and until the next request. The foot says it in words: "**Just now** Workshop and Workload".
  - The foot also explains only the marks on show ("Key given", "Shortcut: Hand back a bike in one step"); before
    anything has happened it teaches the plan: "Click a room to see what's in it" ("Tap" on touch).
  - **Tapping a room** scrolls the list to that area (the heading lands under the sheet's header; a focus ring only
    from the keyboard).
- **Where a plan comes from.** `ui/plans.js` holds hand-made plans, matched by endpoint keys (a plan applies when it
  places at least 80% of a system's abilities). The shop's is the film's building (`video/v2/look/worlds`, with the
  worlds2 canon), redrawn for the panel, not to scale: Counter (customers, texts and the till) by the front door on
  the left, Office and the kept room above the Workshop, the Stockroom and the Back door on the right; all 24
  abilities placed by key. The kept room is a dashed empty space until he builds something; the workload report makes
  it "Workload", anything else he builds there makes it "New pieces". **Any other system** is laid out automatically:
  one room per area (the list's grouping: the first path segment), rows of at most four, each at least as wide as its
  name at 15px at the narrowest panel, the rest of the row shared by how much each holds; more than eight areas keep
  the seven biggest and gather the rest in "Everything else". Its passages run along and then up or down.
- **Layers**, bottom to top: floors, passages, labels (each on a patch of its floor, so a passage never strikes a
  word), walls (1.5px ink 3; the outside wall 3px ink 2, with the doors cut out), keys. No room colours: the film's
  six hues stay in the film; here state carries the colour, and brass marks only what he did or was given.
- **The list** follows the plan's areas in the plan's order, each headed by its name, what it holds and its count
  ("**Counter** Customers, texts and the till 2 of 9"); shortcuts close it ("**Shortcuts** Several steps made one").
  Each ability has a state icon and a word: Can use (green check), Asks first (key), Kept shut (no-entry, struck
  through), Key given today, Added today. The words in every row explain the icons, so the app3 sheet has no legend
  box; the other looks keep theirs.
- **Changes**, the side panel's history, sits under the plan's foot only where there is no side panel (a narrow
  window, a phone, presentation mode): "**Changes** What changed, when, and whose yes", the same rows.
- Technical names are behind "Show technical names". The connect form ("Connect a system") is at the foot: **Its
  name**, **Its code (folder)**, **Where it runs (web address)**, with examples as placeholders ("e.g. Quorum") so
  nothing looks filled in. After Connect the form shows its progress: "Reading quorum…", "Reading quorum… found 13
  things", then what he may use.

### Welcome
- His mark at 64px, "Good day. What can I look into?" in the serif, one sentence on what he is for, the two controls
  (hold to talk, or type), and "Connect a system" when there is none. A connection replaces it with its plan.
- **What is replaced stays until it is replaced** (v5 polish): the welcome as the connecting plan (or your first words)
  rises, the thread as a new conversation's welcome rises, the one you were in as an earlier one reopens. What was
  there stays where it was and fades out under the column as the new rises (0.22s, the same ease, so the two together
  are never less than the whole): the column is never empty for a frame. Reduced motion: the new simply takes its
  place.
- **A new conversation's welcome** rises into the empty column: the same greeting, "Ask me anything about the shop's
  back office…", and **Earlier conversations** (the last three: a speech-bubble icon, the first thing you asked, when
  it was last used) instead of the controls you already know.

### Conversations
- **New conversation** (the top bar's pen on a page, beside light/dark) moves the thread into Earlier conversations
  and starts an empty one with the welcome. What he knows about the system belongs to no conversation and stays as it
  is: what he can use, the keys, the shortcuts, what he built, **Changes** and **What he can do**.
- An earlier conversation reopens from the welcome or from the side panel (**Earlier conversations**, under Changes)
  and carries on where it stopped; the one you were in takes its place among the earlier ones.
- While he works on a request or a card waits for your answer, the button waits too (dimmed; its tooltip says why).
- The live app remembers on this computer when each conversation was started or reopened, so after a reload the
  server's replay of its history splits the same way. (Barnaby's own memory of the talk is the core's: until the core
  starts a fresh session on New conversation, he still remembers what was said before.)

### Phone width
- The top bar keeps the mark and name, the system (ellipsed, never a stray glyph), the plan button as an icon, New
  conversation and the theme; while he works, the status takes the system's place (and, under 420px, the name's).
  No side-panel button (there is no side panel).
- Cards stack their facts and buttons; a shortcut's steps stack; the plan's results go under each step.

### Presentation and film modes
- **`?present`** (or `=full`): the full frame for captures: no top bar, the side panel closed (`&panel=1` keeps it),
  sized for 1280×720 CSS at 1.5× (1080p) or 2×; "What he can do" opens from the top of the frame. **`?present=compact`**: the small window on the 2009 desktop
  (`video/v2/look/shop-pc`, `#barnaby-client`, about 460×578 CSS at 1.5×), without the technical folds. In film mode
  `&top=1` keeps the top bar (someone clicks "What he can do" in it; at that width it is the plan icon, and the
  system's name beside it opens the same sheet).
- **`?film`**: a deterministic replay of a fixture (`&fixture=<url>`, default `/ui/fixtures/demo-run.json`). Nothing
  plays or ticks by itself; the cursor is hidden; animations stop unless the capture sets their phase. A capture
  script drives `window.barnabyFilm`:
  - `await ready`; `events()` lists `{index, id, type, ts, turn, data, summary}`.
  - `await seek(target, {open: ['a3']})` replays to the target and freezes. A target is an event id (its first
    event: a recorded answer shares its question's id), `'a3'` (that card asked), `'a3+'` (that card answered) or
    `{index: n}` (`{index: -1}`: before the first event). `open` keeps those cards open whatever the fixture says
    (two keys at once); their later consequences still apply. A system the run connects (it has a
    `system.connecting`) is not in the replay's state until its `system.connected`, so a run starts on the first-run
    page, as the live app does.
  - `arrive(sec, {glide, delay, from, to, last, nodes})` draws an arrival frame by frame: seek notes the column's
    scroll just before its target event and after it, and what the event added; `arrive(sec)` puts each new bubble,
    kept line, card, receipt, plan or sticker `sec` seconds into its 0.22s rise and the column `sec` into its 0.35s
    glide (the app's ease). `arrive(1)` is the settled frame. `last` is the scroll of the frame before (where what the
    arrival replaced was seen); a `delay` below 0 carries on a glide already under way.
  - `await play(target)` plays in compressed time to the target, then freezes; `answer('a3', true, 'voice')` answers
    an open card by click (default) or voice.
  - `hover(name, {card})`, `press(name, {card})`, `release()` put the hover or pressed state on a named button
    ("Give him the key", "Yes, add it", "Not now") or a selector; the connect form's own button needs its selector,
    `#connect-form button[type="submit"]`, because the name "Connect" matches the composer's "Connect a system" first.
    Each returns the element's box
    `{x, y, left, top, width, height}` for the drawn cursor; `box(name)` only measures.
  - `scroll(px | 'top' | 'bottom' | selector)`, `panel(true | false | 'auto')`, `sheet(true)` ("What he can do", at its
    top), `theme('light' | 'dark')` (as the switch sets it), `changes({key: 'Mon 08:55'})` (Changes, returned as
    `[{key, kind, what, who, when}]`; the film prints its canon time on each, by key: `connect:<system>` or the
    approval's id),
    `listen(true)` (Hold to talk held: "Listening…", no words yet; `listen(false)` lets go, the words stay until the
    bubble's seek), `type(selector | label, text)` (the connect form, a keystroke at a time).
  - **Live words:** `interim('Right. Barnaby, is it?')` shows those words in the composer; `interim({text, words, t,
    lag, fade, final})` shows the words of `text` (the line as written) heard by `t` seconds, on the voice's word times
    (`words`, `[["right", 0, .48], …]` from `video/v2/audio/voice/words.json`, the same clock as `t`): each appears
    `lag` (0.06s) after its spoken start and fades in over `fade` (0.12s); `final: true` settles them in ink;
    `interim(null)` clears. It returns `{shown, of, text, lines, field}`: the field grows a line at a time as the
    words wrap, each line eased over 0.22s from its first word's appearance (so give `words` and `t` with `final: true`
    too, and the growth runs on through the release). When a seek lands the bubble with the same words, `arrive(sec)`
    draws them leaving and the field closing back to one line over the glide; while the composer is taller than when
    the seek measured the column, `arrive` keeps the column's foot on it (the thread scrolls up by as much).
  - **What an arrival replaced** (the welcome under the connecting plan, a thread under New conversation's welcome) is a
    copy laid under the column where it was; `arrive(sec)` fades it out as the new rises, and drops it after.
    `moving()` reports it (`arriving`), and the field growing (`growing`).
  - **Hold to talk with the hand resting on it** between lines: `hover('#talk')` (hovered, not pressed; `release()`
    clears it). The capture (`video/v2/film/capture_app.js`) shows it hovered over the stretches the scene's hand rests
    there.
  - **Conversations:** `newConversation({when})` presses New conversation now (`when` labels the earlier one,
    "Yesterday, 16:21"); `seek(target, {split: [{at: <the event it was pressed after>, when}]})` keeps that split in a
    later replay; `conversations({0: 'Yesterday, 16:21'})` lists and labels the earlier ones; `reopen(id)`.
  - **Smooth scrolls:** `scroll(to, {t, dur, from, ease})` draws an eased scroll `t` seconds in (ease-in-out by
    default, or the app's), to a fraction of a pixel (the browser scrolls whole pixels; the column's items carry the
    rest). `to` is px, `'top'`, `'bottom'`, `'foot:<selector>'` (its foot 16px above the column's), `'head:<selector>'`
    or a selector (centred). Call it every film frame; without `t` it jumps, as before.
  - `moving()` says whether anything on screen moves at this frame (his mark at work, the level bars, a spinner, a word
    fading in, an arrival, an eased scroll): a capture writes every film frame while it does.
  - The floor plan's "Just now" shows only the current day's walk (any `today()` other than "today" clears it) and,
    live, only within 15 minutes of his last call while nothing is running.
  - `clock('16:16', {a1: '08:55'})` sets the time on receipts and kept lines (a card's own time by its id, over the
    default); `today('yesterday')` the word for when keys were
    given; `elapsed(41)` sets the moment so the live line reads 0:41 (the plan follows); `timer('1:28')` overrides
    every live timer's text; `phase(seconds)` sets the frame of his working mark, the listening bars and the spinner
    on the plan's step under way.
  - `await done()` resolves when the frame is settled (fonts, two frames): call it before each capture.
- **The replay** (`?mock=1`): K or P pauses (Space is hold-to-talk), 1–9 jumps to a turn, Y/N answers, R restarts;
  `?auto=1` approves after 1.2 s divided by `?speed`.

### Signature: Barnaby's mark
- **Drawing:** a counter bell wearing a bow tie. The knob, the dome and the base each stand clear of the next (gaps
  of 3.5 units on the 64 grid). The bow tie (two wings and a knot) is cut out of the dome, so the mark works on any
  ground and in one colour.
- **Files** (`ui/assets/`):
  - `barnaby-mark.svg`: master, 64 grid;
  - `barnaby-mark-16.svg`: drawn on its own 16-pixel grid with 1px gaps;
  - `barnaby-app-icon.svg`: ivory #FFF8EB on brass #AA7C27, 512 with 116 corners;
  - `favicon.svg`: the 16px version on brass, linked from `ui/index.html`.
  - In the page, the mark is drawn inline (mask `#bb-tie` in `ui/index.html`) so it can animate.
- **Sizes:** 16 (favicon, pixel-fitted), 18 (live line), 24 (top bar, margin), 32, 64 (welcome), 512 (app icon). At
  24–32px the tie reads as a light notch; the silhouette carries it.
- **Colours:** brass on ivory, light brass on charcoal; ink or ivory in one colour.
- **Working animation** (1.4s loop, live line only): the knob taps down 3.4 units at 14% and returns by 40%; the dome
  dips (scaleY .955 from the base); two sound waves ring off the dome's shoulders (fade in by 22%, out by 62%,
  growing 0.9→1.14). Reduced motion: still.
- The sheet showing every size, ground and phase: `video/v2/look/app3/icon-sheet.html` and `frames/app3-icons.png`.

## Do's and Don'ts

### Do:
- **Do** keep the work inline and collapsed in plain words; one live line while he works; the technical record two
  clicks down.
- **Do** set his words in the serif and everything you operate in the sans.
- **Do** keep every yes and no in the thread, naming the thing, before the work it allowed.
- **Do** keep the decision reachable: the card's footer docks while the card runs past the fold.
- **Do** say how a card may be answered: a spoken yes for ordinary changes, a click for keys, shortcuts and new pieces.
- **Do** show what he did as an object: a receipt, a plan, a result; the prose is his answer, not the record.
- **Do** keep light the default for the shop, with dark one switch away (`?theme=dark` or the bar's switch, remembered).
- **Do** honour reduced motion (everything still) and keep transitions at 150–220ms.
- **Do** keep the frame still when the state changes: nothing in the bar moves with the status, nothing in the column
  reflows when a new request starts.

### Don't:
- **Don't** bring back a separate trace column, a monospace log, italic serif, dark navy, or bubbles on both sides.
- **Don't** add a second brand colour, gradients, glows or glass; brass is the only accent.
- **Don't** animate anything but his mark at work, the spinner on a plan's step under way, the level bars while
  listening, the words fading in as he hears them (and the composer growing to fit them), and things arriving: a
  rise, the column's glide, what they replace fading out.
- **Don't** redraw the mark: no outline version, no tie without the cut-out, no ring arcs when he is idle.
- **Don't** put a kicker above a heading or a capsule around a state word.
- **Don't** promise what the app can't do. A key can be taken back and a build undone only in Settings, What he can
  do, each behind a confirm that says what will happen; a card says no more than that.
- **Don't** call Barnaby's new tests Theo's: "Theo's 19 and 5 new".
- **Don't** separate with "·"; use a sentence, a comma, or layout.
- **Don't** undo, take back or disconnect in one click: every one goes through Settings' confirm (Not now, and the
  verb).

## Settings and management controls

Settings is the app's one place for setting Barnaby up and for taking back what he was given. It is a modal sheet in
the manner of the Claude desktop app's settings: the section list down the side on the ground, the section on the
surface, a fixed header with the section's name and the close button, the rows scrolling under it.

**Sections.** Brain, Voice, Synapse and Systems are for whoever sets him up and may name technical things (a model id,
a key's name, a command to copy). What he can do and Approvals are in the household's words, as the rest of the app.
Look and Status close the list.

**The rules it keeps** (the same as everywhere else in the app):
- **Brass** only for the decision (Save, Start, the brass verb in a confirm), a control's own "on" mark (a switch, a
  radio dot, the slider's fill), the microphone level (it is the listening level) and focus. The section you are on,
  a chosen provider and the chosen theme are neutral: a surface-2 fill and ink for the section, a firmer ink edge for
  a provider, a raised surface in the theme's segmented control. Never a brass fill on a surface.
- **The floor**: descriptions, notes, fixes, state words and links are 15px; 14px only for the 600-weight group
  labels ("Model provider", "Microphone"). Code to copy is mono 13px in a 10px block with **Copy**.
- **Two voices**: everything is the sans except his own words. The first run is him speaking: his mark in the margin
  and, in the serif, "I need a model to think with. Choose a provider and paste its key here; it stays on this
  computer." with the quiet link "Already use Claude Code? Use its login instead." When the chosen provider takes
  no key (Ollama) and can't think yet, he says instead "I need a model to think with, and I can't use the one chosen
  just now. What to do is below.", and the provider's own row (Ollama: Not running, or Missing) carries the fix.
- **Shapes**: the sheet 16, grouped tiles (a provider, a confirm, a note) 12, fields 9, buttons the card buttons'
  (44px, 600 16px), code blocks 10. No blur behind the sheet: a plain scrim.
- **States** carry an icon and a word (Running, Stopped, Missing, OK), never a capsule, never colour alone; a section
  that needs a look carries a small warning sign in the list, in the bad colour, with "Needs attention" for a reader.

**Rows.** A label (15px, 500) and a line under it (15px, ink 3) on the left; the control on the right, or under them
when it needs the width (a key, a fix). Text fields that hold ids and addresses (a model, a base URL, a blend) take
half the row so a long id reads whole. A setting the server's environment fixes is shown switched off, and the
section says so once: "Set where Barnaby was started, so it can't be changed here: WHISPER_LANGUAGE." A key fixed
that way says it at its own field.

**Keys.** Saved: a padlock, "Saved, ends in …abcd", **Replace** and **Clear**. Typing: a password field and **Save**.
A value never comes back from the server, and nothing is kept in the browser.

**Brain** groups: Model provider (each provider as a tile; the chosen one's key, Model and Base URL), Claude Code
(the switch "Use your Claude Code login instead", the login's state, and while it is on, Model, the one model the
login uses for conversation and for Build, cleared for the default, and Test), and Advanced (the Build writer model,
for a model provider).

**Voice** groups: Listening (the engine; Whisper's model, device and language, a sherpa address, or Groq and its
key), Microphone (the device, a live level from "Test the microphone", echo cancellation, noise suppression),
Speaker (the device, "Play a test sound"), Conversation (Hands-free, the wake phrase), His voice (Barnaby's blend by
name, each Kokoro voice as "Daniel (British, male)", a custom blend behind "Custom blend…", a speed slider with its
value, "Hear his voice"), and the voice service (Running or Stopped, Start or Stop, Check). The devices and the
switches are kept in this browser; the rest on the server.

**Management.** What he can do lists the keys given, the shortcuts and the things he built, each with its verb (Take
the key back, Remove, Undo); Systems has Re-scan and Disconnect. Every one opens a confirm in place: the question in
bold ("Take back the key to changing a job's status?"), what will happen in a line ("Reverts commit `f4322e1` in
Theo's repo and runs its checks."), then **Not now** and the brass verb. The same actions sit, quieter, where those
things already appear (the floor plan's list in What he can do, the build receipt): the inspector's `.imore` action,
which opens Settings at the confirm.

**Where setup meets the thread.** A failure whose cause is setup (no brain, no key, Synapse missing, voice off) is
the usual error note, with its plain heading and what to do, and under it the app's own buttons, aligned with the
note's text: **Open Settings** (secondary) at the section that fixes it, and for voice **Start voice** (brass). An
answer allowed by the developer option reads "allowed by your settings", linked to Approvals.

**Code.** `ui/settings.js` and `ui/settings.css` build on app3's variables and components: `.set-btn` is the card
buttons' rule, fields share `.connect input`. Extend those shared rules for a new state; don't add parallel button
or field styles. `tests/ui/check_settings.js` checks the sections, keys, voice controls, locked settings, layout at
1280 and 390 in both themes, and the buttons' shared styling.
