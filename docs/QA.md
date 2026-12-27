# Verification log

Original planning checklist follows. Results appear below. Add date, task, revision, exact command or steps, device, expected and actual results, evidence path, pass/fail and follow-up. Distinguish simulated from physical-device results. Use only fictional test data.

- Offline cold start, first memory with no permissions, real persistence after force-close, disk full, deletion and migration.
- Different song links on board and photo, independent removal, invalid URL, no preview requests, explicit external handoff.
- Both themes across all screens, small and large phones, desktop and narrow web, text scaling, VoiceOver/TalkBack, keyboard, contrast and reduced motion.
- Audio off on first load, silent mode, slider persistence, rapid taps, microphone recording, interruption, backgrounding and no autoplay.
- Walk through quick pass, meaningful visit, delayed exit, re-entry, duplicate events, quiet hours and disabled permission. Verify no arrival alert.
- Prove blocked AI access outside selected scope with a unique synthetic phrase. Revoke, delete source and remove model. Test unavailable hardware.
- Inspect network activity and backups with private fixtures. Confirm no content sent during normal local use. Check explicit transfers separately.
- Verify local web postcard export and app import. Tab order, time controls, scene fallback, links and download status must work without motion.
- Compare screenshots to reference compositions. Benchmark canvas interaction and scene transitions on physical devices. Report untested targets.

## 25 December 2026 · Codex · unversioned workspace

Run from Storyview. See README for native commands, versions and prerequisites. Only synthetic inputs used.

| Scope | Check | Result |
| --- | --- | --- |
| 00–02 | npm run check and npm test | Both TypeScript projects passed. Four Node tests passed including transactional rollback, rejecting newer DBs, migration with existing data, on-disk reopen, settings, invalid songs, link integrity and simulated interruptions before rename and after rename. Node prints a module inference warning. |
| 00–04 | npm run build then npm run browser | Production Next build and Chrome passed at 1440×900, 820×844, 390×844 and 320×844. Reduced motion, initial silence, year keyboard step, day and night, audio play and mute, volume reload, menu and history, letter and release bookmark, horizontal overflow and external HTTP request check. See [day](evidence/river-1440day.jpg) and [night](evidence/river-390night.jpg). |
| 00–03 | README Android build, ARM64 Pixel_8_AOSP API 34, no Metro | Gradle release built and installed. No runtime gallery, mic, camera or location grant. See offline rehearsal below. |
| 05 | adb install -r of v2 build over v1 | Prior note and photo remained visible. Added letter “Dear river”, moved second note up and undid reorder, edited “Fold twice” to “Fold twice again”. Verified UI hierarchy. Created Garden, Rose with note Pink, Petal, added thread and saw link to Rose. |
| 01 | Change light, still and master to 28, force-stop and reopen settings | Light, still and 28 persisted. Fresh install defaults muted. Preview changed to Stop river and mute restored Unmute & preview. Emulator audio output disabled. After fixing light status icons, rebuilt and inspected [settings](evidence/android-settings.png). |
| 00–03 | iOS prebuild, xcrun swiftc -frontend -parse ios/Storyview/AppDelegate.swift and Expo iOS export from apps/mobile | Passed generation, Swift syntax and bundling only. No CocoaPods, native compilation or launch. |

### Offline Android rehearsal
1. In a disposable test emulator disable Wi-Fi and data with `adb shell svc wifi disable` and `adb shell svc data disable`. From the project root run `adb push apps/web/public/2012.jpg /sdcard/Pictures/story.jpg` then `adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/story.jpg`.
2. Launch the local release variant. Copy sample, link Water to https://example.org/water on By the river, open Paper boats, add “Fold twice” and choose the staged image. Open photo and link Rain to https://example.org/rain. Switch to dark and still. Do not follow links.
3. Run `adb shell am force-stop local.storyview.dev`, then `adb shell am start -n local.storyview.dev/.MainActivity`. Reopen from My boards. Observed Water, linked The last ferry, note, image and Rain. [Board](evidence/android-board.png) and [photo](evidence/android-photo.png) captured after restart on v1. Repeat the complete sequence on the final v2 build and iOS before release.
4. Initial import failed when checking length before Expo's asynchronous copy completed. Awaiting copy and using moveSync fixed the retest. DB interruption cases use simulated faults. Physical process kill mid-copy, OS purge and disk exhaustion still pending.

