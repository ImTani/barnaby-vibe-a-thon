# Continuity: the two desks

The canon for what's true when, who owns what, and what's on each set in each scene. The shop PC and Lisbon look-dev
frames (`video/v2/look/frames/`) are canon for anything they show. The script is `docs/script.html` (v2.1) and the
people are in `video/v2/WORLD.md`. The sets are `desk.py` (the shop) and `lisbon.py` (Theo's studio). Check every
render against this page.

**v4 (27 Nov, `.demo/review/v3_fix/FIX_PLAN.md` D1, D2, D6):** the shop PC's screen is one state function
(`video/v2/look/shop-pc/os.js`, its STATE CONTRACT and its v4 presets `thu-*`, `mon-*`, `dusk-*`, `tue-morning`): every 2D
desktop shot and every 3D glass shows the same state at the same moment, composited from it (no baked screen
textures). The taskbar clock, the clock and calendar gadgets, the app's stamps and the plan's stamps always agree.

## Dates and times (all 2026; Lisbon keeps UK time in November, WET = GMT)

| Scene | Where | Day and time | Source | On the set |
|---|---|---|---|---|
| 1–2 | Shop | **Thu 19 Nov, 21:47**, raining | shop-pc-03 clock `21:47 19/11/2026`, gadget "19 Thursday"; scene 2 on the shop PC: presets `thu-desktop` to `thu-closed` (Theo opens Barnaby and connects the back office at 21:47, the record's first row; after "Noted." the taskbar may turn 21:48) | wall clock 21:47; preset `night` |
| (off) | Shop | **Fri 20 Nov**: Theo's last day | calendar tab "THEO'S LAST DAY :(" on Fri 20/11; leaving drinks Fri 17:00 | corkboard calendar: 20 circled |
| 3 | Shop | **Mon 23 Nov, 08:52**: one click on the pinned bell opens Barnaby | shop-pc-12 clock `08:52 23/11/2026`; presets `mon-desktop`, `mon-bell-hover`, `mon-open`, `mon-side` | wall clock 08:52; preset `monday` |
| 4 | Shop | Mon 23 Nov: the key for ordering parts **08:55**; the order lands **08:56** (Theo's PO #3 created `2026-11-23 08:56:12`, beside Barnaby's receipt) | presets `mon-po-press`, `mon-po` (was 09:04 in v3) | |
| 5 | Shop | Mon 23 Nov, **14:20**: the keys for texting and marking ready, the hand-back shortcut; Sofia's 4475, Kwame's 4490, Jana's 4488, then Tom's 4481 handed back (texted, marked ready) | preset `mon-afternoon` (`handedBack` 0 -> 4): Ready to collect 8; the 16:16 report counts what's left, Dev 31 of 20, Ravi 10½ of 30 | |
| 6 | Shop | Mon 23 Nov: the empty desk **14:31** (Martin back at the bikes); dusk: the workload question and the click on "Reports (coming soon!!)" **16:14**; "Yes, add it" and the Workload report **16:16**; the two wheel builds to Priya **16:21** | presets `mon-afternoon-empty`, `dusk-jobs`, `dusk-soon-press`, `dusk-soon`, `dusk-workload`, `dusk-jobs-after` (v3 had the question at 16:08) | sunset ~16:00: 16:14 is dusk, the lamp goes on |
| (off) | Shop | **Mon 23 Nov, evening, before close**: Sofia, Kwame, Jana and Tom collect their bikes | Tuesday's Jobs page (preset `shop-tuesday`): Ready to collect 4 (Gareth, Marisol, Niamh, Chidi) | |
| 7 | Shop | **Tue 24 Nov, 08:34**, Priya's first morning | preset `tue-morning` (Jobs, Priya on 4471/4472, gadget "24 Tuesday", clock `08:34 24/11/2026`; Barnaby already open in his slot: Martin left it for her) | wall clock 08:34; preset `tuesday` |
| 8 | Lisbon | **Tue 24 Nov, 09:39**, Theo's second day (he started Mon 23 Nov at desk 14), the same morning as Priya's | lisbon-02 bar `ter 24 nov 09:39`; Quorum "Theo starts Mon 23 Nov, desk 14" | preset `day` |
| 9 | Shop | **Tue 24 Nov, 18:40**, closing; the PC asleep | (set choice) | wall clock 18:40; preset `close` |
| 9 | Lisbon | **Tue 24 Nov, 20:07**, leaving | lisbon-05 bar `ter 24 nov 20:07` | preset `night` |
| photo | Shop front | **Sun 14 Jun 2009** | the print's date stamp `'09 6 14` | Theo 14, Martin 44 (WORLD: 31 and 61 in 2026) |

## Barnaby on the shop PC (v4)

| What | Canon |
|---|---|
| The desktop icon | "Barnaby", the app's own icon (the ivory bell on brass, `ui/assets/barnaby-app-icon.svg`) at 48 px with the shortcut arrow, **column 2 beside Shop System** (logical 84,92). Theo installed it on Thursday before scene 1 (the browser covers it in scene 1). It stays there. |
| Thursday (scene 2, D1) | Theo's first time: a **double-click on the icon**. The window opens like Windows 7 (92% -> 100% and a fade, 0.25 s, the busy-ring arrow, the client blank ~0.3 s before the app paints) **maximised** (client 1280x657), **dark**: the empty page, Connect a system, connected (21:47). After "Noted." he switches the app to **light** (its own sun, top right), **restores it down into its slot**, and **closes** it before the lamp goes off. He pinned it while it ran: from then on the taskbar shows the bell pinned, not running. |
| Monday on (D2) | One click on the **pinned bell** (taskbar, after the spreadsheet button): the window opens **in its slot** beside Theo's back office (window 790,30 476x616; client 798,60 460x578), **light**, and stays there all Monday (scenes 3-6) until someone closes it on screen. It is never full-frame. Tuesday morning it is already open (Martin left it for Priya). |
| The window | Opaque title bar (this low-memory PC runs Aero with transparency off: no title bar shows what's behind it) with the 16 px bell and "Barnaby". Always above Theo's browser; a click on Theo's page gives the browser focus (active frame and taskbar button) without covering Barnaby. |
| The tray | The 16 px bell while Barnaby runs, left of the shop's sprocket. |
| The pointer | One per machine: the shop's 2009 arrow (the hand over Theo's links, the busy ring while an app starts), drawn by the desktop so it scales with the camera. It rests where the last action left it. |
| Theme | Follows the person: Theo dark (Thursday until the handover; Lisbon), Martin and Priya light. |
| The record (one record: the plan's band, the app's Changes list, the end card) | First drawing: Theo, Thu 21:47 (9.1 s). Ordering parts: Martin, Mon 08:55 (0.33 s). Texting, marking ready: Martin, Mon 14:20 (0.33 s). A shortcut, hand back a bike: Martin, Mon 14:20 (45 s). Workload, a new room: Martin, Mon 16:16 (0.44 s). Reassigning jobs: Martin, Mon 16:21 (0.36 s). |

## Who owns what

| Prop | Owner | Notes |
|---|---|---|
| The PC, monitor, keyboard (UK ISO, worn), mouse, speakers, lamp | the shop | every lead ends at the tower's rear I/O or the floor strip under the desk (see Cables). The mouse is a 2009 right-handed ergonomic, wired USB: silver palm cap over black, gloss-black buttons, rubber-tread wheel, two thumb buttons, on the old WHEELWRIGHT cloth pad (worn, front-right corner curling) |
| Dymo strip "DO NOT SWITCH OFF" on the tower front | the shop (years old) | red tape sun-faded, right end lifting; machine-embossed, nobody's hand |
| Pen pot (navy glazed, chipped at the rim) | the shop | in it, each leaning its own way: blue biro (cap posted), black biro upside down (cap lost), yellow HB pencil, black marker, yellow highlighter, orange-handled scissors, blue tyre lever, a red three-way spoke key hooked over the rim. A red biro lies in front of it, its cap pulled off beside it |
| Delivery note on the in-tray | the shop (Wheelwright, account SPO-114) | half out of the tray and askew, its front-left corner curling; "rec'd M." in Martin's blue Ink Free |
| Crumpled till receipt by the in-tray | the shop | Thursday and Monday only: Martin tidies it away before Priya's first morning |
| Waste bin under the desk | the shop | dark steel, a dent from the chair; crumpled paper settled in a partial layer, nothing above the rim |
| WORLD'S OKAYEST NEPHEW mug | Theo's, left behind for Martin | Martin's joke gift; Martin drinks from it from Monday |
| ~~BACK OFFICE key, split ring, round paper tag in Theo's hand~~ | ~~Theo → Martin~~ | **Cut in v4: the key drop is gone and the key is in no shot.** Theo's last act is the handover on screen (below). Frames that still carry it: `s2_key_lamp` from frame 21, `s3_timelapse` before its bloom (frame 91) |
| Headphones (teal velour pads, closed-back, swivel cups) | Theo | the lead enters the LEFT cup. Shop: put down flat on the desk in front of the tower, cups on their pads, the band's crown by the tower's right side, the lead curling round on the desk and hanging up to the tower's front jack; Lisbon: hung on a walnut stand (band on the cradle, pads facing in), the lead wound twice round the stem, the green jack resting on the base |
| Snake plant in a terracotta pot | Theo | shop: in the moving box; Lisbon: on the window sill ("plant survived the flight") |
| 2009 photo, walnut frame, easel back | Theo | shop: standing on the right of the desk; Lisbon: on the desk by the monitors |
| Moving box "THEO, LISBON" (plant, poster tube, hoodie) | Theo | Thursday only |
| Sticky note "Reports: coming soon (sorry Uncle M)" | Theo | the only sticky note in the film; Martin peels it off once the report is built (Monday). Written in black felt-tip: "Reports:" bigger with a quick underline, "coming soon", "(sorry Uncle M)" squeezed in smaller with a tiny sad face (`make_note.py` -> `note_theo.png`, mapped onto the curled note) |
| README (pinned) | Theo | item 2: backup USB stick, desk drawer 2; item 3: supplier logins in the red binder; item 4: never trust the stock count on a Friday |
| Backup USB stick, paper tag "BACKUP (Fridays!)" | Theo | desk drawer 2, left open, except on Tuesday morning when it's shut (Martin tidied up for Priya) |
| Corkboard calendar (Wheelwright, Nov 2026) | Martin's (red pen, Ink Free) | Mon 16–Wed 18 crossed off, Fri 20 circled "THEO'S LAST DAY :("; Martin doesn't cross days off, so it's unchanged on Monday/Tuesday |
| Reading glasses on a cord, rag, pencil | Martin | (the pencil behind the keyboard; the one in the pen pot is the shop's) |
| Job card 4478 (Anika Banerjee, Trek FX 3, brake bleed + pads F+R, 2 pairs, due Tue 24/11) | Martin's hand | matches the jobs list on the screens; the manila job cards are dog-eared at the bottom-right corner |
| Job cards 4471 (Rachel Okafor, front wheel build) and 4472 (Magnus Lindqvist, rear), Mech: ~~Dev~~ Priya | Martin's hand | the reassignment on screen (frame 08); left on the keyboard for her |
| Road helmet (matt white, coral accent, black EPS rim, twelve vents, retention dial), takeaway coffee "PRIYA", waxed-canvas toolroll | Priya | the helmet perches on the corner of the chair back, its unbuckled straps and buckle hanging |
| Studio badge (four lines: ANDORINHA, Theo Hartley, Pipeline, DESK 14), teal lanyard | Theo (Lisbon) | Quorum: desk 14; the to-do list: "badge, desk 14, wifi" |
| Pastel de nata on a pastelaria napkin, a bica | Theo (Lisbon) | to-do list: "find the good pastelaria (ask Inês)"; yesterday's bica left a faint ring on the desk |
| Laptop and its stand | the studio (Lisbon) | a one-piece bent aluminium stand (platform sloping up to the back, rolling over into a column that curves forward into a foot), silicone strips and a front lip; the laptop sits on it, lid at ~102° from the desk |
| Mouse (Lisbon) | the studio | a modern ergonomic wireless mouse, soft-touch graphite, knurled steel wheel, thumb wheel and two side buttons, USB-C charge port; its receiver is in the dock |

Handwriting: Segoe Print is Theo's (the sticky note, the box, the key tag, the CD-R in the photo, the BACKUP tag,
"SHELF A"). Ink Free is Martin's (calendar, drawer labels, binders, boxes, job cards). Mistral is the barista's (the
cup). Kristen ITC is a child's (the thank-you drawing). Nobody else's hand appears.

## What's on the set, scene by scene

| Prop | Thu night (1–2) | Mon (3–6) | Tue (7) | Shop close (9) | Lisbon day (8) | Lisbon night (9) |
|---|---|---|---|---|---|---|
| Screen (all 16:10, filling the panel) | the live shop-PC state: the nine tabs (scene 1); the empty desktop, then Barnaby maximised and dark; light, in his slot; closed, the bell pinned (`thu-*`) | Theo's Back Office with the pinned bell; from 08:52 Barnaby in his slot beside it, light, all day (`mon-*`, `dusk-*`) | Jobs (Tuesday) with Barnaby open in his slot (`tue-morning`) | shop-asleep (Barnaby's bell, ~10% of the height, bottom right) | lisbon-02 main / studio / laptop (`ter 24 nov`); Theo's app dark | lisbon-05 (dimmed) |
| Desk lamp | on (Theo switches it off after the handover) | off (daylight); on at dusk, scene 6, before the workload question | off | **off** | n/a | n/a |
| Tower power LED | blue | blue | blue | **amber** (asleep) | | |
| Drawer 2 (USB stick) | open | open | shut | open | | |
| Key + tag on the keyboard | **never (v4: the key drop is cut)** | | | | | |
| Headphones | ✓ desk, plugged in | | | | ✓ on the stand | ✓ |
| Photo frame | ✓ | | | | ✓ | ✓ |
| Crumpled receipt by the in-tray | ✓ | ✓ | | | | |
| Moving box with the plant | ✓ | | | | plant on the sill | plant on the sill |
| Mug | cold coffee | tea | half-drunk tea, moved beside Priya's cup | empty | | |
| Sticky note on the bezel | ✓ | ✓ | **gone** | gone | | |
| Glasses | | on job card 4478 | | **folded on the keyboard** | | |
| Rag | | ✓ (slid out of frame for the x_mug_dawn match cut) | | | | |
| Pencil | | ✓ | ✓ | | | |
| Priya's helmet, cup, toolroll, cards 4471/4472 | | | ✓ | | | |
| Chair | by the box | same | pushed in by the pedestal, the helmet perched on its corner | turned in | | |

Always on the shop set: the service bell and its RING FOR SERVICE card (on the counter), the corkboard, the shelf, the
cables, the workshop through the door, the pen pot and the red biro in front of it, the delivery note on the in-tray, the
bin's rubbish, the Dymo strip.

## Wear (pass 4: materials, not props)

Procedural and per object, the same every run (`weather()`/`weather_all()` in desk.py, rule tables `WEAR_RULES` and
`LISBON_RULES`): roughness breakup everywhere; fingerprints and smudges on gloss plastics, the monitor bezel and (faintly)
the LCD glass; fine scratches and scuffs on plastics, metals and the floor; worn, paler edges on the desk, shelf and
trim; dust on whatever faces up where nobody wipes (the monitor's top, the tower's top, the shelf and what's on it, the
rails, the radiator); paper yellowed at the edges by age (the README and calendar nearly new, the thank-you drawing and
the binder labels old); Martin's old labels with their marker faded. Permanent marks on the shop desk: two overlapping
cup rings by the mug's spot (1.67, 2.29), one by the keyboard (1.22, 2.40), the varnish worn pale along the front edge.
Cork: pin holes, two darker unfaded ghosts of old notices with their old pin holes. Floor: a worn path from the
workshop door to the chair, caster arcs round the chair, dust along the skirting. Lisbon is two days in: the desk is
nearly clean (one faint bica ring), the old building isn't (crazed azulejos with the odd chipped corner, a worn floor).

## The parts cabinet agrees with Theo's parts list (shop-pc-03b)

The list says where things are kept, so the drawers carry those numbers in Martin's hand: **1 BRAKE PADS** (pulled
out: ONE pair of resin pads with their spring, in a zip bag), **2 CABLES** (gear cable sets), **3 BAR TAPE**,
**4 CHAINS / CASSETTES** (a cassette 11-32 box, two X11 chain boxes), **6 TUBES / SPOKES** (boxed 700x25c tubes and a
banded bundle of 292 mm spokes), **7 BB** (HT2 boxes and a loose BB). Drawer 5 isn't on the list: it holds **BELLS**
(counter sales). The small unnumbered drawers are M5 BOLTS, SPOKE NIPPLES, BEARINGS and VALVE CORES. The wall shelf is
labelled **SHELF A** and holds the spare headset ("headset: shelf A"). Shelf B (brake fluid, tyres) and the cupboard
(rims) are in the workshop, not on this set. On Tuesday morning, drawer 1 still has one pair: Monday's Madison order
(10 pairs, next-day delivery) hasn't arrived by 08:34.

## Cables (nothing ends in space)

Shop: keyboard (purple PS/2), mouse (USB), speakers (audio to the green jack, USB power) and VGA run behind the monitor
to the tower's rear I/O. Mains (tower, monitor, lamp) drop down the 2 cm gap between the desk and the wall (the desk
stands against the skirting) to a four-way strip on the floor, which plugs into a double socket under the desk. The
headphones plug into the tower's front jack. The workshop work lamp runs down its arm to a socket behind the bench. The
radio is battery-powered. Lisbon: both monitors' DisplayPort and power run down the arm into the grommet and the tray
under the desk; the laptop's USB-C goes to the dock; the keyboard (orange coiled lead) and the tablet go into the dock;
the dock goes to the grommet; the tray's strip goes to the wall socket; the mouse is wireless (receiver in the dock).

## Open questions for the director

- (v4) Scene 2 runs from about 21:47:05 to past 21:48: the taskbar may read 21:48 after "Noted." while the set's wall clock
  stays 21:47 (a minute hand's width; the record's first row stays Thu 21:47, when he connected).

- The close in the shop is set at 18:40 (a set choice; no screen shows the time). Lisbon's close is 20:07.
- Shelf B (brake fluid, tyres) and the rims cupboard from the parts list are not on this set; a workshop shot would
  need them.
