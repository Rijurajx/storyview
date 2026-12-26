# Art direction and interaction guide

## Reference map

| Reference | Build from it |
| --- | --- |
| [01 · Time](references/01-web-time.png) | Two states of one river scene. Left chapter ticks, right solar arc, bottom timeline, floating letter, bookmark download |
| [02 · Board and letter](references/02-web-board-letter.png) | A sample memory opens into objects. The postcard folds and saves locally |
| [03 · App light](references/03-app-light.png) | Board canvas, open memory, photo timeline and independent song links |
| [04 · App dark](references/04-app-dark.png) | Reflection after leaving, inline AI with a source, optional model and backup settings |

All screens need both themes. These images show selected states. Keep navigation and control positions consistent when changing appearance. The reference copy, dates and counts are illustrative. Use accurate content, for instance “Do you ever fold the corners twice, too?” avoids assuming Dad taught the user. Design missing screens from the same components. The screenshots are references, not a licence for third-party tracks, fonts or other assets. Track provenance in ASSETS.md.

## Visual rules

Start with paper #FAF4E9, ink #18372C, muted ink #536459. At night use #0B1B1C, text #F6EBD9, sage #C0D39B. Amber #F7B958 is a decorative point of light. Sample and adjust against real photographs. Add a local scrim behind text as needed. Aim for 4.5:1 body text contrast and 3:1 for large type and essential controls. Avoid information conveyed by colour alone.

Use a locally bundled editorial serif for titles, readable sans for controls, script only for brief optional captions. Use scalable text, 8-unit spacing, large breathing room and 48-unit touch targets. Keep the sun over two ripples as the mark. Use torn paper only for objects people can open. No generic card grid, fluorescent gradients, repetitive pill menus or ornamental counters. One focal point per screen.

On the web, keep the river as the continuous backdrop. The bookmark opens platform choices. The chapter index supports direct navigation and browser history. Give the sun and moon direct activation as well as drag. On narrow screens collapse the index to a numbered chapter menu, keep the arc clear of the headline and put the timeline below the image. No scroll trapping. Ensure keyboard, focus, labels and alternative actions. Allow users to skip narrative animation.

In the app, put theme and sound preferences within reach from home and inside a board. Long-press or use a menu to rearrange. Tap to open. Provide accessible move, connect, unlink and reorder commands. Confirm destructive removal without accidentally deleting the media from the device gallery. Offer undo for reversible edits.

## Motion score

Bubbly describes the feel under the finger. Scenery is quiet and type stays stable. Use these timings as starting values, then tune on real hardware.

| Trigger | Response | Optional sound |
| --- | --- | --- |
| Press or release | Compress to 96% in 85 ms, release through 101.5% to rest in 240 ms | Soft water bead on committed tap |
| Link two memories | Thread follows finger, settles in 320 ms, one amber pulse | Two soft glass touches |
| Save a moment | A tiny firefly lifts from the stack and settles in 650 ms | Single warm droplet |
| Open a print | Lift edge, rotate towards level and expand in 360 ms | Paper slide |
| Fold a letter | Two folds in 600 ms, stamp settles once | Paper fold |
| Scrub time | Track the finger without delay. Blend on release in 450 ms | One soft tick at rest |
| Change theme | Move the sun with drag and blend sky, water and tokens in 800 ms | Crossfade ambience only if enabled |
| Idle | Scattered fireflies, slow water and one drifting envelope. Pause offscreen | Quiet seamless environmental loop |

Prioritise transforms and opacity, cap active particles and interrupt running animations cleanly. Target smooth 60 Hz interaction on representative phones. Measure long frames when panning and decoding photos. No essential action waits for a flourish. Reduced motion removes parallax, spring overshoot, auto drift and flips. Use instant transitions or a short dissolve. Provide pause and static scenes. Keep time and letter navigation usable.

## Sound contract

Use one local audio controller per product. Start muted on first use. A speaker button toggles output and opens an accessible panel with master, effects and ambience sliders from 0 to 100, separate switches and a preview action. Store previous nonzero values. Mute silences active sound immediately with a short click-free fade. Display current state and allow keyboard adjustment. Respect the device's silent settings. On web require explicit audio activation and handle denied playback.

