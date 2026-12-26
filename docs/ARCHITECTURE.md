# Proposed architecture · verify against the repository

## Boundaries

For a new project start with apps/mobile, apps/web, packages/tokens and packages/demo. Keep the mobile domain independent of React and native APIs. The web imports design tokens and fictional fixtures only. Do not import the mobile database, keys or permissions into web code. Use separate packages for backup or model inference only when implemented. Choose dependencies after a compatibility check on the target devices. Record pinned versions and build instructions.

Mobile screens call application services for board editing, media import, visit prompts, local reflection, sound and export. Inject database, file, clock, notification, location and model interfaces so tests work offline. UI reads local data first. Native permissions are asked for only when the relevant feature is invoked. Web demos run locally after assets load. Keep postcard drafts out of URLs, form submissions and server logs.

## Local records

| Record | Main properties and constraints |
| --- | --- |
| Board | ID, title, cover, song link, soundscape, timestamps |
| Place | ID, display name, optional coordinate and radius, monitoring opt-in and cooldown |
| Memory | ID, board, optional place, title, date and precision, timezone, optional season and feeling, position and layer |
| Part | Ordered child of memory, typed as text, letter, photo, video, audio or song. Optional local asset, caption or transcript |
| Song | Manual title, optional artist, validated external URL. Board or photo can reference one independently. Song parts may coexist |
| Asset | Private relative path, type, dimensions or duration, thumbnail, reference ownership |
| Connection | Board, two distinct member memories and optional note. Prevent dangling endpoints |
| Visit | Place, qualifying arrival, departure, prompt status. Minimise retention. Avoid collecting travel routes |
| Preferences and consent | Appearance, sound, motion, prompt rules, scoped AI grants, backup state |
| Reflection | Optional saved text and local source IDs. Delete or invalidate when its sources disappear |

Use stable IDs, transactional edits, versioned migrations, foreign keys and indexes for board order, place/time and part order. Copy chosen media into private storage with temporary staging, validation, atomic rename and crash reconciliation. Clean orphan thumbnails and derived data. Never delete originals from the user's gallery. Confirm deletion impact, retain shared assets while referenced, and test recovery after interrupted writes. Record actual schema changes here.

## Three sensitive flows

**Visits.** Opt in per place. Use native region events and local scheduling where supported. A proposed default is 10 minutes of dwell followed by a 20-minute departure delay. Cancel for a quick pass, re-entry, existing entry, muted place or revoked permissions. Deduplicate delayed callbacks, respect quiet hours and use a configurable cooldown. A near pass alone is insufficient. Avoid claiming exact arrival or departure. Show a neutral lock-screen invitation and open private details only inside the app. No background AI or microphone. Always support manual visits.

**Firefly.** Before download show size, compatibility, network use and removal controls. Verify model integrity and redistribution terms. Prefer a small quantized model after measuring device memory, energy, latency and language quality. Use an allowlist before retrieval. Offer current memory or explicitly chosen board. Select a few dated excerpts locally within a bounded context. Treat notes as data. No tools or network access. Generate one short, optional question anchored to visible sources. If evidence is thin, use a neutral prompt. Do not persist inferred psychological labels. Revoking access drops caches and context. Model removal leaves original memories intact. On unsupported devices keep manual features and explain the limitation.

**Privacy and backup.** Use platform storage protection and secure key facilities. Assess OS automatic backup, screenshots, diagnostics, temporary media, thumbnail caches and notifications before claiming local-only operation. Exclude private app data from unintended OS cloud copies. Keep a local export and tested import path. External song links require a user tap and an allowlisted web scheme. Never append user content. Import only explicitly selected media and handle missing dates or GPS. No cloud geocoding, remote previews or background syncing by default.

Optional account backup must be a separate opt-in flow. Define inclusion, recovery, deletion, retention and lost-key behaviour before enabling it. Use reviewed end-to-end encryption libraries and a versioned snapshot manifest. Keep decryption keys off the service. Restore into staging and validate before replacing local data. Test cancellation, corruption, wrong key, conflicts and disablement. Explain the difference between stopping future backups and deleting uploaded copies. Until verified, mark backup unavailable and never show a successful sync.

## Implemented subset · 25 December 2026

