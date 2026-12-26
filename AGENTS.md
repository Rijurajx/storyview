# Storyview repository instructions

## On entry
1. Read applicable instructions, Storyview-Codex-Brief.md, docs/HANDOFF.md and docs/TASKS.md. Inspect git status, recent diffs, manifests and actual repository layout before editing. Preserve ongoing work.
2. Read docs/ARCHITECTURE.md, docs/DESIGN.md, docs/DECISIONS.md and docs/QA.md for relevant constraints. Inspect the four PNG references under docs/references before UI work. Use the brief for intent, references for style and tested code for implementation state. Resolve inconsistencies explicitly.
3. Resume the first unfinished dependency or the user's requested task. Mark the item active with scope and owner. Never reset the project to its original scaffold. If blocked, record why and progress on independent tasks.

## While working
- Keep work in small testable increments. Update docs in the same change as the behaviour. Change the brief when the user changes scope. Preserve rationale for superseded decisions.
- Maintain README setup, exact run/test commands and prerequisites as soon as they exist. Document migrations, rollback, native permissions, data flows and asset licences. Keep secrets, private memories, recordings and exact personal coordinates out of the repo and logs.
- Never treat the sample images or mocked integrations as implementation. Separate fixtures from real user data. No fabricated test results, working links, AI or downloads.
- Keep all deliverables understandable to a fresh agent with no chat history. Do not depend on private agent memory.

## Before handing off
- Run scoped checks and the relevant QA scenarios. Update task status and evidence, including failures and unavailable device tests. Review the diff for unintentional files and sensitive data.
- Refresh docs/HANDOFF.md with date, branch or revision if known, working tree changes, commands/results, exact remaining steps and unresolved decisions. Update it at checkpoints during long tasks. Never leave a task marked done without proof.
- If context is running low, checkpoint before proceeding. Preserve unrelated handoff entries from other contributors. Report remaining risks succinctly to the user.