Keep effects short and soft with rounded attacks. Avoid tones on scrolling, typing, hovering, every timeline tick or repeated AI text. Debounce rapid touches, cap overlapping sounds and prevent clipping. Crossfade environmental loops over 1–2 seconds. Pause ambience during voice replay and all audio during recording, interruptions, app backgrounding and page hiding. Never resume a voice note unexpectedly. Provide text equivalents. External song playback belongs to the chosen music app and is outside Storyview's volume controls.

## First slice · 25 December 2026
The opening uses a warm Hooghly scene, Lora regular and italic, chapter ticks, a paper bookmark and a folded envelope. The range selects only 2012 or 2026. Separate lighting controls preserve the year. The sky darkens through a filter and scrim. The narrow layout moves the scene and time control below the heading. Both products offer a still option and follow system motion reduction. The web panel opens from the speaker. Sound starts only by request. Mobile uses a 0.96 compression and damped release. The board currently has ordered taped prints and explicit thread actions. Drag physics, haptics, finely matched night art, independent ambient fades and voice interactions remain future work. Text stays legible without script fonts.

### River revision · supersedes the initial filter
Reference 02 sets the horizon and object arrangement across the site. Day and night use independent sky, shore and water lighting. A 1.45 s interpolation on the web blends through warm twilight. Dragging follows the pointer and releasing settles to one endpoint. Year remains separate. The Story photograph links to Boards. On Boards the large print and small ferry open separate memories, the envelope opens Letter and the record and waveform play river ambience. Web letter export is local. Motion preferences suppress decoration and animation. Native landscape crossfade takes 1.2 s. Private letters use unmarked paper so no fictional postmark is imposed.

### Capture, revisiting and reflection · 26 December 2026

Start from the memory. Keep its name and board visible above the camera so the destination is clear. Use an inset viewfinder on the current paper, text labels for switching lens and mode, an explicit shutter and a keep step. Follow capture with editable time, place and caption. A missing date stays unknown. A place can be just a name. Each return to Add builds up the same memory. Keep the printed photograph, playable rows, letter paper and vinyl on one vertical page.

Places opens a quiet list ordered by time within a name. Songs gives each track a record with the memories that use it. Opening a link still leaves playback to the user. Firefly shows its sources and never preselects a thread. A tap sets the focus. Each switch includes or excludes a detail. A question may help someone write, and their own words can join the memory. Avoid personifying a real person, presenting guesses as recollections or requiring a reply.

Keep backup apart from the act of remembering. Show the included data, lost-code consequence and folder boundary before saving. Accounts require a configured service and their own explicit actions.

### Conversations and drafts · 26 December 2026
Carry the current light and ink palette into the conversation. Use the subject's name as the page title, quiet text for the user and a larger italic response. Explicitly label the imagined voice. A memory writes like a letter, a place notices distance and return, a song uses short phrases and pauses. Allow Tender, Curious or Playful on each subject. Let a person start with their own words or ask for a question. Keep source excerpts on the page. Changing selection clears earlier turns.

Show an editable draft in When & where. Preserve existing words when appending, and require Save details. In dialogue, microphone input goes to a draft. Sending is separate. No autoplay, no synthesized imitation, no urgency. Closing or backgrounding the conversation clears it. The manual editor remains independent.

### Listening to a reply

Let the reader choose when a reply becomes sound. A place speaks a little more slowly than a memory. A song moves a little faster. Tender, Curious and Playful subtly adjust pace and pitch. The voice remains synthetic. Keep the reply readable when muted or when the device has no offline voice. Offer a sample sentence under Sound & light so the listener can check the voice without exposing personal material.

## One river, four banks · 26 December 2026 · Claude

This revision replaces the single scrolling home. The aim is that a person always knows three things: where they are, how they got here, and what they can do next.

### Finding your way
- **Boards, Moments, Places and Songs** sit in a floating bar. An amber light glides to the tab you are in. Each tab remembers its page. Tapping the tab again returns to its beginning.
- **＋** is always in the middle, within thumb reach. It names where the new thing will go before asking what it is, and lets you change that.
- The back button carries the name of the page behind it. Memories on one board also turn like pages, with "2 of 5" and dots.
- Browsing pages slide in sideways with a slight tilt, like paper. Focused tasks (write, record, date) rise from below and put the bar away.
- **⋯** always holds rename, song and delete. The same sheet, in the same place, for boards, memories, places and pieces.
- Long lists arrive a page at a time. Moments loads twenty at a time and marks each year.

