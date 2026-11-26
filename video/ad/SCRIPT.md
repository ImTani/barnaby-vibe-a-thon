# Barnaby: the product ad (draft 1, script gate)

**Target:** 110–120 s. This is the lead video in the submission and its job is to sell Barnaby. The story film
(5 min) stays beside it as the long cut, and the walkthrough comes last.

**Same world, sharper purpose:** the bike shop diorama, Theo's 2009 system, Martin, Barnaby. Lines in *italics* are
already recorded and reused. **New** lines are marked: Martin's are recorded by the director, Barnaby's by
ElevenLabs.

## The grammar (from the nine dissections)
Every exchange is three beats, and the picture moves with it:
1. **The room:** the request, with Martin's words as large captions (the film then works muted).
2. **Barnaby's world, the floor plan:** his thinking and his plan. This replaces the wait, since nobody watches a
   spinner.
3. **The real app screen:** the result. The request and the result share the frame, legibly, for 2 s or more.

Then, where it applies, **the proof lands in the world** with the product out of frame: a phone buzzes, a parcel
arrives, Priya grumbles.

Other rules:
- **Two typefaces:** Martin in a plain sans-serif, Barnaby in his serif with the brass bell beside it.
- **Synapse is shown inside the drawing, not in dialogue.** The plan carries a title block (drawn by Synapse CLI, from
  Theo's code, as an MCP server) and a revision table that gains a stamped row at each step: Ask, Unlock, Compose,
  Build. The overlay chips were rejected. The look-dev is in `video/v2/look/synapse/`.
- **The approvals are the headline.** No other ad we studied shows its AI asking first.
- **Sound:** a music bed under the montage and the gaps; the key exchanges dry; a true silence before "Fussy" and
  before the end line.

## Script (about 120 s)

### 0:00–0:16. Hook: the handover, and what this is
| Picture | Sound |
|---|---|
| Night. Theo's desk, the shop PC's nine tabs, "Reports: coming soon!!". His key drops onto the keyboard (`s2_key_lamp`). | THEO: *"I wrote it when I was fourteen, so be kind. Look after them for me."* |
| The bell wakes on the screen. **Floor plan:** Theo's code is read and the shop's rooms draw themselves. Six rooms light up (read-only); the rest stay grey. The title block reads *Drawn by Synapse CLI from Theo's code*, and revision A is stamped: 23 rooms, 6 open. | (music in) |
| Morning, the same desk. Martin's mug. | MARTIN (**new**): "I fix bikes. I don't do computers." |
| The real app: Barnaby's greeting. | BARNABY (**new**, 95 characters): "Good morning, Martin. Leave the computer to me. And I won't change a thing until you say so." |
| **Title:** *Barnaby. A butler for the software you already run.* | |

### 0:16–0:28. ASK
| Picture | Sound |
|---|---|
| Room, then Martin's caption. | MARTIN: *"Can you tell me what's due tomorrow — and are we short on anything?"* |
| Floor plan: Barnaby walks Jobs, then Parts. Real app: the answer, beside Theo's parts list with Anika's pads highlighted. | BARNABY: *"Five bikes due tomorrow. Only Anika's is a problem — her brakes need two pairs of pads, and we've one left."* |

### 0:28–0:42. UNLOCK
| Picture | Sound |
|---|---|
| Room. | MARTIN: *"Alright, order ten from Madison, then."* |
| Floor plan: a locked door, "Order from suppliers". Revision B is stamped: a key, Ordering, 0.4 s. | BARNABY (**new**, 72 characters): "Theo built the system a way to order. I'd need the key. Shall I?" |
| Real app: the **new key** card. "10 × Brake pads (Shimano resin, pair)", with the cost, £65.00, on its own line. The pointer hesitates, then Yes. | MARTIN: *"Yes."* |
| World: the Madison order confirmation in Theo's system (and, if it fits, Tuesday's parcel on the bench). | |

### 0:42–0:58. COMPOSE
| Picture | Sound |
|---|---|
| Quick montage: three bikes wheeled out; three receipts stack up, each reading "Texted, and marked ready". | MARTIN: *"Barnaby — Sofia's bike's done."* Then *"Kwame's."* Then *"And Jana's."* |
| Floor plan: the same four rooms walked three times. | BARNABY: *"That's three bikes handed back, and the same four steps each time. Shall I make it one?"* |
| The four steps collapse into one card, "Hand back a bike: one step". Revision C is stamped on the plan: a passage, made by Synapse Custom mode from the shop's own functions. | MARTIN: *"Can you?"* |
| World: a phone on a café table lights up: "Your Brompton's ready to collect: Spokes & Sprockets." | |