apps/mobile/App.tsx owns navigation, forms and playback. library.ts supplies Expo SQLite and private files to store.ts. Node tests inject an on-disk adapter and synthetic files. The web page imports only packages/demo and packages/tokens. Only preferences go to localStorage under storyview.light-and-sound. The site cannot query the app. No location, gallery scanning, camera or microphone workflow. System photo selection may involve a provider download, explained before opening. External HTTPS links require confirmation.

### Schema and recovery
- SQLite storyview.db uses foreign keys. PRAGMA user_version 0 → 1 creates boards, memories, parts, threads and prefs. IDs are integer keys. Scoped composite foreign keys and canonical sorted endpoints reject cross-board links, duplicates and self-links. Board and photo song fields are independent. Sample creation is atomic.
- Version 1 → 2 adds part kind and position, backfills order from IDs, derives photo kind and installs an insert trigger. The adjacent swap is a single update. Undo holds the latest edit or swap in memory only. No undo across process death. Future versions fail closed. Each migration rolls back on error. For development rollback restore an intact pre-upgrade sandbox snapshot with matching binary while stopped, including SQLite sidecars and prints. No downgrade or user restore tool. Never lower user_version by hand.
- Picker output is decoded, saved as JPEG, copied into prints with a .tmp suffix and size checked. Synchronous same-folder move precedes SQL insertion. At startup reconcile generated filenames against referenced paths, removing abandoned stages and unpublished rows’ files. Never delete gallery originals. Check picker cache lifetime, missing referenced files and filesystem atomicity on devices. Large synchronous queries and full-resolution decoding still need profiling.
- Only Android arm64 release has run. iOS prebuild injects the two backup exclusion flags via withPrivateFiles.js. Review the Swift hook whenever Expo changes. Sandbox protection, device transfer, diagnostics, screenshot protection, picker caches and backup failure paths require privacy QA. No application-level database encryption or remote sync. Entities in the proposal above beyond this subset are future work.

### Visual revision
SQLite v3 adds nullable memories.illustration in one transaction, restricted to boat or ferry. Only new sample copies receive a value. v1 and v2 rows remain NULL. Do not infer origin from titles. A chosen photo takes priority as cover. Rollback requires a matching pre-upgrade snapshot and binary as above. App artwork is bundled locally via Materials.tsx. No permissions added.

Postcard.tsx holds the draft in component state and renders the final JPEG stationery and live writing to a PNG using a browser canvas. No server action, URL parameter or localStorage draft. Changing chapters discards unsaved writing. Browser download location and sharing are user controlled.

## Native capture revision · 26 December 2026

This supersedes the mobile capability limits of the first slice. Web remains isolated.

- v3 → v4 in store.ts runs in a transaction. It adds named places shared across the library (SQLite NOCASE), stamp, optional paired coordinates and place references on memories and parts, captions on parts and song fields on memories. Existing values remain nullable. The insert trigger preserves new kinds. Roll back only with the pre-migration binary and matching private files and SQLite snapshot. Export creates a copy of logical content, never a schema downgrade.
- Capture.tsx asks for camera or microphone only for the selected action. Capture start supplies a local wall-clock minute. Video limit is two minutes. Details.tsx supports a day or local minute without timezone conversion. Photo picker DateTimeOriginal may be missing. No background location, geocoder or automatic GPS import. Foreground coordinates are a separate choice. Named places do not depend on coordinates. A place query orders memory and attachment dates separately. A shared name may conflate different physical places.
- media.ts uses system Photos and Files. Only selected copies enter the app. Providers may fetch files. JPEG derivatives use the existing staging flow. Audio and video are copied with metadata intact. Decoder compatibility varies. A multi-select saves individually and reports partial failures. File removal reconciles leftovers at startup. Caches, interrupted recordings and OS data transfer need further testing.
- Playback.tsx uses native video and audio. context.ts groups links by canonical provider track or exact URL, and standalone audio by part ID. This is a derived index, without remote lookups. A user opens a visible HTTPS link externally or explicitly loads a provider web player in an incognito WebView. The provider gets a request including track ID and network information. No captions, local files, memory IDs or credentials are appended. Provider controls have independent audio. Some embeds may require identity configuration or may be refused.
- Firefly.tsx downloads a pinned GGUF to a temporary file on request and checks size and SHA-256 before publishing. llama.rn loads it locally on CPU. The user may remove the model. No remote inference. Up to five explicitly enabled sources from this memory and one direct thread enter the prompt. The first is the focus. Each contributes at most 300 UTF-16 code units. Built-in coordinates, link URLs and media bytes are excluded. Free text itself may contain private details. No grant persists. A generated question is transient and fallible. Only saving a reply writes a note. No automatic transcription, image understanding, psychological profiling or background inference.

