---
description: Take one backlog item through build, spec-guardian and qa, then update its status and commit
argument-hint: "[backlog ID, optional]"
---
Run one backlog item end to end. Item: $ARGUMENTS

1. Read `docs/PRD.md`, `docs/DECISIONS.md` (Open section first), `docs/BACKLOG.md`, and the newest `docs/FEEDBACK_LOG.md` entry.
2. Choose the item: the ID above if given; otherwise the top `open` P0 by the backlog's rules. Tell Leo which item, why, and its acceptance criteria in three lines or fewer.
   - If the item touches an Open conflict in `docs/DECISIONS.md`, stop here and ask Leo.
   - If more than 10 items wait for a re-playtest, say so before starting.
3. Set the item to `in progress`. Build that item only. Anything else you notice goes in the reply as a suggestion, not into the code.
4. Use the **spec-guardian** subagent on the diff. STOP → stop and ask Leo. FLAG → fix it, or explain in one line why not.
5. Use the **qa** subagent.
6. Set the Status to `done, needs re-playtest` (never `done`), record any decision Leo made in this session in `docs/DECISIONS.md`, and commit with the ID in the message.
7. Reply to Leo with only: what changed (3 bullets max), qa's "Leo, ride this" list, questions for him.
