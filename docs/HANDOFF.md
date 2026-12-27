# Handoff · 26 December 2026 · Codex

The project root is Storyview inside the supplied workspace. The original workspace had no Git history. The first source snapshot uses main and origin at https://github.com/Rijurajx/storyview.git. The original kit consisted of instructions, brief, README and docs. Keep the instructions, revised brief and four internal PNGs. No work by others detected.

## Current state

- Node 24.15, npm 11.12, Xcode 26.5, Android Studio JBR, Expo SDK 58. Read README for exact commands. Development builds only. Development app ID local.storyview.dev. Native directories, dependencies and generated bundles are ignored. npm ci requires network for the native llama.rn assets. Use a real native build.
- 00–04 implemented to the scope in TASKS.md with outstanding QA. 05/06 and requested parts of 10–12 active. The website is independent of personal content. Chrome build and four-width regression passed again. Site voice demo, accessibility and device work remain open.
- apps/mobile/store.ts and library.ts use SQLite v4 and app-private files. App.tsx connects Capture, Details, Playback, Places, Firefly and BackupPanel. media.ts handles system imports, context.ts selects sources and groups songs. archive.ts and backup.ts implement staged encrypted copies. services/vault.mjs is a separate private account prototype, disabled in the app unless explicitly configured. See services/README.md. Relevant manifests, lockfile, tests and project documents updated. No credential or model file required in the repo.
- npm run check, npm test (13/13), node services/check-vault.mjs, npm run build, npm run browser and iOS JS export passed. Offline Android mixed-media playback and encrypted file round trip passed with synthetic data. See QA.md for exact scope. CocoaPods unavailable, so iOS native startup is outstanding. Production account deployment and actual online player playback untested.

## Resume in order

1. Review AGENTS.md, brief, current docs and all references. Run README setup and checks. Verify v4 restart, storage, picker caches, cancellation, permission denial, interruptions and actual audio on both platforms with synthetic data. Confirm OS backup exclusions and device transfer separately. Install CocoaPods before iOS native rehearsal.
2. Finish earlier accessibility and sound gaps. Test TalkBack, VoiceOver, large type, reduced motion, silent mode and touch. Finish 05 editing, arrangement and feelings. Continue 06 place comparisons. Continue 07 after Safari and touch QA. Keep visual assets local and check production licences.
3. Test live system cloud pickers and provider players with authorized test media. Check client identity requirements for embedded players. Review local model quality, resource limits, cancellation and opt-out. Keep optional accounts disabled pending protocol, service, privacy and cross-device review. Use fresh synthetic archives. Never check in recovery codes or device data. Signing IDs, hosting and store URLs remain open.

## Latest visual revision
Codex redesigned web first, then native screens. See apps/web/app/page.tsx, Postcard.tsx and style.css, apps/mobile/Materials.tsx, App.tsx and store.ts, both river asset folders, manifests, lockfile, tests and revised docs. Browser download uses local canvas, editing leaves no persisted draft. New sample copies show illustrated stacks. Existing private rows have no assigned artwork. V3 migration and a real offline Android photo restart passed. Native iOS export only. Review docs/QA.md for the full matrix. The approved product direction in the brief was extended for this redesign. No publication or store signing.

### Earlier Android checkpoint · 26 December 2026

Latest ARM64 assembleRelease, install -r, npm run check, npm test and iOS export passed after Firefly attribution fix. See QA.md for screenshots, earlier failures and limits. Revisit focus fidelity, slow model verification and indistinguishable restored titles. The temporary Android emulator was used only with synthetic content. No credentials, recovery codes, private files or model weights in source. This checkpoint predates Git initialization. Review apps/mobile, services, tests, lockfile, .gitignore, README, brief and docs/evidence. Generated projects remain disposable.

### Current handoff · 26 December 2026 · Codex