### 0:58–1:36. BUILD (the centrepiece)
| Picture | Sound |
|---|---|
| Room, then Theo's Reports tab: "coming soon!!" (since 2011). | MARTIN: *"Okay, who's got too much on this week?"* |
| Macro on the tab. | BARNABY: *"The system can't tell me — there's no report for it. Theo always meant to write one."* |
| Floor plan: an empty plot where a room was never built. | BARNABY: *"I could write it, if you like."* MARTIN: *"You can do that?"* |
| Real app: the offer card, with its promise lines (*on a copy*, and *nothing changes until you've seen it*). | BARNABY: *"With your say-so. I'll work on a copy — nothing changes until you've seen it."* |
| **Floor plan:** the new room drawn on tracing paper. **Real app:** the plan ticks off with a chime per step: a list, one step per line: *Read how Theo stores jobs ✓*, *Write the report on a copy ✓*, *Run Theo's 19 checks ✓*, *Add the new checks ✓*, *Waiting for Martin*. One readable code card for 1.5 s. | (music up, about 6 s) |
| **Receipt, full frame, held 3 s,** set as rows: written on a copy; 3 files; it only reads; every check passes (the count comes from the canonical run); to undo, revert one commit. | BARNABY: *"Done. It adds up each mechanic's hours, the way Theo's notes count them. It only reads, and all of Theo's checks still pass. Shall I add it?"* |
| Room. | MARTIN: *"Mm-hmm. Add it."* |
| The real **Build card**, "Yes, add it". The pointer waits. | BARNABY: *"That one needs your click, Martin. I don't change the system on a word."* |
| (0.6 s of silence) The click lands. Revision D is stamped: a new room, Workload, found by `synapse build --discover`. | MARTIN: *"Ah… fussy."* |
| **Theo's own app, same layout:** the Reports tab now reads Workload. Dev's row in red, 31 of 20 h. | BARNABY: *"Dev's carrying thirty-one hours against his twenty. Priya starts tomorrow — shall I give her the two wheel builds?"* |
| The data-write card, "Move 2 wheel builds: Dev → Priya", approved by voice. | MARTIN: *"Good idea."* |

### 1:36–1:44. The proof, the next morning
| Picture | Sound |
|---|---|
| Tuesday, Priya's bench, two wheels in the stand. | PRIYA: *"So you're why I've got two wheel builds on my first day?"* BARNABY: *"Guilty."* |

### 1:44–1:50. Any system (6 s)
| Picture | Sound |
|---|---|
| Lisbon: Theo's own desk. One line of type changes its last words: *Looks after a bike shop*, then *a crew's notes*, then *a render box*. The real connect form at a readable size. | (music) |

### 1:50–2:00. End
| Picture | Sound |
|---|---|
| Black, then: **He asks first.** | (silence) |
| End card, laid out in lines: *Every system deserves a butler. Even the old ones.* Then Barnaby, and the four verbs (Ask, Unlock, Compose, Build), each with its Synapse command. Then *Built on Synapse CLI*, the repo address, and *Barnaby's voice: ElevenLabs.* | (music tail) |

## Numbers
- **Runtime:** about 2:00 as written, with Any system held to 6 s. If it runs long, trim the "You can do that?"
  exchange (−4 s) or fold Any system into the end card (−6 s).
- **Words:** about 270, about 135 per minute. That's between "Dream Job" (128) and the salvage yard (167).
- **New recordings:**
  - **Martin:** 1 line.
  - **Barnaby:** 2 lines, 167 characters.
  - **Cast (Theo, Priya):** none; their existing takes are reused.
- **Real-app screens needed,** for the UI work:
  - the greeting
  - an answer beside its source
  - the new-key card with the Cost fact
  - the compose collapse
  - the offer card with its promise lines
  - **the live build checklist**
  - **the build receipt**
  - the Build card
  - the data-write card
  - the connect form

## Alternative cold open (instead of 0:00–0:16): "Or."
Claude's Super Bowl spot won by defining its product through what it refuses to do. Same idea, played straight, about
12 s:

| Picture | Sound |
|---|---|
| The shop PC. A generic AI chat, bright and eager. | GENERIC AI (another ElevenLabs voice): "Great question! I've updated your stock system, moved your database to the cloud, and emailed all your customers." |
| Martin, frozen. | MARTIN (**new**): "…What?" |
| Black. 1 s of silence. | |
| The bell wakes. | BARNABY (**new**): "Good morning, Martin. I won't change a thing until you say so." |

Then on to the title and ASK. It's funnier and sharper, but it spends 12 s on someone else's product and drops Theo's
handover. **Recommendation: the main open,** because the handover is our premise and it states the positioning
straight away. Keep "Or." for a 30 s social cut.