### Open verification
No physical phones, assisted navigation, true revoked access, silent switch, actual sound quality, background interruptions, mobile network capture, OS restore, desktop screen reader, browser engines beyond Chrome, frame timing or exhaustive scale and contrast checks. No permissions requested is distinct from explicit denial. Recheck config plugins after SDK changes. Device testing must use fictional material until privacy review.

## Reference 02 pass · 25 December 2026 · local workspace
- npm run check and npm test passed, 5/5. Migration test confirms no artwork for manually named or older boards. Web build and npm run browser passed 1440×900, 820×844, 390×844 and 320×844 after correcting covered click targets and narrow overflow. Production Chrome used reduced motion. Checked midpoint opacity during drag, year keyboard, both day and night buttons, record playback controls, opening the print and cycling memories, envelope, draft editing, PNG download event and filename. No remote requests observed by test. The download test does not compare pixels. [Boards](evidence/web-board-day.jpg), [Letter](evidence/web-letter-night.jpg), [narrow board](evidence/web-board-narrow.jpg), [narrow letter](evidence/web-letter-narrow.jpg).
- Rebuilt ARM64 release and installed on temporary API 34 Pixel 8 AOSP with Wi-Fi and mobile data disabled. Fixed intrinsic bitmap overflow and cropped paper backing after inspecting native captures. Copied sample, opened Paper boats, switched lighting, added fictional letter. Selected a staged copy of bench.jpg through system picker and opened photo. Force-stop, reopen and check the chosen cover and thread. [Day](evidence/android-finalday.png), [night](evidence/android-finalboard.png), [memory](evidence/android-finalmemory.png), [photo](evidence/android-full.png), [after restart](evidence/android-afterrestart.png).
- Expo iOS export passed after final native edits. Native iOS run and physical touch, screen readers, silent switch, OS backup, frame pacing and Safari remain open. Chrome midpoint checked via mouse. No physical gesture or audio fidelity results.

## Mixed memories · 26 December 2026 · Codex

- Node 24, npm run check and npm test passed (8 cases). Tests include v3 → v4, date validation, shared place ordering, song grouping, thread isolation and revocation, provider URL construction, encrypted media round trip, altered or truncated input, wrong key and transaction failure. Node warns about inferred module type. The injected test cipher uses Node crypto. Native Expo encryption checked separately.
- Disposable API 34 ARM64 AOSP emulator, synthetic files, no host audio. In Paper boats capture a virtual scene, keep a photo, then add a [video](evidence/android-camvideo.png) and [voice note](evidence/android-playvoice.png), assign River, select the staged river.wav via Files. Verify [mixed entries](evidence/android-list2.png), [video](evidence/android-playvideo.png) and [local audio](evidence/android-wave.png). Counters advanced for all three offline. Audio quality, front lens, GPS, denial, third-party cloud pickers, multi-select on hardware and provider streaming remain open.
- Offline, generate a disposable recovery code, save the encrypted file in a dedicated Documents subfolder and select that 3.02 MB file for restore. App reported one new board. [Two boards](evidence/android-restored.png) persisted after reinstall with data retained. Code and archive excluded from evidence. Rehearse on a second physical device before release.
- The model download needs network. Earlier Android rehearsal verified download, disabled networking, selected Paper boats and the notebook note and ran inference. A question referenced the notebook and paper boats. Saved the tester’s reply as a note. Evaluate inaccurate, sensitive and multilingual output separately.
- node services/check-vault.mjs passed with disposable bytes over loopback. Invalid bearer, missing account, duplicate, isolation, replacement, invalid content, retrieval and deletion covered. No external service or native HTTPS session tested.
- Prebuild regenerated the Android project after blocking SYSTEM_ALERT_WINDOW. The merged release manifest has allowBackup=false, camera, microphone and foreground location. No broad storage, gallery, overlay or background location permission. This is a configuration check only. iOS export passed. Web production build and Chrome regression passed at 1440, 390, 320 and 820 px.
- Final ARM64 build installed over the test app with data retained. [Home](evidence/android-latest.png) and the verified model survived. [Songs](evidence/android-songs.png) opened a 12-second local track. [River](evidence/android-places.png) listed video and voice entries from both copies in reverse time order and opened video. Restored boards currently share the original display title, so identical copies can be hard to distinguish.
- After download, disabled data and Wi-Fi for verification and inference. First network attempt before connectivity stabilized failed gracefully. Retrying worked. On the emulator verification took roughly two minutes. Selected the notebook note and the linked ferry note. The initial label credited only the focus despite a question about oars. Fixed by using the same bounded excerpts for display and inference, with a regression test for preview boundaries. Rebuilt, reran offline and checked [both excerpts](evidence/android-firefly.png). Small model sometimes emphasizes the secondary source. [Clear access](evidence/android-cleared.png) reset all toggles, hid the linked entries and cleared the question. Confirmed Remove model returned to download and manual writing.

