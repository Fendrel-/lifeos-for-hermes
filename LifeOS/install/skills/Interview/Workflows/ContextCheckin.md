# ContextCheckin · LifeOS 10.0.311.1

Use after first run, for an explicit TELOS request, or when substantive context exists. For fresh bare `/interview` follow the three prompts in `SKILL.md` instead. First run and full setup are separate.

## Read before asking

Resolve the active profile's configured TELOS source. Pulse uses `lifeos/pulse.json` and its optional section mapping first, then `TELOS_DIR` for the default profile. Read the relevant source files, never sample panels. An unreadable configured file is an error. Do not reset a profile, choose between conflicting sources silently, or assume a missing service is connected. Use supported tools with the current permissions.

Separate substantive entries from placeholders. Keep a review queue of the file, section, typed ID, current claim, reliable review date, any configured threshold and available evidence. Use review metadata before file history or modification time. If evidence or age is unknown, say so. An old statement can still be correct. For a derived document use the editable source.

## Ask from LifeOS

Load `references/Questions.md` with `skill_view(name="interview", file_path="references/Questions.md")`. Use the matching question verbatim. Fill only named placeholders with evidence or the chosen assistant name. No invented follow-ups, arbitrary questionnaires or permission-to-start questions.

- **Empty check-in.** For a requested TELOS check-in or a return after Phase 0 with no substantive entries, begin with the first Mission prompt. For a user-selected section, start there. Follow the registry order within that section. On the six-file Pulse layout the foundational order is Mission, Goals, Problems, Strategies, Challenges. Projects uses `PROJECTS/setup` when requested or due. Respect a skip, a stop, or a field already answered. Never turn headings, placeholders or an area of interest into user claims.
- **Populated check-in.** Lead with the sharpest dated contradiction. Otherwise review the most consequential overdue claim, quoting the source. Use the original review templates, skipping unavailable preconditions. For a typed entry, quote the ID and first sentence. If the user selected a topic, stay within that topic. Do not re-ask a generic mission question when it is already answered.
- **Evidence.** Use only evidence the user authorized that is already available. Name the date, source and measured value when applicable. Do not claim verification if the source is unavailable. Never assume an example metric or a sample character is real.
- **Delivery.** Use the Hermes `clarify` tool when available, one question per turn. For a drafted correction, show the proposed edit and use the original options "Take the draft (Recommended)", "Keep as written" and "Skip for now". For free text, omit choices. If there is no question tool, use text. Keep, skip and stop leave the claim unchanged.

## Ratify and verify

Show the proposed text and exact target before editing. Obtain explicit approval for the specific edit, then reread the target, patch narrowly and read it back. Preserve unrelated text, formatting and existing IDs. New items use the next unused sequential ID within that file. Keep retired IDs reserved. For the six-file Pulse layout use M, G, P, S, C and J respectively. Use explicit `Progress:` only for reported completion. Keep evidence and notes underneath the corresponding entry. Never write a target percentage as achieved progress.

A confirmed review can update an existing review marker only with approval. No silent metadata migrations. Never write to generated summaries, edit memory or sync other systems implicitly.

## Wrap

Honor stop signals immediately. On a normal wrap use the registry's quick state check and, when supported by measured evidence, the ideal-state prompt. For the quick check offer only "Skip" and "Fine across the board" plus free text. Never present numeric picker options. Do not assume a journal exists or log anything without approval.

Report counts reviewed and edited, verified files, deferred items and unknowns. Mention any still-due items when stopped. Only claim results from tools actually used. Pulse reads approved TELOS entries when reloaded.