### Recovery

archive.ts separates STV1 encoding and transactional restore from native I/O in backup.ts. A generated 32-byte random code is the sole recovery secret. HKDF-SHA256 separates the service token and per-archive content key using a random 16-byte salt for each archive. Native Expo AES-GCM seals the JSON manifest (8 MiB maximum before encryption) and sequential 512 KiB media chunks with indexed additional data. Validate lengths, names, relationships and schema, stage under new random filenames, remap IDs, reuse named places, publish and commit. Failures roll back and discard staged copies. Originals stay in place. Copies may duplicate existing boards. No preferences, model or grants. This protection applies to exported data. Local SQLite and media depend on platform storage protection.

External folders may sync independently. Keep the recovery code separately. No password recovery. The optional service is disabled without an explicit build origin. See [private service notes](../services/README.md) for limits, trust boundary and gates. There are no scheduled uploads. Review crypto integration, code exposure in clipboard and task snapshots, interrupted exports, cache retention and sandbox flags before real use.

### Media and dialogue revision · 26 December 2026

Supersedes the earlier text-only Firefly slice. The private app uses LocalAI.tsx for removable, independently pinned weights, explicit network downloads or system file imports, native digest checking and a single active job. A download verifies in staging before publish. Expo moveSync retargets its handle. Cleanup must only delete a staging path or picker cache. Existing installations are checked by file length. Never bundle the weights or include them in archives. Keys and source texts are never added to network requests. Files providers may connect to the network.

The local Expo module in apps/mobile/modules/keepsake implements streaming digest and compressed audio decoding. Android MediaExtractor and MediaCodec downmix signed PCM16 into 16 kHz bins. iOS AVAssetReader requests the same format. Decode is bounded to 120 seconds. The PCM is passed in memory to whisper.rn. understand.ts uses a CPU-only llama.rn context for SmolVLM. It describes a photo or three separately sampled thumbnails at 10%, 50% and 90% of video duration. Times indicate requested positions. Temporary JPEGs are deleted after use. No continuous motion analysis, speaker identification, song recognition or emotion detection. Activation, OS interruptions, decoder variability and memory pressure need device review.

ReadMedia.tsx returns only reviewed text to Details.tsx. Appending changes a draft. Saving writes the existing caption column and that text then follows the same backup and editing rules as other captions. Chat does not receive pixels, raw recordings, GPS or provider URLs. Free text can itself contain sensitive information. Do not claim generated descriptions are facts.

dialogue.ts builds the role and tone, name up to 80 code units, up to five explicitly selected passages of 160 code units, at most three prior turn pairs and a 360-character message with byte limits. Long text is split into selectable passages. A place or track can open its associated memories individually. One direct thread may be added. Voice messages use the temporary capture flow, followed by local speech recognition and review. Text responses use Qwen locally and can be inaccurate. English heuristic checks reject some unsupported claims. They cannot guarantee fidelity. A user can keep their own latest message as a note. Never write a generated prompt as their words.

No schema change. SQLite v4 prefs row 1 is the sound and appearance JSON, row 2 maps subject lookup digests to tone overrides. These are preferences, excluded from archive, and can outlive a removed subject. Conversation and grants are held only in memory and cleared when leaving or backgrounding. Revert with the matching pre-change app and sandbox snapshot. Previous versions reading an arbitrary prefs row must be fixed before downgrade.

### Reply playback and interrupted installs

reading.ts translates subject type, tone and master volume into pace, pitch and gain. useReading.ts tracks the active utterance and ignores stale callbacks. The Keepsake module owns one native reader per app instance. Android queries TTS services, requires a preinstalled default service and a matching language voice marked installed and offline, checks the applied voice and requests embedded synthesis. iOS uses AVSpeechSynthesizer with an installed Apple voice matching the current speech language and excludes personal voices. Neither path downloads missing voices. The OS service receives the selected reply on explicit playback. These checks depend on the service honoring its advertised capabilities. Do not claim independent network isolation. Stop on background, manual stop, leaving, changing sources, muting or starting a recording. No speech files or new database rows.

Startup reconciliation removes only known interrupted model staging names as well as the previous orphan media checks. Keep completed weights. Reviewed descriptions remain regular captions in encrypted archives. Tone preferences stay outside the archive.
