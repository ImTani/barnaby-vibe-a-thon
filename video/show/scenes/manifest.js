/* The pitch film: the show's own scenes, for Barnaby's film engine (video/lib.js, components.js, main.js; see
 * video/FRAMEWORK.md), in the ad's look (scenes/look.css, scenes/look.js). show.html loads these files in order from
 * video/show/scenes/, and each registers itself with Scene({...}) on this one clock, and its beats (the segments the
 * steps play) with LOOK.beat(name, a, b); steps.js names them: film: B['F0.intro'].
 * The running order of .demo/pitch/SHOW_PLAN.md, after the presenter's review:
 *   F0 intro       0    to   3     (t = 0 is his mark and name, held before the start)
 *   F3 tracks      3    to  11.7   (five beats: one track lit each, all four, then all four connected)
 *   F1 problem    11.7  to  25.6   (F1 and F2 as one, four beats: the old code, three panels, Synapse, then Barnaby)
 *   F4 build      30    to  72     (the ticking checklist, about 40 s)
 *   F5 centre     80    to  88
 *   F6 close     110    to 118     (ends the film: its last frame holds)
 * FILM_DURATION is the film's length in seconds: main.js doesn't fade out a scene that ends there. */
window.FILM_DURATION = 118;
window.SCENE_FILES = ['look.js', 'f0_intro.js', 'f3_tracks.js', 'f1_problem.js', 'f4_build.js', 'f5_centre.js', 'f6_close.js'];
