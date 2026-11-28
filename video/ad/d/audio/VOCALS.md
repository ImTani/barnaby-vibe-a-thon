# Concept D: the director's vocal parts

Three short parts for the ad's song, shouted or sung by you, several times each. The score stacks your takes into a crowd:
each take twice, a few cents apart, a little timing spread, panned across the field. Nothing is used until a take exists,
so record as few or as many as you like and re-run `score_d.py`.

The times are on the clock of commit b5d6b8e (3:21.06). The song is in E minor at 168 BPM, so a beat is 0.357 s and a
bar is 1.429 s. The final chorus is a whole step up, in A major.

## How to record
- Play the guide in headphones: `.demo/review/ad/d_audio/vocal_guide.wav` (or the `.mp3`). It's the song with:
  - four clicks before every part (a one-bar count-in);
  - a short high ping on every entry;
  - the whoa-oh melody played loud.
- One performance per file. Leave a little silence before the sound; the score finds where it starts and lines it up
  on the beat.
- Mono is fine, any sample rate.
- Vary each take: step back or to the side, change the pitch of your voice, be a different person in the crowd.
- Save the takes as `video/ad/d/takes/vox_<part>_<n>.wav`: `vox_hey_1.wav`, `vox_hey_2.wav`, ... Then re-run
  `score_d.py`.

## 1. Hey! (part `hey`)
- **Words:** "Hey!"
- **Rhythm:** one short shout, right on the hit (the downbeat the band lands on).
- **Melody:** none; shouted.
- **Takes to stack:** 6 to 8.
- **Where it plays:** six places, the same stack each time.

| Time | Where |
|---|---|
| 0:19.94 | EP. 1's title slam |
| 0:46.73 | EP. 2's title slam |
| 1:08.87 | EP. 3's title slam |
| 1:34.59 | Fusion's HA! (the click on the card) |
| 1:44.59 | EP. 4's title slam |
| 2:23.51 | the evolution's reveal |

## 2. The name chant (part `chant`)
- **Words:** "BAR - NA - BY!"
- **Rhythm:** three syllables, one on each of three beats in a row (0.357 s apart). Each is short and punched, about
  half a beat; BY! is the loudest.
- **Melody:** none; shouted, anime-opening style.
- **Takes to stack:** 6 to 8.
- **Where it plays:** twice.

| BAR | NA | BY! | Where |
|---|---|---|---|
| 0:16.01 | 0:16.37 | 0:16.73 | the title card: the first chorus hits |
| 2:43.16 | 2:43.51 | 2:43.87 | ALL QUESTS CLEARED: the final chorus, on the key change |

## 3. Whoa-ohs (part `whoa`)
- **Words:** "Whoa - oh - oh - whoa - oh - oh / oh - oh - whoa..."
- **Where:** the final chorus's last two bars, from 2:51.73, right after Barnaby's "Guilty.". The last "whoa" is held
  until the band stops dead on the freeze at 2:54.79.
- **Melody:** it doubles the lead guitar's hook an octave lower, in A major. Sing one take per file, the whole phrase.

| Time | Note | Length | Syllable |
|---|---|---|---|
| 2:51.73 | G#4 | a quarter | Whoa |
| 2:52.09 | E4 | an eighth | oh |
| 2:52.26 | C#4 | an eighth | oh |
| 2:52.44 | E4 | a quarter | whoa |
| 2:52.80 | F#4 | an eighth | oh |
| 2:52.98 | G#4 | an eighth | oh |
| 2:53.16 | F#4 | an eighth | oh |
| 2:53.34 | G#4 | an eighth | oh |
| 2:53.51 | A4 | held to the stop (about 1.7 s) | whoa... |

- **Takes to stack:** 4 to 6. A take or two an octave up (falsetto) thickens it, if it's comfortable.

## What the score does with them
`score_d.py` (`vox_stack()`) does the following:
- levels every take;
- finds where each one starts and puts that on the part's time;
- stacks two copies of every take at every place: 3 to 9 cents apart, about 10 ms of timing spread, panned wide;
- adds a short room;
- record-stops the whoa-ohs with the band on the freeze.

The result is the `vocals.wav` stem next to the soundtrack.