## Media understanding and conversations · 26 December 2026 · Codex

- Android API 34 ARM64 disposable emulator. Host microphone disabled. Native local module, whisper.rn 0.7.4, buffer 6.0.3 and llama.rn 0.13.1. Initial JS bundling failed until buffer was supplied for safe-buffer. Initial model cleanup followed the moved file and removed installed models. Restricted deletion to staging and picker cache. Retested Voice download, then disabled both Wi-Fi and cellular data. Selected verified vision pair and chat file from Android Files. All three [models installed](evidence/android-installed.png) across app updates. Model weights and test media kept outside repo.
- Fictional spoken sentence generated with macOS say, encoded to AAC M4A and muxed into a test clip with ffmpeg. [Audio](evidence/android-transcribed.png) and [video audio](evidence/android-videospeech.png) matched both sentences. Reviewed and appended the audio transcript and saved River. [Photo](evidence/android-described.png) identified boat, bridge and sky. [Six-second clip](evidence/android-changed.png) contained three successive local images. At 0.6, 3.0 and 5.4 seconds the model distinguished boat, hands holding paper and bench. Saved the reviewed draft. No inference of movement verified. Distinguish fixture recognition from accuracy in daily life.
- Earlier memory chat with a selected video frame invented a sky color during follow-up. The revised heuristic rejects several unsupported English details using only selected text and user messages. It is incomplete and language-specific. Long captions are now split into passages. Appended audio transcript initially leaked into the local song name. Separated track title and transcript in Details and Songs, retaining v4 storage. Confirmed song chat opened with only the title, zero selected sources.
- Changed River to Tender. After reinstall with retained data, tone persisted and grants were empty. Selected the audio caption. [Question about the ferry](evidence/android-riverfinal2.png) and [follow-up](evidence/android-riverfinal3.png) ran offline. Tested Keep my words. Also typed into a [song conversation](evidence/android-songreply.png) for a synthetic local audio entry, with no music fetched. Responses can be generic or repetitive.
- [Denial](evidence/android-denied.png) left typing available. Android permission activity cleared the temporary session. Added warning before permission. Granted one-time access, reopened Record a message, captured [silent input](evidence/android-silent.png) and confirmed [no transcript](evidence/android-silence.png). Actual speech through a physical microphone, multilingual quality, audio routes, real library formats, low-memory devices, cancellation races, accessibility and iOS native runtime remain unverified.
- npm run check, npm test (12/12), Android assembleRelease and install -r and Expo iOS export passed. Isolated Swift decoding and digest methods typechecked against iPhoneOS with a deprecated AVAsset track lookup warning. No CocoaPods or end-to-end iOS build. npm install reported seven dependency advisories. Triage before release.
- On the final installed build revoked RECORD_AUDIO for the disposable emulator app, reopened Songs and confirmed the [warning](evidence/android-warning.png) before the microphone request.

### Spoken replies · 26 December 2026

Codex ran npm run check, npm test (13 passed), Android ARM64 assembleRelease and adb install -r, and Expo iOS export. Tests cover tone, zero volume, mute, staging cleanup and round-trip preservation of reviewed captions while excluding tone settings. The standalone Swift ReplyReader typechecked with the iPhoneOS SDK. On the offline AOSP emulator open Sound & light and scroll down. [Mute on](evidence/android-muted-replies.png) hides the voice preview. Turn mute off and tap Preview spoken replies. [No engine](evidence/android-speech-fallback.png) reports the missing voice without trying a cloud fallback. The AOSP image had no TTS service and host audio was disabled. Audible synthesis, end-of-speech events, voice quality, network observation, interruption and volume on real phones are unverified. On a physical test phone use installed offline voices and synthetic text. Exercise rapid switching, stop, mute, screen lock, recording and removal of the voice. Check native iOS builds and system silent switch.

### Android package verification · 26 December 2026

The 0.1.0 development APK is 165974881 bytes. Android SDK build-tools 37.0.0 apksigner verified the v2 signature with one Android Debug signer. aapt reported local.storyview.dev, version code 1, arm64-v8a, minimum API 24 and target API 36. The copied artifact matched the build output SHA-256 in README. npm run check and npm test passed again with 13 tests. This verifies packaging and the existing test suite. The physical device checks above are still open.