Earlier task 10 checkpoint. New local module apps/mobile/modules/keepsake (source, including its Android and iOS subdirectories, must be preserved). LocalAI.tsx manages installation and cancellation. understand.ts and ReadMedia.tsx supply reviewed drafts in Details. Capture supports dictation. App, Places, context, dialogue and Firefly connect a session to a subject. v4 prefs row 2 holds tone choices. Local audio caption line 1 is the track title, subsequent lines are separate text. No schema migration. Updated README, project brief, docs, synthetic evidence, tests/local.test.mjs, package manifests, lockfile, .gitignore and mobile app config. No new website code. Development ARM64 APK only, no deployment.

README commands passed for check, 12 tests, Android release and install, iOS JS export. See QA.md for Android steps and known output failures. Next test physical mic → transcript → edit → send, longer videos, changing source selection during long chats, permission revocation, model removal, archive round trip with generated captions, low memory and interrupted installs. Check orphaned temporary model and media files after process death. Profile accuracy and limit invented details in multiple languages. Verify iOS autolinking and AVFoundation on real hardware. Review npm advisories, privacy and licences before release. Text replies only. Live provider playback, production account backup and other earlier roadmap gaps remain open.

### Spoken playback checkpoint · 26 December 2026 · Codex

Supersedes the text-only playback limitation above. Added reading.ts, useReading.ts, native ReplyReader implementations, module bindings and Android package visibility. Updated Firefly.tsx, App.tsx, LocalAI.tsx, store.ts, tests/local.test.mjs, README, design and tracking docs. No new network services or models. Earlier emulator session was absent on resume. Fresh disposable AOSP tested muted and unavailable paths. Updated APK installed successfully. Type checks, 13 tests, Android release and iOS JS export passed. See QA.md for exact results. Next confirm actual playback on an offline voice-equipped phone, especially interruption and mute. Recheck OS speech service privacy and native iOS integration. Hardware microphone, model accuracy and other remaining tasks above still apply.

### Source snapshot · 26 December 2026

The public repository starts with the mobile app, website, vault prototype, tests, original project references, synthetic QA evidence and documentation. Development APK is a separate artifact. See README for installation and SHA-256. Use git log for the current revision. Check the Android and iOS gaps in QA.md before changing task status. Preserve apps/mobile/modules/keepsake during prebuild. The current APK uses a debug certificate. Keep signing keys and user archives outside source control.

### Android installation follow-up · 26 December 2026

The original download matched its published hash. A second development artifact in the workspace downloads folder uses compressed native libraries and the same package, version and signer. See QA.md for the build flag and test. If a local install fails, capture the phone model, Android version and Package Installer message. No source code changes were required.

## Current handoff · 26 December 2026 · Claude

Supersedes the App.tsx, Places, SQLite v4 and "site voice demo open" statements above. Branch main, base aeefd98, all changes uncommitted. The earlier uncommitted notes about the compressed APK were preserved.

**Changed.** apps/mobile is reorganised: App.tsx (shell), route.ts, nav.tsx, kit.tsx, icons.tsx, screens/, visits.ts, invitations.ts, concepts.ts, withClearBars.js, assets/brand. store.ts is schema v5, archive.ts is format 2. Details.tsx moved to screens and Places.tsx was replaced there. The website gained Voices.tsx, and Letter and Get app are now chapters 3 and 4 in the CSS. tests/route.test.mjs and tests/scrapbook.test.mjs are new, and tests/browser.mjs runs its widths together. Rationale is in D21–D30.

**Results and gaps.** See the matching section in QA.md. The local APK is debug-signed and unpublished. The README hashes still describe the earlier download, which lacks all of this.

**Next, in order.**
1. Install over an existing v4 library on a real phone. Check migration, haptics, sound and smoothness.
2. Field-test one place: arrive, stay over ten minutes, leave, expect one notification between 09:00 and 21:00. Also deny each permission once.
3. TalkBack on the table and sheets, then VoiceOver.
4. Install CocoaPods and run iOS natively, including the background location mode and privacy text.
5. Run Firefly with its model in several languages against the new reply check.

Store release would need Google's background location declaration.

### Website rebuild · 26 December 2026 · Claude

The scrapbook work above is pushed to main as e22fa53. The website has since been rebuilt, on top of that commit. See D31–D33, "Website, rebuilt" in DESIGN.md and the last section of QA.md. The web copies of river.wav and drop.wav were removed, and mobile keeps its own. Next for the site: listen to it and tune levels in Sound.set, then check Safari and a real phone.

