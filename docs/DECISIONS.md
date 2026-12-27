# Decision log

| ID | Status | Decision and consequence |
| --- | --- | --- |
| D01 | User direction | App owns private functionality. Site introduces it with demonstrations. No web dashboard |
| D02 | User direction | A board element contains mixed media. Songs may belong to a board or individual photo |
| D03 | User direction | Local storage and optional downloaded AI. Account backup is separately optional |
| D04 | User direction | Both themes, fluid playful interactions, peaceful animations and sound with volume and mute controls |
| D05 | Proposed | “Memory” is the user-facing name for an element. “Firefly” identifies the optional AI |
| D06 | Proposed | TypeScript workspace, mobile development builds, local SQLite, Next.js site. Validate against existing tooling |
| D07 | Proposed | Open music links externally on demand. Avoid streaming integrations and background metadata requests |

Append dated records with context, alternatives, rationale, consequences, verification and superseded ID. Update related docs when changing direction.

## 25 December 2026 · Codex
- D08 adopts D06 after finding no existing runtime. npm workspaces, Expo 58.1.5, RN 0.88.2, React 19.3.0 and Next 16.5.0. Checked Expo bundledNativeModules and peer ranges before installation. Source-only token and fiction directories avoid pulling native dependencies into web. Lock transitive versions with npm ci.
- D09 implements D07 with HTTPS, no credentials, visible URL and explicit system handoff. No preview request. Test URLs are synthetic.
- D10 adopts Memory from D05. The example is opt-in. Copying it creates new editable records and never seeds or resets an existing board. No user media goes back to the fixture.
- D11 uses two illustrated endpoints, separate from theme. There is no intermediate year data. Keep the release bookmark honest and omit a Voices chapter until a real captioned demo exists.
- D12 stores JPEG derivatives in a private prints folder. This saves no original-format archive. A native iOS config plugin flags the two data directories for exclusion and Android disables backup. Verify on hardware before trusting these settings.

D13 · 25 December 2026. User requested reference 02 across both products. Supersedes the filter-based treatment. Two separate landscapes blend under working chapter controls. Keep the original bench sequence as photographs in the Story chapter. The existing vinyl plays river ambience on web, never a remote track. Synthetic covers require an explicit copy. No matching by title or automatic alteration of anyone's gallery.

D14 · 25 December 2026. Capture permission is just-in-time. Use system multi-select instead of scanning libraries. Accept standard standalone audio files and avoid extracting subscription downloads. D07 is extended by explicit provider embeds, isolated from memory data. Loading an embed leaves offline mode only for that player.
D15 · Trial local model. Qwen2.5 0.5B Instruct Q4_K_M (bartowski GGUF, 397808192 bytes), CPU via llama.rn. Keep grants per open screen and use user captions in place of automatic transcription and vision. The small model may ask irrelevant questions. No diagnosis or imitation. Never present generated text as historical fact.

D16 · 26 December 2026. Direct thread access requires explicit detail selection. Hide a thread to drop its grants. Group matching songs dynamically without fetching metadata. Keep local files separate even if titles match. A place name can join moments across boards without coordinates.

D17 · 26 December 2026. Manual encrypted file recovery comes first. Always restore as new boards to preserve local edits. The optional private service uses possession of a generated code for a single backup slot, with no email or password reset. Deployment is gated on independent privacy and service review. See services/README.md. No public endpoint or automatic upload.

D18 · 26 December 2026. User requested optional local media understanding and two-way dialogue. Extend D15 and D16 with independent removable models. Never scan the gallery. Process one chosen file, require review and save, and keep the resulting caption excluded from chat until selected. Use three timestamped stills to bound CPU cost. Decode up to two minutes of speech locally.

D19 · A place, song or memory can have a clearly imagined voice. Keep the tone per subject and the exchange temporary. No impersonation of a person or reconstruction of someone's voice. Earlier question-only and manual-caption limits are superseded. Separate the generated draft from authored notes. No saved chat or permanent AI grants.