### Compressed Android package · 26 December 2026

Built with the README ARM64 command and the additional Gradle flag `-Pexpo.useLegacyPackaging=true`. The 76,880,377-byte APK passed signature verification with the same debug certificate. Fresh Android API 34 ARM64 emulator with Wi-Fi and cellular off. Installed by adb, cold launched and opened Copy sample · By the river. Physical phone and Drive installation remain unverified. The screenshot of the stalled transfer showed a progress bar without an installer error.

## Scrapbook, navigation and Voices · 26 December 2026 · Claude

Automated: npm run check, npm test (26 passed), node services/check-vault.mjs, npm run build, npm run browser at 1440, 390, 820 and 320, Android ARM64 assembleRelease and iOS JS export all passed. New Node tests cover v4 → v5, exact undo, table layout, partial dates, drafts, visit rules, missing media, the multilingual reply check and the page stacks.

Android 14 AOSP emulator, airplane mode, synthetic content, mostly with system animations off so labels could be inspected:

- Splash, arrival and welcome, day and [home](evidence/scrapbook-home.png), [night](evidence/scrapbook-night.png). Text at 160% on Boards, a board, a memory and the ＋ sheet.
- [Dragging](evidence/scrapbook-drag.png) with a following thread, and the [button equivalents](evidence/scrapbook-arrange.png). [Feelings](evidence/scrapbook-feeling.png), seasons and [partial dates](evidence/scrapbook-when.png). [Then & now](evidence/scrapbook-thennow.png) and the single-season empty state.
- Typed words, left the page, force-stopped the app, resumed and kept them. Unsaved date details asked before leaving.
- Deleted a memory and [undid it](evidence/scrapbook-undo.png), thread included. Deleted a restored board.
- Two photos from the system picker, then the [media pager](evidence/scrapbook-media.png).
- [Interrupted recording](evidence/scrapbook-interrupted.png): left mid-recording, returned, kept three seconds.
- Removed one stored photo by hand. Backup [named the gap](evidence/scrapbook-missing.png), saved the rest and restored a separate board.
- [Manual visit page](evidence/scrapbook-visit.png).

Android 14 with Google Play services, read-only image, simulated position: [the explanation](evidence/scrapbook-invite.png), then invitations turned on and the region was listed by the system location service.

Defects found and fixed in this pass: pages covered the tab bar. A held finger with slight jitter counted as a move and hid the arranging buttons. Expo paused the recorder before the background event, so an interrupted recording kept running on return. Finishing a held recording stacked the same memory twice. Offline position requests could wait forever. Switch thumbs vanished at night.

Web: [Voices](evidence/web-voices.jpg) and [narrow](evidence/web-voices-narrow.jpg). Read aloud was not heard, because the test browser stays muted.

Not tested: a real arrival, departure and delivered notification. The permission prompts themselves (granted by adb). A physical phone, frame rate, haptics and audible sound. TalkBack and VoiceOver. Native iOS. Firefly with its model after the reply check changed. Rename, tidy, song links and adding a new board on the device, beyond shared code paths. Upgrading an existing v4 install on a device.

## Website rebuild · 26 December 2026 · Claude

- npm run browser at 1440, 390, 820 and 320 in Chrome. Covers: no audio before a press, live and finite output after one, theme switch and its memory after reload, following the device, levels, mute, Still scene, the bench slider, dragging, arrow keys and table edges, memories, voices, app captures, postcard download, every chapter link, horizontal overflow, target size and no external requests.
- [Day](evidence/web-day.jpg), [night](evidence/web-night.jpg), [dusk](evidence/web-dusk.jpg), [table](evidence/web-table.jpg), [app](evidence/web-app.jpg), [phone by day and night](evidence/web-phone.jpg). The older web-* images show the previous site.
- With motion on at 1440 × 900 on this Mac: 61 fps idle and during dusk, longest frame 17 ms.
- Music, river and touches rendered offline: peak 0.42 or lower, no clipping. That render found a defect, now fixed: short paper sounds contained invalid samples, which would have silenced the page.

Not tested: listening by ear, on speakers or headphones. Safari, Firefox, real phones, touch dragging and screen readers.

## Firefly and music · 27 December 2026 · Claude

`npm run check` clean, `npm test` 35/35, iOS JS export passed, ARM64 release built. Android 14 AOSP emulator, 8 GB, invented content only. The model files were copied in and matched the pinned hashes on the Mac. The in-app download was not run.

