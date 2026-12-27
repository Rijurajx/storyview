# Build queue

See QA.md for 25–26 December 2026 evidence. Track owner, status, dependencies, evidence and blockers alongside each ID. Split large items into subtasks before implementation. Done means tested with evidence. Preserve IDs when priorities change.

| ID | Depends on | Deliverable and acceptance | Status |
| --- | --- | --- | --- |
| 00 | — | Inspect workspace, read references, record toolchain and decisions. Create runnable app and site with documented commands | Done · Codex, runnable Android and web, iOS export only |
| 01 | 00 | Shared visual tokens, theme controls, accessible motion and audio settings. Values survive restart | Partial · Codex, settings persisted. Audio fades and assistive testing open |
| 02 | 00 | Local schema, media storage and fixtures. Migrations and interrupted imports tested | Implemented · Codex, schema and failure tests pass. Native interruption and iOS storage QA pending |
| 03 | 01,02 | First mobile slice from brief. Two linked memories, photo and text, independent songs, offline restart | Android rehearsal passed · Codex. iOS restart pending |
| 04 | 01 | First website slice. Responsive river hero, chapters, time, theme, sound and accessible alternatives | Chrome rehearsal passed · Codex. Screen reader, touch and other browser QA pending |
| 05 | 03 | Complete memory editing, letters, selected media, video, recording, feelings, undo and accessible board arrangement | Partial · Claude, free table with button equivalents, seasons, feelings, rename, delete with Undo and drafts rehearsed on Android. Real phone, TalkBack and iOS QA open |
| 06 | 05 | Place detail, timeline, map or offline place list, search, seasonal comparisons and meaningful empty states | Partial · Claude, Moments, Then & now, place pages and name search. Map omitted. Device QA open |
| 07 | 04 | Board and voice demos, floating letter, optional return state, local postcard export, closing scene and release-aware download | Partial · Claude, captioned Voices chapter added and tested in Chrome. Optional return state, Safari and touch QA open |
| 08 | 05,07 | Shared emotional motifs in the app, postcard import, fireflies, original soundscapes and touch feedback. Verify mute and motion | Partial · Claude, fireflies, touch feedback, shared springs and arrival. Postcard import and extra soundscapes open |
| 09 | 06 | Silent visit detection, delayed prompts and manual fallback. Field-test arrival, departure, denial and re-entry | Partial · Claude, visit rules tested in Node, permissions, region task and manual path written. No field test of a real arrival and departure |
| 10 | 05 | Optional on-device model and scoped reflection with source, opt-out, removal and offline tests | Partial · Claude, two model sizes, whole-library understanding, remembered talks, own first questions and private boards rehearsed on an Android emulator. Real phone, iOS and wider language QA open |
| 11 | 05 | Portable archive and validated restore. Optional selected cloud photo import with disclosure | Partial · Android file round trip and system pickers. Live provider and iOS checks open |
| 12 | 11 | Optional account backup and recovery after privacy review and successful encrypted restore tests | Prototype only · private loopback tested, disabled pending review and HTTPS device tests |
| 13 | 06–12 | Accessibility, performance, privacy, asset rights, production build and device QA. Reconcile site claims with shipped features | Open |

## Execution plan · Codex
00 establish npm workspaces and verify bundlers. 01 share appearance, motion and mixer values. 02 test schema upgrade, crash recovery and synthetic data on disk. 03 wire private editing and rehearse restart. 04 test the river controls in Chromium. Gate further tasks on their listed dependencies. Record device gaps separately.

### Reference-led redesign · implemented on web and Android · Codex
04/07 river and object interactions tested in Chrome. 03/05 materials checked in the Android emulator. See QA.md for captures and remaining device checks.

### Capture and local reflection · active · Codex
05/06 mixed attachments and timed place records, camera, selected imports, playback and recording. 10 source-scoped local model and replies. 11/12 rehearse encrypted recovery, keep account deployment gated. Preserve manual core.

### 10 · active · Codex · local media and dialogue
Implemented reviewed drafts, optional downloads and file installs, local CPU dialogue, selectable passages and temporary dictation. See QA.md for synthetic evidence, hardware gaps and remaining limitations. Keep this task partial.

10 · active · Codex. Add explicit offline spoken playback, verify mute and fallback paths and update recovery checks.
10 · partial · Codex. Implemented user-triggered spoken playback, settings preview, startup cleanup and coverage for encrypted caption recovery. Muted and unavailable paths verified. Keep audible synthesis and interruption QA open pending a device with installed voices.

### Scrapbook, navigation and Voices · Claude · 26 December 2026
05/06/07/08/09 and five reported fixes. See D21–D30 and the matching section in QA.md. Remaining: field-test visits, TalkBack and VoiceOver, large type on small phones, iOS native run.

### Firefly and music · Claude · 27 December 2026
05/10: requested by the user. See D34–D41 and the matching section in QA.md. Everyday talk reworked after the user tried it on a phone, see D43. Remaining: real-phone speed and memory, the Google Photos app, Spotify, in-app model download, iOS native run, TalkBack.

### Voice mode and Bengali · Claude · 27 December 2026
10: requested by the user. Built and passing on an emulator, see D44–D50 and the matching section in QA.md. Partial until tried on a real phone and heard by Bengali speakers. Remaining: earphone interruption, in-app download of the new packs, iOS.

### Speed, smoothness and Bengali listening · Claude · 28 December 2026
10: requested by the user. New engine, reading ahead, quieter threads and new Bengali ears are built and pass on an emulator, see D51–D57 and QA.md. Partial until timed on the user’s mid-range phone.