D20 · 26 December 2026. Use explicit playback of one generated reply at a time. Request only installed offline system voices. Do not fetch a voice or fall back to remote synthesis. Device speech services form a separate trust boundary. Keep recording, transcription and reading distinct. Never send the entire exchange to the system reader.

## 26 December 2026 · Claude

The user asked for free arrangement, seasons and feelings, year comparisons, visit prompts, the Voices chapter, five fixes and a rethought app flow.

D21 · Four tabs with their own page stacks replace one scrolling home. Alternatives were a navigation library and a drawer. A small tested reducer avoids another native dependency and keeps the closing animation under our control. Cost: we maintain it.

D22 · Table positions are fractions of width in the memories table. Drag starts on a hold so a swipe still scrolls. Every gesture has a button equivalent.

D23 · Removal asks once for boards and memories, then offers Undo. Pieces skip the question. Files are released after the undo window. Supersedes in-memory-only undo for edits.

D24 · Save drafts instead of warning on Back. An interrupted recording is kept as a draft and never attached without a choice. Drafts stay out of backups because they are not finished.

D25 · Feelings and seasons are chosen, never inferred. They are excluded from Firefly's prompt.

D26 · Visit prompts use system region monitoring, per place, off by default. This lifts the earlier block on background location. "I was just there" stays equal and permission-free. Monitoring consent is excluded from archives, because restoring a file is not consent.

D27 · A backup with missing media continues, says so first, and marks each gap. A blocked backup protects nothing.

D28 · The reply check works on concepts in ten languages and drops single sentences. Rejecting whole replies made them needlessly blank. The limits stay documented.

D29 · Supersedes the Voices part of D11. The chapter is a written, captioned example, labelled as one. No recorded or generated voice is shipped, which avoids licence and impersonation questions.

D30 · The splash is the existing mark. The icon is a paper boat before a low sun, drawn in code so it can be regenerated.

### Website rebuild · 26 December 2026

The user found the layout, components and day and night toggle strange and asked for a full restructure with music and interaction sound.

D31 · Supersedes D13 and the chapter layout of D11 for the website. A scrolling page replaces chapters stacked in one viewport. Visitors know how to scroll, content no longer competes for one screen, and links and browser history work without script.

D32 · Music and effects are synthesised in the browser instead of shipped as files. No licence, no download, and touches can follow the harmony. The cost is a simpler timbre than a recording.

D33 · The app section shows real captures, in the matching theme, instead of drawn mockups.

### Firefly and music · 27 December 2026

D34 · Supersedes the up-to-five selected passages. Firefly knows every board that isn't kept from it. The user asked for real understanding, and picking passages each time prevented it. Control moves to a private switch per board, a page showing what it reads, correction, and forgetting.

D35 · Supersedes the prompt part of D25. A feeling or season the person chose is given to Firefly as something they said. Inferring one is still not done.

D36 · Two sizes, chosen by the user: Qwen3.5 2B and 0.8B, both able to see, replacing Qwen2.5 0.5B and SmolVLM. Whisper small replaces tiny. One model for seeing and talking saves memory and storage.

D37 · Conversations persist on the phone. Memory of what was said is the point. They stay out of backups, and danger messages are never stored.

D38 · The most painful moments get written first replies. In tests both sizes sometimes invented details or reasons when answering grief or guilt. The full model continues after that first line. The light one keeps to written lines there.

D39 · Words in songs need two agreeing passes. Whisper invented lyrics over instrumental test tracks, and Firefly would have repeated them as fact.

D40 · Supersedes foreground-only audio. Song files play in the background with lock-screen controls. Online songs use only the official embedded players and stop with the page, as those services require.

D41 · Android gallery apps are opened directly instead of through the photo picker's legacy mode, which showed the same system picker.