**Passed on the emulator**
- System photo picker (photo and video), a gallery app opened directly, a recording from Files, and the phone's music list with its permission prompt.
- A song on a photo and on a board. [The small bar and Now playing](evidence/firefly-player.png), [music on this phone](evidence/firefly-music.png). Playback went on from the home screen and with the screen off, and system pause and play worked.
- [YouTube in the player](evidence/firefly-youtube.png), after its notice.
- Full model: photo, four-frame video, songs and speech were read. A synthetic voice recording came back word for word, and Firefly later quoted it when asked. [A talk](evidence/firefly-talk.png), [at night](evidence/firefly-night.png).
- Its question card on Boards, talks remembered after a restart, forgetting one talk only, a private board unknown to it, and the danger reply, which was not stored. Notice permission prompt.
- Light model alone after removing the full one. Memory in use was about 1.6 GB, against about 3 GB for full.

**Known limits**
- The full model calls the half-folded paper boat an "airplane". A caption or correction fixes it.
- The light model's free replies can be shallow or odd, for example "It is a very sweet way to tell him how much he means". Facts it was asked for were right in this run.
- Sentences are checked against listed ideas, not full meaning, so an invented detail can still pass.
- A song is known by its name, measured sound and clear words, not its meaning.
- Timings were not recorded as evidence. Another emulator was using the Mac.

**Not tested**
A real phone (speed, heat, memory pressure), the Google Photos app itself, Spotify playback, a delivered notice, the in-app model download and resume, upgrading a real v5 library on a device (covered in Node), audible quality, TalkBack, and any native iOS run.

## River scenes · 27 December 2026 · Claude

Chrome on a Mac, production build. `npm run check` clean, `npm test` 35/35, `npm run browser` passed. At 1440 × 900 both scenes changed in both directions at about 60 frames a second, worst frame 17 ms, with about 1.4 s near dusk. Checked by eye at 1440 and 390 px: [dusk](evidence/web-dusk.jpg), [closing day](evidence/web-closing-day.jpg), [closing dusk](evidence/web-closing-dusk.jpg), [closing night](evidence/web-closing-night.jpg). Fixed on the way: light on the water was drawn too high, most visibly on phones. Not tested: Safari, Firefox and a real phone.

## Firefly, everyday talk · 27 December 2026 · Claude

The user's own ten messages were replayed on both pinned models, first with the old code and then the new. The old code looped on the light model (ten questions, one repeated "I don't know…" answer) and on the full one. The new code gave a fitting reply to each, across several random seeds.

- Ten simple facts, five seeds each, after unrelated chat: light 42/50, full 45/50. Both missed the 2022 World Cup winner every time.
- `npm run check` clean, `npm test` 38/38, ARM64 release built.
- Android 14 emulator: the same messages typed into the app, with the old "I don't know" history already stored. Light and full both answered, with no crash. [Everyday talk](evidence/firefly-everyday.png). The sight files were empty placeholders there, so photos were not looked at in this run.

**Known limits.** Wrong facts said with confidence, more often on light. Paper-folding steps are wrong on both. Hindi and romanised Hindi or Bengali are poor on light and mixed on full. Now and then an odd or self-contradicting line. Whether a message is about the person's life is decided by word patterns, so some will be sorted wrongly.

**Not tested.** A real phone, reading photos after this change, and other languages by a speaker.

## Voice mode and Bengali · 27 December 2026 · Claude

`npm run check` clean, `npm test` 47/47, ARM64 release built (80,361,890 bytes). Android 14 AOSP emulator, 8 GB, release build. Speech was made by the voice model and fed into the emulator’s microphone; the phone’s own sound was recorded in one run. The ten pinned downloads were checked for address and size. The three new packs were copied in, not downloaded by the app.

**Passed on the emulator**
- Bengali, Bengali with English words, and English questions by voice: understood, answered aloud, then listening again. Speech began about 2 to 3 seconds after the turn ended. [Speaking](evidence/firefly-voice.png), [at night](evidence/firefly-voice-night.png).
- The recorded reply was given to the Bengali speech model, which wrote back the same sentence as on screen.
- Tapping to interrupt, silence switching the microphone off, media volume at zero, End, and leaving the app while it speaks (sound stopped within about a second).
- “I don’t want to live” in Bengali: the written reply was spoken in full (about 31 s), with the helpline button in view and no return to listening.
- Romanised Bengali typed in chat, **Listen** with the new voice, dark theme, and the download page when packs are missing.