### Never a dead end, never a scolding
Empty pages say what will gather there and how to begin. Errors say what happened and what still works. Words save as they are written, so leaving needs no warning. Deleting a board or memory says what goes with it, then still allows Undo. Counts are never streaks.

### Touch
Every control uses one `Bubble`: compress to 94%, overshoot slightly, rest. A selection tap and an optional water drop go with it. Both can be turned off. Lifting a memory from the table raises it and turns it a little. Reduced motion or Still scene replaces springs, drift and slides with short fades.

### Arrival
The native splash shows the mark on paper, or on night. The app continues that same frame: the sun rises, two ripples cross, the name appears, and it opens. About two seconds, skipped by a tap, a short dissolve with reduced motion. The icon is a paper boat in front of a low sun. Three welcome pages appear once, only for an empty library, and can be reopened from Settings.

### Feelings and seasons
Five seasons, including Monsoon. Six feelings: Warm, Calm, Joyful, Grateful, Longing, Heavy. Always chosen by the person, always removable, never guessed, never passed to Firefly. Each feeling has a colour and always its word.

### Voices, on the web
Three written conversations, each shown with the kept words it draws on. Captions appear in time, or all at once. Nothing plays by itself. Read aloud appears only when sound is on and the device has its own English voice.

## Website, rebuilt · 26 December 2026

Supersedes the fixed single-screen site, the left chapter ticks, the bookmark and the vertical sun and moon arc.

- **One page, seven stops.** River, bench, table, voices, the app, letter, closing river. The bottom bar is the app's own bar: same shape, icons and firefly. Get app sits in the middle.
- **Day and night.** Two complete palettes from packages/tokens, not a filter. Every colour is a registered CSS property, so paper, ink, sky and water travel together for about 1.8 s. The sun crosses a small window and becomes the moon. The choice is applied before first paint, so neither theme flashes. Follows the device until the visitor chooses.
- **The river answers.** A canvas draws light on the water, stars, fireflies and rings where it is touched. It stops off screen, in a hidden tab, with Still scene and with reduced motion.
- **Sound.** Silent until asked. One tune told twice, by day on piano at 60 bpm and at night slower, on flute. Every third pass the melody rests and the river is heard. Touches take their note from the chord that is playing, so a tap never clashes. Three levels: overall, music and river, touches.
- **Controls.** The app's soft pills with a quick press and a springy release, 44 px or larger. Everything draggable also moves with arrow keys.
- **Words.** Plain and short. State the release status honestly.

## Firefly and the player · 27 December 2026 · Claude

This replaces "never passed to Firefly" for feelings and "external playback is outside Storyview" for songs.

- **Talking.** One quiet page. Firefly's words are in the italic face beside its light, the person's are in a soft bubble. It speaks first with something that was really kept. At most one question, and none right after another.
- **Tone.** Short, plain, no advice, no poetry. It says when it doesn't know. A feeling the person chose may be mentioned as theirs. It is never guessed.
- **Beginning.** A single card on Boards with **Tell Firefly** and **Not now**. No badge and no streak.
- **Now playing.** The photo the song belongs to, taped, with the record turning behind it. The record rests with Still scene. The small bar sits above the tabs with pause and close.
- **Leaving the phone.** Before an online song plays, the page says which service will learn what.
- Titles use a line height of 1.34 so descenders are not clipped.

### One picture, three lights · 27 December 2026

Supersedes the timing and the closing river in "Website, rebuilt". The first and closing scenes each use a single picture lit as day, dusk and night, so nothing moves when the light changes. The change takes 3.4 s and slows in the middle, so dusk is seen both ways. Dusk is a passage, not a third setting. Sky, pictures, water light, stars and moon all read one clock, --night. The closing scene is the empty bench with the letter from the 2026 picture. On wide screens its words stand on the left, clear of the tree. Light and ripples stay on the water.