D42 · Day and night were two generated pictures whose horizon, bridge and boat did not match. scripts/light.py now relights one picture instead: it divides out the original light and applies a new sky, water, lamps and moonlight. The alignment is exact, no new artwork is generated, and it can be repeated. The mobile app still uses its earlier pair.

D43 · Supersedes the single long prompt behind D34 and widens D38. The user's phone showed "I don't know what you mean by that" to nearly everything, including the colour of a leaf. Replaying it found three causes: every question was told to answer only from the scrapbook, the check removed any colour or name not kept there, and the models copied their own earlier "I don't know". Now everyday talk uses general knowledge with a very short prompt, and only talk about the person's life reads the scrapbook. Firefly can still reach every open board, but reads the matching pages instead of all of them each time. Where the models were unreliable, it reads the person's own words back, or uses a written line.

### Voice mode and Bengali · 27 December 2026

D44 · The user asked for hands-free talk with a natural, feeling voice in Bengali, English and both mixed, with a Kolkata accent. They suggested VoiceStudio if useful. It was not used: it is a desktop Python program under AGPL, and its default voice weights are for non-commercial use. ZONOS3-Mini has open weights (Apache 2.0) and small C++ code that runs on a phone.

D45 · The user chose the voice from three samples. It is shaped by a licensed Indian Bengali female voice (SYSPIN). No real person is cloned, and the app has no way to add someone’s voice.

D46 · A third mind, Gemma 4 E2B in 4-bit, chosen by the user after a comparison. Both Qwen sizes write broken Bengali. A smaller 2-bit Gemma was also clearly worse. It cannot see, so photos still need one of the Qwen packs.

D47 · Bengali has its own ears, the winning Bengali.AI speech model. Whisper small, used for other languages, often mistakes Bengali for a neighbour or writes nonsense.

D48 · Bengali questions about kept memories go through English. Asked directly in Bengali, the model invented answers about people’s own lives.

D49 · Romanised Bengali is answered in Bengali letters. The voice reads those correctly, and the model’s romanised spelling is poor.

D50 · Voice mode plays sound even while **Silence everything** is on, which is the default for the river and its effects. Asking to talk out loud is asking for sound. The phone’s media volume at zero is still respected, with a note on screen.

### Speed, smoothness and Bengali listening · 28 December 2026

D51 · Replaces the engine and file in D46. The user found replies slow and the app sometimes stuck, on a mid-range phone. The same Gemma 4 E2B now runs on Google’s LiteRT-LM, which can use the graphics chip, with weights Google made for phones. Its Bengali was compared with earlier answers from the old file: close, a little less colourful, and far from the poor 2-bit file. The old file keeps working until the new one is downloaded, then it is deleted.

D52 · Everything but the newest message is read ahead of time, while the person reads, types or speaks. The Bengali prompt keeps a steady beginning so that this holds from turn to turn. This matters more than raw speed: reading, not writing, was most of the wait.

D53 · The graphics chip is tried first and the quick cores second, and the quicker one is remembered. Some phones’ graphics drivers end the whole app, so each risky step is noted before it starts, and after two that never came back only the cores are used. If those fail the same way, Firefly goes back to another mind.

D54 · Work uses only the quick cores, often two on a mid-range phone, and runs at a lower priority than the screen. Four or more busy threads on two quick cores made everything wait, the screen included.

D55 · Replaces D47. Bengali listening is AI4Bharat’s IndicConformer: a quarter of the size, and it reads a whole turn at once instead of word by word. A soft voice is raised before it listens, and low rumble no longer counts as speech.

D56 · The pause that ends a turn was not shortened. On 402 recordings, whole turns fell from 94% to 88% at 0.8 s and 69% at 0.56 s, and being cut off is worse than a short wait. The words are read during that pause instead.

D57 · In general chat, Firefly no longer looks at new photos before answering. A button offers to look at them. Beside a memory it still looks first.