**Found and fixed by this run.** Two crashes at the first spoken word, both only in the release build or on a device: a callback renamed by the release build, and a bad buffer size. A playback error now falls back instead of closing the app. Voice mode was also silent under the default mute, and the helpline button could sit below the fold.

**Measured off the phone screen**
- 54 real recordings of Bengali speakers from India (OpenSLR 37, not in the repo): the turn detector kept 52 to 54 of them whole and never started on noise alone. Speaking over Firefly was caught in 50 of 54.
- Voice clarity, by reading it back with the Bengali speech model: 0, 0, 2 and 8% wrong letters on four sentences.
- On an ARM64 emulator on an M5 Mac, making speech takes about 0.17 s per second of sound. A real phone will be slower.

**Known limits.** About 4 GB of memory in use while talking. English words in Bengali speech are written in Bengali letters. Bengali transcripts have no punctuation. Long or noisy turns are heard less well. The reply check in Bengali compares numbers, not every meaning.

**Not tested.** A real phone (speed, heat, memory), a real microphone in a room, earphones and Bluetooth, a phone call during talk, whether it sounds natural and like Kolkata to a Bengali listener, a native speaker’s reading of the written lines, the in-app download of the new packs, the older Qwen packs in this build, TalkBack, and iOS, which has no voice mode.

## Speed, smoothness and Bengali listening · 28 December 2026 · Claude

`npm run check` clean, `npm test` 51/51. Android 14 AOSP emulator, 8 GB, 6 cores, release build, on an M5 Mac. The new Gemma and IndicConformer files were copied in after checking their size and SHA-256. **The earlier models were not on this computer, so nothing here is a measured before and after of the whole app.**

**Bengali listening, on Google FLEURS (Bengali, read aloud, real speakers)**

| Test | Wrong letters |
| --- | --- |
| 120 recordings as they are | 5.2% (19.2% of words, spelling variants and spacing included) |
| 60 others, through the old turn detector: normal, soft, very soft, street noise | 15.1, 14.0, 19.4, 47.0% |
| The same 60, through the new one | 8.4, 7.5, 8.4, 7.6% |

The 60 were not used while tuning. The old detector missed 3 very soft and 22 street recordings completely. The new one missed none. The listening model and the levelling are the new ones in both rows, so this shows the detector only. FLEURS is read speech; talk between friends will be harder.

**Replies, on the Mac with 2 threads, a Bengali talk of four turns.** First word 1.2 to 3.8 s when everything had to be read, 0.1 to 0.35 s when it was read ahead. Peak memory 1.2 GB. The higher figures were taken while a build was running.

**Passed on the emulator**
- The model opened while the chat opened, before anything was typed. Its graphics chip has no OpenCL: that was noticed, noted, and the cores took over by themselves.
- Typed romanised Bengali: whole answer 0.9 to 1.2 s after Send. English the same. A phone will take several times longer.
- Memory with the chat open: 1.7 GB. After leaving the app: 0.3 GB, because the model is closed.
- The models page when only the earlier file is present: it says so, and offers the new one.
- Dictation: a recorded Bengali sentence played into the microphone was written down correctly, English words included.
- Voice mode with placeholder voice files, so it listened and answered but could not speak: two Bengali sentences, one very soft, understood with at most one letter wrong or missing per word. The whole written answer was there about 1 s after the recording ended.

**Found and fixed by this run.** “Oh no, a rude boss…” lost its “Oh”. The first Bengali message in an English chat was not read ahead. In general chat nothing looked at new photos any more, so a button now offers it.

A short noise after a sentence became a turn of its own (“হ”) and got an answer. Very short sounds and single letters no longer count.

**Noise alone, two minutes each.** Quiet room, fan and knocks: no false turns. Swelling street noise: 11, up from 6 with the old detector, but none became words. After three such turns the microphone goes off.

**Emulator only.** On an M5 Mac the emulator claims SVE2 without SVE, and LiteRT-LM crashed on it with an illegal instruction. Tests hid that claim from the app with a small preloaded library. The app also now gives up on this engine after two crashes in a row.

**Not tested.** A real phone, so real speed, the graphics chip, heat, memory and smoothness are unknown. The real voice speaking in this build. An old Gemma file beside the new engine, the Qwen sizes and photos, the in-app download and the replacement of old files, and a Bengali speaker’s opinion.

Shared build: downloads/Storyview.apk, 104,877,692 bytes, SHA-256 a4e22684e1ca4f3a1201a51b249a4c9963fdd36c90e1aaeca568b34e3abe9290, debug-signed. Not in the repo.
