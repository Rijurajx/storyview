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