## Current handoff · 27 December 2026 · Claude

Supersedes schema v5, archive format 2, the Qwen2.5 and SmolVLM models and "conversation clears when leaving" above. Branch main, base cb44ab5, all changes uncommitted.

**Changed.** New in apps/mobile: knowledge.ts, hearing.ts, mind.ts, deck.ts, embeds.ts, screens/Playing, Music, FireflyModels and sound.ts. Rewritten: Firefly.tsx, dialogue.ts, understand.ts, LocalAI.tsx, context.ts, media.ts. store.ts is schema v6, archive.ts format 3. The keepsake module gained the music list, song tags, gallery apps and long audio, so native projects need a rebuild. tests/firefly.test.mjs is new. Rationale is in D34–D41, results and gaps in QA.md. README APK hashes still describe an older download.

**Next, in order.**
1. A real phone with 6 GB or more: download the full model in the app, pause and resume it, then time a photo, a voice note and a reply.
2. Add from the Google Photos app, including a photo that is only in the cloud.
3. Upgrade an existing library, then make and restore a backup.
4. Spotify links, headphones, a phone call during a song.
5. CocoaPods and a native iOS run.
6. Read the reply check with speakers of other languages.

### River scenes · 27 December 2026 · Claude

The website's first and closing scenes now use one picture each in three lights. See D42, scripts/light.py and Scene.tsx. The mobile app's day and night pair could be replaced the same way.

### Firefly, everyday talk · 27 December 2026 · Claude

On top of 0b7717c, uncommitted. dialogue.ts, knowledge.ts, concepts.ts, mind.ts, Firefly.tsx and tests/firefly.test.mjs changed. character(), conversation() and reminded() are gone. prompt(), respond(), notes() and closest() replace them. No schema or native change. See D43 and the last section of QA.md. Next: the user's verdict on a real phone, then photos on the new path, then languages.

### Voice mode and Bengali · 27 December 2026 · Claude

On top of 5ec3f10, uncommitted. New: apps/mobile/modules/voice, Talk.tsx, voice.ts, saying.ts, bangla.ts, banglish.ts, tests/bangla.test.mjs. Changed: dialogue.ts, Firefly.tsx, LocalAI.tsx, mind.ts, understand.ts, ReadMedia.tsx, useReading.ts, icons.tsx, screens/FireflyModels.tsx. The module is native, so run prebuild and Gradle again. Test release builds: both crashes found here were invisible in type checks and unit tests. See D44–D50 and the last section of QA.md.

**Next, in order.** 1. The user’s phone: download the three packs in the app, then time a Bengali turn and watch heat and memory. 2. A Bengali speaker from Kolkata listens, and reads the written lines in bangla.ts. 3. Earphones, Bluetooth, a call during talk. 4. iOS.

### Speed, smoothness and Bengali listening · 28 December 2026 · Claude

On top of f689eb1, uncommitted. New: MindModule.kt, Bangla.kt, Cores.kt, mel.h and assets/bangla-pieces.txt in modules/voice, and turns.ts. Changed: mind.ts, Firefly.tsx, Talk.tsx, LocalAI.tsx, understand.ts, voice.ts, bangla.ts, dialogue.ts, ear.h, VoiceModule.kt and jni.cpp. Two Gradle dependencies were added (LiteRT-LM, ONNX Runtime), so the first build needs the network. Build the APK to share with `-Pexpo.useLegacyPackaging=true` (105 MB, against 232 MB). See D51–D57, “Speed” in ARCHITECTURE.md and the last section of QA.md.

**Next, in order.** 1. The user’s phone: download both replaced packs, then read `adb logcat -s Firefly`, which gives the time to the first word, the pace and gpu or cpu, never any words. 2. Voice mode there with the real voice. If it stutters, look at the thread shares in Cores.kt and VoiceModule.kt. 3. If the graphics chip makes the screen stutter, raise SLOW in MindModule.kt or prefer the cores. 4. A native listener.
