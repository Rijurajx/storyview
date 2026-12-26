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
